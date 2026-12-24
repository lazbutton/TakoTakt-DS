// TakoTakt DS : les identifiants de l'interface (pages, éléments, champs,
// boutons), partagés avec le banc d'essai (essais/interface.c).

#ifndef UI_IDS_H
#define UI_IDS_H

#include "../coeur/projet.h"

// Deux modes, que R échange : Compo (écrire) et Live (jouer un set), quatre
// onglets chacun.
enum { MODE_COMPO, MODE_LIVE };
enum
{
    PAGE_PAS, PAGE_ACCORDS, PAGE_SON, PAGE_REGLAGES, NB_PAGES,
    PAGE_WIFI = NB_PAGES,   // sous-pages des Réglages
    PAGE_CLAVIER,           // (et de Live › Scènes, pour nommer une scène)
    PAGE_JOUER,             // Live
    PAGE_SCENES,
    PAGE_GESTES,
    PAGE_MIXAGE,
    PAGE_DERNIERE = PAGE_MIXAGE,
};

enum { SECTION_LECTURE, SECTION_PISTES, SECTION_MIDI, SECTION_PROJET, SECTION_ECRAN, SECTION_ENSEMBLE, NB_SECTIONS };

// Genres d'éléments. Un pas (W_PAS) se nomme par sa place dans la page de
// 16 pas qu'on voit (pour la batterie : celle du fût choisi).
enum
{
    W_ONGLET, W_PISTE, W_PAS, W_CHAMP, W_BOUTON, W_ACCORD, W_DEGRE, W_GROUPE,
    W_SECTION, W_PIANO, W_AP, W_PROJET, W_TOUCHE, W_DECOR,
    W_FUT,      // un fût de la batterie : le choisir (page Son : et l'entendre) ; le retoucher : le couper
    W_COULEUR,  // une couleur d'accent (Réglages › Écran)
    W_PAGE,     // une page de 16 pas (0 à 3) : y aller (celle qui joue : la suivre) ; la suivante,
                // « + », allonge la piste
    W_CHEF,     // un chef trouvé (Réglages › Ensemble) : le rejoindre
    // Live
    W_PAD,      // Jouer : une cible des coupures (0 à 3 les pistes, 4 la batterie, 5 à 7 les fûts)
    W_SCENE,    // Scènes : une scène (au-delà des scènes du set : en ajouter une)
    W_GESTE,    // Gestes : Break, Roulement, Écho (à tenir)
    W_CIBLE,    // Gestes : une piste que visent le filtre et l'écho
    W_XY,       // Gestes : le filtre en XY
    // Compo
    W_PREREGLAGE,   // Son, la vue des sons : un préréglage, par sa place dans la page (0 à 7)
};
enum { GESTE_BREAK, GESTE_ROULEMENT, GESTE_ECHO, NB_GESTES };

// Champs
enum
{
    F_PAS_VAL, F_PAS_VEL, F_PAS_DUREE, F_PAS_PROB,
    F_LONGUEUR, F_OCTAVE, F_MODE, F_ETENDUE, F_CANAL, F_SORTIE, F_MUET,
    F_FOND, F_QUALITE, F_RENV, F_VOICING, F_ACC_OCTAVE, F_ACC_DUREE, F_TONIQUE, F_GAMME,
    F_CLAVIER,
    F_TEMPO, F_SWING, F_HORLOGE, F_ENVOI, F_ECHO_T, F_ECHO_R, F_ECHO_N, F_VOLUME,
    F_IP0, F_IP1, F_IP2, F_IP3, F_PORT, F_JACK, F_SOLO,
    F_CHEF0, F_CHEF1, F_CHEF2, F_CHEF3,     // Réglages › Ensemble : l'adresse du chef (par la box)
    F_PROC,             // Réglages › Lecture : le processeur (léger, normal, au maximum)
    // Son, une piste à sample : ce qui prend la place des oscillateurs (les
    // zones et la boucle se lisent, elles ne se règlent pas)
    F_SAMPLE, F_ZONES, F_DEPART, F_BOUCLE,
    // Réglages › Pistes : les cinq pistes, batterie comprise (la cinquième)
    F_T_CANAL = 60, F_T_SORTIE = 65, F_T_MUET = 70,
    // La table de mixage de la batterie : le volume et l'envoi vers l'écho
    // de chaque fût
    F_F_VOLUME = 80, F_F_ECHO = 83,
    F_SON = 90,         // les réglages du fût choisi (SON_…), 90 à 93
    F_PARAM = 100,
    // Live › Mixage : le volume et l'envoi vers l'écho des quatre pistes et
    // de toute la batterie (la cinquième)
    F_MIX_VOLUME = 150, F_MIX_ECHO = 155,
};

// Le groupe de la page Son qui montre le piano (l'onglet ♪, après les
// groupes de réglages)
#define GROUPE_PIANO NB_GROUPES

// Boutons
enum
{
    B_LECTURE, B_EFFACER, B_APPRENDRE, B_INSERER, B_SUPPRIMER, B_SEPT,
    B_PRE_PREC, B_PRE_SUIV, B_OCT_MOINS, B_OCT_PLUS, B_WIFI, B_SESSION,
    B_ENREGISTRER, B_ENREG_SOUS, B_CHARGER, B_SUPPR_PROJET, B_RENOMMER, B_NOUVEAU, B_DEMO,
    B_LISTE_HAUT, B_LISTE_BAS, B_RETOUR, B_WFC, B_CHERCHER, B_COUPER,
    B_CLAVIER_OK, B_CLAVIER_ANNULER, B_WIFI_FIXE,
    // La batterie, page Son : les quatre sons du fût choisi, couper un fût
    B_SON_FUT, B_COUPER_FUT = B_SON_FUT + NB_MODELES_FUT, B_FIN_FUTS = B_COUPER_FUT + NB_FUTS,
    B_MODE = B_FIN_FUTS,        // R ⇅ : changer de mode
    // Compo
    B_ONGLET_PAS, B_ONGLET_PISTE,   // Pas : le panneau du pas, ou celui de la piste
    B_TONALITE,                 // Accords : la tonalité et la gamme, en grand (ou l'accord)
    B_SUITE,                    // Réglages › Projet : ⋯, les autres actions
    // Live
    B_REJOUER, B_SUIVANTE, B_REVENIR, B_GARDER,
    B_TEMPO_MOINS, B_TEMPO_PLUS, B_TAPER, B_DEPART,
    B_CYCLE_MOINS = B_DEPART + NB_DEPARTS, B_CYCLE_PLUS, B_GARDER_ICI, B_RENOMMER_SCENE, B_SUPPR_SCENE,
    B_MIX_COUPER,               // couper une piste ou la batterie (cinq)
    B_FIN_LIVE = B_MIX_COUPER + NB_PISTES + 1,
    // Réglages › Ensemble : mener, chercher un chef, quitter ; par la box ou sans
    B_MENER = B_FIN_LIVE,
    B_REJOINDRE,
    B_QUITTER,
    B_PAR_BOX,
    B_MIROIR,       // par la box : rejoindre en miroir (tout ce que fait le chef, son écran)
    // Le chef envoie son projet ; un membre ouvre, garde ou ignore celui reçu
    B_ENVOYER,
    B_RECU_OUVRIR,
    B_RECU_GARDER,
    B_RECU_IGNORER,
    B_SON_ICI,      // le chef par la box : le son ici, ou seulement chez ses miroirs
    B_MAJ,          // Réglages › Écran, sur l'iPhone : chercher la dernière version de l'app, ou l'installer
    B_SONS,         // Son : le nom du son, qui ouvre et ferme la vue des sons
};

// Pour le banc d'essai seulement
#ifdef ESSAI_HOTE
#include <stdbool.h>
int ui_essai_page(void);
int ui_essai_mode(void);
int ui_essai_scene(void);
int ui_essai_section(void);
int ui_essai_groupe(void);
int ui_essai_sons(void);     // la page de la vue des sons, −1 fermée
const char *ui_essai_nom_son(int piste);     // le nom du son d'une piste, "" s'il est retouché
int ui_essai_octave_clavier(void);
int ui_essai_piste(void);
int ui_essai_fut(void);
int ui_essai_pas(void);
bool ui_essai_suivre(void);
int ui_essai_accord(void);
int ui_essai_nb_elements(void);
void ui_essai_element_n(int i, int *genre, int *id, int *x, int *y, int *l, int *h);
bool ui_essai_centre(int genre, int id, int *x, int *y);
const char *ui_essai_message(void);
const char *ui_essai_nom_edite(void);
int ui_essai_nb_projets(void);
#endif

#endif
