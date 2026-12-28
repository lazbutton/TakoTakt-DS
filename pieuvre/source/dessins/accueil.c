// À L'ALLUMAGE : la pieuvre du logo, l'onde d'un coup de kick, et le nom (`maquette/dessins/pieuvre.js`). Porté à son image de repos,
// la seule que le jeu montre : l'accueil dure une seconde et demie, le temps que la carte se lise. Rien ne le fait vivre.
#include "poulpe.h"
#include "dessins.h"

#define X PT(24)
void dessin_accueil(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)E; (void)M;
    // la moitié gauche, du bout du bras au sommet de la tête ; l'autre est son miroir
    static pt_t P[2 * 7 * (BEZIER_POINTS + 1)]; int n = 0;
    static const int16_t S[5][2] = { { PT(3), PT(41) }, { PT(6), PT(38) }, { PT(10), PT(45) }, { PT(14), PT(36) }, { PT(18), PT(52) } };
    #define B(a, b, c, d) n += bezier(P + n, a, b, c, d, 0)
    for (int i = 1; i < 5; i++)
    {
        const pt_t a = pt(S[i - 1][0], S[i - 1][1]), d = pt(S[i][0], S[i][1]); const int w = (d.x - a.x) * PART(0.62) / 256;
        B(a, pt(a.x + w, a.y), pt(d.x - w, d.y), d);
    }
    B(pt(PT(18), PT(52)), pt(PT(20.6), PT(52)), pt(PT(21), PT(45)), pt(PT(21), PT(40)));
    B(pt(PT(21), PT(40)), pt(PT(21), PT(35.5)), pt(PT(13), PT(32)), pt(PT(13), PT(24)));
    B(pt(PT(13), PT(24)), pt(PT(13), PT(17.925)), pt(PT(17.925), PT(13)), pt(X, PT(13)));
    #undef B
    for (int i = n - 2; i >= 0; i--) P[2 * n - 2 - i] = pt(2 * X - P[i].x, P[i].y);
    trait(V, P, 2 * n - 1, GRIS(15));
    yeux(V, &(poulpe_t){ .x = X, .y = PT(40) }, true, true, 0, 0, PT(2), GRIS(15));
    for (int i = 0; i < 8; i++) texte(V, 3, PT(49 + i * 10), PT(26), (char[2]){ "TAKOTAKT"[i], 0 }, GRIS(15));
}
