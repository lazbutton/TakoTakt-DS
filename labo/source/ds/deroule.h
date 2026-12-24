// TakoTakt Lab : le déroulé qui mesure la charge (make CHARGE=1, et elle seule).
//
// Un déroulé d'une minute et demie, sans rien toucher : la phrase Chords (quatre notes) avec
// chaque module de PUSH, puis chaque page, le son le plus lourd qui joue et la case
// que tient la croix réglée à chaque image. Une ligne par étape au journal de
// l'émulateur (outils/mesurer.sh l'affiche) ; à la fin, la pire étape à l'écran, pour
// la console.

#ifndef DEROULE_H
#define DEROULE_H

void deroule_debut(void);        // après audio_init
void deroule_tache(void);        // à chaque image, avant ui_tache

#endif
