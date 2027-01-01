// Ce que se disent le Mac et le Pupitre, par le MIDI de la prise USB. Le Mac dessine, le Pupitre affiche.
//   vers le Mac : les molettes 1 à 4 et Tako, contrôles 16 à 20 du canal 1, 64 plus ou moins les crans ; leurs clics, notes 0 à 4.
//   dans les deux sens : des messages SysEx F0 7D 54 4B (« TK »), une lettre, puis des octets sous 128, F7. Voir PROTOCOLE.md.
#ifndef DIALOGUE_H
#define DIALOGUE_H
#include <stdbool.h>
#include <stdint.h>
#include "ecran.h"
#ifdef __cplusplus
extern "C" {
#endif

#define DIALOGUE_VERSION 1
#define DIALOGUE_SILENCE 3000       // ms sans un mot du Mac : l'app est partie
enum { MOT_BONJOUR = 1, MOT_IMAGE, MOT_LUMIERE, MOT_ADIEU, MOT_LOGICIEL, MOT_ETAT, MOT_RESEAU, MOT_PORTE, MOT_MAISON, MOT_CHEMIN };   // ceux du Mac ; la réponse : + 0x40
enum { DIT_RIEN, DIT_BONJOUR, DIT_IMAGE, DIT_LUMIERE, DIT_ADIEU, DIT_LOGICIEL, DIT_ETAT, DIT_RESEAU, DIT_PORTE, DIT_MAISON, DIT_CHEMIN };

typedef struct
{
    uint8_t brouillon[ECRAN_POINTS];    // l'image qui arrive ; elle n'est montrée qu'entière
    suites_t suites;
    int rang;                           // l'octet attendu ; −1 : hors d'un message ; −2 : un message qui n'est pas pour nous
    uint8_t mot, y, h, valeur, code;
    bool juste;
    uint32_t images, abimees;
    // Le Wi-Fi de la maison, le temps de le ranger : dialogue_oublier_maison() l'efface aussitôt après.
    char maison[33], passe[65];
    uint8_t n_maison, n_passe;
} dialogue_t;
void dialogue_init(dialogue_t *d);
void dialogue_oublier_maison(dialogue_t *d);
/** Un paquet MIDI de quatre octets reçu par l'USB ; rend ce qui vient d'être dit en entier. DIT_IMAGE : les lignes y à y + h − 1 du brouillon. */
int dialogue_paquet(dialogue_t *d, const uint8_t p[4]);

/** Les paquets de quatre octets d'un message SysEx (F0 … F7) ; rend leur nombre. */
int dialogue_paquets(const uint8_t *message, int n, uint8_t *paquets);
/** La réponse à un bonjour : qui je suis. Rend sa longueur (32 au plus). */
int dialogue_moi(uint8_t *o, int version, const uint8_t mac[6]);
/** Un texte de la carte, sous 128 : son état, pour chercher une panne. Rend sa longueur (n + 6 au plus). */
int dialogue_texte(uint8_t *o, int place, int mot, const char *s);

#ifdef __cplusplus
}
#endif
#endif
