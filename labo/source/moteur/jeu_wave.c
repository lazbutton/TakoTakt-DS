// TakoTakt Lab : WAVE, ce qu'il fait quand une note part (fiche T16). Le mode d'emploi :
// moteur/jeu.h.
//
// Le synthé fait tout : la table (modele/cuire_wave.c) et ce qui la parcourt (nuage_wave)
// lui sont donnés avec le son. Sauf sur la DS : moteur.c n'y donne aucun nuage, parce
// qu'elle ne calcule pas de grains ; mais une table, elle la joue. C'est fait ici.

#include "coeur/synthe_interne.h"
#include "modele/son.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"

// Chaque réglage qui touche au nuage le fait redonner, donc l'ôte : on le remet avant que
// rien ne s'entende.
static void donner_la_table(const son_t *s)
{
    if (S.pistes[PISTE_LABO].grain[G_LECTURE] == LECTURE_TABLE)
        return;
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(s, bloc);
    synthe_grain(PISTE_LABO, bloc);
}

bool jeu_wave_note(const son_t *s, int note, int velocite)
{
    (void)note;
    (void)velocite;
    donner_la_table(s);
    return false;       // le socle la joue
}

bool jeu_wave_fin(const son_t *s, int note)
{
    (void)s;
    (void)note;
    return false;       // le socle la finit
}

void jeu_wave_bloc(const son_t *s)
{
    donner_la_table(s);
}

int jeu_wave_place(void)
{
    return S.pistes[PISTE_LABO].grain[G_LECTURE] == LECTURE_TABLE ? synthe_grain_tete(PISTE_LABO, NULL) : -1;
}
