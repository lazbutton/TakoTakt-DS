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

// Les fichiers chargés, un au plus par piste. Une zone, un bloc de mémoire.
static struct
{
    char fichier[FICHIER_MAX];
    sample_t sample;
    uint32_t octets;        // 0 : place libre
} charges[NB_PISTES];

// Ce que chaque piste a demandé la dernière fois, et ce qu'elle a eu.
static struct
{
    char fichier[FICHIER_MAX];
    uint8_t etat;           // SAMPLE_…
    bool a_voir;            // oublié : à redonner, même au même nom
    int8_t charge;          // rang dans « charges », valable en SAMPLE_PRET
} pistes[NB_PISTES];

// Une piste qui attend son sample se tait : une trame de silence, qui finit
// aussitôt. (Sans elle, une note tenue passerait aux oscillateurs du patch, le
// temps de lire la carte.)
static const int16_t RIEN[1];
static const sample_t SILENCE =
{
    .frequence = SAMPLE_FREQ_PLEINE, .canaux = 1, .nb_zones = 1,
    .zones = { { .ech = RIEN, .tete = 1, .racine = 60, .derniere = 127 } },
};

static bool lire(void *ctx, uint32_t position, void *octets, uint32_t n)
{
    // La carte attend, le son passe devant : ce temps reste libre pour lui. (Sinon
    // le garde-fou croirait le processeur plein, et ôterait des voix.)
    uint32_t t0 = horloge_tops();
    bool la = stockage_son_lire(ctx, position, octets, n);
    charge_ajouter(CHARGE_LIBRE, horloge_tops() - t0);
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

// Le sample d'une piste, d'après son nom : celui d'une autre piste, ou la carte.
static void charger(int t)
{
    const char *fichier = pistes[t].fichier;
    int libre = 0;
    for (int c = 0; c < NB_PISTES; c++)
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
    if (!stockage_son_ouvrir(fichier, &f))
        return;
    pistes[t].etat = (uint8_t)charger_son(&f, libre);
    stockage_son_fermer(&f);
    if (pistes[t].etat == SAMPLE_PRET)
    {
        strcpy(charges[libre].fichier, fichier);
        pistes[t].charge = (int8_t)libre;
    }
}

// Rend la mémoire des fichiers qu'aucune piste ne joue plus.
static void trier(void)
{
    for (int c = 0; c < NB_PISTES; c++)
    {
        bool sert = false;
        for (int t = 0; t < NB_PISTES; t++)
            sert |= pistes[t].etat == SAMPLE_PRET && pistes[t].charge == c;
        if (charges[c].octets && !sert)
            liberer(c);
    }
}

// Les pistes du masque reprennent leur sample : d'abord toutes se séparent de
// l'ancien (sa place peut servir à une autre), puis chacune lit le sien.
static void reprendre(uint32_t masque, const projet_t *p)
{
    for (int t = 0; t < NB_PISTES; t++)
    {
        if (!(masque >> t & 1))
            continue;
        memcpy(pistes[t].fichier, p->samples[t], FICHIER_MAX);
        pistes[t].etat = SAMPLE_AUCUN;
        pistes[t].a_voir = false;
        synthe_sample(t, pistes[t].fichier[0] ? &SILENCE : NULL);
    }
    trier();
    for (int t = 0; t < NB_PISTES; t++)
    {
        if (!(masque >> t & 1) || !pistes[t].fichier[0])
            continue;
        charger(t);
        synthe_sample(t, samples_lire(t));
    }
}

static uint32_t refusees(uint32_t masque, bool lourdes)
{
    uint32_t r = 0;
    for (int t = 0; t < NB_PISTES; t++)
        if ((masque >> t & 1) && (lourdes ? pistes[t].etat == SAMPLE_LOURD : pistes[t].etat > SAMPLE_PRET))
            r |= 1u << t;
    return r;
}

uint32_t samples_accorder(const projet_t *p)
{
    const uint32_t toutes = (1u << NB_PISTES) - 1;
    uint32_t masque = 0;
    for (int t = 0; t < NB_PISTES; t++)
        if (pistes[t].a_voir || strcmp(pistes[t].fichier, p->samples[t]))
            masque |= 1u << t;
    if (!masque)
        return 0;
    // Un refus faute de place se réessaie dès que quelque chose change (il ne se
    // redit pas).
    const uint32_t deja_dites = refusees(toutes & ~masque, true);
    masque |= deja_dites;
    reprendre(masque, p);
    bool restaient = false;         // des samples que rien n'a changés
    for (int t = 0; t < NB_PISTES; t++)
        restaient |= !(masque >> t & 1) && pistes[t].etat == SAMPLE_PRET;
    if (refusees(masque, true) && restaient)
    {
        // Pas de place à côté de ce qui était déjà là : tout se relit, dans
        // l'ordre des pistes, sur une mémoire vide et d'un seul tenant.
        samples_oublier();
        masque = toutes;
        reprendre(masque, p);
    }
    return refusees(masque, false) & ~deja_dites;
}

void samples_oublier(void)
{
    for (int t = 0; t < NB_PISTES; t++)
    {
        if (pistes[t].etat == SAMPLE_PRET)
            synthe_sample(t, &SILENCE);
        pistes[t].etat = SAMPLE_AUCUN;
        pistes[t].a_voir = true;
    }
    trier();
}

int samples_etat(int piste)
{
    return pistes[borner(piste, 0, NB_PISTES - 1)].etat;
}

const sample_t *samples_lire(int piste)
{
    piste = borner(piste, 0, NB_PISTES - 1);
    return pistes[piste].etat == SAMPLE_PRET ? &charges[pistes[piste].charge].sample : NULL;
}

uint32_t samples_poids(void)
{
    uint32_t n = 0;
    for (int c = 0; c < NB_PISTES; c++)
        n += charges[c].octets;
    return n;
}

uint32_t samples_reste(int piste)
{
    uint32_t pris = 0;
    for (int c = 0; c < NB_PISTES; c++)
        for (int t = 0; t < NB_PISTES; t++)
            if (t != piste && pistes[t].etat == SAMPLE_PRET && pistes[t].charge == c)
            {
                pris += charges[c].octets;      // une fois, même joué par deux pistes
                break;
            }
    return SAMPLES_OCTETS_MAX - pris;
}
