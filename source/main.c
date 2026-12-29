// TakoTakt DS : point d'entrée.
//
// La boucle se réveille toutes les millisecondes (TIMER1) et à chaque image :
// elle remplit le son, lit et écrit le réseau, et à chaque image lit les
// touches et redessine les écrans. Le son est calculé dans cette boucle (flux
// maxmod en mode manuel), jamais dans une interruption.

#ifdef MESURE
#include <malloc.h>
#endif
#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "coeur/sequenceur.h"
#include "coeur/synthe.h"
#include "ds/dessin.h"
#include "ds/plateforme.h"
#ifdef MESURE
#include "ds/samples.h"
#endif
#include "ds/ui.h"

#ifndef BANC     // make BANC=1 : le banc du moteur, ds/banc.c

static projet_t projet;
static config_t config;
static volatile bool image;

static void retour_vertical(void)
{
    image = true;
}

static void milliseconde(void)
{
}

// Pendant le dessin : remplir le son, au plus toutes les 2 ms (un appel
// plus fréquent calculerait des morceaux trop petits), et envoyer aussitôt
// ce qu'il a fait partir en MIDI (le temps passé à attendre la fin du dessin
// serait pris au Wi-Fi).
static uint32_t reseau_pendant;     // le temps du réseau pendant le dessin, en tops

static void son_si_besoin(void)
{
    static uint32_t dernier;
    uint32_t t = horloge_tops();
    if (t - dernier >= horloge_frequence() / 500)
    {
        dernier = t;
        audio_tache();
        uint32_t t0 = horloge_tops();
        reseau_envoyer_midi();
        uint32_t d = horloge_tops() - t0;
        charge_ajouter(CHARGE_RESEAU, d);
        reseau_pendant += d;
    }
}

#ifdef MESURE
// La charge, lue deux fois par seconde (charge_fenetre), va aussi au journal de
// l'émulateur : cinq secondes pour se poser, puis vingt mesurées
// (outils/mesurer.sh le lit). Et la mémoire qui reste, le Wi-Fi allumé ou non.
#if MESURE != 5
static uint32_t memoire_libre(void)
{
    struct mallinfo m = mallinfo();
    return (uint32_t)(getHeapLimit() - getHeapEnd()) + (uint32_t)m.fordblks;
}
#endif

#if MESURE == 5 || MESURE == 6
#define EN_ROUTE (MESURE == 5 ? ATELIER_ENVOIE : ATELIER_ARRIVE)
#if MESURE == 6
// Ce que la DS lit sur sa carte : avant, et une fois le morceau rangé.
static void dire_la_carte(void)
{
    static fiche_projet_t projets[64];
    static fiche_lab_t sons[32];
    const int np = stockage_lister(projets, 64, NULL), ns = stockage_lister_sons(sons, 32, NULL);
    for (int i = 0; i < np; i++)
        fprintf(stderr, "Carte : projet %s\n", projets[i].fichier);
    for (int i = 0; i < ns; i++)
        fprintf(stderr, "Carte : son %s\n", sons[i].fichier);
}
#endif
// L'envoi à l'Atelier, ou ce qui en vient : la charge pendant que les morceaux passent.
static void mesurer(void)
{
    static int avant = -1;
    static uint32_t vue, n, somme[NB_CHARGES], pire, decr, debut, fini;
    int pour_cent;
    const int e = atelier_etat(&pour_cent);
    const uint32_t ms = horloge_ms();
    if (e != avant)
    {
        const uint32_t ip = reseau_ip();
        fprintf(stderr, "Envoi : etat %d a %u ms ; la DS est a %u.%u.%u.%u\n", e, (unsigned)ms, (unsigned)(ip & 255),
                (unsigned)(ip >> 8 & 255), (unsigned)(ip >> 16 & 255), (unsigned)(ip >> 24));
        if (e == EN_ROUTE)
        {
            debut = ms;
            decr = audio_decrochages();
        }
        if (avant == EN_ROUTE)
            fprintf(stderr, "Mesure %d : %u ms ; son %u, ecran %u, reseau %u, libre %u ; au pire %u ; %u decrochages\n",
                    MESURE, (unsigned)(ms - debut), (unsigned)(somme[CHARGE_SON] / (n + !n)),
                    (unsigned)(somme[CHARGE_ECRAN] / (n + !n)), (unsigned)(somme[CHARGE_RESEAU] / (n + !n)),
                    (unsigned)(somme[CHARGE_LIBRE] / (n + !n)), (unsigned)pire, (unsigned)(audio_decrochages() - decr));
#if MESURE == 6
        fprintf(stderr, "Memoire : %u octets libres ; la lecture %d\n", (unsigned)memoire_libre(), seq_joue());
        if (!atelier_occupe())
            dire_la_carte();
#endif
        if (!atelier_occupe())
            fini = ms;
        avant = e;
    }
    // Un instant après : ce que l'Atelier doit entendre de la fin part encore.
    if (fini && ms - fini > 700)
    {
        fini = 0;
        fprintf(stderr, "Fini.\n");
    }
    if (e != EN_ROUTE || ms - debut < 1000 || ms - vue < 500)
        return;
    vue = ms;
    n++;
    for (int i = 0; i < NB_CHARGES; i++)
        somme[i] += (uint32_t)charge(i);
    pire = (uint32_t)charge_totale() > pire ? (uint32_t)charge_totale() : pire;
}
#else
static void mesurer(void)
{
    static uint32_t vue, n, somme[NB_CHARGES], pire, decr, son0;
    static uint64_t t0;
    static int voix = NB_VOIX_MAX;
    uint32_t ms = horloge_ms();
    if (n > 50 || ms - vue < 500)
        return;
    vue = ms;
    if (n == 10)
    {
        decr = audio_decrochages();
        son0 = audio_tops_son();
        t0 = horloge_tops64();
    }
    if (n++ < 10)
        return;
    for (int i = 0; i < NB_CHARGES; i++)
        somme[i] += (uint32_t)charge(i);
    pire = (uint32_t)charge_totale() > pire ? (uint32_t)charge_totale() : pire;
    voix = synthe_voix_permises() < voix ? synthe_voix_permises() : voix;
    if (n < 51)
        return;
    struct mallinfo m = mallinfo();
    uint32_t reste = memoire_libre();
    // Le son au centième : le reste vient de l'écran, au pour cent entier.
    unsigned son = (unsigned)((uint64_t)(audio_tops_son() - son0) * 10000 / (horloge_tops64() - t0));
#define DIXIEMES(i) (unsigned)(somme[i] * 10 / 41 / 10), (unsigned)(somme[i] * 10 / 41 % 10)
    // Sans « % » : melonDS y chercherait une variable.
    fprintf(stderr, "Mesure %d : son %u,%02u, ecran %u,%u, reseau %u,%u, libre %u,%u ; au pire %u ; "
            "%d voix permises au moins, %u decrochages\n", MESURE, son / 100, son % 100, DIXIEMES(CHARGE_ECRAN),
            DIXIEMES(CHARGE_RESEAU), DIXIEMES(CHARGE_LIBRE), (unsigned)pire, voix,
            (unsigned)(audio_decrochages() - decr));
#if MESURE == 4
    fprintf(stderr, "Projet : %s ; samples : %u octets ; etats", projet.nom, (unsigned)samples_poids());
    for (int i = 0; i < SAMPLES_DEMANDES; i++)
        fprintf(stderr, " %d", samples_etat(i));
    fprintf(stderr, "\n");
#endif
    fprintf(stderr, "Memoire : %u octets pris, %u libres ; Wi-Fi : %s\nFini.\n", (unsigned)m.uordblks,
            (unsigned)reste, reseau_texte());
}
#endif
#endif

#ifdef ESSAI_SAUTS
// make SAUTS=1 : passer au Lab tout seul, comme le bouton de Réglages › Écran, dès
// que le Wi-Fi est connecté (celui de melonDS ; dix secondes au plus) : la radio en
// marche est ce que l'ARM7 a de plus à laisser. outils/sauts.sh compte les allers et
// retours.
static void sauter(void)
{
    static int images;
    if (++images == 1)
    {
        config.wifi = 2;
        strcpy(config.ssid, "melonAP");
        config.automatique = config.wifi_fixe = 1;
    }
    if (images < 60 || images > 600 || (images < 600 && reseau_etat() != WIFI_CONNECTE))
        return;
    images = 601;
    consoleDebugInit(DebugDevice_NOCASH);
    fprintf(stderr, "TakoTakt DS : projet %s, tempo %u, Wi-Fi : %s\n", projet.nom, (unsigned)projet.tempo,
            reseau_texte());
    projet.tempo++;       // retouché, pas enregistré : à retrouver au retour
    ui_autre_jeu();
}
#endif

int main(int argc, char **argv)
{
    (void)argc;
    (void)argv;
    defaultExceptionHandler();

    dessin_init();
    horloge_init(milliseconde);
    synthe_init();

    config_defaut(&config);
    projet_defaut(&projet);
    if (stockage_init())
    {
        config_lire(&config);
        if (config.fichier[0] && !stockage_charger(config.fichier, &projet))
            config.fichier[0] = 0;  // effacé, ou illisible : on repart de la démo
        // De retour du Lab : le projet comme on l'a laissé, enregistré ou non.
        stockage_reprise(&projet);
    }
    synthe_casque((casque_t)config.sortie_jack);
#ifdef MESURE
    // make MESURE=1 : la démo en un seul instrument, le plus de voix possible,
    // lancée tout de suite (mesure du processeur dans l'émulateur) ; MESURE=3 :
    // la démo sans son ici (ui.c, son_ailleurs) ; MESURE=4 : le projet en cours
    // de la carte, tel quel (CARTE=… outils/mesurer.sh : la carte d'un iPhone) ;
    // MESURE=5 : le même, envoyé à l'Atelier par le Wi-Fi de melonDS, qui voit
    // ce Mac à 10.64.0.1 ; MESURE=6 : elle en attend un de lui, et dit sa carte.
#if MESURE == 5 || MESURE == 6
    config.wifi = 2;
    strcpy(config.ssid, "melonAP");
    memcpy(config.ip, (const uint8_t[4]){ 10, 64, 0, 1 }, 4);
#elif MESURE != 4
    projet_defaut(&projet);
#endif
#if MESURE == 1
    projet.solo = 1;
    projet.pistes[0].patch = PREREGLAGES[prereglage_nomme("Super scie")].patch;
#endif
#endif

    seq_init(&projet);
    ensemble_init(&projet);
    ui_init(&projet, &config);
    audio_init();
#ifdef MESURE
    seq_lecture();
    consoleDebugInit(DebugDevice_NOCASH);
#if MESURE == 5
    atelier_envoyer(&projet, &config);
#elif MESURE == 6
    dire_la_carte();
    atelier_recevoir(&config);
#endif
#endif

    // Le Wi-Fi et la session : ui_tache les allume quand le projet se sert du
    // MIDI (ou toujours, si la config le demande), et les met en veille sinon.

    ui_entre_deux = son_si_besoin;
    dessin_pause = son_si_besoin;
    // Un son de batterie recalculé (quelques ms) : le flux reste rempli.
    synthe_attente = son_si_besoin;
    irqSet(IRQ_VBLANK, retour_vertical);
    irqEnable(IRQ_VBLANK);

    uint32_t numero = 0;
    while (1)
    {
        // Le temps passé à attendre est le temps libre ; le reste est mesuré
        // par poste (le son l'est dans son rappel, horloge_audio.c).
        uint32_t t0 = horloge_tops();
        swiIntrWait(1, IRQ_VBLANK | IRQ_TIMER1);
        charge_ajouter(CHARGE_LIBRE, horloge_tops() - t0);
        audio_tache();

        t0 = horloge_tops();
        reseau_tache();
        charge_ajouter(CHARGE_RESEAU, horloge_tops() - t0);

        if (image)
        {
            image = false;
            t0 = horloge_tops();
            uint32_t s0 = audio_tops_son(), r0 = reseau_pendant;
            dessin_envoyer();
            ui_tache();
            // Un écran sur deux à chaque image : 30 images par seconde chacun,
            // la moitié du dessin à faire à chaque fois. Le son, rempli entre
            // deux panneaux, et le MIDI envoyé aussitôt ne sont pas comptés
            // dans l'écran.
            ui_dessiner(numero++ & 1);
            charge_ajouter(CHARGE_ECRAN, horloge_tops() - t0 - (audio_tops_son() - s0) - (reseau_pendant - r0));
            audio_tache();
#ifdef MESURE
            mesurer();
#endif
#ifdef ESSAI_SAUTS
            sauter();
#endif
        }
    }
}
#endif
