// TakoTakt DS : horloge, son et mesure du processeur.

#include <nds.h>
#include <maxmod9.h>

#include "../coeur/sequenceur.h"
#include "horloge_calcul.h"
#include "plateforme.h"

// TIMER1 compte à la fréquence du bus (33,5 MHz, 30 ns) et repart toutes
// les millisecondes (il réveille la boucle) ; TIMER2, en cascade, compte ces
// millisecondes. TIMER3 n'est pas à nous : le Wi-Fi (lwIP de dswifi) le
// reprogramme pour son propre compteur dès qu'il démarre. L'horloge s'y
// appuyait : allumer le Wi-Fi la faisait sauter de 128 s à chaque
// milliseconde, et la session MIDI réseau avec elle.
#define TOPS_PAR_SECONDE BUS_CLOCK
#define RECHARGE ((uint16_t)TIMER_FREQ(1000))

// Le flux de maxmod (mmStreamOpen) compte ses trames sur TIMER0, divisé par
// 1024, et les fait jouer toutes les (0x2000000 / fréquence demandée, pair)
// tops du bus : 1024 à 32 768 Hz. D'où les vraies trames de commun.h.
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

// Les millisecondes de TIMER2 font le tour en 65 s : l'heure longue les
// suit, à condition d'être lue au moins une fois par minute (la boucle le
// fait chaque milliseconde).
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

// Le flux du son : quand chaque trame sera entendue (voir horloge_calcul.h).
static flux_t flux;
static uint64_t sorties;        // moteur_trames_sorties(), sur 64 bits

uint64_t audio_heure_trame(uint32_t trame)
{
    int32_t d = (int32_t)(trame - (uint32_t)sorties);
    uint64_t tops = flux_heure(&flux, sorties + (uint64_t)(int64_t)d, TOPS_PAR_TRAME);
    return tops * 10000u / TOPS_PAR_SECONDE;
}

uint64_t audio_tops_trame(uint32_t trame)
{
    int32_t d = (int32_t)(trame - (uint32_t)sorties);
    return flux_heure(&flux, sorties + (uint64_t)(int64_t)d, TOPS_PAR_TRAME);
}

bool audio_trame_tops(uint64_t tops, uint32_t *trame)
{
    uint64_t n;
    if (!flux_trame(&flux, tops, TOPS_PAR_TRAME, &n))
        return false;
    *trame = (uint32_t)n;
    return true;
}

bool audio_trame_heure(uint64_t heure, uint32_t *trame)
{
    uint64_t n;
    if (!flux_trame(&flux, heure * TOPS_PAR_SECONDE / 10000u, TOPS_PAR_TRAME, &n))
        return false;
    *trame = (uint32_t)n;
    return true;
}

uint64_t horloge_100us(void)
{
    return horloge_longue() * 10000u / TOPS_PAR_SECONDE;
}

uint32_t horloge_ms(void)
{
    return (uint32_t)(horloge_longue() * 1000u / TOPS_PAR_SECONDE);
}

// Mesure du processeur : chaque poste additionne ses tops sur une fenêtre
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
    synthe_garde_fou((int)part[CHARGE_LIBRE], (int)part[CHARGE_SON], decrochages != decrochages_vus);
    decrochages_vus = decrochages;
}

// Son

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
    moteur_rendre((int16_t *)dest, (int)longueur);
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
    uint64_t t = horloge_longue();
    uint64_t avant = sorties;
    mmStreamUpdate();
    sorties += (uint32_t)(moteur_trames_sorties() - (uint32_t)sorties);
    flux_mesurer(&flux, t, avant, (uint32_t)(sorties - avant), TAMPON_SON, TOPS_PAR_TRAME);
    charge_fenetre();
}
