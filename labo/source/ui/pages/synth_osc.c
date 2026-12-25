// TakoTakt Lab : la page synth_osc (fiche L10).
//
// Planche : Synth-Osc. Les deux ondes, chacune dans son cadre, et entre elles
// le mode des oscillateurs (« MIX »). Chaque cadre montre ce que l'on entend à
// son bout de MIX : à gauche MIX à 0, à droite MIX à 127.
//
//   MODE    à gauche                        à droite
//   Mix     l'onde 1                        l'onde 2
//   Sync    l'onde 1                        l'onde 2, repartie à chaque tour de la 1
//   FM      un sinus que l'onde 2 module    l'onde 2
//   Ring    l'onde 1                        le produit des deux
//
// SEMI et FINE font tourner l'onde 2 plus vite ou plus lentement que la 1,
// WIDTH amincit les carrés. Rien ne s'attrape ici : les cases suffisent.

#include <stdio.h>
#include <string.h>

// synthe_interne.h : les noms des formes (FORME_…, LFO_…), rien de son état.
#include "coeur/synthe_interne.h"
#include "ui/pages.h"
#include "ui/vues/mesure.h"

static const int16_t CASES[] =
{
    P_FORME1, P_FORME2, P_DEMITONS, P_DESACCORD, P_LARGEUR, P_MODE, P_FM, P_ENV_MOD,
};

// Les cadres (les planches : 0,5 ; 2,5 ; 108 × 63, et à 131,5) et l'onde qui y
// tient (deux tours sur 96 points, 17 de part et d'autre du milieu).
#define CADRE_Y 30
#define CADRE_L 109
#define CADRE_H 64
#define GAUCHE_X GRAPHE_X
#define DROITE_X (GRAPHE_X + 131)
#define ONDE_POINTS_X 96
#define MILIEU 68
#define AMPLITUDE 17

static int32_t sinus(uint32_t phase)
{
    lfo_t l = { .forme = LFO_SINUS, .phase = phase };
    return lfo_avancer(&l);
}

// La valeur d'une forme à cette phase ; « largeur » : la part haute du carré,
// sur 2^32. Le bruit ne suit pas la phase : il tient à la colonne.
static int32_t valeur(int forme, uint32_t phase, uint32_t largeur, unsigned colonne)
{
    int32_t s = (int32_t)(phase >> 16) - 32768;
    switch (forme)
    {
        case FORME_CARRE:       // sans sa moyenne, comme le synthé
            return (phase < largeur ? 32767 : -32768) - ((int32_t)(largeur >> 16) - 32768);
        case FORME_TRIANGLE:
            return 2 * (s < 0 ? -s : s) - 32768;
        case FORME_SINUS:
            return sinus(phase);
        case FORME_BRUIT:
        {
            uint32_t h = (colonne + 1) * 0x9E3779B1u;
            h ^= h >> 15;
            h *= 0x2C1B3C6Du;
            return (int32_t)(h >> 16) - 32768;
        }
        default:
            return s;
    }
}

// Les deux ondes, colonne par colonne, d'après le patch.
static void calculer(int32_t a[ONDE_POINTS_X + 1], int32_t b[ONDE_POINTS_X + 1])
{
    int f1 = son_valeur(P_FORME1), f2 = son_valeur(P_FORME2), mode = son_valeur(P_MODE);
    uint32_t largeur = (uint32_t)(32768 - son_valeur(P_LARGEUR) * 29491 / 127) << 16;
    // La hauteur de l'oscillateur 2 contre la 1 : des demi-tons et des
    // centièmes, en 256es d'octave.
    int centiemes = (son_valeur(P_DEMITONS) - 24) * 100 + son_valeur(P_DESACCORD) - 50;
    uint32_t rapport = exp2_q16(centiemes * 256 / 1200);
    uint32_t indice = (uint32_t)(son_valeur(P_FM) * son_valeur(P_FM) * 1035 / 100);
    for (int i = 0; i <= ONDE_POINTS_X; i++)
    {
        uint64_t p1 = ((uint64_t)i << 33) / ONDE_POINTS_X;      // deux tours
        uint64_t p2 = (mode == MODE_SYNC ? (uint32_t)p1 : p1) * rapport >> 16;
        int32_t v1 = valeur(f1, (uint32_t)p1, largeur, (unsigned)i);
        int32_t v2 = valeur(f2, (uint32_t)p2, largeur, (unsigned)i + 200);
        a[i] = v1;
        b[i] = v2;
        if (mode == MODE_FM)
            a[i] = sinus((uint32_t)p1 + (uint32_t)v2 * indice);
        else if (mode == MODE_ANNEAU)
            b[i] = (int32_t)(((int64_t)v1 * v2) >> 15);
    }
}

// Une onde dans son cadre ; ce qui dépasse est ramené à la hauteur du cadre.
static void tracer(int x, const int32_t v[ONDE_POINTS_X + 1], couleur_t c)
{
    int32_t crete = 32768;
    for (int i = 0; i <= ONDE_POINTS_X; i++)
    {
        int32_t a = v[i] < 0 ? -v[i] : v[i];
        crete = a > crete ? a : crete;
    }
    int y0 = 0;
    for (int i = 0; i <= ONDE_POINTS_X; i++)
    {
        int y = MILIEU - (v[i] * AMPLITUDE + (v[i] < 0 ? -crete / 2 : crete / 2)) / crete;
        if (i)
            d_ligne(x + i - 1, y0, x + i, y, c);
        y0 = y;
    }
}

// « 2 · SAW +7 +8 C » : la forme, puis ce qui l'écarte de la 1. S'il ne tient
// pas dans le cadre, les noms courts.
static void etiquette(char buf[32], int n, int forme, bool hauteur)
{
    static const char *const NOMS[] = { "SAW", "SQUARE", "TRI", "SINE", "NOISE" };
    static const char *const COURTS[] = { "SAW", "SQR", "TRI", "SIN", "NOI" };
    int demi = son_valeur(P_DEMITONS) - 24, cent = son_valeur(P_DESACCORD) - 50;
    for (int court = 0; court < 2; court++)
    {
        int l = snprintf(buf, 32, "%d · %s", n, (court ? COURTS : NOMS)[forme]);
        if (hauteur && demi)
            l += snprintf(buf + l, 32 - l, " %s%d", demi > 0 ? "+" : "–", demi > 0 ? demi : -demi);
        if (hauteur && cent)
            snprintf(buf + l, 32 - l, " %s%d C", cent > 0 ? "+" : "–", cent > 0 ? cent : -cent);
        if (k_largeur(F_CAP, buf) <= CADRE_L - 10)
            break;
    }
}

static void cadre(int x, int n, int forme, bool hauteur, const int32_t v[ONDE_POINTS_X + 1], couleur_t c)
{
    k_effacer(x, CADRE_Y, CADRE_L, CADRE_H);
    d_cadre(x, CADRE_Y, CADRE_L, CADRE_H, 0, K_MARQUE);
    // La planche : l'onde à 6 du cadre de gauche, à 6 et demi de celui de droite.
    tracer(x + 6 + (x == DROITE_X), v, c);
    char t[32];
    etiquette(t, n, forme, hauteur);
    k_texte_l(x + 6, 34, CADRE_L - 8, F_CAP, K_TEXTE, t);
}

static void dessiner(void)
{
    static const char *const MODES[] = { "MIX", "SYNC", "FM", "RING" };
    int f1 = son_valeur(P_FORME1), f2 = son_valeur(P_FORME2), mode = son_valeur(P_MODE);
    uint32_t g = sig(sig(sig(sig(0x4F534343u, (uint32_t)f1), (uint32_t)f2), (uint32_t)son_valeur(P_DEMITONS)),
                     (uint32_t)son_valeur(P_DESACCORD));
    g = sig(sig(sig(g, (uint32_t)son_valeur(P_LARGEUR)), (uint32_t)mode), (uint32_t)son_valeur(P_FM));
    static int32_t a[ONDE_POINTS_X + 1], b[ONDE_POINTS_X + 1];
    bool gauche = k_zone(K_CLE(1), g), droite = k_zone(K_CLE(2), g);
    if (gauche || droite)
        calculer(a, b);
    // En FM, le cadre de gauche montre le sinus qu'elle module.
    if (gauche)
        cadre(GAUCHE_X, 1, mode == MODE_FM ? FORME_SINUS : f1, false, a, K_BLANC);
    if (droite)
        cadre(DROITE_X, 2, f2, true, b, K_SECOND);
    if (k_zone(K_CLE(3), sig(0x4D4F4445u, (uint32_t)mode)))
    {
        int x = GAUCHE_X + CADRE_L, l = DROITE_X - x;
        k_effacer(x, 58, l, 9);
        decoupe_t d = d_clip_lire();
        d_clip_et(x, 58, l, 9);
        k_texte_centre(x - 1, 58, l + 2, F_CAP, K_BLANC, MODES[mode]);
        d_clip_remettre(d);
    }
}

static const page_t PAGE_ =
{
    .nom = "synth_osc",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "OSC",
    .source = POUR_OSC,
    .module = MODULE_OSC,
    .vue = "onde",
    .quoi = { "Two waves, and how they", "meet: mix, sync,", "FM or ring." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
};
PAGE(PAGE_)
