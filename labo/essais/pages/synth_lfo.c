// TakoTakt Lab : l'essai de la page synth_lfo (fiche L12), sur la fausse DS.
//
// Planche : Synth-Lfo. La forme du LFO et son point, les quatre tirettes au
// stylet et aux touches, la tirette sans objet (la largeur sans carré).

#include "banc.h"
#include "coeur/synthe_interne.h"      // LFO_…, FORME_…
#include "faux_ds.h"

#define GAUCHE 8
#define LARGEUR_COURBE 132

static int pixel(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] & 0x7FFF;
}

// La rangée la plus haute allumée d'une colonne de la courbe (0 : rien).
static int rangee(int x)
{
    for (int y = 34; y < 92; y++)
        if (y != 62 && pixel(x, y) != 0)
            return y;
    return 0;
}

// La courbe, résumée : sans le point ni le trait du milieu.
static uint32_t empreinte(void)
{
    uint32_t h = 2166136261u;
    for (int x = GAUCHE; x < GAUCHE + LARGEUR_COURBE; x += 3)
        h = (h ^ (uint32_t)rangee(x)) * 16777619u;
    return h;
}

static void essai(void)
{
    banc_titre("synth_lfo");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_lfo"), "la page ne s'ouvre pas");
    page_focus_poser(1);                    // RATE, comme sur la planche
    banc_attendre(150);                     // le point avance
    banc_capture("Synth-Lfo");

    // La forme : chacune sa courbe. Triangle : du bas, deux sommets (un quart et
    // trois quarts). Carré : haut ou bas, rien entre.
    son_regler(P_LFO_FORME, LFO_TRIANGLE);
    banc_attendre(1);
    uint32_t tri = empreinte();
    VERIFIER(rangee(GAUCHE + 33) <= 40 && rangee(GAUCHE + 99) <= 40 && rangee(GAUCHE + 3) >= 75,
             "triangle : %d, %d, %d", rangee(GAUCHE + 33), rangee(GAUCHE + 99), rangee(GAUCHE + 3));
    static const int FORMES[] = { LFO_CARRE, LFO_SCIE, LFO_HASARD, LFO_SINUS };
    uint32_t vues[5] = { tri, 0, 0, 0, 0 };
    for (int i = 0; i < 4; i++)
    {
        son_regler(P_LFO_FORME, FORMES[i]);
        banc_attendre(1);
        vues[i + 1] = empreinte();
        for (int j = 0; j <= i; j++)
            VERIFIER(vues[i + 1] != vues[j], "les formes %d et %d se dessinent pareil", i + 1, j);
    }
    son_regler(P_LFO_FORME, LFO_CARRE);
    banc_attendre(1);
    VERIFIER(rangee(GAUCHE + 16) <= 40 && rangee(GAUCHE + 49) >= 75, "carré : %d puis %d", rangee(GAUCHE + 16),
             rangee(GAUCHE + 49));
    son_regler(P_LFO_FORME, LFO_TRIANGLE);

    // Le point avance avec le LFO : à 0,33 Hz, deux tours en six secondes.
    son_regler(P_LFO_VITESSE, 40);
    banc_attendre(4);
    static uint16_t avant[HAUTEUR * LARGEUR];
    memcpy(avant, dessin_image(BAS), sizeof(avant));
    banc_attendre(60);
    VERIFIER(memcmp(avant, dessin_image(BAS), sizeof(avant)) != 0, "le point ne bouge pas");
    // À 20 Hz le point saute d'une image à l'autre : les images restent justes.
    son_regler(P_LFO_VITESSE, 127);
    banc_attendre(20);

    // Les quatre tirettes, chacune son réglage et sa case.
    static const struct
    {
        int param, place;
    } T[4] = { { P_LFO_HAUTEUR, 2 }, { P_LFO_FILTRE, 3 }, { P_LFO_LARGEUR, 4 }, { P_TREMOLO, 5 } };
    son_regler(P_FORME2, FORME_CARRE);      // la largeur a un objet
    banc_attendre(1);
    for (int k = 0; k < 4; k++)
    {
        int x = 168 + 24 * k;
        VERIFIER(banc_presente(CIBLE_POIGNEE, k), "la tirette %d", k);
        int autres[4];
        for (int j = 0; j < 4; j++)
            autres[j] = son_valeur(T[j].param);
        banc_glisser(x, 80, x, 30);
        VERIFIER(son_valeur(T[k].param) == 127 && page_focus() == T[k].place, "tirette %d en haut : %d, case %d", k,
                 son_valeur(T[k].param), page_focus());
        VERIFIER(pixel(x, 35) != 0, "la barre en haut");
        banc_stylet(x, 57);
        VERIFIER(son_valeur(T[k].param) > 55 && son_valeur(T[k].param) < 72, "à mi-course : %d", son_valeur(T[k].param));
        banc_glisser(x, 57, x, 95);
        VERIFIER(son_valeur(T[k].param) == 0, "tirette %d en bas : %d", k, son_valeur(T[k].param));
        for (int j = 0; j < 4; j++)
            if (j != k)
                VERIFIER(son_valeur(T[j].param) == autres[j], "la tirette %d a bougé la %d", k, j);
    }
    // Aux touches : A tenu + droite sur FILTER.
    page_focus_poser(3);
    int f = son_valeur(P_LFO_FILTRE);
    banc_image(KEY_A, false, 0, 0);
    banc_image(KEY_A | KEY_RIGHT, false, 0, 0);
    banc_image(0, false, 0, 0);
    VERIFIER(son_valeur(P_LFO_FILTRE) == f + 1, "A + droite sur FILTER : %d", son_valeur(P_LFO_FILTRE));
    // Et A seul sur SHAPE : la forme suivante, la courbe la suit.
    page_focus_poser(0);
    uint32_t g = empreinte();
    banc_touche(KEY_A);
    banc_attendre(1);
    VERIFIER(son_valeur(P_LFO_FORME) == LFO_CARRE && empreinte() != g, "A seul sur SHAPE : %d", son_valeur(P_LFO_FORME));

    // Sans carré, la largeur n'a pas d'objet : plus de tirette à attraper.
    son_regler(P_FORME1, FORME_SCIE);
    son_regler(P_FORME2, FORME_SCIE);
    banc_attendre(1);
    int w = son_valeur(P_LFO_LARGEUR);
    VERIFIER(!banc_presente(CIBLE_POIGNEE, 2), "WIDTH sans objet : pas de cible");
    banc_glisser(216, 80, 216, 30);
    VERIFIER(son_valeur(P_LFO_LARGEUR) == w, "WIDTH sans objet a bougé : %d", son_valeur(P_LFO_LARGEUR));
    VERIFIER(banc_presente(CIBLE_POIGNEE, 0) && banc_presente(CIBLE_POIGNEE, 3), "les trois autres restent");
}
ESSAI_PAGE("synth_lfo", essai)
