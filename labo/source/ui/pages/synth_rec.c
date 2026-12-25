// TakoTakt Lab : la page synth_rec (fiche L20), la prise comme source.
//
// Planche : Synth-Rec. La prise entière, un trait tous les deux pixels ; ce
// qu'on n'en joue pas en gris ; START et END, deux carrés en haut ; le crochet
// de la boucle en bas, et son carré, LOOP AT. À l'envers, la boucle va de START
// à LOOP AT (modele/prise_cuite.h) : le crochet aussi.
//
// Le zoom (PLAN-SAMPLER.md, E25 ; l'iPhone seul pince) : deux doigts écartés
// agrandissent l'onde autour d'eux, jusqu'à une trame par pixel, et la
// déplacent en glissant ; resserrés, toute la prise revient. De près, l'onde est
// celle des échantillons, avec une marque à chaque centième de seconde : c'est
// le pas de START, END et LOOP AT (la table des réglages), donc le plus fin
// qu'un carré sache se poser (327 trames à 32 kHz). Un carré tiré de près avance
// d'un pas tous les PAS_PIXELS au plus, et la vue le suit.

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

#define PAS_PIXELS 16               // de près : au plus tant de pixels pour un centième de seconde
#define MARQUE_PIXELS 8             // les centièmes se marquent à partir de cet écart

// Le zoom : la part de la prise à l'écran, « nb » trames depuis « de » ; nb 0 :
// toute la prise. Il tient tant que la prise est la même.
static struct
{
    uint32_t de, nb;
    uint32_t version, longueur;     // la prise où il a été fait
    uint32_t ancre, largeur;        // au début d'un pincement : la trame sous les doigts, ce qu'on voyait
    // La crête basse et la haute de chaque colonne (−24 à 24), et ce qu'elles montrent.
    int8_t bas[GRAPHE_L], haut[GRAPHE_L];
    uint32_t cle_de, cle_nb, cle_version;
    int vu[NB_CARRES];              // les trois places, pour suivre celle qui change aux touches
} Z;

static uint32_t total(void)
{
    return son()->prise_trames;
}

static bool zoomee(void)
{
    return Z.nb && Z.nb < total() && Z.longueur == total() && Z.version == prise_version() && prise_de(son());
}

static uint32_t vue_de(void)
{
    return zoomee() ? Z.de : 0;
}

static uint32_t vue_nb(void)
{
    return zoomee() ? Z.nb : total();
}

static uint32_t trame_de(int centiemes)
{
    return (uint32_t)centiemes * prise_freq() / 100u;
}

// Une fenêtre de « nb » trames qui ne sort pas de la prise.
static uint32_t dans_la_prise(int64_t de, uint32_t nb)
{
    int64_t max = (int64_t)total() - nb;
    return (uint32_t)(de < 0 ? 0 : de > max ? max : de);
}

// Les colonnes de l'onde vue de près, d'après les échantillons. Jamais dans
// dessiner : au pincement, et à chaque image s'il le faut.
static void colonnes(void)
{
    if (!zoomee() || (Z.cle_de == Z.de && Z.cle_nb == Z.nb && Z.cle_version == Z.version))
        return;
    uint32_t nb;
    const int16_t *x = prise_gardee(&nb);
    if (!x || !nb)
        return;
    int32_t avant = x[Z.de ? Z.de - 1 : 0];     // chaque colonne tient à la précédente
    for (int i = 0; i < GRAPHE_L; i++)
    {
        uint32_t a = Z.de + (uint32_t)((uint64_t)Z.nb * (unsigned)i / GRAPHE_L);
        uint32_t b = Z.de + (uint32_t)((uint64_t)Z.nb * (unsigned)(i + 1) / GRAPHE_L);
        int32_t bas = avant, haut = avant;
        for (uint32_t k = a; k < b && k < nb; k++)
        {
            bas = x[k] < bas ? x[k] : bas;
            haut = x[k] > haut ? x[k] : haut;
            avant = x[k];
        }
        Z.bas[i] = (int8_t)(bas * 24 / 32767);
        Z.haut[i] = (int8_t)(haut * 24 / 32767);
    }
    Z.cle_de = Z.de;
    Z.cle_nb = Z.nb;
    Z.cle_version = Z.version;
}

// Amener la place d'un réglage à la colonne « x » : si elle est hors de l'écran, ou
// de toute façon (« tenir » : un carré tiré de près reste sous le stylet, et c'est
// l'onde qui passe dessous).
static void suivre(int id, int x, bool tenir)
{
    if (!zoomee())
        return;
    uint32_t f = trame_de(son_valeur(id));
    if (!tenir && f >= Z.de && f <= Z.de + Z.nb)
        return;
    Z.de = dans_la_prise((int64_t)f - (int64_t)borner(x, 0, GRAPHE_L) * Z.nb / GRAPHE_L, Z.nb);
    colonnes();
}

static void pincer(const pince_t *p)
{
    if (!prise_de(son()) || total() <= GRAPHE_L)
        return;
    if (p->phase == STYLET_POSE)
    {
        Z.largeur = vue_nb();
        Z.ancre = vue_de() + (uint32_t)((uint64_t)borner(p->x0 - GRAPHE_X, 0, GRAPHE_L) * Z.largeur / GRAPHE_L);
    }
    if (!Z.largeur)
        return;
    // La trame prise sous les doigts y reste : écartés, ils agrandissent autour
    // d'elle ; glissés, ils l'emmènent.
    uint64_t nb = (uint64_t)Z.largeur * 256u / (uint32_t)(p->echelle > 0 ? p->echelle : 1);
    nb = nb < GRAPHE_L ? GRAPHE_L : nb > total() ? total() : nb;
    Z.nb = (uint32_t)nb;
    Z.de = dans_la_prise((int64_t)Z.ancre - (int64_t)((uint64_t)borner(p->x - GRAPHE_X, 0, GRAPHE_L) * nb / GRAPHE_L), Z.nb);
    Z.version = prise_version();
    Z.longueur = total();
    if (p->phase == STYLET_LEVE)
        Z.largeur = 0;
    colonnes();
}

static bool boucle_la(void)
{
    return son_valeur(R_REC_LOOP) != REC_LOOP_OFF;
}

// Une place, en centièmes de seconde, sur la largeur du graphe (0 à GRAPHE_L − 1) ;
// vue de près, −1 ou GRAPHE_L si elle est hors de l'écran.
static int place_de(int centiemes)
{
    uint32_t de = vue_de(), nb = vue_nb(), f = trame_de(centiemes);
    if (zoomee() && (f < de || f > de + nb))
        return f < de ? -1 : GRAPHE_L;
    int x = nb ? (int)(((uint64_t)(f - de) * GRAPHE_L + nb / 2) / nb) : 0;
    return borner(x, 0, GRAPHE_L - 1);
}

static bool a_l_ecran(int x)
{
    return x >= 0 && x < GRAPHE_L;
}

// L'onde vue de près, et les centièmes de seconde sous elle.
static void dessiner_de_pres(void)
{
    uint32_t debut = trame_de(son_valeur(R_REC_START)), fin = trame_de(son_valeur(R_REC_END));
    for (int i = 0; i < GRAPHE_L; i++)
    {
        uint32_t f = Z.de + (uint32_t)((uint64_t)Z.nb * (unsigned)i / GRAPHE_L);
        d_rect(GRAPHE_X + i, AXE_Y - Z.haut[i], 1, Z.haut[i] - Z.bas[i] + 1, f >= debut && f <= fin ? K_TEXTE : K_MARQUE);
    }
    if ((uint64_t)prise_freq() * GRAPHE_L / 100u < (uint64_t)MARQUE_PIXELS * Z.nb)
        return;
    for (int cs = (int)((uint64_t)Z.de * 100u / prise_freq()); trame_de(cs) <= Z.de + Z.nb; cs++)
    {
        int x = place_de(cs);
        if (a_l_ecran(x))
            d_rect(GRAPHE_X + x, GRAPHE_Y + 55, 1, 3, K_SECOND);
    }
}

static void dessiner_onde(int debut, int fin)
{
    const uint8_t *traits = prise_traits();
    d_rect(GRAPHE_X, AXE_Y, GRAPHE_L, 1, K_FILET);
    if (!prise_de(son()))
        return;
    if (zoomee())
    {
        dessiner_de_pres();
        return;
    }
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
    if (zoomee())       // et ce qu'on en voit, au centième près (les colonnes, elles, à la trame)
        g = sig(sig(sig(sig(g, Z.de), Z.nb), (uint32_t)son_valeur(R_REC_START)), (uint32_t)son_valeur(R_REC_END));
    if (k_zone(K_CLE(1), g))
    {
        decoupe_t d = d_clip_lire();
        d_clip_et(0, ZONE_Y, LARGEUR, ZONE_H);
        k_effacer(0, ZONE_Y, LARGEUR, ZONE_H);
        dessiner_onde(x[CARRE_START], x[CARRE_END]);
        if (a_l_ecran(x[CARRE_START]))
            d_rect(GRAPHE_X + x[CARRE_START], GRAPHE_Y + 2, 1, 57, K_BLANC);
        if (a_l_ecran(x[CARRE_END]))
            d_rect(GRAPHE_X + x[CARRE_END], GRAPHE_Y + 2, 1, 57, K_BLANC);
        // Le crochet, coupé aux bords ; rien si toute la boucle est d'un même côté.
        int a = x[CARRE_LOOP], b = x[envers ? CARRE_START : CARRE_END];
        if (boucle && !(a < 0 && b < 0) && !(a >= GRAPHE_L && b >= GRAPHE_L))
        {
            int xb = GRAPHE_X + borner(a, 0, GRAPHE_L - 1), xf = GRAPHE_X + borner(b, 0, GRAPHE_L - 1);
            int gauche = xb < xf ? xb : xf, droite = xb < xf ? xf : xb;
            d_rect(gauche, BOUCLE_Y, droite - gauche + 1, 1, K_BLANC);
            if (a_l_ecran(a))
                d_rect(xb, BOUCLE_Y - 4, 1, 9, K_BLANC);
            if (a_l_ecran(b))
                d_rect(xf, BOUCLE_Y - 4, 1, 9, K_BLANC);
            // Son nom hors du crochet, à côté du carré ; faute de place, de l'autre côté.
            const char *mot = ping ? "PING" : "LOOP";
            int l = k_largeur(F_CAP, mot), xm = envers ? xb + 8 : xb - 8 - l;
            if (xm < GRAPHE_X)
                xm = droite + 8;
            if (xm + l > GRAPHE_X + GRAPHE_L)
                xm = gauche - 8 - l;
            if (xm >= GRAPHE_X && a_l_ecran(a))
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
                if (plein != (passe == 1) || (k == CARRE_LOOP && !boucle))
                    continue;
                int y = k == CARRE_LOOP ? BOUCLE_Y : HAUT_Y;
                if (a_l_ecran(x[k]))
                    k_poignee(k, GRAPHE_X + x[k], y, plein);
                else    // hors de l'écran : un trait dans la marge, de son côté
                    d_rect(x[k] < 0 ? GRAPHE_X - 4 : GRAPHE_X + GRAPHE_L + 2, y - 3, 2, 7, plein ? K_BLANC : K_SECOND);
            }
        d_clip_remettre(d);
    }
    for (int k = 0; k < NB_CARRES; k++)
        if ((k != CARRE_LOOP || boucle) && a_l_ecran(x[k]))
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
        // Les pixels glissés, en centièmes de seconde à l'échelle de l'écran ; de
        // près, un pas au plus tous les PAS_PIXELS, sinon il faudrait plus d'un
        // écran pour un seul.
        int64_t num = (int64_t)(s->x - s->x0) * vue_nb() * 100, den = (int64_t)prise_freq() * GRAPHE_L;
        const bool pres = zoomee() && (int64_t)vue_nb() * 100 * PAS_PIXELS < den;
        if (pres)
        {
            num = s->x - s->x0;
            den = PAS_PIXELS;
        }
        son_regler(id, valeur_prise + (int)((num + (num < 0 ? -den / 2 : den / 2)) / den));
        suivre(id, s->x - GRAPHE_X, pres);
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

#endif

static void ouvrir(void)
{
#ifdef AVEC_VUE
    // Record a pu montrer une autre prise, qu'on n'a pas gardée.
    if (prise_de(son()))
        montrer();
    else
        vue_prise_montrer(NULL, 0, NULL);
#endif
    Z.largeur = 0;
    for (int k = 0; k < NB_CARRES; k++)
        Z.vu[k] = son_valeur(REGLAGE_DE[k]);
    colonnes();
}

static void tache(void)
{
    // Aux touches, la vue suit le réglage qui change.
    int focus = page_focus();
    for (int k = 0; k < NB_CARRES; k++)
    {
        int v = son_valeur(REGLAGE_DE[k]);
        if (v != Z.vu[k] && focus >= 0 && CASES[focus] == REGLAGE_DE[k] && !k_tenu(CIBLE_POIGNEE, k))
            suivre(REGLAGE_DE[k], GRAPHE_L / 2, false);
        Z.vu[k] = v;
    }
    colonnes();
#ifdef AVEC_VUE
    vue_prise_tete(prise_tete());
    vue_prise_fenetre(vue_de(), zoomee() ? vue_de() + vue_nb() : 0);
#endif
}

static void fermer(void)
{
#ifdef AVEC_VUE
    vue_prise_fenetre(0, 0);
#endif
}

static const page_t PAGE_ =
{
    .nom = "synth_rec",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "REC",
    .source = POUR_PRISE,
    .module = MODULE_OSC,
    .vue = "prise",
    .quoi = { "Where the take starts,", "ends and loops, and", "the note it holds." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .pincer = pincer,
};
PAGE(PAGE_)
