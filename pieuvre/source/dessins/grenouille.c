// COMPO, PAS : L'ARPÈGE, une grenouille qui saute de nénuphar en nénuphar (`maquette/dessins/grenouille.js`). Un nénuphar par note, de la
// plus grave, à gauche, à la plus aiguë ; une fleur sur chaque octave. Elle se pose quand la note sonne, et les points disent où elle ira :
// on lit l'ordre dans ses sauts. v : ORDER (0 à 3), RANGE ; dits : leurs textes ; plus : un sauts_pas_t.
//
// Porté pour ce que la DS a : un pas dure toujours un seizième, l'humain est toujours à zéro (écrits comme dans la maquette) ; quatre
// ordres au lieu de six. Pas de cachette : la page n'en demande pas.
#include "pas.h"
#include "poulpe.h"
#include "../trait/tampon.h"

int arpege_rang(int ordre, int nb, int k)
{
    if (nb < 2) return 0;
    if (ordre == 1) return nb - 1 - k % nb;
    if (ordre == 2) { const int q = k % (2 * nb - 2); return q < nb ? q : 2 * nb - 2 - q; }
    if (ordre == 3)
    {   // au hasard, jamais deux fois le même de suite (vingt-quatre sauts, puis les mêmes)
        int l = -1; for (int i = 0; i <= k % 24; i++) { int q = hasard(i, 5) * nb >> 16; l = q == l ? (q + 1) % nb : q; }
        return l;
    }
    return k % nb;
}

// La grenouille, le ventre en (0, 0), tournée vers la droite : assise, puis en l'air. Le corps, trois pattes, la bouche, l'œil.
typedef struct { pt_t corps[24], patte[3][22], bouche[8], oeil; uint8_t nc, np[3], nb; } bete_t;
static void preparer(bete_t *B, bool vole)
{
    int n;
    #define Q(a, b) pt(PT(a), PT(b))
    if (!vole)
    {
    n = bezier(B->corps, Q(-9, -3), Q(-7, -9), Q(-2, -11), Q(2, -12), 6) - 1; n += bezier(B->corps + n, Q(2, -12), Q(3, -16), Q(8, -16), Q(8, -12), 7);
    B->corps[n++] = Q(12, -9); n += bezier(B->corps + n, Q(11, -7), Q(8, -6), Q(7, -5), Q(6, -3), 4); B->corps[n++] = Q(-2, 0); B->corps[n++] = Q(-9, 0); B->corps[n++] = Q(-9, -3); B->nc = (uint8_t)n;
    B->np[0] = (uint8_t)bezier(B->patte[0], Q(-7, -6), Q(-2, -8), Q(1, -4), Q(-3, 0), 7); B->np[1] = (uint8_t)souple(B->patte[1], (pt_t[2]){ Q(-8, 0), Q(1, 0) }, 2); B->np[2] = (uint8_t)souple(B->patte[2], (pt_t[3]){ Q(6, -3), Q(5, 0), Q(8, 0) }, 3);
    B->nb = (uint8_t)bezier(B->bouche, Q(11.4, -8), Q(9.8, -7.4), Q(8.4, -7.8), Q(7, -9), 5); B->oeil = Q(5, -13);
    return;
    }
    n = bezier(B->corps, Q(-7, -1), Q(-4, -7), Q(0, -10), Q(3, -11), 6) - 1; n += bezier(B->corps + n, Q(3, -11), Q(4, -15), Q(9, -15), Q(9, -11), 7);
    B->corps[n++] = Q(13, -8); n += bezier(B->corps + n, Q(12, -6), Q(8, -3), Q(0, 0), Q(-7, -1), 7); B->nc = (uint8_t)n;
    B->np[0] = (uint8_t)souple(B->patte[0], (pt_t[4]){ Q(-7, -1), Q(-11, -3), Q(-14, 2), Q(-17, 2) }, 4); B->np[1] = (uint8_t)souple(B->patte[1], (pt_t[4]){ Q(-4, 0), Q(-8, 1), Q(-10, 6), Q(-13, 6) }, 4); B->np[2] = (uint8_t)souple(B->patte[2], (pt_t[3]){ Q(7, -4), Q(10, -1), Q(13, -1) }, 3);
    B->nb = (uint8_t)bezier(B->bouche, Q(12.6, -7), Q(11, -6.2), Q(9.4, -6.6), Q(8, -7.6), 5); B->oeil = Q(6, -12);
    #undef Q
}
static void grenouille(const vue_t *V, const bete_t *B, int x, int y, int gris, int sens)
{
    pt_t *P = brouillon; int n;
    #define LA(A, nb) for (n = 0; n < (nb); n++) P[n] = pt(x + sens * (A)[n].x, y + (A)[n].y)
    LA(B->corps, B->nc); cacher(V, P, n); trait(V, P, n, gris);
    for (int k = 0; k < 3; k++) { LA(B->patte[k], B->np[k]); trait(V, P, n, gris); }
    LA(B->bouche, B->nb); trait(V, P, n, gris * 3 / 5); grain(V, x + sens * B->oeil.x, y + B->oeil.y, gris);
    #undef LA
}

// Un nénuphar, en tampon : l'échancrure va jusqu'au cœur ; sur les octaves, un lotus. quoi : son rayon, et le lotus.
static void un_nenuphar(const vue_t *V, int x, int y, int gris, int quoi)
{
    pt_t *P = brouillon; const bool fleur = quoi & 1; const int r = quoi >> 1, h = maxi(PT(1.2), r * 3 / 10); int n = arc(P, x, y, r, h, TOUR(0.13), TOUR(1), 0); P[n++] = pt(x + r * 2 / 25, y - h / 10); P[n] = P[0]; trait(V, P, n + 1, gris);
    if (!fleur) return;
    const int k = mini(256, r * 256 / PT(7)), X = x - r * 11 / 25, Y = y - PT(0.4);
    #define Q(a, b) pt(X + PT(a) * k / 256, Y - PT(b) * k / 256)
    cacher(V, (pt_t[10]){ Q(-2.9, 3), Q(-1, 1.6), Q(-0.9, 3), Q(0, 4.6), Q(0.9, 3), Q(1, 1.6), Q(2.9, 3), Q(2.2, 0.8), Q(0, 0), Q(-2.2, 0.8) }, 10);
    for (int c = -1; c <= 1; c += 2)
    {
        #define S(a, b) pt(X + c * PT(a) * k / 256, Y - PT(b) * k / 256)
        n = bezier(P, Q(0, 0), S(2.6, 0.2), S(3.2, 1.8), S(2.9, 3), 4) - 1; n += bezier(P + n, S(2.9, 3), S(1.7, 2.7), S(1.2, 2), S(1, 1.4), 3); trait(V, P, n, gris);
        trait(V, P, bezier(P, Q(0, 0), S(1.6, 1.2), S(1.2, 3.4), Q(0, 4.6), 4), gris);
        #undef S
    }
    #undef Q
}

static void feuille(const vue_t *V, int x, int y, int r, int gris, bool fleur)
{
    tampon(V, un_nenuphar, r << 1 | fleur, x, y, gris, (boite_t){ (int16_t)(-r - PT(1)), fleur ? PT(-6.2) : (int16_t)(-maxi(PT(1.2), r * 3 / 10) - PT(1)), (int16_t)(r + PT(1)), (int16_t)(maxi(PT(1.2), r * 3 / 10) + PT(1)) });
}

void dessin_grenouille(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M; const sauts_pas_t *S = E->plus; const bool libre = E->actif < 0; const int nb = maxi(1, S->nb), notes = maxi(1, S->notes), ecart = nb > 1 ? mini(PT(27), PT(108) / (nb - 1)) : PT(27), r = borne(ecart * 21 / 50, PT(2.6), PT(9)), x0 = nb > 1 ? PT(10) : PT(20);
    #define XN(i) (x0 + (i) * ecart)
    #define YN(i) (PT(44) - (i) * ecart / 9)
    const int de = borne(S->suite[0], 0, nb - 1), vers = S->suite[1] < 0 ? de : borne(S->suite[1], 0, nb - 1);
    // elle prend son élan, puis saute : les deux derniers tiers d'un pas, pour se poser quand la note sonne
    const int vol = S->dans >= PAS(0.65) ? 0 : borne((PAS(0.65) - (int)S->dans) * 256 / PAS(0.65), 0, 256);
    for (int i = 0; i < nb; i++)
    {
        const int x = XN(i), y = YN(i), u = (int)mini(S->depuis, PAS(2)); const bool sonne = i == de && S->depuis < JAMAIS, dessous = i == de && !vol;
        feuille(V, x, y, r, i == de ? (dessous ? GRIS(10) : GRIS(15)) : E->actif == 1 ? GRIS(12) : libre ? GRIS(7) : GRIS(4), i % notes == 0 && !dessous);
        if (sonne && u < PAS(0.8))
        {   // la note sonne : un rond dans l'eau
            pt_t *P = brouillon; uint8_t g[ARC_POINTS]; const int n = arc(P, x, y, r + PT(2) + u * 3 / 2, r * 3 / 10 + PT(1) + u / 2, TOUR(0.3), TOUR(0.7), 0), fort = GRIS(12) * (PAS(0.8) - u) / PAS(0.8);
            for (int k = 0; k < n; k++) g[k] = (uint8_t)(fort * (int)racine((uint32_t)sinus(k * 32768 / (n - 1)) << 2) >> 8);
            trait_gris(V, P, n, g);
        }
    }
    souffler();
    // les trois sauts qui viennent
    static const uint16_t PART_DE[3] = { 256, PART(0.65), PART(0.4) }; const int fort = E->actif == 0 ? GRIS(14) : libre ? GRIS(11) : GRIS(5);
    #define SAUT(a, b, f) pt(mel(XN(a), XN(b), f), mel(YN(a), YN(b), f) - 4 * (PT(7) + absolu(XN(b) - XN(a)) * 3 / 50) * ((f) * (256 - (f)) >> 8) / 256)
    for (int j = 0; j < 3 && S->suite[j + 1] >= 0; j++)
    {
        const int a = j ? borne(S->suite[j], 0, nb - 1) : de, b = borne(S->suite[j + 1], 0, nb - 1), n = maxi(4, (longueur(XN(b) - XN(a), PT(7)) + PT(1.5)) / PT(3));
        for (int i = 1; i < n; i++) { const int f = i * 256 / n; if (!j && f < vol) continue; const pt_t p = SAUT(a, b, f); grain(V, p.x, p.y - PT(2), fort * PART_DE[j] >> 8); }
    }
    const pt_t p = SAUT(de, vers, vol); bete_t B; preparer(&B, vol > 0 && vol < 256); grenouille(V, &B, p.x, p.y - PT(1), libre || !E->actif ? GRIS(15) : GRIS(9), vers >= de ? 1 : -1);

    static const char *const ORDRES[4] = { "UP", "DOWN", "UP-DOWN", "RANDOM" }; const char *ordre = E->dits[0] ? E->dits[0] : ORDRES[E->v[0] & 3]; char t[8];
    texte_au_centre(V, 0, PT(16), PT(58), "ORDER", gris_mot(E->actif, 0)); const int large = largeur_texte(3, ordre);
    const vue_t mot = vue_fenetre(V, 0, 0, large + 1, 13); vider_vue(&mot); texte(V, 3, PT(1), PT(1), ordre, gris_nombre(E->actif, 0));       // au plus haut de son saut, elle passe derrière le mot
    const char *const NOMS[4] = { "", "OCTAVES", "STEP", "HUMAN" }, *const VAUT[4] = { "", dit(E, 1, t), "1/16", "0" };
    for (int i = 1; i < 4; i++) { texte_au_centre(V, 0, PT(16) + i * PT(32), PT(49), NOMS[i], gris_mot(E->actif, i)); texte_au_centre(V, 2, PT(16) + i * PT(32), PT(55), VAUT[i], gris_nombre(E->actif, i)); }
}
