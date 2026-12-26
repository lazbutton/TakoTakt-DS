// TakoTakt Lab : PLUCK, ce qu'il fait quand une note part (fiche T17 ; posé par le
// socle des types, fiche T00). Le mode d'emploi : moteur/jeu.h.
//
// Ses notes partent et finissent comme les autres : la corde est un sample de quatre
// zones, qui se calcule hors du son (type_avancer, modele/type.h).

#include "modele/son.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"

bool jeu_pluck_note(const son_t *s, int note, int velocite)
{
    (void)s;
    (void)note;
    (void)velocite;
    return false;       // le socle la joue
}

bool jeu_pluck_fin(const son_t *s, int note)
{
    (void)s;
    (void)note;
    return false;       // le socle la finit
}

void jeu_pluck_bloc(const son_t *s)
{
    (void)s;
}
