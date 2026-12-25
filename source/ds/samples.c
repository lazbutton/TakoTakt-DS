// TakoTakt DS : les samples du projet en mémoire (samples.h).

#include <stdlib.h>
#include <string.h>
#include <strings.h>

#include "../coeur/synthe.h"
#include "plateforme.h"
#include "samples.h"

#ifdef ESSAI_HOTE
void *(*samples_reserver)(size_t n) = malloc;
#else
#define samples_reserver malloc
#endif

// Une piste qui attend son sample se tait : une trame de silence, qui finit
// aussitôt. (Sans elle, une note tenue passerait aux oscillateurs du patch, le
// temps de lire la carte.)
static const int16_t RIEN[1];
static const sample_t SILENCE =
{
    .frequence = SAMPLE_FREQ_PLEINE, .canaux = 1, .nb_zones = 1,
    .zones = { { .ech = RIEN, .tete = 1, .racine = 60, .derniere = 127 } },
};

// Les fichiers chargés, un au plus par demandeur. Une zone, un bloc de mémoire.
static struct
{
    char fichier[FICHIER_MAX];
    sample_t sample;
    uint32_t octets;        // 0 : place libre
    fson_tempo_t tempo;     // « TEMP » ; milli_bpm à 0 : sans
    bool nuage;             // « GRAI »
    uint8_t grain[GRAIN_OCTETS];
} charges[SAMPLES_DEMANDES];

// Ce que chacun a demandé la dernière fois, et ce qu'il a eu. Les pistes
// d'abord (leur premier sample), puis leur second, puis les fûts : « pistes »
// est resté le nom de tous.
static struct
{
    char fichier[FICHIER_MAX];
    uint8_t etat;           // SAMPLE_…
    bool a_voir;            // oublié : à redonner, même au même nom
    int8_t charge;          // rang dans « charges », valable en SAMPLE_PRET
} pistes[SAMPLES_DEMANDES];

void (*samples_second_retire)(int piste);
void (*samples_fut_retire)(int fut);
static uint32_t version, refus;

// Le nom que le projet donne à ce demandeur (FICHIER_MAX octets).
static const char *nom_de(const projet_t *p, int q)
{
    static const char AUCUN[FICHIER_MAX];
    if (q < SAMPLES_SECOND)
        return p->samples[q];
    if (q < SAMPLES_FUT)
        return AVEC_SECONDS ? p->samples2[q - SAMPLES_SECOND] : AUCUN;
    return p->samples_futs[q - SAMPLES_FUT];
}

// Le synthé ne lit plus le sample de ce demandeur. Une piste qui attend le
// sien se tait ; un second sample ou celui d'un fût : à qui l'a donné de le
// reprendre.
static void retirer(int q, bool attend)
{
    if (q < SAMPLES_SECOND)
        synthe_sample(q, attend ? &SILENCE : NULL);
    else if (q < SAMPLES_FUT ? samples_second_retire != NULL : samples_fut_retire != NULL)
        (q < SAMPLES_FUT ? samples_second_retire : samples_fut_retire)(q - (q < SAMPLES_FUT ? SAMPLES_SECOND : SAMPLES_FUT));
}

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    bool la = stockage_son_lire(ctx, position, octets, n);
    synthe_garde_fou_passer();
    if (synthe_attente)
        synthe_attente();       // le flux du son reste rempli
    return la;
}

static void liberer(int c)
{
    for (int z = 0; z < charges[c].sample.nb_zones; z++)
        free((void *)(uintptr_t)charges[c].sample.zones[z].ech);
    memset(&charges[c], 0, sizeof(charges[c]));
}

// Lit un son ouvert dans la place c ; un refus la laisse libre.
static int charger_son(son_ouvert_t *f, int c)
{
    static fson_lecteur_t l;
    if (fson_ouvrir(&l, lire, f, f->octets) != FSON_OK || l.entete.forme != FSON_SAMPLE)
        return SAMPLE_ILLISIBLE;
    uint32_t octets = fson_poids(&l.sample);
    if (octets > SAMPLES_OCTETS_MAX - samples_poids())
        return SAMPLE_LOURD;
    sample_t *s = &charges[c].sample;
    s->frequence = l.sample.frequence;
    s->canaux = l.sample.canaux;
    s->cycle = l.table.cycle;
    s->nb_cycles = l.table.nb_cycles;
    charges[c].tempo = l.tempo;
    charges[c].nuage = l.grain;
    // Un nuage abîmé : le fichier l'est.
    if (l.grain && fson_lire_grain(&l, charges[c].grain) != FSON_OK)
    {
        liberer(c);
        return SAMPLE_ILLISIBLE;
    }
    for (int z = 0; z < l.sample.nb_zones; z++)
    {
        const fson_zone_t *de = &l.sample.zones[z];
        uint32_t n = fson_octets_zone(&l.sample, z);
        int16_t *ech = samples_reserver(n);
        if (!ech)
        {
            liberer(c);
            return SAMPLE_LOURD;
        }
        s->zones[z] = (sample_zone_t){ .ech = ech, .tete = de->tete, .boucle = de->boucle, .racine = de->racine,
                                       .centiemes = de->centiemes, .derniere = de->derniere };
        s->nb_zones = (uint8_t)(z + 1);
        if (fson_lire_zone(&l, z, ech, n) != FSON_OK)
        {
            liberer(c);
            return SAMPLE_ILLISIBLE;
        }
    }
    charges[c].octets = octets;
    return SAMPLE_PRET;
}

// Le sample d'un demandeur, d'après son nom : celui d'un autre, ou la carte.
static void charger(int t)
{
    const char *fichier = pistes[t].fichier;
    int libre = 0;
    for (int c = 0; c < SAMPLES_DEMANDES; c++)
    {
        if (!charges[c].octets)
            libre = c;
        else if (!strcasecmp(charges[c].fichier, fichier))     // la carte ne distingue pas Aurora d'aurora
        {
            pistes[t].charge = (int8_t)c;
            pistes[t].etat = SAMPLE_PRET;
            return;
        }
    }
    son_ouvert_t f;
    pistes[t].etat = SAMPLE_ABSENT;
    synthe_garde_fou_passer();      // ouvrir un fichier peut dépasser l'avance du son (vu sur la 3DS)
    if (!stockage_son_ouvrir(fichier, &f))
        return;
    pistes[t].etat = (uint8_t)charger_son(&f, libre);
    stockage_son_fermer(&f);
    synthe_garde_fou_passer();
    if (pistes[t].etat == SAMPLE_PRET)
    {
        strcpy(charges[libre].fichier, fichier);
        pistes[t].charge = (int8_t)libre;
    }
}

// Rend la mémoire des fichiers que plus personne ne demande.
static void trier(void)
{
    for (int c = 0; c < SAMPLES_DEMANDES; c++)
    {
        bool sert = false;
        for (int t = 0; t < SAMPLES_DEMANDES; t++)
            sert |= pistes[t].etat == SAMPLE_PRET && pistes[t].charge == c;
        if (charges[c].octets && !sert)
            liberer(c);
    }
}

// Les demandeurs du masque reprennent leur sample : d'abord tous se séparent
// de l'ancien (sa place peut servir à un autre), puis chacun lit le sien, dans
// l'ordre : les pistes, leurs seconds samples, les fûts.
static void reprendre(uint32_t masque, const projet_t *p)
{
    version++;
    for (int t = 0; t < SAMPLES_DEMANDES; t++)
    {
        if (!(masque >> t & 1))
            continue;
        memcpy(pistes[t].fichier, nom_de(p, t), FICHIER_MAX);
        pistes[t].etat = SAMPLE_AUCUN;
        pistes[t].a_voir = false;
        retirer(t, pistes[t].fichier[0] != 0);
    }
    trier();
    for (int t = 0; t < SAMPLES_DEMANDES; t++)
    {
        if (!(masque >> t & 1) || !pistes[t].fichier[0])
            continue;
        charger(t);
        if (t < SAMPLES_SECOND)
            synthe_sample(t, samples_lire(t));
    }
}

static uint32_t refusees(uint32_t masque, bool lourdes)
{
    uint32_t r = 0;
    for (int t = 0; t < SAMPLES_DEMANDES; t++)
        if ((masque >> t & 1) && (lourdes ? pistes[t].etat == SAMPLE_LOURD : pistes[t].etat > SAMPLE_PRET))
            r |= 1u << t;
    return r;
}

uint32_t samples_accorder(const projet_t *p)
{
    const uint32_t toutes = (1u << SAMPLES_DEMANDES) - 1, les_pistes = (1u << NB_PISTES) - 1;
    uint32_t masque = 0;
    for (int t = 0; t < SAMPLES_DEMANDES; t++)
        if (pistes[t].a_voir || strcmp(pistes[t].fichier, nom_de(p, t)))
            masque |= 1u << t;
    if (!masque)
        return 0;
    // Un refus faute de place se réessaie dès que quelque chose change (il ne se
    // redit pas).
    const uint32_t deja_dites = refusees(toutes & ~masque, true);
    masque |= deja_dites;
    reprendre(masque, p);
    bool restaient = false;         // des samples que rien n'a changés
    for (int t = 0; t < SAMPLES_DEMANDES; t++)
        restaient |= !(masque >> t & 1) && pistes[t].etat == SAMPLE_PRET;
    if (refusees(masque, true) && restaient)
    {
        // Pas de place à côté de ce qui était déjà là : tout se relit, dans
        // l'ordre des pistes, sur une mémoire vide et d'un seul tenant.
        samples_oublier();
        masque = toutes;
        reprendre(masque, p);
    }
    // Les pistes : à qui appelle de le dire. Les autres : samples_refus.
    const uint32_t neufs = refusees(masque, false) & ~deja_dites;
    refus |= neufs & ~les_pistes;
    return neufs & les_pistes;
}

void samples_oublier(void)
{
    version++;
    for (int t = 0; t < SAMPLES_DEMANDES; t++)
    {
        if (pistes[t].etat == SAMPLE_PRET)
            retirer(t, true);
        pistes[t].etat = SAMPLE_AUCUN;
        pistes[t].a_voir = true;
    }
    trier();
}

int samples_etat(int qui)
{
    return pistes[borner(qui, 0, SAMPLES_DEMANDES - 1)].etat;
}

// Le fichier en mémoire pour ce demandeur, −1 : aucun.
static int charge_de(int qui)
{
    qui = borner(qui, 0, SAMPLES_DEMANDES - 1);
    return pistes[qui].etat == SAMPLE_PRET ? pistes[qui].charge : -1;
}

const sample_t *samples_lire(int qui)
{
    int c = charge_de(qui);
    return c >= 0 ? &charges[c].sample : NULL;
}

const sample_t *samples_second(int piste)
{
    return samples_lire(SAMPLES_SECOND + borner(piste, 0, NB_PISTES - 1));
}

const sample_t *samples_fut(int fut)
{
    return samples_lire(SAMPLES_FUT + borner(fut, 0, NB_FUTS - 1));
}

const fson_tempo_t *samples_tempo(int qui)
{
    int c = charge_de(qui);
    return c >= 0 && charges[c].tempo.milli_bpm ? &charges[c].tempo : NULL;
}

const uint8_t *samples_grain(int qui)
{
    int c = charge_de(qui);
    return c >= 0 && charges[c].nuage ? charges[c].grain : NULL;
}

uint32_t samples_version(void)
{
    return version;
}

uint32_t samples_refus(void)
{
    uint32_t r = refus;
    refus = 0;
    return r;
}

uint32_t samples_poids(void)
{
    uint32_t n = 0;
    for (int c = 0; c < SAMPLES_DEMANDES; c++)
        n += charges[c].octets;
    return n;
}

uint32_t samples_reste(int qui)
{
    uint32_t pris = 0;
    for (int c = 0; c < SAMPLES_DEMANDES; c++)
        for (int t = 0; t < SAMPLES_DEMANDES; t++)
            if (t != qui && pistes[t].etat == SAMPLE_PRET && pistes[t].charge == c)
            {
                pris += charges[c].octets;      // une fois, même demandé par deux
                break;
            }
    return SAMPLES_OCTETS_MAX - pris;
}
