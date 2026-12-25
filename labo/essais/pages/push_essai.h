// TakoTakt Lab : ce que partagent les essais des pages de PUSH (fiche L17).

#ifndef PUSH_ESSAI_H
#define PUSH_ESSAI_H

#include <stdlib.h>

#include "banc.h"

#define BLANC_ (K_BLANC | 0x8000)
#define SECOND_ (K_SECOND | 0x8000)
#define TEXTE_ (K_TEXTE | 0x8000)
#define MARQUE_ (K_MARQUE | 0x8000)
#define NOIR_ (K_NOIR | 0x8000)

// La couleur d'un point de l'écran du bas.
static inline couleur_t point(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] | 0x8000;
}

// La première ligne d'une couleur dans une colonne, entre deux lignes (ou −1).
static inline int ligne_dessinee(int x, int de, int a, couleur_t c)
{
    for (int y = de; y <= a; y++)
        if (point(x, y) == c)
            return y;
    return -1;
}

// La pastille de l'interrupteur, à (220, 31) sur 28 × 13 : chacun de ses points
// va à l'interrupteur, aucun carré ne la prend au stylet, et le graphe ne la
// couvre pas.
static inline void pastille_libre(int module, const char *ou)
{
    int fautes = 0;
    for (int y = 31; y < 44; y++)
        for (int x = 220; x < 248; x++)
        {
            int genre = CIBLE_AUCUNE, id = -1;
            fautes += !kit_cible_sous(x, y, &genre, &id) || genre != CIBLE_INTER || id != module;
        }
    VERIFIER(!fautes, "%s : %d points de la pastille vont ailleurs qu'à l'interrupteur", ou, fautes);
    bool allume = son_pousse(son(), module);
    // Son milieu droit, à côté de son mot : plein allumé, noir éteint.
    VERIFIER(point(243, 37) == (allume ? BLANC_ : NOIR_), "%s : la pastille est couverte (%04x)", ou, point(243, 37));
}

// Le point au-dessus du nom d'un module dans le rail (six mots, chacun à sa
// largeur : au milieu de la cible de son onglet).
static inline bool point_du_rail(int module)
{
    int x = 0, y = 0;
    return kit_centre(CIBLE_RAIL, module, &x, &y) && point(x, 3) == BLANC_;
}

// Un carré : sa cible, et son milieu (plein : blanc ; creux : noir).
static inline bool carre(int id, int *x, int *y)
{
    bool la = kit_centre(CIBLE_POIGNEE, id, x, y);
    VERIFIER(la, "le carré %d n'est pas là", id);
    return la;
}

#endif
