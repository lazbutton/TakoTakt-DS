// TakoTakt Lab : ce que les pages d'EXPORT disent aux autres (fiche L21).

#ifndef PAGES_EXPORT_H
#define PAGES_EXPORT_H

#include <stdbool.h>

// Un rendu est fini et il est celui du son en cours, tel qu'il est : rendu_sample()
// et rendu_patch() peuvent s'enregistrer. Faux dès qu'un réglage qui change le
// sample a bougé, ou que la prise n'est plus la même (un nom changé, lui, ne
// change rien). La page Save (L18, L23) le demande avant d'écrire un sample.
bool export_rendu_valable(void);

#endif
