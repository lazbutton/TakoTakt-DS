// TakoTakt DS sur l'iPad mini : les demi-flottants.
//
// Les recettes de la batterie (source/coeur/fabrique_recettes.h) sont en demi-flottants. L'A5 sait les convertir, le compilateur ne
// s'en sert pas pour armv7 : il appelle ces deux fonctions de sa bibliothèque, qui les a en Thumb (voir -marm, ipad/Makefile). Les
// voici en ARM, sous le même nom : l'éditeur de liens prend celles-ci.

#include <stdint.h>
#include <string.h>

#ifdef __arm__         // (ailleurs, dans le simulateur, elles ne servent à rien)
#define ETENDRE __extendhfsf2
#define REDUIRE __truncsfhf2
#elif !defined(ETENDRE)
#define ETENDRE ipad_etendre
#define REDUIRE ipad_reduire
#endif

float ETENDRE(uint16_t demi);
uint16_t REDUIRE(float entier);

float ETENDRE(uint16_t demi)
{
    const uint32_t signe = (uint32_t)(demi & 0x8000) << 16, m = demi & 0x3FF;
    const int e = demi >> 10 & 31;
    uint32_t bits;
    float f;
    if (!e)             // zéro, ou plus petit que le plus petit des nombres entiers de sa sorte : m × 2^-24
    {
        f = (float)(int)m * 0x1p-24f;
        memcpy(&bits, &f, 4);
        bits |= signe;
    }
    else
        bits = signe | (uint32_t)(e == 31 ? 255 : e + 112) << 23 | m << 13;
    memcpy(&f, &bits, 4);
    return f;
}

// Au plus proche ; à égale distance, au pair.
uint16_t REDUIRE(float entier)
{
    uint32_t bits;
    memcpy(&bits, &entier, 4);
    const uint32_t signe = bits >> 16 & 0x8000, m = bits & 0x7FFFFF;
    const int e = (int)(bits >> 23 & 255) - 112;
    if (e == 143)       // infini, ou pas un nombre
        return (uint16_t)(signe | 0x7C00 | (m ? 0x200 | m >> 13 : 0));
    if (e >= 31)
        return (uint16_t)(signe | 0x7C00);
    if (e < -10)
        return (uint16_t)signe;
    const uint32_t tout = e > 0 ? (uint32_t)e << 23 | m : m | 0x800000;
    const int ote = e > 0 ? 13 : 14 - e;
    const uint32_t reste = tout & ((1u << ote) - 1), moitie = 1u << (ote - 1);
    uint32_t v = tout >> ote;
    v += reste > moitie || (reste == moitie && (v & 1));
    return (uint16_t)(signe | v);       // (une retenue passe d'elle-même à l'exposant)
}
