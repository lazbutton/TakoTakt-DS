// TakoTakt DS sur l'iPhone : l'horloge, le son et la mesure du processeur
// (source/ds/horloge_audio.c, sans TIMER ni maxmod).
//
// L'horloge compte en tops du bus de la DS (33,5 MHz), tirés de celle de
// l'iPhone (mach_absolute_time). Le son : la boucle remplit un anneau à
// 32 728,5 trames par seconde par moteur_rendre, comme le flux de maxmod ;
// le fil du son de l'iPhone le vide (tako_son) et AVAudioEngine le passe à
// la fréquence de la sortie. Les trames n'attendent jamais plus que l'anneau
// et la sortie : rien ne dérive, rien ne se jette.

#include <mach/mach_time.h>
#include <stdatomic.h>
#include <string.h>

#include "../../source/coeur/sequenceur.h"
#include "../../source/coeur/synthe.h"
#include "../../source/ds/horloge_calcul.h"
#include "../../source/ds/plateforme.h"
#include "Pont.h"
#include "console.h"

#define TOPS_PAR_SECONDE HORLOGE_BUS

// Horloge

static mach_timebase_info_data_t base;
static uint64_t depart;         // mach_absolute_time() au démarrage

void horloge_init(void (*milliseconde)(void))
{
    (void)milliseconde;
    mach_timebase_info(&base);
    depart = mach_absolute_time();
}

uint32_t horloge_frequence(void)
{
    return TOPS_PAR_SECONDE;
}

uint64_t horloge_tops64(void)
{
    if (!base.denom)
        return 0;
    uint64_t ns = (mach_absolute_time() - depart) * base.numer / base.denom;
    return ns / 1000000000u * TOPS_PAR_SECONDE + ns % 1000000000u * TOPS_PAR_SECONDE / 1000000000u;
}

uint32_t horloge_tops(void)
{
    return (uint32_t)horloge_tops64();
}

uint64_t horloge_100us(void)
{
    return horloge_tops64() * 10000u / TOPS_PAR_SECONDE;
}

uint32_t horloge_ms(void)
{
    return (uint32_t)(horloge_tops64() * 1000u / TOPS_PAR_SECONDE);
}

void horloge_dormir(uint64_t tops)
{
    if (!base.numer)
        return;
    uint64_t ns = tops / TOPS_PAR_SECONDE * 1000000000u + tops % TOPS_PAR_SECONDE * 1000000000u / TOPS_PAR_SECONDE;
    mach_wait_until(depart + ns * base.denom / base.numer);
}

// L'anneau du son : la boucle écrit, le fil du son lit. Chacun n'avance que
// son propre compte (en trames, depuis le départ).

#define TAMPON_SON 1024         // trames d'avance au moins (31 ms), comme la DS
#define ANNEAU 8192             // sa place (une puissance de 2)

static int16_t anneau[ANNEAU * 2];
static _Atomic uint32_t ecrites, lues;
static _Atomic uint32_t demande_max;    // le plus gros appel du fil du son (remis à 0 par la boucle)
static _Atomic uint32_t manquees;       // trames qu'il n'a pas trouvées
static _Atomic bool premier_son;        // l'anneau a été rempli une fois
static _Atomic uint32_t latence;        // trames de la sortie, après l'anneau
static _Atomic uint32_t avance_voulue;  // l'avance demandée par la coque (l'app derrière)

static uint32_t trames_de(double secondes)
{
    return secondes > 0 && secondes < 1 ? (uint32_t)(secondes * TAKO_FREQ + 0.5) : 0;
}

void tako_latence(double secondes)
{
    atomic_store(&latence, trames_de(secondes));
}

void tako_avance(double secondes)
{
    atomic_store(&avance_voulue, trames_de(secondes));
}

void tako_son(float *gauche, float *droite, int trames)
{
    if (trames <= 0)
        return;
    uint32_t n = (uint32_t)trames;
    if (n > atomic_load_explicit(&demande_max, memory_order_relaxed))
        atomic_store_explicit(&demande_max, n, memory_order_relaxed);
    uint32_t r = atomic_load_explicit(&lues, memory_order_relaxed);
    uint32_t dispo = atomic_load_explicit(&ecrites, memory_order_acquire) - r;
    uint32_t k = n < dispo ? n : dispo;
    for (uint32_t i = 0; i < k; i++)
    {
        const int16_t *s = &anneau[((r + i) & (ANNEAU - 1)) * 2];
        gauche[i] = s[0] * (1.0f / 32768.0f);
        droite[i] = s[1] * (1.0f / 32768.0f);
    }
    for (uint32_t i = k; i < n; i++)
        gauche[i] = droite[i] = 0;
    atomic_store_explicit(&lues, r + k, memory_order_release);
    if (k < n && atomic_load_explicit(&premier_son, memory_order_relaxed))
        atomic_fetch_add_explicit(&manquees, n - k, memory_order_relaxed);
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

// Mesure du processeur : chaque poste additionne ses tops sur une demi-
// seconde, puis la part de chacun est figée pour l'affichage.

static uint32_t cumul[NB_CHARGES], part[NB_CHARGES];
static uint32_t fenetre_debut;
static uint32_t decrochages, manquees_vues;
static uint32_t son_total;      // tous les tops du son, sans remise à zéro
static uint32_t decrochage_ms;  // l'heure du dernier décrochage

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

static void remplir(uint32_t n)
{
    uint32_t t0 = horloge_tops();
    uint32_t w = atomic_load_explicit(&ecrites, memory_order_relaxed);
    uint32_t i = w & (ANNEAU - 1);
    uint32_t a = n < ANNEAU - i ? n : ANNEAU - i;
    moteur_rendre(&anneau[i * 2], (int)a);
    if (n > a)
        moteur_rendre(&anneau[0], (int)(n - a));
    atomic_store_explicit(&ecrites, w + n, memory_order_release);
    uint32_t d = horloge_tops() - t0;
    cumul[CHARGE_SON] += d;
    son_total += d;
}

void audio_init(void)
{
    fenetre_debut = horloge_tops();
}

// L'avance de l'anneau : deux fois le plus gros appel du fil du son des deux
// dernières secondes (l'écran verrouillé, iOS en fait de bien plus gros), et
// ce que la coque demande quand l'app passe derrière (avant que les gros
// appels n'arrivent) ; jamais moins que celle de la DS. Revenus aux petits
// appels, elle redescend.
static uint32_t avance(void)
{
    static uint32_t demande, fenetre;
    uint32_t lue = atomic_load_explicit(&demande_max, memory_order_relaxed);
    if (lue > demande)
        demande = lue;
    if (horloge_tops() - fenetre >= 2 * TOPS_PAR_SECONDE)
    {
        fenetre = horloge_tops();
        demande = atomic_exchange_explicit(&demande_max, 0, memory_order_relaxed);
    }
    uint32_t a = 2 * demande + BLOC, voulue = atomic_load(&avance_voulue);
    if (a < voulue)
        a = voulue;
    return a < TAMPON_SON ? TAMPON_SON : a;
}

// Comme mmStreamUpdate : remplit l'anneau jusqu'à son avance. Un appel du fil
// du son qui n'a pas trouvé toutes ses trames est un décrochage.
void audio_tache(void)
{
    uint64_t t = horloge_tops64();
    uint64_t avant = sorties;
    uint32_t attente = atomic_load_explicit(&ecrites, memory_order_relaxed) -
                       atomic_load_explicit(&lues, memory_order_acquire);
    uint32_t cible = avance();
    if (cible > ANNEAU - BLOC)
        cible = ANNEAU - BLOC;
    uint32_t rempli = attente < cible ? cible - attente : 0;
    if (rempli)
    {
        remplir(rempli);
        atomic_store_explicit(&premier_son, true, memory_order_relaxed);
    }
    sorties += (uint32_t)(moteur_trames_sorties() - (uint32_t)sorties);
    // Devant les trames nouvelles : celles de l'anneau, puis la sortie.
    flux_mesurer(&flux, t, avant, rempli, attente + atomic_load(&latence) + rempli, TOPS_PAR_TRAME);
    uint32_t m = atomic_load_explicit(&manquees, memory_order_relaxed);
    if (m != manquees_vues)
    {
        manquees_vues = m;
        decrochages++;
        decrochage_ms = horloge_ms();
    }
    charge_fenetre();
}
