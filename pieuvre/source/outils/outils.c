// Les outils de l'interface : voir outils.h. Les nombres sont ceux de maquette/outils.js et maquette/pages.js.
#include "outils.h"

uint8_t croix_cadres[2];

vue_t place_neuve(int ecran, int x, int y, int l, int h)
{
    vue_t V = vue_interface(ecran); V = vue_coupe(&V, x, y, l, h); vider_vue(&V); return V;
}
void croix_cadre(const vue_t *V, int x, int y, int l, int h)
{
    vue_t B = vue_teinte(V, ENCRE); croix_cadres[V->ecran]++; cadre(&B, PX(x), PX(y), PX(l), PX(h), PX(5), BLANC);
}

int choix(const vue_t *V, int taille, int x, int y, const char *s, bool choisi, bool coupe, int teinte)
{
    int w = (coupe ? mot_barre : mot)(V, taille, x, y, s, choisi ? BLANC : coupe ? FAIBLE : GRIS_MOT, MILIEU), bas = y + (taille == MOT_7 ? PX(11.5) : PX(14));
    vue_t T = vue_teinte(V, teinte); if (choisi) ligne(&T, x - w / 2, bas, x + w / 2, bas, BLANC);
    return w;
}
void dessous(const vue_t *V, int x0, int x1, int y, int gris) { vue_t F = vue_gras(V, gris > ETEINT ? PART(0.8) : PART(0.6)); ligne(&F, x0, y, x1, y, gris); }
void dessous_attend(const vue_t *V, int x0, int x1, int y)
{
    vue_t F = vue_gras(V, PART(0.8)); F.teinte = AMBRE; trait_tirets(&F, (pt_t[2]){ pt(x0, y), pt(x1, y) }, 2, BLANC, (tirets_t){ PX(3), PX(3), 0 });
}
int mene(const vue_t *V, int x, int y, const char *s, int gris)
{
    vue_t F = vue_gras(V, PART(0.8)); trait(&F, (pt_t[3]){ pt(x - PX(5), y), pt(x - PX(1.5), y + PX(3.75)), pt(x - PX(5), y + PX(7.5)) }, 3, gris);
    return lib(V, x - PX(9), y, s, gris, DROITE);
}

#define L(x0, y0, x1, y1) ligne(V, cx + PX(x0), cy + PX(y0), cx + PX(x1), cy + PX(y1), gris)
#define T(...) do { const pt_t P[] = { __VA_ARGS__ }; trait(V, P, (int)(sizeof P / sizeof *P), gris); } while (0)
#define P2(a, b) pt(cx + PX(a), cy + PX(b))
void signe_moins(const vue_t *V, int cx, int cy, int gris) { L(-5, 0, 5, 0); }
void signe_plus(const vue_t *V, int cx, int cy, int gris) { L(-5, 0, 5, 0); L(0, -5, 0, 5); }
void chevron(const vue_t *V, int cx, int cy, int s, int gris) { T(P2(-s * 3, -6), P2(s * 3, 0), P2(-s * 3, 6)); }
void chevron_debout(const vue_t *V, int cx, int cy, int s, int gris) { T(pt(cx - PX(4), cy - s * PX(2.25)), pt(cx, cy + s * PX(2.25)), pt(cx + PX(4), cy - s * PX(2.25))); }
void corbeille(const vue_t *V, int cx, int cy, int gris)
{
    L(-6, -5, 6, -5); T(P2(-2, -5), P2(-2, -8), P2(2, -8), P2(2, -5)); T(P2(-5, -5), P2(-4, 8), P2(4, 8), P2(5, -5));
}
void etoile(const vue_t *V, int cx, int cy, int gris)
{
    static pt_t P[11]; for (int i = 0; i < 11; i++) P[i] = sur(cx, cy, i & 1 ? PX(2.6) : PX(6), i * 65536 / 10);
    vue_t F = vue_gras(V, PART(0.7)); trait(&F, P, 11, gris);
}
void points_suite(const vue_t *V, int cx, int cy, int gris) { for (int d = -6; d <= 6; d += 6) point_gris(V, cx + PX(d), cy, gris, PART(0.9)); }
static void arcs(const vue_t *V, int cx, int bas, int r, int pas, int gris)
{
    static pt_t P[ARC_POINTS]; for (int k = 0; k < 3; k++, r += pas) trait(V, P, arc(P, cx, bas, r, r, -TOUR(0.125), TOUR(0.125), 0), gris);
}
void ondes(const vue_t *V, int cx, int bas, int gris) { arcs(V, cx, bas, PX(3), PX(4), gris); }
void ondes_petites(const vue_t *V, int cx, int bas, int gris) { arcs(V, cx, bas, PX(2.5), PX(3), gris); }
void note_de_musique(const vue_t *V, int cx, int cy, int gris)
{
    anneau(V, cx - PX(2.5), cy + PX(5), PX(2.6), gris); T(P2(0, 5), P2(0, -5), P2(5, -2.5), P2(5, 0));
}
void loupe(const vue_t *V, int cx, int cy, int gris) { anneau(V, cx - PX(1), cy - PX(1), PX(4), gris); L(2, 2, 6, 6); }
void triangle(const vue_t *V, int cx, int cy, int gris) { T(P2(0, -6), P2(10, 0), P2(0, 6), P2(0, -6)); }
void carre_arret(const vue_t *V, int cx, int cy, int gris) { cadre(V, cx - PX(5.5), cy - PX(5.5), PX(11), PX(11), PX(1), gris); }
#undef L
#undef T
#undef P2

void curseur(const vue_t *V, int x, int y, bool allume)
{
    ligne(V, PX(x), PX(y + 6), PX(x + 22), PX(y + 6), FAIBLE); vider(V, allume ? x + 16 : x - 1, y, 12, 12);
    anneau(V, PX(allume ? x + 21 : x + 4), PX(y + 6), PX(4.5), allume ? BLANC : GRIS_MOT);
}

void picto(const vue_t *V, int quel, int x, int y, int gris)
{
    #define L(a, b, c, d) ligne(V, PX(x) + PX(a), PX(y) + PX(b), PX(x) + PX(c), PX(y) + PX(d), gris)
    switch (quel)
    {
        case PICTO_PAS: for (int j = 0; j < 3; j++) for (int i = 0; i < 4; i++) point_gris(V, PX(x + 2 + i * 4), PX(y + 2 + j * 4), gris, PART(0.85)); break;
        case PICTO_ACCORDS: L(1, 2, 15, 2); L(1, 6, 10, 6); L(1, 10, 13, 10); break;
        case PICTO_SON:
        {
            static pt_t P[17]; for (int i = 0; i < 17; i++) P[i] = pt(PX(x + i), PX(y + 6) - ((PX(4.5) * sinus(i * 4096)) >> 14));
            trait(V, P, 17, gris); break;
        }
        case PICTO_REGLAGES:
            for (int j = 0; j < 3; j++)
            {
                static const uint8_t K[3] = { 10, 5, 12 }; const int d = 2 + 4 * j, k = K[j];
                L(1, d, 15, d); vider(V, x + k - 2, y + d - 2, 4, 4); anneau(V, PX(x + k), PX(y + d), PX(2), gris);
            }
            break;
        case PICTO_JOUER: for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) anneau(V, PX(x + 4 + i * 8), PX(y + 2 + j * 8), PX(2.4), gris); break;
        case PICTO_SCENES: for (int j = 2; j <= 10; j += 4) { point_gris(V, PX(x + 2), PX(y + j), gris, 256); L(6, j, 15, j); } break;
        case PICTO_GESTES:
        {
            const vue_t F = vue_gras(V, PART(0.7)), *G = V; V = &F; L(8, -1, 8, 13); L(1, 6, 15, 6); V = G;
            point_gris(V, PX(x + 12), PX(y + 2), gris, PART(1.4)); break;
        }
        case PICTO_MIXAGE:
            for (int j = 0; j < 3; j++) { static const uint8_t K[3] = { 3, 8, 5 }; const int d = 3 + 5 * j, k = K[j]; L(d, 0, d, 12); L(d - 2, k, d + 2, k); }
            break;
        default: break;
    }
    #undef L
}

void jauge_fine(const vue_t *V, int a, int b, int y, int part, int depuis, int encre, int teinte)
{
    const int m = mel(a, b, depuis), v = mel(a, b, part); vue_t F = vue_gras(V, PART(0.6)), T = vue_gras(V, PART(0.8));
    ligne(&F, a, y, b, y, ETEINT); ligne(&T, v, y - PX(2), v, y + PX(1), encre);
    T.teinte = (uint8_t)teinte; if (absolu(v - m) > PX(1)) ligne(&T, m, y, v, y, encre);
}
void jauge_choix(const vue_t *V, int a, int b, int y, int nb, int lequel, int encre, int teinte)
{
    vue_t F = vue_gras(V, PART(0.6)), T = vue_gras(V, PART(0.8)); T.teinte = (uint8_t)teinte;
    for (int i = 0; i < nb; i++) ligne(i == lequel ? &T : &F, a + (b - a) * i / nb + PX(1), y, a + (b - a) * (i + 1) / nb - PX(1), y, i == lequel ? encre : ETEINT);
}
