// LA PIEUVRE, la même dans tous les dessins (`maquette/dessins/poulpe.js`) : un seul trait, du bout d'un bras au bout de l'autre, et
// deux yeux carrés. Ses mesures sont celles du logo, où sa tête a un rayon de 11 ; `r` la grandit ou la rapetisse.
//
// Les unités de calcul.h partout : places, rayons, `du`, `dv` en PT ; angles en TOUR ; parts en PART ; gris en GRIS.
// Un champ laissé à zéro prend la valeur que la maquette lui donne d'office ; elle est écrite à côté.
//   poulpe_t C = { .x = PT(64), .y = PT(47), .r = PT(9) };                    // debout, son cou en (64, 47)
//   pieuvre(V, &C, &(cote_t){ .sol = PT(61) }, &(cote_t){ .sol = PT(61), .main = &main }, &(pose_t){ .humeur = CLIN });
//   mini_pieuvre(V, x, y, &(mini_t){ .pose = ASSISE, .du = PT(0.4) });        // la petite, celle qui se cache
#ifndef POULPE_H
#define POULPE_H
#include "../trait/trait.h"

// Elle : (x, y), son cou.
typedef struct
{
    int x, y;
    int r;                      // le rayon de sa tête ; 0 : PT(11)
    int rot;                    // elle se penche
    int ex, ey;                 // étirée en large, en haut ; 0 : PART(1)
    int ecart;                  // du milieu à chaque œil, à la taille du logo ; 0 : PT(4.5)
} poulpe_t;

// Ses yeux. VIDE : on la voit de dos.
enum { OUVERTS, CLOS, RIRE, EFFORT, ETOURDI, SURPRIS, MEFIANT, AMOUR, CLIN, LUNETTES, VIDE };

// --- Des lignes : elles écrivent leurs points dans P et rendent combien --------------------------------------------------------------
#define TETE_POINTS 97          // une tête, jamais plus
#define COURBE_POINTS BEZIER_POINTS     // un morceau de courbe entre deux points donnés, jamais plus

int souple(pt_t *P, const pt_t *A, int n);                      // une courbe qui passe par les n points de A
int onde(pt_t *P, const pt_t *A, int n);                        // l'onde du logo : couchée à chacun de ses sommets
pt_t place(const poulpe_t *C, int u, int v);                    // un point d'elle : `u` de côté, `v` au-dessus du cou, à la taille du logo
int tete(pt_t *P, const poulpe_t *C);                           // d'un côté du cou à l'autre
// Un bras, la tête, un bras : `g` et `d` partent du cou. P tient ng + TETE_POINTS + nd points.
int corps(pt_t *P, const poulpe_t *C, const pt_t *g, int ng, const pt_t *d, int nd);

// --- Ses yeux ------------------------------------------------------------------------------------------------------------------------
void regard(const vue_t *V, const poulpe_t *C, int humeur, int du, int dv, int gris);      // à sa taille ; (du, dv) : où elle regarde
void yeux(const vue_t *V, const poulpe_t *C, bool gauche, bool droit, int du, int dv, int l, int gris);    // ouverts ou clos, de côté `l`

// --- Des poses toutes faites ---------------------------------------------------------------------------------------------------------
// Un côté : une jambe jusqu'à `sol`, la hanche, puis le bras. Avec `main`, il va la chercher ; sinon il retombe en vague.
typedef struct
{
    int sol;                    // 0 : seize points sous le cou (à la taille du logo)
    const pt_t *main;
    int coude;                  // de combien il se plie, vers le bas (négatif : vers le haut) ; 0 : PT(5)
    int hanche;                 // sous le cou, à la taille du logo ; 0 : PT(5)
    int pied;                   // le pied, de combien à droite
} cote_t;
#define BRAS_POINTS (6 * COURBE_POINTS + 1)
int bras(pt_t *P, const poulpe_t *C, int c, const cote_t *K);   // c : -1 à gauche, 1 à droite

typedef struct
{
    int humeur, du, dv;
    int pale;                   // ce qui lui manque pour être blanche : GRIS(15) moins son gris
    bool cache;                 // elle passe devant ce qui est dessiné
} pose_t;
void pieuvre(const vue_t *V, const poulpe_t *C, const cote_t *g, const cote_t *d, const pose_t *Q);      // debout

// Elle nage, vole ou flotte : quatre bras qui traînent derrière elle. `rot` la tourne (TOUR(0.25) : la tête vers la droite).
typedef struct
{
    int elan;                   // PART(1) : les bras ouverts ; 0 : joints
    int phase;                  // l'ondulation, un angle
    int longs;                  // la longueur des bras ; 0 : PT(26)
    pose_t pose;
} nage_t;
void nageuse(const vue_t *V, const poulpe_t *C, const nage_t *N);

// Un de ses huit bras (i : 0 à 7, de gauche à droite), jusqu'à sa main ; à tracer soi-même, chacun à son gris.
#define HUIT_POINTS (3 * COURBE_POINTS + 1)
int huit_bras(pt_t *P, const poulpe_t *C, int i, pt_t main, int coude);        // coude ; 0 : PT(7)

// Minuscule, pour se cacher dans un écran : douze points de haut environ. (x, y) : ses pieds.
//   DEBOUT, MARCHE, SAUTE ; ASSISE : les jambes pendantes, au bord de quelque chose ; DORT ; PEND : accrochée par un bras à (x, y) ;
//   GUETTE : sa tête seule, qui dépasse de la ligne y ; MONTE : elle grimpe, collée à un trait debout.
enum { DEBOUT, MARCHE, SAUTE, ASSISE, DORT, PEND, GUETTE, MONTE };
typedef struct
{
    int pose;
    int r;                      // 0 : PT(3.6)
    int temps;                  // où elle en est de son geste, un angle : `temps: q` de la maquette est TOUR(q / 2), `pas(t) / 4` est position × 32
    int du, dv;                 // où elle regarde, dans les mêmes nombres que la maquette (PT(0.4))
    int rot, humeur, pale;
    bool gauche;                // PEND, MONTE : de l'autre côté de son trait (`c: -1`)
    bool transparente;          // elle ne cache pas ce qui est derrière (`cache: false`)
} mini_t;
poulpe_t mini_pieuvre(const vue_t *V, int x, int y, const mini_t *M);          // rend où est sa tête

#endif
