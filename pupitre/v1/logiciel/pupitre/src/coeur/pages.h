// Ce que montre le Pupitre, et ce que font les mains. Quand l'app du Mac dessine, son image passe telle quelle et les gestes lui
// vont. Sinon la carte a trois pages à elle, que Tako fait défiler : FICELLE (pas d'app), PONT (le réseau), ÉCRAN (sa lumière).
// Par-dessus tout : un appareil qui frappe, un morceau qui arrive de la DS. Les molettes 1 et 4 tenues ensemble ouvrent les pages
// de la carte par-dessus celles de l'app.
//
// Une DS en ligne sans l'app (ligne.h) : ses quatre pages (dessins.h) prennent la place de l'accueil. Les molettes 1 à 4 règlent son son,
// Tako passe d'une page à l'autre, et les pages de la carte s'ouvrent comme avec l'app : un tour de trop ne coupe pas le réseau.
#ifndef PAGES_H
#define PAGES_H
#include "dessins.h"
#include "dialogue.h"
#include "ecran.h"
#include "mains.h"
#include "pont.h"
#include "son.h"
#ifdef __cplusplus
extern "C" {
#endif

#define REGLAGES_VERSION 1
typedef struct                      // gardés dans la carte, d'une fois sur l'autre
{
    uint8_t version, appris_fait, retourne, lumiere, repos, sommeil, reseau, chemin;    // lumière et repos sur 100, le sommeil en minutes ; chemin, 1 : toujours par le câble
    appris_t appris;
    connu_t connus[PONT_CONNUS];
} reglages_t;
void reglages_defaut(reglages_t *r);
bool reglages_justes(const reglages_t *r);

enum { PAGE_FICELLE, PAGE_PONT, PAGE_ECRAN, NB_PAGES };
enum { MOMENT_RIEN, MOMENT_ALLUMAGE, MOMENT_ENDROIT, MOMENT_TOURNE, MOMENT_CLIQUE, MOMENT_BRAVO, MOMENT_TOC, MOMENT_PIGEON };
enum { RADIO_ETEINTE, RADIO_DEMARRE, RADIO_ALLUMEE, RADIO_FATIGUEE };    // fatiguée : le courant a manqué, elle reste éteinte
enum { MAISON_SANS, MAISON_CHERCHE, MAISON_RELIEE, MAISON_REFUSEE, MAISON_ABSENTE };   // refusée : le mot de passe

#define PAGES_MIDI 32
typedef struct
{
    reglages_t r;
    bool a_garder;                  // les réglages ont changé : les écrire
    mains_t *mains;
    pont_t *pont;                   // lu et changé ici : l'appelant tient son verrou
    // ce que dit la puce
    bool mac;                       // un ordinateur a reconnu la prise
    uint8_t radio, maison;
    // l'app
    bool app, hote_la, menu;
    uint32_t app_ms, image_ms;
    uint8_t hote[ECRAN_POINTS];
    // la DS
    bool ds;                        // en ligne : dit par l'appelant, avec pages_ds()
    son_t son;
    page_ds_t dessin;               // sa page du moment
    uint32_t dessin_ms;
    bool a_dessiner;                // l'image n'est pas dans `vue` : c'est `dessin`, que trace celui qui montre, hors du verrou
    // où l'on en est
    uint8_t page, moment, etape, groupe, choix, defile;
    uint32_t moment_ms, choix_ms, geste_ms, depuis_ms, texte_ms, octets_ms, menu_ms;
    int8_t choisi;                  // l'appareil qu'on regarde (sa molette, 1 à 3) ; −1 : aucun
    bool dehors, passe;
    uint32_t octets;
    int8_t bas[NB_MOLETTES];        // 1 : enfoncée ; 2 : enfoncée, mais son clic a déjà servi
    uint32_t bas_ms[NB_MOLETTES];
    bool tournee[NB_MOLETTES];
    int8_t cumul[NB_MOLETTES];
    appris_t essai;
    // l'image
    lecteur_t film;
    int film_la;
    uint8_t toile[ECRAN_POINTS], vue[ECRAN_POINTS];
    bool refaire;
    uint8_t contraste;              // 0 : éteinte
    // les messages pour le Mac
    uint8_t midi[PAGES_MIDI][3];
    uint8_t midi_e, midi_l;
} pages_t;

void pages_init(pages_t *p, const reglages_t *r, mains_t *mains, pont_t *pont, uint32_t ms);
void pages_geste(pages_t *p, const geste_t *g, uint32_t ms);
/** Ce que l'app a dit (DIT_…), son brouillon si c'est une image. */
void pages_app(pages_t *p, int dit, const dialogue_t *d, uint32_t ms);
/** La DS est en ligne, ou ne l'est plus. À dire sans cesse. */
void pages_ds(pages_t *p, bool la, uint32_t ms);
/** À appeler sans cesse ; vrai : l'image a changé (`vue`, ou `dessin` si `a_dessiner`). */
bool pages_tic(pages_t *p, uint32_t ms);
bool pages_midi(pages_t *p, uint8_t m[3]);

#ifdef __cplusplus
}
#endif
#endif
