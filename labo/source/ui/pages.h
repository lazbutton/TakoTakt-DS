// TakoTakt Lab : les pages de l'écran du bas, les vues de l'écran du haut, et
// ce que le socle fait autour d'elles.
//
// Une page est un fichier de ui/pages/ : il décrit sa page (page_t) et
// l'inscrit par PAGE(). Une vue, un fichier de ui/vues/ et VUE(). Rien d'autre
// n'est à changer pour en poser une : ni table, ni Makefile.
//
// Le socle (pages.c) dessine le rail, les cases et la barre des lieux, tient
// la croix et les gestes communs, et donne à la page ce qui reste : son
// dessin, son stylet, ses touches. Le mode d'emploi : labo/LISEZMOI.md.

#ifndef PAGES_H
#define PAGES_H

#include "ui/kit.h"

// Les cinq lieux, toujours en bas.
enum { LIEU_SOUND, LIEU_SYNTH, LIEU_PUSH, LIEU_PLAY, LIEU_EXPORT, NB_LIEUX };
#define RAIL_MAX 6
#define RANG_AUCUN (-1)
#define TOUR_MAX 6              // un onglet et les pages de son tour
// Les sons pour lesquels une page est dans le rail : tous ; ceux dont la source
// est faite d'oscillateurs ; ceux dont la source est une prise, type par type
// (un bit par TYPE_… : POUR(TYPE_KIT), POUR(TYPE_NOTE) | POUR(TYPE_WAVE)…), ou
// de n'importe quel type (POUR_PRISE).
//
// À un même rang, la page la plus précise a l'onglet : celle d'un type avant
// celle de toute prise, avant celle de tous les sons. Une autre page de ce rang
// qui est aux prises (pas à tous les sons) passe dans le tour de l'onglet, la
// première : c'est ainsi que REC suit la page de chaque type. Une page sans
// dessin (posée vide : sa fiche n'est pas passée) n'est dans aucun rail.
#define POUR_TOUTES 0
#define POUR_OSC 0x8000
#define POUR(type) (1 << (type))
#define POUR_PRISE ((1 << NB_TYPES) - 1)

// Deux doigts sur l'écran du bas (l'app iPhone seulement : ds/coque.h). Comme
// le stylet : posés, glissés, levés.
typedef struct
{
    uint8_t phase;          // STYLET_POSE, STYLET_GLISSE, STYLET_LEVE
    int16_t x, y;           // leur milieu, en pixels de l'écran du bas
    int16_t x0, y0;         // où il était à la pose
    int16_t echelle;        // leur écart sur 256 : 256 à la pose, 512 deux fois plus écartés
} pince_t;

typedef struct
{
    // Qui elle est.
    const char *nom;        // le nom de son fichier : "synth_filter"
    uint8_t lieu;           // LIEU_…
    int8_t rang;            // sa place dans le rail du lieu (de 0) ; RANG_AUCUN : hors du rail (Push-Off)
    const char *rail;       // son mot dans le rail : "FILTER" ; NULL : une sous-page, ouverte par page_ouvrir, sous
                            // le mot de la page du rail qui a son rang (Record sous NEW)
    // Une page du tour de son onglet (1, 2, 3… ; 0 : non) : une sous-page que le
    // socle ouvre lui-même. L'onglet de son rang touché de nouveau, ou R, mène de
    // la page du rail à la première du tour, puis à la suivante, puis revient ; L
    // remonte. Son mot (rail) remplace celui de
    // l'onglet tant qu'elle est ouverte, et des traits sous le mot comptent les
    // pages du tour. Tant qu'elle n'a pas de dessin (dessiner NULL : posée vide,
    // sa fiche pas encore passée), elle n'est d'aucun tour : rien ne la montre.
    uint8_t tour;
    uint16_t source;        // POUR_… : OSC et la page du type de la prise se partagent le premier rang de SYNTH
    int8_t module;          // sa place dans la chaîne (MODULE_…, pour L et R et l'écran du haut) ; MODULE_AUCUN
    const char *vue;        // la vue de l'écran du haut à son ouverture, par son nom ; NULL : celle d'avant reste
    const char *quoi[3];    // ce qu'on y fait, pour la carte du son (SELECT) : trois lignes de 24 caractères au plus

    // Ses cases : jusqu'à huit numéros de la table des réglages (R_AUCUN : une
    // place vide), que le socle dessine et règle. cases_y : leur haut
    // (0 : CASES_Y).
    const int16_t *cases;
    uint8_t nb_cases;
    uint8_t cases_y;

    // Ce qu'elle fait. Tout est facultatif (NULL).
    void (*ouvrir)(void);       // elle arrive à l'écran
    void (*fermer)(void);       // elle le quitte
    void (*encore)(void);       // son onglet touché alors qu'elle est déjà là
    void (*tache)(void);        // à chaque image, avant le dessin : ce qui avance (jamais dans dessiner)
    // Son dessin, entre PAGE_Y et BARRE_Y − 1 : par zones (k_zone) et par les
    // éléments du kit. Appelée à chaque passage ; ne change aucun état.
    void (*dessiner)(void);
    // Le stylet sur une cible qui n'est pas au socle (ou dans le vide de la
    // page) : posé, glissé, levé. Le geste est ouvert et fermé par le socle :
    // la page n'a qu'à régler (son_regler).
    void (*toucher)(const stylet_t *s);
    // Les touches, avant le socle : rend celles qu'elle prend (KEY_…), que le
    // socle ne traitera pas. « appuyees » compte la répétition de la croix.
    uint32_t (*touches)(uint32_t appuyees, uint32_t tenues, uint32_t lachees);
    // Le pincement (deux doigts) : posé, glissé à chaque image, levé. Sur la DS,
    // jamais. Le stylet posé avant le second doigt ne sert plus (la page n'en
    // reçoit plus rien) ; le socle ouvre un geste à la pose et le ferme au levé.
    void (*pincer)(const pince_t *p);
} page_t;

void pages_inscrire(const page_t *p);
#define PAGE(p) \
    static void __attribute__((constructor)) inscrire_page(void) { pages_inscrire(&(p)); }

// Une vue de l'écran du haut : entre les deux filets (VUE_X, VUE_Y, VUE_L,
// VUE_H), le titre à gauche, une précision à droite, le dessin dessous.
#define VUE_X 8
#define VUE_Y 19
#define VUE_L 240
#define VUE_H 107
// Le dessin sous le titre (P.dessin(8, 34, 240, 88) des maquettes).
#define VUE_DESSIN_Y 34
#define VUE_DESSIN_H 88

typedef struct
{
    const char *nom;            // "spectre"
    void (*ouvrir)(void);       // elle arrive à l'écran (NULL : rien)
    void (*tache)(void);        // à chaque image : ce qui avance, ce qu'elle mesure du son (NULL : rien)
    // Son dessin, par zones : elle redessine peu (les colonnes qui changent),
    // et ne change aucun état. Le socle a effacé sa place à son arrivée.
    void (*dessiner)(void);
} vue_t;

void vues_inscrire(const vue_t *v);
#define VUE(v) \
    static void __attribute__((constructor)) inscrire_vue(void) { vues_inscrire(&(v)); }
// Le titre d'une vue (« SPECTRUM ») et sa précision à droite (« 20 HZ – 20 K »,
// NULL : aucune) ; sa propre zone.
void vue_titre(const char *titre, const char *droite);

// Le socle

void ui_init(void);
void ui_tache(void);            // une fois par image : les touches, le stylet, les tâches
void ui_dessiner(int ecran);    // HAUT ou BAS ; la ROM en dessine un par image

// Aller quelque part.
const page_t *page(void);                       // celle qui est à l'écran
const page_t *page_nommee(const char *nom);     // NULL : pas (encore) là
bool page_ouvrir(const char *nom);              // faux : pas là
void page_rail(int lieu, int rang);             // la page du rail à ce rang
void lieu_ouvrir(int lieu);                     // sa dernière page
void module_ouvrir(int module);                 // la page de ce module de la chaîne
int pages_nb(void);
const page_t *pages_n(int i);
// Cette page est là pour le son en cours (sa source, son type).
bool page_pour_ce_son(const page_t *p);
// Le mot d'une page dans le rail, pour le son en cours : le sien, sauf au premier
// rang de SYNTH, où une prise porte le mot de son type (« KIT » ; la page de REC
// le porte d'ici que celle du type ait son dessin).
const char *page_mot(const page_t *p);
// La case que tient la croix sur la page à l'écran (sa place, −1 : aucune).
int page_focus(void);
void page_focus_poser(int place);
// Lever le cadre (Record : A y enregistre, il ne tient aucune case à l'arrivée) :
// page_focus rend −1, et la croix le repose sur la première case.
void page_focus_lever(void);

// Le retour (B) et la carte du son (SELECT) : plan.c. Dans le code la carte
// s'appelle « plan » : « carte » y est la carte SD.

// La page où mène B, NULL : nulle part. La page d'avant (de nouveau B : celle d'où
// l'on vient) ; d'une sous-page (Record), la page de son onglet. Ni une sous-page ni
// l'accueil de PUSH ne se rouvrent par B.
const page_t *page_retour(void);
// Un onglet pour ce son : la page du rail à ce rang, puis celles de son tour ; rend
// leur nombre (0 : personne à ce rang).
int pages_onglet(int lieu, int rang, const page_t *pages[TOUR_MAX]);
const page_t *lieu_derniere(int lieu);          // la dernière page ouverte d'un lieu, NULL : aucune
const char *lieu_nom(int lieu);                 // « SOUND »

#define PLAN_CASE 0xE00                         // ses cases sont des CIBLE_ONGLET, d'ici à 0xEFF
void plan_ouvrir(void);                         // la croix sur la page à l'écran, qui reste ouverte dessous
void plan_fermer(void);
bool plan_ouvert(void);
const page_t *plan_case(void);                  // la page de la case que tient la croix ; NULL : pas de carte
bool plan_bouge(void);                          // la croix a bougé depuis l'ouverture
void plan_touches(uint32_t appuyees, uint32_t rep);
void plan_toucher(int id);                      // le stylet sur une de ses cases
void plan_dessiner(void);                       // tout l'écran du bas
bool plan_autre(const page_t *p);               // la case TAKOTAKT DS : elle n'ouvre pas de page (tako.c)

// Passer à TakoTakt DS (tako.c) : la DS seulement, où c'est une autre ROM.
bool tako_ici(void);
void tako_demander(void);                       // la question d'abord, s'il y a des changements à perdre
bool tako_tache(void);                          // à chaque image ; vrai : on part, plus rien ne se touche

// Une feuille : une question avant un geste qui ne se défait pas, une phrase,
// deux boutons. Elle prend la place de la page jusqu'à la réponse (au stylet ;
// A : oui ; B : non), puis appelle « reponse ».
typedef struct
{
    const char *sur;            // « BEFORE LOADING CORDES »
    const char *titre;          // « Pad chaud has changes. »
    const char *lignes[3];      // la première en clair, les autres en gris
    const char *non, *oui;      // « DROP », « SAVE FIRST » : oui est le bouton plein
    void (*reponse)(bool oui);
} feuille_t;
void feuille_ouvrir(const feuille_t *f);        // les textes sont recopiés
bool feuille_ouverte(void);

// L'écran du haut (haut.c)

// Ce que l'écran du haut écrit en grand. Sans rien dire, il montre la case
// que tient la croix (son titre, sa valeur, son aide) ; une page sans case,
// ou qui a mieux à dire, le dit ici, et cela reste jusqu'à haut_taire ou à la
// page suivante. pour_mille : la barre sous la valeur, −1 sans.
void haut_dire(const char *nom, const char *valeur, const char *unite, const char *note1, const char *note2,
               const char *note3, int pour_mille);
void haut_taire(void);
// Garder ce que dit la page et sa vue, le temps d'une feuille qui dit autre chose
// (haut_dire, haut_vue) ; les rendre à la réponse. Sans effet si la page a changé.
void haut_garder(void);
void haut_rendre(void);
// Le nom, la forme et le poids de la première ligne, quand ce qu'on montre n'est
// pas le son en cours (« Take 1 », SAMPLE, la prise pas encore gardée) ; NULL, ou
// une autre page : de nouveau le son en cours.
void haut_nommer(const char *nom, int forme, uint32_t poids);
// Le bandeau blanc à la place du réglage (X tenu) ; NULL : plus de bandeau.
void haut_bandeau(const char *ligne1, const char *ligne2);
// La vue, par son nom ; faux : pas (encore) là, la place reste vide.
bool haut_vue(const char *nom);
const char *haut_vue_nom(void);
bool haut_vue_changee(void);    // vrai une fois après un changement de vue (pour le socle)
void haut_tache(void);
void haut_dessiner(void);
void haut_oublier(void);        // au démarrage

// Ce que les pages s'appellent entre elles, posé par le socle avant que la
// fiche qui le remplit soit là.

// La question avant de perdre des changements (L15, ui/pages/sound_history.c,
// planche Sound-Unsaved) : « quoi » dit ce qui va se passer (« LOADING
// CORDES ») ; « suite » est appelée si rien n'est à perdre, ou si la réponse
// est de les laisser tomber (DROP). SAVE FIRST ouvre l'enregistrement
// (export_enregistrer) et garde « suite » en attente : une fois le son enregistré,
// le bouton plein de la page SAVED la reprend. B referme la question : rien n'a
// changé. « suite » peut donc être appelée d'une autre page que celle qui l'a
// donnée : elle ouvre la sienne si elle y tient.
void sound_perdre(const char *quoi, void (*suite)(void));
// Ce que SAVE FIRST a laissé en attente (« LOADING CORDES »), NULL : rien. Le
// reprendre, et revenir à la page qui le demandait si « suite » n'en ouvre pas une
// autre. L'abandonner : le socle, dès qu'on sort d'EXPORT.
const char *sound_attente(void);
void sound_reprendre(void);
void sound_abandonner(void);
// Le clavier pour nommer le son puis l'enregistrer (L18, ui/pages/export_save.c).
void export_enregistrer(void);

// Pour l'essai d'interface.
int ui_essai_lieu(void);
int plan_essai_id(const page_t *p);             // la case de cette page dans la carte ouverte (l'id de sa cible), −1 : pas là
const char *ui_essai_page(void);
// 0 : le nom, 1 : la valeur, 2 : l'unité, 3 à 5 : les notes ; 6 : la première ligne (« Take 1 · SAMPLE 69 K ») ;
// 7 : le bandeau de X
const char *ui_essai_lecture(int quoi);

#endif
