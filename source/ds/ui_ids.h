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

enum { SECTION_LECTURE, SECTION_PISTES, SECTION_MIDI, SECTION_PROJET, SECTION_ECRAN, NB_SECTIONS };

// Genres d'éléments
enum
{
    W_ONGLET, W_PISTE, W_PAS, W_CHAMP, W_BOUTON, W_ACCORD, W_DEGRE, W_GROUPE,
    W_SECTION, W_PIANO, W_AP, W_PROJET, W_TOUCHE, W_DECOR,
    W_FUT,      // un fût de la batterie : le choisir et l'entendre
    W_COULEUR,  // une couleur d'accent (Réglages › Écran)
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
    F_T_CANAL = 60, F_T_SORTIE = 64, F_T_MUET = 68,
    F_SON = 90,         // les réglages du fût choisi (SON_…), 90 à 93
    F_FUT_ECHO = 94,    // l'envoi du fût choisi vers l'écho
    F_FUT_MODELE = 95,  // le son du fût choisi (NOMS_MODELES)
    F_PARAM = 100,
};

// Boutons
enum
{
    B_LECTURE, B_EFFACER, B_ECOUTER, B_APPRENDRE, B_INSERER, B_SUPPRIMER, B_SEPT,
    B_PRE_PREC, B_PRE_SUIV, B_OCT_MOINS, B_OCT_PLUS, B_WIFI, B_SESSION,
    B_ENREGISTRER, B_ENREG_SOUS, B_CHARGER, B_SUPPR_PROJET, B_RENOMMER, B_NOUVEAU, B_DEMO,
    B_LISTE_HAUT, B_LISTE_BAS, B_RETOUR, B_WFC, B_CHERCHER, B_COUPER,
    B_CLAVIER_OK, B_CLAVIER_ANNULER, B_WIFI_FIXE,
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
int ui_essai_accord(void);
int ui_essai_nb_elements(void);
void ui_essai_element_n(int i, int *genre, int *id, int *x, int *y, int *l, int *h);
bool ui_essai_centre(int genre, int id, int *x, int *y);
const char *ui_essai_message(void);
const char *ui_essai_nom_edite(void);
int ui_essai_nb_projets(void);
#endif

#endif
