// Les teintes : celles de `outils.js`, sur la grille de la DS ; le blanc à peine bleuté des dessins par-dessus (`Ecran.rvb`).
#include "couleurs.h"
#include "trait.h"

static const uint8_t TEINTES[7][3] = {
    [ENCRE] = { 31, 31, 31 }, [ROSE] = { 31, 19, 24 }, [LILAS] = { 25, 20, 31 }, [BLEU] = { 16, 23, 31 },
    [AQUA] = { 5, 26, 28 }, [MENTHE] = { 13, 26, 20 }, [AMBRE] = { 30, 23, 12 },
};
uint16_t couleur(int octet, int accent)
{
    static const uint8_t ACCENTS[NB_ACCENTS] = { ROSE, LILAS, MENTHE, AMBRE };
    static const uint16_t BLEUTE[3] = { 975, 985, 1000 };
    const uint8_t *t = TEINTES[(octet & 7) == ACCENT ? ACCENTS[accent & 3] : octet & 7]; unsigned c = 0;
    for (int i = 0; i < 3; i++) c |= (((unsigned)(octet >> 3) * t[i] * BLEUTE[i] * 2 + 31000) / 62000) << (5 * i);
    return (uint16_t)c;
}
