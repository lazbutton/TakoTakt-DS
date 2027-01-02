// Ce que la puce fait pour le cœur : la dalle, le câble USB, la radio. Rien d'autre n'y touche.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include "../coeur/pages.h"

// Les broches, telles que le plan de montage les donne (cotes.mjs) : A, B, clic de chaque molette, puis l'écran.
static const uint8_t BROCHES[NB_MOLETTES][3] = { { 4, 5, 6 }, { 7, 15, 16 }, { 17, 18, 8 }, { 1, 2, 42 }, { 41, 40, 39 } };
enum { BROCHE_DC = 9, BROCHE_CS = 10, BROCHE_SDIN = 11, BROCHE_SCLK = 12, BROCHE_RES = 13 };

// Le verrou du cœur : les pages et le pont, vus de plusieurs tâches.
void prendre();
void rendre();
extern pont_t pont;

void dalle_init(bool retourne);
void dalle_retourner(bool r);
void dalle_contraste(uint8_t c);                // 0 : éteinte
void dalle_montrer(const uint8_t *vue);         // n'envoie que les lignes qui changent

void cable_init(const uint8_t moi[6], const uint8_t mac[6]);
bool cable_la();                                // un ordinateur a reconnu la prise
void cable_lien(bool oui);                      // le réseau du câble : allumé avec la radio
void cable_redire();                            // le redit à un ordinateur qui vient d'arriver
void cable_envoyer(const uint8_t *trame, int n);
bool cable_midi(const uint8_t paquet[4]);
void cable_au_revoir();                         // redémarre pour recevoir un nouveau logiciel
extern volatile uint32_t cable_perdues;
void app_dit(int dit, dialogue_t *d);     // au programme principal

void radio_init(const uint8_t moi[6]);
void radio_vouloir(bool oui, bool fatiguee, bool par_cable);
void radio_maison(const char *nom, const char *passe);      // le Wi-Fi de la maison, gardé dans la carte ; un nom vide l'oublie
uint8_t radio_maison_etat();
void effacer_secret(void *p, size_t n);
int radio_maison_signal();
void radio_envoyer(const uint8_t *trame, int n);            // dans l'air, tout de suite ; de n'importe quelle tâche
uint8_t radio_etat();
int radio_canal();
