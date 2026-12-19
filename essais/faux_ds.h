// Synthé DS, banc d'essai : ce que la fausse DS offre au banc.

#ifndef FAUX_DS_H
#define FAUX_DS_H

#include <stdbool.h>
#include <stdint.h>

#include "../source/coeur/projet.h"

void faux_entrees(uint32_t touches, bool stylet, int x, int y);
const uint16_t *faux_vram(int ecran);
void faux_temps(uint32_t us);
void faux_carte(bool presente);
int faux_carte_nb(void);
void faux_reseau_init(void);
void faux_mac_invite(const uint8_t ip[4], int port);   // le Mac invite la DS
void faux_membres(int n);           // l'ensemble : de faux membres (0 à 3) répondent au chef
void faux_chef_joue(bool joue);     // le faux chef que rejoint un membre lance ou arrête
const projet_t *faux_projet_chef(void);     // le projet du faux chef (ses accords)
void faux_miroir(bool oui);         // l'ensemble : le premier faux membre est un miroir
// Le faux chef d'un miroir : son projet et la vue de son écran.
void faux_chef_miroir(const projet_t *p, const uint8_t vue[128]);
int faux_notes_midi_tenues(void);
void faux_notes_midi_detail(void);
uint32_t faux_notes_envoyees(void);

// PNG (essais/png.c) : une image 16 bits de la DS, agrandie « echelle » fois.
void png_ecrire(const char *chemin, const uint16_t *haut, const uint16_t *bas, int echelle);

#endif
