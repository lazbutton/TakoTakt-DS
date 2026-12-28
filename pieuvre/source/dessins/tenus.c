// LIVE, TENIR : un ruban (`maquette/dessins-neufs/tenus.js`), pour les quatre gestes. Le filtre le pince là où est le stylet et l'emmène ; la
// coupure le rompt, ses bouts pendent et le kick les secoue ; le roulement l'enroule en boucles ; l'écho le noue en huit. Lâché, il se détend.
// Tout est dans `plus`, un tenus_t.
//
// En plus de la maquette, qui ne montre pas ce qui attend : dans la coupure, les temps qui restent jusqu'au 1 ; lâchée, son bout de ruban est en
// ambre jusqu'à ce que le kick et la basse reviennent ; en haut, la scène demandée.
#include "poulpe.h"
#include "tenus.h"

#define Y0 PT(24)

typedef struct { int ampleur, t1, t2; uint8_t prise[4]; int force[4]; } ruban_t;
static int calme(const ruban_t *K, int x)
{   // chaque geste tenu apaise l'onde autour de lui
    int k = 256; for (int i = 0; i < 4; i++) if (K->prise[i]) k = k * (256 - lisse(PART(2.6) - absolu(x - PT(16 + i * 32)) * 4 / 10)) >> 8;
    return k;
}
static int onde_ruban(const ruban_t *K, int x)
{
    const int s = sinus(x * 16 - K->t1) + sinus(x * 1771 / 64 + K->t2) * 115 / 256; return ((K->ampleur * calme(K, x) >> 8) * s) >> 14;
}
static int gris_ruban(const ruban_t *K, int x)
{   // d'un geste au voisin, le gris passe en un cinquième du chemin
    const int u = borne(x - PT(16), 0, PT(96)), i = mini(2, u / PT(32)); return mel(K->force[i], K->force[i + 1], lisse(((u - i * PT(32)) / 8 - 128) * 5 + 128));
}
static void tendre(const vue_t *V, const ruban_t *K, const pt_t *P, int n) { uint8_t G[72]; for (int i = 0; i < n; i++) G[i] = (uint8_t)gris_ruban(K, P[i].x); trait_gris(V, P, n, G); }
static void droit(const vue_t *V, const ruban_t *K, int de, int a)
{
    pt_t *P = brouillon; const int n = maxi(1, (a - de) / PT(2)); for (int i = 0; i <= n; i++) { const int x = de + (a - de) * i / n; P[i] = pt(x, Y0 + onde_ruban(K, x)); } tendre(V, K, P, n + 1);
}

void dessin_tenus(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const tenus_t *Q = E->plus; pt_t *P = brouillon; const vue_t A = vue_teinte(V, AMBRE); const uint32_t p = M->position;
    const bool casse = Q->tenu[1] || Q->retour, rien = !Q->tenu[0] && !casse && !Q->tenu[2] && !Q->tenu[3];
    ruban_t K = { .ampleur = PT(1.2) + (Q->arret ? 0 : PT(3.4) * M->niveau[4] / 255), .t1 = (int)(p * 16 & 65535), .t2 = (int)(p * 32 & 65535) };
    for (int i = 0; i < 4; i++) { const bool t = i == 1 ? casse : Q->tenu[i]; K.prise[i] = t; K.force[i] = rien ? GRIS(13) : t ? GRIS(15) : GRIS(8); }

    // FILTER : le stylet le pince et l'emmène, à gauche ou à droite, vers le haut ou vers le bas
    if (Q->tenu[0])
    {
        static const uint8_t PLI[] = { 0, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 32 };
        const int cx = PT(16) + PT(11) * Q->x / 256, haut = PT(15) * Q->y / 256; const int n = (int)sizeof PLI;
        for (int i = 0; i < n; i++) { const int x = PT(PLI[i]), d = absolu(x - cx) * 4 / 6; P[i] = pt(x, Y0 + onde_ruban(&K, x) - haut * decroit(mini(d * d >> 8, 4000)) / 256); }
        tendre(V, &K, P, n); rond(V, cx, Y0 - haut - (haut < 0 ? -PT(2.6) : PT(2.6)), PT(1.5), K.force[0]);
    }
    else droit(V, &K, 0, PT(32));

    // BREAK : il se rompt au milieu, et ses deux bouts pendent
    if (casse)
    {
        const vue_t *B = Q->retour && !Q->tenu[1] ? &A : V; const int coup = Q->arret ? 0 : decroit(mini(M->coup[0].age, PAS(60)) * 10 / 16);
        for (int c = -1; c <= 1; c += 2)
        {
            enum { N = 12 }; const int x0 = PT(48) + c * PT(16); int x = x0 * 16, y = (Y0 + onde_ruban(&K, x0)) * 16; P[0] = pt(x / 16, y / 16);
            for (int i = 1; i <= N; i++) { const int s = (i * 512 - 256) / (2 * N) + 5, g = (lisse(s * 5 / 4) * TOUR(0.20213) + coup * TOUR(0.021645) / 256 * s) / 256; x -= c * (cosinus(g) * PT(13.65) / N >> 10); y += sinus(g) * PT(14.33) / N >> 10; P[i] = pt(x / 16, y / 16); }
            tendre(B, &K, P, N + 1);
        }
        char t[8]; if (Q->temps) texte_au_centre(B, 2, PT(48), PT(20), nombre(t, Q->temps, false), GRIS(15));
    }
    else droit(V, &K, PT(32), PT(64));

    souffler();

    // ROLL : des boucles, qui tournent avec la mesure
    if (Q->tenu[2])
    {
        enum { N = 62 }; for (int i = 0; i <= N; i++)
        {
            const int s = i * 256 / N, k = lisse(mini(s, 256 - s) * 6), w = (int)((uint32_t)(i * TOUR(2.6) / N) - p * 32), x = PT(64) + PT(32) * i / N;
            P[i] = pt(x - ((k * PT(5.96) >> 8) * sinus(w) >> 14), Y0 + onde_ruban(&K, x) - ((k * PT(12) >> 8) * cosinus(w) >> 14));
        }
        tendre(V, &K, P, N + 1);
    }
    else droit(V, &K, PT(64), Q->tenu[3] ? PT(87) : PT(96));

    // ECHO : un huit couché, où la lumière tourne sans fin
    if (Q->tenu[3])
    {
        #define HUIT(w) pt(PT(113) + (PT(13) * sinus(w) >> 14), Y0 - (PT(10) * sinus(2 * (w)) >> 14))
        enum { N = 44 }; uint8_t G[N + 1]; const int x0 = Q->tenu[2] ? PT(96) : PT(87), y0 = Y0 + onde_ruban(&K, x0); const pt_t e = HUIT(-8192), s = HUIT(8192);
        tendre(V, &K, P, bezier(P, pt(x0, y0), pt(x0 + PT(6), y0), pt(e.x - PT(7), e.y), e, 0));
        for (int i = 0; i <= N; i++) { P[i] = HUIT(-8192 + i * 65536 / N); G[i] = (uint8_t)(K.force[3] * (128 + (int)(((uint32_t)i * 65536 / N - p * 16) & 65535) / 512) >> 8); }
        trait_gris(V, P, N + 1, G);
        tendre(V, &K, P, bezier(P, s, pt(s.x + PT(3), s.y), pt(PT(127), s.y + PT(1)), pt(PT(130), s.y + PT(3)), 0));
        #undef HUIT
    }
    else droit(V, &K, PT(96), PT(128));

    static const char *const NOMS[4] = { "FILTER", "BREAK", "ROLL", "ECHO" };
    for (int i = 0; i < 4; i++) texte_au_centre(i == 1 && Q->retour && !Q->tenu[1] ? &A : V, 0, PT(16 + i * 32 - (i == 3)), PT(55), NOMS[i], rien ? GRIS(7) : K.prise[i] ? GRIS(15) : GRIS(6));
    if (Q->attend) texte(&A, 0, PT(1), PT(0), Q->attend, GRIS(15));

    // La pieuvre cachée : couchée sur une part que personne ne tient, elle dort, bercée par l'onde.
    static const uint8_t PARTS[4] = { 1, 2, 0, 3 }; int i = 0; while (i < 4 && K.prise[PARTS[i]]) i++;
    if (!E->cachette || i == 4) return;
    const int x = PT(16 + PARTS[i] * 32), a = onde_ruban(&K, x - PT(4)), b = onde_ruban(&K, x + PT(4));
    mini_pieuvre(V, x, Y0 + (a + b + onde_ruban(&K, x)) / 3 - PT(1.4), &(mini_t){ .pose = DORT, .r = PT(4), .temps = (int)(p * 16 & 65535), .rot = (b - a) * 12 });
}
