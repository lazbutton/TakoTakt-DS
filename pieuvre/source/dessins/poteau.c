// COMPO, ACCORDS : ce qui vient souvent ensuite, un poteau indicateur (`maquette/dessins-neufs/poteau.js`). L'accord où l'on est,
// en grand ; sur le poteau, une flèche par accord qui vient souvent après lui, le plus fréquent en haut. Celle de l'accord déjà
// écrit à la place suivante est blanche, et sa pointe bat avec la mesure. plus : un poteau_t.
//
// Porté au repos seul : la page ne met pas la croix sur les flèches.
#include "accords.h"
#include "poulpe.h"

#define MAT PT(76)

static const int16_t HAUTS[FLECHES] = { PT(16), PT(29), PT(42), PT(55) }, LONGS[FLECHES] = { PT(47), PT(44), PT(39), PT(32) };

void dessin_poteau(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M;
    const poteau_t *P = E->plus;
    // quatre pas par temps : la pointe bat sur chacun
    const int battue = P->place < 0 ? 0 : PART(0.5) + (cosinus((int)((P->place % PAS(4)) * 64)) >> 7);   // 0 à 256

    ligne(V, MAT, P->nb ? HAUTS[0] - PT(9) : PT(30), MAT, PT(63), GRIS(9));
    ligne(V, MAT - PT(9), PT(63), MAT + PT(9), PT(63), GRIS(5));
    for (int k = 0; k < P->nb; k++)
    {
        static const uint8_t GRIS_DE[FLECHES] = { 11, 9, 8, 7 };
        const int c = k & 1 ? -1 : 1, y = HAUTS[k], bout = MAT + c * LONGS[k];
        const bool la = k == P->vient;
        const int n = la ? GRIS(15) : GRIS_DE[k] * 16, e = la ? PART(1.25) : 256;
        trait_epais(V, (pt_t[2]){ pt(MAT, y), pt(bout, y) }, 2, n, e);
        trait_epais(V, (pt_t[3]){ pt(bout - c * PT(3), y - PT(3)), pt(bout, y), pt(bout - c * PT(3), y + PT(3)) }, 3,
                    la ? n * (PART(0.7) + battue * 3 / 10) >> 8 : n, e);
        const char *nom = P->suites[k].nom, *deg = P->suites[k].degre;
        const int w = largeur_texte(2, nom), x = c > 0 ? MAT / 64 + 5 : MAT / 64 - 4 - w;
        texte(V, 2, PT(x), y - PT(11), nom, n);
        if (deg[0]) texte(V, 0, PT(c > 0 ? x + w + 3 : x - largeur_texte(0, deg) - 2), y - PT(10), deg, la ? GRIS(9) : GRIS(5));
        if (k == 1) souffler();
    }
    souffler();
    texte(V, 4, PT(1), PT(1), P->accord, GRIS(15));
    if (P->degre[0])
    {
        char t[16] = "DEGREE ";
        for (int i = 0; i < 6 && P->degre[i]; i++) t[7 + i] = P->degre[i], t[8 + i] = 0;
        texte(V, 0, PT(2), PT(22), t, GRIS(6));
    }
    // La pieuvre cachée : au pied du poteau, elle lève les yeux vers les flèches, et se demande par où aller.
    if (E->cachette && P->nb <= 3)
        mini_pieuvre(V, MAT + PT(22), PT(63), &(mini_t){ .pose = DEBOUT, .r = PT(3.4), .du = PT(-0.5), .dv = PT(-0.5), .temps = P->place < 0 ? 0 : (int)(P->place * 16) });
}
