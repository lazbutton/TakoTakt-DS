// L'image fine de l'app iPhone (ios/TakoTaktDS/crayon.c) contre celle de la DS, à chaque image de l'essai d'interface entier (interface_fin :
// le même essai que interface_32, compilé avec CRAYON_FIN). Deux choses :
//   - ce qui est dessiné par morceaux est ce qu'un dessin d'un coup donne : rien ne traîne hors d'un rectangle vidé ;
//   - rien ne manque et rien n'est de trop : un pixel bien allumé sur un des écrans a quelque chose à sa place sur l'autre.
//
//   FIN_LARGEUR=1179 ./interface_fin …       la définition (640 d'ordinaire ; 1179 : un iPhone 14 Pro)
//   FIN_CAPTURES=pas ./interface_fin …       écrit en fin les captures dont le nom contient ce mot (captures/fin-….png)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <zlib.h>
#include "../../ios/TakoTaktDS/Pont.h"
#include "../source/trait/ecrans.h"
#include "../source/trait/trait.h"
#include "../source/trait/fin.h"
#include "fin.h"

int ui_essai_page(void); int palette_choisie(void);
const uint16_t *crayon_essai_image(int e, int *l, int *h);

static int large, haute; static uint16_t *avant[2]; static uint8_t avant_ds[2][ECRAN_H][ECRAN_L]; static bool garde[2];
static long images, d_un_coup_; static int fautes;

__attribute__((constructor)) static void definition(void)
{
    const char *l = getenv("FIN_LARGEUR"); const int w = l ? atoi(l) : 640; tako_definition(w, w * 3 / 4);
}
static void bilan(void) { printf("image fine %d × %d : %ld images, %ld redessinées d'un coup, %d en faute\n", large, haute, images, d_un_coup_, fautes); fflush(stdout); if (fautes || !images) _exit(1); }
static void faute(int e, const char *quoi, int combien, int x, int y)
{
    if (fautes++ < 12) printf("  ÉCHEC fin.c : %s (%d pixels, le premier en %d, %d), écran %d, page %d\n", quoi, combien, x, y, e, ui_essai_page());
}

// Le plus clair de l'image fine autour d'un pixel de la DS, à `m` pixels de la DS près
static int clair_fin(const uint16_t *F, int x, int y, float m)
{
    const float k = (float)large / ECRAN_L; int v = 0;
    const int x0 = maxi((int)((x - m) * k), 0), x1 = mini((int)((x + 1 + m) * k), large), y0 = maxi((int)((y - m) * k), 0), y1 = mini((int)((y + 1 + m) * k), haute);
    for (int j = y0; j < y1; j++) for (int i = x0; i < x1; i++) v = maxi(v, F[j * large + i] >> 3);
    return v;
}
static int clair_ds(int e, int x, int y, int m)
{
    int v = 0; for (int j = maxi(y - m, 0); j <= mini(y + m, ECRAN_H - 1); j++) for (int i = maxi(x - m, 0); i <= mini(x + m, ECRAN_L - 1); i++) v = maxi(v, ecran_image[e][j][i] >> 3);
    return v;
}

void fin_oublier(int e)
{
    const uint16_t *F = crayon_essai_image(e, &large, &haute); garde[e] = F != 0; if (!F) return;
    const size_t n = (size_t)large * (size_t)haute * sizeof *F; avant[e] = realloc(avant[e], n); memcpy(avant[e], F, n); memcpy(avant_ds[e], ecran_image[e], sizeof avant_ds[e]);
}

void fin_dessine(int e, bool d_un_coup)
{
    static bool pret; if (!pret) { pret = true; atexit(bilan); }
    const uint16_t *F = crayon_essai_image(e, &large, &haute); if (!F) return;
    images++;
    if (!d_un_coup) return;
    d_un_coup_++;
    if (garde[e] && !memcmp(avant_ds[e], ecran_image[e], sizeof avant_ds[e]))
    {   // la DS n'a rien changé : la fine non plus
        int n = 0, x = 0, y = 0;
        for (int i = 0; i < large * haute; i++) if (absolu((avant[e][i] >> 3) - (F[i] >> 3)) > 24 && !n++) { x = i % large; y = i / large; }
        if (n) faute(e, "par morceaux, l'image fine n'est pas celle d'un coup", n, x, y);
    }
    garde[e] = false;
    int manque = 0, trop = 0, mx = 0, my = 0, tx = 0, ty = 0;
    for (int y = 0; y < ECRAN_H; y++) for (int x = 0; x < ECRAN_L; x++) if (ecran_image[e][y][x] >> 3 >= 14 && clair_fin(F, x, y, 0.75f) < 60 && !manque++) { mx = x; my = y; }
    const float k = (float)ECRAN_L / (float)large;
    for (int j = 0; j < haute; j += 2) for (int i = 0; i < large; i += 2) if (F[j * large + i] >> 3 >= 140 && clair_ds(e, mini((int)(((float)i + 0.5f) * k), ECRAN_L - 1), mini((int)(((float)j + 0.5f) * k), ECRAN_H - 1), 1) < 4 && !trop++) { tx = i; ty = j; }
    if (manque) faute(e, "l'image fine n'a pas ce que montre la DS", manque, mx, my);
    // (un tampon se pose au pixel le plus proche sur la DS, à sa vraie place ici : un bout de trait peut dépasser d'un rien)
    if (trop > 4) faute(e, "l'image fine montre ce que la DS n'a pas", trop, tx, ty);
}

// --- Les captures (à la place d'essais/png.c) ---------------------------------------------------------------------------------------

static void morceau(FILE *f, const char *type, const uint8_t *d, uint32_t n)
{
    uint8_t t[4] = { (uint8_t)(n >> 24), (uint8_t)(n >> 16), (uint8_t)(n >> 8), (uint8_t)n }; fwrite(t, 1, 4, f); fwrite(type, 1, 4, f); if (n) fwrite(d, 1, n, f);
    uLong c = crc32(0, (const Bytef *)type, 4); if (n) c = crc32(c, d, n);
    uint8_t s[4] = { (uint8_t)(c >> 24), (uint8_t)(c >> 16), (uint8_t)(c >> 8), (uint8_t)c }; fwrite(s, 1, 4, f);
}
void png_ecrire(const char *chemin, const uint16_t *haut, const uint16_t *bas, int echelle)
{
    (void)haut; (void)bas; (void)echelle; const char *mot = getenv("FIN_CAPTURES"); if (!mot || !strstr(chemin, mot)) return;
    int l, h; const uint16_t *F[2] = { crayon_essai_image(0, &l, &h), crayon_essai_image(1, &l, &h) }; if (!F[0]) return;
    const char *nom = strrchr(chemin, '/'); char vers[256]; snprintf(vers, sizeof vers, "captures/fin-%s", nom ? nom + 1 : chemin);
    int C[8][3]; for (int t = 0; t < 8; t++) couleur_pleine(t, palette_choisie(), C[t]);
    const size_t rang = 1 + 3 * (size_t)l; uint8_t *B = malloc(rang * (size_t)h * 2); uLongf nz = compressBound((uLong)(rang * (size_t)h * 2)); uint8_t *Z = malloc(nz);
    for (int e = 0; e < 2; e++) for (int j = 0; j < h; j++)
    {
        uint8_t *q = B + (size_t)(e * h + j) * rang; *q++ = 0;
        for (int i = 0; i < l; i++) { const int o = F[e][j * l + i], v = o >> 3; for (int k = 0; k < 3; k++) *q++ = (uint8_t)(C[o & 7][k] * v / 255); }
    }
    compress2(Z, &nz, B, (uLong)(rang * (size_t)h * 2), 6);
    FILE *f = fopen(vers, "wb"); if (!f) { free(B); free(Z); return; }
    fwrite("\x89PNG\r\n\x1a\n", 1, 8, f);
    const uint8_t I[13] = { (uint8_t)(l >> 24), (uint8_t)(l >> 16), (uint8_t)(l >> 8), (uint8_t)l, (uint8_t)(2 * h >> 24), (uint8_t)(2 * h >> 16), (uint8_t)(2 * h >> 8), (uint8_t)(2 * h), 8, 2, 0, 0, 0 };
    morceau(f, "IHDR", I, 13); morceau(f, "IDAT", Z, (uint32_t)nz); morceau(f, "IEND", 0, 0); fclose(f); free(B); free(Z);
}
