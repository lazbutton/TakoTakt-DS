// COMPO, PAS : LES NOTES DE LA BASSE ET DE LA MÉLODIE, des oiseaux sur les fils du télégraphe (`maquette/dessins/oiseaux.js`). Seize pas
// entre les deux poteaux ; un fil est une note de la gamme. Un oiseau est une note : son pas, sa hauteur, sa taille (la force), son ombre
// sur le fil (la durée). Hors de la gamme, il n'a pas de fil où se poser : il vole entre deux. Il sautille quand on l'entend.
// v : le pas (1 à 16), la note, LENGTH, VEL ; dits[1] : la note en lettres ; plus : un motif_pas_t, `gamme` comprise.
//
// Porté pour une note par pas : les pistes de la DS n'en ont pas deux, les oiseaux n'ont pas à se serrer.
#include "pas.h"
#include "poulpe.h"
#include "../trait/tampon.h"

#define FILS 6
#define ECART PT(6)
#define HAUT_FILS PT(27)
#define X(p) (PT(12) + (p) * PT(7))
#define G PT(3)
#define D PT(124)

// Un fil pend un peu, celui du bas plus que les autres.
static int creux(int x, int k) { const int u = borne((x - G) * 256 / (D - G), 0, 256); return (PT(6 + k) * (u * (256 - u) >> 8)) >> 8; }
// Le rang d'une note dans la gamme, en demi-fils ; impair : hors de la gamme, entre deux.
static int degre(int n, unsigned gamme)
{
    int taille = 0, avant = 0; for (int i = 0; i < 12; i++) if (gamme >> i & 1) { taille++; avant += i < n % 12; }
    return 2 * (n / 12 * taille + avant) - !(gamme >> (n % 12) & 1);
}
// Là où un fil tient au poteau, en tampon.
static void une_attache(const vue_t *V, int x, int y, int gris, int quoi) { (void)quoi; ligne(V, x - PT(1), y, x + PT(1), y, gris); }
// Où est le demi-fil d (0 : celui du bas), à la place x.
static int y_fil(int d, int x) { return HAUT_FILS + (2 * (FILS - 1) - d) * ECART / 2 + creux(x, FILS - 1 - (d >> 1)); }

// Un fil, d'un bout à l'autre ; la lecture (à la place `ici`, ou loin) y passe comme un courant.
static void fil(const vue_t *V, int d, int a, int b, int gris, int ici)
{
    pt_t P[12]; const int nb = maxi(1, (b - a) / PT(23)); for (int i = 0; i <= nb; i++) { const int x = a + (b - a) * i / nb; P[i] = pt(x, y_fil(d, x)); }
    trait(V, P, nb + 1, gris); if (ici < a - PT(5) || ici > b + PT(5)) return;
    // (plus clair que le fil : il l'emporte ; deux longueurs, la courte plus claire)
    for (int i = 0; i < 2; i++) { const int u = maxi(a, ici - (i ? PT(1) : PT(2.8))), v = mini(b, ici + (i ? PT(1) : PT(2.8))); if (u < v) ligne(V, u, y_fil(d, u), v, y_fil(d, v), i ? GRIS(11.5) : mel(gris, GRIS(12), PART(0.4))); }
}

// Un oiseau tourné vers la droite, les pattes en (x, y), en tampon. quoi : sa taille, de 0 à 3 ; 4, il vole ; 8, il saute ; 16, l'ombre d'une note
// d'un pas est sous lui.
static const uint16_t TAILLES[4] = { PART(0.56), PART(0.74), PART(0.88), 256 };
static void un_oiseau(const vue_t *V, int x, int y, int gris, int quoi)
{
    pt_t *P = brouillon; const int t = quoi & 3, k = TAILLES[t]; int n;
    #define A(a, b) pt(x + PT(a) * k / 256, y + PT(b) * k / 256)
    if (quoi & 4)
    {
        const int h = quoi & 8 ? 1 : -1; pt_t W[7]; n = bezier(W, pt(0, PT(-1.2)), pt(PT(1.2), PT(-1.2) + h * PT(2.2)), pt(PT(3), PT(-1.4) + h * PT(2.4)), pt(PT(4.8), PT(-1.2) + h * PT(1.2)), 6);
        for (int i = 0; i < n; i++) { const int u = W[i].x * k / 256, v = y + W[i].y * k / 256; P[n - 1 - i] = pt(x - u, v); P[n - 1 + i] = pt(x + u, v); }
        trait(V, P, 2 * n - 1, gris); trait(V, (pt_t[2]){ A(0, -1.4), A(0, -0.2) }, 2, gris); return;
    }
    if (quoi & 16) ligne(V, x - PT(2), y, x + PT(3), y, gris);
    if (!(quoi & 8)) { trait(V, (pt_t[2]){ A(0.2, -1.4), A(0.2, -0.1) }, 2, gris); trait(V, (pt_t[2]){ A(1.9, -1.4), A(1.9, -0.1) }, 2, gris); }
    // le dos se creuse vers la queue, la gorge est ronde, le bec court
    n = bezier(P, A(-5.4, -5.6), A(-3.4, -4.6), A(-1.4, -4.8), A(-0.1, -6.1), 5) - 1; n += bezier(P + n, A(-0.1, -6.1), A(0.2, -9), A(3.9, -9.1), A(4.2, -6.8), 8); P[n++] = A(5.8, -6.2);
    n += bezier(P + n, A(4.2, -5.6), A(4.7, -2.6), A(2.6, -1.1), A(0.6, -1.2), 7) - 1; n += bezier(P + n, A(0.6, -1.2), A(-1.9, -1.4), A(-3.2, -3.2), A(-4.9, -4.6), 6); P[n++] = A(-5.4, -5.6);
    cacher(V, P, n); trait(V, P, n, gris); if (!t) return;
    trait(V, P, bezier(P, A(-1.4, -4.4), A(-0.4, -2.6), A(1.4, -2.5), A(2, -4), 6), gris * 7 / 10); const pt_t o = A(2.5, -7); grain(V, o.x, o.y, gris);
    #undef A
}
static void oiseau(const vue_t *V, int x, int y, int force, int gris, bool vole, bool saute, bool ombre)
{
    const int t = force < 32 ? 0 : force < 64 ? 1 : force < 99 ? 2 : 3;
    tampon(V, un_oiseau, t | vole << 2 | saute << 3 | ombre << 4, x, y, gris, vole ? (boite_t){ PT(-5.6), PT(-5), PT(5.6), PT(2.4) } : (boite_t){ (int16_t)(TAILLES[t] * -PT(6.2) / 256), (int16_t)(TAILLES[t] * -PT(9.4) / 256), (int16_t)(TAILLES[t] * PT(6.6) / 256), PT(0.8) });
}

void dessin_oiseaux(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const motif_pas_t *Q = E->plus; const bool libre = E->actif < 0; const int col = E->v[0] - 1, debut = 16 * (Q->mesure - 1); const int32_t place = maxi(Q->place, 0);
    // du plus haut au plus bas, la choisie en dernier ; vide, elle est là quand même, en gris
    struct { uint8_t p, f, l, c; int16_t d; bool choisie; } T[17]; int nb = 0; bool posee = false; const int d0 = degre(E->v[1], Q->gamme);
    for (int i = 0; i < Q->nb && nb < 16; i++)
    {
        const coup_pas_t *q = &Q->coups[i]; if (q->p == col) { posee = true; continue; }
        const int d = degre(q->n, Q->gamme); int k = nb++; for (; k > 0 && T[k - 1].d < d; k--) T[k] = T[k - 1];
        T[k].p = q->p; T[k].f = q->f; T[k].l = q->l; T[k].c = q->c; T[k].d = (int16_t)d; T[k].choisie = false;
    }
    int chance = 100; for (int i = 0; i < Q->nb; i++) if (Q->coups[i].p == col) chance = Q->coups[i].c;
    T[nb].p = (uint8_t)col; T[nb].f = (uint8_t)E->v[3]; T[nb].l = (uint8_t)E->v[2]; T[nb].c = (uint8_t)chance; T[nb].d = (int16_t)d0; T[nb++].choisie = true;
    // les six fils montrent les notes du motif ; si elles n'y tiennent pas, ceux qui entourent la choisie. La note d'un pas vide n'en est pas,
    // sauf quand on la règle : ce sont les autres qu'on regarde, à partir de la première
    const bool compte = posee || !Q->nb || E->actif == 1; const int milieu = compte ? d0 : degre(Q->coups[0].n, Q->gamme); int bas = milieu, cime = milieu;
    for (int i = 0; i < nb - !compte; i++) { bas = mini(bas, T[i].d); cime = maxi(cime, T[i].d); }
    const int b = bas >> 1, base = 2 * (cime - 2 * b < 2 * FILS ? b - ((FILS - 1 - (((cime + 1) >> 1) - b)) >> 1) : borne(b, ((milieu + 1) >> 1) - FILS + 1, milieu >> 1));
    for (int i = 0; i < nb; i++) T[i].d = (int16_t)(T[i].d - base);

    // les poteaux, les fils ; la lecture est dans une autre page : ils se taisent
    for (int c = 0; c < 2; c++) { const int x = c ? D : G; ligne(V, x, HAUT_FILS - PT(5), x, PT(60), libre ? GRIS(7) : GRIS(4)); for (int k = 0; k < FILS; k++) tampon(V, une_attache, 0, x, HAUT_FILS + k * ECART, libre ? GRIS(11) : GRIS(6), (boite_t){ PT(-2), PT(-1), PT(2), PT(1) }); }
    const int32_t dedans = place - PAS(debut); const int ici = dedans >= 0 && dedans < PAS(16) ? X(0) + (int)(dedans * 7 / 4) : -PT(99);
    for (int k = 0; k < FILS; k++) fil(V, 2 * k, G + PT(2), D - PT(2), E->actif == 1 && 2 * k + base == d0 ? GRIS(9) : libre ? GRIS(4) : GRIS(3), ici);
    for (int k = 0; k < 16; k++) if (k == col || k % 4 == 0) grain(V, X(k), PT(63), k == col ? GRIS(15) : GRIS(6));      // les quatre temps, et le pas choisi
    souffler();
    // les ombres sur les fils, puis les oiseaux
    #define DEHORS(q) ((q).d < 0 || (q).d > 2 * (FILS - 1))
    #define SOUS_LUI(q) ((q).l == 1 && !((q).d & 1) && (q).p < 15 && (!(q).choisie || (posee && (libre || E->actif == 2))) && age_pas(place, Q->longueur, debut + (q).p) >= PAS(1.2))
    for (int i = 0; i < nb; i++)
    {
        if (DEHORS(T[i]) || (T[i].choisie && !posee) || SOUS_LUI(T[i])) continue;
        const int32_t a = age_pas(place, Q->longueur, debut + T[i].p); const int x = X(T[i].p); const bool joue = a < PAS(T[i].l) && pas_entendu(Q, E, M, T[i].c, a);
        fil(V, T[i].d & ~1, x - PT(2), mini(D - PT(2), x + T[i].l * PT(7) - PT(4)), T[i].choisie ? (libre || E->actif == 2 ? GRIS(15) : GRIS(9)) : joue ? GRIS(11) : libre ? GRIS(8) : GRIS(5), -PT(99));
    }
    for (int i = 0; i < nb; i++)
    {
        const int32_t a = age_pas(place, Q->longueur, debut + T[i].p); const int x = X(T[i].p); const bool vu = a < PAS(1.5) && (!T[i].choisie || posee) && pas_entendu(Q, E, M, T[i].c, a);
        const int gris = T[i].choisie ? (posee ? GRIS(15) : GRIS(6)) : vu ? GRIS(12) : libre ? GRIS(8) : GRIS(5), saut = vu && a < PAS(1.2) ? (T[i].d > 2 * (FILS - 1) - 2 ? PT(2) : PT(3)) * (sinus((int)(a * 32768 / PAS(1.2))) >> 6) / 256 : 0;
        if (DEHORS(T[i])) { const int y = T[i].d < 0 ? PT(61) : HAUT_FILS - PT(6); ligne(V, x - PT(1), y, x + PT(1), y, gris); continue; }
        const bool vole = T[i].d & 1; oiseau(V, x, y_fil(T[i].d, x) - (vole ? 0 : saut), T[i].f, gris, vole, saut > 0, SOUS_LUI(T[i]));
    }

    char t[8]; texte_au_centre(V, 4, PT(48), PT(1), dit(E, 1, t), gris_nombre(E->actif, 1)); mesure_et_pas(V, E, Q, place, PT(9));
    for (int i = 2; i < 4; i++) { texte_au_centre(V, 0, PT(16) + i * PT(32), PT(1), i == 2 ? "LENGTH" : "VEL", gris_mot(E->actif, i)); texte_au_centre(V, 2, PT(16) + i * PT(32), PT(9), dit(E, i, t), gris_nombre(E->actif, i)); }

    // La pieuvre cachée : elle se prend pour un oiseau, sur le fil du milieu, le plus loin possible des autres.
    if (E->cachette && Q->nb < 6)
    {
        int p = 8, loin = -1;
        for (int k = 1; k < 15; k++) { int d = 99; for (int i = 0; i < nb; i++) d = mini(d, absolu(T[i].p - k)); if (d > loin) { loin = d; p = k; } }
        const int avant = (int)(dedans >> 8) - p; mini_pieuvre(V, X(p), HAUT_FILS + 3 * ECART + creux(X(p), 3), &(mini_t){ .pose = ASSISE, .r = PT(3.4), .du = avant > 0 ? PT(0.3) : avant < 0 ? PT(-0.3) : 0 });
    }
}
