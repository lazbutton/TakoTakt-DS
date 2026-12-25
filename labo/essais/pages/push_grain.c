// TakoTakt Lab : l'essai de la page push_grain, posé par la fiche E02 de
// PLAN-SAMPLER.md : la page s'ouvre, son interrupteur bascule au stylet et aux
// touches, ses huit cases sont là. À remplir par la fiche E15 : le graphe du
// nuage, la source micro, une capture par écran.

#include "push_essai.h"

#define GRAIN (MODULE_GRAIN - MODULE_STACK)

static void essai(void)
{
    banc_titre("push_grain : posée par le socle");
    banc_demarrer();
    VERIFIER(banc_ouvrir("push_grain"), "la page ne s'ouvre pas");
    VERIFIER(page() && page()->module == MODULE_GRAIN && page()->nb_cases == 8, "le sixième module, huit cases");
    VERIFIER(!point_du_rail(GRAIN) && son_forme(son()) == FORME_PATCH, "éteinte : pas de point dans le rail, un patch");
    pastille_libre(GRAIN, "éteinte");
    banc_toucher(CIBLE_INTER, GRAIN);
    banc_attendre(2);
    VERIFIER(son_valeur(R_GRAIN_ON) == 1 && son_pousse(son(), GRAIN), "l'interrupteur au stylet");
    VERIFIER(point_du_rail(GRAIN) && son_forme(son()) == FORME_SAMPLE, "allumée : le point du rail, un sample");
    pastille_libre(GRAIN, "allumée");
    banc_capture("Push-Grain-socle");
    // A seul sur une case à course : l'interrupteur.
    page_focus_poser(0);
    banc_touche(KEY_A);
    VERIFIER(!son_pousse(son(), GRAIN), "A sur SIZE bascule");
    // A + → règle la case.
    int taille = son_valeur(R_GRAIN_SIZE);
    banc_tenir(KEY_A, 2);
    banc_tenir(KEY_A | KEY_RIGHT, 1);
    banc_attendre(2);
    VERIFIER(son_valeur(R_GRAIN_SIZE) == taille + 1 && !son_pousse(son(), GRAIN), "A + → sur SIZE : %d", son_valeur(R_GRAIN_SIZE));
}
ESSAI_PAGE("push_grain", essai)
