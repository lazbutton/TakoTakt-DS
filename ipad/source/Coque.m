// TakoTakt DS sur l'iPad mini : la coque.
//
// Les deux écrans de la DS, en pixels : chacun est une couche que l'iPad
// agrandit d'un nombre entier de fois, sans lissage (disposition.h). À chaque
// image de l'iPad, ce que la console a dessiné de nouveau (tako_ecrans) passe
// à sa couche. Les touches sont dessous (Touches.m). Les doigts : le premier
// posé sur l'écran du bas est le stylet, les autres tiennent une touche
// (disposition.c les range).

#import <QuartzCore/QuartzCore.h>

#include "../../ios/TakoTaktDS/Pont.h"
#import "Coque.h"
#import "Touches.h"
#include "disposition.h"
#include "ipad.h"

#define OCTETS_ECRAN (DS_LARGEUR * DS_HAUTEUR * 4)

@implementation Coque
{
    disposition_t _planche;
    doigts_t _doigts;
    void *_poses[DOIGTS_MAX];           // le doigt d'iOS à chaque place (jamais lu, seulement comparé)
    Touches *_touches;
    CALayer *_ecrans[2];
    uint32_t *_neufs[2], *_montres[2];  // ce que la console vient de donner, ce que les couches montrent
    uint32_t _numero;                   // la dernière image lue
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

    _touches = [[Touches alloc] initWithFrame:self.bounds];
    [self addSubview:_touches];
    for (int e = 0; e < 2; e++)
    {
        _neufs[e] = calloc(1, OCTETS_ECRAN);
        _montres[e] = calloc(1, OCTETS_ECRAN);
        CALayer *c = [CALayer layer];
        c.backgroundColor = [UIColor blackColor].CGColor;
        c.opaque = YES;
        // Chaque pixel de la DS en un carré net.
        c.magnificationFilter = kCAFilterNearest;
        c.minificationFilter = kCAFilterNearest;
        c.contentsGravity = kCAGravityResize;
        // Une image remplace l'autre d'un coup, sans fondu.
        c.actions = @{ @"contents" : [NSNull null], @"bounds" : [NSNull null], @"position" : [NSNull null] };
        [self.layer addSublayer:c];
        _ecrans[e] = c;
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
    [self envoyer];
    for (int e = 0; e < 2; e++)
    {
        cadre_t c = p.ecran[e];
        _ecrans[e].frame = CGRectMake(c.x, c.y, c.l, c.h);
    }
    _touches.frame = self.bounds;
    [_touches disposer:&p];
}

// Les écrans

- (void)montrer:(int)e
{
    CFDataRef octets = CFDataCreate(NULL, (const UInt8 *)_montres[e], OCTETS_ECRAN);
    CGDataProviderRef source = CGDataProviderCreateWithCFData(octets);
    // Rouge, vert, bleu, puis un octet qui ne sert pas : l'ordre de tako_ecrans.
    CGImageRef image = CGImageCreate(DS_LARGEUR, DS_HAUTEUR, 8, 32, DS_LARGEUR * 4, _espace,
                                     (CGBitmapInfo)kCGImageAlphaNoneSkipLast | kCGBitmapByteOrder32Big, source, NULL,
                                     false, kCGRenderingIntentDefault);
    _ecrans[e].contents = (__bridge id)image;
    CGImageRelease(image);
    CGDataProviderRelease(source);
    CFRelease(octets);
}

- (void)rafraichir
{
    uint32_t n = tako_ecrans(_numero, _neufs[0], _neufs[1]);
    if (n != _numero)
    {
        _numero = n;
        for (int e = 0; e < 2; e++)
            if (memcmp(_neufs[e], _montres[e], OCTETS_ECRAN))
            {
                memcpy(_montres[e], _neufs[e], OCTETS_ECRAN);
                [self montrer:e];
            }
    }
    // Les touches tenues s'allument de la teinte de ce qui est choisi à l'écran.
    uint16_t teinte = ipad_teinte();
    if (teinte && teinte != _teinte)
    {
        _teinte = teinte;
        _touches.teinte = teinte;
    }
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
        doigts_poser(&_doigts, &_planche, [self place:d nouvelle:YES], entier(p.x), entier(p.y));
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
    [self envoyer];
}

- (void)touchesEnded:(NSSet<UITouch *> *)doigts withEvent:(UIEvent *)evenement
{
    for (UITouch *d in doigts)
    {
        int i = [self place:d nouvelle:NO];
        if (i < 0)
            continue;
        doigts_lever(&_doigts, i);
        _poses[i] = NULL;
    }
    [self envoyer];
}

- (void)touchesCancelled:(NSSet<UITouch *> *)doigts withEvent:(UIEvent *)evenement
{
    [self touchesEnded:doigts withEvent:evenement];
}

- (void)envoyer
{
    uint32_t tenues = doigts_tenues(&_doigts);
    if (tenues != _tenues)
    {
        _tenues = tenues;
        tako_touches(tenues);
        _touches.tenues = tenues;
    }
    int x, y;
    bool pose = doigts_stylet(&_doigts, &x, &y);
    tako_stylet(pose, x, y);
}

@end
