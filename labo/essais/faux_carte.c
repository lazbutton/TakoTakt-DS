// TakoTakt Lab, essais : le faux de labo/source/ds/carte.c, pour le Mac
// (fiche L18). Posé vide par le socle : pas de carte.

#include "ds/carte.h"

bool carte_init(void) { return false; }
bool carte_prete(void) { return false; }
bool carte_regarder(void) { return false; }

int carte_lister(fiche_son_t *liste, int max)
{
    (void)liste;
    (void)max;
    return 0;
}

bool carte_existe(const char *fichier)
{
    (void)fichier;
    return false;
}

bool carte_enregistrer(const son_t *s, char fichier[FICHIER_MAX])
{
    (void)s;
    (void)fichier;
    return false;
}

bool carte_charger(const char *fichier, son_t *s)
{
    (void)fichier;
    (void)s;
    return false;
}

bool carte_supprimer(const char *fichier)
{
    (void)fichier;
    return false;
}

bool carte_renommer(const char *fichier, const char *nom, char nouveau[FICHIER_MAX])
{
    (void)fichier;
    (void)nom;
    (void)nouveau;
    return false;
}

int carte_projets(fiche_projet_lab_t *liste, int max)
{
    (void)liste;
    (void)max;
    return 0;
}

bool carte_projet(const char *fichier, projet_t *p)
{
    (void)fichier;
    (void)p;
    return false;
}
