// TakoTakt DS sur l'iPhone : ce que la coque Swift appelle.
//
// Le reste est le code de la DS (source/coeur, source/ds, la nouvelle interface
// de pieuvre/source) sur une console sans matériel : console.c (la
// boucle de source/main.c, les touches, les écrans, la carte), son.c
// (l'horloge, le son, la mesure du processeur), reseau_iphone.c (le Wi-Fi
// de l'iPhone et les prises UDP de la DS : la session du Mac, l'ensemble),
// maj.c (la mise à jour de l'app), coque.c (importer, partager), crayon.c (les
// écrans tracés à la définition de l'iPhone).
//
// L'app a un second jeu, TakoTakt Lab, dans une bibliothèque à part (la cible
// TakoTaktLab : ios/TakoTaktLab/, labo/source/ et le cœur compilé pour lui).
// Elle ne montre que ses lab_… d'ici ; jeux.c passe de l'un à l'autre.

#ifndef PONT_H
#define PONT_H

#include <stdbool.h>
#include <stdint.h>

// Les trames du son par seconde : celles de la DS (le bus divisé par 1024).
#define TAKO_FREQ 32728.498046875

// Les touches : les bits de KEY_A… (essais/hote/nds.h).
enum
{
    TAKO_A = 1 << 0,
    TAKO_B = 1 << 1,
    TAKO_SELECT = 1 << 2,
    TAKO_START = 1 << 3,
    TAKO_DROITE = 1 << 4,
    TAKO_GAUCHE = 1 << 5,
    TAKO_HAUT = 1 << 6,
    TAKO_BAS = 1 << 7,
    TAKO_R = 1 << 8,
    TAKO_L = 1 << 9,
    TAKO_X = 1 << 10,
    TAKO_Y = 1 << 11,
};

// Lance la console : la boucle de source/main.c, dans un fil à elle.
void tako_demarrer(void);

// Le jeu sort de scène (faux) ou y revient : dehors, sa boucle attend entre
// deux tours, rien de son état ne bouge ; TakoTakt DS arrête d'abord sa
// lecture. À ne dire qu'une fois que le fil du son ne tire plus son son
// (jeux.c le fait) ; au retour, l'appel attend qu'il ait fini de sortir.
void tako_actif(bool actif);

// Le temps entre une trame qui quitte l'anneau du son et le haut-parleur (s).
void tako_latence(double secondes);

// L'avance que doit prendre l'anneau du son (s) : quand l'app passe derrière,
// avant qu'iOS ne tire le son par gros morceaux (l'écran verrouillé) ; 0 :
// celle de la DS (31 ms), ou plus si les appels sont gros.
void tako_avance(double secondes);

// Les touches tenues, et le stylet sur l'écran du bas (en pixels de la DS,
// 256 × 192). Un appui plus court qu'une image compte pour une image.
void tako_touches(uint32_t tenues);
void tako_stylet(bool appuye, int x, int y);

// Les deux écrans (256 × 192, RGBA), copiés si une image plus récente que
// « vue » est prête ; rend le numéro de la dernière.
uint32_t tako_ecrans(uint32_t vue, uint32_t *haut, uint32_t *bas);

// Les écrans de TakoTakt DS à la définition de l'iPhone (crayon.c). La coque dit
// combien de pixels de l'iPhone prend un écran ; la console retrace tout à cette
// taille. Puis, à chaque image, elle prend ce qui a changé, par bandes de toute
// la largeur, de haut en bas : TAKO_BANDES par écran.
#define TAKO_BANDES 24
#define TAKO_LARGEUR_MAX 2048
#define TAKO_HAUTEUR_MAX 1536
void tako_definition(int largeur, int hauteur);
int tako_bande_haut(int bande, int hauteur);    // la première rangée d'une bande ; TAKO_BANDES : la hauteur

// La liste de dessin (liste.c), celle du Lab : ce que son interface dessine sur un écran, en
// pixels de la DS, pour le redessiner à la définition de l'iPhone. Le premier
// élément est le fond ; les suivants se dessinent dans l'ordre, par-dessus.
enum
{
    TAKO_E_RECT = 1,
    TAKO_E_ARRONDI,
    TAKO_E_CADRE,           // un contour d'un pixel
    TAKO_E_PANNEAU,         // un arrondi, avec un filet de relief en haut
    TAKO_E_POINTILLES,
    TAKO_E_LIGNE,
    TAKO_E_ICONE,
    TAKO_E_POTARD,
    TAKO_E_TEXTE,
};
enum { TAKO_A_GAUCHE, TAKO_CENTRE, TAKO_A_DROITE };

typedef struct
{
    uint8_t op;             // TAKO_E_…
    uint8_t rayon;          // un arrondi, un cadre, un panneau : le rayon demandé (le dessin le borne)
    uint8_t police;         // un texte : 0 petite, 1 texte, 2 forte, 3 titre, 4 grande, 5 capitale
    uint8_t pose;           // un texte : TAKO_A_GAUCHE, TAKO_CENTRE, TAKO_A_DROITE
    int16_t x, y, l, h;     // sa boîte ; un trait : de (x, y) à (l, h) ; un texte : sa gauche, sa ligne de
                            // base, sa largeur sur la DS
    uint16_t c, c2;         // sa teinte (15 bits, comme la DS) ; le relief d'un panneau (0 : sans), le vide
                            // d'un potentiomètre
    int16_t cx0, cy0, cx1, cy1;     // sa découpe
    int16_t a, b;           // une icône : laquelle ; un potentiomètre : sa valeur, son origine ; un texte :
                            // où il commence dans les textes, sa longueur
} tako_element_t;

typedef struct
{
    int16_t x0, y0, x1, y1;         // vide : x0 >= x1
} tako_rect_t;

typedef struct
{
    tako_rect_t sale;       // ce qui a changé depuis la lecture d'avant, à redessiner
    uint16_t accent, blanc; // l'accent choisi (Réglages › Écran), et le blanc de ce qui est choisi en Live
    bool live;              // l'app est en Live
} tako_etat_t;

#define TAKO_ELEMENTS_MAX 4096
#define TAKO_TEXTES_MAX 32768

// Les bandes de l'écran (0 : celui du haut) plus récentes que « vues », leurs
// numéros (0 : jamais vue), copiées à leur place dans « pixels » (largeur ×
// hauteur, 0xFFRRVVBB) ; rend lesquelles, un bit par bande, et l'état si une au
// moins. Rien tant que la console n'est pas à cette définition.
uint32_t tako_bandes(int ecran, uint32_t vues[TAKO_BANDES], uint32_t *pixels, int largeur, int hauteur, tako_etat_t *etat);

// La liste de l'écran (0 : celui du haut), copiée si elle n'est plus celle
// de *numero (0 : jamais lue), qui devient le sien ; rend le nombre
// d'éléments, −1 si rien n'a changé.
int tako_liste(int ecran, uint32_t *numero, tako_element_t *elements, int max, char *textes, int max_textes,
               tako_etat_t *etat);

// Le son, pour le fil du son de l'iPhone : « trames » trames, gauche et droite.
void tako_son(float *gauche, float *droite, int trames);

// La mise à jour de l'app depuis GitHub (maj.c) : l'interface de la DS
// (Réglages › Écran) demande, la coque (MiseAJour.swift) fait.
enum { TAKO_MAJ_CHERCHER, TAKO_MAJ_INSTALLER };

// Brancher la mise à jour, au lancement : la version de l'app (0 : compilée
// à part, pas publiée) et la fonction qui reçoit les demandes. Elle est
// appelée dans le fil de la console : elle passe la main au fil principal,
// sans attendre.
void tako_maj_brancher(uint32_t version, void (*demander)(int action));

// Les réponses : la dernière version publiée (0 : aucune), un échec (pas de
// réseau, GitHub, iOS refuse le lien) ou le retour dans l'app sans
// installation (Annuler).
void tako_maj_trouvee(uint32_t derniere);
void tako_maj_echec(void);
void tako_maj_revenue(void);

// Importer un son ou un dossier, partager un fichier de la carte (coque.c :
// coque_demander de plateforme.h) : la console demande, la coque (Coque.swift)
// fait. Les demandes sont celles de plateforme.h (COQUE_…).
enum { TAKO_COQUE_IMPORTER = 1, TAKO_COQUE_IMPORTER_DOSSIER, TAKO_COQUE_PARTAGER };

// Brancher la coque, au lancement : la fonction qui reçoit les demandes, dans
// le fil de la console ; elle passe la main au fil principal, sans attendre.
// « fichier » (partager : son chemin depuis takotakt/ ; sinon NULL) ne vaut
// que le temps de l'appel : elle le recopie d'abord.
void tako_coque_brancher(void (*demander)(int quoi, const char *fichier));

// TakoTakt Lab, le second jeu : sa console (console.c, son.c et liste.c
// compilés pour lui), comme celle de TakoTakt DS plus haut.
#define LAB_VISIBLE __attribute__((visibility("default")))
LAB_VISIBLE void lab_demarrer(void);
LAB_VISIBLE void lab_actif(bool actif);
LAB_VISIBLE void lab_avance(double secondes);
LAB_VISIBLE void lab_touches(uint32_t tenues);
LAB_VISIBLE void lab_stylet(bool appuye, int x, int y);
LAB_VISIBLE uint32_t lab_ecrans(uint32_t vue, uint32_t *haut, uint32_t *bas);
LAB_VISIBLE int lab_liste(int ecran, uint32_t *numero, tako_element_t *elements, int max, char *textes, int max_textes,
                          tako_etat_t *etat);
LAB_VISIBLE void lab_son(float *gauche, float *droite, int trames);
LAB_VISIBLE void lab_coque_brancher(void (*demander)(int quoi, const char *fichier));

// Deux doigts sur l'écran du bas du Lab (ios/TakoTaktLab/coque_lab.c) : leur
// milieu en pixels de la DS, leur écart sur 256 (256 à la pose, 512 deux fois
// plus écartés) ; « tenu » faux : ils sont levés. Dire la pose avant de lever
// le stylet du premier doigt : le Lab sait alors que ce n'est pas un toucher.
LAB_VISIBLE void lab_pince(bool tenu, int x, int y, int echelle);

// Le son sort d'un casque (et ne revient donc pas dans le micro), ou non.
LAB_VISIBLE void lab_casque(bool branche);

// Le micro du Lab (ios/TakoTaktLab/micro.c) : le Lab demande de l'ouvrir ou
// de le fermer (dans le fil de sa console : la fonction passe la main au fil
// principal, sans attendre), la coque (Micro.swift) lui donne ce qu'il
// entend : mono, de −1 à 1, à la fréquence que dit lab_micro_freq (celle de la
// prise du Lab : le bus de la DS divisé par 2048, ou par 1024), lue à chaque
// ouverture. L'autorisation refusée, elle le dit une fois.
LAB_VISIBLE double lab_micro_freq(void);
LAB_VISIBLE void lab_micro_brancher(void (*demander)(bool ouvrir));
LAB_VISIBLE void lab_micro_trames(const float *trames, int nb);
LAB_VISIBLE void lab_micro_refuse(void);

// Les deux jeux (jeux.c) : un seul est en scène. La coque donne les touches,
// le stylet et le fil du son à celui-là ; elle lit ses écrans elle-même
// (tako_liste, lab_ecrans).
enum { JEU_DS, JEU_LAB, NB_JEUX };

// Met ce jeu en scène : lancé s'il ne tournait pas encore, rappelé sinon ;
// l'autre en sort. Le son passe de l'un à l'autre par un fondu très court. Le
// premier appel lance l'app.
void jeux_choisir(int jeu);
int jeux_courant(void);         // −1 avant le premier choix
void jeux_touches(uint32_t tenues);
void jeux_stylet(bool appuye, int x, int y);
void jeux_avance(double secondes);      // tako_avance, pour les deux
void jeux_son(float *gauche, float *droite, int trames);

#endif
