// TakoTakt Lab : le clavier, pour nommer un son (fiche L18, planche
// Export-Name). Celui de TakoTakt DS (pieuvre/source/ui/page_clavier.h), redessiné avec le kit.
//
// Il prend la place d'une page, sous le rail : la page l'ouvre, et lui passe
// son dessin, son stylet et ses touches tant qu'il est ouvert (export_save pour
// enregistrer, sound_card pour renommer). Au stylet, on tape ; à la croix, on
// va de touche en touche et A tape ; B annule.

#ifndef CLAVIER_H
#define CLAVIER_H

#include "ui/pages.h"

// Les cibles du clavier, hors de celles des pages (la feuille : 0xF00).
#define B_CLAVIER_ANNULER 0xE00
#define B_CLAVIER_OK 0xE01

typedef struct
{
    const char *titre;              // « NAME THE SOUND »
    const char *valider;            // « SAVE »
    void (*oui)(const char *nom);   // le bouton plein ; le clavier reste ouvert, à qui l'a ouvert de le fermer
    void (*non)(void);              // CANCEL, B
    void (*change)(const char *nom); // le nom vient de changer, ou le clavier de s'ouvrir (NULL : rien)
} demande_t;

void clavier_ouvrir(const char *nom, const demande_t *d);
void clavier_fermer(void);
bool clavier_ouvert(void);
const char *clavier_nom(void);
void clavier_dessiner(void);
void clavier_toucher(const stylet_t *s);
uint32_t clavier_touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees);

// La majuscule d'un nom entier (ce qu'écrit une question : « LOADING BRUME
// LARGE »), coupée à n octets sans couper un caractère.
void clavier_majuscules(const char *nom, char *dest, int n);

#endif
