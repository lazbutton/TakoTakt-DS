// TakoTakt avec la pieuvre : l'ancien dessin, sur les écrans du crayon (voir dessin.h).

#include <stdarg.h>
#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "../../../source/coeur/commun.h"
#include "../outils/outils.h"
#include "dessin.h"

static int ecran;
static uint8_t *px;
static int cx0, cy0, cx1 = LARGEUR, cy1 = HAUTEUR;   // découpe [x0, x1[


#define GRIS5(n) OCTET(n, ENCRE)
const palette_t PAL =
{
    .ecran = 0, .facade = 0, .panneau = GRIS5(3), .case_ = GRIS5(4), .releve = GRIS5(6), .creux = GRIS5(8), .eteint = GRIS5(10),
    .discret = GRIS5(13), .legende = GRIS5(18), .second = GRIS5(23), .texte = GRIS5(30), .blanc = GRIS5(31),
    .ivoire = GRIS5(28), .ivoire_ombre = GRIS5(23),
    .accent = OCTET(31, ACCENT), .ok = GRIS5(31), .attente = OCTET(31, AMBRE), .alerte = OCTET(31, AMBRE), .bleu = OCTET(31, BLEU),
    .lilas = OCTET(31, LILAS), .rouge = GRIS5(23),
    .piste = { OCTET(31, ROSE), OCTET(31, BLEU), OCTET(31, MENTHE), OCTET(31, LILAS), OCTET(31, AQUA) },
};
static int palette_n;

void palette_choisir(int n)
{
    palette_n = n < 0 || n >= NB_PALETTES ? PALETTE_ROSE : n;
    ecrans_accent(palette_n);
}

int palette_choisie(void)
{
    return palette_n;
}

couleur_t palette_accent(int n)
{
    static const uint8_t T[NB_PALETTES] = { ROSE, LILAS, MENTHE, AMBRE };
    return OCTET(31, T[n < 0 || n >= NB_PALETTES ? 0 : n]);
}

void dessin_init(void)
{
    ecrans_init();
    lcdMainOnTop();
    dessin_ecran(HAUT);
}

void dessin_envoyer(void)
{
    ecrans_envoyer();
}

void dessin_ecran(int e)
{
    ecran = e;
    px = &ecran_image[e][0][0];
    d_clip_tout();
}

static inline void salir(int y0, int y1)
{
    ecran_salir(ecran, y0, y1);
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

// La clarté va de l'une à l'autre ; la teinte est celle qui éclaire le plus.
couleur_t melange(couleur_t a, couleur_t b, int t)
{
    if (t <= 0)
        return a;
    if (t >= 15)
        return b;
    int ka = (a >> 3) * (15 - t), kb = (b >> 3) * t;
    return OCTET(((ka + kb) * 17 + 128) >> 8, (kb >= ka ? b : a) & 7);
}

static inline void point(int x, int y, couleur_t c, int a)
{
    if (x < cx0 || x >= cx1 || y < cy0 || y >= cy1 || a <= 0)
        return;
    uint8_t *p = &px[y * LARGEUR + x];
    *p = a >= 15 ? c : melange(*p, c, a);
}

void d_rect(int x, int y, int l, int h, couleur_t c)
{
    int x0 = x < cx0 ? cx0 : x, x1 = x + l > cx1 ? cx1 : x + l;
    int y0 = y < cy0 ? cy0 : y, y1 = y + h > cy1 ? cy1 : y + h;
    if (x0 >= x1 || y0 >= y1)
        return;
    salir(y0, y1 - 1);
    for (int j = y0; j < y1; j++)
        memset(&px[j * LARGEUR + x0], c, (size_t)(x1 - x0));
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
//
// Une page demande toujours les mêmes zones dans le même ordre : la place d'une zone est son rang, rien à chercher. Une clé qui n'est pas
// celle attendue, une zone de plus ou de moins : l'étage a changé de contenu. Le reste de son passage ne dessine plus rien (il serait
// effacé), puis l'étage se vide et tout son contenu se redessine, une seule fois.
#define NB_ZONES 192
#define MILIEU_ZONES 144                // celles de l'étage du milieu ; vingt-quatre pour chacun des deux autres
static struct
{
    uint32_t cle, sig;
} zones[2][NB_ZONES];
static struct
{
    int16_t nb, rang;                   // ses zones, et celles déjà demandées dans ce passage
    uint8_t y0, y1, y0_vu, y1_vu;       // ses rangées : au dernier passage, dans celui-ci (y1 = 0 : pas demandé)
    bool frais, perdu;
} etages[2][3];
static int etage_ici;
static bool a_perdre[2], neuf;

void zones_debut(void)
{
    for (int k = 0; k < 3; k++)
    {
        etages[ecran][k].rang = 0;
        etages[ecran][k].y1_vu = 0;
        etages[ecran][k].frais = etages[ecran][k].nb == 0;
        etages[ecran][k].perdu = false;
    }
    etages[ecran][1].perdu = a_perdre[ecran] && etages[ecran][1].nb;
    a_perdre[ecran] = false;
    etage_ici = 1;
}

void etage(int k, int y0, int y1)
{
    etage_ici = k;
    etages[ecran][k].y0_vu = (uint8_t)y0;
    etages[ecran][k].y1_vu = (uint8_t)y1;
}

void zones_perdre(int e)
{
    a_perdre[e] = true;
}

// Vide un étage : ses rangées en noir, ses zones oubliées.
static void etage_oublier(int k)
{
    const int y0 = etages[ecran][k].y0, y1 = etages[ecran][k].y1;
    etages[ecran][k].nb = 0;
    neuf = true;
    if (y1 <= y0)
        return;
    if (k == 1)
        croix_cadres[ecran] = 0;
    memset(&ecran_image[ecran][y0][0], d_fond(), (size_t)(y1 - y0) * LARGEUR);
    salir(y0, y1 - 1);
}

void zones_oublier_milieu(int e)
{
    const int ancien = ecran;
    dessin_ecran(e);
    etage_oublier(1);
    dessin_ecran(ancien);
}

bool zones_changees(void)
{
    if (!etages[ecran][1].y1_vu && etages[ecran][1].rang)       // aucun étage : l'écran entier
        etages[ecran][1].y1_vu = HAUTEUR;
    bool change = false, places = false;
    for (int k = 0; k < 3; k++)
    {
        const bool vide = etages[ecran][k].nb == 0 && etages[ecran][k].frais;
        places |= !vide && !etages[ecran][k].frais && (etages[ecran][k].y0 != etages[ecran][k].y0_vu || etages[ecran][k].y1 != etages[ecran][k].y1_vu);
    }
    if (places)
    {   // les étages ne se partagent plus l'écran de la même façon : tout est à refaire
        zones_oublier(ecran);
        change = true;
    }
    for (int k = 0; k < 3; k++)
    {
        if (!places && (etages[ecran][k].perdu || etages[ecran][k].rang < etages[ecran][k].nb))
        {
            etage_oublier(k);
            change = true;
        }
        etages[ecran][k].y0 = etages[ecran][k].y0_vu;
        etages[ecran][k].y1 = etages[ecran][k].y1_vu;
    }
    return change;
}

bool zone(uint32_t cle, uint32_t signature)
{
    static const uint8_t DEBUT[3] = { 0, 24, 24 + MILIEU_ZONES }, PLACE[3] = { 24, MILIEU_ZONES, 24 };
    const int k = etage_ici, i = etages[ecran][k].rang++;
    if (etages[ecran][k].perdu)
        return false;
    if (i < PLACE[k])
    {
        const int z = DEBUT[k] + i;
        if (i < etages[ecran][k].nb)
        {
            if (zones[ecran][z].cle != cle)
            {
                etages[ecran][k].perdu = true;
                return false;
            }
            if (zones[ecran][z].sig == signature)
                return false;
        }
        else if (!etages[ecran][k].frais)
        {
            etages[ecran][k].perdu = true;
            return false;
        }
        else
            etages[ecran][k].nb++;
        zones[ecran][z].cle = cle;
        zones[ecran][z].sig = signature;
    }
    // Avant chaque zone à redessiner : un écran entier à refaire ne doit pas
    // laisser le tampon du son se vider.
    if (dessin_pause)
        dessin_pause();
    return true;
}

bool zones_neuves(void)
{
    const bool oui = neuf;
    neuf = false;
    return oui;
}

void zones_oublier(int e)
{
    for (int k = 0; k < 3; k++)
        etages[e][k].nb = 0;
    neuf = true;
    croix_cadres[e] = 0;
    int ancien = ecran;
    dessin_ecran(e);
    d_rect(0, 0, LARGEUR, HAUTEUR, d_fond());
    dessin_ecran(ancien);
}

uint32_t sig_texte(uint32_t h, const char *t)
{
    while (*t)
        h = sig(h, (unsigned char)*t++);
    return h;
}
