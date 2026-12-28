// LIVE : une grande roue, la nuit (`maquette/dessins-ds/roue.js`). Une cabine par scène ; celle qu'on entend est en haut, blanche. La jante
// est son cycle, un trait par mesure : les jouées s'éteignent. Tout est dans `plus`, un roue_t.
//
// La maquette ne montre jamais une scène qui attend. Ici, ce qui attend est en ambre, d'un bout à l'autre : le nombre (il compte alors à
// rebours), la suivante, sa cabine, et les mesures de la jante qui restent avant le départ. Rien n'attend : le nombre est la mesure où l'on
// est, et la roue, qui avait commencé à tourner, revient dans la dernière mesure du cycle (la scène recommence ; dans la maquette, la roue
// amenait la suivante en haut, puis sautait en arrière).
//
// Porté sans ce que la page ne lui donne jamais : l'énergie et ses ampoules, une molette tournée.
#include "../trait/tampon.h"
#include "poulpe.h"
#include "roue.h"

#define CX PT(96)
#define CY PT(25)
#define R PT(23)
#define SOL PT(57)

// Une cabine pendue en (x, y) : un toit rond, une nacelle ; celle qui joue est plus grande d'un point (`g`).
static void cabine(const vue_t *V, int x, int y, int gris, int g)
{
    const int l = PT(3) + PT(g), b = y + PT(5) + PT(g);
    #define P_(a, c) pt(x + (a), c)
    cacher(V, (pt_t[8]){ P_(-l, y + PT(3)), P_(-l + PT(1), y + PT(2)), P_(l - PT(1), y + PT(2)), P_(l, y + PT(3)), P_(l, b), P_(l - PT(1), b + PT(2)), P_(-l + PT(1), b + PT(2)), P_(-l, b) }, 8);
    ligne(V, x, y, x, y + PT(2), gris);
    trait(V, (pt_t[6]){ P_(-l, b - PT(1)), P_(-l, y + PT(3)), P_(-l + PT(1), y + PT(2)), P_(l - PT(1), y + PT(2)), P_(l, y + PT(3)), P_(l, b - PT(1)) }, 6, gris);
    trait(V, (pt_t[5]){ P_(-l, b), P_(l, b), P_(l - PT(1), b + PT(2)), P_(-l + PT(1), b + PT(2)), P_(-l, b) }, 5, gris);
    #undef P_
}
static void moyeu(const vue_t *V, int x, int y, int gris, int quoi) { (void)quoi; pt_t P[24]; cacher(V, P, arc(P, x, y, PT(2), PT(2), 0, TOUR(1), 0)); trait(V, P, arc(P, x, y, PT(2), PT(2), 0, TOUR(1), 0), gris); }
static void poser(const vue_t *V, pt_t p, int gris, int g) { tampon(V, cabine, g, p.x, p.y, gris, (boite_t){ PT(-5), PT(-1), PT(5), PT(9) }); }

// La scène qui joue, plus ce qui en est fait. Si l'on part plus tôt ou plus loin, elle se rattrape dans la dernière mesure ; rien ne part avant
// la fin du cycle : elle revient.
int32_t roue_place(const roue_t *Q)
{
    const int32_t fin = MESURES(Q->mesures), ici = mini(Q->fait, fin); const bool part = Q->attend && ici + Q->reste <= fin;
    const int32_t depart = part ? ici + Q->reste : fin;
    int saut = part && Q->suit >= 0 ? (Q->suit - Q->joue + Q->nb) % Q->nb : 0;
    if (!saut && (Q->nb == 1 || (part && Q->suit >= 0))) saut = Q->nb;             // la même, encore : un tour entier
    return Q->joue * 65536 + ici * 256 / Q->mesures + (saut * 65536 - depart * 256 / Q->mesures) / 256 * lisse(256 - (depart - ici));
}

void dessin_roue(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const roue_t *Q = E->plus; const int N = Q->nb, m = Q->mesures; const int32_t fin = MESURES(m), ici = mini(Q->fait, fin); const vue_t A = vue_teinte(V, AMBRE); const int32_t place = roue_place(Q);
    const int eclat = Q->arret || M->coup[0].age >= JAMAIS ? 256 : decroit(M->coup[0].age * 3 / 5), attente = mel(GRIS(10), GRIS(14), eclat);
    pt_t C[ROUE_CABINES]; int angles[ROUE_CABINES]; for (int k = 0; k < N; k++) { angles[k] = (place - k * 65536) / N; C[k] = sur(CX, CY, R, angles[k]); }

    // les rayons, les jambes, le sol, le moyeu
    const int rayons = N > 1 ? N : 6;                  // (une seule scène : six rayons, une cabine)
    for (int k = 0; k < rayons; k++) { const int q = N > 1 ? angles[k] : angles[0] + k * TOUR(1) / 6; const pt_t a = sur(CX, CY, PT(3), q), b = sur(CX, CY, PT(22), q); ligne(V, a.x, a.y, b.x, b.y, GRIS(3)); }
    ligne(V, CX, CY, PT(80), SOL, GRIS(10)); ligne(V, CX, CY, PT(112), SOL, GRIS(10)); ligne(V, PT(69), SOL, PT(123), SOL, GRIS(7));
    tampon(V, moyeu, 0, CX, CY, GRIS(11), (boite_t){ PT(-3), PT(-3), PT(3), PT(3) });

    // la jante, un trait par mesure : jouée ; d'ici au départ ; après (rien n'attend : celle où l'on est, puis les autres)
    // (un point tous les quarantièmes de tour : la corde s'écarte du cercle d'un septième de pixel, et le crayon paie chaque point)
    const int vide = m > 1 ? mini(32768 / m, TOUR(0.01799)) : 0; const int32_t depart = Q->attend ? ici + Q->reste : 0;
    for (int i = 0; i < m; i++)
    {
        if (i == 32) souffler();
        const bool avant = Q->attend ? MESURES(i) < depart : MESURES(i) < ici + 256, jouee = MESURES(i + 1) <= ici;
        const int de = i * 65536 / m + vide / 2, long_ = 65536 / m - vide, n = long_ * 40 / 65536 + 1; pt_t *P = brouillon;
        for (int j = 0; j <= n; j++) P[j] = sur(CX, CY, R, de + long_ * j / n);
        trait(!jouee && avant && Q->attend ? &A : V, P, n + 1, jouee ? GRIS(3) : avant ? GRIS(15) : Q->attend ? GRIS(7) : GRIS(8));
    }

    // les cabines : celle qui joue et celle qui vient, par-dessus les autres
    for (int k = 0; k < N; k++) if (k != Q->joue && k != Q->suit) poser(V, C[k], GRIS(6), 0);
    if (Q->suit >= 0 && Q->suit != Q->joue) poser(Q->attend ? &A : V, C[Q->suit], Q->attend ? attente : mel(GRIS(6), GRIS(12), eclat), 0);
    if (Q->attend && Q->suit == Q->joue) poser(&A, C[Q->joue], attente, 1); else poser(V, C[Q->joue], GRIS(15), 1);
    souffler();

    // ce qui joue (un long nom, en petit, passe au-dessus de la roue), où on en est ; la suivante, et quand
    char t[48]; const char *titre = Q->titre; int r = 4; while (r > 2 && largeur_texte(r, Q->titre) > 64) r--;
    for (int n = 11; n > 1 && largeur_texte(r, titre) > 74; n--) { court(t, sizeof t, Q->titre, n); titre = t; }
    texte(V, r, PT(1), PT(1), titre, GRIS(15));
    char c[8]; if (Q->compte < 10) { c[0] = '0'; nombre(c + 1, Q->compte, false); } else nombre(c, Q->compte, false);
    const vue_t *K = Q->ambre ? &A : V; const int l = texte(K, 5, PT(1), PT(23), c, GRIS(15));
    if (Q->unite) texte(K, 0, PT(l + 4), PT(40), Q->unite, GRIS(15));
    if (!Q->quand) { texte(K, 0, PT(1), PT(50), Q->suite, GRIS(15)); texte(V, 0, PT(1), PT(59), Q->sous, GRIS(7)); }
    else
    {
        static const char *const NOMS[2] = { "NEXT", "WHEN" };
        for (int i = 0; i < 2; i++)
        {
            if (!i) bref(t, sizeof t, Q->suite, 30);
            const char *s = i ? Q->quand : t;
            const int large = largeur_texte(0, s);         // (un nom de six lettres part du bord : « 4 BARS » le toucherait)
            texte(Q->attend && !i ? &A : V, 0, large > 26 ? PT(33 * i + 1) : PT(16 + i * 32) - (large + 6) / 2 * PT(1) + PT(3), PT(50), s, Q->attend && !i ? GRIS(15) : GRIS(11));
            texte_au_centre(V, 0, PT(16 + i * 32), PT(59), NOMS[i], GRIS(7));
        }
    }
    texte_au_centre(V, 0, PT(80), PT(59), "BARS", GRIS(7));

    // La pieuvre cachée : elle fait un tour de manège, dans une cabine qui ne sert pas ; elle cligne à chaque mesure.
    if (!E->cachette) return;
    static const uint8_t RANGS[5] = { 3, 5, 2, 6, 4 }; int k = -1;
    for (int i = 0; i < 5 && k < 0; i++) { const int q = (Q->joue + RANGS[i]) % N; if (q != Q->suit && q != Q->joue) k = q; }
    if (k < 0) return;
    const int x = C[k].x, y = C[k].y, bord = y + PT(4);
    cacher(V, (pt_t[4]){ pt(x - PT(3.7), y - PT(0.2)), pt(x + PT(3.7), y - PT(0.2)), pt(x + PT(3.7), y + PT(7.8)), pt(x - PT(3.7), y + PT(7.8)) }, 4);
    const vue_t F = vue_fenetre(V, 0, 0, 127, bord / 64);
    mini_pieuvre(&F, x, y + PT(8.5) + PT(9) * (256 - lisse(E->cachette + 1)) / 256, &(mini_t){ .r = PT(3.8), .humeur = M->coup[0].age < PAS(0.7) && (Q->fait >> 8 & 1) ? CLOS : OUVERTS });
    static const int8_t NACELLE[5][2] = { { -5, 0 }, { 5, 0 }, { 3, 4 }, { -3, 4 }, { -5, 0 } }; pt_t B[5]; for (int i = 0; i < 5; i++) B[i] = pt(x + PT(NACELLE[i][0]), bord + PT(NACELLE[i][1]));
    cacher(V, B, 5); trait(V, B, 5, GRIS(9));
}
