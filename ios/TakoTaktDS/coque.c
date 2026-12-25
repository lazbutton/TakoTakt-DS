// TakoTakt DS sur l'iPhone : importer un son ou un dossier, partager un fichier.
//
// Un jeu demande (coque_demander de plateforme.h) dans le fil de sa console ;
// la coque Swift (Coque.swift) fait le travail dans le fil principal, comme
// pour la mise à jour (maj.c). Rien ne lui répond : un son importé se voit à
// ce qu'il est dans takotakt/import/, entier dès qu'il y paraît ; un échec,
// c'est iOS qui le dit. Le Lab compile ce fichier une seconde fois pour lui
// (ios/TakoTaktLab/coque_lab.c), avec ses noms (console.h).

#include <stdatomic.h>
#include <string.h>

#include "../../source/ds/plateforme.h"
#include "Pont.h"
#include "console.h"

_Static_assert(TAKO_COQUE_IMPORTER == COQUE_IMPORTER && TAKO_COQUE_IMPORTER_DOSSIER == COQUE_IMPORTER_DOSSIER &&
               TAKO_COQUE_PARTAGER == COQUE_PARTAGER, "les demandes de Pont.h sont celles de plateforme.h");

static _Atomic(void (*)(int, const char *)) demander;

void tako_coque_brancher(void (*d)(int quoi, const char *fichier))
{
    atomic_store(&demander, d);
}

// Un chemin depuis takotakt/ qui n'en sort pas : « rendus/demo.wav ».
static bool dans_la_carte(const char *fichier)
{
    if (!fichier || !fichier[0] || fichier[0] == '/')
        return false;
    for (const char *p = fichier; p; p = strchr(p, '/'))
    {
        p += *p == '/';
        if (*p == 0 || *p == '/' || *p == '.')
            return false;       // un nom vide, caché, « . » ou « .. »
    }
    return true;
}

bool coque_demander(int quoi, const char *fichier)
{
    void (*d)(int, const char *) = atomic_load(&demander);
    if (!d)
        return false;
    switch (quoi)
    {
        case COQUE_PRESENTE:
            return true;
        case COQUE_IMPORTER:
        case COQUE_IMPORTER_DOSSIER:
            d(quoi, NULL);
            return true;
        case COQUE_PARTAGER:
            if (!dans_la_carte(fichier))
                return false;
            d(quoi, fichier);
            return true;
        default:
            return false;
    }
}
