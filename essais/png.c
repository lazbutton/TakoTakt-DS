// Synthé DS, banc d'essai : les deux écrans en un PNG (sans compression).

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "faux_ds.h"

static uint32_t crc_table[256];

static uint32_t crc(const uint8_t *b, size_t n, uint32_t c)
{
    if (!crc_table[1])
    {
        for (uint32_t i = 0; i < 256; i++)
        {
            uint32_t v = i;
            for (int k = 0; k < 8; k++)
                v = v & 1 ? 0xEDB88320u ^ (v >> 1) : v >> 1;
            crc_table[i] = v;
        }
    }
    c = ~c;
    for (size_t i = 0; i < n; i++)
        c = crc_table[(c ^ b[i]) & 255] ^ (c >> 8);
    return ~c;
}

static void ecrire32(FILE *f, uint32_t v)
{
    uint8_t b[4] = { (uint8_t)(v >> 24), (uint8_t)(v >> 16), (uint8_t)(v >> 8), (uint8_t)v };
    fwrite(b, 1, 4, f);
}

static void morceau(FILE *f, const char *type, const uint8_t *d, size_t n)
{
    ecrire32(f, (uint32_t)n);
    fwrite(type, 1, 4, f);
    fwrite(d, 1, n, f);
    uint32_t c = crc((const uint8_t *)type, 4, 0);
    c = crc(d, n, c);
    ecrire32(f, c);
}

void png_ecrire(const char *chemin, const uint16_t *haut, const uint16_t *bas, int e)
{
    const int ecart = 6;
    int l = 256 * e, h = (192 * 2 + ecart) * e;
    size_t ligne = 1 + (size_t)l * 3;
    uint8_t *brut = calloc(ligne * (size_t)h, 1);
    for (int y = 0; y < h; y++)
    {
        uint8_t *r = brut + ligne * (size_t)y;
        r[0] = 0;
        int sy = y / e;
        const uint16_t *src = NULL;
        if (sy < 192)
            src = haut + sy * 256;
        else if (sy >= 192 + ecart)
            src = bas + (sy - 192 - ecart) * 256;
        for (int x = 0; x < l; x++)
        {
            uint16_t c = src ? src[x / e] : 0;
            r[1 + x * 3] = (uint8_t)((c & 31) * 255 / 31);
            r[2 + x * 3] = (uint8_t)(((c >> 5) & 31) * 255 / 31);
            r[3 + x * 3] = (uint8_t)(((c >> 10) & 31) * 255 / 31);
        }
    }
    // zlib « stocké » : des blocs de 65 535 octets au plus
    size_t n = ligne * (size_t)h;
    size_t blocs = (n + 65534) / 65535;
    size_t taille = 2 + n + blocs * 5 + 4;
    uint8_t *z = malloc(taille), *p = z;
    *p++ = 0x78;
    *p++ = 0x01;
    uint32_t a = 1, b = 0;
    for (size_t i = 0; i < n; i++)
    {
        a = (a + brut[i]) % 65521;
        b = (b + a) % 65521;
    }
    for (size_t i = 0; i < n; i += 65535)
    {
        size_t k = n - i < 65535 ? n - i : 65535;
        *p++ = i + k == n ? 1 : 0;
        *p++ = (uint8_t)k;
        *p++ = (uint8_t)(k >> 8);
        *p++ = (uint8_t)~k;
        *p++ = (uint8_t)(~k >> 8);
        memcpy(p, brut + i, k);
        p += k;
    }
    uint32_t adler = (b << 16) | a;
    *p++ = (uint8_t)(adler >> 24);
    *p++ = (uint8_t)(adler >> 16);
    *p++ = (uint8_t)(adler >> 8);
    *p++ = (uint8_t)adler;

    FILE *f = fopen(chemin, "wb");
    if (f)
    {
        static const uint8_t signature[8] = { 137, 80, 78, 71, 13, 10, 26, 10 };
        fwrite(signature, 1, 8, f);
        uint8_t ihdr[13] = { 0 };
        ihdr[0] = (uint8_t)(l >> 24);
        ihdr[1] = (uint8_t)(l >> 16);
        ihdr[2] = (uint8_t)(l >> 8);
        ihdr[3] = (uint8_t)l;
        ihdr[4] = (uint8_t)(h >> 24);
        ihdr[5] = (uint8_t)(h >> 16);
        ihdr[6] = (uint8_t)(h >> 8);
        ihdr[7] = (uint8_t)h;
        ihdr[8] = 8;
        ihdr[9] = 2;
        morceau(f, "IHDR", ihdr, 13);
        morceau(f, "IDAT", z, (size_t)(p - z));
        morceau(f, "IEND", NULL, 0);
        fclose(f);
    }
    free(z);
    free(brut);
}
