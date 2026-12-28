// LES TEXTES DE L'ÉCRAN : en anglais, en capitales, tous dans une seule table (textes.c).
//
// Le code garde le français d'aujourd'hui : c'est lui qu'il compose, qu'il compare, et qui voyage chez un miroir (un iPhone y lit
// les messages d'une DS, et l'inverse). L'anglais n'est que pour l'écran, au moment de dessiner :
//
//   mot(&V, MOT_7, x, y, dire("Vélocité"), CLAIR, GAUCHE);           « VEL »
//   dire_pour("Bas", "filtre")                                       « LP » ; dire("Bas") : « DOWN »
//   dire_valeur(t, sizeof t, "3,2k", NULL)                           « 3.2K » : une valeur, ses unités ôtées
//   dire_message(t, sizeof t, U.message, sizeof U.message)           « BASS MUTED », d'après « Basse coupée »
//
// - Un mot qui n'est pas dans la table se rend tel quel (le crayon l'écrit en capitales, sans accent) : un nom de l'utilisateur ne
//   passe JAMAIS par dire(), un projet nommé « Basse » deviendrait BASS.
// - Une fiche n'écrit pas de texte dans sa page : elle met le mot dans la table, à sa place (elle est triée), et le demande.
//   Ce qui n'a pas de français dans le code (un titre neuf) : dire("Mesures"), et sa ligne dans la table.
// - On abrège quand c'est évident (VEL, LENGTH). Les mots de la maquette font foi.
// - L'essai vérifie l'ordre, les doublons, et que chaque texte passé par dire() y est.
#ifndef TEXTES_H
#define TEXTES_H
#include <stdbool.h>

const char *dire(const char *fr);
const char *dire_pour(const char *fr, const char *pour);            // le même mot n'a pas toujours le même sens ; NULL : dire()
void dire_valeur(char *vers, int taille, const char *fr, const char *pour);
void dire_message(char *vers, int taille, const char *fr, int coupe);      // `coupe` : la place qu'avait le français (il a pu y être coupé)

void dire_tout(char *vers, int taille, const char *fr);             // un mot de la table, sinon un message (un bouton : « Revenir à la scène · 6 »)

#ifdef ESSAI_HOTE
extern char textes_manques[64][48];                                 // ce qu'on a demandé et qui n'y est pas
int textes_essai(int i, const char **fr, const char **en);          // la ligne i : 1 un mot, 2 un message, 0 : il n'y en a plus
#endif
#endif
