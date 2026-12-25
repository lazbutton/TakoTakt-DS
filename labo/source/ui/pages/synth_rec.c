// TakoTakt Lab : la page synth_rec (fiche L20), la prise comme source.
//
// Planche : Synth-Rec. La prise entière, un trait tous les deux pixels ; ce
// qu'on n'en joue pas en gris ; START et END, deux carrés en haut ; le crochet
// de la boucle en bas, et son carré, LOOP AT. À l'envers, la boucle va de START
// à LOOP AT (modele/prise_cuite.h) : le crochet aussi.

#include "modele/prise_cuite.h"
#include "ui/pages.h"
// La vue « prise » (L13), dès qu'elle est là : la page lui donne la prise gardée
// et la place de la lecture ; le découpage, elle le lit dans le son.
#if defined(__has_include)
#if __has_include("ui/vues/prise.h")
#include "ui/vues/prise.h"
#define AVEC_VUE 1
#endif
#endif

static const int16_t CASES[] =
{
    R_REC_START, R_REC_END, R_REC_ROOT, R_REC_FINE, R_REC_REVERSE, R_REC_LOOP, R_REC_LOOP_AT, R_REC_XFADE,
};
#define NB_CASES ((int)(sizeof(CASES) / sizeof(CASES[0])))

// Les carrés, par le réglage qu'ils tirent.
enum { CARRE_START, CARRE_END, CARRE_LOOP, NB_CARRES };
static const int16_t REGLAGE_DE[NB_CARRES] = { R_REC_START, R_REC_END, R_REC_LOOP_AT };
#define HAUT_Y (GRAPHE_Y + 4)       // les carrés de START et END
#define AXE_Y (GRAPHE_Y + 30)       // le milieu de l'onde
#define BOUCLE_Y (GRAPHE_Y + 62)    // le crochet

// La zone du graphe : ses carrés débordent sur les marges quand le stylet les tient.
#define ZONE_Y PAGE_Y
#define ZONE_H (CASES_Y - 2 - PAGE_Y)

// Ce que valait le réglage quand le stylet a pris son carré.
static int valeur_prise;

static bool boucle_la(void)
{
    return son_valeur(R_REC_LOOP) != REC_LOOP_OFF;
}

// Une place, en centièmes de seconde, sur la largeur du graphe (0 à GRAPHE_L).
static int place_de(int centiemes)
{
    uint32_t nb = son()->prise_trames;
    int x = nb ? (int)(((uint32_t)centiemes * prise_freq() / 100u * GRAPHE_L + nb / 2) / nb) : 0;
    return borner(x, 0, GRAPHE_L - 1);
}

static void dessiner_onde(int debut, int fin)
{
    const uint8_t *traits = prise_traits();
    d_rect(GRAPHE_X, AXE_Y, GRAPHE_L, 1, K_FILET);
    if (!prise_de(son()))
        return;
    for (int i = 0; i < PRISE_TRAITS; i++)
    {
        int x = i * GRAPHE_L / PRISE_TRAITS, h = (traits[i] * 24 + 127) / 255;
        d_rect(GRAPHE_X + x, AXE_Y - h, 1, 2 * h + 1, x >= debut && x <= fin ? K_TEXTE : K_MARQUE);
    }
}

static void dessiner(void)
{
    int focus = page_focus(), regle = focus >= 0 ? CASES[focus] : R_AUCUN;
    int x[NB_CARRES];
    for (int k = 0; k < NB_CARRES; k++)
        x[k] = place_de(son_valeur(REGLAGE_DE[k]));
    bool boucle = boucle_la(), envers = son_valeur(R_REC_REVERSE) != 0;
    bool ping = son_valeur(R_REC_LOOP) == REC_LOOP_PING;
    // L'onde : une prise en remplace une autre, à la même longueur parfois.
    uint32_t g = sig(sig(1, son()->prise_trames), prise_de(son()));
    const uint8_t *traits = prise_traits();
    for (int i = 0; i < PRISE_TRAITS; i += 4)
        g = sig(g, (uint32_t)traits[i] << 24 | (uint32_t)traits[i + 1] << 16 | (uint32_t)traits[i + 2] << 8 | traits[i + 3]);
    for (int k = 0; k < NB_CARRES; k++)
        g = sig(g, (uint32_t)(x[k] * 4 + k_tenu(CIBLE_POIGNEE, k) * 2 + (regle == REGLAGE_DE[k])));
    g = sig(g, (uint32_t)(boucle * 4 + envers * 2 + ping));
    if (k_zone(K_CLE(1), g))
    {
        decoupe_t d = d_clip_lire();
        d_clip_et(0, ZONE_Y, LARGEUR, ZONE_H);
        k_effacer(0, ZONE_Y, LARGEUR, ZONE_H);
        dessiner_onde(x[CARRE_START], x[CARRE_END]);
        d_rect(GRAPHE_X + x[CARRE_START], GRAPHE_Y + 2, 1, 57, K_BLANC);
        d_rect(GRAPHE_X + x[CARRE_END], GRAPHE_Y + 2, 1, 57, K_BLANC);
        if (boucle)
        {
            int xb = GRAPHE_X + x[CARRE_LOOP], xf = GRAPHE_X + x[envers ? CARRE_START : CARRE_END];
            int gauche = xb < xf ? xb : xf, droite = xb < xf ? xf : xb;
            d_rect(gauche, BOUCLE_Y, droite - gauche + 1, 1, K_BLANC);
            d_rect(xb, BOUCLE_Y - 4, 1, 9, K_BLANC);
            d_rect(xf, BOUCLE_Y - 4, 1, 9, K_BLANC);
            // Son nom hors du crochet, à côté du carré ; faute de place, de l'autre côté.
            const char *mot = ping ? "PING" : "LOOP";
            int l = k_largeur(F_CAP, mot), xm = envers ? xb + 8 : xb - 8 - l;
            if (xm < GRAPHE_X)
                xm = droite + 8;
            if (xm + l > GRAPHE_X + GRAPHE_L)
                xm = gauche - 8 - l;
            if (xm >= GRAPHE_X)
            {
                // Le trait de START ou de END qui passerait au-dessus ne le touche pas.
                k_effacer(xm - 1, BOUCLE_Y - 6, l + 2, 10);
                k_texte(xm, BOUCLE_Y - 3, F_CAP, K_SECOND, mot);
            }
        }
        // Celui qu'on règle, plein, par-dessus les autres.
        for (int passe = 0; passe < 2; passe++)
            for (int k = 0; k < NB_CARRES; k++)
            {
                bool plein = regle == REGLAGE_DE[k];
                if (plein == (passe == 1) && (k != CARRE_LOOP || boucle))
                    k_poignee(k, GRAPHE_X + x[k], k == CARRE_LOOP ? BOUCLE_Y : HAUT_Y, plein);
            }
        d_clip_remettre(d);
    }
    for (int k = 0; k < NB_CARRES; k++)
        if (k != CARRE_LOOP || boucle)
            k_poignee_cible(k, GRAPHE_X + x[k], k == CARRE_LOOP ? BOUCLE_Y : HAUT_Y);
}

// Un carré se tire de là où on l'a pris : le toucher ne le déplace pas.
static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_POIGNEE || s->id < 0 || s->id >= NB_CARRES)
        return;
    int id = REGLAGE_DE[s->id];
    if (s->phase == STYLET_POSE)
    {
        valeur_prise = son_valeur(id);
        for (int k = 0; k < NB_CASES; k++)
            if (CASES[k] == id)
                page_focus_poser(k);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int cs = (int)(son()->prise_trames * 100u / prise_freq()), dx = s->x - s->x0;
        son_regler(id, valeur_prise + (dx * cs + (dx < 0 ? -GRAPHE_L / 2 : GRAPHE_L / 2)) / GRAPHE_L);
    }
}

#ifdef AVEC_VUE
static void montrer(void)
{
    uint32_t nb;
    const int16_t *pcm = prise_gardee(&nb);
    vue_prise_montrer(pcm, nb, NULL);
}

static void __attribute__((constructor)) brancher_vue(void)
{
    prise_changee = montrer;
}

// Record a pu montrer une autre prise, qu'on n'a pas gardée.
static void ouvrir(void)
{
    if (prise_de(son()))
        montrer();
    else
        vue_prise_montrer(NULL, 0, NULL);
}

static void tache(void)
{
    vue_prise_tete(prise_tete());
}
#endif

static const page_t PAGE_ =
{
    .nom = "synth_rec",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "REC",
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
#ifdef AVEC_VUE
    .ouvrir = ouvrir,
    .tache = tache,
#endif
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
