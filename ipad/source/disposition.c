// TakoTakt DS sur l'iPad mini : la disposition et les doigts (disposition.h).

#include <stdlib.h>
#include <string.h>

#include "../../ios/TakoTaktDS/Pont.h"
#include "disposition.h"

enum { HAUT, BAS };

// Les deux planches, mesurées depuis leur coin : les écrans et leur
// agrandissement, la croix, les touches, puis ce qu'elles prennent sous le
// doigt. Les bras de la croix font le tiers de son côté.
typedef struct
{
    int16_t l, h;
    cadre_t ecran[2];
    int16_t echelle[2];
    cadre_t croix;
    cadre_t l_, r, select, start;
    int16_t bx, by, diametre, ecart;    // X Y A B : leur centre commun, leur diamètre, du centre à chacun
    int16_t marge, portee, mort;
} planche_t;

static const planche_t COUCHEE = {
    .l = 1024, .h = 768,
    .ecran = { { 256, 0, 512, 384 }, { 256, 384, 512, 384 } },
    .echelle = { 2, 2 },
    .croix = { 20, 360, 216, 216 },
    .l_ = { 28, 232, 200, 72 }, .r = { 796, 232, 200, 72 },
    .select = { 64, 648, 128, 56 }, .start = { 832, 648, 128, 56 },
    .bx = 896, .by = 468, .diametre = 80, .ecart = 72,
    .marge = 14, .portee = 128, .mort = 14,
};

static const planche_t DEBOUT = {
    .l = 768, .h = 1024,
    .ecran = { { 128, 64, 512, 384 }, { 0, 448, 768, 576 } },
    .echelle = { 2, 3 },
    .croix = { 4, 168, 120, 120 },
    .l_ = { 8, 16, 112, 64 }, .r = { 648, 16, 112, 64 },
    .select = { 12, 364, 104, 48 }, .start = { 652, 364, 104, 48 },
    .bx = 704, .by = 228, .diametre = 44, .ecart = 38,
    .marge = 8, .portee = 64, .mort = 8,
};

static cadre_t place(cadre_t c, int ox, int oy)
{
    c.x = (int16_t)(c.x + ox);
    c.y = (int16_t)(c.y + oy);
    return c;
}

static cadre_t rond(int cx, int cy, int diametre)
{
    return (cadre_t){ (int16_t)(cx - diametre / 2), (int16_t)(cy - diametre / 2), (int16_t)diametre, (int16_t)diametre };
}

void disposition_faire(disposition_t *d, int largeur, int hauteur)
{
    memset(d, 0, sizeof(*d));
    d->couche = largeur > hauteur;
    const planche_t *p = d->couche ? &COUCHEE : &DEBOUT;
    int ox = (largeur - p->l) / 2, oy = (hauteur - p->h) / 2;
    d->planche = (cadre_t){ (int16_t)ox, (int16_t)oy, p->l, p->h };
    for (int e = 0; e < 2; e++)
    {
        d->ecran[e] = place(p->ecran[e], ox, oy);
        d->echelle[e] = p->echelle[e];
    }
    d->croix = place(p->croix, ox, oy);
    d->touche[T_L] = place(p->l_, ox, oy);
    d->touche[T_R] = place(p->r, ox, oy);
    d->touche[T_SELECT] = place(p->select, ox, oy);
    d->touche[T_START] = place(p->start, ox, oy);

    // La croix : un bras en haut, en bas, à gauche, à droite.
    cadre_t c = d->croix;
    int16_t bras = (int16_t)(c.l / 3), bout = (int16_t)((c.l - bras) / 2);
    d->touche[T_HAUT] = (cadre_t){ (int16_t)(c.x + bout), c.y, bras, bout };
    d->touche[T_BAS] = (cadre_t){ (int16_t)(c.x + bout), (int16_t)(c.y + c.h - bout), bras, bout };
    d->touche[T_GAUCHE] = (cadre_t){ c.x, (int16_t)(c.y + bout), bout, bras };
    d->touche[T_DROITE] = (cadre_t){ (int16_t)(c.x + c.l - bout), (int16_t)(c.y + bout), bout, bras };

    // X Y A B, comme sur la console : X en haut, Y à gauche, A à droite, B en bas.
    int bx = p->bx + ox, by = p->by + oy;
    d->touche[T_X] = rond(bx, by - p->ecart, p->diametre);
    d->touche[T_Y] = rond(bx - p->ecart, by, p->diametre);
    d->touche[T_A] = rond(bx + p->ecart, by, p->diametre);
    d->touche[T_B] = rond(bx, by + p->ecart, p->diametre);

    d->marge = p->marge;
    d->portee = p->portee;
    d->mort = p->mort;
}

static bool dans(cadre_t c, int x, int y, int marge)
{
    return x >= c.x - marge && x < c.x + c.l + marge && y >= c.y - marge && y < c.y + c.h + marge;
}

int disposition_touche(const disposition_t *d, int x, int y)
{
    if (dans(d->ecran[HAUT], x, y, 0) || dans(d->ecran[BAS], x, y, 0))
        return T_AUCUNE;

    // La croix : l'angle autour de son centre, hors de son creux.
    int dx = x - (d->croix.x + d->croix.l / 2), dy = y - (d->croix.y + d->croix.h / 2);
    int r2 = dx * dx + dy * dy;
    if (r2 < d->portee * d->portee)
    {
        if (r2 < d->mort * d->mort)
            return T_AUCUNE;
        if (abs(dx) > abs(dy))
            return dx < 0 ? T_GAUCHE : T_DROITE;
        return dy < 0 ? T_HAUT : T_BAS;
    }

    // Les autres : la plus proche de celles qui prennent ce point.
    static const int8_t AUTRES[] = { T_L, T_R, T_SELECT, T_START, T_X, T_Y, T_A, T_B };
    int trouvee = T_AUCUNE, plus_pres = 0;
    for (unsigned i = 0; i < sizeof(AUTRES); i++)
    {
        cadre_t c = d->touche[AUTRES[i]];
        if (!dans(c, x, y, d->marge))
            continue;
        // Au double, pour rester en entiers : le centre d'un cadre impair tombe entre deux points.
        int ex = 2 * x + 1 - (2 * c.x + c.l), ey = 2 * y + 1 - (2 * c.y + c.h);
        int e2 = ex * ex + ey * ey;
        if (trouvee == T_AUCUNE || e2 < plus_pres)
        {
            trouvee = AUTRES[i];
            plus_pres = e2;
        }
    }
    return trouvee;
}

uint32_t disposition_masque(int touche)
{
    static const uint32_t MASQUES[NB_TOUCHES] = {
        [T_L] = TAKO_L, [T_R] = TAKO_R, [T_SELECT] = TAKO_SELECT, [T_START] = TAKO_START,
        [T_HAUT] = TAKO_HAUT, [T_BAS] = TAKO_BAS, [T_GAUCHE] = TAKO_GAUCHE, [T_DROITE] = TAKO_DROITE,
        [T_X] = TAKO_X, [T_Y] = TAKO_Y, [T_A] = TAKO_A, [T_B] = TAKO_B,
    };
    return touche >= 0 && touche < NB_TOUCHES ? MASQUES[touche] : 0;
}

// Les doigts

enum
{
    LIBRE,      // pas posé
    STYLET,
    TOUCHE,     // tient une touche
    RIEN,       // posé, sans rien sous lui
    GLISSE,     // glisse l'écran du haut
    PINCE,      // un des deux d'un pincement
    INERTE,     // posé quand la planche a changé : plus rien avant de se lever
};

void doigts_init(doigts_t *g)
{
    memset(g, 0, sizeof(*g));
    for (int i = 0; i < DOIGTS_MAX; i++)
        g->doigt[i].touche = T_AUCUNE;
    g->ecart = g->ecart_pose = 256;
}

static bool connu(int doigt)
{
    return doigt >= 0 && doigt < DOIGTS_MAX;
}

// Le premier doigt qui a ce rôle (−1 : aucun), après « apres ».
static int celui(const doigts_t *g, int role, int apres)
{
    for (int i = apres + 1; i < DOIGTS_MAX; i++)
        if (g->doigt[i].role == role)
            return i;
    return -1;
}

static void stylet_en(doigts_t *g, const disposition_t *d, int x, int y)
{
    int e = d->echelle[BAS] > 0 ? d->echelle[BAS] : 1;
    // Sorti de l'écran, il reste à son bord.
    int px = x < d->ecran[BAS].x ? 0 : (x - d->ecran[BAS].x) / e;
    int py = y < d->ecran[BAS].y ? 0 : (y - d->ecran[BAS].y) / e;
    g->sx = (int16_t)(px > DS_LARGEUR - 1 ? DS_LARGEUR - 1 : px);
    g->sy = (int16_t)(py > DS_HAUTEUR - 1 ? DS_HAUTEUR - 1 : py);
}

static void sous_le_doigt(doigts_t *g, const disposition_t *d, int doigt, int x, int y)
{
    int t = disposition_touche(d, x, y);
    g->doigt[doigt].role = t == T_AUCUNE ? RIEN : TOUCHE;
    g->doigt[doigt].touche = (int8_t)t;
}

// La racine entière (l'écart de deux doigts : pas de quoi lier la bibliothèque des flottants).
static int32_t racine(int32_t n)
{
    int32_t r = 0, bit = 1 << 30;
    while (bit > n)
        bit >>= 2;
    for (; bit; bit >>= 2)
    {
        if (n >= r + bit)
        {
            n -= r + bit;
            r = (r >> 1) + bit;
        }
        else
            r >>= 1;
    }
    return r;
}

// Le pincement, d'après ses deux doigts : leur milieu, leur écart.
static void pince_mesurer(doigts_t *g, const disposition_t *d, bool pose)
{
    int a = celui(g, PINCE, -1), b = celui(g, PINCE, a);
    if (a < 0 || b < 0)
        return;
    int e = d->echelle[BAS] > 0 ? d->echelle[BAS] : 1;
    int32_t dx = g->doigt[a].x - g->doigt[b].x, dy = g->doigt[a].y - g->doigt[b].y;
    int32_t ecart = racine(dx * dx + dy * dy);
    // Deux doigts presque joints : sans plancher, un rien les écarterait dix fois.
    if (ecart < 16 * e)
        ecart = 16 * e;
    if (pose)
        g->ecart_pose = ecart;
    g->ecart = ecart;
    int mx = ((g->doigt[a].x + g->doigt[b].x) / 2 - d->ecran[BAS].x) / e;
    int my = ((g->doigt[a].y + g->doigt[b].y) / 2 - d->ecran[BAS].y) / e;
    g->mx = (int16_t)(mx < 0 ? 0 : (mx > DS_LARGEUR - 1 ? DS_LARGEUR - 1 : mx));
    g->my = (int16_t)(my < 0 ? 0 : (my > DS_HAUTEUR - 1 ? DS_HAUTEUR - 1 : my));
}

// Le pincement finit : ses doigts encore posés ne font plus rien.
static void pince_finir(doigts_t *g)
{
    for (int i = 0; i < DOIGTS_MAX; i++)
        if (g->doigt[i].role == PINCE)
            g->doigt[i].role = RIEN;
}

void doigts_lab(doigts_t *g, bool lab)
{
    if (g->lab != lab)
        pince_finir(g);
    g->lab = lab;
}

void doigts_poser(doigts_t *g, const disposition_t *d, int doigt, int x, int y)
{
    if (!connu(doigt))
        return;
    g->doigt[doigt].x = (int16_t)x;
    g->doigt[doigt].y = (int16_t)y;
    g->doigt[doigt].touche = T_AUCUNE;
    int stylet = celui(g, STYLET, -1);
    bool pince = celui(g, PINCE, -1) >= 0, glisse = celui(g, GLISSE, -1) >= 0;
    if (dans(d->ecran[BAS], x, y, 0))
    {
        if (stylet < 0 && !pince && !glisse)
        {
            g->doigt[doigt].role = STYLET;
            stylet_en(g, d, x, y);
        }
        else if (stylet >= 0 && !pince && g->lab)
        {
            // Le second doigt, dans le Lab : le premier n'est plus le stylet.
            g->doigt[stylet].role = PINCE;
            g->doigt[doigt].role = PINCE;
            pince_mesurer(g, d, true);
        }
        else
            g->doigt[doigt].role = RIEN;    // un seul stylet
        return;
    }
    if (dans(d->ecran[HAUT], x, y, 0) && stylet < 0 && !pince && !glisse)
    {
        g->doigt[doigt].role = GLISSE;
        g->gx = (int16_t)x;
        g->gy = (int16_t)y;
        return;
    }
    sous_le_doigt(g, d, doigt, x, y);
}

void doigts_bouger(doigts_t *g, const disposition_t *d, int doigt, int x, int y)
{
    if (!connu(doigt))
        return;
    g->doigt[doigt].x = (int16_t)x;
    g->doigt[doigt].y = (int16_t)y;
    switch (g->doigt[doigt].role)
    {
    case STYLET:
        stylet_en(g, d, x, y);
        break;
    case PINCE:
        pince_mesurer(g, d, false);
        break;
    case TOUCHE:
    case RIEN:
        sous_le_doigt(g, d, doigt, x, y);
        break;
    default:
        break;
    }
}

void doigts_lever(doigts_t *g, int doigt)
{
    if (!connu(doigt))
        return;
    if (g->doigt[doigt].role == PINCE)
        pince_finir(g);
    g->doigt[doigt].role = LIBRE;
    g->doigt[doigt].touche = T_AUCUNE;
}

void doigts_tous_lever(doigts_t *g)
{
    for (int i = 0; i < DOIGTS_MAX; i++)
        if (g->doigt[i].role != LIBRE)
        {
            g->doigt[i].role = INERTE;
            g->doigt[i].touche = T_AUCUNE;
        }
}

uint32_t doigts_tenues(const doigts_t *g)
{
    uint32_t m = 0;
    for (int i = 0; i < DOIGTS_MAX; i++)
        if (g->doigt[i].role == TOUCHE)
            m |= disposition_masque(g->doigt[i].touche);
    return m;
}

bool doigts_stylet(const doigts_t *g, int *x, int *y)
{
    *x = g->sx;
    *y = g->sy;
    return celui(g, STYLET, -1) >= 0;
}

int doigts_glisse(const doigts_t *g, int *dx, int *dy)
{
    int i = celui(g, GLISSE, -1);
    *dx = i < 0 ? 0 : g->doigt[i].x - g->gx;
    *dy = i < 0 ? 0 : g->doigt[i].y - g->gy;
    return i;
}

bool doigts_pince(const doigts_t *g, int *x, int *y, int *echelle)
{
    if (celui(g, PINCE, -1) < 0)
        return false;
    *x = g->mx;
    *y = g->my;
    *echelle = (int)((256 * g->ecart + g->ecart_pose / 2) / g->ecart_pose);
    return true;
}

// D'un jeu à l'autre

int glisse_position(int jeu, int dx, int largeur)
{
    int p = (jeu ? 1024 : 0) - dx * 1024 / (largeur > 0 ? largeur : 1);
    if (p < 0)
        return p / 4;
    if (p > 1024)
        return 1024 + (p - 1024) / 4;
    return p;
}

int glisse_cible(int jeu, int dx, int dy, int ms, int largeur)
{
    bool vif = ms < 300 && abs(dx) > largeur / 10, loin = abs(dx) > largeur / 4;
    if (abs(dx) > abs(dy) && (vif || loin))
        return dx < 0 ? 1 : 0;
    return jeu ? 1 : 0;
}
