// Les cinq molettes à poussoir : quinze contacts, lus deux mille fois par seconde, et ce que font les mains.
#ifndef MAINS_H
#define MAINS_H
#include <stdbool.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

#define NB_MOLETTES 5
enum { MOLETTE_1, MOLETTE_2, MOLETTE_3, MOLETTE_4, TAKO };
enum { GESTE_TOURNE, GESTE_APPUIE, GESTE_LACHE };
typedef struct { uint8_t quoi, molette; int8_t crans; } geste_t;

// Ce que la carte a appris de ses molettes, une fois pour toutes : par groupe de trois broches, dans l'ordre du plan.
typedef struct
{
    uint8_t place[NB_MOLETTES];     // la molette que mène ce groupe : un fil branché à la place d'un autre se corrige ici
    int8_t sens[NB_MOLETTES];       // 1, ou −1 : A et B échangés
    uint8_t demi[NB_MOLETTES];      // 1 : ses crans tombent aussi contacts fermés (deux passages par cran au lieu de quatre)
} appris_t;
void appris_defaut(appris_t *a);
bool appris_juste(const appris_t *a);   // une permutation, des sens de 1 ou −1

#define GESTES_MAX 32
typedef struct
{
    appris_t appris;
    uint8_t etat[NB_MOLETTES];      // les deux contacts, A en bit 1, B en bit 0
    int8_t cumul[NB_MOLETTES];      // les passages depuis le dernier cran
    uint32_t depuis[NB_MOLETTES];   // l'heure du dernier passage (µs)
    uint8_t repos_ferme[NB_MOLETTES], vu_ferme[NB_MOLETTES];
    uint8_t clic[NB_MOLETTES], essai[NB_MOLETTES];
    bool pret;
    geste_t file[GESTES_MAX];
    volatile uint8_t ecrit, lu;     // un seul fil écrit, un seul lit
    uint32_t perdus;
} mains_t;
void mains_init(mains_t *m, const appris_t *a);
/** Les contacts, 1 : fermé ; groupe g : A en bit 3g, B en 3g + 1, le clic en 3g + 2. */
void mains_lire(mains_t *m, uint32_t contacts, uint32_t us);
bool mains_geste(mains_t *m, geste_t *g);

#ifdef __cplusplus
}
#endif
#endif
