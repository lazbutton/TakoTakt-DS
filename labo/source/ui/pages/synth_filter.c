// TakoTakt Lab : la page synth_filter (fiche L11), le filtre.
//
// Planches : Synth-Filter, Synth-Filter-Held, Synth-Compare. La courbe du
// filtre de 20 Hz à 20 kHz, d'après les lois du synthé (le type, la coupure, la
// résonance, comme la vue « spectre » au-dessus) ; le carré qu'on tire, en
// travers la coupure, en hauteur la résonance ; en pointillé, jusqu'où
// l'enveloppe du filtre porte la coupure (ENV).

#include "coeur/synthe_interne.h"    // T_G : tan(π f / Fe) par note, la table du filtre
#include "ui/pages.h"
#include "ui/vues/mesure.h"

static const int16_t CASES[] =
{
    P_FILTRE, P_COUPURE, P_RESO, P_ENV_FILTRE, P_SUIVI, P_VELOCITE, P_SATURATION,
};
enum { CASE_COUPURE = 1, CASE_RESO = 2 };

// Les lignes, comptées depuis le haut du graphe.
#define ZERO 26             // le filtre ouvert, à 0 dB
#define LIGNE_MIN 3
#define LIGNE_MAX (GRAPHE_H - 14)   // sous elle, les fréquences
// La zone : le graphe, et le cadre du carré tenu qui en déborde.
#define ZONE_Y PAGE_Y
#define ZONE_H (CASES_Y - 2 - PAGE_Y)
#define ETIQUETTES_Y 86
#define PAQUET 16

// Ce que valaient la coupure et la résonance quand le stylet a pris le carré.
static int coupure_prise, reso_prise;

// La coupure du patch en demi-tons (× 256), comme le synthé la cuit, bornée
// comme à chaque bloc (130 demi-tons).
static int coupure_de(int p)
{
    return borner(20 * 256 + p * 112 * 256 / 127, 0, 130 * 256);
}

// La colonne d'une note (× 256) : 240 log(f / 20) / log(1000), 20 Hz étant à
// 15,49 demi-tons et une colonne à un demi-ton sur 2,007.
static int colonne_de(int demitons)
{
    return borner(((demitons - 3964) * 514 + 32768) >> 16, 0, GRAPHE_L - 1);
}

// Une puissance, en 256es de log2, à sa ligne : 1,05 ligne par dB.
static int ligne_de(int l)
{
    return borner(ZERO - ((l * 809 + 32768) >> 16), LIGNE_MIN, LIGNE_MAX);
}

// Le carré des lois du filtre à état : k, de 2 (sans résonance) à 0,08 ; k² en
// 65 536es.
static uint64_t k_carre(int reso)
{
    uint64_t k = (uint64_t)(131072 - reso * (131072 - 5243) / 127);
    return k * k >> 16;
}

// La courbe, colonne par colonne : r = tan(π f / Fe) / tan(π fc / Fe), et
// bas 1 / D, bande r² / D, haut r⁴ / D, avec D = (1 − r²)² + k² r² ; le bas à 24 dB,
// 1 / D² avec un k plus grand (cuire, synthe.c) ; le creux, (1 − r²)² / D.
static void courbe(uint8_t y[GRAPHE_L + 1])
{
    int fc = coupure_de(son_valeur(P_COUPURE)), n = fc >> 8, f = fc & 255;
    int coupure = log2_q8((uint64_t)(T_G[n] + (((T_G[n + 1] - T_G[n]) * f) >> 8))) - 16 * 256;
    int type = son_valeur(P_FILTRE);
    uint64_t k2 = k_carre(son_valeur(P_RESO));
    if (type == FILTRE_BAS_24)      // k = √k : son carré est k
        k2 = (uint64_t)(131072 - son_valeur(P_RESO) * (131072 - 5243) / 127);
    for (int x = 0; x <= GRAPHE_L; x++)
    {
        int d = borner(2 * (SPECTRE_TAN[x] - coupure), -20 * 256, 18 * 256);
        uint64_t r2 = exp2_q16(d - 4 * 256);            // sur 4 096
        if (d >= 12 * 256)
            r2 = (uint64_t)exp2_q16(d - 12 * 256) << 8;
        int64_t un = 4096 - (int64_t)r2;
        int l = d * (type <= FILTRE_HAUT ? type : 0) - (log2_q8((uint64_t)(un * un) + ((k2 * r2) >> 4)) - 24 * 256);
        if (type == FILTRE_BAS_24)
            l *= 2;
        else if (type == FILTRE_CREUX)
            l += log2_q8((uint64_t)(un * un) + 1) - 24 * 256;
        y[x] = (uint8_t)ligne_de(l);
        if (x % 48 == 47)
            k_souffler();
    }
}

// La place du carré : sur la courbe, à la coupure, où |H|² = 1 / k².
static void place(int *x, int *y)
{
    *x = colonne_de(coupure_de(son_valeur(P_COUPURE)));
    *y = ligne_de(16 * 256 - log2_q8(k_carre(son_valeur(P_RESO))));
}

static void dessiner_graphe(void)
{
    static uint8_t y[GRAPHE_L + 1];
    courbe(y);
    // 100 Hz, 1 kHz, 10 kHz ; l'aire les couvre sous la courbe.
    for (int x = 56; x < GRAPHE_L; x += 80)
        k_filet_v(GRAPHE_X + x, GRAPHE_Y, GRAPHE_H);
    // L'aire, par paquets de colonnes : un rectangle sous le plus bas de la courbe,
    // colonne par colonne au-dessus.
    for (int x0 = 0; x0 < GRAPHE_L; x0 += PAQUET)
    {
        int bas = 0;
        for (int x = x0; x < x0 + PAQUET; x++)
            bas = y[x] > bas ? y[x] : bas;
        d_rect(GRAPHE_X + x0, GRAPHE_Y + bas, PAQUET, GRAPHE_H - bas, K_NUIT);
        for (int x = x0; x < x0 + PAQUET; x++)
            d_rect(GRAPHE_X + x, GRAPHE_Y + y[x], 1, bas - y[x], K_NUIT);
    }
    // Le trait rejoint la colonne d'après.
    for (int x = 0; x < GRAPHE_L; x++)
    {
        int a = y[x], b = y[x + 1];
        if (b > a)
            d_rect(GRAPHE_X + x, GRAPHE_Y + a, 1, b - a, K_BLANC);
        else if (b < a)
            d_rect(GRAPHE_X + x, GRAPHE_Y + b + 1, 1, a - b, K_BLANC);
        else
            d_rect(GRAPHE_X + x, GRAPHE_Y + a, 1, 1, K_BLANC);
    }
}

static void dessiner(void)
{
    int x, y;
    place(&x, &y);
    // ENV : jusqu'à 1,125 demi-ton par cran de part et d'autre.
    int env = son_valeur(P_ENV_FILTRE) - 64;
    int xe = colonne_de(coupure_de(son_valeur(P_COUPURE)) + env * 288);
    uint32_t g = sig(sig(sig(1, son_valeur(P_FILTRE)), son_valeur(P_COUPURE)), son_valeur(P_RESO));
    g = sig(sig(g, (uint32_t)env), k_tenu(CIBLE_POIGNEE, 0));
    if (k_zone(K_CLE(1), g))
    {
        decoupe_t d = d_clip_lire();
        d_clip_et(0, ZONE_Y, LARGEUR, ZONE_H);
        k_effacer(0, ZONE_Y, LARGEUR, ZONE_H);
        dessiner_graphe();
        if (env)
        {
            int a = x < xe ? x : xe, b = x < xe ? xe : x;
            k_tirets(GRAPHE_X + a, GRAPHE_Y + y, GRAPHE_X + b, GRAPHE_Y + y, 2, 4, K_SECOND);
            d_rect(GRAPHE_X + xe, GRAPHE_Y + y - 3, 1, 7, K_SECOND);
        }
        k_poignee(0, GRAPHE_X + x, GRAPHE_Y + y, true);
        k_texte(GRAPHE_X + 2, ETIQUETTES_Y, F_CAP, K_SECOND, "100");
        k_texte(GRAPHE_X + 136 + 3, ETIQUETTES_Y, F_CAP, K_SECOND, "1 K");
        k_texte(GRAPHE_X + 216 + 3, ETIQUETTES_Y, F_CAP, K_SECOND, "10 K");
        d_clip_remettre(d);
    }
    k_poignee_cible(0, GRAPHE_X + x, GRAPHE_Y + y);
}

// Le carré se tire de là où on l'a pris : le toucher ne le déplace pas. En
// travers, il suit le stylet ; en hauteur, deux crans de résonance par ligne.
static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_POIGNEE || s->id != 0)
        return;
    if (s->phase == STYLET_POSE)
    {
        coupure_prise = son_valeur(P_COUPURE);
        reso_prise = son_valeur(P_RESO);
        // La croix le suit, sauf si elle est déjà sur RESO.
        if (page_focus() != CASE_RESO)
            page_focus_poser(CASE_COUPURE);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        // 0,565 cran de coupure par colonne.
        int dx = s->x - s->x0, dp = (dx * 565 + (dx < 0 ? -500 : 500)) / 1000;
        son_regler(P_COUPURE, coupure_prise + dp);
        son_regler(P_RESO, reso_prise - 2 * (s->y - s->y0));
    }
}

static const page_t PAGE_ =
{
    .nom = "synth_filter",
    .lieu = LIEU_SYNTH,
    .rang = 2,
    .rail = "FILTER",
    .source = POUR_TOUTES,
    .module = MODULE_FILTER,
    .vue = "spectre",
    .quoi = { "What it cuts, how it", "rings, and how far the", "envelope opens it." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
