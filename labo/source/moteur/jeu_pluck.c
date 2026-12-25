// TakoTakt Lab : PLUCK, ce qu'il fait quand une note part (fiche T17 ; posé par le
// socle des types, fiche T00). Le mode d'emploi : moteur/jeu.h.
//
// Ses notes partent et finissent comme les autres : la corde est un sample de quatre
// zones. Ici, seulement : la corde neuve se calcule, un peu à chaque bloc, quelle que
// soit la page à l'écran (modele/cuire_pluck.h).

#include "modele/cuire_pluck.h"
#include "modele/son.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"

// Les trames calculées à chaque bloc (une milliseconde). Sur la DS, compté et pas
// mesuré : 192 trames prennent un quart d'un bloc, 1 s pour une corde de 2,4 s ;
// moitié moins quand des notes sonnent ; et encore moitié avec FEED, deux fois plus cher.
#define PAS_SILENCE 192
#define PAS_JOUE    96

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
    if (pluck_avance() < 0)
        return;
    uint32_t pas = labo_voix() ? PAS_JOUE : PAS_SILENCE;
    if (son_lire(s, R_PLUCK_FEED))
        pas /= 2;
    pluck_avancer(pas);
}
