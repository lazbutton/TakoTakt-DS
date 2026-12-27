// TakoTakt Lab : la prise gardée, et le sample qu'on en cuit (voir
// prise_cuite.h).
//
// Deux tampons. « gardee » est la prise, intacte. « jouee » en est la copie que
// lit le synthé, à l'endroit ou à l'envers. Le découpage n'y déplace rien :
// START, END et LOOP AT ne sont que des places dans cette copie. Seule la
// boucle y écrit : le fondu de sa couture, ou son retour (Ping). Une cuisson
// efface ce que la précédente avait écrit et écrit le sien : quelques
// millisecondes, que la prise dure une seconde ou huit.
//
// Tout se fait dans la boucle principale, comme le calcul du son : entre deux
// blocs. Le synthé ne relit donc jamais un tampon à moitié écrit, sauf quand la
// copie est assez longue pour qu'il faille remplir le son en route (souffler) :
// il joue alors la prise gardée elle-même, le temps de la finir.
//
// Sur une machine forte, les deux tampons changent avec la prise (reserver). Ce
// que le synthé lit ne se rend qu'une fois qu'il lit autre chose : « gardee »
// quand la neuve est posée, « jouee » à la fin de la cuisson.
//
// Un son à plusieurs prises (fiche E23) : tout ce qui précède est à celle qu'on
// règle. Les autres dorment dans « prises », chacune cuite à part (endormir) à la
// longueur qui se joue : la même coupe, le même fondu, les mêmes échantillons, à
// l'octet. Le sample les rassemble (donner). Ce qu'une prise libère attend la
// cuisson suivante pour être rendu (jeter) : d'ici là, le synthé le lit.

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "coeur/fichier_son.h"
#include "coeur/synthe_interne.h"
#include "modele/cuire_kit.h"
#include "modele/historique.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

// En trames : celles de la DS, le double à 32 kHz (fois).
static inline uint32_t fois(void) { return prise_freq() / PRISE_FREQ; }
#ifdef ARM9
#define FOIS_MAX 1
#else
#define FOIS_MAX 2
#endif
#define FONDU_MAX    (8192 * FOIS_MAX)
#define BOUCLE_MIN   (prise_freq() / 100)   // un centième de seconde, comme LOOP AT
#define CALAGE       164                    // LOOP AT se cale à 10 ms près
#define COMPARE_MAX  640                    // sur les 40 dernières ms de la couture
#define COMPARE_MIN  328
#define COPIE_LONGUE 32768                  // au-delà, on remplit le son en route
#define MORCEAU      4096

_Static_assert(500 * PRISE_FREQ / 1000 * FOIS_MAX <= FONDU_MAX, "le plus long XFADE");

// Les tampons de la DS, et ceux dont on se sert. (Sur l'iPhone, les premiers ne
// servent pas : des pages jamais touchées, qui n'y prennent pas de mémoire.)
static int16_t gardee_ds[GARDEE_MAX], jouee_ds[2 * GARDEE_MAX];
static int16_t *gardee = gardee_ds;
static uint32_t gardee_nb;
static int16_t *neuve;                      // réservée (prise_neuve), pas encore posée
static int16_t *lecture;                    // un fichier à l'autre fréquence, le temps de le lire
static int16_t *moitie;                     // prise_a_ecrire : la prise d'un fichier à 16 kHz
static bool de_16k;                         // la prise vient de là : une trame sur deux est la sienne
static fson_tempo_t tempo;
static uint8_t traits[PRISE_TRAITS];

// La copie jouée, et la place du plus long retour.
static int16_t *jouee = jouee_ds;
static uint32_t jouee_place = 2 * GARDEE_MAX;
static bool jouee_prete;                    // la copie est celle de « gardee »
static bool jouee_envers;
static uint32_t sale_de, sale_a;            // ce que la boucle y a écrit, depuis le début de la prise

// Ce qui est cuit : les places dans l'ordre où on les lit.
typedef struct
{
    bool envers;
    uint8_t boucle;                         // REC_LOOP_…
    uint8_t reserve[2];                     // à zéro : deux coupes se comparent d'un bloc
    uint32_t debut, reprise, fin;
    uint32_t fondu;
} coupe_t;
static coupe_t cuite;
static sample_t sample;
static bool sample_la;
static bool lit_gardee;                     // il lit « gardee », pas « jouee »

static uint32_t boucle_cuite;               // de cette prise, retour compris

// Les prises du son. Celle qu'on règle n'a ici que ses coupes et ses traits.
typedef struct
{
    int16_t *pcm;
    uint32_t nb;
    bool de_16k;
    int16_t *moitie;
    fson_tempo_t tempo;
    int16_t rec[NB_REGLAGES_PRISE];
    coupes_t coupes;
    uint8_t petits[PRISE_PETITS];
    int16_t *cuit;                          // ce qu'on en joue ; NULL : la prise même
    sample_zone_t zone;
} dormeuse_t;
static dormeuse_t prises[PRISES_MAX];
static int nb_prises, choisie;
// La prise « faite » (fiche T00) : toujours la dernière, jamais celle qu'on règle ;
// −1 : aucune. Les prises d'un instrument ne la comptent pas (regulieres).
static int faite = -1;
static inline int regulieres(void) { return nb_prises - (faite >= 0); }
// Le réglage qui fait cuire (cuisson) : pour cuire_<type>.
static int id_cuit = R_AUCUN;

// Ce que dit le sample donné : de quelle prise est chaque zone, ou les bords de ses
// tranches (nb_tranches à 0 : aucune).
static uint8_t zone_prise[SAMPLE_ZONES_MAX];
static uint32_t bords_cuits[TRANCHES_MAX + 1];
static int nb_tranches;

// Les attaques de la prise gardée, dans l'ordre, cherchées à la première demande.
#define ATTAQUES_MAX (PRISE_TRAMES_PLACE / (PRISE_FREQ / 1000 * FOIS_MAX * 20) + 1)     // une toutes les 20 ms
static struct
{
    uint32_t ou, force;
} attaques[ATTAQUES_MAX];
static int nb_attaques;
static bool attaques_la;

_Static_assert(PRISES_MAX <= SAMPLE_ZONES_MAX && TRANCHES_MAX <= SAMPLE_ZONES_MAX, "une zone par prise, par tranche");
_Static_assert(PRISES_MAX == FSON_PRISES_MAX, "« PR01 » à « PR16 »");

// La boucle proposée par la prise, en centièmes de seconde (voir proposer).
static struct
{
    bool la;
    int debut, fin, tout;                   // LOOP AT, END avec la boucle, END sans
} proposee;
static int loop_vu;

static inline uint32_t umin(uint32_t a, uint32_t b) { return a < b ? a : b; }
static inline uint32_t umax(uint32_t a, uint32_t b) { return a > b ? a : b; }

// Remplir le son pendant un long travail (ce que le synthé fait pendant le
// calcul d'un fût).
static void souffler(void)
{
    if (synthe_attente)
        synthe_attente();
}

// ---------------------------------------------------------------------------
// La mémoire

// De la place pour nb trames : le tampon de la DS s'il suffit et si c'en est une.
static int16_t *reserver(uint32_t nb, int16_t *ds, uint32_t place_ds)
{
    if (!labo_est_forte() && nb <= place_ds)
        return ds;
    return malloc((nb ? nb : 1) * sizeof(int16_t));
}

static void rendre(int16_t *p)
{
    if (p != gardee_ds && p != jouee_ds)
        free(p);
}

static void sans_sample(void)
{
    sample_la = false;
    labo_sample(NULL);
}

// Ce que le synthé lit peut-être encore : rendu une fois qu'il lit autre chose.
static int16_t *jetes[4 * PRISES_MAX];
static int nb_jetes;

static void vider_jetes(void)
{
    while (nb_jetes)
        rendre(jetes[--nb_jetes]);
}

static void jeter(int16_t *p)
{
    if (!p)
        return;
    if (nb_jetes == (int)(sizeof(jetes) / sizeof(jetes[0])))
    {
        sans_sample();                      // personne n'a recuit depuis longtemps
        vider_jetes();
    }
    jetes[nb_jetes++] = p;
}

// ---------------------------------------------------------------------------
// La prise gardée

uint32_t prise_gardee_max(void) { return prise_secondes_max() * prise_freq(); }
uint32_t prise_gardee_min(void) { return 2 * prise_freq() / 100; }

static uint32_t trame_de(int centiemes)
{
    return (uint32_t)centiemes * prise_freq() / 100;
}

static int centiemes_de(uint32_t trame)
{
    return (int)((trame * 100 + prise_freq() / 2) / prise_freq());
}

static void dessiner_traits(void)
{
    memset(traits, 0, sizeof(traits));
    memset(prises[choisie].petits, 0, PRISE_PETITS);
    if (!gardee_nb)
        return;
    for (uint32_t i = 0; i < PRISE_TRAITS; i++)
    {
        uint32_t de = i * gardee_nb / PRISE_TRAITS, a = (i + 1) * gardee_nb / PRISE_TRAITS;
        if (a > de)
            prise_barres(gardee + de, a - de, &traits[i], 1);
        uint8_t *petit = &prises[choisie].petits[i * PRISE_PETITS / PRISE_TRAITS];
        if (traits[i] > *petit)
            *petit = traits[i];
        if (i % 8 == 7)
            souffler();
    }
}

// La place d'une prise qui remplace la gardée. (Sur la DS, son tampon fixe est
// parfois à une prise qui dort.)
static bool ds_dort(void)
{
    for (int i = 0; i < nb_prises; i++)
        if (i != choisie && prises[i].pcm == gardee_ds)
            return true;
    return false;
}

static int16_t *place_neuve(uint32_t nb)
{
    if (nb > prise_gardee_max())
        return NULL;
    if (neuve != gardee)
        rendre(neuve);
    neuve = ds_dort() ? malloc((nb ? nb : 1) * sizeof(int16_t)) : reserver(nb, gardee_ds, GARDEE_MAX);
    if (neuve == gardee)
        jouee_prete = false;                // la DS : elle s'écrit par-dessus celle d'avant
    return neuve;
}

static void vider_dormeuse(dormeuse_t *d)
{
    jeter(d->pcm);
    jeter(d->cuit);
    free(d->moitie);
    memset(d, 0, sizeof(*d));
}

// Il ne reste que la prise qu'on règle, au premier rang.
static void vider_autres(void)
{
    const dormeuse_t celle = prises[choisie];
    for (int i = 0; i < nb_prises; i++)
        if (i != choisie)
            vider_dormeuse(&prises[i]);
    memset(prises, 0, sizeof(prises));
    prises[0] = celle;
    choisie = 0;
    nb_prises = nb_prises ? 1 : 0;
    faite = -1;
}

void (*prise_changee)(void);
static uint32_t version;

uint32_t prise_version(void)
{
    return version;
}

int16_t *prise_place(void)
{
    jouee_prete = false;
    return gardee;
}

int16_t *prise_neuve(uint32_t nb)
{
    if (nb <= prise_gardee_max() && !labo_est_forte() && ds_dort())
    {
        // La DS : son tampon fixe va s'écrire, la prise qui y dort s'en va, et les
        // autres avec elle.
        sans_sample();
        vider_autres();
    }
    return place_neuve(nb);
}

static void donner(const coupe_t *c, const int16_t *prise, uint32_t boucle, const son_t *s, bool change);

// La prise neuve devient la gardée, au rang de celle qu'on règle.
static void poser_neuve(uint32_t nb)
{
    jouee_prete = false;
    attaques_la = false;
    if (neuve && neuve != gardee)
    {
        if (lit_gardee && sample_la)
            sans_sample();                  // rien ne lit plus ce qu'on rend
        rendre(gardee);
        gardee = neuve;
    }
    neuve = NULL;
    free(moitie);
    moitie = NULL;
    de_16k = false;
    memset(&tempo, 0, sizeof(tempo));
    gardee_nb = nb < prise_gardee_min() || nb > prise_gardee_max() ? 0 : nb;
    proposee.la = false;
    dessiner_traits();
    version++;
    if (prise_changee)
        prise_changee();
}

void prise_posee(uint32_t nb)
{
    vider_autres();
    memset(&prises[0], 0, sizeof(prises[0]));
    type_detail_poser(NULL);                // un son neuf : rien de ce que les types gardaient
    poser_neuve(nb);
    nb_prises = gardee_nb ? 1 : 0;
}

void prises_rendre(void)
{
    vider_autres();
    if (neuve != gardee)
        rendre(neuve);
    neuve = gardee_ds;                      // la prise gardée revient dans le tampon fixe, vide
    poser_neuve(0);
    nb_prises = 0;
    sans_sample();
    rendre(jouee);
    jouee = jouee_ds;
    jouee_place = 2 * GARDEE_MAX;
    vider_jetes();
}

uint32_t prise_trames_ici(uint32_t trames, uint32_t frequence)
{
    if (frequence == prise_freq())
        return trames;
    return frequence < prise_freq() ? trames * 2 : trames / 2 + (trames & 1);
}

int16_t *prise_a_lire(uint32_t trames, uint32_t frequence)
{
    // (Au double de la plus longue, trop longue à toute fréquence : rien ne déborde.)
    if (trames > 2 * prise_gardee_max() || prise_trames_ici(trames, frequence) > prise_gardee_max())
        return NULL;
    if (frequence == prise_freq())
        return prise_neuve(trames);
    if (lecture != jouee_ds)
        free(lecture);
    lecture = NULL;
    if (!prise_neuve(prise_trames_ici(trames, frequence)))
        return NULL;
    // Sur la DS, elle se lit dans la copie jouée, qui a tout juste la place du
    // double ; le temps de la lire, le synthé joue la prise elle-même.
    lecture = reserver(trames, jouee_ds, 2 * GARDEE_MAX);
    if (!lecture)
    {
        if (neuve != gardee)
            rendre(neuve);
        neuve = NULL;
        return NULL;
    }
    if (lecture == jouee && sample_la)
    {
        jouee_prete = false;
        if (cuite.envers)
        {
            sample_la = false;
            labo_sample(NULL);
        }
        else
        {
            donner(&cuite, gardee, cuite.boucle == REC_LOOP_OFF ? 0 : cuite.fin - cuite.reprise, son(), true);
        }
    }
    return lecture;
}

void prise_lue(uint32_t trames, uint32_t frequence)
{
    const uint32_t nb = prise_trames_ici(trames, frequence);
    const bool monte = frequence < prise_freq();
    if (trames && lecture && neuve && frequence != prise_freq())
        for (uint32_t i = 0; i < nb; i += MORCEAU)
        {
            (monte ? prise_doubler : prise_reduire)(lecture, trames, i, umin(i + MORCEAU, nb), neuve + i);
            souffler();
        }
    if (lecture != jouee_ds)
        free(lecture);
    lecture = NULL;
    prise_posee(trames ? nb : 0);
    de_16k = trames && monte;
}

const int16_t *prise_a_ecrire(uint32_t *trames, uint32_t *frequence)
{
    *trames = gardee_nb;
    *frequence = prise_freq();
    if (!gardee_nb || !de_16k)
        return gardee_nb ? gardee : NULL;
    if (!moitie)
    {
        moitie = malloc(gardee_nb / 2 * sizeof(int16_t));
        for (uint32_t i = 0; moitie && i < gardee_nb / 2; i++)
            moitie[i] = gardee[2 * i];
    }
    if (!moitie)
        return gardee;                      // sans mémoire : à la fréquence de la machine
    *trames = gardee_nb / 2;
    *frequence = PRISE_FREQ;
    return moitie;
}

bool prise_remplacer(const int16_t *pcm, uint32_t nb)
{
    if (!prise_de(son()) || nb < prise_gardee_min())
        return false;
    int16_t *place = place_neuve(nb);
    if (!place)
        return false;
    for (uint32_t i = 0; i < nb; i += MORCEAU)
    {
        memmove(place + i, pcm + i, umin(MORCEAU, nb - i) * sizeof(int16_t));
        souffler();
    }
    const fson_tempo_t t = tempo;
    // Les coupes posées à la main suivent : étirée, la prise garde ses coups dessous.
    const uint32_t avant = gardee_nb;
    coupes_t *c = &prises[choisie].coupes;
    for (int i = 0; i < c->nb; i++)
        c->ou[i] = (uint32_t)(((uint64_t)c->ou[i] * nb + avant / 2) / avant);
    poser_neuve(nb);
    tempo = t;
    son_t s = *son();
    // START d'abord : une fin plus courte que lui le tiendrait au-delà de la prise.
    const int bout = (int)((uint64_t)nb * 100u / prise_freq());
    if (son_lire(&s, R_REC_START) >= bout)
        son_ecrire(&s, R_REC_START, bout - 1);
    s.prise_trames = nb;
    son_borner(&s);
    son_remettre(&s);                       // labo_son : tout se recuit
    son_marquer(true);
    return true;
}

void prise_tempo_poser(uint32_t milli_bpm, uint16_t temps)
{
    memset(&tempo, 0, sizeof(tempo));
    if (milli_bpm < FSON_TEMPO_MIN || milli_bpm > FSON_TEMPO_MAX || temps < 1 || temps > FSON_TEMPS_MAX)
        return;
    tempo.milli_bpm = milli_bpm;
    tempo.temps = temps;
}

bool prise_tempo(uint32_t *milli_bpm, uint16_t *temps)
{
    if (milli_bpm)
        *milli_bpm = tempo.milli_bpm;
    if (temps)
        *temps = tempo.temps;
    return tempo.milli_bpm != 0;
}

const int16_t *prise_gardee(uint32_t *nb)
{
    if (nb)
        *nb = gardee_nb;
    return gardee_nb ? gardee : NULL;
}

bool prise_de(const son_t *s)
{
    return s->source == SOURCE_PRISE && gardee_nb && s->prise_trames == gardee_nb;
}

const uint8_t *prise_traits(void)
{
    return traits;
}

// Ce qu'on garde d'une prise du micro : nb trames depuis « de ». Trop longue, c'est
// son début qui part, tant qu'il est coupé. Faux : trop courte.
static bool a_garder(const prise_t *p, uint32_t *de, uint32_t *nb)
{
    const uint32_t max = prise_gardee_max();
    if (p->nb < prise_gardee_min() || p->fin <= p->debut)
        return false;
    *de = p->nb > max ? umin(p->debut, p->nb - max) : 0;
    *nb = umin(p->nb - *de, max);
    return true;
}

static void copier(int16_t *place, const int16_t *pcm, uint32_t nb)
{
    for (uint32_t i = 0; i < nb; i += MORCEAU)
    {
        memcpy(place + i, pcm + i, umin(MORCEAU, nb - i) * sizeof(int16_t));
        souffler();
    }
}

// Les réglages de REC que propose la prise posée.
static void proposer(const prise_t *p, son_t *s, uint32_t de, uint32_t nb)
{
    s->source = SOURCE_PRISE;
    s->prise_trames = nb;
    // Tout le découpage repart : une borne d'avant ne doit pas retenir la nouvelle.
    for (int id = R_REC_START; id <= R_REC_XFADE; id++)
        s->lab[id - NB_PARAMS] = REGLAGES[id].depart;
    // START ne mord pas sur l'attaque : le centième d'avant. END : celui d'après.
    int tout = (int)(((umin(p->fin - de, nb)) * 100 + prise_freq() - 1) / prise_freq());
    son_ecrire(s, R_REC_END, tout);
    son_ecrire(s, R_REC_START, (int)((p->debut - de) * 100 / prise_freq()));
    tout = son_lire(s, R_REC_END);
    bool note = p->note != PRISE_SANS_NOTE;
    if (note)
    {
        son_ecrire(s, R_REC_ROOT, p->note);
        son_ecrire(s, R_REC_FINE, p->centiemes);
    }
    // La boucle finit souvent avant la prise, là où la voix tient encore : END
    // la suit. Un son sans note (une frappe, un bruit) part sans boucle, mais la
    // sienne attend : allumer LOOP la prendra (proposer).
    bool boucle = p->bouclable && !p->vide && p->boucle.debut >= de && p->boucle.fin - de <= nb;
    if (boucle)
    {
        int fin = centiemes_de(p->boucle.fin - de), debut = centiemes_de(p->boucle.debut - de);
        if (note)
            son_ecrire(s, R_REC_END, fin);
        son_ecrire(s, R_REC_LOOP_AT, debut);
        son_ecrire(s, R_REC_XFADE, (int)((p->boucle.fondu * 1000 + prise_freq() / 2) / prise_freq()));
        proposee.la = true;
        proposee.debut = son_lire(s, R_REC_LOOP_AT);
        proposee.fin = borner(fin, son_min(s, R_REC_END), tout);
        proposee.tout = tout;
    }
    son_ecrire(s, R_REC_LOOP, boucle && note ? REC_LOOP_ON : REC_LOOP_OFF);
    son_borner(s);
}

bool prise_garder(const prise_t *p, son_t *s)
{
    uint32_t de, nb;
    int16_t *place = a_garder(p, &de, &nb) ? prise_neuve(nb) : NULL;
    if (!place)
        return false;
    copier(place, p->pcm + de, nb);
    prise_posee(nb);
    proposer(p, s, de, nb);
    return true;
}

void prise_garder_entiere(son_t *s)
{
    if (!proposee.la || son_lire(s, R_REC_LOOP) == REC_LOOP_OFF)
        return;
    const int debut = son_lire(s, R_REC_START);
    if (2 * (proposee.fin - debut) >= proposee.tout - debut)
        return;
    son_ecrire(s, R_REC_LOOP, REC_LOOP_OFF);
    son_ecrire(s, R_REC_END, proposee.tout);
}

// ---------------------------------------------------------------------------
// La coupe : les places où lire, d'après les réglages

// Un morceau de la prise dans le sens où on la joue, silence avant et après :
// n trames à partir de « de », qui peut être négatif.
typedef struct
{
    const int16_t *pcm;
    uint32_t nb;
} matiere_t;

static matiere_t celle_ci(void)
{
    return (matiere_t){ gardee, gardee_nb };
}

static void prelever(matiere_t m, bool envers, int32_t de, uint32_t n, int16_t *sortie)
{
    const int32_t nb = (int32_t)m.nb;
    for (uint32_t i = 0; i < n; i++)
    {
        int32_t k = de + (int32_t)i;
        if (envers)
            k = nb - 1 - k;
        sortie[i] = k >= 0 && k < nb ? m.pcm[k] : 0;
    }
}

// La reprise calée : la place, à CALAGE près, où ce qui la précède ressemble le
// plus à ce qui précède la fin (même phase, même force). Toutes les quatre
// trames (huit à 32 kHz), puis autour de la meilleure.
static float note_de(const int16_t *fin, const int16_t *ici, uint32_t n, uint32_t saut)
{
    // Ramenés à 11 bits : 1280 produits tiennent en 32.
    int32_t ab = 0, aa = 0, bb = 0;
    for (uint32_t i = 0; i < n; i += saut)
    {
        int32_t x = fin[i] >> 5, y = ici[i] >> 5;
        ab += x * y;
        aa += x * x;
        bb += y * y;
    }
    float fa = (float)aa + 1.0f, fb = (float)bb + 1.0f;
    return (float)ab / sqrtf(fa * fb) - 0.3f * (1.0f - (fa < fb ? fa / fb : fb / fa));
}

static uint32_t caler(matiere_t m, const coupe_t *c, uint32_t bas, uint32_t haut)
{
    static int16_t fin[COMPARE_MAX * FOIS_MAX], autour[(COMPARE_MAX + 2 * CALAGE) * FOIS_MAX + 1];
    const uint32_t k = fois(), pas = 4 * k;
    uint32_t n = umin(umax(c->fondu, COMPARE_MIN * k), COMPARE_MAX * k);
    prelever(m, c->envers, (int32_t)c->fin - (int32_t)n, n, fin);
    prelever(m, c->envers, (int32_t)bas - (int32_t)n, n + (haut - bas), autour);
    uint32_t choix = c->reprise - bas;
    float mieux = -10.0f;
    for (uint32_t d = 0; d <= haut - bas; d += pas)
    {
        // À ressemblance égale, la place demandée.
        float loin = fabsf((float)(int32_t)(bas + d - c->reprise)) / (float)(CALAGE * k);
        float v = note_de(fin, autour + d, n, pas) - 0.02f * loin;
        if (v > mieux)
        {
            mieux = v;
            choix = d;
        }
    }
    uint32_t de = choix >= pas ? choix - (pas - 1) : 0, a = umin(choix + pas - 1, haut - bas);
    mieux = -10.0f;
    for (uint32_t d = de; d <= a; d++)
    {
        float v = note_de(fin, autour + d, n, 1);
        if (v > mieux)
        {
            mieux = v;
            choix = d;
        }
    }
    return bas + choix;
}

// « tranches » : la coupe entière, sans boucle ; ce sont ses tranches qui se jouent.
static void couper(matiere_t m, const son_t *s, bool tranches, coupe_t *c)
{
    memset(c, 0, sizeof(*c));
    // LOOP AT entre START et END, comme son_borner le remettrait.
    int at = borner(son_lire(s, R_REC_LOOP_AT), son_min(s, R_REC_LOOP_AT), son_max(s, R_REC_LOOP_AT));
    uint32_t fin = umin(umax(trame_de(son_lire(s, R_REC_END)), 1), m.nb);
    uint32_t debut = umin(trame_de(son_lire(s, R_REC_START)), fin - 1);
    uint32_t reprise = borner((int)trame_de(at), (int)debut, (int)fin);
    c->envers = son_lire(s, R_REC_REVERSE) != 0;
    c->boucle = tranches ? REC_LOOP_OFF : (uint8_t)son_lire(s, R_REC_LOOP);
    c->debut = c->envers ? m.nb - fin : debut;
    c->fin = c->envers ? m.nb - debut : fin;
    c->reprise = c->envers ? m.nb - reprise : reprise;
    // Trop court pour boucler sans bourdonner : une boucle d'un centième au moins.
    uint32_t mini = umin(BOUCLE_MIN, c->fin - c->debut);
    if (c->boucle == REC_LOOP_PING && mini < 3)
        c->boucle = REC_LOOP_ON;
    if (c->boucle == REC_LOOP_OFF)
    {
        c->reprise = c->fin;
        return;
    }
    c->reprise = umin(c->reprise, c->fin - mini);
    if (c->boucle != REC_LOOP_ON)
        return;
    c->fondu = umin((uint32_t)son_lire(s, R_REC_XFADE) * prise_freq() / 1000, FONDU_MAX);
    const uint32_t calage = CALAGE * fois();
    uint32_t bas = c->reprise > c->debut + calage ? c->reprise - calage : c->debut;
    uint32_t haut = umin(c->reprise + calage, c->fin - mini);
    // (Des millisecondes sur la DS : refait seulement si quelque chose en a changé.)
    static struct
    {
        const int16_t *pcm;
        uint32_t nb, version, haut;
        coupe_t c;
        uint32_t trouvee;
    } K;
    coupe_t cle = *c;
    cle.debut = bas;                // la coupe n'y entre que par là
    if (K.pcm != m.pcm || K.nb != m.nb || K.version != version || K.haut != haut || memcmp(&K.c, &cle, sizeof(cle)))
    {
        K.trouvee = caler(m, c, bas, haut);
        K.pcm = m.pcm;
        K.nb = m.nb;
        K.version = version;
        K.haut = haut;
        K.c = cle;
    }
    c->reprise = K.trouvee;
    c->fondu = umin(c->fondu, c->fin - c->reprise);
}

// ---------------------------------------------------------------------------
// Les tranches

// Une tranche plus courte qu'un centième de seconde ne serait qu'un clic.
static inline uint32_t tranche_min(void) { return prise_freq() / 100; }

// (Le type compris : un KIT se coupe à ses attaques, une LOOP en parts égales.)
static bool en_tranches(const son_t *s) { return type_tranches(s) != SLICE_OFF; }

// Les attaques : le niveau des 12 ms qui viennent, contre celui des 24 qui
// précèdent, à chaque milliseconde ; là où il monte le plus, et d'au moins la
// moitié, un coup commence. Le niveau compte aussi, et plus fort, les différences
// entre trames voisines : une charley sur la queue d'une caisse s'y voit. La place
// se cherche ensuite à la trame, puis recule là où l'onde est au plus près de zéro.
#define APRES 12
#define AVANT 24
#define ECART 20

static inline uint32_t force_de(const int16_t *x, uint32_t i, uint32_t saut)
{
    int32_t d = i >= saut ? x[i] - x[i - saut] : x[i];
    return (uint32_t)(abs(x[i]) + 4 * abs(d));
}

// Où commence le coup annoncé à la trame « vers ».
static uint32_t debut_du_coup(uint32_t vers)
{
    const uint32_t ms = prise_freq() / 1000, saut = fois();
    uint32_t de = vers > 6 * ms ? vers - 6 * ms : 0, a = umin(vers + 14 * ms, gardee_nb);
    uint32_t avant = 0, haut = 0, i;
    for (i = de > 10 * ms ? de - 10 * ms : 0; i < de; i++)
        avant = umax(avant, force_de(gardee, i, saut));
    for (i = vers > 3 * ms ? vers - 3 * ms : 0; i < a; i++)
        haut = umax(haut, force_de(gardee, i, saut));
    if (haut <= avant)
        return vers;
    const uint32_t seuil = avant + (haut - avant) / 8;
    for (i = de; i < a && force_de(gardee, i, saut) < seuil; i++)
        ;
    uint32_t mieux = i;
    for (uint32_t k = i > ms ? i - ms : 0; k <= i && k < gardee_nb; k++)
        if (abs(gardee[k]) < abs(gardee[mieux]))
            mieux = k;
    return mieux;
}

static void chercher_attaques(void)
{
    attaques_la = true;
    nb_attaques = 0;
    const uint32_t ms = prise_freq() / 1000, saut = fois();
    const int32_t n = (int32_t)(gardee_nb / ms);
    if (n < 2 * AVANT)
        return;
    // Le niveau de chaque milliseconde, puis sa montée. Sans mémoire : pas d'attaques.
    uint32_t *niveau = malloc(2 * (size_t)n * sizeof(uint32_t));
    if (!niveau)
        return;
    int32_t *montee = (int32_t *)(niveau + n);
    for (int32_t k = 0; k < n; k++)
    {
        uint32_t somme = 0;
        for (uint32_t i = 0; i < ms; i++)
            somme += force_de(gardee, (uint32_t)k * ms + i, saut);
        niveau[k] = somme / ms;
        if (k % 256 == 255)
            souffler();
    }
    uint32_t plus_haut = 0, avant = 0, apres = 0;
    for (int32_t k = 0; k < APRES; k++)
        apres += niveau[k];
    for (int32_t k = 0; k < n; k++)
    {
        plus_haut = umax(plus_haut, apres / APRES);
        montee[k] = (int32_t)(apres / APRES) - (int32_t)(avant / AVANT);
        if (5 * (apres / APRES) < 8 * (avant / AVANT))
            montee[k] = 0;                  // moins de la moitié en plus
        avant += niveau[k] - (k >= AVANT ? niveau[k - AVANT] : 0);
        apres -= niveau[k];
        apres += k + APRES < n ? niveau[k + APRES] : 0;
    }
    souffler();
    const int32_t seuil = (int32_t)(plus_haut / 40) + 1;
    for (int32_t k = 0; k < n && nb_attaques < ATTAQUES_MAX; k++)
    {
        if (montee[k] < seuil)
            continue;
        bool sommet = true;
        for (int32_t j = k > ECART ? k - ECART : 0; sommet && j <= k + ECART && j < n; j++)
            sommet = j < k ? montee[j] < montee[k] : montee[j] <= montee[k];
        if (!sommet)
            continue;
        attaques[nb_attaques].ou = debut_du_coup((uint32_t)k * ms);
        attaques[nb_attaques++].force = (uint32_t)montee[k];
        k += ECART;
        souffler();
    }
    free(niveau);
}

// Les coupes de la main tiennent-elles ici : dans l'ordre, chacune à sa distance.
static bool retouches_valides(const son_t *s, uint32_t de, uint32_t a)
{
    const coupes_t *c = &prises[choisie].coupes;
    if (c->mode == SLICE_OFF || !c->nb || c->mode != type_tranches(s) || c->compte != son_lire(s, R_SLICE_COUNT))
        return false;
    uint32_t avant = de;
    for (int i = 0; i < c->nb; i++)
    {
        if (c->ou[i] < avant + tranche_min())
            return false;
        avant = c->ou[i];
    }
    return avant + tranche_min() <= a;
}

// Les bords des tranches de la prise gardée entre deux trames, coupée de cette façon
// (SLICE_…) en « voulues » tranches au plus ; rend leur nombre. « retouches » : les
// coupes posées à la main l'emportent, si elles tiennent ici.
static int trancher_en(const son_t *s, int mode, int voulues, bool retouches, uint32_t de, uint32_t a,
                       uint32_t bords[TRANCHES_MAX + 1])
{
    int n = 1;
    bords[0] = de;
    voulues = borner(voulues, 1, TRANCHES_MAX);
    if (retouches && retouches_valides(s, de, a))
    {
        const coupes_t *c = &prises[choisie].coupes;
        for (int i = 0; i < c->nb; i++)
            bords[n++] = c->ou[i];
    }
    else if (mode == SLICE_EQUAL)
    {
        int parts = borner((int)((a - de) / tranche_min()), 1, voulues);
        for (; n < parts; n++)
            bords[n] = de + (uint32_t)((uint64_t)(a - de) * (uint32_t)n / (uint32_t)parts);
    }
    else if (mode == SLICE_HITS)
    {
        if (!attaques_la)
            chercher_attaques();
        // Les plus fortes d'abord, chacune à sa place. (Un coup au ras de START est
        // celui de la première tranche.)
        while (n < voulues)
        {
            int mieux = -1;
            for (int i = 0; i < nb_attaques; i++)
            {
                const uint32_t ou = attaques[i].ou;
                if (ou < de + 3 * tranche_min() || ou + tranche_min() > a
                    || (mieux >= 0 && attaques[i].force <= attaques[mieux].force))
                    continue;
                bool prise = false;
                for (int k = 1; k < n && !prise; k++)
                    prise = ou < bords[k] + tranche_min() && bords[k] < ou + tranche_min();
                if (!prise)
                    mieux = i;
            }
            if (mieux < 0)
                break;
            int k = n++;
            for (; k > 1 && bords[k - 1] > attaques[mieux].ou; k--)
                bords[k] = bords[k - 1];
            bords[k] = attaques[mieux].ou;
        }
    }
    bords[n] = a;
    return n;
}

// Celles du son, telles que ses réglages (et son type) les veulent.
static int trancher(const son_t *s, uint32_t de, uint32_t a, uint32_t bords[TRANCHES_MAX + 1])
{
    return trancher_en(s, type_tranches(s), son_lire(s, R_SLICE_COUNT), true, de, a, bords);
}

// La touche de la première : ROOT ; C1 pour un KIT que CUTS coupe (cuire_kit.h).
static int premiere_note(const son_t *s, int n)
{
    const bool kit = type_de(s) == TYPE_KIT && son_lire(s, R_SLICE_MODE) == SLICE_OFF;
    return borner(kit ? KIT_PREMIERE : son_lire(s, R_REC_ROOT), 0, 128 - n);
}

// ---------------------------------------------------------------------------
// La cuisson

// Où finit chaque zone, de la plus grave à la plus aiguë : à mi-chemin de la suivante.
// Plusieurs prises d'une même hauteur, ou presque, n'y auraient pas toutes une touche, et
// le fichier refuse une zone sans touche : leurs limites s'écartent alors d'une touche
// l'une de l'autre, autant en bas qu'en haut (« monte » les pousse vers l'aigu, « descend »
// vers le grave). Des limites déjà sur des touches différentes n'en bougent pas. (ROOT va
// de 24 à 96 : seize prises tiennent toujours dans le clavier.)
static void partager_clavier(sample_t *s)
{
    const int limites = s->nb_zones - 1;
    int32_t milieu[SAMPLE_ZONES_MAX], monte[SAMPLE_ZONES_MAX], descend = 0;     // en centièmes de demi-ton
    for (int k = 0; k < limites; k++)
    {
        const sample_zone_t *a = &s->zones[k], *b = a + 1;
        milieu[k] = (100 * (a->racine + b->racine) + a->centiemes + b->centiemes) / 2;
        monte[k] = k && monte[k - 1] + 100 > milieu[k] ? monte[k - 1] + 100 : milieu[k];
    }
    for (int k = limites - 1; k >= 0; k--)
    {
        descend = k < limites - 1 && descend - 100 < milieu[k] ? descend - 100 : milieu[k];
        s->zones[k].derniere = (uint8_t)borner((monte[k] + descend) / 200, 0, 127);
    }
    s->zones[limites].derniere = 127;
}

// La prise choisie au milieu des autres : par hauteur, chacune autour de sa note ; en
// kit, chacune sur sa touche.
static void rassembler(sample_t *s, const sample_zone_t *celle, bool kit)
{
    s->nb_zones = 0;
    for (int i = 0; i < regulieres(); i++)
    {
        sample_zone_t z = i == choisie ? *celle : prises[i].zone;
        int k = s->nb_zones++;
        if (kit)
        {
            z.racine = z.derniere = (uint8_t)(KIT_NOTE + i);
            z.centiemes = 0;
        }
        else
        {
            for (; k > 0 && 100 * s->zones[k - 1].racine + s->zones[k - 1].centiemes > 100 * z.racine + z.centiemes; k--)
            {
                s->zones[k] = s->zones[k - 1];
                zone_prise[k] = zone_prise[k - 1];
            }
        }
        s->zones[k] = z;
        zone_prise[k] = (uint8_t)i;
    }
    if (kit)
        s->zones[s->nb_zones - 1].derniere = 127;
    else
        partager_clavier(s);
}

// « change » : le synthé a peut-être lu autre chose, ou ces échantillons ont
// changé. Sinon, le même sample ne se redonne pas : ses notes y feraient un
// raccord pour rien.
static void donner(const coupe_t *c, const int16_t *prise, uint32_t boucle, const son_t *s, bool change)
{
    sample_t neuf;
    memset(&neuf, 0, sizeof(neuf));
    neuf.frequence = prise_freq() > SAMPLE_FREQ_DEMI ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI;
    neuf.canaux = 1;
    neuf.nb_zones = 1;
    neuf.zones[0].ech = prise + c->debut;
    neuf.zones[0].tete = c->reprise - c->debut;
    neuf.zones[0].boucle = boucle;
    neuf.zones[0].racine = (uint8_t)borner(son_lire(s, R_REC_ROOT), 0, 127);
    neuf.zones[0].centiemes = (int8_t)borner(son_lire(s, R_REC_FINE), -SAMPLE_CENTIEMES_MAX, SAMPLE_CENTIEMES_MAX);
    neuf.zones[0].derniere = 127;
    boucle_cuite = boucle;
    memset(zone_prise, 0, sizeof(zone_prise));
    nb_tranches = 0;
    // START et END, en trames de la prise gardée.
    const uint32_t de = c->envers ? gardee_nb - c->fin : c->debut, a = c->envers ? gardee_nb - c->debut : c->fin;
    bords_cuits[0] = de;
    bords_cuits[1] = a;
    if (en_tranches(s))
    {
        const int n = nb_tranches = trancher(s, de, a, bords_cuits);
        neuf.nb_zones = (uint8_t)n;
        for (int k = 0; k < n; k++)
        {
            neuf.zones[k] = (sample_zone_t){ .ech = prise + (c->envers ? gardee_nb - bords_cuits[k + 1] : bords_cuits[k]),
                                             .tete = bords_cuits[k + 1] - bords_cuits[k],
                                             .racine = (uint8_t)(premiere_note(s, n) + k) };
            neuf.zones[k].derniere = k == n - 1 ? 127 : neuf.zones[k].racine;
        }
    }
    else if (regulieres() > 1)
    {
        const sample_zone_t celle = neuf.zones[0];
        rassembler(&neuf, &celle, son_lire(s, R_TAKES_LAYOUT) == TAKES_KIT);
    }
    // Ce que le type en fait (cuire_<type>, modele/type.h). Un sample que le lecteur
    // refuserait, ou des tranches impossibles : celui du socle joue.
    {
        const sample_t socle = neuf;
        uint32_t bords_socle[TRANCHES_MAX + 1];
        const int nb_socle = nb_tranches;
        memcpy(bords_socle, bords_cuits, sizeof(bords_socle));
        cuisson_t cuisson = { .son = s, .id = id_cuit, .prise = gardee, .trames = gardee_nb, .jouee = prise,
                              .envers = c->envers && prise != gardee, .sample = &neuf, .bords = bords_cuits,
                              .nb_tranches = &nb_tranches };
        type_cuire(&cuisson);
        if (!sample_valide(&neuf) || nb_tranches < 0 || nb_tranches > TRANCHES_MAX)
        {
            neuf = socle;
            nb_tranches = nb_socle;
            memcpy(bords_cuits, bords_socle, sizeof(bords_socle));
        }
    }
    if (!change && sample_la && !memcmp(&neuf, &sample, sizeof(neuf)))
        return;
    sample = neuf;
    // Une zone qui lit la prise gardée elle-même : elle ne se rendra pas sous le synthé.
    lit_gardee = prise == gardee;
    for (int z = 0; z < sample.nb_zones; z++)
        lit_gardee |= sample.zones[z].ech >= gardee && sample.zones[z].ech < gardee + gardee_nb;
    sample_la = labo_sample(&sample);
}

// Copier la prise dans « jouee », de de à a, dans le sens où on la joue.
static void recopier(bool envers, uint32_t de, uint32_t a)
{
    int16_t *sortie = jouee;
    if (!envers)
    {
        memcpy(sortie + de, gardee + de, (a - de) * sizeof(int16_t));
        return;
    }
    const int16_t *e = gardee + gardee_nb - de;
    for (uint32_t i = de; i < a; i++)
        sortie[i] = *--e;
}

// Le long travail d'une cuisson, morceau par morceau.
typedef void (*morceau_t)(bool envers, uint32_t de, uint32_t a);
static void par_morceaux(morceau_t faire, bool envers, uint32_t de, uint32_t a, bool longue)
{
    while (de < a)
    {
        uint32_t n = umin(MORCEAU, a - de);
        faire(envers, de, de + n);
        de += n;
        if (longue)
            souffler();
    }
}

// Le retour de Ping : ce qui suit la fin est ce qui la précède, à rebours. Les
// deux bouts ne se jouent qu'une fois : fin − 2 d'abord, reprise + 1 en dernier.
static uint32_t miroir_fin;
static void retourner(bool envers, uint32_t de, uint32_t a)
{
    (void)envers;
    int16_t *fin = jouee + miroir_fin;
    for (uint32_t i = de; i < a; i++)
        fin[i] = fin[-2 - (int32_t)i];
}

// Les trames du fondu, à part, d'après la prise intacte : celles d'avant la reprise,
// puis celles d'avant la fin, qu'il remplace. À lire à couture + c->fondu.
static int16_t couture[2 * FONDU_MAX];
static void coudre(matiere_t m, const coupe_t *c)
{
    souffler();
    prise_boucle_t b = { .debut = c->fondu, .fin = 2 * c->fondu, .fondu = c->fondu };
    prelever(m, c->envers, (int32_t)c->reprise - (int32_t)c->fondu, c->fondu, couture);
    prelever(m, c->envers, (int32_t)c->fin - (int32_t)c->fondu, c->fondu, couture + c->fondu);
    prise_fondre(couture, &b, couture + c->fondu);
    souffler();
}

static void cuire(const son_t *s, bool arrive)
{
    coupe_t c;
    couper(celle_ci(), s, en_tranches(s), &c);
    if (jouee_prete && !memcmp(&c, &cuite, sizeof(c)))
    {
        // Rien à recuire : la racine, ses centièmes, un autre son sur la même coupe.
        donner(&c, jouee, boucle_cuite, s, arrive);
        return;
    }

    if (c.fondu)
        coudre(celle_ci(), &c);

    bool tout = !jouee_prete || jouee_envers != c.envers;
    uint32_t retour = c.boucle == REC_LOOP_PING ? c.fin - c.reprise - 2 : 0;
    uint32_t a_refaire = tout ? gardee_nb : umin(sale_a, gardee_nb) > sale_de ? umin(sale_a, gardee_nb) - sale_de : 0;
    bool longue = a_refaire + retour > COPIE_LONGUE;
    // La copie à la taille de cette prise. Celle d'avant sonne encore : elle ne se
    // rend qu'une fois la neuve donnée au synthé.
    int16_t *ancienne = NULL;
    const uint32_t place = labo_est_forte() || gardee_nb > GARDEE_MAX ? 2 * gardee_nb : 2 * GARDEE_MAX;
    if (tout && place != jouee_place)
    {
        int16_t *p = reserver(place, jouee_ds, 2 * GARDEE_MAX);
        if (!p)
        {
            // Sans mémoire : la prise elle-même, sans fondu ni retour ; à l'envers, rien.
            jouee_prete = false;
            cuite = c;
            if (c.envers)
                sans_sample();
            else
            {
                donner(&c, gardee, c.boucle == REC_LOOP_OFF ? 0 : c.fin - c.reprise, s, true);
            }
            return;
        }
        ancienne = jouee;
        jouee = p;
        jouee_place = place;
    }
    if (longue && !c.envers)
        // Le temps de la copie, la prise elle-même, à la même place, sans sa
        // couture. À l'envers, il n'y en a pas de copie intacte : ce qui jouait
        // continue de se lire pendant qu'il change (un cinquantième de seconde).
        donner(&c, gardee, c.fin - c.reprise, s, true);

    if (tout)
        par_morceaux(recopier, c.envers, 0, gardee_nb, longue);
    else if (a_refaire)
        par_morceaux(recopier, c.envers, sale_de, sale_de + a_refaire, longue);
    jouee_prete = true;
    jouee_envers = c.envers;
    sale_de = sale_a = 0;
    if (retour)
    {
        miroir_fin = c.fin;
        par_morceaux(retourner, false, 0, retour, longue);
        sale_de = c.fin;
        sale_a = c.fin + retour;
    }
    else if (c.fondu)
    {
        memcpy(jouee + c.fin - c.fondu, couture + c.fondu, c.fondu * sizeof(int16_t));
        sale_de = c.fin - c.fondu;
        sale_a = c.fin;
    }
    cuite = c;
    donner(&c, jouee, c.boucle == REC_LOOP_OFF ? 0 : c.fin - c.reprise + retour, s, true);
    rendre(ancienne);
}

// Ce qui suit un réglage de REC, dans le même geste (une seule ligne dans
// l'historique) :
//  - allumer LOOP quand le découpage est encore celui de la prise : la boucle
//    proposée finit là où le son tient encore, END y va ; l'éteindre le rend au
//    bout de la prise ;
//  - START et END poussent LOOP AT devant eux, et le laissent revenir.
static void suivre(const son_t *s, int id)
{
    int loop = son_lire(s, R_REC_LOOP), avant = loop_vu, at = son_lire(s, R_REC_LOOP_AT);
    loop_vu = loop;
    if (s != son())
        return;
    if (id == R_REC_LOOP && proposee.la && !son_lire(s, R_REC_REVERSE) && at == proposee.debut)
    {
        int fin = son_lire(s, R_REC_END);
        if (avant == REC_LOOP_OFF && loop != REC_LOOP_OFF && fin == proposee.tout)
            son_regler(R_REC_END, proposee.fin);
        else if (avant != REC_LOOP_OFF && loop == REC_LOOP_OFF && fin == proposee.fin)
            son_regler(R_REC_END, proposee.tout);
    }
    else if (id == R_REC_START || id == R_REC_END)
    {
        int voulu = borner(son_avant(R_REC_LOOP_AT), son_min(s, R_REC_LOOP_AT), son_max(s, R_REC_LOOP_AT));
        if (voulu != at)
            son_regler(R_REC_LOOP_AT, voulu);
    }
}

static void cuisson(const son_t *s, int id)
{
    if (!prise_de(s))
    {
        // Pas de prise en mémoire pour ce son : les oscillateurs.
        sans_sample();
        vider_jetes();
        return;
    }
    // Un réglage entraîné par celui-ci repasse par ici et cuit déjà tout.
    // (cuire_<type> aussi peut en entraîner : toute la cuisson est sous la garde.)
    static bool entraine;
    if (!entraine)
    {
        entraine = true;
        suivre(s, id);
        id_cuit = id;
        cuire(s, id == R_AUCUN);
        id_cuit = R_AUCUN;
        entraine = false;
        vider_jetes();
    }
}

void prise_recuire(void)
{
    // Par le chemin d'un réglage (rien pendant un rendu) ; sous X, on entend le
    // départ : ce sera au lâcher.
    version++;
    if (!historique_ecoute_depart())
        labo_regler(son(), R_TYPE);
}

static void __attribute__((constructor)) brancher(void)
{
    labo_cuire = cuisson;
}

const sample_t *prise_cuite(void)
{
    return sample_la && son()->source == SOURCE_PRISE ? &sample : NULL;
}

// La voix de la dernière note qui joue le sample ; NULL : aucune.
static const voix_t *derniere_voix(void)
{
    const voix_t *v = NULL;
    for (int i = 0; i < NB_VOIX_MAX; i++)
    {
        const voix_t *w = &S.voix[i];
        if (w->etat != VOIX_LIBRE && w->zone && w->zone != ZONE_FINIE && (!v || (int32_t)(w->age - v->age) > 0))
            v = w;
    }
    return v && v->zone <= sample.nb_zones ? v : NULL;
}

int prise_zone(uint32_t *de, uint32_t *a)
{
    static int tranche;                     // celle qu'on a entendue la dernière
    *de = *a = 0;
    if (!prise_cuite())
        return -1;
    if (nb_tranches)
    {
        const voix_t *v = derniere_voix();
        tranche = v ? v->zone - 1 : tranche < nb_tranches ? tranche : 0;
        *de = bords_cuits[tranche];
        *a = bords_cuits[tranche + 1];
        return tranche;
    }
    *de = cuite.envers ? gardee_nb - cuite.fin : cuite.debut;
    *a = cuite.envers ? gardee_nb - cuite.debut : cuite.fin;
    for (int z = 0; nb_prises > 1 && z < sample.nb_zones; z++)
        if (zone_prise[z] == choisie)
            return z;
    return 0;
}

int prise_tete(void)
{
    const voix_t *v = prise_cuite() ? derniere_voix() : NULL;
    if (!v)
        return -1;
    const coupe_t *c = &cuite;
    const sample_zone_t *z = &sample.zones[v->zone - 1];
    uint32_t pos = v->pos;
    if (nb_tranches)
    {
        pos = umin(pos, z->tete - 1);
        return (int)(c->envers ? bords_cuits[v->zone] - 1 - pos : bords_cuits[v->zone - 1] + pos);
    }
    if (nb_prises > 1 && zone_prise[v->zone - 1] != choisie)
        return -1;                          // une autre prise que celle qu'on montre
    if (!(z->ech >= jouee && z->ech < jouee + jouee_place) && !(z->ech >= gardee && z->ech < gardee + gardee_nb))
        return -1;                          // ce que le type en a fait (une table, une corde) : pas une place dans la prise
    if (z->boucle && pos >= z->tete + z->boucle)
        pos = z->tete + (pos - z->tete) % z->boucle;
    pos = c->debut + pos;
    if (pos >= c->fin)
        pos = c->boucle == REC_LOOP_PING ? 2 * c->fin - 2 - pos : c->fin - 1;      // sur le chemin du retour
    pos = umin(pos, gardee_nb - 1);
    return (int)(c->envers ? gardee_nb - 1 - pos : pos);
}

// ---------------------------------------------------------------------------
// Les tranches, pour la page SLICE

int prise_tranches(uint32_t bords[TRANCHES_MAX + 1])
{
    if (!prise_de(son()))
        return 0;
    coupe_t c;
    const matiere_t m = celle_ci();
    couper(m, son(), true, &c);
    return trancher(son(), c.envers ? m.nb - c.fin : c.debut, c.envers ? m.nb - c.debut : c.fin, bords);
}

int prise_decouper(int mode, int compte, uint32_t bords[TRANCHES_MAX + 1])
{
    if (!prise_de(son()))
        return 0;
    coupe_t c;
    const matiere_t m = celle_ci();
    couper(m, son(), true, &c);
    return trancher_en(son(), mode, compte, false, c.envers ? m.nb - c.fin : c.debut, c.envers ? m.nb - c.debut : c.fin, bords);
}

int prise_tranche_note(int k)
{
    uint32_t bords[TRANCHES_MAX + 1];
    int n = prise_tranches(bords);
    return n ? premiere_note(son(), n) + borner(k, 0, n - 1) : 60;
}

bool prise_coupes_retouchees(void)
{
    if (!prise_de(son()) || !en_tranches(son()))
        return false;
    uint32_t bords[TRANCHES_MAX + 1];
    int n = prise_tranches(bords);
    return retouches_valides(son(), bords[0], bords[n]);
}

// Les coupes ont changé : recuire, par le chemin d'un réglage (rien pendant un
// rendu), sauf sous X, où l'on entend le départ : il s'entendra au lâcher.
static void coupes_changees(void)
{
    version++;
    if (!historique_ecoute_depart())
        labo_regler(son(), R_SLICE_COUNT);
    son_alterer();
}

bool prise_coupe_poser(int k, uint32_t trame)
{
    uint32_t bords[TRANCHES_MAX + 1];
    int n = prise_tranches(bords);
    if (k < 1 || k >= n || !en_tranches(son()) || historique_prise_ailleurs())
        return false;
    trame = umin(umax(trame, bords[k - 1] + tranche_min()), bords[k + 1] - tranche_min());
    if (trame == bords[k])
        return false;
    coupes_t *c = &prises[choisie].coupes;
    bords[k] = trame;
    c->mode = (uint8_t)type_tranches(son());
    c->compte = (uint8_t)son_valeur(R_SLICE_COUNT);
    c->nb = (uint8_t)(n - 1);
    memcpy(c->ou, bords + 1, (size_t)(n - 1) * sizeof(bords[0]));
    coupes_changees();
    return true;
}

bool prise_coupes_poser(const uint32_t *bords, int n)
{
    if (n < 2 || n > TRANCHES_MAX || !prise_de(son()) || !en_tranches(son()) || historique_prise_ailleurs())
        return false;
    coupes_t *c = &prises[choisie].coupes, avant = *c;
    memset(c, 0, sizeof(*c));
    c->mode = (uint8_t)type_tranches(son());
    c->compte = (uint8_t)son_valeur(R_SLICE_COUNT);
    c->nb = (uint8_t)(n - 1);
    memcpy(c->ou, bords + 1, (size_t)(n - 1) * sizeof(bords[0]));
    if (!prise_coupes_retouchees())
    {
        *c = avant;                         // trop près l'une de l'autre, ou hors de START à END
        return false;
    }
    coupes_changees();
    return true;
}

void prise_coupes_oublier(void)
{
    if (!prise_coupes_retouchees() || historique_prise_ailleurs())
        return;
    memset(&prises[choisie].coupes, 0, sizeof(coupes_t));
    coupes_changees();
}

// ---------------------------------------------------------------------------
// Les prises d'un son

// Un rendu lit les prises ; sous X, la prise gardée peut être celle du départ.
static bool occupees(void) { return rendu()->etat == RENDU_EN_COURS || historique_prise_ailleurs(); }

int prises_nb(const son_t *s) { return prise_de(s) ? regulieres() : 0; }
int prises_choisie(void) { return choisie; }

// Les réglages de REC d'une prise dans un son qui a déjà ses trames, dans leurs
// bornes.
static void poser_rec(son_t *s, const int16_t rec[NB_REGLAGES_PRISE])
{
    memcpy(&s->lab[R_REC_START - NB_PARAMS], rec, NB_REGLAGES_PRISE * sizeof(rec[0]));
    for (int passe = 0; passe < 2; passe++)
        for (int id = R_REC_START; id <= R_REC_XFADE; id++)
            son_ecrire(s, id, son_lire(s, id));
}

// Cuire une prise qui dort, à part : seulement ce qui s'en joue, comme cuire() le
// ferait. Sans mémoire, la prise même, d'un trait.
static void endormir(dormeuse_t *d)
{
    static son_t s;
    const matiere_t m = { d->pcm, d->nb };
    son_init(&s);
    s.source = SOURCE_PRISE;
    s.prise_trames = d->nb;
    poser_rec(&s, d->rec);
    coupe_t c;
    couper(m, &s, false, &c);
    const uint32_t n = c.fin - c.debut, retour = c.boucle == REC_LOOP_PING ? c.fin - c.reprise - 2 : 0;
    d->cuit = c.envers || c.fondu || retour ? malloc((n + retour) * sizeof(int16_t)) : NULL;
    if (d->cuit)
    {
        for (uint32_t i = 0; i < n; i += MORCEAU)
        {
            prelever(m, c.envers, (int32_t)(c.debut + i), umin(MORCEAU, n - i), d->cuit + i);
            souffler();
        }
        for (uint32_t i = 0; i < retour; i++)
            d->cuit[n + i] = d->cuit[n - 2 - i];
        if (c.fondu)
        {
            coudre(m, &c);
            memcpy(d->cuit + n - c.fondu, couture + c.fondu, c.fondu * sizeof(int16_t));
        }
    }
    d->zone = (sample_zone_t){ .ech = d->cuit ? d->cuit : d->pcm + c.debut,
                               .tete = c.reprise - c.debut,
                               .boucle = c.boucle == REC_LOOP_OFF ? 0 : c.fin - c.reprise + (d->cuit ? retour : 0),
                               .racine = (uint8_t)son_lire(&s, R_REC_ROOT),
                               .centiemes = (int8_t)son_lire(&s, R_REC_FINE) };
}

// La prise qu'on règle s'endort à son rang ; une autre s'y met (son pcm, son tempo),
// et le son en cours reçoit ses réglages. Reste à le charger.
static void coucher(void)
{
    dormeuse_t *d = &prises[choisie];
    d->pcm = gardee;
    d->nb = gardee_nb;
    d->de_16k = de_16k;
    d->moitie = moitie;
    d->tempo = tempo;
    memcpy(d->rec, &son()->lab[R_REC_START - NB_PARAMS], sizeof(d->rec));
    endormir(d);
}

static void lever(int i)
{
    dormeuse_t *d = &prises[i];
    choisie = i;
    gardee = d->pcm;
    gardee_nb = d->nb;
    de_16k = d->de_16k;
    moitie = d->moitie;
    tempo = d->tempo;
    jeter(d->cuit);
    d->pcm = d->cuit = d->moitie = NULL;
    jouee_prete = attaques_la = proposee.la = false;
    dessiner_traits();
    version++;
    if (prise_changee)
        prise_changee();
}

static void charger_choisie(const char *quoi, bool altere)
{
    son_t s = *son();
    char ligne[24];
    s.prise_trames = gardee_nb;
    poser_rec(&s, prises[choisie].rec);
    snprintf(ligne, sizeof(ligne), quoi, choisie + 1);
    son_changer_de_prise(&s, ligne, altere);
}

bool prises_choisir(int i)
{
    if (i < 0 || i >= prises_nb(son()) || occupees())
        return false;
    if (i == choisie)
        return true;
    son_geste_fin();
    coucher();
    lever(i);
    charger_choisie("Take %d chosen", false);
    return true;
}

bool prises_oter(void)
{
    if (prises_nb(son()) < 2 || occupees())
        return false;
    son_geste_fin();
    // Ce que le synthé en lit est « jouee », qui reste jusqu'à la cuisson.
    const int ote = choisie;
    free(moitie);
    jeter(gardee);
    memmove(&prises[ote], &prises[ote + 1], (size_t)(nb_prises - 1 - ote) * sizeof(prises[0]));
    memset(&prises[--nb_prises], 0, sizeof(prises[0]));
    if (faite >= 0)
        faite--;                            // la prise faite reste la dernière
    lever(ote < regulieres() ? ote : regulieres() - 1);
    char quoi[32];
    snprintf(quoi, sizeof(quoi), "Take %d removed", ote + 1);
    charger_choisie(quoi, true);
    return true;
}

int prises_ajouter(const prise_t *p)
{
    uint32_t de, nb, tout = gardee_nb;
    if (!prises_nb(son()) || occupees())
        return PRISES_IMPOSSIBLE;
    if (!a_garder(p, &de, &nb))
        return PRISE_COURTE;
    if (nb_prises >= PRISES_MAX)
        return PRISES_PLEINES;
    for (int i = 0; i < nb_prises; i++)
        tout += i == choisie ? 0 : prises[i].nb;
    int16_t *pcm = (uint64_t)(tout + nb) * sizeof(int16_t) > rendu_poids_max() ? NULL : malloc(nb * sizeof(int16_t));
    if (!pcm)
        return PRISES_LOURDES;
    copier(pcm, p->pcm + de, nb);
    son_geste_fin();
    coucher();
    // À la suite des autres, avant la prise faite, qui reste la dernière.
    int ou = nb_prises++;
    if (faite >= 0)
    {
        prises[ou] = prises[faite];
        ou = faite++;
    }
    memset(&prises[ou], 0, sizeof(prises[0]));
    prises[ou].pcm = pcm;
    prises[ou].nb = nb;
    lever(ou);
    son_t s = *son();
    proposer(p, &s, de, nb);
    char quoi[24];
    snprintf(quoi, sizeof(quoi), "Take %d added", ou + 1);
    son_changer_de_prise(&s, quoi, true);
    return PRISE_AJOUTEE;
}

// La touche où s'entend la prise i, rangée par hauteur : sa note, ou la plus proche que
// lui laissent des prises de la même (partager_clavier). (Un type qui refait les zones à
// sa façon, une corde par exemple, n'y a pas la prise : sa note.)
static int touche_de(int i, int racine)
{
    for (int z = 0; nb_prises > 1 && z < sample.nb_zones; z++)
        if (zone_prise[z] == i && sample.zones[z].racine == racine)
            return borner(racine, z ? sample.zones[z - 1].derniere + 1 : 0, sample.zones[z].derniere);
    return racine;
}

bool prises_vue(int i, prise_vue_t *v)
{
    const son_t *s = son();
    if (i < 0 || i >= prises_nb(s))
        return false;
    const int16_t *rec = i == choisie ? &s->lab[R_REC_START - NB_PARAMS] : prises[i].rec;
    v->trames = trame_de(rec[R_REC_END - R_REC_START] - rec[0]);
    v->racine = rec[R_REC_ROOT - R_REC_START];
    v->centiemes = rec[R_REC_FINE - R_REC_START];
    v->note = en_tranches(s) ? prise_tranche_note(0)
              : nb_prises > 1 && son_lire(s, R_TAKES_LAYOUT) == TAKES_KIT ? KIT_NOTE + i : touche_de(i, v->racine);
    v->traits = prises[i].petits;
    return true;
}

uint32_t prises_poids_autres(const son_t *s)
{
    uint32_t trames = 0;
    if (prises_nb(s) < 2 || en_tranches(s))
        return 0;
    for (int i = 0; i < regulieres(); i++)
        if (i != choisie)
            trames += prises[i].zone.tete + prises[i].zone.boucle;
    return trames * sizeof(int16_t);
}

// ---------------------------------------------------------------------------
// La prise « faite »

const int16_t *prise_faite(uint32_t *nb, int *type)
{
    const bool la = faite >= 0 && prise_de(son()) && type_detail()->faite;
    if (nb)
        *nb = la ? prises[faite].nb : 0;
    if (type)
        *type = la ? type_detail()->faite - 1 : -1;
    return la ? prises[faite].pcm : NULL;
}

static void faite_vider(void)
{
    dormeuse_t *d = &prises[faite];
    jeter(d->pcm);                          // le synthé la lit peut-être encore
    jeter(d->cuit);
    free(d->moitie);
    memset(d, 0, sizeof(*d));
}

bool prise_faite_poser(const int16_t *pcm, uint32_t nb, int type)
{
    if (!prises_nb(son()) || occupees() || type < 0 || type >= NB_TYPES || nb < prise_gardee_min() || nb > prise_gardee_max()
        || (faite < 0 && nb_prises >= PRISES_MAX))
        return false;
    uint32_t tout = gardee_nb;
    for (int i = 0; i < regulieres(); i++)
        tout += i == choisie ? 0 : prises[i].nb;
    int16_t *copie = (uint64_t)(tout + nb) * sizeof(int16_t) > rendu_poids_max() ? NULL : malloc(nb * sizeof(int16_t));
    if (!copie)
        return false;
    copier(copie, pcm, nb);
    if (faite < 0)
        faite = nb_prises++;
    else
        faite_vider();
    dormeuse_t *d = &prises[faite];
    memset(d, 0, sizeof(*d));
    d->pcm = copie;
    d->nb = nb;
    // Ses réglages de REC : toute la prise, d'un trait (personne ne la règle).
    for (int k = 0; k < NB_REGLAGES_PRISE; k++)
        d->rec[k] = REGLAGES[R_REC_START + k].depart;
    // (Le bout comme le borne un son rouvert, sans arrondir au-dessus : récrit, le même fichier.)
    d->rec[R_REC_END - R_REC_START] = (int16_t)(nb * 100 / prise_freq());
    d->rec[R_REC_LOOP - R_REC_START] = REC_LOOP_OFF;
    prise_barres(copie, nb, d->petits, PRISE_PETITS);
    type_detail_ecrire()->faite = (uint8_t)(type + 1);
    version++;
    son_alterer();
    return true;
}

void prise_faite_oter(void)
{
    if (faite < 0 || occupees())
        return;
    faite_vider();
    nb_prises--;
    faite = -1;
    type_detail_ecrire()->faite = 0;
    version++;
    son_alterer();
}

void prise_faite_marquer(void)
{
    // La dernière des prises relues, si le détail du son le dit et s'il en reste une à régler.
    faite = type_detail()->faite && nb_prises > 1 && choisie != nb_prises - 1 ? nb_prises - 1 : -1;
    if (faite < 0)
        type_detail_ecrire()->faite = 0;
}

// ---------------------------------------------------------------------------
// Les prises d'un son, vers la carte et retour

bool prises_detail(const son_t *s, detail_prises_t *d)
{
    memset(d, 0, sizeof(*d));
    if (!prises_nb(s))
        return false;
    d->nb = (uint8_t)nb_prises;
    d->choisie = (uint8_t)choisie;
    for (int i = 0; i < nb_prises; i++)
    {
        const bool celle = i == choisie;
        const fson_tempo_t *t = celle ? &tempo : &prises[i].tempo;
        detail_prise_t *p = &d->p[i];
        p->trames = celle ? gardee_nb : prises[i].nb;
        memcpy(p->rec, celle ? &s->lab[R_REC_START - NB_PARAMS] : prises[i].rec, sizeof(p->rec));
        p->milli_bpm = t->milli_bpm;
        p->temps = t->temps;
        p->coupes = prises[i].coupes;
    }
    return nb_prises > 1 || prises[0].coupes.mode != SLICE_OFF;
}

const int16_t *prises_a_ecrire(int i, uint32_t *trames, uint32_t *frequence)
{
    if (i == choisie)
        return prise_a_ecrire(trames, frequence);
    // La même, le temps de la dire.
    dormeuse_t *d = &prises[i];
    *trames = d->nb;
    *frequence = prise_freq();
    if (!d->de_16k)
        return d->pcm;
    if (!d->moitie)
        d->moitie = malloc(d->nb / 2 * sizeof(int16_t));
    if (!d->moitie)
        return d->pcm;
    for (uint32_t k = 0; k < d->nb / 2; k++)
        d->moitie[k] = d->pcm[2 * k];
    *trames = d->nb / 2;
    *frequence = PRISE_FREQ;
    return d->moitie;
}

static struct
{
    int16_t *pcm;
    uint32_t trames, frequence;
} lues[PRISES_MAX];

void prises_lire_oublier(void)
{
    for (int i = 0; i < PRISES_MAX; i++)
        free(lues[i].pcm);
    memset(lues, 0, sizeof(lues));
}

void prises_lire_debut(void)
{
    prises_lire_oublier();
}

int16_t *prises_lire_place(int i, uint32_t trames, uint32_t frequence)
{
    if (i < 0 || i >= PRISES_MAX || lues[i].pcm || trames > 2 * prise_gardee_max()
        || prise_trames_ici(trames, frequence) > prise_gardee_max() || prise_trames_ici(trames, frequence) < prise_gardee_min())
        return NULL;
    lues[i].trames = trames;
    lues[i].frequence = frequence;
    return lues[i].pcm = malloc(trames * sizeof(int16_t));
}

bool prises_lire_fin(const detail_prises_t *d)
{
    // Tout à la fréquence d'ici d'abord : la mémoire peut encore manquer.
    for (int i = 0; i < d->nb; i++)
    {
        const uint32_t nb = prise_trames_ici(lues[i].trames, lues[i].frequence);
        if (!lues[i].pcm || nb != d->p[i].trames)
            return prises_lire_oublier(), false;
        if (lues[i].frequence == prise_freq())
            continue;
        int16_t *p = malloc(nb * sizeof(int16_t));
        if (!p)
            return prises_lire_oublier(), false;
        for (uint32_t k = 0; k < nb; k += MORCEAU)
        {
            (lues[i].frequence < prise_freq() ? prise_doubler : prise_reduire)(lues[i].pcm, lues[i].trames, k, umin(k + MORCEAU, nb),
                                                                              p + k);
            souffler();
        }
        free(lues[i].pcm);
        lues[i].pcm = p;
    }
    // Celles d'avant s'en vont, celles-ci dorment, sauf la choisie.
    vider_autres();
    memset(&prises[0], 0, sizeof(prises[0]));
    nb_prises = d->nb;
    choisie = d->choisie;
    for (int i = 0; i < d->nb; i++)
    {
        const detail_prise_t *q = &d->p[i];
        dormeuse_t *p = &prises[i];
        p->coupes = q->coupes;
        p->de_16k = lues[i].frequence < prise_freq();
        if (i == choisie)
            continue;
        p->pcm = lues[i].pcm;
        p->nb = q->trames;
        if (q->milli_bpm >= FSON_TEMPO_MIN && q->milli_bpm <= FSON_TEMPO_MAX && q->temps >= 1 && q->temps <= FSON_TEMPS_MAX)
            p->tempo = (fson_tempo_t){ .milli_bpm = q->milli_bpm, .temps = q->temps };
        son_t s;
        son_init(&s);
        s.source = SOURCE_PRISE;
        s.prise_trames = p->nb;
        poser_rec(&s, q->rec);              // dans leurs bornes
        memcpy(p->rec, &s.lab[R_REC_START - NB_PARAMS], sizeof(p->rec));
        prise_barres(p->pcm, p->nb, p->petits, PRISE_PETITS);
        endormir(p);
    }
    if (neuve != gardee)
        rendre(neuve);
    neuve = lues[choisie].pcm;
    const bool demi = prises[choisie].de_16k;
    memset(lues, 0, sizeof(lues));
    poser_neuve(d->p[choisie].trames);
    de_16k = demi;
    prise_tempo_poser(d->p[choisie].milli_bpm, d->p[choisie].temps);
    return true;
}
