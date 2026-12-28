// COMPO, ACCORDS : une flûte de Pan (`maquette/dessins/flute.js`). Un tuyau par demi-ton, du do grave à gauche, chacun plus court
// que le précédent d'après la vraie loi (la moitié à l'octave). Ceux de l'accord sont blancs, et soufflent quand il joue ; renverser
// l'accord fait passer son plus grave une octave plus haut, à droite. Le nom tient dans la place que laissent les tuyaux courts.
// v : le rang de l'accord (1…), ROOT, TYPE, INVERT ; plus : un flute_t.
//
// Porté sans la pieuvre : la page ne la lui demande pas.
#include "accords.h"

#define X0 PT(2)
#define PAS_X PT(4)
#define BORD PT(9)

// 34 × 2^(-k / 12), en 1/64 de point.
static const uint16_t LONG[TUYAUX] = { 2176, 2054, 1939, 1830, 1727, 1630, 1539, 1452, 1371, 1294, 1221, 1153, 1088, 1027, 969,
                                       915, 864, 815, 769, 726, 685, 647, 611, 576, 544, 513, 485, 457, 432, 408, 385 };

static void tuyau(const vue_t *V, int k, int gris)
{
    const int x = X0 + k * PAS_X, b = BORD + LONG[k];
    // (la ligature ne passe pas dans un tuyau allumé)
    #define PIXEL(o, p) (((o) + (p) * V->z) >> 10)
    const int px = PIXEL(V->x, x + PT(0.6)), py = PIXEL(V->y, BORD + PT(2));
    vider(V, px, py, PIXEL(V->x, x + PT(3.4)) - px, PIXEL(V->y, BORD + PT(4)) - py);
    trait(V, (pt_t[4]){ pt(x, BORD), pt(x, b), pt(x + PAS_X, b), pt(x + PAS_X, BORD) }, 4, gris);
}

// Le souffle : des tirets qui descendent dans le tuyau, clairs en haut, et qui s'éteignent en bas.
static void souffle_dans(const vue_t *V, int k, int force, int32_t age)
{
    const int x = X0 + k * PAS_X + PT(2), b = BORD + LONG[k] - PT(2);
    const int descente = PT(1) - (int)(age * 3 / 4);                     // le départ du motif, comme dans la maquette
    const int16_t coupes[5] = { -PT(1), PT(3), BORD - PT(1), (int16_t)((BORD + b) / 2), (int16_t)(b - PT(1)) };   // quatre gris suffisent
    for (int i = 0; i < 4; i++)
    {
        const int y = coupes[i], y1 = coupes[i + 1], milieu = (y + y1) / 2;
        const int gris = milieu < BORD - PT(1) ? force * (GRIS(15) * (PART(0.35) + maxi(0, milieu) / 3) >> 8) >> 8
                                               : force * (GRIS(11) * (256 - (milieu - BORD) * 256 / (b - BORD + PT(6))) >> 8) >> 8;
        trait_tirets(V, (pt_t[2]){ pt(x, y), pt(x, y1) }, 2, gris, (tirets_t){ PT(1.8), PT(2.2), (int16_t)((descente - (y + PT(1))) % PT(4)) });
    }
}

void dessin_flute(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M;
    const flute_t *F = E->plus;
    const bool libre = E->actif < 0;
    const int corps = libre ? GRIS(4) : GRIS(3);
    // le souffle : la force, qui retombe avec l'âge (0,28 par pas)
    const int souffle = F->force && F->age < JAMAIS ? F->force * decroit((F->age * PART(0.28)) >> 8) / 127 : 0;     // 0 à 256

    // les tuyaux, et la ligature
    ligne(V, X0, BORD + PT(3), X0 + TUYAUX * PAS_X, BORD + PT(3), corps);
    // (un trait coudé par tuyau, son fond et sa paroi de droite : deux lignes coûteraient un quart de plus)
    ligne(V, X0, BORD, X0, BORD + LONG[0], corps);
    for (int k = 0; k < TUYAUX; k++)
    {
        const int x = X0 + k * PAS_X, b = BORD + LONG[k];
        trait(V, (pt_t[3]){ pt(x, b), pt(x + PAS_X, b), pt(x + PAS_X, BORD) }, 3, corps);
    }
    souffler();
    // ceux de l'accord qu'on entend, s'il n'est pas celui qu'on a choisi ; puis ceux du choisi
    if (F->joue != F->choisi)
    {
        const int gris = mel(corps, GRIS(9), mini(256, souffle * 8 / 5));
        for (int k = 0; k < TUYAUX; k++) if (F->joue >> k & 1) tuyau(V, k, gris);
    }
    for (int k = 0; k < TUYAUX; k++) if (F->choisi >> k & 1) tuyau(V, k, F->clairs >> k & 1 ? GRIS(15) : GRIS(7));
    souffler();
    const int f = mini(256, souffle * 3 / 2);
    if (f > PART(0.1)) for (int k = 0; k < TUYAUX; k++) if (F->joue >> k & 1) souffle_dans(V, k, f, F->age);
    souffler();

    // le nom de l'accord : la fondamentale sur sa molette, la sorte sur la sienne
    int x = 43;
    x += texte(V, 5, PT(x), PT(34), F->fond, gris_nombre(E->actif, 1)) + 4;
    if (F->grand[0]) x += texte(V, 5, PT(x), PT(34), F->grand, gris_nombre(E->actif, 2)) + 4;
    // (le reste : en grandes lettres fines ; en petites capitales s'il devait toucher le renversement)
    if (F->reste[0]) texte(V, x + largeur_texte(2, F->reste) <= 100 ? 2 : 0, PT(x), PT(46), F->reste, gris_nombre(E->actif, 2));
    char t[8];
    texte_au_centre(V, 2, PT(16), PT(46), nombre(t, E->v[0], false), gris_nombre(E->actif, 0));
    texte_au_centre(V, 2, PT(112), PT(46), nombre(t, E->v[3], false), gris_nombre(E->actif, 3));
    // « OCT 4 » : un accord monté ou descendu (glisser sur lui) ; la maquette n'a que des accords à l'octave ordinaire
    if (F->octave) texte_au_centre(V, 0, PT(112), PT(35), F->octave, GRIS(9));
    static const char *const NOMS[4] = { "CHORD", "ROOT", "TYPE", "INVERT" };
    for (int i = 0; i < 4; i++) texte_au_centre(V, 0, PT(16) + i * PT(32), PT(59), NOMS[i], gris_mot(E->actif, i));
}
