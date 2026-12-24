// TakoTakt Lab : MOTION, deux mouvements lents qui font des tours entiers dans
// la boucle.
//
// À chaque bloc, chacun écarte du son un réglage : la coupure, le pano, la
// hauteur, la largeur ou le niveau. Il passe par synthe_decaler (synthe.h) : le
// patch du son en cours ne change pas, et MOTION éteint le rend tel quel. Tout
// se calcule d'après la place dans la boucle : au même bloc, la même valeur,
// d'une boucle à l'autre.
//
// En direct, avant chaque synthe_bloc :
//     mouvement_bloc(piste);
//     synthe_bloc(sortie);
// Au rendu, mouvement_placer(0) avec la note, puis, la tête finie :
//     synthe_boucle(blocs, mouvement_hauteur);
// et les tours de MOTION se ferment avec ceux des oscillateurs.

#ifndef MOUVEMENT_H
#define MOUVEMENT_H

#include "coeur/synthe.h"

#define NB_MOUVEMENTS 2

// TO, SHAPE et TURNS, dans l'ordre des planches.
enum { VERS_COUPURE, VERS_PANO, VERS_HAUTEUR, VERS_LARGEUR, VERS_NIVEAU, NB_VERS };
enum { ALLURE_SINUS, ALLURE_TRIANGLE, ALLURE_SCIE, ALLURE_CARRE, NB_ALLURES };
#define NB_TOURS 6
extern const uint8_t MOUVEMENT_TOURS[NB_TOURS];     // 1, 2, 3, 4, 6, 8 tours par boucle

typedef struct
{
    uint8_t vers;       // VERS_…
    uint8_t allure;     // ALLURE_…
    uint8_t tours;      // le rang dans MOUVEMENT_TOURS
    // DEPTH, 0 à 100. À 100, de part et d'autre du réglage : la coupure va à
    // 4 octaves et la hauteur à une (au carré : fine en bas), comme par le LFO
    // du patch ; le pano et la largeur, à toute leur course. Le niveau ne monte
    // jamais plus haut que le sien : il descend, jusqu'au silence à 100.
    uint8_t profondeur;
} mouvement_t;

// Les deux mouvements, pour une boucle de « blocs » blocs (4 s : 4091) ; NULL :
// éteint. Peut s'appeler en jouant : la place dans la boucle reste la même (si
// la boucle change de longueur, à la même part de son tour).
void mouvement_regler(const mouvement_t m[NB_MOUVEMENTS], int blocs);
// La place dans la boucle du prochain bloc.
void mouvement_placer(int bloc);
int mouvement_place(void);
// Avant chaque synthe_bloc : applique les mouvements à la piste, et avance.
void mouvement_bloc(int piste);

// La hauteur (demi-tons × 256) que les mouvements donneront dans « blocs »
// blocs, 0 étant celui du dernier mouvement_bloc : pour synthe_boucle.
int32_t mouvement_hauteur(int piste, int blocs);
// La courbe d'un mouvement à un bloc de la boucle, sans sa profondeur : de
// −32 767 à 32 767. Pour la dessiner, aussi.
int32_t mouvement_valeur(const mouvement_t *m, int bloc, int blocs);
// La même en n + 1 points d'une boucle, sans division (deux par point sinon) ; le
// dernier : juste avant de reprendre. n : celui qui divise la largeur, 240.
void mouvement_tracer(const mouvement_t *m, int16_t *v, int n);

#endif
