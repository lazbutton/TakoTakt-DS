// TakoTakt Lab : la page synth_lfo (fiche L12).
//
// Planche : Synth-Lfo. La forme du LFO sur deux tours, avec le point où il en
// est, et ses quatre tirettes : PIT, FLT, WID, TRM (ce qu'il mène).

#include "coeur/synthe_interne.h"      // les noms des formes (LFO_…), rien de son état
#include "ui/pages.h"
#include "ui/pages/synth_tirette.h"
#include "ui/vues/mesure.h"

static const int16_t CASES[] =
{
    P_LFO_FORME, P_LFO_VITESSE, P_LFO_HAUTEUR, P_LFO_FILTRE, P_LFO_LARGEUR, P_TREMOLO,
};

// La courbe (132 de large à partir de 8, le milieu à 62) et les tirettes.
#define COURBE_X GRAPHE_X
#define COURBE_L 132
#define MILIEU 62
#define DEMI 23
#define NB_TIRETTES 4
#define TIRETTE_X(k) (168 + 24 * (k))
#define NOM_Y 86

static const struct
{
    int16_t param, place;
    const char *nom;
} TIRETTES[NB_TIRETTES] =
{
    { P_LFO_HAUTEUR, 2, "PIT" }, { P_LFO_FILTRE, 3, "FLT" }, { P_LFO_LARGEUR, 4, "WID" }, { P_TREMOLO, 5, "TRM" },
};

// Le point : où le LFO en est, sur les deux tours dessinés.
static struct
{
    uint32_t phase;             // dans le tour, à partir du début de la courbe
    int tour;                   // 0 ou 1
    int x;                      // la colonne montrée
    int images;
} P;

// Le triangle part du haut dans le synthé ; la planche le montre du bas : sa
// courbe commence à la moitié du tour.
static uint32_t decalage(int forme)
{
    return forme == LFO_TRIANGLE ? 0x80000000u : 0;
}

// La valeur à la colonne x (0 à COURBE_L), comme le fait le synthé.
static int32_t valeur(int forme, int x)
{
    uint64_t q = ((uint64_t)x << 33) / COURBE_L;        // deux tours
    // « Random » tient sa valeur un tour : deux paliers, pour le dessin.
    lfo_t l = { .forme = (uint8_t)forme, .phase = (uint32_t)q + decalage(forme),
                .tenu = q < ((uint64_t)1 << 32) ? 18000 : -13000 };
    return lfo_avancer(&l);
}

// La courbe d'une forme, gardée : le point qui avance la redessine sans la
// recalculer (une division sur 64 bits par colonne).
static const uint8_t *rangees(int forme)
{
    static uint8_t y[COURBE_L + 1];
    static int8_t gardee = -1;
    if (gardee != forme)
    {
        for (int x = 0; x <= COURBE_L; x++)
        {
            int32_t v = valeur(forme, x);
            y[x] = (uint8_t)(MILIEU - (v * DEMI + (v < 0 ? -16384 : 16384)) / 32768);
        }
        gardee = (int8_t)forme;
    }
    return y;
}

static void courbe(void)
{
    int forme = son_valeur(P_LFO_FORME);
    if (!k_zone(K_CLE(1), sig(sig(0x4C464F31u, (uint32_t)forme), (uint32_t)P.x)))
        return;
    const uint8_t *y = rangees(forme);
    k_effacer(6, 34, 138, 56);
    d_rect(COURBE_X, MILIEU, COURBE_L, 1, K_FILET);
    for (int x = 1; x <= COURBE_L; x++)
        d_ligne(COURBE_X + x - 1, y[x - 1], COURBE_X + x, y[x], K_BLANC);
    d_arrondi(COURBE_X + P.x - 2, y[P.x] - 2, 5, 5, 2, K_BLANC);
}

static void tirettes(void)
{
    for (int k = 0; k < NB_TIRETTES; k++)
    {
        int param = TIRETTES[k].param, x = TIRETTE_X(k);
        bool sans = son_sans_objet(son(), param);
        int v = sans ? 0 : son_valeur(param);
        bool tenu = k_tenu(CIBLE_POIGNEE, k);
        if (k_zone(K_CLE(2 + k), sig(sig(sig(0x4C464F32u, (uint32_t)v), sans), tenu)))
        {
            k_effacer(x - 12, 30, 24, 65);
            tirette_dessiner(x, v, tenu);
            k_texte_centre(x - 12, NOM_Y, 24, F_CAP, v > 0 ? K_BLANC : K_SECOND, TIRETTES[k].nom);
        }
        if (!sans)
            tirette_cible(k, x, 24);
    }
}

static void ouvrir(void)
{
    lfo_t l = mesure_lfo();
    P.phase = l.phase - decalage(l.forme);
    P.tour = 0;
    P.images = VUE_CADENCE - 1;
    P.x = 0;
}

static void tache(void)
{
    lfo_t l = mesure_lfo();
    uint32_t phase = l.phase - decalage(l.forme);
    if (phase < P.phase)        // un tour de plus
        P.tour ^= 1;
    P.phase = phase;
    if (++P.images < VUE_CADENCE)
        return;
    P.images = 0;
    P.x = (int)(((((uint64_t)P.tour << 32) | phase) * COURBE_L) >> 33);
}

static void dessiner(void)
{
    courbe();
    tirettes();
}

static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_POIGNEE || s->phase == STYLET_LEVE || s->id < 0 || s->id >= NB_TIRETTES)
        return;
    page_focus_poser(TIRETTES[s->id].place);
    son_regler(TIRETTES[s->id].param, tirette_valeur(s->y));
}

static const page_t PAGE_ =
{
    .nom = "synth_lfo",
    .lieu = LIEU_SYNTH,
    .rang = 4,
    .rail = "LFO",
    .source = POUR_TOUTES,
    .module = MODULE_LFO,
    .vue = "mouvement",
    .quoi = { "A slow wave that moves", "pitch, filter, width", "or volume." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
