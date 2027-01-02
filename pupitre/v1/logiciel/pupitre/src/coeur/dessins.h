// Les dessins des pages de la DS : ceux du Pupitre (ecrans-trait/iris.js, diapason.js, montagnes.js, phare.js), recopiés du JavaScript
// trait pour trait. Les autres pages de la carte sont des films gravés ; celles-ci suivent les molettes, il faut les tracer.
// essais/dessins-ds.mjs les compare à l'original, point par point.
//
// Une molette dont la DS ne comprend pas encore le réglage n'a ni nom ni nombre, et sa part du dessin reste au repos.
#ifndef DESSINS_H
#define DESSINS_H
#include "ecran.h"
#include "son.h"
#ifdef __cplusplus
extern "C" {
#endif

enum { DS_IRIS, DS_DIAPASON, DS_MONTAGNES, DS_PHARE, NB_PAGES_DS };
extern const int8_t PAGES_DS[NB_PAGES_DS][4];   // le réglage de chaque molette ; −1 : aucun

typedef struct
{
    uint8_t page;
    int8_t actif;                   // la molette qu'on tourne ; −1 : aucune
    uint8_t v[NB_SONS];
    uint16_t su;                    // ceux dont on est sûr : les autres s'écrivent en gris
    uint8_t bras;                   // celui que la DS montre (BRAS_…) ; la batterie n'a encore ni noms ni nombres
} page_ds_t;
/** Tracer une page, en entier. Quelques millisecondes : jamais dans la tâche des molettes. */
void dessiner_ds(const page_ds_t *d, uint8_t *vue);

#ifdef __cplusplus
}
#endif
#endif
