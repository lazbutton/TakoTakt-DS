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

#include <math.h>
#include <stdlib.h>
#include <string.h>

#include "coeur/fichier_son.h"
#include "coeur/synthe_interne.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "moteur/moteur.h"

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
    if (!gardee_nb)
        return;
    for (uint32_t i = 0; i < PRISE_TRAITS; i++)
    {
        uint32_t de = i * gardee_nb / PRISE_TRAITS, a = (i + 1) * gardee_nb / PRISE_TRAITS;
        if (a > de)
            prise_barres(gardee + de, a - de, &traits[i], 1);
        if (i % 8 == 7)
            souffler();
    }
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
    if (nb > prise_gardee_max())
        return NULL;
    if (neuve != gardee)
        rendre(neuve);
    neuve = reserver(nb, gardee_ds, GARDEE_MAX);
    if (neuve == gardee)
        jouee_prete = false;                // la DS : elle s'écrit par-dessus celle d'avant
    return neuve;
}

static void donner(const coupe_t *c, const int16_t *prise, uint32_t boucle, const son_t *s, bool change);

void prise_posee(uint32_t nb)
{
    jouee_prete = false;
    if (neuve && neuve != gardee)
    {
        if (lit_gardee && sample_la)
        {
            sample_la = false;              // rien ne lit plus ce qu'on rend
            labo_sample(NULL);
        }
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
    int16_t *place = prise_neuve(nb);
    if (!place)
        return false;
    for (uint32_t i = 0; i < nb; i += MORCEAU)
    {
        memmove(place + i, pcm + i, umin(MORCEAU, nb - i) * sizeof(int16_t));
        souffler();
    }
    const fson_tempo_t t = tempo;
    prise_posee(nb);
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

bool prise_garder(const prise_t *p, son_t *s)
{
    const uint32_t max = prise_gardee_max();
    if (p->nb < prise_gardee_min() || p->fin <= p->debut)
        return false;
    // Trop longue : c'est son début qui part, tant qu'il est coupé.
    uint32_t de = p->nb > max ? umin(p->debut, p->nb - max) : 0;
    uint32_t nb = umin(p->nb - de, max);
    int16_t *place = prise_neuve(nb);
    if (!place)
        return false;
    for (uint32_t i = 0; i < nb; i += MORCEAU)
    {
        memcpy(place + i, p->pcm + de + i, umin(MORCEAU, nb - i) * sizeof(int16_t));
        souffler();
    }
    prise_posee(nb);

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
    return true;
}

// ---------------------------------------------------------------------------
// La coupe : les places où lire, d'après les réglages

// Un morceau de la prise dans le sens où on la joue, silence avant et après :
// n trames à partir de « de », qui peut être négatif.
static void prelever(bool envers, int32_t de, uint32_t n, int16_t *sortie)
{
    const int32_t nb = (int32_t)gardee_nb;
    for (uint32_t i = 0; i < n; i++)
    {
        int32_t k = de + (int32_t)i;
        if (envers)
            k = nb - 1 - k;
        sortie[i] = k >= 0 && k < nb ? gardee[k] : 0;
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

static uint32_t caler(const coupe_t *c, uint32_t bas, uint32_t haut)
{
    static int16_t fin[COMPARE_MAX * FOIS_MAX], autour[(COMPARE_MAX + 2 * CALAGE) * FOIS_MAX + 1];
    const uint32_t k = fois(), pas = 4 * k;
    uint32_t n = umin(umax(c->fondu, COMPARE_MIN * k), COMPARE_MAX * k);
    prelever(c->envers, (int32_t)c->fin - (int32_t)n, n, fin);
    prelever(c->envers, (int32_t)bas - (int32_t)n, n + (haut - bas), autour);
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

static void couper(const son_t *s, coupe_t *c)
{
    memset(c, 0, sizeof(*c));
    // LOOP AT entre START et END, comme son_borner le remettrait.
    int at = borner(son_lire(s, R_REC_LOOP_AT), son_min(s, R_REC_LOOP_AT), son_max(s, R_REC_LOOP_AT));
    uint32_t fin = umin(umax(trame_de(son_lire(s, R_REC_END)), 1), gardee_nb);
    uint32_t debut = umin(trame_de(son_lire(s, R_REC_START)), fin - 1);
    uint32_t reprise = borner((int)trame_de(at), (int)debut, (int)fin);
    c->envers = son_lire(s, R_REC_REVERSE) != 0;
    c->boucle = (uint8_t)son_lire(s, R_REC_LOOP);
    c->debut = c->envers ? gardee_nb - fin : debut;
    c->fin = c->envers ? gardee_nb - debut : fin;
    c->reprise = c->envers ? gardee_nb - reprise : reprise;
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
    c->reprise = caler(c, bas, haut);
    c->fondu = umin(c->fondu, c->fin - c->reprise);
}

// ---------------------------------------------------------------------------
// La cuisson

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
    if (!change && sample_la && !memcmp(&neuf, &sample, sizeof(neuf)))
        return;
    sample = neuf;
    lit_gardee = prise == gardee;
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

static void cuire(const son_t *s, bool arrive)
{
    static int16_t couture[2 * FONDU_MAX];
    coupe_t c;
    couper(s, &c);
    if (jouee_prete && !memcmp(&c, &cuite, sizeof(c)))
    {
        // Rien à recuire : la racine, ses centièmes, un autre son sur la même coupe.
        donner(&c, jouee, sample.zones[0].boucle, s, arrive);
        return;
    }

    // Le fondu, à part, d'après la prise intacte : les trames d'avant la
    // reprise, puis celles d'avant la fin, qu'il remplace.
    if (c.fondu)
    {
        souffler();
        prise_boucle_t b = { .debut = c.fondu, .fin = 2 * c.fondu, .fondu = c.fondu };
        prelever(c.envers, (int32_t)c.reprise - (int32_t)c.fondu, c.fondu, couture);
        prelever(c.envers, (int32_t)c.fin - (int32_t)c.fondu, c.fondu, couture + c.fondu);
        prise_fondre(couture, &b, couture + c.fondu);
        souffler();
    }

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
            {
                sample_la = false;
                labo_sample(NULL);
            }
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
        sample_la = false;
        labo_sample(NULL);
        return;
    }
    // Un réglage entraîné par celui-ci repasse par ici et cuit déjà tout.
    static bool entraine;
    if (!entraine)
    {
        entraine = true;
        suivre(s, id);
        entraine = false;
        cuire(s, id == R_AUCUN);
    }
}

static void __attribute__((constructor)) brancher(void)
{
    labo_cuire = cuisson;
}

const sample_t *prise_cuite(void)
{
    return sample_la && son()->source == SOURCE_PRISE ? &sample : NULL;
}

int prise_tete(void)
{
    if (!prise_cuite())
        return -1;
    const voix_t *v = NULL;
    for (int i = 0; i < NB_VOIX_MAX; i++)
    {
        const voix_t *w = &S.voix[i];
        if (w->etat != VOIX_LIBRE && w->zone && w->zone != ZONE_FINIE && (!v || (int32_t)(w->age - v->age) > 0))
            v = w;
    }
    if (!v)
        return -1;
    const coupe_t *c = &cuite;
    const sample_zone_t *z = &sample.zones[0];
    uint32_t pos = v->pos;
    if (z->boucle && pos >= z->tete + z->boucle)
        pos = z->tete + (pos - z->tete) % z->boucle;
    pos = c->debut + pos;
    if (pos >= c->fin)
        pos = c->boucle == REC_LOOP_PING ? 2 * c->fin - 2 - pos : c->fin - 1;      // sur le chemin du retour
    pos = umin(pos, gardee_nb - 1);
    return (int)(c->envers ? gardee_nb - 1 - pos : pos);
}
