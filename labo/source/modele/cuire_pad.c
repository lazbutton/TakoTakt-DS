// TakoTakt Lab : PAD, ce qu'il cuit et son nuage (fiche T20 ; voir cuire_pad.h). Le mode
// d'emploi des accroches : modele/type.h, « Les accroches du modèle ».

#include <math.h>
#include <stdlib.h>
#include <string.h>

#include "modele/cuire_pad.h"
#include "modele/historique.h"
#include "modele/outils_spectre.h"
#include "modele/outils_temps.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

// Ce qui se garde, en trames à 16 kHz ; le double à 32 (fois).
#define ENTETE 16
#define ENTREE 128
#define MARGE_BOUCLE 32             // le filtre de prise_reduire en lit 31 à 32 kHz
static inline uint32_t fois(void) { return prise_freq() / PRISE_FREQ; }

static inline uint32_t umin(uint32_t a, uint32_t b) { return a < b ? a : b; }

// Entre deux étapes d'un trait, le son se remplit.
static void souffler(void)
{
    if (synthe_attente)
        synthe_attente();
}

// ---------------------------------------------------------------------------
// La part

static inline uint32_t part_min(void) { return prise_freq() * 8 / 100; }     // outil_etaler en veut 70 ms

bool pad_part(uint32_t *debut, uint32_t *fin, uint32_t *de, uint32_t *a)
{
    uint32_t nb;
    *debut = *fin = *de = *a = 0;
    if (!prise_de(son()) || !prise_gardee(&nb))
        return false;
    const uint32_t f = prise_freq();
    // END au bout : jusqu'à la dernière trame.
    const int bout = son_valeur(R_REC_END);
    *fin = bout == son_max(son(), R_REC_END) ? nb : umin(nb, (uint32_t)bout * f / 100);
    *debut = umin(*fin, (uint32_t)son_valeur(R_REC_START) * f / 100);
    *de = *a = *debut;
    const uint32_t la = *fin - *debut;
    if (la < part_min())
        return false;
    // Au moins ce que l'outil demande, quitte à commencer plus tôt.
    uint32_t span = (uint32_t)son_valeur(R_PAD_SPAN) * f / 100;
    span = umin(la, span < part_min() ? part_min() : span);
    const uint32_t from = umin((uint32_t)son_valeur(R_PAD_FROM) * f / 100, la - part_min());
    span = umin(span, la - from);
    *de = *debut + from;
    *a = *de + span;
    return true;
}

// FROM pousse la part jusqu'au bout de la prise, sans la raccourcir ; SPAN s'arrête à ce
// qui reste. Dans le geste qui les règle : la case ne court pas dans le vide.
static void borner_la_part(const cuisson_t *c)
{
    if (c->son != son() || (c->id != R_PAD_FROM && c->id != R_PAD_SPAN))
        return;
    const int la = son_valeur(R_REC_END) - son_valeur(R_REC_START);
    const int from = son_valeur(R_PAD_FROM), span = son_valeur(R_PAD_SPAN);
    const int autre = c->id == R_PAD_FROM ? span : from, libre = la > autre ? la - autre : 0;
    if ((c->id == R_PAD_FROM ? from : span) > libre)
        son_regler(c->id, libre);
}

// ---------------------------------------------------------------------------
// Ce qui a fait une nappe : son en-tête

enum { E_MARQUE, E_FORME, E_REGLAGES, E_PART = E_REGLAGES + 8, E_SOMME = E_PART + 2, NB_ENTETE };
_Static_assert(NB_ENTETE <= ENTETE, "l'en-tête tient à 16 kHz aussi");
#define MARQUE_NAPPE 0x5044         // « PD »
#define FORME_NAPPE 1

// Les échantillons d'une part, en un nombre.
static uint32_t sommer(uint32_t de, uint32_t a)
{
    uint32_t nb, h = 2166136261u;
    const int16_t *x = prise_gardee(&nb);
    for (uint32_t i = de; x && i < umin(a, nb); i++)
        h = (h ^ (uint16_t)x[i]) * 16777619u;
    return h;
}

// Ceux de la part choisie, relus seulement quand elle change.
static uint32_t empreinte(uint32_t de, uint32_t a)
{
    static uint32_t vu[3], h;
    if (vu[0] == prise_version() && vu[1] == de && vu[2] == a)
        return h;
    vu[0] = prise_version();
    vu[1] = de;
    vu[2] = a;
    h = sommer(de, a);
    return h;
}

// L'en-tête d'une nappe faite maintenant, d'après le son en cours.
static bool faire_entete(int16_t e[NB_ENTETE])
{
    uint32_t debut, fin, de, a;
    if (!pad_part(&debut, &fin, &de, &a))
        return false;
    const uint32_t h = empreinte(de, a);
    const bool accordee = son_valeur(R_PAD_TUNE) != 0;
    const int r[8] = { son_valeur(R_PAD_FROM), son_valeur(R_PAD_SPAN), son_valeur(R_PAD_SMEAR), son_valeur(R_PAD_LENGTH),
                       son_valeur(R_PAD_TONE), accordee, accordee ? son_valeur(R_REC_ROOT) : 0,
                       accordee ? son_valeur(R_REC_FINE) : 0 };
    e[E_MARQUE] = MARQUE_NAPPE;
    e[E_FORME] = FORME_NAPPE;
    for (int i = 0; i < 8; i++)
        e[E_REGLAGES + i] = (int16_t)r[i];
    e[E_PART] = (int16_t)(uint16_t)h;
    e[E_PART + 1] = (int16_t)(uint16_t)(h >> 16);
    uint32_t somme = 0;
    for (int i = 0; i < E_SOMME; i++)
        somme = somme * 31 + (uint16_t)e[i];
    e[E_SOMME] = (int16_t)(uint16_t)(somme ^ somme >> 16);
    return true;
}

static bool entete_lisible(const int16_t *e)
{
    uint32_t somme = 0;
    for (int i = 0; i < E_SOMME; i++)
        somme = somme * 31 + (uint16_t)e[i];
    return e[E_MARQUE] == MARQUE_NAPPE && e[E_FORME] == FORME_NAPPE && (uint16_t)e[E_SOMME] == (uint16_t)(somme ^ somme >> 16);
}

// ---------------------------------------------------------------------------
// La nappe gardée

const int16_t *pad_boucle(uint32_t *trames)
{
    uint32_t nb;
    int type;
    const int16_t *x = prise_faite(&nb, &type);
    const uint32_t avant = (ENTETE + ENTREE) * fois(), autour = avant + MARGE_BOUCLE * fois();
    const bool la = x && type == TYPE_PAD && nb > 2 * autour;
    *trames = la ? nb - autour : 0;
    return la ? x + avant : NULL;
}

bool pad_a_jour(void)
{
    uint32_t nb;
    const int16_t *x = pad_boucle(&nb);
    int16_t e[NB_ENTETE];
    if (!x)
        return false;
    x -= (ENTETE + ENTREE) * fois();
    return !entete_lisible(x) || (faire_entete(e) && !memcmp(e, x, sizeof(e)));
}

void cuire_pad(cuisson_t *c)
{
    borner_la_part(c);
    uint32_t nb;
    const int16_t *x = pad_boucle(&nb);
    if (!x)
        return;                     // pas encore faite : la note du socle
    // Une seule zone, sur toutes les touches. L'accord est dans la nappe.
    c->sample->canaux = 1;
    c->sample->cycle = 0;
    c->sample->nb_cycles = 0;
    memset(c->sample->zones, 0, sizeof(c->sample->zones));
    c->sample->nb_zones = 1;
    sample_zone_t *z = &c->sample->zones[0];
    z->ech = x - ENTREE * fois();
    z->tete = ENTREE * fois();
    z->boucle = nb;
    z->racine = (uint8_t)borner(son_lire(c->son, R_REC_ROOT), 0, 127);
    z->derniere = 127;
    *c->nb_tranches = 0;
}

void nuage_pad(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Le nuage du sampler, tel que ses réglages le disent.
    (void)s;
    (void)bloc;
}

// ---------------------------------------------------------------------------
// MAKE

#define PAS_DB 0.24f                // TONE, par cran, sur les aigus ; la moitié à l'inverse sur les graves
#define COUDE_HZ 900.0f
#define CRETE 29204.0f              // 1 dB sous le plein
#define GAIN_MAX 32                 // une part presque muette reste presque muette
#define COUCHES_MAX 8

enum { ETAPE_RIEN, ETAPE_ACCORDER, ETAPE_ETALER, ETAPE_POSER };
static struct
{
    int etape;
    int16_t entete[NB_ENTETE];
    int smear, tone;
    uint32_t de, a, somme, version; // la part dans la prise gardée, ses échantillons en un nombre
    int16_t *part;                  // la part, recopiée, remontée
    uint32_t nb;
    float *boucle;
    uint32_t trames;                // de la boucle
    int morceaux, couches;          // combien, et où l'on en est
    int morceau, couche;
    uint32_t large, bout;           // ce que mélange un morceau ; ce qu'en prend une couche
    int16_t *nappe;                 // tout ce qui se garde
    uint32_t total;
    outil_temps_t temps;
    outil_spectre_t spectre;
} M;
static pad_refus_t refus;

pad_refus_t pad_refus(void) { return refus; }

void pad_abandonner(void)
{
    outil_temps_oublier(&M.temps);
    outil_spectre_oublier(&M.spectre);
    free(M.part);
    free(M.boucle);
    free(M.nappe);
    memset(&M, 0, sizeof(M));
    refus = PAD_RIEN;
}

static bool rater(pad_refus_t r)
{
    pad_abandonner();
    refus = r;
    return false;
}

// De combien monter la part pour qu'elle sonne juste à la touche de ROOT, en centièmes.
static int ecart_d_accord(uint32_t de, uint32_t a)
{
    uint32_t nb;
    int note, centiemes;
    const int racine = son_valeur(R_REC_ROOT) * 100;
    if (prise_note(prise_gardee(&nb), de, a, &note, &centiemes) && abs(racine - note * 100 - centiemes) <= 100)
        return racine - note * 100 - centiemes;
    return -son_valeur(R_REC_FINE);
}

// La part est prête : ce que chaque morceau en prend.
static void partager(void)
{
    const uint32_t f = prise_freq(), etroit = umin(M.nb, f / 8);
    M.large = etroit + (uint32_t)((uint64_t)(M.nb - etroit) * (uint32_t)M.smear / 100);
    // La fenêtre d'outil_etaler dure une demi-seconde. Plus large, plusieurs couches côte à
    // côte : à elles toutes, la couleur moyenne de ce qu'elles couvrent.
    M.bout = umin(M.large, f * 55 / 100);
    M.couches = M.large > M.bout ? borner(1 + (int)((M.large - M.bout + f / 2 - 1) / (f / 2)), 2, COUCHES_MAX) : 1;
    M.morceaux = (int)((M.trames + f / 4) / (f / 2));       // un toutes les demi-secondes
    M.etape = ETAPE_ETALER;
}

bool pad_commencer(void)
{
    pad_abandonner();
    if (!labo_est_forte())
        return rater(PAD_IPHONE);
    if (rendu()->etat == RENDU_EN_COURS || historique_ecoute_depart())
        return false;               // la prise gardée peut être celle du départ
    uint32_t debut, fin, de, a, tout;
    if (!pad_part(&debut, &fin, &de, &a) || !faire_entete(M.entete))
        return rater(PAD_COURTE);
    const int16_t *x = prise_gardee(&tout);
    M.smear = son_valeur(R_PAD_SMEAR);
    M.tone = son_valeur(R_PAD_TONE);
    M.nb = a - de;
    M.de = de;
    M.a = a;
    M.somme = sommer(de, a);
    M.version = prise_version();
    M.total = prise_freq() * (2u << son_valeur(R_PAD_LENGTH));
    M.trames = M.total - (ENTETE + ENTREE + MARGE_BOUCLE) * fois();
    M.part = malloc(M.nb * sizeof(int16_t));
    M.boucle = calloc(M.trames, sizeof(float));
    if (!M.part || !M.boucle)
        return rater(PAD_PLEINE);
    // Remontée d'un nombre entier de fois : l'outil rend du 16 bits.
    int haut = 1;
    for (uint32_t i = de; i < a; i++)
        haut = abs(x[i]) > haut ? abs(x[i]) : haut;
    const int gain = borner(16000 / haut, 1, GAIN_MAX);
    for (uint32_t i = 0; i < M.nb; i++)
        M.part[i] = (int16_t)(x[de + i] * gain);

    const int ecart = son_valeur(R_PAD_TUNE) ? ecart_d_accord(de, a) : 0;
    if (!ecart)
    {
        partager();
        return true;
    }
    M.etape = ETAPE_ACCORDER;
    const double f = prise_freq();
    return outil_reechantillonner(&M.temps, M.part, M.nb, f, f * exp2(-ecart / 1200.0)) || rater(PAD_PLEINE);
}

static bool accorder(void)
{
    if (outil_temps_avancer(&M.temps))
        return true;
    uint32_t nb;
    int16_t *juste = outil_temps_prendre(&M.temps, &nb);
    if (!juste)
        return rater(PAD_PLEINE);
    outil_temps_oublier(&M.temps);
    free(M.part);
    M.part = juste;
    M.nb = nb;
    partager();
    return true;
}

// Où commence un morceau dans la boucle (il finit où commence celui d'après le suivant).
static uint32_t debut_de(int morceau) { return (uint32_t)((uint64_t)M.trames * (uint32_t)morceau / (uint32_t)M.morceaux); }

static bool lancer_couche(void)
{
    const uint32_t trames = debut_de(M.morceau + 2) - debut_de(M.morceau);
    // Aller et retour dans la part, d'un bout à l'autre et sans à-coup.
    const double place = 0.5 - 0.5 * cos(2.0 * M_PI * M.morceau / M.morceaux);
    uint32_t de = (uint32_t)(place * (M.nb - M.large));
    if (M.couches > 1)
        de += (uint32_t)((uint64_t)(M.large - M.bout) * (uint32_t)M.couche / (uint32_t)(M.couches - 1));
    const float etire = fmaxf(SPECTRE_FOIS_MIN, 1.01f * (float)trames / (float)M.bout);
    return outil_etaler(&M.spectre, M.part + de, M.bout, prise_freq(), etire, trames,
                        (uint32_t)(M.morceau * COUCHES_MAX + M.couche));
}

// Une couche de plus dans la boucle, montée puis descendue à puissance égale.
static bool ajouter_couche(void)
{
    uint32_t nb;
    const float gain = 1.0f / (M.spectre.gain * sqrtf((float)M.couches));
    int16_t *x = outil_spectre_prendre(&M.spectre, &nb);
    if (!x)
        return false;
    const uint32_t de = debut_de(M.morceau), monte = debut_de(M.morceau + 1) - de, trames = debut_de(M.morceau + 2) - de;
    for (uint32_t i = 0; i < trames && i < nb; i++)
    {
        const float t = i < monte ? ((float)i + 0.5f) / (float)monte
                                  : 1.0f + ((float)(i - monte) + 0.5f) / (float)(trames - monte);
        M.boucle[(de + i) % M.trames] += (float)x[i] * gain * sinf(1.5707963f * t);
    }
    free(x);
    outil_spectre_oublier(&M.spectre);
    return true;
}

static bool etaler(void)
{
    if (M.spectre.etat == SPECTRE_RIEN)
        return lancer_couche() || rater(PAD_PLEINE);
    if (outil_spectre_avancer(&M.spectre))
        return true;
    if (!ajouter_couche())
        return rater(PAD_PLEINE);
    if (++M.couche == M.couches)
    {
        M.couche = 0;
        if (++M.morceau == M.morceaux)
            M.etape = ETAPE_POSER;
    }
    return true;
}

// TONE, en rond : le filtre a déjà tourné sur la fin de la boucle quand il en lit le début.
static void eclairer(void)
{
    const float aigu = powf(10.0f, PAS_DB * (float)M.tone / 20.0f), grave = powf(10.0f, -PAS_DB / 2 * (float)M.tone / 20.0f);
    const float a = 1.0f - expf(-6.2831853f * COUDE_HZ / (float)prise_freq());
    float bas = 0;
    for (uint32_t i = M.trames - umin(M.trames, 4096); i < M.trames; i++)
        bas += a * (M.boucle[i] - bas);
    for (uint32_t i = 0; i < M.trames; i++)
    {
        const float x = M.boucle[i];
        bas += a * (x - bas);
        M.boucle[i] = grave * bas + aigu * (x - bas);
    }
}

static bool ranger(void)
{
    M.nappe = malloc(M.total * sizeof(int16_t));
    if (!M.nappe)
        return false;
    if (M.tone)
        eclairer();
    float haut = 1;
    for (uint32_t i = 0; i < M.trames; i++)
        haut = fmaxf(haut, fabsf(M.boucle[i]));
    const float gain = fminf(CRETE / haut, GAIN_MAX);
    const uint32_t entete = ENTETE * fois(), entree = ENTREE * fois(), marge = MARGE_BOUCLE * fois();
    memset(M.nappe, 0, entete * sizeof(int16_t));
    memcpy(M.nappe, M.entete, sizeof(M.entete));
    int16_t *x = M.nappe + entete;
    for (uint32_t i = 0; i < entree + M.trames + marge; i++)
    {
        const float monte = i < entree / 2 ? ((float)i + 0.5f) / (float)(entree / 2) : 1.0f;
        x[i] = (int16_t)lrintf(M.boucle[(i + M.trames - entree) % M.trames] * gain * monte);
    }
    free(M.boucle);
    M.boucle = NULL;
    return true;
}

static bool poser(void)
{
    if (!M.nappe)
        return ranger() || rater(PAD_PLEINE);
    if (!prises_nb(son()))
        return rater(PAD_RIEN);     // le son n'a plus de prise
    if (rendu()->etat == RENDU_EN_COURS || historique_prise_ailleurs())
        return true;                // pas maintenant
    if (!prise_faite_poser(M.nappe, M.total, TYPE_PAD))
        return rater(PAD_PLEINE);
    pad_abandonner();
    prise_recuire();
    return false;
}

// La nappe qui se fait est celle d'une prise qui n'est plus là (un autre son, une autre
// prise de ce son, un outil l'a récrite) : elle n'irait qu'à la mauvaise.
static bool prise_partie(void)
{
    if (M.version == prise_version() || historique_prise_ailleurs())
        return false;
    M.version = prise_version();
    return !prises_nb(son()) || sommer(M.de, M.a) != M.somme;
}

bool pad_avancer(void)
{
    if (M.etape != ETAPE_RIEN && prise_partie())
        return rater(PAD_RIEN);
    switch (M.etape)
    {
        case ETAPE_ACCORDER: return accorder();
        case ETAPE_ETALER: return etaler();
        case ETAPE_POSER: return poser();
        default: return false;
    }
}

bool pad_finir(void)
{
    if (M.etape == ETAPE_RIEN || rendu()->etat == RENDU_EN_COURS || historique_prise_ailleurs())
        return false;
    uint32_t nb;
    while (pad_avancer())
        souffler();
    return refus == PAD_RIEN && pad_boucle(&nb);
}

int pad_avance(void)
{
    switch (M.etape)
    {
        case ETAPE_RIEN: return -1;
        case ETAPE_ACCORDER: return 0;
        case ETAPE_ETALER: return 99 * (M.morceau * M.couches + M.couche) / (M.morceaux * M.couches);
        default: return 99;
    }
}
