// TakoTakt Lab : ce que les pages disent à la vue « portrait » (fiche L13).

#ifndef VUES_PORTRAIT_H
#define VUES_PORTRAIT_H

// D'elle-même, la vue décrit le son en cours : sa famille, ses ondes, son
// filtre, son jeu. Une page qui montre autre chose (un fichier de la carte :
// « PADS · CARD », FORM, FROM, SAVED) le dit ici ; cela tient tant qu'elle est
// à l'écran, ou jusqu'à portrait_taire. Les textes sont recopiés ; une ligne
// de nom NULL ne s'écrit pas.
void portrait_dire(const char *titre, const char *const noms[3], const char *const valeurs[3]);
void portrait_taire(void);

#endif
