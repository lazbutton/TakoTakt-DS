// TakoTakt Lab : KIT, ce qu'il fait quand une note part (fiche T12). Le mode
// d'emploi : moteur/jeu.h.
//
// CHOKE : un coup coupe court à ceux de son groupe (une charley fermée, l'ouverte).
// Dans le Lab seulement : le fichier .son ne le porte pas.

#include "coeur/synthe_interne.h"
#include "modele/cuire_kit.h"
#include "modele/prise_cuite.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"

bool jeu_kit_note(const son_t *s, int note, int velocite)
{
    (void)velocite;
    const sample_t *smp = prise_cuite();
    // (En mono et en legato, une seule note sonne déjà.)
    if (!smp || S.pistes[PISTE_LABO].c.jeu != JEU_POLY)
        return false;
    const int k = sample_zone_de(smp, note), groupe = kit_groupe(s, k);
    for (int i = 0; groupe && i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat == VOIX_LIBRE || v->piste != PISTE_LABO || !v->zone || v->zone == ZONE_FINIE)
            continue;
        // Le même coup rejoué reprend sa voix (synthe_note_on). Un autre s'éteint en un
        // bloc, une milliseconde, comme une voix qu'ôte le garde-fou.
        if (v->zone - 1 != k && kit_groupe(s, v->zone - 1) == groupe)
            v->coupee = 1;
    }
    return false;       // le socle la joue
}

bool jeu_kit_fin(const son_t *s, int note)
{
    (void)s;
    (void)note;
    return false;       // le socle la finit
}

void jeu_kit_bloc(const son_t *s)
{
    (void)s;
}
