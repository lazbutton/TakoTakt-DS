// TakoTakt Lab : TAPE, ce qu'il fait quand une note part, et les gestes de ses
// pages (fiche T21 ; posé par le socle des types, fiche T00). Le mode
// d'emploi : moteur/jeu.h.

#include "moteur/jeu.h"

bool jeu_tape_note(const son_t *s, int note, int velocite)
{
    (void)s;
    (void)note;
    (void)velocite;
    return false;       // le socle la joue
}

bool jeu_tape_fin(const son_t *s, int note)
{
    (void)s;
    (void)note;
    return false;       // le socle la finit
}

void jeu_tape_bloc(const son_t *s)
{
    (void)s;
}
