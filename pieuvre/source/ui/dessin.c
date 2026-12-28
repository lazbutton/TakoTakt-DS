// TakoTakt DS : dessin en couleurs 16 bits.

#include <stdarg.h>
#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "../../../source/coeur/commun.h"
#include "dessin.h"

static uint16_t tampon[2][HAUTEUR * LARGEUR] __attribute__((aligned(32)));
static uint16_t *vram[2];
static int sale_min[2] = { 0, 0 }, sale_max[2] = { HAUTEUR - 1, HAUTEUR - 1 };
static int ecran;
static uint16_t *px;
static int cx0, cy0, cx1 = LARGEUR, cy1 = HAUTEUR;   // découpe [x0, x1[

#define NB_ZONES 192
static struct
{
    uint32_t cle, sig;
} zones[2][NB_ZONES];
static int nb_zones[2];
static uint32_t empreinte[2], empreinte_prec[2];   // les clés vues pendant un passage
static bool frais[2];

// Palettes : toutes sur la grille 15 bits (celles des maquettes).
#define T_BLEU    RVB5(15, 20, 30)
#define T_VERT    RVB5(9, 24, 17)
#define T_VIOLET  RVB5(24, 18, 29)
#define T_CYAN    RVB5(10, 25, 26)
#define T_ROUGE   RVB5(30, 9, 8)
#define T_ROSE    RVB5(30, 14, 21)
#define T_LILAS   RVB5(21, 15, 31)
#define T_CITRON  RVB5(29, 28, 11)
#define T_MENTHE  RVB5(11, 28, 22)

// L'accent (et la piste Accords), puis Basse, Arpège, Mélodie, Batterie.
// La piste qui prendrait la teinte de l'accent en prend une autre.
static const couleur_t PALETTES[NB_PALETTES][6] =
{
    [PALETTE_ROSE] = { T_ROSE, T_ROSE, T_BLEU, T_VERT, T_VIOLET, T_CYAN },
    [PALETTE_LILAS] = { T_LILAS, T_LILAS, T_BLEU, T_VERT, T_ROSE, T_CYAN },
    [PALETTE_MENTHE] = { T_MENTHE, T_MENTHE, T_BLEU, T_LILAS, T_ROSE, T_CYAN },
    [PALETTE_CITRON] = { T_CITRON, T_CITRON, T_BLEU, T_VERT, T_VIOLET, T_CYAN },
};

palette_t PAL;
static int palette_n = -1;

void palette_choisir(int n)
{
    if (n < 0 || n >= NB_PALETTES)
        n = PALETTE_ROSE;
    palette_n = n;
    // Les fonds « encre »
    PAL.ecran = RVB5(1, 1, 2);
    PAL.facade = RVB5(2, 2, 3);
    PAL.panneau = RVB5(3, 3, 4);
    PAL.case_ = RVB5(4, 4, 5);
    PAL.releve = RVB5(5, 5, 6);
    PAL.creux = RVB5(7, 7, 8);
    PAL.eteint = RVB5(9, 9, 11);
    PAL.discret = RVB5(12, 12, 14);
    PAL.legende = RVB5(18, 18, 20);
    PAL.second = RVB5(22, 22, 24);
    PAL.texte = RVB5(28, 28, 29);
    PAL.blanc = RVB5(30, 30, 31);
    PAL.ivoire = RVB5(28, 28, 29);
    PAL.ivoire_ombre = RVB5(23, 23, 25);
    // Les rôles
    PAL.accent = PALETTES[n][0];
    PAL.ok = T_VERT;
    PAL.attente = T_CITRON;
    PAL.alerte = T_ROUGE;
    PAL.bleu = T_BLEU;
    PAL.lilas = T_LILAS;
    PAL.rouge = T_ROUGE;
    for (int t = 0; t < 5; t++)
        PAL.piste[t] = PALETTES[n][1 + t];
}

int palette_choisie(void)
{
    return palette_n;
}

couleur_t palette_accent(int n)
{
    return PALETTES[n < 0 || n >= NB_PALETTES ? 0 : n][0];
}

couleur_t palette_piste(int n, int piste)
{
    return PALETTES[n < 0 || n >= NB_PALETTES ? 0 : n][1 + (piste < 0 || piste > 4 ? 0 : piste)];
}

// L'écran du bas en Live est aussi noir que celui du haut.
static bool bas_sombre;

void dessin_bas_sombre(bool sombre)
{
    bas_sombre = sombre;
}

static couleur_t fond_de(int e)
{
    return e == HAUT || bas_sombre ? C_ECRAN : C_FACADE;
}

couleur_t d_fond(void)
{
    return fond_de(ecran);
}

void dessin_init(void)
{
    videoSetMode(MODE_5_2D);
    videoSetModeSub(MODE_5_2D);
    vramSetBankA(VRAM_A_MAIN_BG);
    vramSetBankC(VRAM_C_SUB_BG);
    lcdMainOnTop();
    int h = bgInit(3, BgType_Bmp16, BgSize_B16_256x256, 0, 0);
    int b = bgInitSub(3, BgType_Bmp16, BgSize_B16_256x256, 0, 0);
    vram[HAUT] = bgGetGfxPtr(h);
    vram[BAS] = bgGetGfxPtr(b);
    if (palette_n < 0)
        palette_choisir(PALETTE_ROSE);
    for (int e = 0; e < 2; e++)
    {
        for (int i = 0; i < HAUTEUR * LARGEUR; i++)
            tampon[e][i] = fond_de(e);
        sale_min[e] = 0;
        sale_max[e] = HAUTEUR - 1;
    }
    dessin_ecran(HAUT);
    dessin_envoyer();
}

void dessin_envoyer(void)
{
    for (int e = 0; e < 2; e++)
    {
        if (sale_min[e] > sale_max[e])
            continue;
        uint16_t *src = &tampon[e][sale_min[e] * LARGEUR];
        int n = (sale_max[e] - sale_min[e] + 1) * LARGEUR * 2;
        DC_FlushRange(src, n);
        dmaCopyWords(3, src, vram[e] + sale_min[e] * LARGEUR, n);
        sale_min[e] = HAUTEUR;
        sale_max[e] = -1;
    }
}

const uint16_t *dessin_image(int e)
{
    return tampon[e];
}

void dessin_ecran(int e)
{
    ecran = e;
    px = tampon[e];
    d_clip_tout();
}

static inline void salir(int y0, int y1)
{
    if (y0 < sale_min[ecran])
        sale_min[ecran] = y0;
    if (y1 > sale_max[ecran])
        sale_max[ecran] = y1;
}

void d_clip(int x, int y, int l, int h)
{
    cx0 = x < 0 ? 0 : x;
    cy0 = y < 0 ? 0 : y;
    cx1 = x + l > LARGEUR ? LARGEUR : x + l;
    cy1 = y + h > HAUTEUR ? HAUTEUR : y + h;
}

void d_clip_tout(void)
{
    cx0 = cy0 = 0;
    cx1 = LARGEUR;
    cy1 = HAUTEUR;
}

void d_clip_et(int x, int y, int l, int h)
{
    if (x > cx0)
        cx0 = x;
    if (y > cy0)
        cy0 = y;
    if (x + l < cx1)
        cx1 = x + l;
    if (y + h < cy1)
        cy1 = y + h;
}

decoupe_t d_clip_lire(void)
{
    decoupe_t d = { (int16_t)cx0, (int16_t)cy0, (int16_t)cx1, (int16_t)cy1 };
    return d;
}

void d_clip_remettre(decoupe_t d)
{
    cx0 = d.x0;
    cy0 = d.y0;
    cx1 = d.x1;
    cy1 = d.y1;
}

couleur_t melange(couleur_t a, couleur_t b, int t)
{
    if (t <= 0)
        return a;
    if (t >= 15)
        return b;
    int ar = a & 31, ag = (a >> 5) & 31, ab = (a >> 10) & 31;
    int br = b & 31, bg = (b >> 5) & 31, bb = (b >> 10) & 31;
    ar += ((br - ar) * t * 17 + 128) >> 8;
    ag += ((bg - ag) * t * 17 + 128) >> 8;
    ab += ((bb - ab) * t * 17 + 128) >> 8;
    return (couleur_t)(0x8000 | (ab << 10) | (ag << 5) | ar);
}

static inline void point(int x, int y, couleur_t c, int a)
{
    if (x < cx0 || x >= cx1 || y < cy0 || y >= cy1 || a <= 0)
        return;
    uint16_t *p = &px[y * LARGEUR + x];
    *p = a >= 15 ? c : melange(*p, c, a);
}

void d_rect(int x, int y, int l, int h, couleur_t c)
{
    int x0 = x < cx0 ? cx0 : x, x1 = x + l > cx1 ? cx1 : x + l;
    int y0 = y < cy0 ? cy0 : y, y1 = y + h > cy1 ? cy1 : y + h;
    if (x0 >= x1 || y0 >= y1)
        return;
    salir(y0, y1 - 1);
    uint32_t c2 = c | ((uint32_t)c << 16);
    for (int j = y0; j < y1; j++)
    {
        uint16_t *p = &px[j * LARGEUR + x0];
        int n = x1 - x0;
        if (((uintptr_t)p & 2) && n)
        {
            *p++ = c;
            n--;
        }
        uint32_t *q = (uint32_t *)p;
        for (; n >= 2; n -= 2)
            *q++ = c2;
        if (n)
            *(uint16_t *)q = c;
    }
}

void d_arrondi(int x, int y, int l, int h, int r, couleur_t c)
{
    if (r > 8)
        r = 8;
    if (r * 2 > h)
        r = h / 2;
    if (r * 2 > l)
        r = l / 2;
    if (r <= 0)
    {
        d_rect(x, y, l, h, c);
        return;
    }
    d_rect(x + r, y, l - 2 * r, h, c);
    d_rect(x, y + r, r, h - 2 * r, c);
    d_rect(x + l - r, y + r, r, h - 2 * r, c);
    salir(y < 0 ? 0 : y, y + h - 1 >= HAUTEUR ? HAUTEUR - 1 : y + h - 1);
    const uint8_t *m = COINS[r];
    for (int j = 0; j < r; j++)
    {
        for (int i = 0; i < r; i++)
        {
            int a = m[j * 8 + i];
            point(x + i, y + j, c, a);
            point(x + l - 1 - i, y + j, c, a);
            point(x + i, y + h - 1 - j, c, a);
            point(x + l - 1 - i, y + h - 1 - j, c, a);
        }
    }
}

void d_cadre(int x, int y, int l, int h, int r, couleur_t c)
{
    if (r > 8)
        r = 8;
    if (r * 2 > h)
        r = h / 2;
    d_rect(x + r, y, l - 2 * r, 1, c);
    d_rect(x + r, y + h - 1, l - 2 * r, 1, c);
    d_rect(x, y + r, 1, h - 2 * r, c);
    d_rect(x + l - 1, y + r, 1, h - 2 * r, c);
    if (r <= 0)
        return;
    // Le contour d'un coin : la couverture du disque moins celle du disque
    // d'un pixel plus petit.
    const uint8_t *m = COINS[r], *n = COINS[r - 1];
    for (int j = 0; j < r; j++)
    {
        for (int i = 0; i < r; i++)
        {
            int ext = m[j * 8 + i];
            int in = (i >= 1 && j >= 1) ? n[(j - 1) * 8 + (i - 1)] : 0;
            if (r - 1 == 0)
                in = 0;
            int a = ext - in;
            point(x + i, y + j, c, a);
            point(x + l - 1 - i, y + j, c, a);
            point(x + i, y + h - 1 - j, c, a);
            point(x + l - 1 - i, y + h - 1 - j, c, a);
        }
    }
}

void d_panneau(int x, int y, int l, int h, int r, couleur_t fond, couleur_t relief)
{
    d_arrondi(x, y, l, h, r, fond);
    if (r > 8)
        r = 8;
    if (r * 2 > l)
        r = l / 2;
    if (relief)
        d_rect(x + r, y, l - 2 * r, 1, relief);
}

void d_pointilles(int x, int y, int l, int h, couleur_t c)
{
    for (int i = 2; i < l - 2; i += 4)
    {
        int n = i + 2 > l - 2 ? 1 : 2;
        d_rect(x + i, y, n, 1, c);
        d_rect(x + i, y + h - 1, n, 1, c);
    }
    for (int j = 2; j < h - 2; j += 4)
    {
        int n = j + 2 > h - 2 ? 1 : 2;
        d_rect(x, y + j, 1, n, c);
        d_rect(x + l - 1, y + j, 1, n, c);
    }
}

static void masque(int x, int y, int l, int h, const uint8_t *m, couleur_t c)
{
    int pas = (l + 1) / 2;
    int y0 = y < cy0 ? cy0 : y, y1 = y + h > cy1 ? cy1 : y + h;
    if (y0 >= y1)
        return;
    salir(y0, y1 - 1);
    for (int j = y0 - y; j < y1 - y; j++)
    {
        const uint8_t *r = m + j * pas;
        for (int i = 0; i < l; i++)
        {
            int a = (i & 1) ? r[i >> 1] >> 4 : r[i >> 1] & 15;
            if (a)
                point(x + i, y + j, c, a);
        }
    }
}

void d_ligne(int x0, int y0, int x1, int y1, couleur_t c)
{
    int dx = x1 > x0 ? x1 - x0 : x0 - x1, sx = x0 < x1 ? 1 : -1;
    int dy = y1 > y0 ? y0 - y1 : y1 - y0, sy = y0 < y1 ? 1 : -1;
    int e = dx + dy;
    salir(borner(y0 < y1 ? y0 : y1, 0, HAUTEUR - 1), borner(y0 < y1 ? y1 : y0, 0, HAUTEUR - 1));
    for (;;)
    {
        point(x0, y0, c, 15);
        if (x0 == x1 && y0 == y1)
            break;
        int e2 = 2 * e;
        if (e2 >= dy)
        {
            e += dy;
            x0 += sx;
        }
        if (e2 <= dx)
        {
            e += dx;
            y0 += sy;
        }
    }
}

void d_icone(int x, int y, int icone, couleur_t c)
{
    if (icone < 0 || icone >= NB_ICONES)
        return;
    const icone_t *ic = &ICONES[icone];
    masque(x, y, ic->l, ic->h, ic->pixels, c);
}

void d_potard(int x, int y, int v, int origine, couleur_t plein, couleur_t vide)
{
    int bas = v < origine ? v : origine, haut = v < origine ? origine : v;
    salir(y < 0 ? 0 : y, y + POTARD_TAILLE - 1);
    for (int j = 0; j < POTARD_TAILLE; j++)
    {
        for (int i = 0; i < POTARD_TAILLE; i++)
        {
            int k = j * POTARD_TAILLE + i;
            int a = POTARD_ALPHA[k];
            if (!a)
                continue;
            int ang = POTARD_ANGLE[k];
            point(x + i, y + j, (ang >= bas && ang <= haut) ? plein : vide, a);
        }
    }
}

// Texte

static uint32_t lire_point(const char **s)
{
    const unsigned char *p = (const unsigned char *)*s;
    uint32_t c = p[0];
    if (c < 0x80)
    {
        *s += 1;
        return c;
    }
    if ((c & 0xE0) == 0xC0 && p[1])
    {
        *s += 2;
        return ((c & 0x1F) << 6) | (p[1] & 0x3F);
    }
    if ((c & 0xF0) == 0xE0 && p[1] && p[2])
    {
        *s += 3;
        return ((c & 0x0F) << 12) | ((p[1] & 0x3F) << 6) | (p[2] & 0x3F);
    }
    *s += 1;
    while ((**s & 0xC0) == 0x80)
        *s += 1;
    return '?';
}

static const glyphe_t *glyphe(const police_t *p, uint32_t cp)
{
    if (cp >= 32 && cp < 127)
        return &p->glyphes[cp - 32];
    for (int i = 0; i < p->nb_extra; i++)
        if (p->extra[i] == cp)
            return &p->glyphes[95 + i];
    if (cp == 0x2212 || cp == 0x2013)   // moins, tiret
        return &p->glyphes['-' - 32];
    return &p->glyphes['?' - 32];
}

int d_hauteur(const police_t *p)
{
    return p->ascendante + p->descendante;
}

int d_largeur(const police_t *p, const char *t)
{
    int l = 0;
    while (*t)
        l += glyphe(p, lire_point(&t))->avance;
    return l;
}

int d_texte(int x, int y, const police_t *p, couleur_t c, const char *t)
{
    int stylo = x, base = y + p->ascendante;
    while (*t)
    {
        const glyphe_t *g = glyphe(p, lire_point(&t));
        if (g->l)
            masque(stylo + g->x, base - g->y, g->l, g->h, p->pixels + g->debut, c);
        stylo += g->avance;
        if (stylo >= cx1)
            break;
    }
    return stylo - x;
}

int d_textef(int x, int y, const police_t *p, couleur_t c, const char *f, ...)
{
    char buf[80];
    va_list va;
    va_start(va, f);
    vsnprintf(buf, sizeof(buf), f, va);
    va_end(va);
    return d_texte(x, y, p, c, buf);
}

void d_texte_centre(int x, int y, int l, const police_t *p, couleur_t c, const char *t)
{
    d_texte(x + (l - d_largeur(p, t)) / 2, y, p, c, t);
}

void d_texte_droite(int x_droite, int y, const police_t *p, couleur_t c, const char *t)
{
    d_texte(x_droite - d_largeur(p, t), y, p, c, t);
}

void d_texte_l(int x, int y, int l, const police_t *p, couleur_t c, const char *t)
{
    int a0 = cx0, a1 = cx1, b0 = cy0, b1 = cy1;
    if (x + l < cx1)
        cx1 = x + l;
    d_texte(x, y, p, c, t);
    cx0 = a0;
    cx1 = a1;
    cy0 = b0;
    cy1 = b1;
}

// Zones

void zones_debut(void)
{
    empreinte[ecran] = 0x811C9DC5u;
    frais[ecran] = nb_zones[ecran] == 0;
}

bool zones_changees(void)
{
    bool change = empreinte[ecran] != empreinte_prec[ecran] && !frais[ecran];
    empreinte_prec[ecran] = empreinte[ecran];
    return change;
}

void (*dessin_pause)(void);

static bool a_redessiner(uint32_t cle, uint32_t signature)
{
    for (int i = 0; i < nb_zones[ecran]; i++)
    {
        if (zones[ecran][i].cle == cle)
        {
            if (zones[ecran][i].sig == signature)
                return false;
            zones[ecran][i].sig = signature;
            return true;
        }
    }
    if (nb_zones[ecran] < NB_ZONES)
    {
        zones[ecran][nb_zones[ecran]].cle = cle;
        zones[ecran][nb_zones[ecran]].sig = signature;
        nb_zones[ecran]++;
    }
    return true;
}

bool zone(uint32_t cle, uint32_t signature)
{
    empreinte[ecran] = sig(empreinte[ecran], cle);
    if (!a_redessiner(cle, signature))
        return false;
    // Avant chaque zone à redessiner : un écran entier à refaire ne doit pas
    // laisser le tampon du son se vider.
    if (dessin_pause)
        dessin_pause();
    return true;
}

void zones_oublier(int e)
{
    nb_zones[e] = 0;
    int ancien = ecran;
    dessin_ecran(e);
    d_rect(0, 0, LARGEUR, HAUTEUR, fond_de(e));
    dessin_ecran(ancien);
}

uint32_t sig_texte(uint32_t h, const char *t)
{
    while (*t)
        h = sig(h, (unsigned char)*t++);
    return h;
}
