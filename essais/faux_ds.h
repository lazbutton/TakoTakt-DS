// Synthé DS, banc d'essai : ce que la fausse DS offre au banc.

#ifndef FAUX_DS_H
#define FAUX_DS_H

#include <stdbool.h>
#include <stdint.h>

#include "../source/coeur/ensemble.h"
#include "../source/coeur/envoi.h"
#include "../source/coeur/projet.h"

void faux_entrees(uint32_t touches, bool stylet, int x, int y);
const uint16_t *faux_vram(int ecran);
void faux_temps(uint32_t us);
void faux_carte(bool presente);
int faux_carte_nb(void);
// Un son du Lab de plus sur la carte : un patch, ou un sample (patch : NULL).
void faux_son(const char *nom, const patch_t *patch);
void faux_reseau_init(void);
void faux_mac_invite(const uint8_t ip[4], int port);   // le Mac invite la DS
void faux_membres(int n);           // l'ensemble : de faux membres (0 à 3) répondent au chef
void faux_chef_joue(bool joue);     // le faux chef que rejoint un membre lance ou arrête
const projet_t *faux_projet_chef(void);     // le projet du faux chef (ses accords)
void faux_miroir(bool oui);         // l'ensemble : le premier faux membre est un miroir
// Le faux chef d'un miroir : son projet et la vue de son écran.
void faux_chef_miroir(const projet_t *p, const uint8_t vue[ENS_VUE]);
void faux_chef_envoie(void);        // le faux chef envoie son projet (« Boucle de Laz ») à ce membre
void faux_membre_sourd(int i);      // ce faux membre (0 à 2, −1 : aucun) ne reçoit plus les morceaux
const envoi_t *faux_membre_envoi(int i);    // ce qu'a reçu un faux membre
int faux_notes_midi_tenues(void);
void faux_notes_midi_detail(void);
uint32_t faux_notes_envoyees(void);
// La mise à jour de l'app (l'iPhone ; absente au départ, comme sur la DS) :
// son état (MAJ_… de plateforme.h), et ce que l'interface a demandé.
void faux_maj(int etat, uint32_t version, uint32_t nouvelle);
void faux_maj_demandes(int *chercher, int *installer);

// PNG (essais/png.c) : une image 16 bits de la DS, agrandie « echelle » fois.
void png_ecrire(const char *chemin, const uint16_t *haut, const uint16_t *bas, int echelle);

#endif
