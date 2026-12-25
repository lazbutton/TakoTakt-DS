// TakoTakt DS sur l'iPad mini : la coque.
//
// Les deux écrans de la DS, en pixels : chacun est une couche que l'iPad
// agrandit d'un nombre entier de fois, sans lissage (disposition.h). À chaque
// image de l'iPad, ce qu'une console a dessiné de nouveau (tako_ecrans,
// lab_ecrans) passe à sa couche. Les touches sont dessous (Touches.m). Les
// doigts : le premier posé sur l'écran du bas est le stylet, les autres
// tiennent une touche (disposition.c les range).
//
// Deux jeux, côte à côte comme deux pages : TakoTakt DS à gauche, TakoTakt Lab
// à droite. On passe de l'un à l'autre en glissant l'écran du haut, qui ne
// sert à rien d'autre sous le doigt : chaque écran glisse dans sa fenêtre,
// suit le doigt, et lâché au-delà du quart de sa largeur (ou lancé d'un geste
// vif), laisse la place à l'autre jeu. Les touches ne bougent pas. Dans le
// Lab, deux doigts sur l'écran du bas pincent (lab_pince).

#import <QuartzCore/QuartzCore.h>

#include "../../ios/TakoTaktDS/Pont.h"
#import "Coque.h"
#import "Touches.h"
#include "disposition.h"
#include "ipad.h"

#define OCTETS_ECRAN (DS_LARGEUR * DS_HAUTEUR * 4)

// Le blanc du Lab, sur 15 bits : ses touches tenues s'allument en blanc.
#define BLANC_LAB 0xFFFF

@implementation Coque
{
    disposition_t _planche;
    doigts_t _doigts;
    void *_poses[DOIGTS_MAX];           // le doigt d'iOS à chaque place (jamais lu, seulement comparé)
    Touches *_touches;
    CALayer *_fenetres[2];              // la place de chaque écran : ce qui en sort ne se voit pas
    CALayer *_ecrans[NB_JEUX][2];       // dedans, l'écran de chaque jeu
    uint32_t *_neufs[2], *_montres[NB_JEUX][2];     // ce qu'une console vient de donner, ce que les couches montrent
    uint32_t _numeros[NB_JEUX];         // la dernière image lue de chaque jeu
    int _jeu;                           // celui qui est en scène
    CGFloat _position;                  // 0 : TakoTakt DS ; 1 : le Lab ; entre les deux : en glissant
    BOOL _glisse;                       // un doigt glisse l'écran du haut
    NSTimeInterval _glisseDepuis;
    BOOL _pince;                        // deux doigts pincent, dans le Lab
    uint32_t _tenues;
    uint16_t _teinte;
    CGColorSpaceRef _espace;
}

- (instancetype)initWithFrame:(CGRect)cadre
{
    self = [super initWithFrame:cadre];
    if (!self)
        return nil;
    self.backgroundColor = [UIColor blackColor];
    self.multipleTouchEnabled = YES;
    doigts_init(&_doigts);
    _espace = CGColorSpaceCreateDeviceRGB();
    _jeu = jeux_courant() == JEU_LAB ? JEU_LAB : JEU_DS;
    _position = _jeu;
    doigts_lab(&_doigts, _jeu == JEU_LAB);

    _touches = [[Touches alloc] initWithFrame:self.bounds];
    [self addSubview:_touches];
    // Rien ne s'anime tout seul : une image remplace l'autre d'un coup, un écran est où on le met.
    NSDictionary *sans = @{ @"contents" : [NSNull null], @"bounds" : [NSNull null], @"position" : [NSNull null] };
    for (int e = 0; e < 2; e++)
    {
        _neufs[e] = calloc(1, OCTETS_ECRAN);
        CALayer *f = [CALayer layer];
        f.backgroundColor = [UIColor blackColor].CGColor;
        f.masksToBounds = YES;
        f.actions = sans;
        [self.layer addSublayer:f];
        _fenetres[e] = f;
        for (int j = 0; j < NB_JEUX; j++)
        {
            _montres[j][e] = calloc(1, OCTETS_ECRAN);
            CALayer *c = [CALayer layer];
            c.backgroundColor = [UIColor blackColor].CGColor;
            c.opaque = YES;
            // Chaque pixel de la DS en un carré net.
            c.magnificationFilter = kCAFilterNearest;
            c.minificationFilter = kCAFilterNearest;
            c.contentsGravity = kCAGravityResize;
            c.actions = sans;
            [f addSublayer:c];
            _ecrans[j][e] = c;
        }
    }

    CADisplayLink *lien = [CADisplayLink displayLinkWithTarget:self selector:@selector(rafraichir)];
    [lien addToRunLoop:[NSRunLoop mainRunLoop] forMode:NSRunLoopCommonModes];
    return self;
}

// La planche de cette vue : couchée ou debout, selon la façon de tenir l'iPad.
- (void)layoutSubviews
{
    [super layoutSubviews];
    CGSize t = self.bounds.size;
    disposition_t p;
    disposition_faire(&p, (int)t.width, (int)t.height);
    if (!memcmp(&p, &_planche, sizeof(p)))
        return;
    _planche = p;
    // Les doigts posés n'ont plus sous eux ce qu'ils tenaient.
    doigts_tous_lever(&_doigts);
    if (_glisse)
    {
        _glisse = NO;
        _position = _jeu;
    }
    [self envoyer];
    for (int e = 0; e < 2; e++)
    {
        cadre_t c = p.ecran[e];
        _fenetres[e].frame = CGRectMake(c.x, c.y, c.l, c.h);
    }
    [self placer];
    _touches.frame = self.bounds;
    [_touches disposer:&p];
}

/// Les deux jeux à leur place dans chaque fenêtre : celui en scène au milieu, l'autre une largeur plus loin.
- (void)placer
{
    for (int e = 0; e < 2; e++)
    {
        cadre_t c = _planche.ecran[e];
        for (int j = 0; j < NB_JEUX; j++)
            _ecrans[j][e].frame = CGRectMake(round((j - _position) * c.l), 0, c.l, c.h);
    }
}

// Les écrans

- (void)montrer:(int)e de:(int)jeu
{
    CFDataRef octets = CFDataCreate(NULL, (const UInt8 *)_montres[jeu][e], OCTETS_ECRAN);
    CGDataProviderRef source = CGDataProviderCreateWithCFData(octets);
    // Rouge, vert, bleu, puis un octet qui ne sert pas : l'ordre de tako_ecrans.
    CGImageRef image = CGImageCreate(DS_LARGEUR, DS_HAUTEUR, 8, 32, DS_LARGEUR * 4, _espace,
                                     (CGBitmapInfo)kCGImageAlphaNoneSkipLast | kCGBitmapByteOrder32Big, source, NULL,
                                     false, kCGRenderingIntentDefault);
    _ecrans[jeu][e].contents = (__bridge id)image;
    CGImageRelease(image);
    CGDataProviderRelease(source);
    CFRelease(octets);
}

- (void)rafraichir
{
    for (int j = 0; j < NB_JEUX; j++)
    {
        uint32_t n = j == JEU_LAB ? lab_ecrans(_numeros[j], _neufs[0], _neufs[1])
                                  : tako_ecrans(_numeros[j], _neufs[0], _neufs[1]);
        if (n == _numeros[j])
            continue;
        _numeros[j] = n;
        for (int e = 0; e < 2; e++)
            if (memcmp(_neufs[e], _montres[j][e], OCTETS_ECRAN))
            {
                memcpy(_montres[j][e], _neufs[e], OCTETS_ECRAN);
                [self montrer:e de:j];
            }
    }
    // Lâchés, les écrans vont se poser sur le jeu en scène.
    if (!_glisse && _position != _jeu)
    {
        CGFloat reste = _jeu - _position;
        _position = fabs(reste) < 0.004 ? _jeu : _position + reste * 0.3;
        [self placer];
    }
    // Les touches tenues s'allument de la teinte de ce qui est choisi à l'écran : l'accent de TakoTakt DS
    // (son blanc en Live), le blanc du Lab.
    uint16_t teinte = _jeu == JEU_LAB ? BLANC_LAB : ipad_teinte();
    if (teinte && teinte != _teinte)
    {
        _teinte = teinte;
        _touches.teinte = teinte;
    }
}

// D'un jeu à l'autre

- (void)poser:(int)cible
{
    _glisse = NO;
    if (cible == _jeu)
        return;
    _jeu = cible;
    [[NSUserDefaults standardUserDefaults] setInteger:cible forKey:@"jeu"];
    // Les touches tenues passent au jeu qui arrive (jeux_choisir les a lâchées dans l'autre).
    jeux_choisir(cible);
    doigts_lab(&_doigts, cible == JEU_LAB);
    _tenues = 0;
    [self envoyer];
}

// Les doigts

- (int)place:(UITouch *)doigt nouvelle:(BOOL)nouvelle
{
    void *p = (__bridge void *)doigt;
    int libre = -1;
    for (int i = 0; i < DOIGTS_MAX; i++)
    {
        if (_poses[i] == p)
            return i;
        if (!_poses[i] && libre < 0)
            libre = i;
    }
    if (nouvelle && libre >= 0)
        _poses[libre] = p;
    return nouvelle ? libre : -1;
}

static int entier(CGFloat v)
{
    return v < 0 ? 0 : (int)v;
}

- (void)touchesBegan:(NSSet<UITouch *> *)doigts withEvent:(UIEvent *)evenement
{
    for (UITouch *d in doigts)
    {
        CGPoint p = [d locationInView:self];
        int i = [self place:d nouvelle:YES], dx, dy;
        doigts_poser(&_doigts, &_planche, i, entier(p.x), entier(p.y));
        if (!_glisse && i >= 0 && doigts_glisse(&_doigts, &dx, &dy) == i)
        {
            _glisse = YES;
            _glisseDepuis = d.timestamp;
        }
    }
    [self envoyer];
}

- (void)touchesMoved:(NSSet<UITouch *> *)doigts withEvent:(UIEvent *)evenement
{
    for (UITouch *d in doigts)
    {
        CGPoint p = [d locationInView:self];
        doigts_bouger(&_doigts, &_planche, [self place:d nouvelle:NO], entier(p.x), entier(p.y));
    }
    int dx, dy;
    if (_glisse && doigts_glisse(&_doigts, &dx, &dy) >= 0)
    {
        _position = glisse_position(_jeu, dx, _planche.ecran[0].l) / 1024.0f;
        [self placer];
    }
    [self envoyer];
}

- (void)lever:(NSSet<UITouch *> *)doigts annules:(BOOL)annules
{
    for (UITouch *d in doigts)
    {
        int i = [self place:d nouvelle:NO], dx, dy;
        if (i < 0)
            continue;
        if (doigts_glisse(&_doigts, &dx, &dy) == i)
        {
            // Le doigt qui glissait : l'autre jeu s'il est allé assez loin ou assez vite, sinon on revient.
            // Un geste qu'iOS reprend ne change pas de jeu.
            int ms = (int)((d.timestamp - _glisseDepuis) * 1000);
            [self poser:annules ? _jeu : glisse_cible(_jeu, dx, dy, ms, _planche.ecran[0].l)];
        }
        doigts_lever(&_doigts, i);
        _poses[i] = NULL;
    }
    [self envoyer];
}

- (void)touchesEnded:(NSSet<UITouch *> *)doigts withEvent:(UIEvent *)evenement
{
    [self lever:doigts annules:NO];
}

- (void)touchesCancelled:(NSSet<UITouch *> *)doigts withEvent:(UIEvent *)evenement
{
    [self lever:doigts annules:YES];
}

- (void)envoyer
{
    uint32_t tenues = doigts_tenues(&_doigts);
    if (tenues != _tenues)
    {
        _tenues = tenues;
        jeux_touches(tenues);
        _touches.tenues = tenues;
    }
    // Le pincement d'abord : le Lab sait alors que le stylet qui se lève n'est pas un toucher.
    int x, y, echelle;
    bool pince = doigts_pince(&_doigts, &x, &y, &echelle);
    if (pince)
        lab_pince(true, x, y, echelle);
    else if (_pince)
        lab_pince(false, 0, 0, 256);
    _pince = pince;
    bool pose = doigts_stylet(&_doigts, &x, &y);
    jeux_stylet(pose, x, y);
}

@end
