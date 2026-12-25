// TakoTakt Lab : PAD, ce qu'il fait quand une note part, et les gestes de ses
// pages (fiche T20 ; posé par le socle des types, fiche T00). Le mode
// d'emploi : moteur/jeu.h.
//
// Rien de plus que le socle : la nappe est une zone qui boucle, montée de zéro sur ses
// premières trames (modele/cuire_pad.c), et le lecteur fait le reste.

#include "moteur/jeu.h"

bool jeu_pad_note(const son_t *s, int note, int velocite)
{
    (void)s;
    (void)note;
    (void)velocite;
    return false;       // le socle la joue
}

bool jeu_pad_fin(const son_t *s, int note)
{
    (void)s;
    (void)note;
    return false;       // le socle la finit
}

void jeu_pad_bloc(const son_t *s)
{
    (void)s;
}
