// Les dessins des pages de la DS : ceux du Pupitre (ecrans-trait : iris, diapason, montagnes, phare, ricochets ; et le bateau, celui de la
// DS, qui a ses huit formes : pieuvre/maquette/dessins-ds), recopiés du JavaScript trait pour trait. Les autres pages de la carte sont des films gravés ; celles-ci suivent les molettes, il faut les tracer.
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

enum { DS_IRIS, DS_DIAPASON, DS_MONTAGNES, DS_BATEAU, DS_PHARE, DS_RICOCHETS, NB_PAGES_DS };

typedef struct
{
    uint8_t page;
    int8_t actif;                   // la molette qu'on tourne ; −1 : aucune
    uint8_t v[NB_SONS];
    uint32_t su, connus;            // ceux dont on est sûr : les autres s'écrivent en gris ; ceux que cette DS comprend
    uint8_t vers;                   // ce que mène le LFO qu'on règle (VERS, son.h)
    uint8_t bras;                   // celui que la DS montre (BRAS_…) ; la batterie n'a encore ni noms ni nombres
} page_ds_t;
enum { REGLE_RIEN = -1, REGLE_VERS = -2 };
/** Ce que mène cette molette ici : un réglage (S_…), REGLE_VERS (ce qu'emmène le LFO), ou rien. */
int regle_ds(const page_ds_t *d, int molette);
/** Cette page sert-elle avec cette DS ? */
bool page_ds_sert(const page_ds_t *d, int page);
/** Tracer une page, en entier. Quelques millisecondes : jamais dans la tâche des molettes. */
void dessiner_ds(const page_ds_t *d, uint8_t *vue);

#ifdef __cplusplus
}
#endif
#endif
