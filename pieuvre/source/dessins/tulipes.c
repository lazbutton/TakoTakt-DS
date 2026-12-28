// COMPO, PAS : LES COUPS DES ACCORDS, un rang de tulipes (`maquette/dessins-neufs/tulipes.js`). Une tulipe par coup : sa hauteur est sa
// force, sa durée court sur le sol, et moins elle a de chance, plus elle reste en bouton. Elle s'ouvre et s'incline quand on l'entend.
// v : le pas (1 à 16), VEL, LENGTH, CHANCE ; plus : un motif_pas_t.
//
// Porté sans le nom de l'accord : sur la DS, il est écrit dans la bande, dessous.
#include "pas.h"
#include "poulpe.h"
#include "../trait/tampon.h"

pt_t brouillon[BROUILLON];

#define SOL PT(56)
#define X(p) (PT(8) + (p) * PT(7.5))

void mesure_et_pas(const vue_t *V, const etat_t *E, const motif_pas_t *Q, int32_t place, int y)
{
    char t[8], *s = t;
    if (Q->mesures > 1)
    {
        *s++ = (char)('0' + Q->mesure); *s++ = '.';
        for (int k = 0; k < Q->mesures; k++) grain(V, PT(1), PT(13) - (Q->mesures - 1) * PT(1.5) + k * PT(3), place >= 0 && k == place / PAS(16) ? GRIS(15) : GRIS(5));
    }
    nombre(s, E->v[0], false);
    texte_au_centre(V, 0, PT(16), PT(1), "STEP", gris_mot(E->actif, 0)); texte_au_centre(V, 2, PT(16), y, t, gris_nombre(E->actif, 0));
}

// La feuille et la fleur, en tampons. En tirets quand la chance est sous 100.
#define TRACER(n, g) do { if (tirets) trait_tirets(V, P, n, g, (tirets_t){ PT(1.4), PT(1.2), 0 }); else trait(V, P, n, g); } while (0)
static void une_feuille(const vue_t *V, int x, int y, int gris, int tirets)
{   // du pied : une lame qui se recourbe
    pt_t P[BEZIER_POINTS + 1]; const int n = bezier(P, pt(x, y - PT(1)), pt(x - PT(2.2), y - PT(2)), pt(x - PT(3.6), y - PT(5)), pt(x - PT(3.2), y - PT(8)), 0); TRACER(n, gris);
}
static void une_fleur(const vue_t *V, int cx, int cy, int gris, int quoi)
{   // un calice à trois pointes, plus ou moins ouvert (en seize crans) ; 0 : en bouton
    pt_t *P = brouillon; const bool tirets = quoi & 1; const int ouvre = (quoi >> 1) * 16; int n;
    if (!ouvre) { n = arc(P, cx, cy, PT(1.4), PT(2.8), 0, TOUR(1), 0); cacher(V, P, n); TRACER(n, gris); return; }
    const int w = mel(PT(1.9), PT(2.8), ouvre), haut = mel(PT(3), PT(3.6), ouvre), e = mel(PT(0.3), PT(1.1), ouvre) * 2 / 5, w9 = w * 9 / 10, creux = haut * 27 / 64;
    n = bezier(P, pt(cx, cy + PT(2.8)), pt(cx - w9, cy + PT(2.6)), pt(cx - w - PT(0.4), cy + PT(0.2)), pt(cx - w - e, cy - haut), 6);
    P[n++] = pt(cx - w / 2, cy - creux); P[n++] = pt(cx, cy - haut - PT(0.4)); P[n++] = pt(cx + w / 2, cy - creux);
    n += bezier(P + n, pt(cx + w + e, cy - haut), pt(cx + w + PT(0.4), cy + PT(0.2)), pt(cx + w9, cy + PT(2.6)), pt(cx, cy + PT(2.8)), 6);
    cacher(V, P, n); TRACER(n, gris);
}
// Une tulipe : son pied en x, haute de `h` ; `ouvre` de 0 (en bouton) à 256 ; `penche` : sa tête s'écarte d'autant.
static void tulipe(const vue_t *V, int x, int h, int ouvre, int penche, int gris, bool tirets, bool feuille)
{
    pt_t P[BEZIER_POINTS + 1]; const int cx = x + penche, cy = SOL - h; int n = 2; P[0] = pt(x, SOL); P[1] = pt(cx, cy + PT(2.6));
    if (penche) n = bezier(P, P[0], pt(x, SOL - h / 2), pt(cx, cy + PT(6)), pt(cx, cy + PT(2.6)), 0);
    TRACER(n, gris * 4 / 5);
    if (feuille && h > PT(11)) tampon(V, une_feuille, tirets, x, SOL, gris * 3 / 5, (boite_t){ PT(-4.4), PT(-9), PT(1), 0 });
    ouvre = ouvre < PART(0.12) ? 0 : maxi(1, (ouvre + 8) / 16); tampon(V, une_fleur, ouvre << 1 | tirets, cx, cy, gris, (boite_t){ PT(-4.8), PT(-5), PT(4.8), PT(3.8) });
}

void dessin_tulipes(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const motif_pas_t *Q = E->plus; const bool libre = E->actif < 0; const int col = E->v[0] - 1, debut = 16 * (Q->mesure - 1);
    #define HAUTEUR_DE(f) (PT(10.5) + PT(19.5) * (f) / 127)
    // la plate-bande : le sol, les quatre temps, le pas choisi
    ligne(V, PT(2), SOL, PT(126), SOL, libre ? GRIS(5) : GRIS(3));
    for (int k = 0; k < 16; k++) if (k == col || k % 4 == 0) grain(V, X(k), SOL + PT(3), k == col ? GRIS(15) : GRIS(6));
    // les durées, sur le sol, et les tulipes, de gauche à droite
    uint32_t pris = 0; for (int i = 0; i < Q->nb; i++) pris |= 1u << Q->coups[i].p;
    for (int i = 0; i < Q->nb; i++)
    {
        if (i == 8) souffler();
        const coup_pas_t *q = &Q->coups[i]; const bool moi = q->p == col; const int x = X(q->p), h = HAUTEUR_DE(q->f);
        const int32_t a = Q->place < 0 ? JAMAIS : age_pas(Q->place, Q->longueur, debut + q->p); const bool vu = a < JAMAIS && pas_entendu(Q, E, M, q->c, a), joue = vu && a < PAS(q->l);
        const int gris = moi ? GRIS(15) : joue ? GRIS(12) : libre ? GRIS(8) : GRIS(5), coup = vu && a < PAS(5) ? decroit((a * PART(0.55)) >> 8) : 0;
        if (q->l > 1) ligne(V, x, SOL, mini(PT(126), x + q->l * PT(7.5) - PT(3)), SOL, moi ? (libre || E->actif == 2 ? GRIS(15) : GRIS(8)) : joue ? GRIS(11) : libre ? GRIS(8) : GRIS(5));
        const int ouvre = q->c >= 100 ? mel(PART(0.55), 256, coup) : q->c ? mel(PART(0.14), PART(0.5), q->c * 256 / 100) + coup * 3 / 10 : 0;
        const int penche = coup ? (((sinus(a * 94) >> 6) * coup >> 8) * PT(1.9)) >> 8 : 0;                 // 2,3 radians par pas
        tulipe(V, x, h, mini(ouvre, 256), penche, gris, q->c < 100, !(q->p && pris >> (q->p - 1) & 1));
        // on vient de l'entendre : son pollen s'envole
        if (vu && a < PAS(1.6)) for (int k = -1; k <= 1; k++)
        {
            const int y = SOL - h - PT(5.5) - (int)(a * 3 / 4) - PT(1) * absolu(k); if (y < PT(18.5)) continue;       // sous les nombres
            grain(V, x + k * PT(2.4) + (k ? 0 : PT(0.6)), y, GRIS(13) * (PAS(1.6) - (int)a) / PAS(1.6));
        }
    }
    // le pas choisi est vide : deux crochets l'attendent, à la hauteur de sa force
    const bool pose = pris >> col & 1;
    if (!pose) for (int c = -1; c <= 1; c += 2)
    {
        const int x = X(col), y = SOL - HAUTEUR_DE(E->v[1]);
        trait(V, (pt_t[4]){ pt(x + c * PT(2), y - PT(3)), pt(x + c * PT(3), y - PT(3)), pt(x + c * PT(3), y + PT(2)), pt(x + c * PT(2), y + PT(2)) }, 4, E->actif < 2 ? GRIS(15) : GRIS(9));
    }
    mesure_et_pas(V, E, Q, Q->place, PT(8));
    static const char *const NOMS[4] = { "", "VEL", "LENGTH", "CHANCE" };
    for (int i = 1; i < 4; i++) { char t[8]; const int g = gris_nombre(E->actif, i); texte_au_centre(V, 0, PT(16) + i * PT(32), PT(1), NOMS[i], gris_mot(E->actif, i)); texte_au_centre(V, 2, PT(16) + i * PT(32), PT(8), dit(E, i, t), pose ? g : mini(g, GRIS(6))); }

    // La pieuvre cachée : elle se prend pour une tulipe, là où deux places de suite sont vides.
    pris |= 1u << col; int p = 13; while (p >= 1 && pris >> (p - 1) & 15) p--;
    if (E->cachette && p >= 1) { const vue_t F = vue_fenetre(V, 0, 17, 127, 55); mini_pieuvre(&F, X(p) + PT(3.75), SOL - PT(1), &(mini_t){ .pose = GUETTE, .r = PT(3.5), .dv = PT(-0.2), .transparente = true }); }
}
