// La pieuvre : un seul trait, du bout d'un bras au bout de l'autre, et deux yeux. Tous les dessins la prennent ici, pour qu'elle soit
// partout la même. D'après `maquette/dessins/poulpe.js`, dans sa version en trait fin (`T.hd`), la seule que montre la DS.
//
// Les places et les longueurs sont en PT, les angles en TOUR, les parts en PART, les gris en GRIS (calcul.h).
#ifndef POULPE_H
#define POULPE_H
#include "../trait/trait.h"

// Où elle est : (x, y), le cou ; `r`, le rayon de sa tête (11 points sur le logo, de 1 à 60) ; `rot`, elle se penche ; `ex`, `ey`, elle
// s'aplatit ou s'étire.
typedef struct { int x, y, r, rot, ex, ey; } poulpe_t;
static inline poulpe_t poulpe(int x, int y, int r) { return (poulpe_t){ x, y, r, 0, 256, 256 }; }

// Son humeur ne se lit que dans ses yeux. DE_DOS : on ne les voit pas.
typedef enum { OUVERTS, CLOS, RIRE, EFFORT, ETOURDI, SURPRIS, MEFIANT, AMOUR, CLIN, LUNETTES, DE_DOS } humeur_t;

// --- Des lignes souples (elles rendent combien de points ; `n` par morceau, 8 d'ordinaire) --------------------------------------------
#define LIGNE_POINTS(nb, n) (((nb) - 1) * (n) + 1)
int souple(pt_t *R, const pt_t *P, int nb, int n);              // une courbe qui passe par des points
int onde(pt_t *R, const pt_t *P, int nb, int n);                // l'onde du logo : couchée à chaque sommet, elle part droit du premier
int adoucir(pt_t *R, const pt_t *P, int nb, int fort);          // arrondir les angles d'une ligne, sur `fort` ; ADOUCI_POINTS au plus
#define ADOUCI_POINTS 256

// --- Son corps ----------------------------------------------------------------------------------------------------------------------
pt_t poulpe_place(const poulpe_t *C, int u, int v);             // un point de sa tête : u de côté, v au-dessus du cou, à la taille du logo
#define TETE_POINTS 121
int poulpe_tete(pt_t *R, const poulpe_t *C);                    // la tête, d'un côté du cou à l'autre
// Le trait entier. `g` et `d`, ses bras de gauche et de droite, partent du cou, qui se fond en eux ; `ng`, `nd` : BRAS_POINTS au plus.
#define BRAS_POINTS 64
#define CORPS_POINTS (TETE_POINTS + 2 * BRAS_POINTS + 2 * 13)
int poulpe_corps(pt_t *R, const poulpe_t *C, const pt_t *g, int ng, const pt_t *d, int nd);
// Le même quand le cou se fond autrement que d'après sa taille : `k`, sur combien (256 : la taille du logo) ; `fort`, ce qui reste au loin.
int poulpe_joindre(pt_t *R, const poulpe_t *C, const pt_t *g, int ng, const pt_t *d, int nd, int k, int fort);

// Un côté tout fait : une jambe jusqu'à `sol`, la hanche, puis le bras. Il retombe en vague, ou va chercher `main` (`vers`) ; `coude` :
// de combien il se plie, vers le bas (négatif : vers le haut).
typedef struct { int sol, coude, hanche, pied; pt_t main; bool vers; } bras_t;
bras_t bras_pose(const poulpe_t *C);                            // il retombe, 16 points sous le cou (à la taille du logo)
bras_t bras_au_sol(int sol);
bras_t bras_vers(int sol, pt_t main, int coude);
int poulpe_bras(pt_t *R, const poulpe_t *C, int cote, const bras_t *B);     // cote : -1 à gauche, 1 à droite ; BRAS_POINTS au plus

// --- Ses yeux -----------------------------------------------------------------------------------------------------------------------
#define ECART_YEUX PT(4.5)                                           // du milieu de la tête à chaque œil
void poulpe_regard(const vue_t *V, const poulpe_t *C, humeur_t h, int du, int dv);     // du, dv : où elle regarde
void poulpe_regard_ecart(const vue_t *V, const poulpe_t *C, humeur_t h, int du, int dv, int gris, int ecart);
void poulpe_yeux(const vue_t *V, const poulpe_t *C, bool gauche, bool droit, int du, int dv, int cote, int gris, int ecart);   // ouverts ou clos, chacun ; `cote` : PT(2) d'ordinaire

// --- Elle, toute faite ----------------------------------------------------------------------------------------------------------------
// Debout. `cache` : elle passe devant ce qui est dessiné.
void poulpe_debout(const vue_t *V, const poulpe_t *C, const bras_t *g, const bras_t *d, humeur_t h, int du, int dv, int gris, bool cache);
// Elle nage, vole ou flotte : quatre bras qui traînent. `elan` : 256 bras ouverts, 0 bras joints ; `phase` : l'ondulation, en tours.
void poulpe_nageuse(const vue_t *V, const poulpe_t *C, int elan, int phase, int longueur, humeur_t h, int du, int dv, int gris, bool cache);
// Ses huit bras, de gauche à droite, chacun jusqu'à sa main : R[i] prend 25 points. À celui qui appelle de les tracer, chacun à son gris.
void poulpe_huit_bras(pt_t R[8][25], const poulpe_t *C, const pt_t mains[8], int coude);

// Minuscule, pour se cacher dans un dessin ; (x, y) : ses pieds. PEND : accrochée par un bras à (x, y) ; GUETTE : sa tête seule, qui
// dépasse de la ligne y ; MONTE : elle grimpe, collée à un trait vertical ; ASSISE : au bord de quelque chose, jambes pendantes.
typedef enum { DEBOUT, MARCHE, SAUTE, ASSISE, DORT, PEND, GUETTE, MONTE } pose_t;
typedef struct
{
    pose_t pose; humeur_t humeur;
    int r, c;                   // le rayon de sa tête (PT(3.6)) ; le côté où elle s'accroche, 1 ou -1
    int du, dv;                 // où elle regarde, de PT(-1) à PT(1)
    int gris, temps, rot;       // `temps` : son moment, en 1/256 de temps du morceau (PAS(p) / 4)
    bool cache;                 // elle passe devant ce qui est dessiné (oui, sauf si on le lui ôte)
} mini_t;
static inline mini_t mini_pose(pose_t p) { return (mini_t){ .pose = p, .r = PT(3.6), .c = 1, .gris = GRIS(15), .cache = true }; }
poulpe_t poulpe_mini(const vue_t *V, int x, int y, const mini_t *M);        // rend où elle est, pour lui ajouter quelque chose

#endif
