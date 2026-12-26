// TakoTakt Lab : la page synth_env (fiche L11), les deux enveloppes.
//
// Planche : Synth-Env. L'ampli en trait plein sur son aire, le filtre en
// pointillé, l'une sur l'autre. AMP | FILTER choisit celle que tirent les trois
// carrés : l'attaque ; la chute et la tenue ; la relâche. L'enveloppe choisie
// est celle de la case que tient la croix : descendre sur une case FLT la
// choisit aussi, et toucher un des deux mots y mène la croix.

#include "ui/pages.h"
#include "ui/vues/mesure.h"     // exp2_q16

static const int16_t CASES[] =
{
    P_AA, P_AD, P_AS, P_AR, P_FA, P_FD, P_FS, P_FR,
};

// Une enveloppe par rangée de cases : 0 l'ampli, 1 le filtre.
enum { ENV_AMP, ENV_FILTRE_, NB_ENV };
static const char *const MOTS[NB_ENV] = { "AMP", "FILTER" };
// Les carrés, et la place (dans sa rangée) des cases que chacun règle.
enum { CARRE_ATTAQUE, CARRE_CHUTE, CARRE_RELACHE, NB_CARRES };

// La géométrie, depuis le coin du graphe (les mesures de la planche).
#define X_0 6
#define HAUT_ 6             // le sommet de l'attaque
#define BAS_ 62             // le silence
#define X_TENUE 158         // là où la note est lâchée
#define PALIER 14           // ce qu'une durée nulle prend quand même
#define ZONE_Y PAGE_Y
#define ZONE_H (CASES_Y - 2 - PAGE_Y)
#define ONGLETS_Y 28
#define ONGLETS_ECART 8

typedef struct
{
    int x[5], y[5];         // le silence, le sommet, la tenue, la relâche, le silence
} trace_t;

// Ce que valaient les réglages quand le stylet a pris un carré, et de quelle
// enveloppe.
static int prise[4], env_prise;

static int case_de(int env, int place)
{
    return CASES[env * 4 + place];
}

// La largeur d'une durée : p donne 10^(4 p / 127 − 3) secondes (1 ms à 10 s).
// Jusqu'à une seconde, « par_s » colonnes par seconde ; au-delà, « par_dix »
// colonnes à 10 s, en logarithme : la forme tient toujours dans le graphe.
static int duree(int p, int par_s, int par_dix)
{
    int l = 4 * p - 3 * 127;        // 127 × log10 des secondes
    if (l <= 0)
        return (int)((exp2_q16((l * 1714 + 128) >> 8) * (uint32_t)par_s + 32768) >> 16);
    return par_s + (par_dix * l + 63) / 127;
}

static trace_t tracer(int env)
{
    trace_t t;
    int tenue = HAUT_ + ((BAS_ - HAUT_) * (127 - son_valeur(case_de(env, 2))) + 63) / 127;
    int xa = X_0 + PALIER + duree(son_valeur(case_de(env, 0)), 40, 12);
    int xc = xa + PALIER + duree(son_valeur(case_de(env, 1)), 40, 12);
    int xr = X_TENUE + PALIER + duree(son_valeur(case_de(env, 3)), 46, 16);
    t.x[0] = X_0;
    t.y[0] = BAS_;
    t.x[1] = xa;
    t.y[1] = HAUT_;
    t.x[2] = xc;
    t.y[2] = tenue;
    t.x[3] = X_TENUE;
    t.y[3] = tenue;
    t.x[4] = xr;
    t.y[4] = BAS_;
    return t;
}

// La place d'un carré sur le tracé.
static void place(const trace_t *t, int carre, int *x, int *y)
{
    int i = carre == CARRE_ATTAQUE ? 1 : carre == CARRE_CHUTE ? 2 : 4;
    *x = GRAPHE_X + t->x[i];
    *y = GRAPHE_Y + t->y[i];
}

// L'aire sous un tracé, colonne par colonne.
static void aire(const trace_t *t)
{
    for (int s = 0; s < 4; s++)
    {
        int x0 = t->x[s], x1 = t->x[s + 1], y0 = t->y[s], y1 = t->y[s + 1];
        for (int x = x0; x < x1; x++)
        {
            int y = y0 + (y1 - y0) * (x - x0) / (x1 - x0);
            d_rect(GRAPHE_X + x, GRAPHE_Y + y, 1, BAS_ - y, K_NUIT);
        }
    }
}

// Un tracé en pointillés (2 points sur 4), le compte continu d'un segment à
// l'autre.
static void pointiller(const trace_t *t)
{
    int rang = 0;
    for (int s = 0; s < 4; s++)
    {
        int dx = t->x[s + 1] - t->x[s], dy = t->y[s + 1] - t->y[s];
        int n = dx > (dy < 0 ? -dy : dy) ? dx : (dy < 0 ? -dy : dy);
        for (int i = 0; i < n; i++, rang++)
            if (rang % 4 < 2)
                d_rect(GRAPHE_X + t->x[s] + (dx * i + n / 2) / n,
                       GRAPHE_Y + t->y[s] + (dy * i + (dy < 0 ? -n / 2 : n / 2)) / n, 1, 1, K_SECOND);
    }
}

static void ligne_pleine(const trace_t *t)
{
    for (int s = 0; s < 4; s++)
        d_ligne(GRAPHE_X + t->x[s], GRAPHE_Y + t->y[s], GRAPHE_X + t->x[s + 1], GRAPHE_Y + t->y[s + 1], K_BLANC);
}

// Le mot d'une enveloppe : « FILTER » finit à la marge, « AMP » le précède.
static int x_mot(int env)
{
    int x = MARGE + LARGE - k_largeur(F_CAP, MOTS[ENV_FILTRE_]);
    return env == ENV_FILTRE_ ? x : x - ONGLETS_ECART - k_largeur(F_CAP, MOTS[ENV_AMP]);
}

static void dessiner(void)
{
    int focus = page_focus(), env = focus >= 4 ? ENV_FILTRE_ : ENV_AMP;
    // Celui qu'on règle : celui de la case que tient la croix.
    int rang = focus < 0 ? 0 : focus % 4;
    int regle = rang == 0 ? CARRE_ATTAQUE : rang == 3 ? CARRE_RELACHE : CARRE_CHUTE;
    trace_t amp = tracer(ENV_AMP), filtre = tracer(ENV_FILTRE_);
    const trace_t *choisi = env == ENV_AMP ? &amp : &filtre;

    uint32_t g = sig(1, (uint32_t)(env * 4 + regle));
    for (int i = 0; i < 8; i++)
        g = sig(g, (uint32_t)son_valeur(CASES[i]));
    for (int k = 0; k < NB_CARRES; k++)
        g = sig(g, k_tenu(CIBLE_POIGNEE, k));
    if (k_zone(K_CLE(1), g))
    {
        decoupe_t d = d_clip_lire();
        d_clip_et(0, ZONE_Y, LARGEUR, ZONE_H);
        k_effacer(0, ZONE_Y, LARGEUR, ZONE_H);
        k_filet(GRAPHE_X, GRAPHE_Y + BAS_, GRAPHE_L);
        aire(&amp);
        pointiller(&filtre);
        ligne_pleine(&amp);
        for (int e = 0; e < NB_ENV; e++)
            k_texte(x_mot(e), ONGLETS_Y, F_CAP, e == env ? K_BLANC : K_SECOND, MOTS[e]);
        // Celui qu'on règle, plein, par-dessus les autres.
        for (int passe = 0; passe < 2; passe++)
            for (int k = 0; k < NB_CARRES; k++)
                if ((k == regle) == (passe == 1))
                {
                    int x, y;
                    place(choisi, k, &x, &y);
                    k_poignee(k, x, y, k == regle);
                }
        d_clip_remettre(d);
    }
    for (int e = 0; e < NB_ENV; e++)
        k_cible(CIBLE_ONGLET, e, x_mot(e) - 4, PAGE_Y, k_largeur(F_CAP, MOTS[e]) + 8, CIBLE_MIN_H);
    for (int k = 0; k < NB_CARRES; k++)
    {
        int x, y;
        place(choisi, k, &x, &y);
        k_poignee_cible(k, x, y);
    }
}

// Les trois carrés se tirent de là où on les a pris : en travers, un cran de
// durée par colonne (à droite : plus long) ; la chute, en hauteur, la tenue,
// qui suit le stylet.
static void toucher(const stylet_t *s)
{
    int focus = page_focus();
    if (s->genre == CIBLE_ONGLET)
    {
        // La même case, dans l'autre rangée.
        if (k_appui(s, CIBLE_ONGLET, s->id))
            page_focus_poser(s->id * 4 + (focus < 0 ? 0 : focus % 4));
        return;
    }
    if (s->genre != CIBLE_POIGNEE || s->id < 0 || s->id >= NB_CARRES)
        return;
    if (s->phase == STYLET_POSE)
    {
        env_prise = focus >= 4 ? ENV_FILTRE_ : ENV_AMP;
        for (int i = 0; i < 4; i++)
            prise[i] = son_valeur(case_de(env_prise, i));
        // La croix suit le carré ; sur celui de la chute, elle reste sur la
        // tenue si elle y est déjà.
        int rang = s->id == CARRE_ATTAQUE ? 0 : s->id == CARRE_RELACHE ? 3 : focus % 4 == 2 ? 2 : 1;
        page_focus_poser(env_prise * 4 + rang);
    }
    else if (s->phase == STYLET_GLISSE)
    {
        int dx = s->x - s->x0, dy = s->y - s->y0;
        if (s->id == CARRE_ATTAQUE)
        {
            son_regler(case_de(env_prise, 0), prise[0] + dx);
        }
        else if (s->id == CARRE_RELACHE)
        {
            son_regler(case_de(env_prise, 3), prise[3] + dx);
        }
        else
        {
            int ds = (dy * 127 + (dy < 0 ? -(BAS_ - HAUT_) / 2 : (BAS_ - HAUT_) / 2)) / (BAS_ - HAUT_);
            son_regler(case_de(env_prise, 1), prise[1] + dx);
            son_regler(case_de(env_prise, 2), prise[2] - ds);
        }
    }
}

static const page_t PAGE_ =
{
    .nom = "synth_env",
    .lieu = LIEU_SYNTH,
    .rang = 3,
    .rail = "ENV",
    .source = POUR_TOUTES,
    .module = MODULE_ENV,
    .vue = "niveau",
    .quoi = { "How the sound starts,", "holds and ends. The", "filter has its own." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
