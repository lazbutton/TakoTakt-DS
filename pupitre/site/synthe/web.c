// Le synthé de la DS dans une page : son code tel quel (source/coeur), et ces quelques commandes pour l'appeler.
#include <string.h>
#include <stdio.h>
#include "synthe.h"
#include "batterie.h"
#define VISIBLE(nom) __attribute__((export_name(#nom)))
void *memcpy(void *d, const void *s, size_t n) { char *a = d; const char *b = s; while (n--) *a++ = *b++; return d; }
void *memmove(void *d, const void *s, size_t n) { char *a = d; const char *b = s; if (a < b) while (n--) *a++ = *b++; else while (n--) a[n] = b[n]; return d; }
void *memset(void *d, int v, size_t n) { char *a = d; while (n--) *a++ = (char)v; return d; }
int memcmp(const void *x, const void *y, size_t n) { const unsigned char *a = x, *b = y; for (; n--; a++, b++) if (*a != *b) return *a - *b; return 0; }
size_t strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
int strcmp(const char *a, const char *b) { while (*a && *a == *b) a++, b++; return *(const unsigned char *)a - *(const unsigned char *)b; }
char *strcpy(char *d, const char *s) { char *r = d; while ((*d++ = *s++)) ; return r; }
// Les textes des réglages ne servent pas ici.
int snprintf(char *d, size_t n, const char *f, ...) { (void)f; if (n) *d = 0; return 0; }
int sprintf(char *d, const char *f, ...) { (void)f; *d = 0; return 0; }

static int16_t SORTIE[BLOC * 2];
VISIBLE(demarrer) void demarrer(void) { synthe_init(); synthe_processeur(PROC_HAUT); synthe_volume(100); }
VISIBLE(sortie) int16_t *sortie(void) { return SORTIE; }
VISIBLE(bloc) void bloc(void) { synthe_bloc(SORTIE); }
VISIBLE(nb_sons) int nb_sons(void) { return NB_PREREGLAGES; }
VISIBLE(nom_son) const char *nom_son(int i) { return PREREGLAGES[i].nom; }
VISIBLE(son) void son(int piste, int i) { synthe_patch(piste, &PREREGLAGES[i].patch); }
VISIBLE(regler) void regler(int piste, int id, int v) { synthe_param(piste, id, v); }
VISIBLE(lire) int lire(int piste, int id) { return synthe_lire_patch(piste)->p[id]; }
VISIBLE(jouer) void jouer(int piste, int note, int vel) { synthe_note_on(piste, note, vel); }
VISIBLE(lacher) void lacher(int piste, int note) { synthe_note_off(piste, note); }
VISIBLE(taire) void taire(void) { synthe_relacher_tout(); }
VISIBLE(frapper) void frapper(int fut, int vel, int decalage) { synthe_frappe(fut, vel, decalage); }
VISIBLE(fut) void fut(int f, int modele, int accord, int declin, int timbre, int volume) { const uint8_t s[NB_SONS_FUT] = { accord, declin, timbre, volume }; synthe_batterie(f, modele, s); }
VISIBLE(fut_echo) void fut_echo(int f, int envoi) { synthe_batterie_echo(f, envoi); }
VISIBLE(kit) void kit(int volume, int envoi) { synthe_batterie_kit(volume, envoi); }
VISIBLE(echo) void echo(int trames, int retour, int niveau) { synthe_echo(trames, retour, niveau); }
VISIBLE(volume) void volume(int v) { synthe_volume(v); }
VISIBLE(voix) int voix(void) { return synthe_voix_actives(); }
