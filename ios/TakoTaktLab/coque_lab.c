// TakoTakt Lab sur l'iPhone : ce que la coque sait faire autour de la console
// (labo/source/ds/coque.h, sans la DS).
//
// Importer et partager sont ceux de TakoTakt DS, compilés pour le Lab (voir
// console_lab.c). Deux doigts et le casque ne sont qu'à lui : la coque les dit
// du fil principal (Console.swift, Son.swift), le Lab les lit dans sa boucle.

#include "../TakoTaktDS/coque.c"

#include "ds/coque.h"

// Le pincement, en un seul nombre pour que le Lab ne lise jamais une moitié de
// chaque : bit 0 tenu, x sur 8 bits, y sur 8, l'écart sur 15, puis le numéro
// de la pose.
static _Atomic uint64_t pince;

#define NUMERO 32

void lab_pince(bool tenu, int x, int y, int echelle)
{
    // Le fil principal est seul à écrire.
    uint64_t avant = atomic_load(&pince), numero = avant >> NUMERO;
    if (!tenu)
    {
        atomic_store(&pince, numero << NUMERO);
        return;
    }
    if (!(avant & 1))
        numero = (numero + 1) & 0xFFFFFFFFu;
    atomic_store(&pince, numero << NUMERO | (uint64_t)borner(echelle, 1, 32767) << 17 |
                         (uint64_t)borner(y, 0, 191) << 9 | (uint64_t)borner(x, 0, 255) << 1 | 1);
}

bool pince_lire(int *x, int *y, int *echelle)
{
    static bool tenue;              // ce que le Lab sait
    static uint64_t vue;            // la pose qu'il a vue
    uint64_t p = atomic_load(&pince), numero = p >> NUMERO;
    // Levés puis reposés entre deux images : le Lab voit d'abord qu'ils se
    // sont levés, sinon le nouvel écart ferait sauter ce qu'il réglait.
    if (!(p & 1) || (tenue && numero != vue))
    {
        tenue = false;
        return false;
    }
    tenue = true;
    vue = numero;
    *x = (int)(p >> 1 & 0xFF);
    *y = (int)(p >> 9 & 0xFF);
    *echelle = (int)(p >> 17 & 0x7FFF);
    return true;
}

static _Atomic bool casque;         // faux tant que la coque n'a rien dit

void lab_casque(bool branche)
{
    atomic_store(&casque, branche);
}

bool casque_lire(void)
{
    return atomic_load(&casque);
}
