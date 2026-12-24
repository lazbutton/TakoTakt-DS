// TakoTakt Lab : le kit, les éléments dont sont faites toutes les pages.
//
// D'après le générateur des maquettes (outils/maquettes_labo.py) : mêmes
// mesures, en pixels de la DS, mêmes huit gris, mêmes polices. Une page ne
// dessine que par lui et par les primitives de dessin.h (d_rect, d_ligne…) ;
// elle ne choisit ni couleur ni police hors de celles d'ici.
//
// Trois règles, que l'essai d'interface vérifie à chaque image :
//  - un élément se redessine seul, dans sa zone, quand sa signature change
//    (k_zone) ; il efface d'abord son rectangle (k_effacer : le fond est noir
//    partout) ; l'écran dessiné par morceaux égale un dessin complet ;
//  - tout ce qui se touche est une cible (k_cible) d'au moins 24 × 22, que le
//    kit agrandit s'il le faut autour d'un dessin plus petit ;
//  - dessiner ne change rien : ce qui bouge avance dans la tâche de la page.

#ifndef KIT_H
#define KIT_H

#include "ds/dessin.h"
#include "modele/son.h"

// Les huit gris de la grille de la DS (0 à 31), rien d'autre.
#define GRIS(n) RVB5(n, n, n)
#define K_NOIR   GRIS(0)    // le fond des deux écrans
#define K_NUIT   GRIS(2)    // une touche du clavier, une aire sous une courbe
#define K_FOND   GRIS(4)    // un bouton second
#define K_FILET  GRIS(6)    // les filets, la piste d'une jauge
#define K_MARQUE GRIS(12)   // éteint mais visible : un contour, un réglage sans objet
#define K_SECOND GRIS(18)   // les noms des réglages, ce qui attend
#define K_TEXTE  GRIS(26)   // les valeurs
#define K_BLANC  GRIS(31)   // ce qui est choisi, allumé, tenu

// Les six polices de la ROM, sous le nom qu'elles ont dans les maquettes.
#define F_CAP    (&POLICE_CAPITALE)     // 'c' : les noms des réglages, 9 en capitales
#define F_PETITE (&POLICE_PETITE)       // 'p' : une précision, 9
#define F_TEXTE  (&POLICE_TEXTE)        // 't' : les listes, le texte, 11
#define F_FORTE  (&POLICE_FORTE)        // 'f' : les valeurs des cases, 12
#define F_TITRE  (&POLICE_TITRE)        // 'ti' : un titre, un nom saisi, 16
#define F_GRANDE (&POLICE_GRANDE)       // 'g' : la valeur tenue, 24

// L'écran du bas : le rail (les pages du lieu), la page, la barre des cinq
// lieux. Une page dessine entre PAGE_Y et BARRE_Y − 1, rien ailleurs.
#define RAIL_H 22
#define PAGE_Y 23
#define BARRE_Y 162
#define MARGE 8             // à gauche et à droite de tout
#define LARGE 240           // la largeur utile
// Le graphe d'une page (P.dessin(8, 28, 240, 68) des maquettes).
#define GRAPHE_X 8
#define GRAPHE_Y 28
#define GRAPHE_L 240
#define GRAPHE_H 68
// Les cases : 52 × 27 tous les 60 × 29, quatre par rangée, huit au plus.
#define CASES_Y 101
#define CASE_L 52
#define CASE_H 27
#define CASE_PAS_X 60
#define CASE_PAS_Y 29
#define CASES_MAX 8
// La plus petite cible.
#define CIBLE_MIN_L 24
#define CIBLE_MIN_H 22

void kit_init(void);        // après dessin_init : le noir du Lab sur les deux écrans

// Le texte. Comme dans les maquettes, y est le haut des capitales (dessin.h
// compte depuis le haut de la ligne). Les k_texte rendent la largeur écrite.
int k_texte(int x, int y, const police_t *p, couleur_t c, const char *t);
int k_textef(int x, int y, const police_t *p, couleur_t c, const char *f, ...) __attribute__((format(printf, 5, 6)));
void k_texte_centre(int x, int y, int l, const police_t *p, couleur_t c, const char *t);
void k_texte_droite(int x_droite, int y, const police_t *p, couleur_t c, const char *t);
void k_texte_l(int x, int y, int l, const police_t *p, couleur_t c, const char *t);    // coupé à l pixels
int k_largeur(const police_t *p, const char *t);

// Les zones. k_zone(clé, signature) : vrai s'il faut redessiner (la première
// fois, la signature changée, l'écran oublié) ; la clé est propre à l'écran
// (K_CLE fabrique la sienne à une page ou une vue d'après un numéro à elle).
// Avant chaque zone redessinée, le son est rempli (dessin_pause) : une zone ne
// coûte jamais plus que quelques lignes de texte ou un tiers d'écran de traits.
#define K_CLE(n) (0x4C000000u + (uint32_t)(n))
bool k_zone(uint32_t cle, uint32_t signature);
void k_effacer(int x, int y, int l, int h);     // en noir
void k_souffler(void);      // dans un long dessin : laisser le son se remplir
void k_filet(int x, int y, int l);              // un filet horizontal (K_FILET)
void k_filet_v(int x, int y, int h);
// Un trait en pointillés, horizontal ou vertical : « plein » pixels sur « pas ».
void k_tirets(int x0, int y0, int x1, int y1, int plein, int pas, couleur_t c);

// Les cibles : ce qui se touche sur l'écran du bas. Elles se déclarent à
// chaque passage de dessin, redessiné ou non. Le socle garde celles du rail,
// de la barre et des cases ; les autres vont à la page (page_t.toucher).
enum
{
    CIBLE_AUCUNE,
    CIBLE_RAIL,         // une page du rail (id : son rang)
    CIBLE_LIEU,         // un des cinq lieux (id : LIEU_…)
    CIBLE_LECTURE,      // le bouton de lecture de la barre
    CIBLE_CASE,         // une case de réglage (id : sa place, 0 à 7)
    CIBLE_POIGNEE,      // un carré du graphe
    CIBLE_BOUTON,
    CIBLE_INTER,        // l'interrupteur d'un module de PUSH
    CIBLE_LIGNE,        // une ligne de liste
    CIBLE_ONGLET,       // un choix au-dessus de la page (les familles, les phrases, AMP | FILTER)
    CIBLE_TOUCHE,       // une touche d'un clavier
    CIBLE_SURFACE,      // une surface où le stylet glisse (peut porter d'autres cibles)
};
void k_cible(int genre, int id, int x, int y, int l, int h);

// Le stylet, tel que le socle le donne à la page : la cible prise au posé le
// reste jusqu'au levé.
enum { STYLET_POSE, STYLET_GLISSE, STYLET_LEVE };
typedef struct
{
    uint8_t phase;          // STYLET_…
    bool dedans;            // encore sur la cible prise (au levé : un appui)
    int16_t genre, id;      // la cible prise au posé (CIBLE_AUCUNE : dans le vide)
    int16_t x, y;           // où il est (levé : où il était)
    int16_t x0, y0;         // où il s'est posé
} stylet_t;
const stylet_t *k_stylet(void);         // NULL : levé
bool k_tenu(int genre, int id);         // le stylet tient cette cible
// Un appui : le stylet se lève sur la cible où il s'était posé. (A seul fait
// le même appui sur l'interrupteur, ou sur le bouton plein.)
static inline bool k_appui(const stylet_t *s, int genre, int id)
{
    return s->phase == STYLET_LEVE && s->dedans && s->genre == genre && s->id == id;
}

// Les éléments. Chacun fait sa zone et sa cible ; id le distingue des autres
// du même genre sur la page.

// Les cases de réglage d'une page : jusqu'à CASES_MAX numéros de la table
// (R_AUCUN : pas de case à cette place). Le socle les dessine et les règle
// pour toute page qui donne sa liste (page_t.cases) : la croix, A tenu +
// croix, le stylet qui glisse, le tiret d'une case sans objet.
void k_cases(const int16_t *ids, int n, int y0, int focus);
// Une jauge seule, comme sous une valeur : JAUGE_… ; pour mille ; à crans :
// n crans dont le i-ème.
void k_jauge(int x, int y, int l, int genre, int pour_mille, int n, int i);

// Un carré du graphe, de 7 (9 et un cadre en pointillés quand le stylet le
// tient) : plein pour celui qu'on règle, creux pour les autres. À dessiner
// dans la zone du graphe ; la cible, elle, se déclare à chaque passage :
// k_poignee_cible.
void k_poignee(int id, int x, int y, bool plein);
void k_poignee_cible(int id, int x, int y);

enum { BOUTON_PLEIN, BOUTON_CONTOUR, BOUTON_POINTILLE };   // un seul plein par écran ; en pointillé : impossible ici
void k_bouton(int id, int x, int y, int l, int h, const char *texte, int style);
void k_inter(int id, int x, int y, bool allume);            // 28 × 22
enum { MARQUE_AUCUNE, MARQUE_PLEINE, MARQUE_CREUSE };       // un sample, ou ce qui est chargé ; un patch
void k_ligne(int id, int x, int y, int l, int h, const char *gauche, const char *sous, const char *droite, int marque,
             bool focus);
void k_onglet(int id, int x, int y, int l, int h, const char *texte, bool choisi);

// Pour l'essai d'interface : les cibles du dernier passage de l'écran du bas.
int kit_nb_cibles(void);
void kit_cible_n(int i, int *genre, int *id, int *x, int *y, int *l, int *h);
bool kit_centre(int genre, int id, int *x, int *y);

// Pour le socle (ui/pages.c).
void kit_cibles_debut(void);
bool kit_cible_sous(int x, int y, int *genre, int *id);
bool kit_cible_contient(int genre, int id, int x, int y);
int kit_cible_pleine(void);         // l'id du bouton plein de la page, −1 sans
void kit_stylet(const stylet_t *s); // NULL : levé

#endif
