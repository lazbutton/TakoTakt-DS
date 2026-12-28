// LA CADENCE d'un dessin qui bouge : dix images par seconde au plus, moins s'il coûte plus de 5 ms, moins quand le son a besoin de la place, jamais un décrochage.
//
// Un dessin coûte `cout` (mesuré, le son calculé pendant ce temps ôté). Le processeur est à `charge` pour cent, ce dessin compris ;
// sans lui il resterait `CHARGE_VISEE - (charge - sa part)` à prendre : l'écart entre deux images est ce qui fait tenir le dessin
// dans cette place. Après un décrochage, une image par seconde, le temps que ça passe.
#ifndef CADENCE_H
#define CADENCE_H
#include <stdbool.h>
#include <stdint.h>

#define CHARGE_VISEE 78         // la visée du jeu est 80 ; deux de marge, la charge se lit au pour cent
#define PART_MAX 5              // un dessin ne prend jamais plus de cinq pour cent : la charge fait des pointes que la moyenne ne dit pas
#define ECART_MIN 100           // millisecondes
#define ECART_MAX 1000

int cadence_ecart(int charge, int part, uint32_t cout_us, bool decroche);        // le calcul seul, sans rien garder (l'essai)

bool cadence_prete(void);               // l'heure d'une image est venue
void cadence_debut(void);               // autour du dessin : son coût
void cadence_fin(void);
void cadence_oublier(void);             // une autre page : la première image n'attend pas

#ifdef ESSAI_HOTE
extern bool cadence_libre;              // l'essai compare chaque image à un dessin complet : aucune n'attend
#endif
#endif
