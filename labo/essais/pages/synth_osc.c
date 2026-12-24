// TakoTakt Lab : l'essai de la page synth_osc (fiche L10), sur la fausse DS.
//
// Planche : Synth-Osc. La page n'a rien à attraper : ce qui se vérifie, c'est
// que les deux ondes suivent WAVE, WIDTH, MODE et la hauteur de l'oscillateur 2.
// Les ondes se comptent sur la rangée du milieu : un carré n'y passe que par
// ses montées et ses descentes.

#include "banc.h"
#include "coeur/synthe_interne.h"    // FORME_…
#include "faux_ds.h"

#define RANGEE 68
#define G0 14
#define D0 146
#define ONDE_L 97

// Les colonnes d'un cadre où l'onde coupe la rangée « y ».
static int colonnes(int x0, int y)
{
    int n = 0;
    for (int x = x0; x < x0 + ONDE_L; x++)
        n += (dessin_image(BAS)[y * LARGEUR + x] & 0x7FFF) != 0;
    return n;
}

// Ce que montre un cadre, résumé.
static uint32_t empreinte(int x0)
{
    uint32_t h = 2166136261u;
    for (int y = 46; y < 92; y++)
        for (int x = x0; x < x0 + ONDE_L; x++)
            h = (h ^ (dessin_image(BAS)[y * LARGEUR + x] & 0x7FFF)) * 16777619u;
    return h;
}

static void regler(int id, int v)
{
    son_regler(id, v);
    banc_image(0, false, 0, 0);
}

static void essai(void)
{
    banc_titre("synth_osc");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_osc"), "la page ne s'ouvre pas");
    page_focus_poser(3);                    // FINE, comme sur la planche
    banc_attendre(8);
    banc_capture("Synth-Osc");

    // Deux carrés égaux : deux tours, donc quatre traits verticaux.
    regler(P_FORME1, FORME_CARRE);
    regler(P_FORME2, FORME_CARRE);
    regler(P_DESACCORD, 50);
    VERIFIER(colonnes(G0, RANGEE) == 4 && colonnes(D0, RANGEE) == 4, "carrés : %d et %d traits",
             colonnes(G0, RANGEE), colonnes(D0, RANGEE));

    // SEMI à +12 : l'oscillateur 2 tourne deux fois plus vite, pas la 1.
    regler(P_DEMITONS, 36);
    VERIFIER(colonnes(G0, RANGEE) == 4 && colonnes(D0, RANGEE) == 8, "à l'octave : %d et %d traits",
             colonnes(G0, RANGEE), colonnes(D0, RANGEE));
    regler(P_DEMITONS, 24);

    // WIDTH : le palier haut d'un carré mince est court.
    int large = colonnes(G0, 51);
    regler(P_LARGEUR, 127);
    int mince = colonnes(G0, 51);
    VERIFIER(large > 40 && mince > 0 && mince < 14, "la largeur : %d colonnes hautes à 0, %d à 127", large, mince);
    regler(P_LARGEUR, 0);

    // MODE : chacun change ce qu'il dit.
    regler(P_FORME1, FORME_SCIE);
    regler(P_FORME2, FORME_SCIE);
    regler(P_DEMITONS, 31);
    uint32_t g = empreinte(G0), d = empreinte(D0);
    regler(P_MODE, MODE_SYNC);
    VERIFIER(empreinte(G0) == g && empreinte(D0) != d, "Sync : l'onde 2 repart avec la 1, la 1 ne bouge pas");
    regler(P_MODE, MODE_ANNEAU);
    VERIFIER(empreinte(G0) == g && empreinte(D0) != d, "Ring : à droite, le produit");
    regler(P_MODE, MODE_FM);
    uint32_t sans = empreinte(G0);
    VERIFIER(sans != g && empreinte(D0) == d, "FM : à gauche un sinus, à droite l'onde 2");
    regler(P_FM, 90);
    VERIFIER(empreinte(G0) != sans, "FM : l'indice plie le sinus");
    // Hors du mode FM, FM n'a pas d'effet.
    regler(P_MODE, MODE_MIX);
    VERIFIER(empreinte(G0) == g && empreinte(D0) == d, "Mix : FM sans effet");

    // Le bruit se dessine, et ne change pas d'une image à l'autre.
    regler(P_FORME2, FORME_BRUIT);
    uint32_t bruit = empreinte(D0);
    banc_attendre(4);
    VERIFIER(empreinte(D0) == bruit && bruit != d, "le bruit");

    // Au stylet sur une case : WAVE 1 passe au choix suivant, l'onde le suit.
    regler(P_FORME2, FORME_SCIE);
    regler(P_FORME1, FORME_SCIE);
    uint32_t avant = empreinte(G0);
    banc_toucher(CIBLE_CASE, 0);
    VERIFIER(son_valeur(P_FORME1) == FORME_CARRE && empreinte(G0) != avant, "toucher WAVE 1 : %d", son_valeur(P_FORME1));
    // Aux touches : A seul sur WAVE 1.
    page_focus_poser(0);
    avant = empreinte(G0);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(P_FORME1) == FORME_TRIANGLE && empreinte(G0) != avant, "A seul sur WAVE 1 : %d",
             son_valeur(P_FORME1));
}
ESSAI_PAGE("synth_osc", essai)
