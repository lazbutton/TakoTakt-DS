// TakoTakt DS sur l'iPhone : la mise à jour de l'app.
//
// L'interface (Réglages › Écran, pieuvre/source/ui/page_projet.h) lit l'état et demande de
// chercher ou d'installer (maj_… de plateforme.h), dans le fil de la
// console ; la coque Swift (MiseAJour.swift) fait le travail dans le fil
// principal et répond (tako_maj_… de Pont.h). L'état passe d'un fil à
// l'autre par des atomiques ; une réponse ne vaut que pour la demande en
// cours : une recherche, une installation.

#include <stdatomic.h>

#include "../../source/ds/plateforme.h"
#include "Pont.h"

static atomic_int etat = MAJ_ABSENTE;       // tant que Swift ne s'est pas branché
static _Atomic uint32_t version, nouvelle;
static _Atomic(void (*)(int)) demander;

void tako_maj_brancher(uint32_t v, void (*d)(int action))
{
    atomic_store(&version, v);
    atomic_store(&nouvelle, 0);
    atomic_store(&demander, d);
    atomic_store(&etat, d ? MAJ_ATTENTE : MAJ_ABSENTE);
}

void maj_lire(maj_t *m)
{
    m->etat = atomic_load(&etat);
    m->version = atomic_load(&version);
    m->nouvelle = atomic_load(&nouvelle);
}

// Passer de « de » à « vers », si c'est encore l'état.
static bool passer(int de, int vers)
{
    return atomic_compare_exchange_strong(&etat, &de, vers);
}

void maj_chercher(void)
{
    int e = atomic_load(&etat);
    if (e == MAJ_ABSENTE || e == MAJ_RECHERCHE || e == MAJ_INSTALLATION || !passer(e, MAJ_RECHERCHE))
        return;
    atomic_load(&demander)(TAKO_MAJ_CHERCHER);
}

void maj_installer(void)
{
    if (passer(MAJ_NOUVELLE, MAJ_INSTALLATION))
        atomic_load(&demander)(TAKO_MAJ_INSTALLER);
}

// Seul le fil principal sort d'une recherche : la version lue est en place
// avant l'état qui la montre.
void tako_maj_trouvee(uint32_t derniere)
{
    if (atomic_load(&etat) != MAJ_RECHERCHE)
        return;
    atomic_store(&nouvelle, derniere);
    passer(MAJ_RECHERCHE, derniere == 0 ? MAJ_AUCUNE : derniere > atomic_load(&version) ? MAJ_NOUVELLE : MAJ_A_JOUR);
}

void tako_maj_echec(void)
{
    if (!passer(MAJ_RECHERCHE, MAJ_ECHEC))
        passer(MAJ_INSTALLATION, MAJ_ECHEC);
}

void tako_maj_revenue(void)
{
    passer(MAJ_INSTALLATION, MAJ_NOUVELLE);
}
