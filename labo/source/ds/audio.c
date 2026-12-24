// TakoTakt Lab : l'horloge, le son et la mesure du processeur, sur la DS.
//
// Repris de source/ds/horloge_audio.c de TakoTakt DS (mêmes noms, ceux de
// ds/plateforme.h : sur le Mac, essais/faux_ds.c les remplace) : TIMER1 compte
// à la fréquence du bus et réveille la boucle chaque milliseconde, TIMER2 les
// compte ; le son est un flux maxmod en mode manuel, rempli dans la boucle
// principale par labo_rendre, jamais dans une interruption. Il sort à
// HORLOGE_BUS / TOPS_PAR_TRAME (32 728,5 Hz), pas à FREQ_ECH.
//
// Le Lab n'a ni Wi-Fi ni séquenceur : pas d'heure des trames ici.

#include <nds.h>
#include <maxmod9.h>

#include "coeur/synthe.h"
#include "ds/horloge_calcul.h"
#include "ds/plateforme.h"
#include "moteur/moteur.h"

#define TOPS_PAR_SECONDE BUS_CLOCK
#define RECHARGE ((uint16_t)TIMER_FREQ(1000))

_Static_assert(BUS_CLOCK == HORLOGE_BUS, "l'horloge du bus");
_Static_assert(((0x2000000 / FREQ_ECH) & ~1) == TOPS_PAR_TRAME, "la trame du flux de maxmod");

void horloge_init(void (*milliseconde)(void))
{
    TIMER_CR(1) = 0;
    TIMER_CR(2) = 0;
    TIMER_DATA(2) = 0;
    TIMER_CR(2) = TIMER_ENABLE | TIMER_CASCADE;
    timerStart(1, ClockDivider_1, RECHARGE, milliseconde);
}

uint32_t horloge_frequence(void)
{
    return TOPS_PAR_SECONDE;
}

// Les millisecondes de TIMER2 font le tour en 65 s : l'heure longue les suit,
// à condition d'être lue au moins une fois par minute (la boucle le fait
// chaque milliseconde).
static uint64_t horloge_longue(void)
{
    static horloge_etat_t etat;
    int ancien = enterCriticalSection();
    uint16_t a, b, c;
    do
    {
        a = TIMER_DATA(2);
        b = TIMER_DATA(1);
        c = TIMER_DATA(2);
    } while (a != c);
    uint64_t r = horloge_etendre(&etat, a, b, RECHARGE);
    leaveCriticalSection(ancien);
    return r;
}

uint32_t horloge_tops(void)
{
    return (uint32_t)horloge_longue();
}

uint64_t horloge_tops64(void)
{
    return horloge_longue();
}

uint64_t horloge_100us(void)
{
    return horloge_longue() * 10000u / TOPS_PAR_SECONDE;
}

uint32_t horloge_ms(void)
{
    return (uint32_t)(horloge_longue() * 1000u / TOPS_PAR_SECONDE);
}

// La mesure du processeur : chaque poste additionne ses tops sur une fenêtre
// d'une demi-seconde, puis la part de chacun est figée pour l'affichage.

static uint32_t cumul[NB_CHARGES], part[NB_CHARGES];
static uint32_t fenetre_debut;
static uint32_t decrochages, appels;
static uint32_t son_total;      // tous les tops du son, sans remise à zéro
static uint32_t decrochage_ms;  // l'heure du dernier décrochage

#define TAMPON_SON 1024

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

uint32_t audio_tops_son(void)
{
    return son_total;
}

uint32_t audio_decrochages(void)
{
    return decrochages;
}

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
    // Le garde-fou du processeur : les voix du synthé suivent le temps libre.
    static uint32_t decrochages_vus;
    labo_garde_fou((int)part[CHARGE_LIBRE], (int)part[CHARGE_ECRAN], (int)part[CHARGE_SON], decrochages != decrochages_vus);
    decrochages_vus = decrochages;
}

// Le son

static mm_word remplir(mm_word longueur, mm_addr dest, mm_stream_formats format)
{
    (void)format;
    uint32_t t0 = horloge_tops();
    // Le flux est rempli chaque milliseconde (une trentaine de trames) : s'il
    // en demande presque tout le tampon, c'est qu'il s'est vidé.
    if (++appels > 8 && longueur >= TAMPON_SON * 3 / 4)
    {
        decrochages++;
        decrochage_ms = horloge_ms();
    }
    labo_rendre((int16_t *)dest, (int)longueur);
    uint32_t d = horloge_tops() - t0;
    cumul[CHARGE_SON] += d;
    son_total += d;
    return longueur;
}

void audio_init(void)
{
    mmInitNoSoundbank();

    mm_stream flux =
    {
        .sampling_rate = FREQ_ECH,
        .buffer_length = TAMPON_SON,    // 31 ms
        .callback = remplir,
        .format = MM_STREAM_16BIT_STEREO,
        .timer = MM_TIMER0,
        .manual = true,
    };
    mmStreamOpen(&flux);
    fenetre_debut = horloge_tops();
}

void audio_tache(void)
{
    mmStreamUpdate();
    charge_fenetre();
}
