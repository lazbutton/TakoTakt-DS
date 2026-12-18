// TakoTakt DS : les identifiants de l'interface (pages, éléments, champs,
// boutons), partagés avec le banc d'essai (essais/interface.c).

#ifndef UI_IDS_H
#define UI_IDS_H

enum
{
    PAGE_PAS, PAGE_ACCORDS, PAGE_SON, PAGE_REGLAGES, NB_PAGES,
    PAGE_WIFI = NB_PAGES,   // sous-pages des Réglages
    PAGE_CLAVIER,
};

enum { SECTION_LECTURE, SECTION_PISTES, SECTION_MIDI, SECTION_PROJET, SECTION_ECRAN, SECTION_ENSEMBLE, NB_SECTIONS };

// Genres d'éléments. Un pas (W_PAS) se nomme par sa place dans la page de
// 16 pas qu'on voit ; ceux de la batterie (trois rangées) : fût × 16 + place
// (PAS_BATTERIE).
enum
{
    W_ONGLET, W_PISTE, W_PAS, W_CHAMP, W_BOUTON, W_ACCORD, W_DEGRE, W_GROUPE,
    W_SECTION, W_PIANO, W_AP, W_PROJET, W_TOUCHE, W_DECOR,
    W_FUT,      // un fût de la batterie : le choisir et l'entendre (le retoucher : le couper)
    W_COULEUR,  // une couleur d'accent (Réglages › Écran)
    W_PAGE,     // une page de 16 pas (0 à 3) : y aller ; au-delà de la longueur, l'y allonger
    W_CHEF,     // un chef trouvé (Réglages › Ensemble) : le rejoindre
};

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
    // Réglages › Pistes : les cinq pistes, batterie comprise (la cinquième)
    F_T_CANAL = 60, F_T_SORTIE = 65, F_T_MUET = 70,
    // La table de mixage de la batterie : le volume et l'envoi vers l'écho
    // de chaque fût
    F_F_VOLUME = 80, F_F_ECHO = 83,
    F_SON = 90,         // les réglages du fût choisi (SON_…), 90 à 93
    F_PARAM = 100,
};

#define PAS_BATTERIE(fut, pas) ((fut) * 16 + (pas))

// Boutons
enum
{
    B_LECTURE, B_EFFACER, B_ECOUTER, B_APPRENDRE, B_INSERER, B_SUPPRIMER, B_SEPT,
    B_PRE_PREC, B_PRE_SUIV, B_OCT_MOINS, B_OCT_PLUS, B_WIFI, B_SESSION,
    B_ENREGISTRER, B_ENREG_SOUS, B_CHARGER, B_SUPPR_PROJET, B_RENOMMER, B_NOUVEAU, B_DEMO,
    B_LISTE_HAUT, B_LISTE_BAS, B_RETOUR, B_WFC, B_CHERCHER, B_COUPER,
    B_CLAVIER_OK, B_CLAVIER_ANNULER, B_WIFI_FIXE,
    // La table de mixage : le son précédent, le suivant, couper (trois fûts chacun)
    B_SON_PREC, B_SON_SUIV = B_SON_PREC + 3, B_COUPER_FUT = B_SON_SUIV + 3, B_FIN_FUTS = B_COUPER_FUT + 3,
    B_SUIVRE = B_FIN_FUTS,      // la page des pas suit la lecture, ou reste
    B_MENER,                    // Réglages › Ensemble : mener, chercher un chef, quitter
    B_REJOINDRE,
    B_QUITTER,
    B_PAR_BOX,                  // l'ensemble passe par la box, ou sans box
};

// Pour le banc d'essai seulement
#ifdef ESSAI_HOTE
#include <stdbool.h>
int ui_essai_page(void);
int ui_essai_section(void);
int ui_essai_groupe(void);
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
