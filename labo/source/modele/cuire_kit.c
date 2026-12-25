// TakoTakt Lab : KIT, ce qu'il cuit et son nuage (fiche T12 ; voir cuire_kit.h). Le
// mode d'emploi des accroches : modele/type.h, « Les accroches du modèle ».

#include <stdlib.h>
#include <string.h>

#include "modele/cuire_kit.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"

// Une tranche ne descend pas sous un centième de seconde (prise_cuite.c).
static inline uint32_t coup_min(void) { return prise_freq() / 100; }

// Les coups du son en cours, à sa dernière cuisson.
static struct
{
    int n, premiere;
    uint32_t bords[TRANCHES_MAX + 1];
    uint32_t serie;
} K;

static bool est_un_kit(void) { return prise_de(son()) && son_valeur(R_TYPE) == TYPE_KIT; }

int kit_nb(void) { return est_un_kit() ? K.n : 0; }
const uint32_t *kit_bords(void) { return K.bords; }
int kit_note(int k) { return borner(K.premiere + k, 0, 127); }
int kit_choisi(void) { return borner(son_valeur(R_KIT_HIT), 0, K.n > 0 ? K.n - 1 : 0); }
uint32_t kit_serie(void) { return K.serie; }

bool kit_bord_libre(int k)
{
    return k == 0 || k == K.n || son_valeur(R_KIT_CUTS) != KIT_EQUAL;
}

static int centiemes_de(uint32_t trame)
{
    return (int)(((uint64_t)trame * 100u + prise_freq() / 2) / prise_freq());
}

static uint32_t trame_de(int centiemes)
{
    return (uint32_t)((uint64_t)(uint32_t)centiemes * prise_freq() / 100u);
}

void kit_centiemes(int k, int *debut, int *fin)
{
    k = borner(k, 0, K.n > 0 ? K.n - 1 : 0);
    const int max = reglage_max(R_KIT_END);
    *debut = borner(centiemes_de(K.bords[k]), 0, max - 1);
    *fin = borner(centiemes_de(K.bords[k + 1]), *debut + 1, max);
}

// ---------------------------------------------------------------------------
// Les réglages de chaque coup. Ceux du coup choisi sont les cases ; un son qui n'est
// pas le son en cours (le départ sous X, un rendu) n'a que les siennes de sûres.

typedef struct
{
    int accord, niveau, groupe;
} coup_t;

static coup_t coup_de(const son_t *s, int k)
{
    if (k == son_lire(s, R_KIT_HIT))
        return (coup_t){ son_lire(s, R_KIT_TUNE), son_lire(s, R_KIT_LEVEL), son_lire(s, R_KIT_CHOKE) };
    const detail_types_t *d = type_detail();
    return (coup_t){ d->coups[k].accord, d->coups[k].niveau, d->coups[k].groupe };
}

int kit_groupe(const son_t *s, int k)
{
    return k >= 0 && k < DETAIL_COUPS ? coup_de(s, k).groupe : 0;
}

static void souffler(void)
{
    if (synthe_attente)
        synthe_attente();
}

// Des cases au détail, et du détail aux cases.
static void noter(void)
{
    const coup_t c = coup_de(son(), son_valeur(R_KIT_HIT));
    detail_types_t *d = type_detail_ecrire();
    const int k = borner(son_valeur(R_KIT_HIT), 0, DETAIL_COUPS - 1);
    d->coups[k].accord = (int8_t)c.accord;
    d->coups[k].niveau = (int8_t)c.niveau;
    d->coups[k].groupe = (uint8_t)c.groupe;
}

static void montrer(void)
{
    const int k = borner(son_valeur(R_KIT_HIT), 0, DETAIL_COUPS - 1);
    const detail_types_t *d = type_detail();
    son_regler(R_KIT_TUNE, d->coups[k].accord);
    son_regler(R_KIT_LEVEL, d->coups[k].niveau);
    son_regler(R_KIT_CHOKE, d->coups[k].groupe);
}

// ---------------------------------------------------------------------------
// Les coupes

// SLICES du sampler ne coupe pas : c'est CUTS seul qui décide.
static bool a_lui(const son_t *s) { return son_lire(s, R_SLICE_MODE) == SLICE_OFF; }

// Le début ou la fin du coup choisi vient d'être réglé : sa coupe y va. (Une valeur
// qui est déjà la sienne ne la déplace pas : elle est à la trame, la case au centième.)
static void deplacer(int id)
{
    const int k = kit_choisi() + (id == R_KIT_END), v = son_valeur(id);
    int debut, fin;
    if (!K.n || !kit_bord_libre(k))
        return;
    kit_centiemes(kit_choisi(), &debut, &fin);
    if (v == (id == R_KIT_END ? fin : debut))
        return;
    if (k == 0 || k == K.n)
    {
        // Le bout de la prise, sans passer la coupe d'à côté.
        const uint64_t f = prise_freq();
        if (k == 0)
        {
            // (Aux attaques, trois centièmes : plus près, prise_cuite.c fond le coup
            // suivant dans celui-ci.)
            const uint32_t ecart = coup_min() * (son_valeur(R_KIT_CUTS) == KIT_HITS ? 3 : 1) + 1;
            const uint32_t loin = K.n > 1 && K.bords[1] > ecart ? K.bords[1] - ecart : K.n > 1 ? 0 : K.bords[1] - 1;
            son_regler(R_REC_START, borner(v, 0, (int)(loin * 100ull / f)));
        }
        else
        {
            const int pres = (int)(((K.bords[k - 1] + coup_min()) * 100ull + f - 1) / f);
            son_regler(R_REC_END, v < pres ? pres : v);
        }
        son_regler(R_REC_LOOP_AT, son_valeur(R_REC_LOOP_AT));      // entre les deux, comme son_borner
        return;
    }
    // Des attaques à la main : on part de ce qu'on voit, pas d'anciennes coupes.
    if (son_valeur(R_KIT_CUTS) == KIT_HITS && a_lui(son()))
        prise_coupes_oublier();
    if (prise_coupe_poser(k, trame_de(v)))
        son_regler(R_KIT_CUTS, KIT_HAND);
}

// Les bords des coups de c->son ; rend leur nombre.
static int couper(const cuisson_t *c, uint32_t bords[TRANCHES_MAX + 1])
{
    const son_t *s = c->son;
    // Le son en cours a pu changer en route (deplacer) : ses tranches se redemandent.
    int n = s == son() ? prise_tranches(bords) : 0;
    if (n < 1)
    {
        n = *c->nb_tranches;
        if (n < 1)
            return 0;
        memcpy(bords, c->bords, (size_t)(n + 1) * sizeof(bords[0]));
    }
    const uint32_t de = bords[0], a = bords[n];
    const int compte = borner(son_lire(s, R_SLICE_COUNT), 1, TRANCHES_MAX);
    if (son_lire(s, R_KIT_CUTS) == KIT_EQUAL)
    {
        n = borner((int)((a - de) / coup_min()), 1, compte);
        for (int k = 1; k < n; k++)
            bords[k] = de + (uint32_t)((uint64_t)(a - de) * (uint32_t)k / (uint32_t)n);
        bords[n] = a;
    }
    else if (son_lire(s, R_KIT_CUTS) == KIT_HITS && a_lui(s))
    {
        // Sans les coupes de la main, qui attendent Hand. (prise_decouper lit START et
        // END du son en cours : le départ sous X peut en avoir d'autres.)
        uint32_t autres[TRANCHES_MAX + 1];
        const int m = prise_decouper(SLICE_HITS, compte, autres);
        if (m > 0 && autres[0] == de && autres[m] == a)
        {
            n = m;
            memcpy(bords, autres, (size_t)(n + 1) * sizeof(bords[0]));
        }
    }
    return n;
}

// ---------------------------------------------------------------------------
// Les niveaux

// 10^(dB / 20) sur 4096, de −12 à +12.
static const uint16_t GAINS[25] =
{
    1029, 1154, 1295, 1453, 1631, 1830, 2053, 2303, 2584, 2900, 3254, 3651, 4096,
    4596, 5157, 5786, 6492, 7284, 8173, 9170, 10289, 11544, 12953, 14533, 16306,
};

// Les coups dont le niveau change, recopiés. Récrits sur place tant qu'ils tiennent :
// tout se passe entre deux blocs. Plus grands : ailleurs, et l'ancienne place, que le
// synthé lit encore, se rend à la cuisson suivante.
static int16_t *cuits, *a_rendre;
static uint32_t cuits_place;

static bool reserver(uint32_t trames)
{
    free(a_rendre);
    a_rendre = NULL;
    if (trames && trames <= cuits_place)
        return true;
    int16_t *p = trames ? malloc(trames * sizeof(int16_t)) : NULL;
    if (trames && !p)
        return false;
    a_rendre = cuits;
    cuits = p;
    cuits_place = trames;
    return true;
}

static int crete(const int16_t *x, uint32_t nb)
{
    int haut = 0, bas = 0;
    for (uint32_t i = 0; i < nb; i++)
    {
        haut = x[i] > haut ? x[i] : haut;
        bas = x[i] < bas ? x[i] : bas;
    }
    return haut > -bas ? haut : -bas;
}

// Un coup monté au-delà de ce que tiennent 16 bits fait baisser tout le kit d'autant :
// l'écart entre les coups reste celui de LEVEL, et rien n'écrête.
static void niveler(const son_t *s, sample_t *smp)
{
    uint32_t gains[TRANCHES_MAX], place = 0;
    uint64_t haut = 0;
    bool plat = true;
    for (int k = 0; k < smp->nb_zones; k++)
    {
        gains[k] = GAINS[borner(coup_de(s, k).niveau, -12, 12) + 12];
        plat &= gains[k] == 4096;
    }
    for (int k = 0; !plat && k < smp->nb_zones; k++)
    {
        const uint64_t h = (uint64_t)crete(smp->zones[k].ech, smp->zones[k].tete) * gains[k];
        haut = h > haut ? h : haut;
    }
    const uint64_t plein = 32767ull * 4096;
    for (int k = 0; k < smp->nb_zones; k++)
    {
        if (haut > plein)
            gains[k] = (uint32_t)(gains[k] * plein / haut);
        place += gains[k] == 4096 ? 0 : smp->zones[k].tete;
    }
    if (!reserver(place))
        return;                     // pas de mémoire : tels quels
    int16_t *o = cuits;
    for (int k = 0; k < smp->nb_zones; k++)
    {
        sample_zone_t *z = &smp->zones[k];
        const int32_t g = (int32_t)gains[k];
        if (g == 4096)
            continue;
        for (uint32_t i = 0; i < z->tete; i++)
            o[i] = (int16_t)((z->ech[i] * g + 2048) >> 12);
        z->ech = o;
        o += z->tete;
    }
}

// ---------------------------------------------------------------------------
// La cuisson

// HIT changé sous X tenu : rien n'a cuit, et ses cases sont encore celles du coup
// d'avant (« tenu »). Au bout de l'historique seulement : en y revenant, des cases
// pareilles à celles d'un autre coup sont bien les siennes.
static bool reste_en_arriere(int tenu)
{
    if (historique_ici() != 0 || son_valeur(R_KIT_HIT) == tenu)
        return false;
    const coup_t c = coup_de(son(), son_valeur(R_KIT_HIT)), avant = coup_de(son(), tenu);
    return c.accord == avant.accord && c.niveau == avant.niveau && c.groupe == avant.groupe;
}

// Ce qui suit le réglage qui vient de changer, dans le même geste.
//
// Un son arrive (R_AUCUN) : chargé, ou rendu par l'historique. L'historique ne garde
// que des réglages : défaire TUNE, c'est remettre l'ancienne valeur dans les cases, et
// d'elles au détail. Un son chargé, lui, apporte son détail : les cases le suivent. On
// les distingue à l'historique, qui n'y est pour rien, à la prise, qui a changé, et à
// « EDITED », éteint.
static void suivre(const cuisson_t *c)
{
    static uint32_t version = ~0u;  // la prise, à la dernière cuisson du son en cours
    static int tenu;                // et HIT
    if (c->son != son())
        return;
    const bool charge = c->id == R_AUCUN && !historique_revient() && prise_version() != version && !son_modifie();
    switch (c->id)
    {
        case R_KIT_HIT:
        case R_TYPE:
            montrer();
            break;
        case R_KIT_TUNE:
        case R_KIT_LEVEL:
        case R_KIT_CHOKE:
            noter();
            break;
        case R_KIT_START:
        case R_KIT_END:
            deplacer(c->id);
            break;
        case R_KIT_CUTS:
            // Un son d'avant, coupé par SLICES : Hits défait les coupes de la main,
            // comme BACK TO AUTO CUTS.
            if (son_valeur(R_KIT_CUTS) == KIT_HITS && !a_lui(son()))
                prise_coupes_oublier();
            break;
        case R_AUCUN:
            if (charge || reste_en_arriere(tenu))
                montrer();
            else
                noter();
            break;
        default:
            break;
    }
    // Ce que l'arrivée d'un son accorde n'est pas une retouche.
    if (charge && son_modifie())
        son_marquer(false);
    version = prise_version();
    tenu = son_valeur(R_KIT_HIT);
}

void cuire_kit(cuisson_t *c)
{
    // (Le son se remplit entre les étapes, tant que rien de ce qu'il lit n'est récrit.)
    suivre(c);
    souffler();
    const son_t *s = c->son;
    uint32_t bords[TRANCHES_MAX + 1];
    const int n = couper(c, bords);
    souffler();
    if (!n)
        return;
    const int premiere = borner(a_lui(s) ? KIT_PREMIERE : c->sample->zones[0].racine, 0, 128 - n);
    if (s == son())
    {
        K.n = n;
        K.premiere = premiere;
        memcpy(K.bords, bords, sizeof(K.bords[0]) * (size_t)(n + 1));
        K.serie++;
    }

    // Une zone par coup, telle quelle : son accord n'est que sa racine, que le lecteur
    // transpose vers sa touche.
    sample_t *smp = c->sample;
    memset(smp->zones, 0, sizeof(smp->zones));
    smp->nb_zones = (uint8_t)n;
    for (int k = 0; k < n; k++)
    {
        sample_zone_t *z = &smp->zones[k];
        z->ech = c->jouee + (c->envers ? c->trames - bords[k + 1] : bords[k]);
        z->tete = bords[k + 1] - bords[k];
        z->racine = (uint8_t)borner(premiere + k - coup_de(s, k).accord, 0, 127);
        z->derniere = (uint8_t)(k == n - 1 ? 127 : premiere + k);
    }
    niveler(s, smp);
    memcpy(c->bords, bords, sizeof(bords[0]) * (size_t)(n + 1));
    *c->nb_tranches = n;

    // Moins de coups qu'avant : HIT redescend au dernier. (Pas quand un son arrive :
    // l'historique est en train de le rendre.)
    if (s == son() && c->id != R_AUCUN && son_valeur(R_KIT_HIT) >= n && son_regler(R_KIT_HIT, n - 1))
        montrer();
}

void nuage_kit(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Le nuage du sampler, tel que ses réglages le disent.
    (void)s;
    (void)bloc;
}
