// Le trajet des fils et de la nappe dans la boîte en carton : des cordes de longueur fixe, posées dans la place libre,
// puis le couvercle qui se lève, bascule et se pose debout derrière. Écrit les tables de l'onglet.
//   ./fils bouts.txt > tables.json        ./fils bouts.txt tendu : la longueur qu'il faut à chaque fil, à chaque ouverture
#include "commun.h"
#define NT 61
// --- La nappe : dans le plan (y, z), large de 21 mm, ses deux bouts portés par le couvercle ----------------------
#define NN 68
static float ny[NN], nz[NN], oy[NN], oz[NN];
static const float LN = 100;
static float nappe_dist(const Grille *g, float y, float z, float *n)
{
    float m = 99, best[3] = { 0 };
    for (int k = -5; k <= 5; k++) { float p[3] = { 2.05f * k, y, z }, t[3], d = lire(g, p, t); if (d < m) m = d, memcpy(best, t, 12); }
    if (n) { float q = sqrtf(best[1] * best[1] + best[2] * best[2]) + .05f; n[0] = best[1] / q; n[1] = best[2] / q; }
    return m;
}
static void nappe_bouts(void)
{
    const float d = LN / (NN - 1);
    for (int i = 0; i < 4; i++) {
        float p[3] = { 0, 31 + i * d, 55.2f }, r[3] = { 0, 9.8f + i * d, 49.8f }, q[3];
        vers_monde(p, q); ny[i] = q[1]; nz[i] = q[2]; vers_monde(r, q); ny[NN - 1 - i] = q[1]; nz[NN - 1 - i] = q[2];
    }
}
static void nappe_pas(float g, int tours, float amorti)
{
    const float d = LN / (NN - 1), r = .5f;
    for (int i = 0; i < NN; i++) { float vy = (ny[i] - oy[i]) * amorti, vz = (nz[i] - oz[i]) * amorti; oy[i] = ny[i]; oz[i] = nz[i]; ny[i] += vy; nz[i] += vz - g; }
    for (int k = 0; k < tours; k++) {
        nappe_bouts();
        for (int i = 1; i < NN - 1; i++) {   // un rayon de pli d'au moins 3 mm, et une envie d'être droite
            float dy = ny[i + 1] - ny[i - 1], dz = nz[i + 1] - nz[i - 1], l = sqrtf(dy * dy + dz * dz) + 1e-6f, m = 2 * d * cosf(d / 3 / 2);
            float c = (l < m ? .5f * (l - m) : .08f * (l - 2 * d)) / l * .5f;
            ny[i - 1] += dy * c; nz[i - 1] += dz * c; ny[i + 1] -= dy * c; nz[i + 1] -= dz * c;
        }
        for (int e = 3; e <= 9; e += 3) for (int i = e; i < NN - e; i++) {   // vue de plus loin aussi
            float dy = ny[i + e] - ny[i - e], dz = nz[i + e] - nz[i - e], l = sqrtf(dy * dy + dz * dz) + 1e-6f, c = .012f * (l - 2 * e * d) / l * .5f;
            ny[i - e] += dy * c; nz[i - e] += dz * c; ny[i + e] -= dy * c; nz[i + e] -= dz * c;
        }
        for (int t = 0; t < 4; t++) for (int s = 0; s < 2; s++) for (int i = s; i < NN - 1; i += 2) {
            float dy = ny[i + 1] - ny[i], dz = nz[i + 1] - nz[i], l = sqrtf(dy * dy + dz * dz) + 1e-6f, c = .5f * (l - d) / l;
            ny[i] += dy * c; nz[i] += dz * c; ny[i + 1] -= dy * c; nz[i + 1] -= dz * c;
        }
        for (int i = 4; i < NN - 4; i++) for (int j = i + 5; j < NN - 4; j++) {
            float dy = ny[j] - ny[i], dz = nz[j] - nz[i], l = sqrtf(dy * dy + dz * dz) + 1e-6f;
            if (l < 1.6f) { float c = .5f * (l - 1.6f) / l; ny[i] += dy * c; nz[i] += dz * c; ny[j] -= dy * c; nz[j] -= dz * c; }
        }
        for (int i = 4; i < NN - 4; i++) {
            float n[2], q = nappe_dist(&bas, ny[i], nz[i], n);
            if (q < r) ny[i] += n[0] * (r - q), nz[i] += n[1] * (r - q);
            float p[3] = { 0, ny[i], nz[i] }, t[3]; vers_haut(p, t); q = nappe_dist(&haut, t[1], t[2], n);
            if (q < r) { float m[3] = { 0, n[0], n[1] }, w[3]; sens_monde(m, w); ny[i] += w[1] * (r - q); nz[i] += w[2] * (r - q); }
            if (nz[i] < r) nz[i] = r;
        }
    }
    nappe_bouts();
}

// --- Les fils ----------------------------------------------------------------------------------------------------
#define NFM 40
#define NM 84
static int NF, nf[NFM], h0[NFM], h1[NFM], colle[NFM];   // colle : le fil d'à côté dans la même nappe, ou -1
static float bout[NFM][2][3], X[NFM][NM][3], V[NFM][NM][3], reste[NFM], longueur[NFM];
static float RAYON = 9, RF = .75f, ENTRE = 1.45f, PAS = 1.5f;
enum { GX = 124, GY = 100, GZ = 62, GC = GX * GY * GZ };
static const float GO[3] = { -61.5f, -49.5f, .5f };
static float *cout, *place; static int *prec; static unsigned char *occupe;

static int chemin(const float *a, const float *b, float (*out)[3])
{
    static int *tas, n; static float *cle;
    if (!tas) { tas = malloc(GC * 8 * 4); cle = malloc(GC * 8 * 4); }
    int s = -1, e = -1; float ms = 1e9, me = 1e9;
    for (int q = 0; q < GC; q++) {
        cout[q] = 1e9; prec[q] = -1; if (place[q] < RF) continue;
        float p[3] = { GO[0] + q % GX, GO[1] + q / GX % GY, GO[2] + q / GX / GY }, d = dist(p, a), f = dist(p, b);
        if (p[2] > a[2] + .5f) d += 6; if (p[2] < b[2] - .5f && b[2] < 40) f += 9;       // on quitte une patte par le bas, une prise par le haut
        if (d < ms) ms = d, s = q; if (f < me) me = f, e = q;
    }
    n = 0; cout[s] = 0; tas[n] = s; cle[n++] = 0;
    while (n) {
        int q = tas[0]; float k = cle[0]; int t = tas[--n]; float kt = cle[n]; int i = 0;
        for (;;) { int c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && cle[c + 1] < cle[c]) c++; if (cle[c] >= kt) break; tas[i] = tas[c]; cle[i] = cle[c]; i = c; }
        tas[i] = t; cle[i] = kt;
        if (k > cout[q] + 1e-4f) continue; if (q == e) break;
        int x = q % GX, y = q / GX % GY, z = q / GX / GY;
        for (int dz = -1; dz <= 1; dz++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
            if (!(dx | dy | dz) || x + dx < 0 || x + dx >= GX || y + dy < 0 || y + dy >= GY || z + dz < 0 || z + dz >= GZ) continue;
            int r = (z + dz) * GX * GY + (y + dy) * GX + x + dx; if (place[r] < RF) continue;
            float w = sqrtf(dx * dx + dy * dy + dz * dz) * (1 + (place[r] < 3 ? .5f * (3 - place[r]) : 0) + .5f * (occupe[r] > 2 ? occupe[r] - 2 : 0)), c = k + w;
            if (c < cout[r] - 1e-4f) { cout[r] = c; prec[r] = q; int j = n++; while (j && cle[(j - 1) / 2] > c) { tas[j] = tas[(j - 1) / 2]; cle[j] = cle[(j - 1) / 2]; j = (j - 1) / 2; } tas[j] = r; cle[j] = c; }
        }
    }
    if (prec[e] < 0 && s != e) return 0;
    int m = 0; static int suite[GC]; for (int q = e; q >= 0; q = prec[q]) suite[m++] = q, occupe[q]++;
    memcpy(out[0], a, 12);
    for (int i = 0; i < m; i++) { int q = suite[m - 1 - i]; out[i + 1][0] = GO[0] + q % GX; out[i + 1][1] = GO[1] + q / GX % GY; out[i + 1][2] = GO[2] + q / GX / GY; }
    memcpy(out[m + 1], b, 12); return m + 2;
}

#define HB 3.f
static int tete[1 << 15], suiv[NFM * NM + NN * 11];
static float *pt[NFM * NM + NN * 11], obst[NN * 11][3];
static unsigned hach(int x, int y, int z) { return ((unsigned)x * 73856093u ^ (unsigned)y * 19349663u ^ (unsigned)z * 83492791u) & 32767; }
static void fils_bouts(void)
{
    for (int w = 0; w < NF; w++) for (int e = 0; e < 2; e++) {
        int n = nf[w] - 1; float q[3];
        if (e ? h1[w] : h0[w]) vers_monde(bout[w][e], q); else memcpy(q, bout[w][e], 12);
        memcpy(X[w][e ? n : 0], q, 12);
        if (e && !h1[w]) { memcpy(X[w][n - 1], q, 12); X[w][n - 1][2] += reste[w]; }        // il sort tout droit de sa prise
    }
}
static int CONTACT = 1;
static void fils_pas(float g, int tours, float amorti)
{
    for (int w = 0; w < NF; w++) for (int i = 0; i < nf[w]; i++) for (int c = 0; c < 3; c++) {
        float v = (X[w][i][c] - V[w][i][c]) * amorti; v = v > .7f ? .7f : v < -.7f ? -.7f : v; V[w][i][c] = X[w][i][c]; X[w][i][c] += v - (c == 2 ? g : 0);
    }
    for (int k = 0; k < tours; k++) {
        fils_bouts();
        for (int w = 0; w < NF; w++) {
            float d = reste[w];
            for (int e = 1; e <= 8; e *= 2) for (int i = e; i < nf[w] - e; i++) {
                float *a = X[w][i - e], *b = X[w][i + e], l = dist(a, b) + 1e-6f, g2 = e * d / RAYON, m = 2 * RAYON * sinf(g2 < 1.45f ? g2 : 1.45f), c = (l < m ? .2f * (l - m) : .008f * (l - 2 * e * d)) / l * .5f;
                for (int q = 0; q < 3; q++) { float h = (b[q] - a[q]) * c; a[q] += h; b[q] -= h; }
            }
            for (int r = 0; r < 2; r++) for (int s = 0; s < 2; s++) for (int i = s; i < nf[w] - 1; i += 2) {
                float *a = X[w][i], *b = X[w][i + 1], l = dist(a, b) + 1e-6f, c = .5f * (l - d) / l;
                for (int q = 0; q < 3; q++) { float e = (b[q] - a[q]) * c; a[q] += e; b[q] -= e; }
            }
        }
        // une nappe de fils encore collés : côte à côte, à plat, sauf près des pattes et des prises, où on les a séparés
        if (CONTACT) for (int w = 0; w < NF; w++) for (int q = 1, v = colle[w]; q <= 2 && v >= 0; q++, v = colle[v])
            for (int i = nf[w] * 14 / 84; i < nf[w] - 6; i++) {
                float *a = X[w][i], *b = X[v][i], d = PAS * q, l = dist(a, b) + 1e-6f, c = (q == 1 ? .35f : l < d ? .2f : .02f) * (l - d) / l;
                for (int e = 0; e < 3; e++) { float h = (b[e] - a[e]) * c; a[e] += h; b[e] -= h; }
            }
        if (CONTACT) {
            int n = 0; memset(tete, -1, sizeof tete);
            for (int w = 0; w < NF; w++) for (int i = 2; i < nf[w] - 2; i++) pt[n++] = X[w][i];
            int mobiles = n;
            for (int i = 3; i < NN - 3; i++) for (int j = 0; j < 11; j++) { float *o = obst[i * 11 + j]; o[0] = -10.25f + 2.05f * j; o[1] = ny[i]; o[2] = nz[i]; pt[n++] = o; }
            for (int i = 0; i < n; i++) { unsigned h = hach((int)floorf(pt[i][0] / HB), (int)floorf(pt[i][1] / HB), (int)floorf(pt[i][2] / HB)); suiv[i] = tete[h]; tete[h] = i; }
            for (int i = 0; i < mobiles; i++) {
                int x = (int)floorf(pt[i][0] / HB), y = (int)floorf(pt[i][1] / HB), z = (int)floorf(pt[i][2] / HB);
                for (int dz = -1; dz <= 1; dz++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++)
                    for (int j = tete[hach(x + dx, y + dy, z + dz)]; j >= 0; j = suiv[j]) {
                        if (j <= i + 1 && j < mobiles) continue;
                        float r = j < mobiles ? ENTRE : 1.5f, l = dist(pt[i], pt[j]); if (l >= r || l < 1e-5f || (j < mobiles && j - i < 3)) continue;
                        float c = (l - r) / l * (j < mobiles ? .5f : 1);
                        for (int q = 0; q < 3; q++) { float e = (pt[j][q] - pt[i][q]) * c * .7f; pt[i][q] += e; if (j < mobiles) pt[j][q] -= e; }
                    }
            }
        }
        for (int w = 0; w < NF; w++) for (int i = 2; i < nf[w] - 2; i++) pousser(X[w][i], RF, 1);
    }
    fils_bouts();
}
static float serre(int w) { float d = 9; for (int i = 3; i < nf[w] - 3; i++) { float e = libre(X[w][i]); if (e < d) d = e; } return d; }
static float long_de(int w) { float l = 0; for (int i = 1; i < nf[w]; i++) l += dist(X[w][i], X[w][i - 1]); return l; }

static const float ANG[] = { 0, 4, 10, 17, 25, 33, 40, 46, 52, 58, 64, 70, 76, 82, 88, 94, 100 };
enum { NA = sizeof ANG / sizeof *ANG };
static float R[NA][NFM][NT][3], S[NA][NT][2];
static void sortir(const char *nom, int c)
{
    printf("\"%s\":{\"axes\":[[0,%d],[0,1],[", nom, NF - 1); for (int a = 0; a < NA; a++) printf("%s%g", a ? "," : "", ANG[a]); printf("]],\"values\":[");
    for (int w = 0; w < NF; w++) { printf("%s[", w ? "," : ""); for (int i = 0; i < NT; i++) { printf("%s[", i ? "," : ""); for (int a = 0; a < NA; a++) printf("%s%.1f", a ? "," : "", R[a][w][i][c]); printf("]"); } printf("]"); }
    printf("]}");
}
int main(int argc, char **argv)
{
    int tendu = argc > 2 && !strcmp(argv[2], "tendu");
    grilles(); cout = malloc(GC * 4); prec = malloc(GC * 4); place = malloc(GC * 4); occupe = calloc(GC, 1);
    FILE *f = fopen(argv[1], "r");
    while (NF < NFM && fscanf(f, "%f %f %f %d %f %f %f %d %f %d", &bout[NF][0][0], &bout[NF][0][1], &bout[NF][0][2], &h0[NF], &bout[NF][1][0], &bout[NF][1][1], &bout[NF][1][2], &h1[NF], &longueur[NF], &colle[NF]) == 10) NF++;
    fclose(f); fprintf(stderr, "%d fils\n", NF);
    // la nappe, boîte fermée : elle sort vers l'arrière, pend, et revient dans l'adaptateur
    static const float PLI[][2] = { { 31, 55.2 }, { 36, 55.2 }, { 40.5, 54 }, { 43, 50 }, { 43, 32 }, { 39, 23 }, { 33, 20 }, { 27.5, 23 }, { 25, 31 }, { 24, 43 }, { 20.5, 48.6 }, { 15, 49.8 }, { 9.8, 49.8 } };
    int np = sizeof PLI / sizeof *PLI; float tot = 0; for (int i = 1; i < np; i++) tot += hypotf(PLI[i][0] - PLI[i - 1][0], PLI[i][1] - PLI[i - 1][1]);
    { float fait = 0; for (int i = 0, j = 1; i < NN; i++) { float s = tot * i / (NN - 1), l; while (j < np - 1 && fait + (l = hypotf(PLI[j][0] - PLI[j - 1][0], PLI[j][1] - PLI[j - 1][1])) < s) fait += l, j++; l = hypotf(PLI[j][0] - PLI[j - 1][0], PLI[j][1] - PLI[j - 1][1]); float t = (s - fait) / l; ny[i] = oy[i] = PLI[j - 1][0] + (PLI[j][0] - PLI[j - 1][0]) * t; nz[i] = oz[i] = PLI[j - 1][1] + (PLI[j][1] - PLI[j - 1][1]) * t; } }
    poser(0); for (int k = 0; k < 500; k++) nappe_pas(.004f, 20, .6f);
    { float pire = 9, lg = 0, bz = 99; for (int i = 5; i < NN - 5; i++) { float d = fminf(nappe_dist(&bas, ny[i], nz[i], 0), nappe_dist(&haut, ny[i], nz[i], 0)); if (d < pire) pire = d; if (nz[i] < bz) bz = nz[i]; } for (int i = 1; i < NN; i++) lg += hypotf(ny[i] - ny[i - 1], nz[i] - nz[i - 1]); fprintf(stderr, "nappe : longueur %.1f, place %.2f mm, elle pend jusqu'à z = %.0f\n", lg, pire, bz); }
    for (int q = 0; q < GC; q++) {
        float p[3] = { GO[0] + q % GX, GO[1] + q / GX % GY, GO[2] + q / GX / GY }; place[q] = libre(p);
        if (fabsf(p[0]) < 12) for (int i = 0; i < NN; i++) { float d = hypotf(p[1] - ny[i], p[2] - nz[i]) - .6f; if (d < place[q]) place[q] = d; }
    }
    static float brut[4000][3];
    for (int w = 0; w < NF; w++) {
        int g = w; while (colle[g] >= 0) g = colle[g]; g += (g + 1 < NF && colle[g + 1] == g);   // une nappe suit un seul passage, celui de son deuxième fil
        int m = chemin(bout[g][0], bout[g][1], brut); if (m) memcpy(brut[0], bout[w][0], 12), memcpy(brut[m - 1], bout[w][1], 12); if (!m) { fprintf(stderr, "fil %d : pas de passage\n", w); return 1; }
        float l = 0; for (int i = 1; i < m; i++) l += dist(brut[i], brut[i - 1]);
        nf[w] = longueur[w] > 100 ? NM : (int)(longueur[w] / 2) + 2; if (nf[w] < 8) nf[w] = 8;
        reste[w] = l / (nf[w] - 1); float fait = 0; int j = 1;
        for (int i = 0; i < nf[w]; i++) { float t = l * i / (nf[w] - 1), d; while (j < m - 1 && fait + (d = dist(brut[j], brut[j - 1])) < t) fait += d, j++; d = dist(brut[j], brut[j - 1]) + 1e-6f; float u = (t - fait) / d; u = u > 1 ? 1 : u; for (int c = 0; c < 3; c++) X[w][i][c] = V[w][i][c] = brut[j - 1][c] + (brut[j][c] - brut[j - 1][c]) * u; }
        if (longueur[w] < l) fprintf(stderr, "fil %d : %.0f mm de passage pour %.0f mm de fil\n", w, l, longueur[w]);
    }
    float r0[NFM]; memcpy(r0, reste, sizeof r0);
    for (int k = 0; k < 2200; k++) { float t = fminf(1, k / 1800.f); for (int w = 0; w < NF; w++) reste[w] = r0[w] + (longueur[w] / (nf[w] - 1) - r0[w]) * t; fils_pas(.006f, 10, .7f); }
    for (int k = 0; k < 200; k++) fils_pas(.003f, 25, .3f);
    { float p = 9; int q = 0; for (int w = 0; w < NF; w++) { float d = serre(w), l = long_de(w); if (d < p) p = d, q = w; if (d < .35f || fabsf(l - longueur[w]) > 4) fprintf(stderr, "  fil %d : %.0f mm sur %.0f, place %.2f\n", w, l, longueur[w], d); } fprintf(stderr, "fermé : le fil le plus serré est à %.2f mm d'une pièce (fil %d, rayon %.2f)\n", p, q, .7f); }
    int a = 0; float besoin[NFM] = { 0 }, ou[NFM] = { 0 };
    for (float o = 0; a < NA; o += .25f) {
        poser(o);
        if (o > 0) { for (int k = 0; k < 2; k++) nappe_pas(.006f, 20, .8f); for (int k = 0; k < 2; k++) fils_pas(.02f, 14, .85f); }
        if (o + 1e-3f < ANG[a]) continue;
        if (o > 0) { for (int k = 0; k < 60; k++) nappe_pas(.006f, 20, .5f); for (int k = 0; k < 90; k++) fils_pas(.015f, 16, .7f); }
        float etir = 0; int qui = 0; for (int w = 0; w < NF; w++) { float l = long_de(w) / longueur[w]; if (l > etir) etir = l, qui = w; }
        fprintf(stderr, "ouvert %3.0f (levée %2.0f mm, %2.0f°) : le plus tendu à %.0f %% (fil %d)", o, tz, angle_de(o), 100 * etir, qui);
        if (tendu) {   // chaque fil se raccourcit, dans la même place, jusqu'à être tendu
            static float X0[NFM][NM][3], V0[NFM][NM][3]; float rr[NFM]; memcpy(X0, X, sizeof X); memcpy(V0, V, sizeof V); memcpy(rr, reste, sizeof rr); float rm = RAYON; RAYON = .5f; CONTACT = 0;
            for (int k = 0; k < 900; k++) { for (int w = 0; w < NF; w++) reste[w] = rr[w] * (1 - .75f * fminf(1, k / 700.f)); fils_pas(0, 6, 0); }
            float pire = 0; int q = 0;
            for (int w = 0; w < NF; w++) { float l = long_de(w), s = 9; for (int i = 3; i < nf[w] - 3; i++) for (int u = 0; u < 4; u++) { float p[3]; for (int c = 0; c < 3; c++) p[c] = X[w][i][c] + (X[w][i + 1 < nf[w] ? i + 1 : i][c] - X[w][i][c]) * u / 4; s = fminf(s, libre(p)); } if (l > besoin[w]) besoin[w] = l, ou[w] = o; if (longueur[w] > 100 && l > pire) pire = l, q = w; if (s < -.3f) fprintf(stderr, " [fil %d traverse %.1f]", w, s); }
            fprintf(stderr, " ; il faut %.0f mm au fil %d", pire, q); memcpy(X, X0, sizeof X); memcpy(V, V0, sizeof V); memcpy(reste, rr, sizeof rr); RAYON = rm; CONTACT = 1;
        }
        fprintf(stderr, "\n");
        static float Q[NFM][NM][3]; memcpy(Q, X, sizeof Q);
        for (int k = 0; k < 2; k++) for (int w = 0; w < NF; w++) { float p[3]; memcpy(p, Q[w][0], 12); for (int i = 1; i < nf[w] - 1; i++) for (int c = 0; c < 3; c++) { float v = Q[w][i][c]; Q[w][i][c] = .5f * v + .25f * (p[c] + Q[w][i + 1][c]); p[c] = v; } }
        for (int w = 0; w < NF; w++) for (int i = 0; i < NT; i++) { float t = (nf[w] - 1) * i / (NT - 1.f); int j = (int)t; if (j > nf[w] - 2) j = nf[w] - 2; for (int c = 0; c < 3; c++) R[a][w][i][c] = Q[w][j][c] + (Q[w][j + 1][c] - Q[w][j][c]) * (t - j); }
        for (int i = 0; i < NT; i++) { float t = (NN - 1) * i / (NT - 1.f); int j = (int)t; if (j > NN - 2) j = NN - 2; S[a][i][0] = ny[j] + (ny[j + 1] - ny[j]) * (t - j); S[a][i][1] = nz[j] + (nz[j + 1] - nz[j]) * (t - j); }
        for (int w = 0; w < NF; w++) for (int i = 3; i < NT - 3; i++) for (int k = 0; k < 4; k++) pousser(R[a][w][i], .7f, 1);
        a++;
    }
    if (tendu) { for (int w = 0; w < NF; w++) if (longueur[w] > 100) fprintf(stderr, "fil %2d : %.0f mm au plus fort (ouvert %.0f)\n", w, besoin[w], ou[w]); return 0; }
    printf("{"); sortir("FX", 0); printf(","); sortir("FY", 1); printf(","); sortir("FZ", 2);
    for (int c = 0; c < 2; c++) { printf(",\"%s\":{\"axes\":[[0,1],[", c ? "NZ" : "NY"); for (int q = 0; q < NA; q++) printf("%s%g", q ? "," : "", ANG[q]); printf("]],\"values\":["); for (int i = 0; i < NT; i++) { printf("%s[", i ? "," : ""); for (int q = 0; q < NA; q++) printf("%s%.2f", q ? "," : "", S[q][i][c]); printf("]"); } printf("]}"); }
    printf("}\n"); return 0;
}
