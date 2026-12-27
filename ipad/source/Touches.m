// TakoTakt DS sur l'iPad mini : les touches de la DS, sans rien d'autre : L,
// R, SELECT, START, la croix, X Y A B, aux places de la planche
// (disposition.h). En verre sombre, éclairé par le haut, comme celles de
// l'app iPhone (ios/TakoTaktDS/Touches.swift) ; tenues, elles s'allument : de
// l'accent en Compo, en blanc en Live, comme ce qui est choisi à l'écran.
//
// Une touche qui change ne fait redessiner que sa place : le premier iPad
// mini dessine lentement.

#import "Touches.h"

static const char *const NOMS[NB_TOUCHES] = {
    [T_L] = "L", [T_R] = "R", [T_SELECT] = "SELECT", [T_START] = "START",
    [T_X] = "X", [T_Y] = "Y", [T_A] = "A", [T_B] = "B",
};

// Ce que l'ombre et la lueur d'une touche débordent autour d'elle.
static const CGFloat DEBORD = 30;

@implementation Touches
{
    disposition_t _p;
    CGFloat _r, _v, _b;         // la teinte, de 0 à 1
    CGColorSpaceRef _espace;
    CGGradientRef _fond, _verre, _reflet, _creux;
}

static CGGradientRef degrade(CGColorSpaceRef espace, const CGFloat *composantes, size_t n)
{
    return CGGradientCreateWithColorComponents(espace, composantes, NULL, n);
}

#define H(x) ((x) / 255.0f)

- (instancetype)initWithFrame:(CGRect)cadre
{
    self = [super initWithFrame:cadre];
    if (!self)
        return nil;
    self.opaque = YES;
    self.backgroundColor = [UIColor blackColor];
    self.userInteractionEnabled = NO;
    self.contentMode = UIViewContentModeRedraw;
    _r = H(0xF7);
    _v = H(0x73);
    _b = H(0xAD);
    _espace = CGColorSpaceCreateDeviceRGB();
    _fond = degrade(_espace, (CGFloat[]){ H(0x14), H(0x14), H(0x1C), 1, H(0x0A), H(0x0A), H(0x0F), 1 }, 2);
    _verre = degrade(_espace, (CGFloat[]){ H(0x2C), H(0x2C), H(0x37), 1, H(0x1A), H(0x1A), H(0x22), 1 }, 2);
    _reflet = degrade(_espace, (CGFloat[]){ 1, 1, 1, 0.3f, 1, 1, 1, 0 }, 2);
    _creux = degrade(_espace, (CGFloat[]){ H(0x10), H(0x10), H(0x16), 1, H(0x1E), H(0x1E), H(0x27), 1 }, 2);
    return self;
}

- (void)dealloc
{
    CGGradientRelease(_fond);
    CGGradientRelease(_verre);
    CGGradientRelease(_reflet);
    CGGradientRelease(_creux);
    CGColorSpaceRelease(_espace);
}

static CGRect rect(cadre_t c)
{
    return CGRectMake(c.x, c.y, c.l, c.h);
}

- (void)disposer:(const disposition_t *)planche
{
    _p = *planche;
    [self setNeedsDisplay];
}

- (void)salir:(uint32_t)lesquelles
{
    for (int t = 0; t < NB_TOUCHES; t++)
        if (lesquelles & disposition_masque(t))
            [self setNeedsDisplayInRect:CGRectInset(rect(_p.touche[t]), -DEBORD, -DEBORD)];
}

- (void)setTenues:(uint32_t)tenues
{
    uint32_t changees = tenues ^ _tenues;
    _tenues = tenues;
    [self salir:changees];
}

- (void)setTeinte:(uint16_t)teinte
{
    if (teinte == _teinte)
        return;
    _teinte = teinte;
    // Cinq bits par couleur, comme la DS.
    unsigned r = teinte & 31, v = (teinte >> 5) & 31, b = (teinte >> 10) & 31;
    _r = H(r << 3 | r >> 2);
    _v = H(v << 3 | v >> 2);
    _b = H(b << 3 | b >> 2);
    [self salir:_tenues];
}

// Le dessin

static void ombre(CGContextRef ctx, CGFloat dy, CGFloat flou, CGFloat r, CGFloat v, CGFloat b, CGFloat a, CGColorSpaceRef espace)
{
    CGColorRef c = CGColorCreate(espace, (CGFloat[]){ r, v, b, a });
    CGContextSetShadowWithColor(ctx, CGSizeMake(0, dy), flou, c);
    CGColorRelease(c);
}

/// Une touche de verre : son ombre, sa matière, la lumière sur son arête du haut. Tenue : elle éclaire.
- (void)poser:(CGPathRef)forme de:(CGFloat)haut a:(CGFloat)bas allumee:(BOOL)allumee dans:(CGContextRef)ctx
{
    CGFloat r = _r, v = _v, b = _b;
    CGContextSaveGState(ctx);
    if (allumee)
    {
        ombre(ctx, 0, 22, r, v, b, 0.55f, _espace);
        CGContextSetRGBFillColor(ctx, r, v, b, 1);
        CGContextAddPath(ctx, forme);
        CGContextFillPath(ctx);
        ombre(ctx, 0, 4, r, v, b, 0.9f, _espace);
    }
    else
    {
        ombre(ctx, 6, 14, 0, 0, 0, 0.45f, _espace);
        CGContextSetRGBFillColor(ctx, H(0x1A), H(0x1A), H(0x22), 1);
        CGContextAddPath(ctx, forme);
        CGContextFillPath(ctx);
        ombre(ctx, 1, 1.5f, 0, 0, 0, 0.7f, _espace);
    }
    CGContextAddPath(ctx, forme);
    CGContextFillPath(ctx);
    CGContextRestoreGState(ctx);

    CGContextSaveGState(ctx);
    CGContextAddPath(ctx, forme);
    CGContextClip(ctx);
    if (allumee)
    {
        // Du clair au sombre autour de la teinte.
        CGFloat c[12] = { r + (1 - r) * 0.32f, v + (1 - v) * 0.32f, b + (1 - b) * 0.32f, 1, r, v, b, 1,
                          r * 0.84f, v * 0.84f, b * 0.84f, 1 };
        CGGradientRef matiere = degrade(_espace, c, 3);
        CGContextDrawLinearGradient(ctx, matiere, CGPointMake(0, haut), CGPointMake(0, bas), 0);
        CGGradientRelease(matiere);
    }
    else
        CGContextDrawLinearGradient(ctx, _verre, CGPointMake(0, haut), CGPointMake(0, bas), 0);
    // L'arête : un liseré très fin tout autour, et la lumière en haut.
    CGContextAddPath(ctx, forme);
    CGContextSetLineWidth(ctx, 1);
    CGContextSetRGBStrokeColor(ctx, 1, 1, 1, 0.07f);
    CGContextStrokePath(ctx);
    CGContextAddPath(ctx, forme);
    CGContextSetLineWidth(ctx, 1.2f);
    CGContextReplacePathWithStrokedPath(ctx);
    CGContextClip(ctx);
    CGContextDrawLinearGradient(ctx, _reflet, CGPointMake(0, haut), CGPointMake(0, haut + (bas - haut) * 0.55f), 0);
    CGContextRestoreGState(ctx);
}

- (void)ecrire:(const char *)nom dans:(CGRect)cadre taille:(CGFloat)taille sombre:(BOOL)sombre discret:(BOOL)discret espace:(CGFloat)espace
{
    UIColor *couleur = sombre    ? [UIColor colorWithRed:H(0x10) green:H(0x10) blue:H(0x18) alpha:1]
                       : discret ? [UIColor colorWithRed:H(0xB5) green:H(0xB5) blue:H(0xC6) alpha:1]
                                 : [UIColor colorWithRed:H(0xE7) green:H(0xE7) blue:H(0xEF) alpha:1];
    NSDictionary *attributs = @{
        NSFontAttributeName : [UIFont systemFontOfSize:taille weight:UIFontWeightSemibold],
        NSForegroundColorAttributeName : couleur,
        NSKernAttributeName : @(espace),
    };
    NSString *texte = [NSString stringWithUTF8String:nom];
    CGSize place = [texte sizeWithAttributes:attributs];
    [texte drawAtPoint:CGPointMake(CGRectGetMidX(cadre) - (place.width - espace) / 2, CGRectGetMidY(cadre) - place.height / 2)
        withAttributes:attributs];
}

/// La croix, d'une seule pièce : douze coins, ceux du dehors ronds, ceux du dedans à peine. À relâcher.
static CGPathRef forme_croix(const disposition_t *p)
{
    CGRect c = rect(p->croix);
    CGFloat s = c.size.width, bras = p->touche[T_HAUT].l, o = (s - bras) / 2;
    CGFloat dehors = s * 0.08f, dedans = s * 0.04f;
    const CGFloat coins[12][3] = {
        { o + bras, 0, dehors }, { o + bras, o, dedans }, { s, o, dehors }, { s, o + bras, dehors },
        { o + bras, o + bras, dedans }, { o + bras, s, dehors }, { o, s, dehors }, { o, o + bras, dedans },
        { 0, o + bras, dehors }, { 0, o, dehors }, { o, o, dedans }, { o, 0, dehors },
    };
    CGMutablePathRef chemin = CGPathCreateMutable();
    CGPathMoveToPoint(chemin, NULL, c.origin.x + s / 2, c.origin.y);
    for (int i = 0; i < 12; i++)
    {
        const CGFloat *coin = coins[i], *suivant = coins[(i + 1) % 12];
        CGPathAddArcToPoint(chemin, NULL, c.origin.x + coin[0], c.origin.y + coin[1], c.origin.x + suivant[0],
                            c.origin.y + suivant[1], coin[2]);
    }
    CGPathCloseSubpath(chemin);
    return chemin;
}

/// Un chevron au milieu d'un bras de la croix : vers le haut, le bas, la gauche, la droite.
static void chevron(CGContextRef ctx, int sens, CGRect cadre, CGFloat k)
{
    // Dans un carré de 14, agrandi k fois.
    static const CGFloat points[4][3][2] = {
        { { 3, 9 }, { 7, 5 }, { 11, 9 } },
        { { 3, 5 }, { 7, 9 }, { 11, 5 } },
        { { 9, 3 }, { 5, 7 }, { 9, 11 } },
        { { 5, 3 }, { 9, 7 }, { 5, 11 } },
    };
    CGFloat x = CGRectGetMidX(cadre) - 7 * k, y = CGRectGetMidY(cadre) - 7 * k;
    CGContextSetLineWidth(ctx, 2 * k);
    CGContextSetLineCap(ctx, kCGLineCapRound);
    CGContextSetLineJoin(ctx, kCGLineJoinRound);
    CGContextMoveToPoint(ctx, x + points[sens][0][0] * k, y + points[sens][0][1] * k);
    for (int i = 1; i < 3; i++)
        CGContextAddLineToPoint(ctx, x + points[sens][i][0] * k, y + points[sens][i][1] * k);
    CGContextStrokePath(ctx);
}

- (BOOL)tenue:(int)t
{
    return (_tenues & disposition_masque(t)) != 0;
}

- (void)drawRect:(CGRect)sale
{
    CGContextRef ctx = UIGraphicsGetCurrentContext();
    if (!ctx)
        return;
    // La matière de la coque.
    CGContextDrawLinearGradient(ctx, _fond, CGPointZero, CGPointMake(0, self.bounds.size.height), 0);
    if (!_p.planche.l)
        return;
    CGFloat r = _r, v = _v, b = _b;

    // Les gâchettes, SELECT et START : des pastilles.
    for (int t = T_L; t <= T_START; t++)
    {
        CGRect c = rect(_p.touche[t]);
        if (!CGRectIntersectsRect(CGRectInset(c, -DEBORD, -DEBORD), sale))
            continue;
        BOOL allumee = [self tenue:t];
        CGPathRef forme = CGPathCreateWithRoundedRect(c, c.size.height / 2, c.size.height / 2, NULL);
        [self poser:forme de:CGRectGetMinY(c) a:CGRectGetMaxY(c) allumee:allumee dans:ctx];
        CGPathRelease(forme);
        if (t <= T_R)
            [self ecrire:NOMS[t] dans:c taille:c.size.height * 0.36f sombre:allumee discret:NO espace:0];
        else
            [self ecrire:NOMS[t] dans:c taille:c.size.height * 0.3f sombre:allumee discret:YES espace:0.5f];
    }

    // La croix : une pièce, un creux au milieu ; un bras tenu s'éclaire.
    CGRect croix = rect(_p.croix);
    if (CGRectIntersectsRect(CGRectInset(croix, -DEBORD, -DEBORD), sale))
    {
        CGPathRef forme = forme_croix(&_p);
        [self poser:forme de:CGRectGetMinY(croix) a:CGRectGetMaxY(croix) allumee:NO dans:ctx];
        CGPathRelease(forme);
        CGFloat bras = rect(_p.touche[T_HAUT]).size.width, rayon = bras * 0.27f;
        CGPoint centre = CGPointMake(CGRectGetMidX(croix), CGRectGetMidY(croix));
        CGContextSaveGState(ctx);
        CGContextAddEllipseInRect(ctx, CGRectMake(centre.x - rayon, centre.y - rayon, 2 * rayon, 2 * rayon));
        CGContextClip(ctx);
        CGContextDrawRadialGradient(ctx, _creux, centre, 0, centre, rayon, 0);
        CGContextRestoreGState(ctx);
        for (int t = T_HAUT; t <= T_DROITE; t++)
        {
            CGRect c = rect(_p.touche[t]);
            BOOL allumee = [self tenue:t];
            if (allumee)
            {
                CGGradientRef lueur = degrade(_espace, (CGFloat[]){ r, v, b, 0.55f, r, v, b, 0 }, 2);
                CGPoint milieu = CGPointMake(CGRectGetMidX(c), CGRectGetMidY(c));
                CGContextSaveGState(ctx);
                CGContextClipToRect(ctx, c);
                CGContextDrawRadialGradient(ctx, lueur, milieu, 0, milieu, MIN(c.size.width, c.size.height) / 2, 0);
                CGContextRestoreGState(ctx);
                CGGradientRelease(lueur);
                CGContextSetRGBStrokeColor(ctx, r, v, b, 1);
            }
            else
                CGContextSetRGBStrokeColor(ctx, H(0xB5), H(0xB5), H(0xC6), 1);
            chevron(ctx, t - T_HAUT, c, bras / 42);
        }
    }

    // X Y A B : des ronds.
    for (int t = T_X; t <= T_B; t++)
    {
        CGRect c = rect(_p.touche[t]);
        if (!CGRectIntersectsRect(CGRectInset(c, -DEBORD, -DEBORD), sale))
            continue;
        BOOL allumee = [self tenue:t];
        CGPathRef forme = CGPathCreateWithEllipseInRect(c, NULL);
        [self poser:forme de:CGRectGetMinY(c) a:CGRectGetMaxY(c) allumee:allumee dans:ctx];
        CGPathRelease(forme);
        [self ecrire:NOMS[t] dans:c taille:c.size.height * 0.36f sombre:allumee discret:NO espace:0];
    }
}

@end
