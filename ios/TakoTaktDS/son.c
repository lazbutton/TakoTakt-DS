// TakoTakt DS sur l'iPhone : l'horloge, le son et la mesure du processeur
// (source/ds/horloge_audio.c, sans TIMER ni maxmod).
//
// L'horloge compte en tops du bus de la DS (33,5 MHz), tirés de celle de
// l'iPhone (mach_absolute_time). Le son : la boucle remplit un anneau à
// 32 728,5 trames par seconde par moteur_rendre, comme le flux de maxmod ;
// le fil du son de l'iPhone le vide (tako_son) et AVAudioEngine le passe à
// la fréquence de la sortie. Les trames n'attendent jamais plus que l'anneau
// et la sortie : rien ne dérive, rien ne se jette.
//
// L'heure de chaque trame vient de la sortie : à chaque appel, le fil du son
// note quelle trame part et quand (l'ancre). Elle s'entend ensuite après le
// retard de la sortie (tako_latence) : c'est l'heure du MIDI envoyé au Mac,
// et celle de l'iPhone quand il mène un ensemble. Quand il suit un chef,
// l'ensemble compte autrement (audio_tops_trame_suivi, plus bas).
//
// Le Lab compile ce fichier pour lui (ios/TakoTaktLab/son_lab.c, avec LABO) :
// la même horloge, un anneau à lui que remplit labo_rendre, son garde-fou ;
// pas d'heure des trames (il n'a ni réseau ni séquenceur).

#include <mach/mach_time.h>
#include <stdatomic.h>
#include <string.h>

#if LABO
#include "coeur/synthe.h"
#include "ds/plateforme.h"
#include "moteur/moteur.h"
#else
#include "../../source/coeur/sequenceur.h"
#include "../../source/coeur/synthe.h"
#include "../../source/ds/plateforme.h"
#include "../../source/ds/rendu_projet.h"
#endif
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
#define TAMPON_RENDU 4096       // et 125 ms pendant qu'un projet se rend (rendu_projet.h)
#define ANNEAU 8192             // sa place (une puissance de 2)

static int16_t anneau[ANNEAU * 2];
static _Atomic uint32_t ecrites, lues;
static _Atomic uint32_t demande_max;    // le plus gros appel du fil du son (remis à 0 par la boucle)
static _Atomic uint32_t manquees;       // trames qu'il n'a pas trouvées
static _Atomic bool premier_son;        // l'anneau a été rempli une fois
#if !LABO
static _Atomic uint32_t latence;        // trames de la sortie, après l'anneau
#endif
static _Atomic uint32_t avance_voulue;  // l'avance demandée par la coque (l'app derrière)
static _Atomic int64_t ancre_sortie;    // le fil du son : l'heure où serait partie la trame 0 (tops)
static _Atomic uint32_t ancres_sortie;  // combien il en a notées

static uint32_t trames_de(double secondes)
{
    return secondes > 0 && secondes < 1 ? (uint32_t)(secondes * TAKO_FREQ + 0.5) : 0;
}

#if !LABO
void tako_latence(double secondes)
{
    atomic_store(&latence, trames_de(secondes));
}
#endif

void tako_avance(double secondes)
{
    atomic_store(&avance_voulue, trames_de(secondes));
}

void tako_son(float *gauche, float *droite, int trames)
{
    static uint64_t parties;    // les trames parties de l'anneau, sur 64 bits (ce fil seul)
    if (trames <= 0)
        return;
    uint32_t n = (uint32_t)trames;
    if (n > atomic_load_explicit(&demande_max, memory_order_relaxed))
        atomic_store_explicit(&demande_max, n, memory_order_relaxed);
    // L'ancre : la trame « parties » part maintenant (une fois l'anneau
    // rempli, l'horloge de la boucle est prête).
    if (atomic_load_explicit(&premier_son, memory_order_acquire))
    {
        int64_t a = (int64_t)horloge_tops64() - (int64_t)(parties * TOPS_PAR_TRAME);
        atomic_store_explicit(&ancre_sortie, a, memory_order_relaxed);
        atomic_fetch_add_explicit(&ancres_sortie, 1, memory_order_release);
    }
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
    parties += k;
    atomic_store_explicit(&lues, r + k, memory_order_release);
    if (k < n && atomic_load_explicit(&premier_son, memory_order_relaxed))
        atomic_fetch_add_explicit(&manquees, n - k, memory_order_relaxed);
}

#if !LABO

// L'ancre lue par la boucle, lissée : la trame f part à ancre + f × T. Un
// trou de la sortie (un décrochage) la décale d'autant : les trames d'après
// partent plus tard.
static int64_t ancre;
static bool ancre_connue;
static uint64_t sorties;        // moteur_trames_sorties(), sur 64 bits

static void ancre_lire(void)
{
    static uint32_t vues;
    uint32_t n = atomic_load_explicit(&ancres_sortie, memory_order_acquire);
    if (n == vues)
        return;
    vues = n;
    int64_t a = atomic_load_explicit(&ancre_sortie, memory_order_relaxed);
    if (!ancre_connue)
        ancre = a;
    else
        ancre += (a - ancre) / 8;
    ancre_connue = true;
}

static int64_t etendre(uint32_t trame)
{
    return (int64_t)sorties + (int32_t)(trame - (uint32_t)sorties);
}

uint64_t audio_tops_trame(uint32_t trame)
{
    return (uint64_t)(ancre + (etendre(trame) + atomic_load(&latence)) * (int64_t)TOPS_PAR_TRAME);
}

bool audio_trame_tops(uint64_t tops, uint32_t *trame)
{
    int64_t f = ((int64_t)tops - ancre) / (int64_t)TOPS_PAR_TRAME - atomic_load(&latence);
    if (!ancre_connue || f < 0)
        return false;
    *trame = (uint32_t)f;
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

// L'ensemble, quand l'iPhone suit un chef (membre ou miroir). Comme sur une
// DS, une trame y compte pour entendue 31 ms après son calcul, et même un
// peu avant (la marge du réseau) ; le retard de la sortie de l'iPhone n'y
// entre pas. Le calcul a au plus avance_suivi trames d'avance sur la sortie
// (l'anneau, et un appel du fil du son) : la trame f se calcule au plus tôt
// quand la trame f − avance_suivi part. Une décision du chef, envoyée 62 ms
// avant qu'il calcule la trame de son heure, arrive donc avant que l'iPhone
// calcule la sienne, même avec 50 ms de plus sur le réseau, quel que soit le
// retard de la sortie (un casque Bluetooth, l'écran verrouillé) : aucune
// note ne se perd, et l'iPhone sonne d'autant après la DS. Avec le vrai
// retard, les décisions arrivaient trop tard et le miroir les jetait.

#define MARGE_SUIVI TRAMES_MS(50)

static uint32_t avance_suivi = TAMPON_SON;

uint64_t audio_tops_trame_suivi(uint32_t trame)
{
    int64_t f = etendre(trame) - (int64_t)avance_suivi + TAMPON_SON - (int64_t)MARGE_SUIVI;
    return (uint64_t)(ancre + f * (int64_t)TOPS_PAR_TRAME);
}

bool audio_trame_tops_suivi(uint64_t tops, uint32_t *trame)
{
    int64_t f = ((int64_t)tops - ancre) / (int64_t)TOPS_PAR_TRAME + avance_suivi - TAMPON_SON + MARGE_SUIVI;
    if (!ancre_connue || f < 0)
        return false;
    *trame = (uint32_t)f;
    return true;
}

#endif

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
#if LABO
    labo_garde_fou((int)part[CHARGE_LIBRE], (int)part[CHARGE_ECRAN], (int)part[CHARGE_SON],
                   decrochages != decrochages_vus);
#else
    synthe_garde_fou((int)part[CHARGE_LIBRE], (int)part[CHARGE_SON], decrochages != decrochages_vus);
#endif
    decrochages_vus = decrochages;
}

// Son

#if LABO
#define moteur_rendre labo_rendre
#else
// Un projet se rend sans s'entendre (rendu_projet.h) : le direct continue, muet
// (synthe_muet : presque rien à calculer). Ses trames, ses décisions et son MIDI
// gardent leur heure, l'anneau reste plein. Le premier remplissage s'éteint en
// fondu ; le son revenu repart du silence. Le muet se pose et s'ôte autour du
// calcul : l'interface tient le sien (« Son ici ») à chaque image.
static bool tu;

static void eteindre(uint32_t w, uint32_t n)
{
    for (uint32_t k = 0; k < n; k++)
    {
        int16_t *s = &anneau[((w + k) & (ANNEAU - 1)) * 2];
        int32_t g = (int32_t)((n - k) * 32768 / n);
        s[0] = (int16_t)(s[0] * g / 32768);
        s[1] = (int16_t)(s[1] * g / 32768);
    }
}
#endif

static void remplir(uint32_t n)
{
    uint32_t t0 = horloge_tops();
    uint32_t w = atomic_load_explicit(&ecrites, memory_order_relaxed);
    uint32_t i = w & (ANNEAU - 1);
    uint32_t a = n < ANNEAU - i ? n : ANNEAU - i;
#if !LABO
    const bool rendu = rendu_projet_en_cours(), muet = synthe_est_muet();
    tu = tu && rendu;
    if (tu)
        synthe_muet(true);
#endif
    moteur_rendre(&anneau[i * 2], (int)a);
    if (n > a)
        moteur_rendre(&anneau[0], (int)(n - a));
#if !LABO
    if (tu)
        synthe_muet(muet);
    else if (rendu)
        eteindre(w, n);
    tu = rendu;
#endif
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
static uint32_t avance(uint32_t *demande_vue)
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
    *demande_vue = demande;
    uint32_t a = 2 * demande + BLOC, voulue = atomic_load(&avance_voulue);
    if (a < voulue)
        a = voulue;
    return a < TAMPON_SON ? TAMPON_SON : a;
}

// Comme mmStreamUpdate : remplit l'anneau jusqu'à son avance. Un appel du fil
// du son qui n'a pas trouvé toutes ses trames est un décrochage.
void audio_tache(void)
{
#if !LABO
    ancre_lire();
#endif
    uint32_t attente = atomic_load_explicit(&ecrites, memory_order_relaxed) -
                       atomic_load_explicit(&lues, memory_order_acquire);
    uint32_t demande, cible = avance(&demande);
#if !LABO
    // Pendant un rendu, qui occupe la boucle, du silence d'avance : personne
    // n'y joue. Il s'écoule ensuite de lui-même.
    if (rendu_projet_en_cours() && cible < TAMPON_RENDU)
        cible = TAMPON_RENDU;
#endif
    if (cible > ANNEAU - BLOC)
        cible = ANNEAU - BLOC;
    uint32_t rempli = attente < cible ? cible - attente : 0;
    if (rempli)
    {
        remplir(rempli);
        atomic_store_explicit(&premier_son, true, memory_order_release);
    }
#if !LABO
    sorties += (uint32_t)(moteur_trames_sorties() - (uint32_t)sorties);
    // L'avance du calcul sur la sortie, au pire : l'anneau plein, puis un
    // appel du fil du son qui en prend d'un coup. Elle monte aussitôt et ne
    // redescend que lentement (bien moins vite que la sortie ne vide
    // l'anneau) : une heure de l'ensemble ne recule jamais sur le calcul.
    uint32_t pire = cible + demande;
    if (pire >= avance_suivi)
        avance_suivi = pire;
    else
        avance_suivi -= avance_suivi - pire < 4 ? avance_suivi - pire : 4;
#else
    (void)demande;
#endif
    uint32_t m = atomic_load_explicit(&manquees, memory_order_relaxed);
    if (m != manquees_vues)
    {
        manquees_vues = m;
        decrochages++;
        decrochage_ms = horloge_ms();
    }
    charge_fenetre();
}

// Le jeu revient en scène (console.c) : le fil du son n'a rien tiré de cet
// anneau pendant l'attente, et la boucle n'a rien compté. L'ancre se reprend
// au prochain appel du fil du son, la mesure du processeur repart de zéro
// (sinon le garde-fou verrait une demi-seconde sans temps libre et ôterait
// des voix), et ce que le fil du son n'a pas trouvé en repartant n'est pas
// un décrochage.
void audio_reprise(void)
{
#if !LABO
    ancre_connue = false;
#endif
    memset(cumul, 0, sizeof(cumul));
    fenetre_debut = horloge_tops();
    manquees_vues = atomic_load_explicit(&manquees, memory_order_relaxed);
}
