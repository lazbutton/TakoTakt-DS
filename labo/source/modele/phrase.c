// TakoTakt Lab : la phrase (fiche L16). Posé par le socle : START tient une
// note (La), Y un accord de La mineur ; L16 le remplace.

#include "modele/phrase.h"
#include "modele/son.h"
#include "moteur/moteur.h"

#define NOTE_TENUE 57
static const uint8_t ACCORD[3] = { 57, 60, 64 };

static bool joue, essai;

void phrase_lancer(void)
{
    if (joue)
        return;
    joue = true;
    labo_note_on(NOTE_TENUE, son_valeur(R_PLAY_VELOCITY));
}

void phrase_arreter(void)
{
    if (!joue)
        return;
    joue = false;
    labo_note_off(NOTE_TENUE);
}

bool phrase_joue(void)
{
    return joue;
}

void phrase_bloc(void)
{
}

void phrase_essai(bool tenu)
{
    if (tenu == essai)
        return;
    essai = tenu;
    for (int i = 0; i < 3; i++)
    {
        if (tenu)
            labo_note_on(ACCORD[i], son_valeur(R_PLAY_VELOCITY));
        else if (!(joue && ACCORD[i] == NOTE_TENUE))
            labo_note_off(ACCORD[i]);
    }
}

bool phrase_essai_tenu(void)
{
    return essai;
}
