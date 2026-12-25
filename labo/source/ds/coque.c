// La coque, sur la DS : elle n'en a pas (voir coque.h).

#include "coque.h"

// Un seul stylet : jamais deux doigts.
bool pince_lire(int *x, int *y, int *echelle)
{
    (void)x;
    (void)y;
    (void)echelle;
    return false;
}

// Le casque : la DS ne dit pas s'il y en a un.
bool casque_lire(void)
{
    return false;
}

// Importer, partager : la DS n'a ni sélecteur de fichiers ni feuille de
// partage. Le prototype est celui de source/ds/plateforme.h (fiche E00), que la
// ROM du Lab n'inclut pas : s'il y change, il change ici.
bool coque_demander(int quoi, const char *fichier);
bool coque_demander(int quoi, const char *fichier)
{
    (void)quoi;
    (void)fichier;
    return false;
}
