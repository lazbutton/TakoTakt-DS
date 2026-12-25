// TakoTakt Lab : PLUCK, ce qu'il cuit et son nuage (fiche T17 ; voir cuire_pluck.h). Le
// mode d'emploi des accroches : modele/type.h, « Les accroches du modèle ».

#include <math.h>
#include <stdlib.h>
#include <string.h>

#include "coeur/synthe.h"
#include "modele/cuire_pluck.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/corde.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

// Tout ce qui fait une corde. Des nombres seuls, sans trou : on les compare à l'octet.
typedef struct
{
    uint32_t lignee;                // la prise : avance quand ses échantillons changent
    uint32_t de, nb, frequence;     // ce qui en frappe
    uint32_t octets;                // la place qu'il lui faut
    int32_t envers, loop, loop_at, xfade;   // à l'envers, la copie jouée porte la couture de la boucle
    int32_t hit_ms, decay_ms, damp, pick, stiff, body, feed;
} cle_t;

typedef struct
{
    int16_t *ech;
    uint32_t octets;                // réservés
    bool finie;
    cle_t cle;
    sample_t sample;
    uint8_t enveloppe[PLUCK_ENVELOPPE];
} place_t;

static place_t P[2];
static int servie = -1;             // la place donnée au synthé
static int en_cours = -1;           // celle qu'on cuit
static corde_t C;
// Demandée, pas encore commencée : les images qu'elle attend. Sous un réglage qu'on tire,
// chaque cran en demande une autre, et commencer prend des millisecondes à la DS.
#define REPOS 6
static int attente;
static cle_t voulue;
static const int16_t *voulue_prise;
static uint32_t lignee, version_vue;
static bool en_recuisson;
static const int16_t *frappe;       // ce qui frappe le son en cours
static uint32_t frappe_nb;

static corde_reglages_t reglages_de(const cle_t *k)
{
    return (corde_reglages_t){ .hit_ms = k->hit_ms, .decay_ms = k->decay_ms, .damp = k->damp, .pick = k->pick,
                               .stiff = k->stiff, .body = k->body, .feed = k->feed != 0 };
}

// Le sample qui joue lit cette place : on n'y touche pas.
static bool lue(int i)
{
    const sample_t *s = prise_cuite();
    for (int z = 0; s && P[i].ech && z < s->nb_zones; z++)
        if (s->zones[z].ech >= P[i].ech && s->zones[z].ech < P[i].ech + P[i].octets / 2)
            return true;
    return false;
}

static void vider(int i)
{
    free(P[i].ech);
    P[i].ech = NULL;
    P[i].octets = 0;
    P[i].finie = false;
    if (servie == i)
        servie = -1;
    if (en_cours == i)
        en_cours = -1;
}

// Les places dont plus personne ne veut : d'une autre prise, ou de trop pour la mémoire.
// « garder » : celle qu'on vient de finir, qu'on ne lit peut-être pas encore (sous X), ou -1.
static void menage(int garder)
{
    const bool trop = (uint64_t)P[0].octets + P[1].octets > rendu_poids_max();
    for (int i = 0; i < 2; i++)
        if (P[i].ech && i != en_cours && i != garder && !lue(i)
            && ((P[i].finie && P[i].cle.lignee != lignee) || (trop && i != servie)))
            vider(i);
}

uint32_t pluck_octets(void)
{
    return P[0].octets + P[1].octets;
}

void pluck_liberer(void)
{
    en_cours = -1;
    attente = 0;
    for (int i = 0; i < 2; i++)
        if (!lue(i))
            vider(i);
}

static void souffler(void)
{
    if (synthe_attente)
        synthe_attente();
}

// ---------------------------------------------------------------------------
// L'enveloppe de la corde cuite

// La crête de la note PLUCK_NOTE, en PLUCK_ENVELOPPE parts de sa première seconde. Avec
// FEED, celle de sa boucle : la corde y a fini de monter.
static void mesurer(place_t *p)
{
    const sample_t *s = &p->sample;
    const sample_zone_t *z = &s->zones[sample_zone_de(s, PLUCK_NOTE)];
    // La note jouée plus haut que sa zone la lit plus vite : la seconde y est plus longue.
    const int d = borner(PLUCK_NOTE - z->racine, 0, 11);
    const uint32_t etendue = s->frequence + s->frequence * (uint32_t)d * 61u / 1000u;
    uint32_t cretes[PLUCK_ENVELOPPE], haut = 1;
    for (int k = 0; k < PLUCK_ENVELOPPE; k++)
    {
        const uint32_t de = (uint32_t)((uint64_t)etendue * (unsigned)k / PLUCK_ENVELOPPE);
        const uint32_t a = (uint32_t)((uint64_t)etendue * (unsigned)(k + 1) / PLUCK_ENVELOPPE);
        uint32_t c = 0;
        for (uint32_t i = de; i < a; i++)
        {
            uint32_t j = i;
            if (p->cle.feed && z->boucle)
                j = z->tete + i % z->boucle;
            else if (i >= z->tete + z->boucle)
                break;
            const uint32_t v = (uint32_t)abs(z->ech[j]);
            c = v > c ? v : c;
        }
        cretes[k] = c;
        haut = c > haut ? c : haut;
        if (k % 8 == 7)
            souffler();
    }
    for (int k = 0; k < PLUCK_ENVELOPPE; k++)
        p->enveloppe[k] = (uint8_t)(cretes[k] * 255u / haut);
}

int pluck_duree_ms(const son_t *s)
{
    return corde_duree_ms(loi_pluck_ms(son_lire(s, R_PLUCK_DECAY)), PLUCK_NOTE);
}

void pluck_courbe(const son_t *s, uint8_t *v, int largeur, bool reglee)
{
    const bool feed = son_lire(s, R_PLUCK_FEED) != 0;
    const bool mesuree = servie >= 0 && P[servie].finie && P[servie].cle.lignee == lignee && (!reglee || feed)
                         && P[servie].cle.feed == feed;
    if (mesuree)
    {
        for (int x = 0; x <= largeur; x++)
            v[x] = P[servie].enveloppe[borner(x * PLUCK_ENVELOPPE / largeur, 0, PLUCK_ENVELOPPE - 1)];
        return;
    }
    if (feed)
    {
        memset(v, 192, (size_t)largeur + 1);
        return;
    }
    // −60 dB au bout de la durée, sur une seconde.
    const float pas = expf(-6.9078f * 1000.0f / ((float)pluck_duree_ms(s) * (float)largeur));
    float haut = 255.0f;
    for (int x = 0; x <= largeur; x++, haut *= pas)
        v[x] = (uint8_t)(haut + 0.5f);
}

// ---------------------------------------------------------------------------
// La cuisson

static void terminer(void)
{
    place_t *p = &P[en_cours];
    p->sample = *corde_sample(&C);
    p->finie = true;
    mesurer(p);
    en_cours = -1;
}

int pluck_avance(void)
{
    return attente ? 0 : en_cours < 0 ? -1 : corde_avance(&C);
}

// La corde de la place « finie » est prête : le son se recuit, et cuire_pluck la donne.
static void donner_au_synthe(int finie)
{
    en_recuisson = true;
    prise_recuire();
    en_recuisson = false;
    // (Sous X tenu, rien n'a recuit : ce n'est pas une prise neuve pour autant.)
    version_vue = prise_version();
    menage(finie);
}

static void commencer(const cle_t *k, const int16_t *prise);

// Les trames d'une tranche : le son se remplit après chacune.
#define TRANCHE 192

void pluck_avancer(int tranches)
{
    if (attente)
    {
        if (--attente == 0)
            commencer(&voulue, voulue_prise);
        return;
    }
    // (Avec FEED, une trame coûte le double.)
    if (en_cours >= 0 && P[en_cours].cle.feed)
        tranches = (tranches + 1) / 2;
    while (en_cours >= 0 && tranches-- > 0)
    {
        if (!corde_avancer(&C, TRANCHE))
        {
            const int i = en_cours;
            terminer();
            donner_au_synthe(i);
        }
        souffler();
    }
}

void pluck_finir(void)
{
    if (attente)
    {
        attente = 0;
        commencer(&voulue, voulue_prise);
    }
    if (en_cours < 0)
        return;
    const int i = en_cours;
    while (corde_avancer(&C, TRANCHE))
        souffler();
    terminer();
    donner_au_synthe(i);
}

static void servir(cuisson_t *c, int i)
{
    *c->sample = P[i].sample;
    *c->nb_tranches = 0;
    servie = i;
}

// Une corde neuve dans la place qui ne joue pas. Sans assez de mémoire, une plus petite,
// que la corde coupe là où elle manque.
static void commencer(const cle_t *k, const int16_t *prise)
{
    const int i = lue(0) ? 1 : lue(1) ? 0 : servie == 0 ? 1 : 0;
    en_cours = -1;
    P[i].finie = false;
    if (servie == i)
        servie = -1;
    uint32_t octets = k->octets;
    if (P[i].octets != octets)
    {
        free(P[i].ech);
        P[i].ech = malloc(octets);
        if (!P[i].ech && !lue(1 - i))
        {
            vider(1 - i);
            P[i].ech = malloc(octets);
        }
        while (!P[i].ech && octets / 2 >= CORDE_OCTETS_MIN)
        {
            octets /= 2;
            P[i].ech = malloc(octets);
        }
        P[i].octets = P[i].ech ? octets : 0;
    }
    const corde_reglages_t r = reglages_de(k);
    if (!P[i].ech || !corde_commencer(&C, prise, k->nb, k->frequence, &r, P[i].ech, P[i].octets))
        return;
    P[i].cle = *k;
    en_cours = i;
}

void cuire_pluck(cuisson_t *c)
{
    if (en_recuisson)
        version_vue = prise_version();
    else if (version_vue != prise_version())
    {
        version_vue = prise_version();
        lignee++;
    }

    const son_t *s = c->son;
    const int n = *c->nb_tranches;
    const uint32_t de = c->bords[0], a = c->bords[n > 0 ? n : 1];
    if (a <= de || a > c->trames)
        return;
    cle_t k;
    memset(&k, 0, sizeof(k));
    k.lignee = lignee;
    k.de = de;
    k.nb = a - de;
    k.frequence = prise_freq();
    k.envers = c->envers;
    if (c->envers)
    {
        k.loop = son_lire(s, R_REC_LOOP);
        k.loop_at = son_lire(s, R_REC_LOOP_AT);
        k.xfade = son_lire(s, R_REC_XFADE);
    }
    k.feed = son_lire(s, R_PLUCK_FEED) != 0;
    // Avec FEED, HIT et DECAY n'ont plus d'objet : les changer ne recuit rien.
    if (!k.feed)
    {
        const int hit = son_lire(s, R_PLUCK_HIT);
        k.hit_ms = hit < REGLAGES[R_PLUCK_HIT].max ? 2 * hit : 0;
        k.decay_ms = loi_pluck_ms(son_lire(s, R_PLUCK_DECAY));
    }
    k.damp = son_lire(s, R_PLUCK_DAMP);
    k.pick = son_lire(s, R_PLUCK_PICK);
    k.stiff = son_lire(s, R_PLUCK_STIFF);
    k.body = son_lire(s, R_PLUCK_BODY);
    const corde_reglages_t r = reglages_de(&k);
    k.octets = corde_octets(&r, k.nb, k.frequence);
    if (!k.octets)
        return;
    if (k.octets > rendu_poids_max())
        k.octets = rendu_poids_max();

    const int16_t *prise = c->envers ? c->jouee + (c->trames - a) : c->prise + de;
    if (s == son())
    {
        frappe = prise;
        frappe_nb = k.nb;
    }

    // Une corde déjà cuite se donne avant tout ménage, qui la prendrait : longue, elle et
    // celle qui joue pèsent plus qu'un sample à elles deux.
    for (int i = 0; i < 2; i++)
        if (P[i].finie && !memcmp(&P[i].cle, &k, sizeof(k)))
        {
            en_cours = -1;          // une autre corde en route n'a plus d'objet
            attente = 0;
            servir(c, i);
            return;
        }
    // La machine forte la finit sur-le-champ ; un rendu en sample ne peut pas attendre.
    const bool tout_de_suite = labo_est_forte() || rendu()->etat == RENDU_EN_COURS;
    if (en_cours < 0 || memcmp(&P[en_cours].cle, &k, sizeof(k)))
    {
        menage(-1);
        en_cours = -1;
        voulue = k;
        voulue_prise = prise;
        attente = tout_de_suite ? 0 : REPOS;
        if (tout_de_suite)
            commencer(&k, prise);
    }
    if (en_cours >= 0 && tout_de_suite)
    {
        const int i = en_cours;
        corde_finir(&C);
        terminer();
        servir(c, i);
        return;
    }
    // En attendant, la corde d'avant de la même prise ; sinon la note du socle.
    if (servie >= 0 && P[servie].finie && P[servie].cle.lignee == lignee)
        servir(c, servie);
}

void nuage_pluck(const son_t *s, uint8_t bloc[GRAIN_OCTETS])
{
    // Le nuage du sampler, tel que ses réglages le disent.
    (void)s;
    (void)bloc;
}

const int16_t *pluck_prise(uint32_t *trames)
{
    const bool la = prise_de(son()) && frappe;
    *trames = la ? frappe_nb : 0;
    return la ? frappe : NULL;
}
