// TakoTakt Lab : le déroulé qui mesure la charge (make CHARGE=1, et elle seule).
//
// Un déroulé d'une minute et demie, sans rien toucher : la phrase Chords (quatre notes) avec
// chaque module de PUSH, puis chaque page, le son le plus lourd qui joue et la case
// que tient la croix réglée à chaque image. Une ligne par étape au journal de
// l'émulateur (outils/mesurer.sh l'affiche) ; à la fin, la pire étape à l'écran, pour
// la console. Chaque ligne dit aussi
// ce que prennent, par image, l'envoi à l'écran, les tâches et le dessin de chacun
// des deux écrans.

#ifndef DEROULE_H
#define DEROULE_H

#include <stdint.h>

// Où part le temps d'une image, sans le son qui se remplit au passage.
enum { PART_ENVOI, PART_TACHES, PART_HAUT, PART_BAS, NB_PARTS };
void deroule_part(int part);    // à la fin de chacune ; −1 : l'image commence

// Le plus long temps passé sans remplir le son (« sans son » de chaque ligne) : au-delà
// d'une quinzaine de millisecondes, un son chargé décroche. Avant de remplir : d'où (le nom,
// par arm-none-eabi-addr2line -f -e labo/build/takotakt-lab-charge.elf) ; après : NULL.
void deroule_trou(const void *ici);

void deroule_debut(void);        // après audio_init
void deroule_tache(void);        // à chaque image, avant ui_tache

#endif
