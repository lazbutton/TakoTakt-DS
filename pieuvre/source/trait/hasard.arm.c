// Le « hasard » des dessins : voir calcul.h. En ARM : le Thumb de la DS n'a pas de multiplication longue.
#include "calcul.h"

// Le haut d'un produit de deux nombres de 64 bits
static uint64_t haut(uint64_t a, uint64_t b)
{
    uint64_t a0 = (uint32_t)a, a1 = a >> 32, b0 = (uint32_t)b, b1 = b >> 32, m = a1 * b0 + (a0 * b0 >> 32), n = a0 * b1 + (uint32_t)m;
    return a1 * b1 + (m >> 32) + (n >> 32);
}
// frac(sin(a × 127,1 + b × 311,7) × 43758,5453) : au cent-millième près, il n'en resterait rien. Le sinus se calcule donc ici sur
// 60 bits, et le nombre est exactement celui de la maquette. À faire une fois, pas à chaque image.
int hasard(int a, int b)
{
    uint64_t t = (uint64_t)(int64_t)a * 0x3a85169dc3b353afull + (uint64_t)(int64_t)b * 0x9bccee8d2c79579aull;     // l'angle, le tour se replie seul
    uint64_t q = t & 0x3fffffffffffffffull; if (t >> 62 & 1) q = 0x4000000000000000ull - q;                      // dans le quart, 2^62 pour 1
    uint64_t x = haut(q, 0xc90fdaa22168c234ull) << 1, z = haut(x, x) << 2, s = 1ull << 62;                // en radians ; son carré
    #define I(n) (~0ull / (n))
    static const uint64_t INVERSES[9] = { I(342), I(272), I(210), I(156), I(110), I(72), I(42), I(20), I(6) };                // 19 × 18, 17 × 16, …
    #undef I
    for (int i = 0; i < 9; i++) s = (1ull << 62) - haut(haut(z, s) << 2, INVERSES[i]);                               // x - x³/6 + x⁵/120…, en remontant
    s = haut(haut(s, x) << 2, 0xaaee8b98c7e28000ull);
    if (t >> 63) s = -s;
    return (int)(s >> 30 & 0xffff);
}
