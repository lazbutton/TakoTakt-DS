// TakoTakt Lab : la page push_tone (fiche L17), les trois bandes.
//
// Planche : Push-Tone. La courbe de 20 Hz à 20 kHz (tone_courbe, mesure.h : LOW,
// MID, MID AT, HIGH), 0 dB en pointillé. Trois carrés sur elle : LOW à 70 Hz et
// HIGH à 6,3 kHz se tirent en hauteur, MID à MID AT en hauteur et en travers.
// Celui de la case que tient la croix est plein. (La planche met HIGH à
// 11 kHz ; là, son carré passerait sous la pastille de l'interrupteur.)
// Module éteint : la courbe en gris.

#include "moteur/effets.h"
#include "ui/pages/push_graphe.h"
#include "ui/vues/mesure.h"     // log2_q8, tone_courbe

static const int16_t CASES[] =
{
    R_TONE_LOW, R_TONE_MID, R_TONE_MID_AT, R_TONE_HIGH, R_TONE_DRIVE, R_TONE_LEVEL,
};
enum { CASE_LOW, CASE_MID, CASE_MID_AT, CASE_HIGH };
enum { CARRE_LOW, CARRE_MID, CARRE_HIGH, NB_CARRES };

#define INTER 4                 // le module TONE
#define ZERO 34                 // 0 dB, depuis le haut du graphe
#define LIGNE_MIN 1
#define LIGNE_MAX (GRAPHE_H - 2)
#define HZ_LOW 70
#define HZ_HIGH 6325
#define ETIQUETTES_Y 86

static struct
{
    uint8_t y[GRAPHE_L + 1];
    int x[NB_CARRES], yc[NB_CARRES];
    int plein;                  // le carré plein, −1 : aucun
    bool allume;
    uint32_t carres;            // les réglages d'après lesquels ils sont placés
} G;

// Les réglages de TONE pour la courbe (DRIVE et LEVEL n'y sont pas).
static effets_reglages_t reglages(void)
{
    effets_reglages_t r = { 0 };
    r.tone.grave = (int8_t)son_valeur(R_TONE_LOW);
    r.tone.milieu = (int8_t)son_valeur(R_TONE_MID);
    r.tone.aigu = (int8_t)son_valeur(R_TONE_HIGH);
    r.tone.milieu_hz = (uint16_t)loi_milieu_hz(son_valeur(R_TONE_MID_AT));
    return r;
}

// La colonne d'une fréquence (20 Hz × 1000^(x / 240)).
static int colonne_de(int hz)
{
    return borner(((log2_q8((uint64_t)hz) - log2_q8(20)) * 1000 + 5315) / 10630, 0, GRAPHE_L - 1);
}

// Un gain en dixièmes de dB à sa ligne : 2,75 lignes par dB.
static int ligne_de(int d10)
{
    return borner(ZERO - (d10 * 11 + (d10 < 0 ? -20 : 20)) / 40, LIGNE_MIN, LIGNE_MAX);
}

static uint32_t signature(void)
{
    uint32_t g = sig(sig(0x544F4E45u, (uint32_t)son_valeur(R_TONE_LOW)), (uint32_t)son_valeur(R_TONE_MID));
    return sig(sig(g, (uint32_t)son_valeur(R_TONE_MID_AT)), (uint32_t)son_valeur(R_TONE_HIGH));
}

static void preparer(uint32_t g)
{
    if (g != G.carres)
    {
        effets_reglages_t r = reglages();
        int hz[NB_CARRES] = { HZ_LOW, r.tone.milieu_hz, HZ_HIGH };
        G.carres = g;
        for (int k = 0; k < NB_CARRES; k++)
        {
            G.x[k] = colonne_de(hz[k]);
            G.yc[k] = ligne_de(effets_tone_reponse(&r, hz[k]));
        }
    }
    int focus = page_focus();
    G.plein = focus == CASE_LOW ? CARRE_LOW : focus == CASE_MID || focus == CASE_MID_AT ? CARRE_MID
              : focus == CASE_HIGH ? CARRE_HIGH : -1;
    G.allume = son_pousse(son(), INTER);
}

// La courbe, un point sur deux calculé, l'autre entre les deux.
static void calculer(void)
{
    effets_reglages_t r = reglages();
    static int16_t d10[GRAPHE_L / 2 + 1];
    tone_courbe(d10, GRAPHE_L / 2 + 1, 2, r.tone.grave, r.tone.milieu, r.tone.aigu, r.tone.milieu_hz);
    k_souffler();
    for (int x = 0; x <= GRAPHE_L; x += 2)
    {
        G.y[x] = (uint8_t)ligne_de(d10[x / 2]);
        if (x)
            G.y[x - 1] = (uint8_t)((G.y[x - 2] + G.y[x]) / 2);
    }
}

static void dessin(void)
{
    // 100 Hz, 1 kHz, 10 kHz.
    for (int x = 56; x < GRAPHE_L; x += 80)
        k_filet_v(GRAPHE_X + x, GRAPHE_Y, GRAPHE_H);
    k_tirets(GRAPHE_X, GRAPHE_Y + ZERO, GRAPHE_X + GRAPHE_L - 1, GRAPHE_Y + ZERO, 1, 4, K_MARQUE);
    push_courbe(G.y, GRAPHE_L, G.allume ? K_BLANC : K_MARQUE, 1, 1);
    // Le plein par-dessus les autres.
    for (int passe = 0; passe < 2; passe++)
        for (int k = 0; k < NB_CARRES; k++)
            if ((k == G.plein) == (passe == 1))
                k_poignee(k, GRAPHE_X + G.x[k], GRAPHE_Y + G.yc[k], k == G.plein);
    k_texte(GRAPHE_X + 2, ETIQUETTES_Y, F_CAP, K_SECOND, "100");
    k_texte(GRAPHE_X + 136 + 3, ETIQUETTES_Y, F_CAP, K_SECOND, "1 K");
    k_texte(GRAPHE_X + 216 + 3, ETIQUETTES_Y, F_CAP, K_SECOND, "10 K");
}

static void dessiner(void)
{
    uint32_t g = signature();
    preparer(g);
    g = sig(g, (uint32_t)(G.plein + 1));
    for (int k = 0; k < NB_CARRES; k++)
        g = sig(g, k_tenu(CIBLE_POIGNEE, k));
    if (push_graphe(INTER, g))
    {
        calculer();
        push_dessiner(dessin);
    }
    for (int k = 0; k < NB_CARRES; k++)
        push_poignee_cible(k, GRAPHE_X + G.x[k], GRAPHE_Y + G.yc[k]);
}

// Ce que valaient la bande et MID AT quand le stylet a pris le carré.
static int gain_pris, milieu_pris;

static void toucher(const stylet_t *s)
{
    static const int16_t BANDES[NB_CARRES] = { R_TONE_LOW, R_TONE_MID, R_TONE_HIGH };
    static const int8_t PLACES[NB_CARRES] = { CASE_LOW, CASE_MID, CASE_HIGH };
    if (push_basculer(s, INTER) || s->genre != CIBLE_POIGNEE || s->id < 0 || s->id >= NB_CARRES)
        return;
    if (s->phase == STYLET_POSE)
    {
        gain_pris = son_valeur(BANDES[s->id]);
        milieu_pris = son_valeur(R_TONE_MID_AT);
        // La croix suit le carré ; celui du milieu la laisse sur MID AT.
        if (s->id != CARRE_MID || page_focus() != CASE_MID_AT)
            page_focus_poser(PLACES[s->id]);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int dy = s->y - s->y0;
        son_regler(BANDES[s->id], gain_pris - (dy * 4 + (dy < 0 ? -5 : 5)) / 11);
        if (s->id == CARRE_MID)
        {
            // 1,52 colonne par cran de MID AT.
            int dx = s->x - s->x0;
            son_regler(R_TONE_MID_AT, milieu_pris + (dx * 100 + (dx < 0 ? -76 : 76)) / 152);
        }
    }
}

static const page_t PAGE_ =
{
    .nom = "push_tone",
    .lieu = LIEU_PUSH,
    .rang = 4,
    .rail = "TONE",
    .source = POUR_TOUTES,
    .module = MODULE_TONE,
    .vue = "spectre",
    .quoi = { "Three bands, low, mid", "and high, and the", "final level." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
