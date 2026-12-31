#include "lab_geste.h"

#include <string.h>

#include "ds/carte.h"
#include "modele/cuire_pad.h"
#include "modele/cuire_tape.h"
#include "modele/importer.h"
#include "modele/parole.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"

void lab_allumer(void)
{
    labo_init();
    labo_puissance(true);
    type_livres_poser((1u << NB_TYPES) - 1);
    carte_init();
    son_demarrer();
}

// SOUND › IMPORT, un fichier (ui/pages/sound_import.c).
static cuit_t importer(const char *fichier)
{
    rendu_oublier();
    labo_silence();
    // import_commencer refuse sans dire pourquoi : un fichier trop court se sait avant.
    if (!import_commencer(fichier))
        return import_regarder(fichier).refus == IMPORT_COURT ? CUIT_COURT : CUIT_ILLISIBLE;
    while (import_avancer())
        ;
    const prise_t *p = import_prise();
    if (!p)
        return import_echec() == IMPORT_COURT ? CUIT_COURT : CUIT_ILLISIBLE;
    son_t s;
    son_init(&s);
    import_nom_du_son(fichier, s.nom);
    if (!s.nom[0])
        strcpy(s.nom, "Import");
    if (!prise_garder(p, &s))
        return CUIT_COURT;
    prise_garder_entiere(&s);
    son_garder_play(&s);
    son_charger(&s, "");
    import_oublier();
    return CUIT_FAIT;
}

cuit_t lab_geste(const char *fichier, int type, char cible[FICHIER_MAX])
{
    const cuit_t lu = importer(fichier);
    if (lu != CUIT_FAIT)
        return lu;

    // « WHAT IS THIS FILE? » (ui/pages/sound_type.c).
    if (son_valeur(R_REC_LOOP) != REC_LOOP_OFF)
        son_regler(R_REC_LOOP, REC_LOOP_OFF);
    son_t s = *son();
    son_ecrire(&s, R_TYPE, type);
    son_charger(&s, "");

    // Ce que la page du type fait d'elle-même à l'arrivée, puis, pour un PAD, MAKE.
    if (type == TYPE_TAPE && tape_wow_a_poser())
    {
        son_geste_debut();
        tape_wow_ecrire();
        son_geste_fin();
    }
    if (type == TYPE_TALK)
        parole_caler();
    if (type == TYPE_PAD && (!pad_commencer() || !pad_finir()))
        return pad_refus() == PAD_COURTE ? CUIT_COURT : CUIT_PLEIN;
    type_finir();

    return carte_enregistrer(son(), cible) ? CUIT_FAIT : CUIT_PLEIN;
}
