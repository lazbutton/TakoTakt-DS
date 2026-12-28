// RÉGLAGES, MIDI, RÉSEAUX : des coquillages sur le sable (`maquette/dessins-neufs/coquillages.js`). Un par réseau trouvé ; plus le signal
// est fort, plus il est gros. Ouvert, on y entre sans clé, et sa perle se voit ; fermé, il lui en faut une. Celui qu'on a rejoint, on y
// entend la mer. Tant qu'on cherche, la vague monte et se retire. plus : une plage_t (reseaux.h).
//
// Porté avec le titre et ce qu'il dit donnés par la page. Celui qu'on a choisi reste découvert pendant la recherche : sur la DS, elle dure
// tant qu'on n'a rien rejoint, et c'est pendant ce temps qu'on choisit.
#include "reseaux.h"
#include "poulpe.h"
#include "../trait/tampon.h"

#define SABLE PT(49)
static const int16_t PLACES[4] = { PT(20), PT(49), PT(78), PT(107) }, RAYON[3] = { PT(6), PT(8.5), PT(11) };

static void une_perle(const vue_t *V, int x, int y, int gris, int quoi)
{
    (void)quoi; pt_t *P = brouillon; const int n = arc(P, x, y, PT(1.5), PT(1.5), 0, TOUR(1), 0); cacher(V, P, n); trait(V, P, n, gris);
}
// Ouvert : une coquille en éventail, ses côtes, et sa perle au pied.
static void eventail(const vue_t *V, int x, int r, int gris)
{
    pt_t *P = brouillon; const int cy = SABLE - r / 2, cotes = r > PT(8) ? 5 : 3, pas = r > PT(8) ? TOUR(0.105) : TOUR(0.17); int n = 0;
    P[n++] = pt(x - PT(1.8), SABLE); n += arc(P + n, x, cy, r, r * 4 / 5, -TOUR(0.3), TOUR(0.3), 0); P[n++] = pt(x + PT(1.8), SABLE); P[n++] = P[0];
    cacher(V, P, n); trait(V, P, n, gris);
    for (int i = 0; i < cotes; i++)
    {
        const int a = (i - cotes / 2) * pas, u = (r - PT(1.7)) * (sinus(a) >> 6) / 256, w = cy - (r * 4 / 5 - PT(1.5)) * (cosinus(a) >> 6) / 256;
        ligne(V, x + u * 4 / 25, SABLE - PT(1.4), x + u, w, gris * 11 / 20);
    }
    tampon(V, une_perle, 0, x, SABLE + PT(3), gris, (boite_t){ PT(-2.5), PT(-2.5), PT(2.5), PT(2.5) });
}
// Fermé : deux valves serrées, lisses.
static void palourde(const vue_t *V, int x, int r, int gris)
{
    pt_t *P = brouillon; const int w = r * 19 / 20, h = r * 31 / 50, y = SABLE - h * 9 / 20; int n;
    n = bezier(P, pt(x - w, y), pt(x - w * 3 / 5, y - h * 23 / 20), pt(x + w * 3 / 5, y - h * 23 / 20), pt(x + w, y), 0) - 1;
    n += bezier(P + n, pt(x + w, y), pt(x + w / 2, y + h * 3 / 4), pt(x - w / 2, y + h * 3 / 4), pt(x - w, y), 0);
    cacher(V, P, n); trait(V, P, n, gris);
    trait(V, P, bezier(P, pt(x - w + PT(1), y), pt(x - w * 2 / 5, y - h * 17 / 50), pt(x + w * 2 / 5, y - h * 17 / 50), pt(x + w - PT(1), y), 0), gris * 11 / 20);
}

void dessin_coquillages(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M; const plage_t *Q = E->plus; const int flux = sinus((int)(Q->temps * 16)) >> 6, maree = (Q->cherche ? PT(4) : PT(0.6)) * flux / 256;
    // le sable, puis l'eau qui va et vient
    trait_tirets(V, (pt_t[2]){ pt(0, SABLE + PT(0.5)), pt(PT(127), SABLE + PT(0.5)) }, 2, GRIS(4), (tirets_t){ PT(1), PT(3), 0 });
    pt_t *P = brouillon; int n = 0;
    for (int x = 0; x <= PT(126); x += PT(4.5)) P[n++] = pt(x, SABLE + PT(10) - maree + ((PT(0.9) * (sinus(x * 31 + (int)(Q->temps * 3129u >> 8)) >> 6)) >> 8));
    trait(V, P, n, Q->cherche ? GRIS(9) : GRIS(5));
    for (int i = 0; i < Q->nb && i < 4; i++)
    {
        const int x = PLACES[i], r = RAYON[borne(Q->C[i].force, 1, 3) - 1]; const bool la = i == Q->rejoint, vif = la || i == Q->choisi;
        if (i == 2) souffler();
        if (Q->cherche && !vif && flux > PART(0.55) - i * PART(0.3)) continue;        // il sort du sable quand la vague s'en va
        (Q->C[i].ouvert ? eventail : palourde)(V, x, r, vif ? GRIS(15) : GRIS(8));
        if (la) for (int k = 0; k < 2; k++)
        {   // rejoint : on entend la mer
            const int de = k * PT(3) + (int)(Q->temps % 1024) * PT(3) / 1024, d = r + PT(3) + de;
            trait(V, P, arc(P, x, SABLE - r / 2, d, Q->C[i].ouvert ? d * 4 / 5 : d * 31 / 50, -TOUR(0.085), TOUR(0.085), 0), GRIS(13) * (PT(9) - de) / PT(9));
        }
    }
    texte_au_plus_grand(V, PT(1), PT(1), Q->titre, 124, Q->eteint ? GRIS(6) : GRIS(15), 3); texte(V, 0, PT(2), PT(17), Q->dit, GRIS(7));

    // La pieuvre cachée : à marée basse, sa tête sort du sable au bout de la plage, là où il n'y a pas de coquillage.
    if (E->cachette && !Q->cherche && Q->nb < 4) { const vue_t F = vue_fenetre(V, 0, 26, 127, 49); mini_pieuvre(&F, PLACES[3] + PT(4), SABLE + (255 - E->cachette) * PT(9) / 255, &(mini_t){ .pose = GUETTE, .r = PT(4), .du = PT(-0.3), .transparente = true }); }
}
