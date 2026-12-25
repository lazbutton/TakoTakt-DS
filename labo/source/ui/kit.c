// TakoTakt Lab : le kit (voir kit.h).

#include <stdarg.h>
#include <stdio.h>
#include <string.h>

#include "ui/kit.h"

void kit_init(void)
{
    // dessin.c est celui de TakoTakt DS, tel quel : ses fonds sont ceux de sa
    // palette (une encre à peine bleutée). Le Lab est noir.
    PAL.ecran = PAL.facade = K_NOIR;
    dessin_bas_sombre(true);
    zones_oublier(HAUT);
    zones_oublier(BAS);
}

// Le texte

// La hauteur des capitales de chaque police (CAP des maquettes).
static int capitales(const police_t *p)
{
    if (p == F_GRANDE)
        return 17;
    if (p == F_TITRE)
        return 12;
    if (p == F_FORTE)
        return 9;
    if (p == F_TEXTE)
        return 8;
    return 7;
}

static int ligne_de(int y, const police_t *p)
{
    return y + capitales(p) - p->ascendante;
}

int k_texte(int x, int y, const police_t *p, couleur_t c, const char *t)
{
    // Hors de la découpe (un graphe dessiné en plusieurs passes) : dessin.c
    // regarderait chacun de ses points. Une lettre déborde d'un rien de sa place.
    decoupe_t d = d_clip_lire();
    int haut = ligne_de(y, p), l = d_largeur(p, t);
    if (haut >= d.y1 || haut + d_hauteur(p) <= d.y0 || x >= d.x1 + 4 || x + l + 4 <= d.x0)
        return l;
    return d_texte(x, haut, p, c, t);
}

int k_textef(int x, int y, const police_t *p, couleur_t c, const char *f, ...)
{
    char buf[64];
    va_list ap;
    va_start(ap, f);
    vsnprintf(buf, sizeof(buf), f, ap);
    va_end(ap);
    return k_texte(x, y, p, c, buf);
}

void k_texte_centre(int x, int y, int l, const police_t *p, couleur_t c, const char *t)
{
    d_texte_centre(x, ligne_de(y, p), l, p, c, t);
}

void k_texte_droite(int x_droite, int y, const police_t *p, couleur_t c, const char *t)
{
    d_texte_droite(x_droite, ligne_de(y, p), p, c, t);
}

void k_texte_l(int x, int y, int l, const police_t *p, couleur_t c, const char *t)
{
    d_texte_l(x, ligne_de(y, p), l, p, c, t);
}

int k_largeur(const police_t *p, const char *t)
{
    return d_largeur(p, t);
}

// Les zones

bool k_zone(uint32_t cle, uint32_t signature)
{
    return zone(cle, signature);
}

void k_effacer(int x, int y, int l, int h)
{
    d_rect(x, y, l, h, K_NOIR);
}

void k_souffler(void)
{
    if (dessin_pause)
        dessin_pause();
}

void k_filet(int x, int y, int l)
{
    d_rect(x, y, l, 1, K_FILET);
}

void k_filet_v(int x, int y, int h)
{
    d_rect(x, y, 1, h, K_FILET);
}

void k_tirets(int x0, int y0, int x1, int y1, int plein, int pas, couleur_t c)
{
    if (pas < 1)
        pas = 1;
    if (y0 == y1)
    {
        for (int x = x0; x <= x1; x += pas)
            d_rect(x, y0, x + plein > x1 + 1 ? x1 + 1 - x : plein, 1, c);
    }
    else
    {
        for (int y = y0; y <= y1; y += pas)
            d_rect(x0, y, 1, y + plein > y1 + 1 ? y1 + 1 - y : plein, c);
    }
}

// Les clés des éléments du kit : le genre et l'id.
static uint32_t cle_de(int genre, int id, int part)
{
    return 0x4B000000u | ((uint32_t)part << 20) | ((uint32_t)genre << 12) | ((uint32_t)id & 0xFFFu);
}

// Les cibles

#define CIBLES_MAX 96
static struct
{
    int16_t genre, id, x, y, l, h;
} cibles[CIBLES_MAX];
static int nb_cibles;
static int pleine = -1;

void kit_cibles_debut(void)
{
    nb_cibles = 0;
    pleine = -1;
}

void k_cible(int genre, int id, int x, int y, int l, int h)
{
    if (nb_cibles == CIBLES_MAX)
        return;
    // Dans la page : la cible agrandie y reste (ni sur le rail, ni sur la barre).
    bool page = y >= PAGE_Y && y + h <= BARRE_Y;
    if (l < CIBLE_MIN_L)
    {
        x -= (CIBLE_MIN_L - l) / 2;
        l = CIBLE_MIN_L;
    }
    if (h < CIBLE_MIN_H)
    {
        y -= (CIBLE_MIN_H - h) / 2;
        h = CIBLE_MIN_H;
    }
    x = borner(x, 0, LARGEUR - l);
    y = page ? borner(y, PAGE_Y, BARRE_Y - h) : borner(y, 0, HAUTEUR - h);
    cibles[nb_cibles].genre = (int16_t)genre;
    cibles[nb_cibles].id = (int16_t)id;
    cibles[nb_cibles].x = (int16_t)x;
    cibles[nb_cibles].y = (int16_t)y;
    cibles[nb_cibles].l = (int16_t)l;
    cibles[nb_cibles].h = (int16_t)h;
    nb_cibles++;
}

static bool contient(int i, int x, int y)
{
    return x >= cibles[i].x && x < cibles[i].x + cibles[i].l && y >= cibles[i].y && y < cibles[i].y + cibles[i].h;
}

bool kit_cible_sous(int x, int y, int *genre, int *id)
{
    // Un carré du graphe d'abord, le plus proche ; puis la dernière cible
    // déclarée ; une surface en dernier.
    int trouve = -1, proche = 1 << 30;
    for (int i = 0; i < nb_cibles; i++)
    {
        if (cibles[i].genre != CIBLE_POIGNEE || !contient(i, x, y))
            continue;
        int dx = x - (cibles[i].x + cibles[i].l / 2), dy = y - (cibles[i].y + cibles[i].h / 2);
        if (dx * dx + dy * dy < proche)
        {
            proche = dx * dx + dy * dy;
            trouve = i;
        }
    }
    for (int i = nb_cibles - 1; i >= 0 && trouve < 0; i--)
        if (cibles[i].genre != CIBLE_SURFACE && contient(i, x, y))
            trouve = i;
    for (int i = nb_cibles - 1; i >= 0 && trouve < 0; i--)
        if (contient(i, x, y))
            trouve = i;
    if (trouve < 0)
        return false;
    *genre = cibles[trouve].genre;
    *id = cibles[trouve].id;
    return true;
}

bool kit_cible_contient(int genre, int id, int x, int y)
{
    for (int i = 0; i < nb_cibles; i++)
        if (cibles[i].genre == genre && cibles[i].id == id && contient(i, x, y))
            return true;
    return false;
}

int kit_cible_pleine(void)
{
    return pleine;
}

int kit_nb_cibles(void)
{
    return nb_cibles;
}

void kit_cible_n(int i, int *genre, int *id, int *x, int *y, int *l, int *h)
{
    *genre = cibles[i].genre;
    *id = cibles[i].id;
    *x = cibles[i].x;
    *y = cibles[i].y;
    *l = cibles[i].l;
    *h = cibles[i].h;
}

bool kit_centre(int genre, int id, int *x, int *y)
{
    for (int i = 0; i < nb_cibles; i++)
    {
        if (cibles[i].genre == genre && cibles[i].id == id)
        {
            *x = cibles[i].x + cibles[i].l / 2;
            *y = cibles[i].y + cibles[i].h / 2;
            return true;
        }
    }
    return false;
}

// Le stylet

static stylet_t stylet;
static bool stylet_pose;

void kit_stylet(const stylet_t *s)
{
    stylet_pose = s != NULL;
    if (s)
        stylet = *s;
}

const stylet_t *k_stylet(void)
{
    return stylet_pose ? &stylet : NULL;
}

bool k_tenu(int genre, int id)
{
    return stylet_pose && stylet.genre == genre && stylet.id == id;
}

// Un élément enfoncé : le stylet le tient et y est encore.
static bool enfonce(int genre, int id)
{
    return k_tenu(genre, id) && stylet.dedans;
}

// Les jauges

void k_jauge(int x, int y, int l, int genre, int pour_mille, int n, int i)
{
    pour_mille = borner(pour_mille, 0, 1000);
    if (genre == JAUGE_PLEINE)
    {
        int p = (l * pour_mille + 500) / 1000;
        k_filet(x, y, l);
        d_rect(x, y, p < 1 ? 1 : p, 1, K_BLANC);
    }
    else if (genre == JAUGE_MILIEU)
    {
        int p = (l * pour_mille + 500) / 1000, m = l / 2;
        int d = p < m ? m - p : p - m;
        k_filet(x, y, l);
        d_rect(x + m, y - 2, 1, 3, K_MARQUE);
        d_rect(x + (p < m ? p : m), y, d < 1 ? 1 : d, 1, K_BLANC);
    }
    else if (n > 0)
    {
        // n crans séparés de 2 pixels ; celui qui est choisi, plus haut et blanc.
        int w16 = (l * 16 - (n - 1) * 32) / n;
        int w = (w16 + 8) / 16;
        for (int k = 0; k < n; k++)
        {
            int xk = x + (k * (w16 + 32) + 8) / 16;
            bool ici = k == i;
            d_rect(xk, ici ? y - 1 : y, w < 1 ? 1 : w, ici ? 2 : 1, ici ? K_BLANC : K_FILET);
        }
    }
}

// Les cases

// Le cadre de la croix : 60 × 31 autour d'une case, qui déborde de deux
// pixels sur la rangée du dessous (les rangées sont tous les 29).
static void cadre_case(int x, int y)
{
    d_cadre(x - 4, y - 2, CASE_PAS_X, CASE_H + 4, 2, K_BLANC);
}

void k_cases(const int16_t *ids, int n, int y0, int focus)
{
    const son_t *s = son();
    if (n > CASES_MAX)
        n = CASES_MAX;
    for (int i = 0; i < n; i++)
    {
        int id = ids[i];
        if (id == R_AUCUN)
            continue;
        const reglage_t *r = &REGLAGES[id];
        int x = MARGE + CASE_PAS_X * (i % 4), y = y0 + CASE_PAS_Y * (i / 4);
        k_cible(CIBLE_CASE, i, x - 4, y - 1, CASE_PAS_X, CASE_PAS_Y);
        int v = son_lire(s, id), min = son_min(s, id), max = son_max(s, id);
        bool f = i == focus, dessus = i >= 4 && i - 4 == focus, off = son_sans_objet(s, id);
        uint32_t g = sig(sig(sig(0x43415345u, (uint32_t)id), (uint32_t)v), (uint32_t)(y0 * 4 + f * 2 + dessus));
        g = sig(sig(g, (uint32_t)off), (uint32_t)(min * 1000 + max));
        if (k_zone(cle_de(CIBLE_CASE, i, 0), g))
        {
            // Son rectangle : 29 rangées depuis le haut de son cadre.
            decoupe_t d = d_clip_lire();
            d_clip_et(x - 4, y - 2, CASE_PAS_X, CASE_PAS_Y);
            k_effacer(x - 4, y - 2, CASE_PAS_X, CASE_PAS_Y);
            k_texte(x, y + 1, F_CAP, f ? K_BLANC : K_SECOND, r->nom);
            if (off)
            {
                k_texte(x, y + 11, F_FORTE, f ? K_BLANC : K_SECOND, "–");
            }
            else
            {
                char texte[TEXTE_CASE];
                reglage_texte_case(id, v, texte);
                k_texte_l(x, y + 11, CASE_L + 3, F_FORTE, f ? K_BLANC : K_TEXTE, texte);
                int etendue = max > min ? max - min : 1;
                int crans = reglage_max(id) - r->min + 1;     // ceux de la machine (LENGTH : trois sur la DS)
                k_jauge(x, y + 25, CASE_L, r->jauge, (v - min) * 1000 / etendue, crans, v - r->min);
            }
            if (f)
                cadre_case(x, y);
            if (dessus)
                cadre_case(x, y - CASE_PAS_Y);  // le bas du cadre de la case du dessus
            d_clip_remettre(d);
        }
        // Sous une case qui n'a rien dessous : les deux rangées où finit son cadre.
        bool rien_dessous = i + 4 >= n || ids[i + 4] == R_AUCUN;
        if (rien_dessous && k_zone(cle_de(CIBLE_CASE, i, 1), sig(0x42415321u, (uint32_t)(y0 * 2 + f))))
        {
            decoupe_t d = d_clip_lire();
            d_clip_et(x - 4, y - 2 + CASE_PAS_Y, CASE_PAS_X, 2);
            k_effacer(x - 4, y - 2 + CASE_PAS_Y, CASE_PAS_X, 2);
            if (f)
                cadre_case(x, y);
            d_clip_remettre(d);
        }
    }
}

// Les poignées

void k_poignee(int id, int x, int y, bool plein)
{
    bool tenue = k_tenu(CIBLE_POIGNEE, id);
    int c = tenue ? 4 : 3;
    d_rect(x - c, y - c, 2 * c + 1, 2 * c + 1, K_BLANC);
    if (!plein)
        d_rect(x - c + 1, y - c + 1, 2 * c - 1, 2 * c - 1, K_NOIR);
    if (tenue)
        d_pointilles(x - 9, y - 9, 19, 19, K_BLANC);
}

void k_poignee_cible(int id, int x, int y)
{
    k_cible(CIBLE_POIGNEE, id, x - CIBLE_MIN_L / 2, y - CIBLE_MIN_H / 2, CIBLE_MIN_L, CIBLE_MIN_H);
}

// Les boutons, l'interrupteur, les lignes, les onglets

static uint32_t sig_place(uint32_t h, int x, int y, int l, int ht)
{
    return sig(sig(h, (uint32_t)(x * 256 + y)), (uint32_t)(l * 256 + ht));
}

void k_bouton(int id, int x, int y, int l, int h, const char *texte, int style)
{
    bool e = false;
    if (style != BOUTON_POINTILLE)
    {
        k_cible(CIBLE_BOUTON, id, x, y, l, h);
        e = enfonce(CIBLE_BOUTON, id);
        if (style == BOUTON_PLEIN)
            pleine = id;
    }
    uint32_t g = sig_place(sig_texte(sig(0x424F5554u, (uint32_t)(style * 2 + e)), texte), x, y, l, h);
    if (!k_zone(cle_de(CIBLE_BOUTON, id, 0), g))
        return;
    k_effacer(x, y, l, h);
    int yt = y + (h - 7) / 2;
    if (style == BOUTON_PLEIN)
    {
        d_arrondi(x, y, l, h, 3, e ? K_TEXTE : K_BLANC);
        k_texte_centre(x, yt, l, F_CAP, K_NOIR, texte);
    }
    else if (style == BOUTON_CONTOUR)
    {
        d_cadre(x, y, l, h, 3, e ? K_BLANC : K_MARQUE);
        k_texte_centre(x, yt, l, F_CAP, e ? K_BLANC : K_TEXTE, texte);
    }
    else
    {
        d_pointilles(x, y, l, h, K_MARQUE);
        k_texte_centre(x, yt, l, F_CAP, K_SECOND, texte);
    }
}

void k_inter(int id, int x, int y, bool allume)
{
    k_cible(CIBLE_INTER, id, x, y, 28, 22);
    if (!k_zone(cle_de(CIBLE_INTER, id, 0), sig_place(sig(0x494E5445u, allume), x, y, 28, 22)))
        return;
    k_effacer(x, y, 28, 22);
    if (allume)
    {
        d_arrondi(x, y + 4, 28, 13, 6, K_BLANC);
        k_texte_centre(x, y + 7, 28, F_CAP, K_NOIR, "ON");
    }
    else
    {
        d_cadre(x, y + 4, 28, 13, 6, K_MARQUE);
        k_texte_centre(x, y + 7, 28, F_CAP, K_SECOND, "OFF");
    }
}

void k_ligne(int id, int x, int y, int l, int h, const char *gauche, const char *sous, const char *droite, int marque,
             bool focus)
{
    k_cible(CIBLE_LIGNE, id, x, y, l, h);
    uint32_t g = sig_texte(sig(0x4C49474Eu, (uint32_t)(marque * 2 + focus)), gauche);
    g = sig_place(sig_texte(sig_texte(g, sous ? sous : ""), droite ? droite : ""), x, y, l, h);
    if (!k_zone(cle_de(CIBLE_LIGNE, id, 0), g))
        return;
    k_effacer(x, y, l, h);
    int xt = x + 4;
    if (marque == MARQUE_PLEINE)
        d_arrondi(x + 4, y + h / 2 - 3, 6, 6, 3, focus ? K_BLANC : K_TEXTE);
    else if (marque == MARQUE_CREUSE)
        d_cadre(x + 4, y + h / 2 - 3, 6, 6, 3, focus ? K_BLANC : K_SECOND);
    if (marque != MARQUE_AUCUNE)
        xt = x + 16;
    int fin = x + l - 4;
    if (droite && droite[0])
    {
        k_texte_droite(fin, y + (h - 7) / 2, F_CAP, focus ? K_TEXTE : K_SECOND, droite);
        fin -= k_largeur(F_CAP, droite) + 4;
    }
    int w = k_largeur(F_TEXTE, gauche);
    k_texte_l(xt, y + (h - 8) / 2, fin - xt, F_TEXTE, focus ? K_BLANC : K_TEXTE, gauche);
    if (sous && sous[0] && xt + w + 4 < fin)
        k_texte_l(xt + w + 4, y + (h - 7) / 2, fin - (xt + w + 4), F_PETITE, K_SECOND, sous);
    if (focus)
        d_cadre(x, y, l, h, 2, K_BLANC);
    else
        k_filet(x, y + h - 1, l);
}

void k_onglet(int id, int x, int y, int l, int h, const char *texte, bool choisi)
{
    k_cible(CIBLE_ONGLET, id, x, y, l, h);
    if (!k_zone(cle_de(CIBLE_ONGLET, id, 0), sig_place(sig_texte(sig(0x4F4E474Cu, choisi), texte), x, y, l, h)))
        return;
    k_effacer(x, y, l, h);
    k_texte_centre(x, y + 8, l, F_CAP, choisi ? K_BLANC : K_SECOND, texte);
    if (choisi)
        d_rect(x + l / 2 - 10, y + 19, 20, 1, K_BLANC);
}
