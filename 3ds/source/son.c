// TakoTakt DS sur la 3DS : l'horloge, le son et la mesure du processeur
// (source/ds/horloge_audio.c, sans TIMER ni maxmod).
//
// Le son : la boucle remplit des morceaux de 160 trames par moteur_rendre et
// les donne au DSP, qui les joue à la suite, à la fréquence du flux de la DS.
// Son horloge et le compteur de la console viennent du même quartz : l'heure
// d'une trame se déduit de l'ancre, l'heure où serait partie la trame 0.
//
// Sans DSP (pas de dspfirm.cdc sur la carte), les morceaux passent à la même
// cadence sans s'entendre : le séquenceur, le MIDI et l'ensemble marchent.

#include "../../source/coeur/sequenceur.h"
#include "../../source/coeur/synthe.h"
#include "../../source/ds/plateforme.h"
#include "console.h"
#include "materiel.h"

#define TOPS_PAR_SECONDE HORLOGE_BUS
#define TOPS_MORCEAU (SON_TRAMES * (uint64_t)TOPS_PAR_TRAME)

_Static_assert(SON_TRAMES % BLOC == 0, "un morceau fait des blocs entiers");

// Horloge

void horloge_init(void (*milliseconde)(void))
{
    (void)milliseconde;
    materiel_tops();
}

uint32_t horloge_frequence(void) { return TOPS_PAR_SECONDE; }
uint64_t horloge_tops64(void) { return materiel_tops(); }
uint32_t horloge_tops(void) { return (uint32_t)materiel_tops(); }
uint64_t horloge_100us(void) { return materiel_tops() * 10000u / TOPS_PAR_SECONDE; }
uint32_t horloge_ms(void) { return (uint32_t)(materiel_tops() * 1000u / TOPS_PAR_SECONDE); }

// L'ancre. Un morceau se voit fini quand la boucle passe, jamais avant : la
// mesure n'a que du retard. Une plus tôt que l'ancre la corrige aussitôt, une
// plus tard à peine (les morceaux suivants diront si elle avait raison). Un
// trou du son la refait.

// Du morceau rendu par le DSP au haut-parleur : deux trames du DSP. Estimé,
// pas mesuré sur une console.
#define TOPS_SORTIE (2 * TOPS_MORCEAU)

static bool presente;           // le DSP joue
static uint64_t donnes, finis;  // les morceaux donnés et finis, depuis le départ
static int64_t ancre;
static bool ancre_connue;
static uint64_t debut_muet;     // sans DSP : l'heure où serait parti le morceau 0
static uint64_t sorties;        // moteur_trames_sorties(), sur 64 bits

static void ancre_mesurer(uint64_t t)
{
    int64_t a = (int64_t)t - (int64_t)(finis * TOPS_MORCEAU);
    if (!ancre_connue || a < ancre)
        ancre = a;
    else
        ancre += (a - ancre) / 256;
    ancre_connue = true;
}

uint64_t audio_tops_trame(uint32_t trame)
{
    int64_t f = (int64_t)sorties + (int32_t)(trame - (uint32_t)sorties);
    return (uint64_t)(ancre + (int64_t)TOPS_SORTIE + f * (int64_t)TOPS_PAR_TRAME);
}

bool audio_trame_tops(uint64_t tops, uint32_t *trame)
{
    int64_t d = (int64_t)tops - ancre - (int64_t)TOPS_SORTIE;
    if (!ancre_connue || d < 0)
        return false;
    *trame = (uint32_t)(d / (int64_t)TOPS_PAR_TRAME);
    return true;
}

uint64_t audio_heure_trame(uint32_t trame)
{
    return audio_tops_trame(trame) * 10000u / TOPS_PAR_SECONDE;
}

bool audio_trame_heure(uint64_t heure, uint32_t *trame)
{
    return audio_trame_tops(heure * TOPS_PAR_SECONDE / 10000u, trame);
}

// Quand la 3DS suit un chef : la vraie heure aussi. Sa sortie est aussi
// courte que celle de la DS, les décisions du chef arrivent à temps et les
// deux sonnent ensemble (l'iPhone, lui, doit tricher : son.c de ios/).
uint64_t audio_tops_trame_suivi(uint32_t trame) { return audio_tops_trame(trame); }
bool audio_trame_tops_suivi(uint64_t tops, uint32_t *trame) { return audio_trame_tops(tops, trame); }

// Mesure du processeur, comme sur la DS.

static uint32_t cumul[NB_CHARGES], part[NB_CHARGES];
static uint32_t fenetre_debut;
static uint32_t decrochages, decrochage_ms;
static uint32_t son_total;

void charge_ajouter(int quoi, uint32_t tops)
{
    if (quoi >= 0 && quoi < NB_CHARGES)
        cumul[quoi] += tops;
}

int charge(int quoi)
{
    return quoi >= 0 && quoi < NB_CHARGES ? (int)part[quoi] : 0;
}

int charge_totale(void)
{
    int libre = (int)part[CHARGE_LIBRE];
    return libre >= 100 ? 0 : 100 - libre;
}

bool audio_decrochage_recent(void)
{
    return decrochages && horloge_ms() - decrochage_ms < 3000;
}

uint32_t audio_tops_son(void) { return son_total; }
uint32_t audio_decrochages(void) { return decrochages; }

static void charge_fenetre(void)
{
    uint32_t maintenant = horloge_tops();
    uint32_t ecoule = maintenant - fenetre_debut;
    if (ecoule < TOPS_PAR_SECONDE / 2)
        return;
    for (int i = 0; i < NB_CHARGES; i++)
    {
        uint64_t p = (uint64_t)cumul[i] * 100u / ecoule;
        part[i] = p > 100 ? 100 : (uint32_t)p;
        cumul[i] = 0;
    }
    fenetre_debut = maintenant;
    static uint32_t vus;
    synthe_garde_fou((int)part[CHARGE_LIBRE], (int)part[CHARGE_SON], decrochages != vus);
    vus = decrochages;
}

// Son

void audio_init(void)
{
    presente = materiel_son_init();
    fenetre_debut = horloge_tops();
}

bool son_present(void)
{
    return presente;
}

void son_reprise(void)
{
    ancre_connue = false;
    if (!presente)
        debut_muet = materiel_tops() - finis * TOPS_MORCEAU;
    for (int i = 0; i < NB_CHARGES; i++)
        cumul[i] = 0;
    fenetre_debut = horloge_tops();
}

static bool morceau_fini(uint64_t t)
{
    if (presente)
        return materiel_son_fini((int)(finis % SON_TAMPONS));
    return t >= debut_muet + (finis + 1) * TOPS_MORCEAU;
}

void audio_tache(void)
{
    uint64_t t = materiel_tops(), avant = finis;
    while (finis < donnes && morceau_fini(t))
        finis++;
    if (finis == donnes)
    {
        // Rien n'attend : le départ, ou un trou (la suite part maintenant).
        if (donnes)
        {
            decrochages++;
            decrochage_ms = horloge_ms();
        }
        ancre_connue = false;
        debut_muet = t - finis * TOPS_MORCEAU;
    }
    else if (finis != avant)
    {
        ancre_mesurer(t);
    }
    while (donnes - finis < SON_TAMPONS)
    {
        int i = (int)(donnes % SON_TAMPONS);
        uint32_t t0 = horloge_tops();
        moteur_rendre(materiel_son_tampon(i), SON_TRAMES);
        materiel_son_jouer(i);
        donnes++;
        uint32_t d = horloge_tops() - t0;
        cumul[CHARGE_SON] += d;
        son_total += d;
    }
    sorties += (uint32_t)(moteur_trames_sorties() - (uint32_t)sorties);
    charge_fenetre();
}
