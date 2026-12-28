// ÉCRAN, L'ACCENT : des crayons de couleur (`maquette/dessins-neufs/crayons.js`). Un crayon par teinte ; celui qu'on a choisi est sorti
// du rang, la pointe sur la feuille, et le trait qui part de sa pointe est de sa couleur. v : l'accent (0 à 3).
// La pieuvre cachée entre par le bord de la feuille et marche sur le trait, vers le crayon.
#include "dessins.h"
#include "poulpe.h"

#define FEUILLE PT(55)

static const int16_t XS[4] = { PT(73), PT(87), PT(101), PT(115) };
static const uint8_t TEINTES[4] = { ROSE, LILAS, MENTHE, AMBRE };

// Un crayon debout, la pointe en bas, en (x, y)
static void crayon(const vue_t *V, int x, int y, int gris)
{
    pt_t *P = brouillon;
    int n = 0;
    P[n++] = pt(x - PT(3), y - PT(7));
    P[n++] = pt(x - PT(3), y - PT(32));
    n += arc(P + n, x, y - PT(32), PT(3), PT(2.2), TOUR(-0.25), TOUR(0.25), 0);
    P[n++] = pt(x + PT(3), y - PT(7));
    P[n++] = pt(x, y);
    P[n++] = pt(x - PT(3), y - PT(7));
    P[n++] = pt(x + PT(3), y - PT(7));
    trait(V, P, n, gris);
    ligne(V, x - PT(3), y - PT(28), x + PT(3), y - PT(28), gris * 7 / 10);
    ligne(V, x, y - PT(28), x, y - PT(8), gris * 2 / 5);
    ligne(V, x - PT(1.1), y - PT(2.6), x + PT(1.1), y - PT(2.6), gris * 4 / 5);
}

void dessin_crayons(const vue_t *V, const etat_t *E, const musique_t *M)
{
    static const char *const NOMS[4] = { "ROSE", "LILAC", "MINT", "AMBER" };
    const int choisi = borne(E->v[0], 0, 3);
    for (int k = 0; k < 4; k++)
    {
        const vue_t T = vue_teinte(V, TEINTES[k]);
        crayon(&T, XS[k], k == choisi ? FEUILLE - PT(1) : FEUILLE - PT(13), k == choisi ? GRIS(15) : GRIS(7));
    }

    // Ce qu'il trace : un trait souple, de sa pointe jusqu'au bord de la feuille, qui ondule à peine (2,6 points, une onde de 41)
    const vue_t T = vue_teinte(V, TEINTES[choisi]);
    const int x0 = XS[choisi] / PT(1), derive = (int)((M->position * 521u) >> 6);       // 0,2 radian par pas
    pt_t *P = brouillon;
    int n = 0;
    for (int x = x0;; x = maxi(3, x - 3))
    {
        const int d = x0 - x, ampleur = (PT(2.6) * mini(256, d * 256 / 12)) >> 8;
        const int k = PART(0.55) + ((PART(0.45) * sinus(d * 454)) >> 14);                 // d / 23 radians
        P[n++] = pt(PT(x), FEUILLE + ((((ampleur * k) >> 8) * sinus(d * 1605 - derive)) >> 14));      // d / 6,5 radians
        if (x == 3)
            break;
    }
    trait(&T, P, n, GRIS(15));

    texte(V, 4, PT(1), PT(1), NOMS[choisi], GRIS(15));
    texte(V, 0, PT(2), PT(22), "ACCENT", E->actif == 0 ? GRIS(15) : GRIS(7));

    if (E->cachette)
    {
        const int x = PT(12) + (int)(M->position * 3u / 10u % (uint32_t)PT(40)) - (255 - E->cachette) * PT(26) / 255;
        mini_pieuvre(V, x, FEUILLE - PT(0.5), &(mini_t){ .pose = MARCHE, .r = PT(3.2), .temps = (int)(M->position * 64), .du = PT(0.4) });
    }
}
