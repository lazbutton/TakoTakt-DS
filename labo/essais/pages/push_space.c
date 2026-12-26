// TakoTakt Lab : l'essai de la page push_space (fiche L17), sur la fausse DS.
//
// Planche : Push-Space. Les échos (PRE, SIZE), la queue et le trait de DECAY,
// le carré au stylet et aux touches.

#include "push_essai.h"

enum { C_TYPE, C_SIZE, C_DECAY, C_DAMP, C_PRE };

// La colonne du trait en tirets de DECAY (depuis le coin du graphe), ou −1.
static int trait(void)
{
    for (int x = 40; x < 240; x++)
    {
        int n = 0;
        for (int y = 32; y < 76; y++)
            n += point(8 + x, y) == SECOND_;
        if (n >= 16)
            return x;
    }
    return -1;
}

static bool echo(int colonne, int hauteur)
{
    for (int y = 90 - hauteur; y < 89; y++)
        if (point(8 + colonne, y) != TEXTE_)
            return false;
    return point(8 + colonne, 90 - hauteur - 1) != TEXTE_;
}

static void essai(void)
{
    banc_titre("push_space : la planche");
    banc_demarrer();
    son_regler(R_STACK_ON, 1);
    VERIFIER(banc_ouvrir("push_space"), "la page ne s'ouvre pas");
    banc_toucher(CIBLE_INTER, 3);
    VERIFIER(son_valeur(R_SPACE_ON) == 1, "l'interrupteur au stylet");
    page_focus_poser(C_DECAY);
    banc_attendre(30);
    banc_capture("Push-Space");
    VERIFIER(point_du_rail(0) && point_du_rail(3), "les points du rail");
    // Les places de la planche : les cinq échos, le trait à 192, le carré à 182.
    static const int X[5] = { 6, 14, 19, 27, 33 }, H[5] = { 50, 34, 40, 26, 30 };
    for (int i = 0; i < 5; i++)
        VERIFIER(echo(X[i], H[i]), "l'écho %d à la colonne %d, haut de %d", i, X[i], H[i]);
    VERIFIER(trait() == 192, "le trait de DECAY à %d", trait());
    int x, y;
    if (!carre(0, &x, &y))
        return;
    VERIFIER(x == 8 + 182 && abs(y - (28 + 59)) <= 1, "le carré sur la queue : (%d, %d)", x, y);
    VERIFIER(point(8 + 40, 28 + 32) == BLANC_, "la queue part à 40, 30 de haut");
    VERIFIER(point(8 + 120, 89) == (K_NUIT | 0x8000), "son aire");

    banc_titre("push_space : DECAY, PRE, SIZE");
    son_regler(R_SPACE_DECAY, 0);
    banc_attendre(2);
    VERIFIER(trait() == 64, "DECAY au plus court : %d", trait());
    son_regler(R_SPACE_DECAY, 100);
    banc_attendre(2);
    VERIFIER(trait() == 236, "DECAY au plus long : %d", trait());
    banc_capture("Push-Space-Long");
    son_regler(R_SPACE_DECAY, 64);
    son_regler(R_SPACE_PRE, 100);
    banc_attendre(2);
    VERIFIER(echo(14, 50), "PRE à 100 ms : les échos 8 colonnes plus loin");
    son_regler(R_SPACE_PRE, 20);
    son_regler(R_SPACE_SIZE, 0);
    banc_attendre(2);
    VERIFIER(echo(3, 50) && echo(14, 30), "SIZE au plus petit : les échos serrés");
    son_regler(R_SPACE_SIZE, 100);
    son_regler(R_SPACE_PRE, 100);
    son_regler(R_SPACE_DECAY, 0);
    banc_attendre(2);
    VERIFIER(carre(0, &x, &y) && x > 8 + 63, "tout au plus, DECAY au moins : le carré après le départ (%d)", x);
    pastille_libre(3, "extrêmes");
    son_regler(R_SPACE_SIZE, 60);
    son_regler(R_SPACE_PRE, 20);
    son_regler(R_SPACE_DECAY, 64);

    banc_titre("push_space : le carré au stylet");
    banc_attendre(2);
    page_focus_poser(C_TYPE);
    carre(0, &x, &y);
    banc_poser(x, y);
    banc_poser(x, y);
    VERIFIER(son_valeur(R_SPACE_DECAY) == 64 && page_focus() == C_DECAY, "posé : %d, croix %d", son_valeur(R_SPACE_DECAY),
             page_focus());
    banc_poser(x - 20, y - 8);
    banc_poser(x - 20, y - 8);
    VERIFIER(son_valeur(R_SPACE_DECAY) == 54, "20 colonnes à gauche : DECAY %d", son_valeur(R_SPACE_DECAY));
    banc_lever();
    banc_attendre(2);
    VERIFIER(trait() == 172, "le trait suit : %d", trait());
    carre(0, &x, &y);
    banc_glisser(x, y, 255, y);
    VERIFIER(son_valeur(R_SPACE_DECAY) == 100, "tiré à droite : %d", son_valeur(R_SPACE_DECAY));
    carre(0, &x, &y);
    banc_glisser(x, y, 0, y);
    VERIFIER(son_valeur(R_SPACE_DECAY) == 0, "tiré à gauche : %d", son_valeur(R_SPACE_DECAY));

    banc_titre("push_space : aux touches");
    page_focus_poser(C_DECAY);
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_UP, false, 0, 0);
    banc_attendre(2);
    VERIFIER(son_valeur(R_SPACE_DECAY) == 10, "A tenu, en haut : %d", son_valeur(R_SPACE_DECAY));
    page_focus_poser(C_TYPE);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_SPACE_TYPE) == 2, "TYPE par A : %d", son_valeur(R_SPACE_TYPE));
    page_focus_poser(C_DECAY);
    bool avant = son_pousse(son(), 3);
    banc_touche(KEY_A);
    VERIFIER(son_pousse(son(), 3) != avant, "A sur DECAY bascule");
    son_regler(R_SPACE_ON, 0);
    banc_attendre(2);
    VERIFIER(!echo(6, 50) && point(14, 60) == MARQUE_, "éteint : les échos en gris");
}
ESSAI_PAGE("push_space", essai)
