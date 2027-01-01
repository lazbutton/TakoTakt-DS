// Fabriqué par outils/graver.mjs, ne pas modifier à la main.
#ifndef FILMS_H
#define FILMS_H
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

enum { FILM_ALLUMAGE, FILM_FICELLE, FILM_FICELLE_MAC, FILM_FICELLE_APP, FILM_PONT, FILM_PONT_PASSE, FILM_PIGEON, FILM_TOC, FILM_APPREND, FILM_BRAVO, FILM_REVERBERE, FILM_VEILLE, NB_FILMS };
typedef struct { uint16_t debut, nb, ms; uint8_t fini; } film_t;    // sa première image, combien, la durée de chacune ; fini : il s'arrête sur la dernière
extern const film_t FILMS[NB_FILMS];
extern const uint32_t FILMS_OU[449];
extern const uint8_t FILMS_OCTETS[213614];     // par image : la première ligne qui change, combien, puis les suites

#define ROND_COTE 24
#define ROND_ANGLES 24
extern const uint16_t RONDS_OU[48];
extern const uint8_t RONDS_OCTETS[10998];

enum { PETIT, FIN2, FIN3, FIN4, NB_POLICES };
#define NB_SIGNES 53
extern const char SIGNES[NB_SIGNES + 1];
typedef struct { uint8_t haut, ecart; } police_t;
extern const police_t POLICES[NB_POLICES];
extern const uint8_t LETTRES_LARGE[212];
extern const uint16_t LETTRES_OU[212];
extern const uint8_t LETTRES[10972];

#ifdef __cplusplus
}
#endif
#endif
