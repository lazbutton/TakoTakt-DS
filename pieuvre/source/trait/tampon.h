// Les tampons : une petite forme qu'on trace souvent (un oiseau, un rond, une fleur) coûte cher au crayon, une vingtaine de µs par coin
// (un rond de six pixels : 470 µs). On la trace une fois, on garde son image, on la repose : 20 à 60 µs.
//
//   static void fleur(const vue_t *V, int x, int y, int gris, int quoi) { … cacher(V, …); trait(V, …, gris); }
//   tampon(V, fleur, ouverture, x, y, GRIS(8), (boite_t){ PT(-5), PT(-6), PT(5), PT(4) });
//
// - `quoi` : tout ce dont la forme dépend en plus de sa place et de son gris, en un nombre. Même forme, même nombre : même image, quel que
//   soit le gris (il se pose avec). Un nombre qui prend peu de valeurs (une ouverture en seize crans) se retrouve plus souvent.
// - La forme trace tout d'après `gris` (une part de lui : `gris * 3 / 5`), et n'appelle `cacher` qu'avec son gris à lui : à 0, elle ne doit
//   rien tracer (c'est ainsi qu'on apprend ce qu'elle cache). Elle n'appelle ni un autre tampon, ni une lettre.
// - `boite` : ce qu'elle occupe autour de (x, y), les traits compris, un point de marge ; 48 × 32 pixels au plus, et neuf cents en tout.
// - Elle se pose au pixel le plus proche, comme une lettre.
// - La place est commune et petite (TAMPONS_OCTETS) : pleine, elle se vide et se remplit à nouveau ; un
//   dessin qui n'y tient pas refait ses tampons à chaque image, et perd tout. L'image d'un dessin ne dépend pas de ce
//   qu'elle contient : la première pose passe par elle aussi.
#ifndef TAMPON_H
#define TAMPON_H
#include "trait.h"

#define TAMPON_L_MAX 48
#define TAMPON_H_MAX 32
#define TAMPON_AIRE 900         // et l × h ne passe pas cela (un nénuphar et sa fleur : 740)
#ifndef TAMPONS_OCTETS
#define TAMPONS_OCTETS 4096
#endif

typedef struct { int16_t x0, y0, x1, y1; } boite_t;
typedef void forme_t(const vue_t *V, int x, int y, int gris, int quoi);
void tampon(const vue_t *V, forme_t *forme, int quoi, int x, int y, int gris, boite_t boite);

#endif
