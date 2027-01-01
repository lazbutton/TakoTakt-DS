// TakoTakt Lab : ce que se partagent les pages de SOUND de la fiche L14
// (LIBRARY, NEW, FROM A PROJECT) : les familles des sons d'usine, le son qui se
// fait entendre quand on le charge, et la question avant de charger par-dessus
// des changements.

#ifndef SOUND_COMMUN_H
#define SOUND_COMMUN_H

#include <stddef.h>

#include "modele/son.h"

// Les sept familles des sons d'usine, les mêmes que dans l'interface de
// TakoTakt DS (FAMILLES, pieuvre/source/ui/sons.h) : chacune commence au préréglage
// qu'elle nomme et s'arrête à la suivante.
#define NB_FAMILLES_USINE 7
extern const char *const FAMILLES_USINE[NB_FAMILLES_USINE];    // « PADS »…
int usine_debut(int famille);       // son premier préréglage
int usine_nb(int famille);
int usine_famille(int prereglage);  // la famille d'un préréglage

// Le son qu'on vient de charger se fait entendre : l'accord d'essai (celui de
// Y), lâché trois quarts de seconde plus tard. Rien si la phrase joue déjà ou
// si Y est tenu. apercu_tache : à chaque image de la page ; apercu_fin : quand
// elle s'en va.
void apercu_jouer(void);
void apercu_tache(void);
void apercu_fin(void);

// Charger « s » à la place du son en cours, après la question s'il y a des
// changements (sound_perdre) : « quoi » dit ce qui va se passer (« LOADING
// CORDES »), « ligne » est la première de l'historique. Le son se fait entendre.
void charger_demande(const son_t *s, const char *quoi, const char *ligne);

// En capitales (« Chœur » : « CHŒUR »), coupé proprement à n octets.
void en_capitales(char *dest, size_t n, const char *src);

#endif
