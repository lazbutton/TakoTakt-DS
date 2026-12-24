// TakoTakt Lab : l'historique (fiche L15). Posé par le socle : le strict
// nécessaire, que L15 remplace.

#include "modele/historique.h"
#include "moteur/moteur.h"

static son_t depart;
static int changements;
static bool ecoute;

void historique_depart(const son_t *s, const char *quoi)
{
    (void)quoi;
    depart = *s;
    changements = 0;
    ecoute = false;
}

void historique_geste(const geste_t *g)
{
    (void)g;
    changements++;
}

int historique_changements(void)
{
    return changements;
}

const son_t *historique_son_depart(void)
{
    return &depart;
}

void historique_ecouter_depart(bool tenu)
{
    if (tenu == ecoute)
        return;
    ecoute = tenu;
    labo_son(tenu ? &depart : son());
}

bool historique_ecoute_depart(void)
{
    return ecoute;
}
