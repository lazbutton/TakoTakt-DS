// Le cœur du logiciel du Pupitre, essayé sur le Mac : ./essais [graine] [dossier des captures]
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../pupitre/src/coeur/pages.h"

static int controles, echecs;
#define VRAI(c, ...) do { controles++; if (!(c) && echecs++ < 15) { printf("  ÉCHEC %s:%d ", __func__, __LINE__); printf(__VA_ARGS__); printf("\n"); } } while (0)
static uint32_t alea = 1;
static uint32_t h(void) { alea ^= alea << 13; alea ^= alea >> 17; alea ^= alea << 5; return alea; }
static int au_hasard(int n) { return (int)(h() % (uint32_t)n); }

// --- Une image en PNG, sans bibliothèque
static uint32_t crc(const uint8_t *b, size_t n, uint32_t c) { c = ~c; while (n--) { c ^= *b++; for (int k = 0; k < 8; k++) c = c >> 1 ^ (0xEDB88320u & -(c & 1)); } return ~c; }
static void bloc(FILE *f, const char *s, const uint8_t *d, uint32_t n)
{
    uint8_t t[4] = { (uint8_t)(n >> 24), (uint8_t)(n >> 16), (uint8_t)(n >> 8), (uint8_t)n };
    fwrite(t, 1, 4, f); fwrite(s, 1, 4, f); if (n) fwrite(d, 1, n, f);
    uint32_t c = crc((const uint8_t *)s, 4, 0); c = crc(d, n, c);
    uint8_t q[4] = { (uint8_t)(c >> 24), (uint8_t)(c >> 16), (uint8_t)(c >> 8), (uint8_t)c }; fwrite(q, 1, 4, f);
}
static void png(const char *nom, const uint8_t *g, int l, int ht)       // g : 0 à 255
{
    const size_t n = (size_t)(l + 1) * (size_t)ht; uint8_t *z = malloc(n + n / 60000 * 5 + 32); size_t k = 0; uint32_t a = 1, b = 0; uint8_t *brut = malloc(n);
    for (int y = 0; y < ht; y++) { brut[y * (l + 1)] = 0; memcpy(brut + y * (l + 1) + 1, g + y * l, (size_t)l); }
    z[k++] = 0x78; z[k++] = 1;
    for (size_t i = 0; i < n; i += 60000) { const size_t m = n - i < 60000 ? n - i : 60000; z[k++] = i + m >= n; z[k++] = (uint8_t)m; z[k++] = (uint8_t)(m >> 8); z[k++] = (uint8_t)~m; z[k++] = (uint8_t)(~m >> 8); memcpy(z + k, brut + i, m); k += m; }
    for (size_t i = 0; i < n; i++) { a = (a + brut[i]) % 65521; b = (b + a) % 65521; }
    z[k++] = (uint8_t)(b >> 8); z[k++] = (uint8_t)b; z[k++] = (uint8_t)(a >> 8); z[k++] = (uint8_t)a;
    FILE *f = fopen(nom, "wb"); if (!f) return; fwrite("\x89PNG\r\n\x1a\n", 1, 8, f);
    uint8_t t[13] = { (uint8_t)(l >> 24), (uint8_t)(l >> 16), (uint8_t)(l >> 8), (uint8_t)l, (uint8_t)(ht >> 24), (uint8_t)(ht >> 16), (uint8_t)(ht >> 8), (uint8_t)ht, 8, 0, 0, 0, 0 };
    bloc(f, "IHDR", t, 13); bloc(f, "IDAT", z, (uint32_t)k); bloc(f, "IEND", (const uint8_t *)"", 0); fclose(f); free(z); free(brut);
}
#define PLANCHE 28
static uint8_t planche[PLANCHE][ECRAN_POINTS]; static int nb_planche; static const char *dossier;
static void capture(const pages_t *p) { if (nb_planche < PLANCHE) memcpy(planche[nb_planche++], p->vue, ECRAN_POINTS); }
static void ecrire_planche(void)
{
    enum { K = 3, COLS = 4, M = 6 }; const int rangs = (nb_planche + COLS - 1) / COLS, l = COLS * (128 * K + M) + M, ht = rangs * (64 * K + M) + M; uint8_t *g = malloc((size_t)(l * ht)); memset(g, 60, (size_t)(l * ht));
    for (int i = 0; i < nb_planche; i++) for (int y = 0; y < 64 * K; y++) for (int x = 0; x < 128 * K; x++) { const int v = planche[i][y / K * 128 + x / K]; g[(M + i / COLS * (64 * K + M) + y) * l + M + i % COLS * (128 * K + M) + x] = (uint8_t)(v * 17); }
    char nom[600]; snprintf(nom, sizeof(nom), "%s/pages.png", dossier); png(nom, g, l, ht); free(g);
}

// --- L'écran et le dialogue -------------------------------------------------------------------------------------------------
static int dire(dialogue_t *d, const uint8_t *m, int n)
{
    static uint8_t p[40000]; const int k = dialogue_paquets(m, n, p); int dit = DIT_RIEN;
    for (int i = 0; i < k; i++) { const int q = dialogue_paquet(d, p + 4 * i); if (q) dit = q; }
    return dit;
}
static void essai_dessins(const char *fichier)
{
    FILE *f = fopen(fichier, "rb"); VRAI(f != NULL, "pas de %s", fichier); if (!f) return;
    static dialogue_t d; static uint8_t g[ECRAN_POINTS], m[40000], vu[ECRAN_POINTS]; uint8_t t[2]; int n = 0, faux = 0; dialogue_init(&d);
    while (fread(g, 1, sizeof(g), f) == sizeof(g) && fread(t, 1, 2, f) == 2)
    {
        const int l = t[0] << 8 | t[1]; if (fread(m, 1, (size_t)l, f) != (size_t)l) break;
        if (dire(&d, m, l) != DIT_IMAGE) { faux++; continue; }
        memcpy(vu + d.y * 128, d.brouillon + d.y * 128, (size_t)d.h * 128);
        n++; if (memcmp(vu, g, sizeof(g)) != 0) faux++;
    }
    fclose(f); VRAI(n > 60 && !faux, "%d images relues, %d fausses", n, faux); printf("  %d images de dessins relues, %d fausses\n", n, faux);
}
static void essai_dialogue(void)
{
    static dialogue_t d; dialogue_init(&d);
    const uint8_t bonjour[] = { 0xF0, 0x7D, 0x54, 0x4B, 1, 1, 0xF7 }, adieu[] = { 0xF0, 0x7D, 0x54, 0x4B, 4, 0xF7 }, flash[] = { 0xF0, 0x7D, 0x54, 0x4B, 5, 'F', 'L', 'A', 'S', 'H', 0xF7 }, presque[] = { 0xF0, 0x7D, 0x54, 0x4B, 5, 'F', 'L', 'A', 'S', 'S', 0xF7 }, lum[] = { 0xF0, 0x7D, 0x54, 0x4B, 3, 55, 0xF7 }, autre[] = { 0xF0, 0x7E, 0x7F, 6, 1, 0xF7 };
    VRAI(dire(&d, bonjour, sizeof(bonjour)) == DIT_BONJOUR, "bonjour"); VRAI(dire(&d, adieu, sizeof(adieu)) == DIT_ADIEU, "adieu");
    VRAI(dire(&d, flash, sizeof(flash)) == DIT_LOGICIEL, "le logiciel"); VRAI(dire(&d, presque, sizeof(presque)) == DIT_RIEN, "un mauvais mot de passe");
    VRAI(dire(&d, lum, sizeof(lum)) == DIT_LUMIERE && d.valeur == 55, "la lumière"); VRAI(dire(&d, autre, sizeof(autre)) == DIT_RIEN, "un message d'un autre appareil");
    // une image noire, puis la même coupée, trop longue, ou coupée par un autre message
    uint8_t m[64]; int n = 0; memcpy(m, bonjour, 4); n = 4; m[n++] = 2; m[n++] = 10; m[n++] = 3; for (int i = 0; i < 1; i++) { m[n++] = 4 + ((512 - 5) >> 7); m[n++] = (512 - 5) & 127; } m[n++] = 0xF7;
    memset(d.brouillon, 9, sizeof(d.brouillon)); VRAI(dire(&d, m, n) == DIT_IMAGE && d.y == 10 && d.h == 4 && d.brouillon[10 * 128] == 0 && d.brouillon[14 * 128 - 1] == 0 && d.brouillon[14 * 128] == 9 && d.brouillon[10 * 128 - 1] == 9, "quatre lignes noires");
    m[n - 2] = 1; VRAI(dire(&d, m, n) == DIT_RIEN && d.abimees == 1, "trop courte"); m[n - 2] = 127; VRAI(dire(&d, m, n) == DIT_RIEN && d.abimees == 2, "trop longue"); m[5] = 62; VRAI(dire(&d, m, n) == DIT_RIEN, "hors de l'écran");
    uint8_t p[4] = { 4, 0xF0, 0x7D, 0x54 }; dialogue_paquet(&d, p); uint8_t note[4] = { 9, 0x90, 60, 100 }; VRAI(dialogue_paquet(&d, note) == DIT_RIEN, "une note au milieu"); uint8_t suite[4] = { 4, 0x4B, 1, 1 }, fin[4] = { 5, 0xF7, 0, 0 }; dialogue_paquet(&d, suite); VRAI(dialogue_paquet(&d, fin) == DIT_BONJOUR, "le message reprend après");
    // qui je suis, et l'aller-retour des paquets
    uint8_t moi[40]; const uint8_t mac[6] = { 0xA0, 0xB1, 0xC2, 0xD3, 0xE4, 0xF5 }; const int l = dialogue_moi(moi, 300, mac); int sept = 1; for (int i = 1; i < l - 1; i++) sept = sept && moi[i] < 128; VRAI(l <= 32 && sept && moi[0] == 0xF0 && moi[l - 1] == 0xF7 && moi[6] * 128 + moi[7] == 300, "sa carte de visite");
    char tx[20]; memset(tx, 'x', 19); tx[19] = 0; VRAI(dialogue_texte(moi, 12, MOT_ETAT, tx) == 12 && moi[11] == 0xF7, "un texte coupé à la place qu'il a");
    const uint8_t res[] = { 0xF0, 0x7D, 0x54, 0x4B, 7, 1, 0xF7 }, porte[] = { 0xF0, 0x7D, 0x54, 0x4B, 8, 0, 0xF7 }, vide[] = { 0xF0, 0x7D, 0x54, 0x4B, 7, 0xF7 }; VRAI(dire(&d, res, sizeof(res)) == DIT_RESEAU && d.valeur == 1 && dire(&d, porte, sizeof(porte)) == DIT_PORTE && d.valeur == 0 && dire(&d, vide, sizeof(vide)) == DIT_RIEN, "le réseau et la porte");
    // la maison : son nom, son mot de passe ; entier ou rien, et rien n'en reste après
    { static uint8_t x[300]; int k = 0; const char *nom = "Chez moi d'été", *mdp = "un très long mot de passe, 63 lettres au plus : 0123456789 abc"; const uint8_t tete[] = { 0xF0, 0x7D, 0x54, 0x4B, MOT_MAISON }; memcpy(x, tete, 5); k = 5; for (int q = 0; q < 2; q++) { const char *c = q ? mdp : nom; x[k++] = (uint8_t)strlen(c); for (const char *z = c; *z; z++) { x[k++] = (uint8_t)*z >> 4; x[k++] = (uint8_t)*z & 15; } } x[k++] = 0xF7;
      VRAI(dire(&d, x, k) == DIT_MAISON && !strcmp(d.maison, nom) && !strcmp(d.passe, mdp), "la maison : « %s »", d.maison); dialogue_oublier_maison(&d); int reste = 0; for (unsigned i = 0; i < sizeof(d.maison); i++) reste += d.maison[i] != 0; for (unsigned i = 0; i < sizeof(d.passe); i++) reste += d.passe[i] != 0; VRAI(!reste, "effacée");
      static uint8_t y[300]; for (int coupe = 6; coupe < k - 1; coupe += 7) { memcpy(y, x, (size_t)coupe); y[coupe] = 0xF7; VRAI(dire(&d, y, coupe + 1) == DIT_RIEN && !d.passe[0] && !d.maison[0], "coupée à %d", coupe); } memcpy(y, x, (size_t)k); y[k - 1] = 3; y[k] = 0xF7; VRAI(dire(&d, y, k + 1) == DIT_RIEN && !d.passe[0], "un octet de trop"); memcpy(y, x, (size_t)k); y[9] = 16; VRAI(dire(&d, y, k) == DIT_RIEN && !d.maison[0], "une moitié trop grande"); memcpy(y, x, (size_t)k); y[5] = 33; VRAI(dire(&d, y, k) == DIT_RIEN, "un nom trop long"); y[5] = 0; y[6] = 65; VRAI(dire(&d, y, k) == DIT_RIEN, "un mot de passe trop long");
      const uint8_t oubli[] = { 0xF0, 0x7D, 0x54, 0x4B, MOT_MAISON, 0, 0, 0xF7 }, ch[] = { 0xF0, 0x7D, 0x54, 0x4B, MOT_CHEMIN, 1, 0xF7 }, ch2[] = { 0xF0, 0x7D, 0x54, 0x4B, MOT_CHEMIN, 2, 0xF7 }; VRAI(dire(&d, oubli, sizeof(oubli)) == DIT_MAISON && !d.maison[0], "oublier"); VRAI(dire(&d, ch, sizeof(ch)) == DIT_CHEMIN && d.valeur == 1 && dire(&d, ch2, sizeof(ch2)) == DIT_RIEN, "le chemin");
      memset(y, 'a', sizeof(y)); k = 5; memcpy(y, tete, 5); y[k++] = 32; for (int i = 0; i < 32; i++) { y[k++] = 5; y[k++] = 10; } y[k++] = 64; for (int i = 0; i < 64; i++) { y[k++] = 3; y[k++] = 1; } y[k++] = 0xF7; VRAI(dire(&d, y, k) == DIT_MAISON && strlen(d.maison) == 32 && strlen(d.passe) == 64, "les plus longs"); dialogue_oublier_maison(&d); }
    // des octets au hasard : jamais d'image fausse acceptée sans être entière, jamais d'écriture dehors (les gardiens du compilateur)
    for (int k = 0; k < 400000; k++) { uint8_t q[4]; q[0] = (uint8_t)au_hasard(256); for (int i = 1; i < 4; i++) q[i] = (uint8_t)(au_hasard(6) ? au_hasard(128) : au_hasard(256)); if (!au_hasard(60)) { q[0] = 4; q[1] = 0xF0; q[2] = 0x7D; q[3] = 0x54; dialogue_paquet(&d, q); q[1] = 0x4B; q[2] = (uint8_t)au_hasard(12); q[3] = (uint8_t)au_hasard(70); } dialogue_paquet(&d, q); }
}
static void essai_ecran(void)
{
    static uint8_t t[ECRAN_POINTS], u[ECRAN_POINTS]; lecteur_t l;
    for (int f = 0; f < NB_FILMS; f++) // chaque film, joué deux fois : sa seconde boucle redonne la première
    {
        film_lancer(&l, f, 0, t); uint32_t e1 = 0, e2 = 0; const int n = FILMS[f].nb;
        for (int k = 0; k < 2 * n; k++) { uint32_t s = crc(t, sizeof(t), 0); if (k < n) e1 += s * (uint32_t)(k + 1); else e2 += s * (uint32_t)(k - n + 1); film_avancer(&l, (uint32_t)(k + 1) * FILMS[f].ms, t); }
        VRAI(FILMS[f].fini || e1 == e2, "le film %d ne boucle pas", f); int max = 0; for (int i = 0; i < ECRAN_POINTS; i++) max = t[i] > max ? t[i] : max; VRAI(max <= 15, "gris %d", max);
    }
    memset(t, 0, sizeof(t)); VRAI(ecran_lumiere(t) == 0, "le noir"); memset(t, 15, sizeof(t)); VRAI(ecran_lumiere(t) >= 995 && ecran_lumiere(t) <= 1005, "le blanc %d", ecran_lumiere(t));
    memset(t, 0, sizeof(t)); VRAI(texte(t, FIN3, 0, 0, "", 15) == 0 && texte(t, FIN3, 3, 4, "Ab é", 15) == texte_large(FIN3, "AB ??"), "un texte et sa largeur");
    for (int k = 0; k < 3000; k++) { char s[12]; int n = au_hasard(11); for (int i = 0; i < n; i++) s[i] = (char)(1 + au_hasard(255)); s[n] = 0; texte(t, au_hasard(NB_POLICES), au_hasard(200) - 40, au_hasard(100) - 20, s, au_hasard(16)); rond(t, au_hasard(160) - 20, au_hasard(90) - 20, au_hasard(100) - 50, au_hasard(2), au_hasard(16)); effacer(u, au_hasard(200) - 40, au_hasard(100) - 20, au_hasard(60), au_hasard(60)); }
    int max = 0; for (int i = 0; i < ECRAN_POINTS; i++) max = t[i] > max ? t[i] : max; VRAI(max <= 15, "les textes débordent en gris");
}

// --- Les molettes -----------------------------------------------------------------------------------------------------------
typedef struct { mains_t m; uint32_t us; uint32_t contacts; } banc_t;
static void lire(banc_t *b, int fois) { for (int i = 0; i < fois; i++) { b->us += 500; mains_lire(&b->m, b->contacts, b->us); } }
static void poser(banc_t *b, int g, int qui, int ferme, int rebonds) { const uint32_t bit = 1u << (3 * g + qui); for (int i = 0; i < rebonds; i++) { b->contacts ^= bit; lire(b, 1); } b->contacts = ferme ? b->contacts | bit : b->contacts & ~bit; }
/** Un cran : quatre passages (deux pour une molette à demi-cran), chacun tenu `t` lectures, avec des rebonds. */
static void cran(banc_t *b, int g, int sens, int t, int rebonds, int demi)
{
    const int un = sens > 0 ? 0 : 1, deux = 1 - un, ici = (int)(b->contacts >> (3 * g) & 3);
    const int k = demi ? (ici == 0 ? 0 : 2) : 0, fin = demi ? k + 2 : 4;
    for (int i = k; i < fin; i++) { const int qui = i % 2 ? deux : un; poser(b, g, qui, i < 2, au_hasard(rebonds + 1)); lire(b, t); }
}
static int compter(banc_t *b, int mol, int *clics) { geste_t g; int s = 0; while (mains_geste(&b->m, &g)) { if (g.molette == mol && g.quoi == GESTE_TOURNE) s += g.crans; else if (clics && g.molette == mol) (*clics)++; else if (clics) *clics += 100; } return s; }
static void essai_mains(void)
{
    appris_t a; appris_defaut(&a); VRAI(appris_juste(&a), "par défaut"); a.place[0] = 1; VRAI(!appris_juste(&a), "deux fois la même"); appris_defaut(&a);
    static banc_t b;
    for (int g = 0; g < 5; g++) for (int sens = -1; sens <= 1; sens += 2) for (int t = 1; t < 40; t += t < 6 ? 1 : 11)
    {
        memset(&b, 0, sizeof(b)); mains_init(&b.m, &a); lire(&b, 4); int s = 0, autres = 0; for (int i = 0; i < 50; i++) { cran(&b, g, sens, t, t > 2 ? 2 : 0, 0); s += compter(&b, g, &autres); } VRAI(s == 50 * sens && !autres, "molette %d, sens %d, %d lectures par passage : %d crans, %d autres", g + 1, sens, t, s, autres);
    }
    // à demi-crans : elle l'apprend toute seule en quelques repos, puis compte chaque cran
    memset(&b, 0, sizeof(b)); mains_init(&b.m, &a); lire(&b, 4); for (int i = 0; i < 8; i++) { cran(&b, 2, 1, 6, 1, 1); lire(&b, 800); } VRAI(b.m.appris.demi[2] == 1, "elle n'a pas appris les demi-crans"); compter(&b, 2, NULL); int s = 0; for (int i = 0; i < 40; i++) { cran(&b, 2, -1, 6, 1, 1); s += compter(&b, 2, NULL); } VRAI(s == -40, "demi-crans : %d", s);
    // des clics qui rebondissent, une molette tournée pendant qu'on la tient
    memset(&b, 0, sizeof(b)); mains_init(&b.m, &a); lire(&b, 4); int c = 0; for (int i = 0; i < 20; i++) { poser(&b, 4, 2, 1, 6); lire(&b, 60); poser(&b, 4, 2, 0, 6); lire(&b, 60); compter(&b, 4, &c); } VRAI(c == 40, "vingt clics : %d", c);
    poser(&b, 1, 2, 1, 4); lire(&b, 30); s = 0; for (int i = 0; i < 9; i++) { cran(&b, 1, 1, 4, 1, 0); } c = 0; s = compter(&b, 1, &c); VRAI(s == 9 && c == 1, "tenue et tournée : %d crans, %d", s, c);
    // la file pleine ne casse rien
    for (int i = 0; i < 100; i++) cran(&b, 3, 1, 2, 0, 0); VRAI(b.m.perdus > 0, "la file ne s'est pas remplie"); s = compter(&b, 3, NULL); VRAI(s == GESTES_MAX - 1, "il en reste %d", s);
    // une molette branchée à l'envers, à la place d'une autre
    a.place[0] = 3; a.place[3] = 0; a.sens[0] = -1; memset(&b, 0, sizeof(b)); mains_init(&b.m, &a); lire(&b, 4); for (int i = 0; i < 5; i++) cran(&b, 0, 1, 3, 1, 0); VRAI(compter(&b, 3, NULL) == -5, "ce qu'elle a appris");
}

// --- Le pont ----------------------------------------------------------------------------------------------------------------
static const uint8_t MOI[6] = { 0xA0, 0x85, 0xE3, 0x11, 0x22, 0x33 }, DS1[6] = { 0x00, 0x1B, 0xEA, 1, 2, 3 }, DS_INCONNUE[6] = { 0x40, 0x99, 0x22, 9, 9, 9 }, TEL[6] = { 0xDA, 0x11, 0x5C, 0x44, 0xA3, 0x5F }, MACC[6] = { 0xA2, 0x85, 0xE3, 0x11, 0x22, 0x34 }, TOUS_[6] = { 255, 255, 255, 255, 255, 255 }, BONJ[6] = { 1, 0, 0x5E, 0, 0, 0xFB };
static uint8_t R[PONT_TRAME]; static int nR; static uint32_t MS = 1000;
static FILE *PCAP;                      // --pcap : les trames, pour qu'un autre que nous les lise (tcpdump)
static void noter(const uint8_t *t, int n) { if (!PCAP) return; const uint32_t e[4] = { MS / 1000, MS % 1000 * 1000, (uint32_t)n, (uint32_t)n }; fwrite(e, 4, 4, PCAP); fwrite(t, 1, (size_t)n, PCAP); }
static int passe(pont_t *p, int cote, const uint8_t *t, int n) { memset(R, 0xEE, sizeof(R)); noter(t, n); const int o = pont_trame(p, cote, t, n, MS, MS * 1000, R, &nR); if (nR) noter(R, nR); VRAI(nR >= 0 && nR <= PONT_TRAME, "réponse de %d octets", nR); return o; }
static uint16_t som(const uint8_t *b, int n, uint32_t s) { for (int i = 0; i + 1 < n; i += 2) s += (uint32_t)(b[i] << 8 | b[i + 1]); if (n & 1) s += (uint32_t)b[n - 1] << 8; while (s >> 16) s = (s & 65535) + (s >> 16); return (uint16_t)s; }
static int ip_(uint8_t *t, const uint8_t *vers, const uint8_t *de, int a, int b, int proto, const uint8_t *d, int n, int ttl)
{
    memcpy(t, vers, 6); memcpy(t + 6, de, 6); t[12] = 8; t[13] = 0; uint8_t *q = t + 14; memset(q, 0, 20); q[0] = 0x45; q[2] = (uint8_t)((20 + n) >> 8); q[3] = (uint8_t)(20 + n); q[8] = (uint8_t)ttl; q[9] = (uint8_t)proto;
    const uint8_t A[4] = { 192, 168, 4, (uint8_t)a }, B[4] = { 192, 168, 4, (uint8_t)b }; if (a >= 0) memcpy(q + 12, A, 4); if (b >= 0) memcpy(q + 16, B, 4); else memset(q + 16, 255, 4); const uint16_t c = (uint16_t)~som(q, 20, 0); q[10] = (uint8_t)(c >> 8); q[11] = (uint8_t)c; memcpy(q + 20, d, (size_t)n); return 34 + n;
}
static int udp_(uint8_t *t, const uint8_t *vers, const uint8_t *de, int a, int b, int pa, int pb, const uint8_t *d, int n) { uint8_t u[1500]; u[0] = (uint8_t)(pa >> 8); u[1] = (uint8_t)pa; u[2] = (uint8_t)(pb >> 8); u[3] = (uint8_t)pb; u[4] = (uint8_t)((n + 8) >> 8); u[5] = (uint8_t)(n + 8); u[6] = u[7] = 0; memcpy(u + 8, d, (size_t)n); return ip_(t, vers, de, a, b, 17, u, n + 8, 64); }
/** Une demande d'adresse ; rend la sorte de la réponse (2 OFFER, 5 ACK, 6 NAK, 0 rien), l'adresse donnée dans *ip. */
static int dhcp(pont_t *p, int cote, const uint8_t *mac, int sorte, int ciaddr, int demande, int serveur, const char *nom, const char *vendeur, bool diffusion, int *ip)
{
    uint8_t b[400], t[600]; memset(b, 0, sizeof(b)); b[0] = b[1] = 1; b[2] = 6; b[4] = 0x12; b[5] = 0x34; b[6] = 0x56; b[7] = 0x78; if (diffusion) b[10] = 0x80; const uint8_t N[3] = { 192, 168, 4 }; if (ciaddr) { memcpy(b + 12, N, 3); b[15] = (uint8_t)ciaddr; } memcpy(b + 28, mac, 6); b[236] = 99; b[237] = 130; b[238] = 83; b[239] = 99;
    int k = 240; b[k++] = 53; b[k++] = 1; b[k++] = (uint8_t)sorte; b[k++] = 0; if (demande) { b[k++] = 50; b[k++] = 4; memcpy(b + k, N, 3); b[k + 3] = (uint8_t)demande; k += 4; } if (serveur) { b[k++] = 54; b[k++] = 4; memcpy(b + k, N, 3); b[k + 3] = (uint8_t)serveur; k += 4; }
    if (nom) { b[k++] = 12; b[k++] = (uint8_t)strlen(nom); memcpy(b + k, nom, strlen(nom)); k += (int)strlen(nom); } if (vendeur) { b[k++] = 60; b[k++] = (uint8_t)strlen(vendeur); memcpy(b + k, vendeur, strlen(vendeur)); k += (int)strlen(vendeur); } b[k++] = 55; b[k++] = 3; b[k++] = 1; b[k++] = 3; b[k++] = 6; b[k++] = 255;
    const int n = udp_(t, TOUS_, mac, ciaddr ? ciaddr : -1, -1, 68, 67, b, 300); if (!ciaddr) memset(t + 26, 0, 4);
    VRAI(passe(p, cote, t, n) == PONT_RIEN, "une demande d'adresse ne passe pas de l'autre côté"); if (!nR) return 0;
    const uint8_t *q = R + 14, *u = q + 20, *d = u + 8; const int lu = u[4] << 8 | u[5];
    VRAI(memcmp(R, mac, 6) == 0 && memcmp(R + 6, MOI, 6) == 0, "la réponse va à lui seul"); VRAI(som(q, 20, 0) == 0xFFFF && nR == 34 + lu, "l'en-tête IP"); VRAI(som(u, lu, 17u + (uint32_t)lu + som(q + 12, 8, 0)) == 0xFFFF, "la somme UDP");
    VRAI(d[0] == 2 && memcmp(d + 4, b + 4, 4) == 0 && memcmp(d + 28, mac, 6) == 0, "son numéro et son adresse"); if (diffusion && !ciaddr) VRAI(q[16] == 255, "à tous, comme demandé");
    int s = 0, passerelle = 0, dns = 0, masque = 0, bail = 0; for (int i = 240; i < lu - 8 && d[i] != 255; i += 2 + d[i + 1]) { if (d[i] == 53) s = d[i + 2]; passerelle |= d[i] == 3; dns |= d[i] == 6; masque |= d[i] == 1 && d[i + 4] == 255 && d[i + 5] == 0; bail |= d[i] == 51; }
    const bool ds = mac == DS1 || (nom && !strncmp(nom, "nintendods", 10)); VRAI(!!passerelle == (ds && s != 6), "une passerelle pour la DS, qui n'appelle aucun autre réseau sans elle, et pour elle seule : le Mac et l'iPhone gardent la leur"); if (s != 6) VRAI(!!dns == ds, "un DNS pour la DS, qui n'en finit pas de se connecter sans lui, et pour elle seule"); if (s != 6) VRAI(masque && (bail || sorte == 8), "le masque et le bail"); if (ip) *ip = d[19]; return s;
}
static int adresse_de(pont_t *p, int cote, const uint8_t *mac, const char *nom, const char *vendeur) { int ip = 0, ip2 = 0; VRAI(dhcp(p, cote, mac, 1, 0, 0, 0, nom, vendeur, false, &ip) == 2, "une offre"); VRAI(dhcp(p, cote, mac, 3, 0, ip, 1, nom, vendeur, false, &ip2) == 5 && ip2 == ip, "un accord"); return ip; }
static void reponse_ping(pont_t *p, const uint8_t *mac, int ip, int ttl, uint32_t attente_us)
{
    uint8_t t[200]; int n; while ((n = pont_ping(p, MS, MS * 1000, t)) > 0) { VRAI(n == 66 && som(t + 14, 20, 0) == 0xFFFF && som(t + 34, 32, 0) == 0xFFFF, "un ping juste"); if (memcmp(t, mac, 6)) continue; uint8_t d[32], q[200]; memcpy(d, t + 34, 32); d[0] = 0; const int m = ip_(q, MOI, mac, ip, 1, 1, d, 32, ttl); pont_trame(p, COTE_AIR, q, m, MS, MS * 1000 + attente_us, R, &nR); }
}
static void essai_pont(void)
{
    static pont_t p; uint8_t t[1600], d[1500]; int n; memset(d, 7, sizeof(d)); pont_init(&p, MOI, NULL, 0);
    // le Mac, par le câble : toujours .2, sans rien demander à personne
    VRAI(adresse_de(&p, COTE_CABLE, MACC, "MacBook-Pro", NULL) == PONT_MAC, "le Mac est en .2");
    // la DS arrive : elle frappe, elle a son adresse, rien ne passe
    pont_arrive(&p, DS1, 1, MS); int i = pont_frappe(&p, false); char nom[12]; VRAI(i >= 0, "personne ne frappe"); pont_nom(&p, i, nom); VRAI(!strcmp(nom, "DS"), "une DS se reconnaît : %s", nom);
    VRAI(adresse_de(&p, COTE_AIR, DS1, NULL, NULL) == 10, "la première place"); n = udp_(t, MACC, DS1, 10, 2, 5004, 5004, d, 100); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN, "la porte est fermée"); n = udp_(t, TOUS_, DS1, 10, -1, 4000, 5009, d, 100); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN, "même à tous"); n = udp_(t, DS1, MACC, 2, 10, 5004, 5004, d, 100); VRAI(passe(&p, COTE_CABLE, t, n) == PONT_RIEN, "ni vers elle");
    // on la laisse entrer : la même adresse, et tout passe
    pont_accepter(&p, i, MS); VRAI(pont_frappe(&p, false) < 0 && p.a_garder, "elle est entrée"); VRAI(adresse_de(&p, COTE_AIR, DS1, NULL, NULL) == 10, "son adresse n'a pas changé");
    n = udp_(t, MACC, DS1, 10, 2, 5004, 5004, d, 100); VRAI(passe(&p, COTE_AIR, t, n) == PONT_CABLE && !nR, "de la DS au Mac"); n = udp_(t, DS1, MACC, 2, 10, 5004, 5004, d, 1400); VRAI(passe(&p, COTE_CABLE, t, n) == PONT_AIR, "du Mac à la DS"); n = udp_(t, TOUS_, DS1, 10, -1, 4000, 5009, d, 100); VRAI(passe(&p, COTE_AIR, t, n) == PONT_CABLE, "la DS cherche l'Atelier"); n = udp_(t, BONJ, MACC, 2, 251, 5353, 5353, d, 200); VRAI(passe(&p, COTE_CABLE, t, n) == PONT_AIR, "le Bonjour du Mac");
    // l'iPhone : il dit son nom avant d'entrer
    pont_arrive(&p, TEL, 2, MS); VRAI(adresse_de(&p, COTE_AIR, TEL, "iPhone-de-quelqu-un", NULL) == 11, "la seconde place"); i = pont_frappe(&p, false); pont_nom(&p, i, nom); VRAI(!strcmp(nom, "IPHONE"), "l'iPhone dit son nom : %s", nom); pont_accepter(&p, i, MS);
    n = udp_(t, TEL, DS1, 10, 11, 5008, 5008, d, 60); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN, "entre eux, la puce s'en est chargée");
    // un nouvel essai d'adresse : refusé si ce n'est pas la sienne, accordé sinon ; un autre serveur choisi : silence
    int ip; VRAI(dhcp(&p, COTE_AIR, TEL, 3, 0, 77, 0, NULL, NULL, false, &ip) == 6, "une vieille adresse d'un autre réseau : non"); VRAI(dhcp(&p, COTE_AIR, TEL, 3, 0, 11, 0, NULL, NULL, true, &ip) == 5 && ip == 11, "la sienne : oui, à tous"); VRAI(dhcp(&p, COTE_AIR, TEL, 3, 11, 0, 0, NULL, NULL, false, &ip) == 5, "il prolonge"); VRAI(dhcp(&p, COTE_AIR, TEL, 3, 0, 11, 9, NULL, NULL, false, &ip) == 0, "un autre serveur"); VRAI(dhcp(&p, COTE_AIR, TEL, 8, 11, 0, 0, NULL, NULL, false, &ip) == 5, "un renseignement"); VRAI(dhcp(&p, COTE_AIR, TEL, 7, 11, 0, 1, NULL, NULL, false, &ip) == 0, "il s'en va");
    // « qui a 192.168.4.1 ? », et un ping vers la carte
    uint8_t arp[42] = { 0 }; memset(arp, 255, 6); memcpy(arp + 6, TEL, 6); arp[12] = 8; arp[13] = 6; arp[15] = 1; arp[16] = 8; arp[18] = 6; arp[19] = 4; arp[21] = 1; memcpy(arp + 22, TEL, 6); const uint8_t A[4] = { 192, 168, 4, 11 }, B[4] = { 192, 168, 4, 1 }; memcpy(arp + 28, A, 4); memcpy(arp + 38, B, 4);
    VRAI(passe(&p, COTE_AIR, arp, 42) == PONT_RIEN && nR == 60 && !memcmp(R, TEL, 6) && !memcmp(R + 22, MOI, 6) && R[21] == 2 && !memcmp(R + 28, B, 4) && !memcmp(R + 32, TEL, 6) && !memcmp(R + 38, A, 4), "je suis .1"); arp[41] = 2; VRAI(passe(&p, COTE_AIR, arp, 42) == PONT_CABLE && !nR, "qui a .2 : au Mac de répondre");
    uint8_t e[64]; for (int k = 0; k < 64; k++) e[k] = (uint8_t)k; e[0] = 8; e[1] = 0; n = ip_(t, MOI, TEL, 11, 1, 1, e, 64, 64); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN && nR == n && R[34] == 0 && som(R + 34, 64, 0) == 0xFFFF && !memcmp(R + 42, e + 8, 56) && R[33] == 11, "elle répond aux pings");
    // les pings : la DS deux fois par seconde, l'iPhone dix fois tant qu'elle est là, une fois toutes les deux secondes sinon
    int c[2] = { 0 }; for (int k = 0; k < 3000; k += 5) { MS += 5; while ((n = pont_ping(&p, MS, MS * 1000, t)) > 0) { const int q = !memcmp(t, DS1, 6) ? 0 : 1; c[q]++; uint8_t r[32], z[100]; memcpy(r, t + 34, 32); r[0] = 0; const int m = ip_(z, MOI, q ? TEL : DS1, 10 + q, 1, 1, r, 32, q ? 64 : 255); pont_trame(&p, COTE_AIR, z, m, MS + 4, MS * 1000 + (q ? 4200 : 3300), R, &nR); } } VRAI(c[0] >= 5 && c[0] <= 7 && c[1] >= 28 && c[1] <= 31, "en trois secondes : DS %d, iPhone %d", c[0], c[1]);
    VRAI(p.presents[1].rtt == 33 || p.presents[2].rtt == 33, "la DS répond en 3,3 ms"); pont_part(&p, DS1, 8, 0); MS += 5000; c[1] = 0; for (int k = 0; k < 6000; k += 5) { MS += 5; while (pont_ping(&p, MS, MS * 1000, t) > 0) c[1]++; } VRAI(c[1] >= 2 && c[1] <= 4, "l'iPhone dort sans la DS : %d", c[1]);
    // ce que dswifi (Wifi_AssocStatus) attend pour se dire connectée : une adresse et un DNS, même d'une DS d'une adresse inconnue
    { static pont_t o; pont_init(&o, MOI, NULL, 0); const uint8_t neuve[6] = { 0x40, 0x99, 0x22, 1, 2, 3 }; pont_arrive(&o, neuve, 1, MS); VRAI(adresse_de(&o, COTE_AIR, neuve, "nintendods-409922010203", NULL) == 10, "une DS d'une adresse inconnue"); char q[12]; pont_nom(&o, 0, q); VRAI(!strcmp(q, "DS"), "reconnue à son nom : %s", q); pont_arrive(&o, TEL, 2, MS); adresse_de(&o, COTE_AIR, TEL, "iPhone", NULL); adresse_de(&o, COTE_CABLE, MACC, "MacBook", NULL); }
    // elle revient : connue, elle n'a pas à frapper ; une DS d'une adresse inconnue se trahit à sa durée de vie
    pont_arrive(&p, DS1, 3, MS); VRAI(pont_frappe(&p, false) < 0 && adresse_de(&p, COTE_AIR, DS1, NULL, NULL) == 10, "elle revient sans frapper"); pont_arrive(&p, DS_INCONNUE, 4, MS); VRAI(adresse_de(&p, COTE_AIR, DS_INCONNUE, NULL, NULL) == 12, "la troisième"); reponse_ping(&p, DS_INCONNUE, 12, 255, 3000); i = pont_frappe(&p, false); pont_nom(&p, i, nom); VRAI(!strcmp(nom, "DS"), "reconnue à sa réponse : %s", nom); pont_accepter(&p, i, MS); pont_nom(&p, i, nom); VRAI(!strcmp(nom, "DS2"), "et pas confondue avec l'autre : %s", nom);
    // la porte ouverte : un inconnu passe, sans être retenu
    { static pont_t o; pont_init(&o, MOI, NULL, 0); o.ouverte = true; adresse_de(&o, COTE_CABLE, MACC, NULL, NULL); pont_arrive(&o, DS1, 1, MS); VRAI(pont_frappe(&o, true) < 0 && adresse_de(&o, COTE_AIR, DS1, NULL, NULL) == 10, "personne ne frappe"); n = udp_(t, MACC, DS1, 10, 2, 5004, 5004, d, 100); VRAI(passe(&o, COTE_AIR, t, n) == PONT_CABLE, "de la DS au Mac"); n = udp_(t, DS1, MACC, 2, 10, 5004, 5004, d, 100); VRAI(passe(&o, COTE_CABLE, t, n) == PONT_AIR && !o.connus[0].pris, "et retour, sans la retenir"); int l[4]; VRAI(pont_liste(&o, l, 4) == 2, "on la voit"); o.ouverte = false; VRAI(pont_frappe(&o, false) >= 0 && passe(&o, COTE_CABLE, t, n) == PONT_RIEN, "la porte se ferme : elle frappe"); }
    // gardés d'une fois sur l'autre
    static pont_t q; pont_init(&q, MOI, p.connus, PONT_CONNUS); pont_arrive(&q, TEL, 1, MS); VRAI(pont_frappe(&q, false) < 0 && adresse_de(&q, COTE_AIR, TEL, "iPhone", NULL) == 11, "après un redémarrage, la même adresse");
    // refusé, puis oublié : il est renvoyé, ne frappe plus, puis peut frapper à nouveau
    const uint8_t intrus[6] = { 0x3C, 1, 2, 3, 4, 5 }; pont_arrive(&p, intrus, 7, MS); i = pont_frappe(&p, false); pont_refuser(&p, i, MS); VRAI(pont_frappe(&p, false) < 0 && pont_chasser(&p, MS) == 7 && pont_chasser(&p, MS) == 0, "l'intrus est renvoyé, une fois"); pont_part(&p, intrus, 8, 0); pont_arrive(&p, intrus, 8, MS + 100); VRAI(pont_frappe(&p, false) < 0 && pont_chasser(&p, MS + 100) == 8, "il insiste"); pont_part(&p, intrus, 8, 0); pont_pardonner(&p); pont_arrive(&p, intrus, 9, MS + 200); VRAI(pont_frappe(&p, false) >= 0, "pardonné, il frappe"); VRAI(pont_chasser(&p, MS + 900000) == 0, "sans réponse, il n'est jamais renvoyé"); pont_taire(&p, pont_frappe(&p, false), MS + 300); VRAI(pont_frappe(&p, false) < 0 && pont_frappe(&p, true) >= 0 && pont_chasser(&p, MS + 400) == 0, "il attend sans frapper"); pont_part(&p, intrus, 8, 0); pont_arrive(&p, intrus, 9, MS + 500); VRAI(pont_frappe(&p, false) < 0 && pont_chasser(&p, MS + 500) == 0, "revenu, il se tait mais il reste"); pont_accepter(&p, pont_frappe(&p, true), MS + 600); VRAI(pont_frappe(&p, true) < 0, "et on peut toujours le laisser entrer"); pont_part(&p, intrus, 8, 0);
    i = -1; for (int k = 0; k < PONT_PRESENTS; k++) if (p.presents[k].pris && !memcmp(p.presents[k].mac, TEL, 6)) i = k; pont_oublier(&p, i); VRAI(pont_chasser(&p, MS) == 2, "oublié, il s'en va"); pont_part(&p, TEL, 8, 0); pont_arrive(&p, TEL, 2, MS); VRAI(pont_frappe(&p, false) >= 0, "et il devra frapper");
    // un morceau de la DS vers l'Atelier : son nom, une fois
    uint8_t o[100] = { 'T', 'C', 'O', 1, 9, 8, 7, 6, 1 }; memcpy(o + 12, "DS de test", 10); memcpy(o + 36, "R\xC3\xAB" "d_Blue", 9); n = udp_(t, TOUS_, DS1, 10, -1, 50000, 5009, o, 96); passe(&p, COTE_AIR, t, n); VRAI(!pont_colis(&p), "une offre n'est pas un envoi"); uint8_t mo[40] = { 'T', 'C', 'M', 1, 9, 8, 7, 6 }; n = udp_(t, MACC, DS1, 10, 2, 50000, 5009, mo, 40); VRAI(passe(&p, COTE_AIR, t, n) == PONT_CABLE && pont_colis(&p) && !pont_colis(&p) && !strcmp(p.colis_nom, "REd Blue"), "le pigeon : « %s »", p.colis_nom); passe(&p, COTE_AIR, t, n); VRAI(!pont_colis(&p) && pont_colis_passe(&p, MS + 1000) && !pont_colis_passe(&p, MS + 2000), "un seul pigeon par envoi");
    // un autre serveur d'adresses, le câble enlevé, la même adresse des deux côtés
    n = udp_(t, TOUS_, MACC, 2, -1, 67, 68, d, 300); VRAI(passe(&p, COTE_CABLE, t, n) == PONT_RIEN, "un partage du Mac ne donne pas d'adresses ici"); n = udp_(t, TOUS_, DS1, 10, -1, 1, 2, d, 30); VRAI(passe(&p, COTE_CABLE, t, n) == PONT_RIEN, "une trame qui revient"); pont_vider(&p, COTE_CABLE); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN, "plus de Mac");
}
// --- La maison : une box, un Mac sur son Wi-Fi, la DS à travers la carte
static const uint8_t MM[6] = { 0xA0, 0x85, 0xE3, 0x11, 0x22, 0x32 }, BOX[6] = { 0xB0, 0x5C, 0xDA, 1, 1, 1 }, MW[6] = { 0x3C, 0x06, 0x30, 5, 5, 5 };
static int RES3 = 1;
static void ip4(uint8_t *b, int d) { b[0] = 192; b[1] = 168; b[2] = (uint8_t)RES3; b[3] = (uint8_t)d; }
static int place_de(const pont_t *p, const uint8_t *m) { for (int i = 0; i < PONT_PRESENTS; i++) if (p->presents[i].pris && !memcmp(p->presents[i].mac, m, 6)) return i; return -1; }
static int maison_ip(uint8_t *t, const uint8_t *vers, const uint8_t *de, int a, int b, int proto, const uint8_t *d, int n) { const int k = ip_(t, vers, de, 0, 0, proto, d, n, 64); if (a >= 0) ip4(t + 26, a); else memset(t + 26, 0, 4); if (b >= 0) ip4(t + 30, b); else memset(t + 30, 255, 4); t[24] = t[25] = 0; const uint16_t c = (uint16_t)~som(t + 14, 20, 0); t[24] = (uint8_t)(c >> 8); t[25] = (uint8_t)c; return k; }
/** Un paquet UDP avec sa vraie somme de contrôle. */
static int maison_udp(uint8_t *t, const uint8_t *vers, const uint8_t *de, int a, int b, int pa, int pb, const uint8_t *d, int n)
{
    uint8_t u[1500] = { (uint8_t)(pa >> 8), (uint8_t)pa, (uint8_t)(pb >> 8), (uint8_t)pb, (uint8_t)((n + 8) >> 8), (uint8_t)(n + 8), 0, 0 }; memcpy(u + 8, d, (size_t)n); const int k = maison_ip(t, vers, de, a, b, 17, u, n + 8);
    const uint16_t c = (uint16_t)~som(t + 34, n + 8, 17u + (uint32_t)(n + 8) + som(t + 26, 8, 0)); t[40] = (uint8_t)((c ? c : 0xFFFF) >> 8); t[41] = (uint8_t)(c ? c : 0xFFFF); return k;
}
static bool udp_juste(const uint8_t *t) { const int l = t[38] << 8 | t[39]; return som(t + 14, 20, 0) == 0xFFFF && som(t + 34, l, 17u + (uint32_t)l + som(t + 26, 8, 0)) == 0xFFFF; }
static int arp_(uint8_t *t, const uint8_t *vers, const uint8_t *de, int op, const uint8_t *hs, int s_, const uint8_t *hc, int c_) { memset(t, 0, 60); memcpy(t, vers, 6); memcpy(t + 6, de, 6); t[12] = 8; t[13] = 6; t[15] = 1; t[16] = 8; t[18] = 6; t[19] = 4; t[21] = (uint8_t)op; memcpy(t + 22, hs, 6); if (s_) ip4(t + 28, s_); if (hc) memcpy(t + 32, hc, 6); ip4(t + 38, c_); return 42; }
/** La DS (ou un autre) demande son adresse, la box répond ; rend l'adresse donnée, 0 si la box n'a rien reçu. */
static int bail(pont_t *p, const uint8_t *mac, const char *nom, int donne)
{
    for (int sorte = 1; sorte <= 3; sorte += 2)
    {
        uint8_t b[300] = { 1, 1, 6, 0, 9, 8, 7, 6 }, t[700], q[700]; memcpy(b + 28, mac, 6); b[236] = 99; b[237] = 130; b[238] = 83; b[239] = 99; int k = 240; b[k++] = 53; b[k++] = 1; b[k++] = (uint8_t)sorte; if (nom) { b[k++] = 12; b[k++] = (uint8_t)strlen(nom); memcpy(b + k, nom, strlen(nom)); k += (int)strlen(nom); } b[k++] = 255;
        int n = maison_udp(t, TOUS_, mac, -1, -1, 68, 67, b, 300); const int ou = passe(p, COTE_AIR, t, n); if (ou != PONT_R_MAISON) return 0;
        VRAI(nR == n && !memcmp(R + 6, MM, 6) && !memcmp(R, TOUS_, 6) && R[42 + 10] == 0x80 && !memcmp(R + 42 + 28, mac, 6) && udp_juste(R), "la demande passe en notre nom, « réponds à tous », sa somme juste");
        uint8_t o[300]; memcpy(o, b, 240); o[0] = 2; o[10] = 0x80; ip4(o + 16, donne); ip4(o + 20, 1); k = 240; const uint8_t OPT[] = { 53, 1, (uint8_t)(sorte == 1 ? 2 : 5), 54, 4, 192, 168, (uint8_t)RES3, 1, 51, 4, 0, 1, 81, 128, 1, 4, 255, 255, 255, 0, 3, 4, 192, 168, (uint8_t)RES3, 1, 6, 4, 192, 168, (uint8_t)RES3, 1, 255 }; memset(o + 240, 0, 60); memcpy(o + 240, OPT, sizeof(OPT));
        n = maison_udp(q, TOUS_, BOX, 1, -1, 67, 68, o, 300); VRAI(passe(p, COTE_MAISON, q, n) == PONT_R_AIR && nR == n && !memcmp(R, mac, 6) && !memcmp(R + 6, BOX, 6) && !memcmp(R + 14, q + 14, (size_t)(n - 14)), "la réponse de la box lui revient, à lui seul");
    }
    return donne;
}
static void essai_maison(void)
{
    static pont_t p; uint8_t t[1600], d[1400], ip[4]; memset(d, 5, sizeof(d)); pont_init(&p, MOI, NULL, 0); pont_arrive(&p, DS1, 1, MS); pont_accepter(&p, pont_frappe(&p, false), MS); pont_maison(&p, true, MM); VRAI(pont_chasser(&p, MS) == 1, "la maison se relie : la DS revient demander son adresse"); pont_part(&p, DS1, 8, MS); pont_arrive(&p, DS1, 1, MS);
    VRAI(bail(&p, DS1, "nintendods-001bea010203", 77) == 77 && pont_ip(&p, 0, ip) && ip[2] == 1 && ip[3] == 77, "elle a une adresse de la maison"); VRAI(!bail(&p, TEL, "iPhone", 78), "un inconnu frappe : la box n'en sait rien");
    // la DS cherche l'Atelier, qui lui répond : à tous, puis l'un à l'autre, les adresses radio traduites dans les deux sens
    int n = maison_udp(t, TOUS_, DS1, 77, -1, 50000, 5009, d, 96); VRAI(passe(&p, COTE_AIR, t, n) == PONT_R_MAISON && nR == n && !memcmp(R + 6, MM, 6) && !memcmp(R + 14, t + 14, (size_t)(n - 14)), "à tous, en notre nom"); memcpy(t, R, (size_t)n); VRAI(passe(&p, COTE_MAISON, t, n) == PONT_RIEN, "la box le répète : pas de boucle");
    n = arp_(t, TOUS_, MW, 1, MW, 50, NULL, 77); VRAI(passe(&p, COTE_MAISON, t, n) == PONT_R_AIR && !memcmp(R, DS1, 6) && !memcmp(R + 14, t + 14, 28), "« qui a .77 ? » lui est porté"); n = arp_(t, MW, DS1, 2, DS1, 77, MW, 50); VRAI(passe(&p, COTE_AIR, t, n) == PONT_R_MAISON && !memcmp(R, MW, 6) && !memcmp(R + 6, MM, 6) && !memcmp(R + 22, MM, 6) && !memcmp(R + 32, MW, 6), "elle répond : c'est à notre adresse radio");
    n = arp_(t, TOUS_, DS1, 1, DS1, 77, NULL, 50); VRAI(passe(&p, COTE_AIR, t, n) == PONT_R_MAISON && !memcmp(R + 22, MM, 6), "« qui a .50 ? »"); n = arp_(t, MM, MW, 2, MW, 50, MM, 77); VRAI(passe(&p, COTE_MAISON, t, n) == PONT_R_AIR && !memcmp(R, DS1, 6) && !memcmp(R + 22, MW, 6) && !memcmp(R + 32, DS1, 6), "le Mac lui répond");
    n = maison_udp(t, MW, DS1, 77, 50, 50000, 5009, d, 1040); VRAI(passe(&p, COTE_AIR, t, n) == PONT_R_MAISON && nR == n && !memcmp(R, MW, 6) && !memcmp(R + 6, MM, 6) && udp_juste(R), "un morceau vers le Mac"); n = maison_udp(t, MM, MW, 50, 77, 5009, 50000, d, 40); VRAI(passe(&p, COTE_MAISON, t, n) == PONT_R_AIR && nR == n && !memcmp(R, DS1, 6) && !memcmp(R + 6, MW, 6) && udp_juste(R), "et retour"); n = maison_udp(t, MM, MW, 50, 99, 1, 2, d, 40); VRAI(passe(&p, COTE_MAISON, t, n) == PONT_RIEN, "pour un autre : rien");
    // un gros paquet coupé en deux passe quand même ; l'IPv6, non
    n = maison_udp(t, MW, DS1, 77, 50, 1, 2, d, 1400); t[20] = 0x20; t[24] = t[25] = 0; { const uint16_t c = (uint16_t)~som(t + 14, 20, 0); t[24] = (uint8_t)(c >> 8); t[25] = (uint8_t)c; } VRAI(passe(&p, COTE_AIR, t, n) == PONT_R_MAISON, "un fragment"); t[12] = 0x86; t[13] = 0xDD; VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN && passe(&p, COTE_MAISON, (memcpy(t + 6, MW, 6), t), n) == PONT_RIEN, "l'IPv6 reste où il est");
    // le bruit de la maison : une DS seule n'en entend rien ; un iPhone, le Bonjour
    n = maison_udp(t, BONJ, MW, 50, 251, 5353, 5353, d, 300); VRAI(passe(&p, COTE_MAISON, t, n) == PONT_RIEN, "le Bonjour n'occupe pas la DS"); int m = arp_(t + 700, TOUS_, MW, 1, MW, 50, NULL, 33); VRAI(passe(&p, COTE_MAISON, t + 700, m) == PONT_RIEN, "ni les questions des autres");
    int i = pont_frappe(&p, true); VRAI(i >= 0, "l'iPhone attend"); n = maison_udp(t, TOUS_, TEL, 78, -1, 1, 2, d, 40); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN, "rien de lui n'entre à la maison"); int l; VRAI(dhcp(&p, COTE_AIR, TEL, 1, 0, 0, 0, "iPhone", NULL, false, &l) == 2 && l == 11, "une adresse d'attente, .%d", l); pont_accepter(&p, i, MS); VRAI(pont_chasser(&p, MS) != 0 || p.presents[i].chasse, "entré : qu'il revienne demander la sienne"); pont_part(&p, TEL, 8, MS); pont_arrive(&p, TEL, 2, MS); VRAI(bail(&p, TEL, "iPhone", 78) == 78, "la box lui en donne une");
    n = maison_udp(t, BONJ, MW, 50, 251, 5353, 5353, d, 300); VRAI(passe(&p, COTE_MAISON, t, n) == PONT_AIR, "lui entend le Bonjour"); n = arp_(t, TOUS_, TEL, 1, TEL, 78, NULL, 77); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN, "entre eux, la puce s'en charge"); n = maison_udp(t, DS1, TEL, 78, 77, 5008, 5008, d, 60); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN, "ici aussi");
    // il est là ? la question, sa réponse, le temps qu'elle met ; l'iPhone tenu éveillé tant que la DS répond
    int c[2] = { 0 }; MS += 5000; for (int k = 0; k < 3000; k += 5) { MS += 5; while ((n = pont_ping(&p, MS, MS * 1000, t)) > 0) { const int q = memcmp(t, DS1, 6) ? 1 : 0; c[q]++; VRAI(n == 60 && t[13] == 6 && t[41] == (q ? 78 : 77) && !t[28] && !t[31], "la question, sans adresse à nous"); uint8_t z[60]; arp_(z, MOI, q ? TEL : DS1, 2, q ? TEL : DS1, q ? 78 : 77, MOI, 0); memset(z + 38, 0, 4); pont_trame(&p, COTE_AIR, z, 42, MS + 3, MS * 1000 + 3300, R, &nR); } } VRAI(c[0] >= 5 && c[0] <= 7 && c[1] >= 28 && c[1] <= 31, "en trois secondes : DS %d, iPhone %d", c[0], c[1]); VRAI(p.presents[0].rtt == 33, "3,3 ms : %d", p.presents[0].rtt);
    // un renouvellement, de l'une à l'autre : le drapeau n'est pas forcé ; la même adresse redonnée à un autre
    { uint8_t b[300] = { 1, 1, 6, 0, 1, 2, 3, 4 }; ip4(b + 12, 77); memcpy(b + 28, DS1, 6); b[236] = 99; b[237] = 130; b[238] = 83; b[239] = 99; b[240] = 53; b[241] = 1; b[242] = 3; b[243] = 255; n = maison_udp(t, BOX, DS1, 77, 1, 68, 67, b, 300); VRAI(passe(&p, COTE_AIR, t, n) == PONT_R_MAISON && !R[52] && udp_juste(R), "elle prolonge, sans déranger tout le monde"); } VRAI(bail(&p, TEL, "iPhone", 77) == 77 && !pont_ip(&p, 0, ip), "la box a redonné .77 : elle n'est plus à la DS");
    // la box a donné, il n'a encore rien dit : on ne lui demande rien, il vérifie que l'adresse est libre
    pont_part(&p, DS1, 8, MS); pont_arrive(&p, DS1, 1, MS); bail(&p, DS1, "nintendods-001bea010203", 79); { int trop = 0; const int moi_ = place_de(&p, DS1); for (int k = 0; k < 3000; k += 5) { MS += 5; while ((n = pont_ping(&p, MS, MS * 1000, t)) > 0) trop += !memcmp(t, DS1, 6); } VRAI(!trop && pont_ip(&p, moi_, ip) && ip[3] == 79, "pas de question pendant qu'elle vérifie : %d", trop); n = arp_(t, TOUS_, DS1, 1, DS1, 79, NULL, 79); passe(&p, COTE_AIR, t, n); for (int k = 0; k < 1500; k += 5) { MS += 5; while ((n = pont_ping(&p, MS, MS * 1000, t)) > 0) trop += !memcmp(t, DS1, 6); } VRAI(trop >= 2, "elle l'annonce : on peut lui parler"); }
    // une DS neuve frappe à la maison : une adresse d'attente, à redemander dans la minute ; entrée, elle n'est pas renvoyée ; elle redemande, c'est non, la box prend la suite
    { static const uint8_t DS3[6] = { 0x00, 0x1B, 0xEA, 0xAA, 0xBB, 0xCC }; pont_arrive(&p, DS3, 7, MS); int l_; VRAI(dhcp(&p, COTE_AIR, DS3, 1, 0, 0, 0, "nintendods-001beaaabbcc", NULL, false, &l_) == 2, "une adresse d'attente"); int d_ = 0, t1 = 0, t2 = 0, bail_ = 0; for (int q = 42 + 240; q < nR && R[q] != 255; q += 2 + R[q + 1]) { const int v_ = (int)((uint32_t)R[q + 2] << 24 | (uint32_t)R[q + 3] << 16 | (uint32_t)R[q + 4] << 8 | R[q + 5]); if (R[q] == 58) t1 = v_; if (R[q] == 59) t2 = v_; if (R[q] == 51) bail_ = v_; if (R[q] == 6) d_ = 1; } VRAI(t1 == 60 && t2 == 3150 && bail_ == 3600 && d_, "à redemander toutes les minutes : %d %d %d", t1, t2, bail_);
      const int o_ = place_de(&p, DS3); VRAI(p.presents[o_].demande == 1, "sa demande est notée"); pont_accepter(&p, o_, MS); VRAI(!p.presents[o_].chasse, "une DS n'est pas renvoyée"); uint8_t b[300] = { 1, 1, 6, 0, 1, 2, 3, 4 }; memcpy(b + 28, DS3, 6); b[236] = 99; b[237] = 130; b[238] = 83; b[239] = 99; b[240] = 53; b[241] = 1; b[242] = 3; const uint8_t v[] = { 192, 168, 4, (uint8_t)l_ }; memcpy(b + 12, v, 4); b[243] = 255; RES3 = 4; n = maison_udp(t, MOI, DS3, l_, 1, 68, 67, b, 300); RES3 = 1; VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN && nR && !memcmp(R, DS3, 6) && R[42 + 242] == 6 && p.presents[o_].demande == 3, "elle redemande : non"); VRAI(bail(&p, DS3, "nintendods-001beaaabbcc", 80) == 80, "la box prend la suite"); pont_oublier(&p, o_); pont_part(&p, DS3, 8, MS); }
    // une adresse d'ici, d'avant la maison : non, tout de suite, et la box n'en sait rien ; une demande neuve, elle, y va
    for (int cas = 0; cas < 3; cas++) { uint8_t b[300] = { 1, 1, 6, 0, 1, 2, 3, 4 }; memcpy(b + 28, DS1, 6); b[236] = 99; b[237] = 130; b[238] = 83; b[239] = 99; b[240] = 53; b[241] = 1; b[242] = cas == 2 ? 1 : 3; if (cas != 1) { const uint8_t v[] = { 50, 4, 192, 168, 4, 10, 255 }; memcpy(b + 243, v, 7); } else { const uint8_t v[] = { 192, 168, 4, 10 }; memcpy(b + 12, v, 4); b[243] = 255; } n = maison_udp(t, cas == 1 ? MOI : TOUS_, DS1, cas == 1 ? 10 : -1, -1, 68, 67, b, 300); const int ou = passe(&p, COTE_AIR, t, n); VRAI(cas == 2 ? ou == PONT_R_MAISON : (ou == PONT_RIEN && nR > 0 && !memcmp(R, DS1, 6) && R[42 + 242] == 6), "l'ancienne adresse d'ici, cas %d", cas); }
    n = udp_(t, MW, DS1, 10, 50, 1, 2, d, 40); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN && !nR, "rien ne part avec l'ancienne adresse");
    // TCP : la DS n'ouvre rien vers la maison, elle répond ; l'iPhone, lui, ouvre
    { uint8_t c_[40] = { 0 }; const struct { int drapeaux, l; bool ds, passe_; const char *quoi; } CAS[] = { { 0x02, 20, true, false, "SYN" }, { 0xC2, 20, true, false, "SYN et autre chose" }, { 0x12, 20, true, true, "SYN+ACK" }, { 0x10, 20, true, true, "ACK" }, { 0x02, 13, true, false, "un bout" }, { 0x02, 20, false, true, "SYN de l'iPhone" } }; for (unsigned k = 0; k < sizeof(CAS) / sizeof(*CAS); k++) { c_[13] = (uint8_t)CAS[k].drapeaux; const uint8_t *q = CAS[k].ds ? DS1 : TEL; n = maison_ip(t, MW, q, CAS[k].ds ? 79 : 77, 50, 6, c_, CAS[k].l); VRAI((passe(&p, COTE_AIR, t, n) == PONT_R_MAISON) == CAS[k].passe_, "TCP : %s", CAS[k].quoi); } c_[13] = 0x10; n = maison_ip(t, MW, DS1, 79, 50, 6, c_, 20); t[21] = 9; VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN, "TCP en morceaux"); }
    // la porte d'ici grande ouverte un jour : la maison reste fermée à qui n'est pas entré
    { static const uint8_t INC[6] = { 0x02, 9, 9, 9, 9, 9 }; p.ouverte = true; pont_arrive(&p, INC, 5, MS); n = maison_udp(t, TOUS_, INC, 90, -1, 1, 2, d, 40); VRAI(passe(&p, COTE_AIR, t, n) == PONT_RIEN && !bail(&p, INC, "x", 90), "la maison n'est pas ouverte pour autant"); p.ouverte = false; pont_part(&p, INC, 8, MS); }
    // une maison qui donne elle aussi des 192.168.4.x
    { static pont_t z; pont_init(&z, MOI, NULL, 0); pont_arrive(&z, DS1, 1, MS); pont_accepter(&z, pont_frappe(&z, false), MS); pont_maison(&z, true, MM); pont_part(&z, DS1, 8, MS); pont_arrive(&z, DS1, 1, MS); RES3 = 4; const int eu = bail(&z, DS1, "nintendods-001bea010203", 33); VRAI(eu == 33 && z.maison_pareille && pont_ip(&z, 0, ip) && ip[2] == 4 && ip[3] == 33, "une maison en 192.168.4.x"); n = maison_udp(t, TOUS_, DS1, 33, -1, 1, 2, d, 40); VRAI(passe(&z, COTE_AIR, t, n) == PONT_R_MAISON, "et on y passe"); RES3 = 1; }
    // la maison se perd : comme avant, par le câble
    pont_maison(&p, false, NULL); int aids = 0; while ((n = pont_chasser(&p, MS))) aids |= 1 << n; VRAI(aids == 6, "chacun revient : %x", aids); pont_part(&p, DS1, 8, MS); pont_arrive(&p, DS1, 1, MS); VRAI(adresse_de(&p, COTE_AIR, DS1, "nintendods-001bea010203", NULL) == 10 && adresse_de(&p, COTE_CABLE, MACC, "MacBook", NULL) == PONT_MAC, "et retrouve son adresse d'ici"); n = udp_(t, MACC, DS1, 10, 2, 1, 2, d, 40); VRAI(passe(&p, COTE_AIR, t, n) == PONT_CABLE, "par le câble"); VRAI(passe(&p, COTE_MAISON, t, n) == PONT_RIEN, "plus rien de la maison");
}
static void essai_place(void)
{
    // quarante appareils l'un après l'autre : trente-deux gardés, les plus récents ; jamais deux fois la même adresse à la fois
    static pont_t p; pont_init(&p, MOI, NULL, 0); int adr[40];
    for (int k = 0; k < 40; k++) { const uint8_t m[6] = { 0x10, 0, 0, 0, 7, (uint8_t)k }; MS += 1000; pont_arrive(&p, m, 1 + k % 8, MS); const int i = pont_frappe(&p, false); VRAI(i >= 0, "appareil %d", k); pont_accepter(&p, i, MS); adr[k] = adresse_de(&p, COTE_AIR, m, NULL, NULL); if (k >= 8) { const uint8_t v[6] = { 0x10, 0, 0, 0, 7, (uint8_t)(k - 8) }; pont_part(&p, v, 8, 0); } for (int j = k > 7 ? k - 7 : 0; j < k; j++) VRAI(adr[j] != adr[k], "deux fois .%d", adr[k]); }
    int n = 0; for (int k = 0; k < PONT_CONNUS; k++) n += p.connus[k].pris; VRAI(n == PONT_CONNUS, "%d connus", n); const uint8_t vieux[6] = { 0x10, 0, 0, 0, 7, 0 }, recent[6] = { 0x10, 0, 0, 0, 7, 20 }; pont_vider(&p, COTE_AIR); pont_arrive(&p, vieux, 1, MS); VRAI(pont_frappe(&p, false) >= 0, "le plus ancien est oublié"); pont_arrive(&p, recent, 2, MS); int l[PONT_PRESENTS]; VRAI(pont_liste(&p, l, PONT_PRESENTS) == 2 && pont_attend(&p, l[0]) != pont_attend(&p, l[1]), "un récent est connu, l'ancien attend");
    // seize à la fois : ceux de trop ne cassent rien
    for (int k = 0; k < 16; k++) { const uint8_t m[6] = { 0x20, 0, 0, 0, 0, (uint8_t)k }; pont_arrive(&p, m, 1 + k, MS); int ip; dhcp(&p, COTE_AIR, m, 1, 0, 0, 0, NULL, NULL, false, &ip); }
}
static void essai_hasard_pont(void)
{
    static pont_t p; pont_init(&p, MOI, NULL, 0); uint8_t t[PONT_TRAME + 8]; const uint8_t *qui[] = { DS1, TEL, MACC, MOI, TOUS_, BONJ, DS_INCONNUE, MM, MW };
    for (int k = 0; k < 600000; k++)
    {
        MS += (uint32_t)au_hasard(30); int n = 14 + au_hasard(au_hasard(8) ? 120 : 1500); for (int i = 0; i < n; i++) t[i] = (uint8_t)h(); memcpy(t, qui[au_hasard(9)], 6); memcpy(t + 6, qui[au_hasard(9)], 6);
        if (au_hasard(5)) { t[12] = 8; t[13] = au_hasard(6) ? 0 : 6; if (t[13] == 6) { if (au_hasard(2)) { const uint8_t a[8] = { 0, 1, 8, 0, 6, 4, 0, 1 }; memcpy(t + 14, a, 8 < n - 14 ? 8 : (size_t)(n - 14)); } } else if (n > 60) { t[14] = (uint8_t)(0x45 + (au_hasard(6) ? 0 : au_hasard(4))); t[16] = (uint8_t)((n - 14) >> 8); t[17] = (uint8_t)(n - 14); if (au_hasard(4)) t[20] = t[21] = 0; t[23] = au_hasard(3) ? 17 : 1; const uint8_t N[3] = { 192, 168, 4 }; memcpy(t + 26, N, 3); t[29] = (uint8_t)(au_hasard(14)); memcpy(t + 30, N, 3); t[33] = (uint8_t)au_hasard(14); if (au_hasard(2)) { ip4(t + 26, au_hasard(5)); ip4(t + 30, au_hasard(5)); } if (au_hasard(3)) { t[34] = 0; t[35] = (uint8_t)(66 + au_hasard(3)); t[36] = au_hasard(3) ? 0 : 0x13; t[37] = t[36] ? 0x91 : (uint8_t)(66 + au_hasard(3)); const int u = n - 34 - au_hasard(3); t[38] = (uint8_t)(u >> 8); t[39] = (uint8_t)u; if (n > 290 && au_hasard(2)) { t[42] = t[43] = 1; t[44] = 6; t[278] = 99; t[279] = 130; t[280] = 83; t[281] = 99; t[282] = 53; t[283] = 1; t[284] = (uint8_t)(1 + au_hasard(8)); } else if (n > 60) { t[42] = 'T'; t[43] = 'C'; t[44] = au_hasard(2) ? 'O' : 'M'; t[45] = 1; } } } }
        const int cote = au_hasard(3); const int ou = passe(&p, cote, t, n); VRAI(ou < PONT_R_AIR || (nR == n && p.maison), "une trame réécrite garde sa taille"); if (!au_hasard(3000)) pont_maison(&p, au_hasard(2), MM); if (p.maison && !au_hasard(40)) { const int z = au_hasard(PONT_PRESENTS); ip4(p.presents[z].ip4, au_hasard(5)); }
        if (!au_hasard(40)) pont_arrive(&p, qui[au_hasard(3)], au_hasard(9), MS); if (!au_hasard(60)) pont_part(&p, qui[au_hasard(3)], 8, 0); if (!au_hasard(30)) pont_accepter(&p, au_hasard(14) - 1, MS); if (!au_hasard(200)) pont_refuser(&p, au_hasard(14) - 1, MS); if (!au_hasard(300)) pont_oublier(&p, au_hasard(14) - 1); if (!au_hasard(2000)) pont_vider(&p, au_hasard(2)); if (!au_hasard(10)) pont_chasser(&p, MS); if (!au_hasard(5)) VRAI(pont_ping(&p, MS, MS * 1000, t) <= 100, "un ping"); pont_colis(&p); int l[PONT_PRESENTS]; pont_liste(&p, l, PONT_PRESENTS);
        if (k % 1000 == 0) { bool vues[256] = { false }; for (int i = 0; i < PONT_PRESENTS; i++) if (p.presents[i].pris && p.presents[i].cote == COTE_AIR) { const int a = p.presents[i].connu >= 0 ? p.presents[i].connu : p.presents[i].promis; VRAI(a >= 0 && a < PONT_CONNUS && !vues[a], "la place %d deux fois", a); vues[a & 255] = true; } }
    }
    printf("  600 000 trames au hasard : %u passées, %u jetées\n", p.passees, p.jetees);
}

// --- Les pages --------------------------------------------------------------------------------------------------------------
static pages_t P; static mains_t G; static pont_t N; static dialogue_t D; static uint32_t T_;
static int notes, controle[128];
static void vider_midi(void) { uint8_t m[3]; while (pages_midi(&P, m)) { if (m[0] == 0x90) notes += m[2] ? 1 : -1; else controle[m[1]] += m[2] - 64; } }
static void attendre(uint32_t ms) { for (uint32_t k = 0; k < ms; k += 5) { T_ += 5; P.mac = true; pages_tic(&P, T_); vider_midi(); } }
static void geste(int quoi, int m, int c) { const geste_t g = { (uint8_t)quoi, (uint8_t)m, (int8_t)c }; pages_geste(&P, &g, T_); attendre(5); }
static void tourne(int m, int c) { for (int i = 0; i < abs(c); i++) geste(GESTE_TOURNE, m, c > 0 ? 1 : -1); }
static void clic(int m) { geste(GESTE_APPUIE, m, 0); attendre(80); geste(GESTE_LACHE, m, 0); attendre(20); }
static void depart(bool appris) { reglages_t r; reglages_defaut(&r); r.appris_fait = appris; VRAI(reglages_justes(&r), "les réglages de départ"); mains_init(&G, &r.appris); pont_init(&N, MOI, NULL, 0); T_ = 100; pages_init(&P, &r, &G, &N, T_); dialogue_init(&D); notes = 0; memset(controle, 0, sizeof(controle)); }
static void app(const uint8_t *m, int n) { static uint8_t p[40000]; const int k = dialogue_paquets(m, n, p); for (int i = 0; i < k; i++) { const int q = dialogue_paquet(&D, p + 4 * i); if (q) pages_app(&P, q, &D, T_); } }
static const uint8_t BONJOUR[] = { 0xF0, 0x7D, 0x54, 0x4B, 1, 1, 0xF7 };
static void image_grise(int gris) { uint8_t m[1200] = { 0xF0, 0x7D, 0x54, 0x4B, 2, 0, 63 }; int n = 7; for (int i = 0; i < 1024; i++) m[n++] = (uint8_t)(gris * 8 + 7); m[n++] = 0xF7; app(m, n); }
static bool vue_grise(int gris) { for (int i = 0; i < ECRAN_POINTS; i++) if (P.vue[i] != gris) return false; return true; }
static void essai_pages(void)
{
    depart(false); attendre(1500); capture(&P); attendre(700); capture(&P); attendre(1500); VRAI(P.moment == MOMENT_RIEN && P.film_la == FILM_APPREND, "elle demande qu'on la tienne"); capture(&P);
    // avant d'avoir appris : tout part déjà en MIDI, Tako ne change pas de page
    tourne(0, 5); tourne(4, -3); clic(2); VRAI(controle[16] == 5 && controle[20] == -3 && !notes && P.page == PAGE_FICELLE, "un contrôleur MIDI tout de suite");
    // on tient la troisième : elle apprend. Ici la 1 et la 4 sont échangées, Tako a ses deux fils inversés, l'écran est à l'envers
    geste(GESTE_APPUIE, 2, 0); attendre(2300); VRAI(P.moment == MOMENT_ENDROIT, "elle apprend"); geste(GESTE_LACHE, 2, 0); attendre(2500); VRAI(P.moment == MOMENT_ENDROIT, "lâcher n'est pas répondre"); capture(&P); tourne(1, 3); VRAI(P.r.retourne == 1, "retournée"); clic(0); VRAI(P.moment == MOMENT_TOURNE && P.etape == 0, "la première"); attendre(400); capture(&P);
    const int cable[5] = { 3, 1, 2, 0, 4 }, sens[5] = { 1, 1, 1, 1, -1 };
    for (int k = 0; k < 5; k++) { tourne(cable[k], 2 * sens[k]); VRAI(P.moment == MOMENT_TOURNE, "deux crans ne suffisent pas"); if (k == 2) { tourne(cable[0], 5); VRAI(P.moment == MOMENT_TOURNE, "une molette déjà apprise ne répond pas à la place d'une autre"); } tourne(cable[k], sens[k]); VRAI(P.moment == MOMENT_CLIQUE && P.groupe == cable[k], "étape %d", k); attendre(360); if (k == 1) capture(&P); clic((cable[k] + 1) % 5); VRAI(P.moment == MOMENT_CLIQUE, "le clic d'une autre ne compte pas"); clic(cable[k]); }
    VRAI(P.moment == MOMENT_BRAVO && P.r.appris_fait && P.a_garder && P.r.appris.place[3] == 0 && P.r.appris.place[0] == 3 && P.r.appris.sens[4] == -1 && !memcmp(&G.appris, &P.r.appris, sizeof(appris_t)), "tout est appris"); attendre(600); capture(&P); attendre(2500); VRAI(P.moment == MOMENT_RIEN && P.film_la == FILM_FICELLE_MAC, "l'accueil"); capture(&P);
    // abandonné : rien ne change
    geste(GESTE_APPUIE, TAKO, 0); attendre(2300); geste(GESTE_LACHE, TAKO, 0); VRAI(P.moment == MOMENT_ENDROIT, "elle recommence"); attendre(31000); VRAI(P.moment == MOMENT_RIEN && P.r.appris.place[0] == 3, "laissée là, elle garde ce qu'elle savait");
    // les pages
    tourne(TAKO, 1); VRAI(P.page == PAGE_PONT, "le pont"); attendre(100); capture(&P); clic(0); VRAI(P.r.reseau == 1, "allumé"); P.radio = RADIO_DEMARRE; attendre(600); P.radio = RADIO_ALLUMEE; attendre(600); capture(&P);
    MS = T_; adresse_de(&N, COTE_CABLE, MACC, NULL, NULL); pont_arrive(&N, DS1, 1, T_); adresse_de(&N, COTE_AIR, DS1, NULL, NULL); attendre(1000); VRAI(P.moment == MOMENT_TOC, "on frappe"); capture(&P); geste(GESTE_APPUIE, 3, 0); VRAI(P.moment == MOMENT_RIEN && pont_frappe(&N, false) < 0, "entrée"); geste(GESTE_LACHE, 3, 0); VRAI(P.choisi < 0, "le même clic ne sert pas deux fois");
    MS = T_; pont_arrive(&N, TEL, 2, T_); adresse_de(&N, COTE_AIR, TEL, "iPhone", NULL); attendre(700); capture(&P); clic(3); MS = T_; reponse_ping(&N, DS1, 10, 255, 3300); MS += 600; T_ = MS; reponse_ping(&N, TEL, 11, 64, 4800); attendre(600); capture(&P); tourne(2, 1); attendre(50); capture(&P); attendre(3000); clic(2); attendre(50); VRAI(P.dehors, "dehors ?"); capture(&P); attendre(3000); VRAI(P.choisi < 0, "sans réponse, il reste"); clic(2); clic(2); VRAI(pont_chasser(&N, T_) == 2, "dehors"); pont_part(&N, TEL, 8, 0);
    uint8_t o[100] = { 'T', 'C', 'O', 1, 9, 8, 7, 6, 1 }, t[300]; memcpy(o + 36, "Moon (And It Went Like)", 23); MS = T_; int n = udp_(t, TOUS_, DS1, 10, -1, 50000, 5009, o, 96); passe(&N, COTE_AIR, t, n); uint8_t mo[40] = { 'T', 'C', 'M', 1, 9, 8, 7, 6 }; n = udp_(t, MACC, DS1, 10, 2, 50000, 5009, mo, 40); passe(&N, COTE_AIR, t, n); attendre(1900); VRAI(P.moment == MOMENT_PIGEON, "le pigeon"); capture(&P); attendre(3000); VRAI(P.moment == MOMENT_RIEN, "il repart");
    tourne(TAKO, 1); VRAI(P.page == PAGE_ECRAN, "l'écran"); tourne(0, -4); tourne(2, 60); VRAI(P.r.lumiere == 60 && P.r.sommeil == 60, "la lumière %d, le sommeil %d", P.r.lumiere, P.r.sommeil); attendre(100); capture(&P); clic(0); clic(2); VRAI(P.r.lumiere == 80 && P.r.sommeil == 20, "un clic les remet"); clic(3); VRAI(P.r.retourne == 0, "retourné"); clic(3); tourne(TAKO, 1); VRAI(P.page == PAGE_FICELLE, "le tour est fait");
    // l'app : son image, telle quelle ; les gestes lui vont ; elle se tait, et la carte reprend
    app(BONJOUR, sizeof(BONJOUR)); attendre(50); VRAI(P.app && P.film_la == FILM_FICELLE_APP, "l'app répond"); capture(&P); image_grise(7); attendre(20); VRAI(vue_grise(7), "son image"); memset(controle, 0, sizeof(controle)); notes = 0; tourne(TAKO, 2); tourne(1, -7); geste(GESTE_APPUIE, 1, 0); VRAI(controle[20] == 2 && controle[17] == -7 && notes == 1, "ses gestes"); geste(GESTE_LACHE, 1, 0); VRAI(notes == 0, "et ses clics");
    geste(GESTE_APPUIE, 0, 0); geste(GESTE_APPUIE, 3, 0); for (int k = 0; k < 10; k++) { attendre(100); app(BONJOUR, sizeof(BONJOUR)); } VRAI(P.menu && notes == 0 && P.page == PAGE_PONT && P.r.reseau == 1, "1 et 4 tenues : les pages de la carte"); geste(GESTE_LACHE, 0, 0); geste(GESTE_LACHE, 3, 0); VRAI(P.r.reseau == 1, "sans rien changer"); memset(controle, 0, sizeof(controle)); tourne(TAKO, 1); VRAI(P.page == PAGE_ECRAN && controle[20] == 0, "Tako y change de page"); tourne(TAKO, 1); VRAI(P.page == PAGE_PONT, "elles sont deux"); app(BONJOUR, sizeof(BONJOUR));
    geste(GESTE_APPUIE, 0, 0); geste(GESTE_APPUIE, 3, 0); attendre(900); VRAI(!P.menu, "encore : on y revient"); geste(GESTE_LACHE, 0, 0); geste(GESTE_LACHE, 3, 0); VRAI(P.r.reseau == 1 && notes == 0, "le réseau n'a pas bougé"); attendre(100); VRAI(vue_grise(7), "son image est revenue"); attendre(3200); VRAI(!P.app && P.film_la == FILM_FICELLE_MAC, "elle s'est tue");
    // la lumière baisse au calme, s'éteint au sommeil, revient au premier geste ; un appareil qui frappe la réveille
    VRAI(P.contraste > 100, "pleine lumière %d", P.contraste); attendre(61000); VRAI(P.contraste > 0 && P.contraste < 20, "au calme %d", P.contraste); attendre(130000); VRAI(P.film_la == FILM_VEILLE, "la méduse"); capture(&P); attendre(20 * 60000); VRAI(P.contraste == 0, "elle dort"); tourne(0, 1); VRAI(P.contraste > 100, "réveillée"); attendre(21 * 60000); const uint8_t w[6] = { 0x3C, 1, 2, 3, 4, 5 }; pont_arrive(&N, w, 5, T_); attendre(20); VRAI(P.contraste > 100 && P.moment == MOMENT_TOC, "on frappe dans la nuit"); clic(0); VRAI(pont_chasser(&N, T_) == 5, "non"); P.radio = RADIO_FATIGUEE; P.page = PAGE_PONT; attendre(600); capture(&P);
    // le réseau et sa porte, menés du Mac : sans prendre l'écran
    P.radio = RADIO_ALLUMEE; P.page = PAGE_FICELLE; P.moment = MOMENT_RIEN; const uint8_t non[] = { 0xF0, 0x7D, 0x54, 0x4B, 7, 0, 0xF7 }, oui[] = { 0xF0, 0x7D, 0x54, 0x4B, 7, 1, 0xF7 }, entre[] = { 0xF0, 0x7D, 0x54, 0x4B, 8, 1, 0xF7 }; app(non, sizeof(non)); VRAI(!P.r.reseau && !P.app && P.a_garder, "éteint du Mac"); app(oui, sizeof(oui)); VRAI(P.r.reseau, "allumé du Mac"); const uint8_t z[6] = { 0x3C, 9, 9, 9, 9, 9 }; pont_arrive(&N, z, 6, T_); app(entre, sizeof(entre)); VRAI(pont_frappe(&N, false) < 0, "entré du Mac"); app(entre, sizeof(entre));
    // la maison, à l'écran : elle cherche, reliée, mot de passe refusé, absente ; l'adresse que la box a donnée
    const uint8_t cab[] = { 0xF0, 0x7D, 0x54, 0x4B, MOT_CHEMIN, 1, 0xF7 }, aut[] = { 0xF0, 0x7D, 0x54, 0x4B, MOT_CHEMIN, 0, 0xF7 }; P.a_garder = false; app(cab, sizeof(cab)); VRAI(P.r.chemin == 1 && P.a_garder && reglages_justes(&P.r) && !P.app, "toujours par le câble"); app(aut, sizeof(aut)); VRAI(P.r.chemin == 0, "la maison d'abord"); { reglages_t q = P.r; q.chemin = 2; VRAI(!reglages_justes(&q), "un chemin inconnu"); }
    { const uint8_t autres[2][6] = { { 0x3C, 1, 2, 3, 4, 5 }, { 0x3C, 9, 9, 9, 9, 9 } }; for (int k = 0; k < 2; k++) pont_part(&N, autres[k], 8, T_); } pont_vider(&N, COTE_CABLE); pont_maison(&N, true, MM); while (pont_chasser(&N, T_)) { } pont_vider(&N, COTE_AIR); P.page = PAGE_PONT; P.moment = MOMENT_RIEN; P.maison = MAISON_CHERCHE; attendre(700); capture(&P); P.maison = MAISON_RELIEE; attendre(300); capture(&P);
    MS = T_; pont_arrive(&N, DS1, 1, T_); VRAI(bail(&N, DS1, "nintendods-001bea010203", 177) == 177, "la box lui donne"); { uint8_t w_[60]; const int l_ = arp_(w_, TOUS_, DS1, 1, DS1, 177, NULL, 177); passe(&N, COTE_AIR, w_, l_); } attendre(700); capture(&P); tourne(1, 1); attendre(50); tourne(2, 1); attendre(50); capture(&P); attendre(3000); P.maison = MAISON_REFUSEE; attendre(300); capture(&P); P.maison = MAISON_ABSENTE; attendre(300); capture(&P); P.maison = MAISON_SANS; pont_maison(&N, false, NULL);

    // l'app qui dit adieu ; des réglages abîmés
    app(BONJOUR, sizeof(BONJOUR)); const uint8_t adieu[] = { 0xF0, 0x7D, 0x54, 0x4B, 4, 0xF7 }; app(adieu, sizeof(adieu)); attendre(10); VRAI(!P.app, "adieu"); reglages_t r; reglages_defaut(&r); r.appris.place[2] = 9; VRAI(!reglages_justes(&r), "des réglages abîmés"); r.version = 9; VRAI(!reglages_justes(&r), "d'une autre version");
}
static void essai_hasard_pages(void)
{
    depart(true); static pont_t *p = &N; const uint8_t *qui[] = { DS1, TEL, DS_INCONNUE }; int max = 0;
    for (int k = 0; k < 120000; k++)
    {
        const int q = au_hasard(100); if (q < 45) geste(GESTE_TOURNE, au_hasard(5), au_hasard(2) ? 1 : -1); else if (q < 70) geste(au_hasard(2) ? GESTE_APPUIE : GESTE_LACHE, au_hasard(5), 0); else if (q < 74) app(BONJOUR, sizeof(BONJOUR)); else if (q < 78) image_grise(1 + au_hasard(15)); else if (q < 84) attendre((uint32_t)au_hasard(900)); else if (q < 85) attendre((uint32_t)au_hasard(5000)); else if (q < 88) pont_arrive(p, qui[au_hasard(3)], 1 + au_hasard(8), T_); else if (q < 90) pont_part(p, qui[au_hasard(3)], 8, 0); else if (q < 92) pont_chasser(p, T_); else if (q < 93) P.radio = (uint8_t)au_hasard(4); else if (q < 94) { MS = T_; int ip; dhcp(p, COTE_AIR, qui[au_hasard(3)], 1 + 2 * au_hasard(2), 0, 10 + au_hasard(3), 0, NULL, NULL, false, &ip); }
        if (!au_hasard(400)) pages_ds(&P, au_hasard(3) != 0, T_);           // la DS arrive, ou s'en va
        if (P.a_dessiner && k % 50 == 0) { static uint8_t g[ECRAN_POINTS]; dessiner_ds(&P.dessin, g); int dehors = 0; for (int i = 0; i < ECRAN_POINTS; i++) { const int x = i % ECRAN_L, y = i / ECRAN_L; dehors += g[i] > 15 || (g[i] && (x < MARGE || y < MARGE || x >= ECRAN_L - MARGE || y >= ECRAN_H_ - MARGE)); } VRAI(!dehors && P.dessin.page < NB_PAGES_DS && P.dessin.actif < 4, "la page de la DS : %d points de trop", dehors); }
        if (k % 50 == 0) { for (int i = 0; i < ECRAN_POINTS; i++) max = P.vue[i] > max ? P.vue[i] : max; VRAI(reglages_justes(&P.r) && P.page < NB_PAGES && P.etape <= 5, "les réglages tiennent");
            // la marge du prototype : rien de ce que la carte dessine n'y entre ; l'image de l'app, si
            if (P.film_la >= 0 || P.moment == MOMENT_TOURNE || P.moment == MOMENT_CLIQUE) { int dehors = 0; for (int i = 0; i < ECRAN_POINTS; i++) { const int x = i % ECRAN_L, y = i / ECRAN_L; if (P.vue[i] && (x < MARGE || y < MARGE || x >= ECRAN_L - MARGE || y >= ECRAN_H_ - MARGE)) dehors++; } VRAI(!dehors, "%d points dans la marge, page %d, moment %d", dehors, P.page, P.moment); } }
    }
    VRAI(max <= 15, "un gris de %d", max);
}
int main(int c, char **v)
{
    if (c > 2 && !strcmp(v[1], "--pcap"))
    {
        PCAP = fopen(v[2], "wb"); const uint32_t e[6] = { 0xA1B2C3D4, 4u << 16 | 2, 0, 0, 65535, 1 }; fwrite(e, 4, 6, PCAP); static pont_t p; pont_init(&p, MOI, NULL, 0); adresse_de(&p, COTE_CABLE, MACC, "MacBook", NULL); pont_arrive(&p, DS1, 1, MS); adresse_de(&p, COTE_AIR, DS1, NULL, NULL); int ip; dhcp(&p, COTE_AIR, DS1, 3, 0, 77, 0, NULL, NULL, true, &ip);
        uint8_t arp[42] = { 0 }; memset(arp, 255, 6); memcpy(arp + 6, DS1, 6); arp[12] = 8; arp[13] = 6; arp[15] = 1; arp[16] = 8; arp[18] = 6; arp[19] = 4; arp[21] = 1; memcpy(arp + 22, DS1, 6); const uint8_t A[4] = { 192, 168, 4, 10 }, B[4] = { 192, 168, 4, 1 }; memcpy(arp + 28, A, 4); memcpy(arp + 38, B, 4); passe(&p, COTE_AIR, arp, 42);
        uint8_t e2[56], t[200]; for (int k = 0; k < 56; k++) e2[k] = (uint8_t)k; e2[0] = 8; e2[1] = e2[2] = e2[3] = 0; const uint16_t sm = (uint16_t)~som(e2, 56, 0); e2[2] = (uint8_t)(sm >> 8); e2[3] = (uint8_t)sm; int n = ip_(t, MOI, DS1, 10, 1, 1, e2, 56, 255); passe(&p, COTE_AIR, t, n); n = pont_ping(&p, MS, MS * 1000, t); noter(t, n);
        // puis la même DS à travers la maison : son adresse, un morceau pour le Mac, la réponse, notre question
        static pont_t m; static uint8_t g[1600], mo[1040]; for (int k = 0; k < 1040; k++) mo[k] = (uint8_t)(k * 7); pont_init(&m, MOI, NULL, 0); pont_arrive(&m, DS1, 1, MS); pont_accepter(&m, pont_frappe(&m, false), MS); pont_maison(&m, true, MM); pont_part(&m, DS1, 8, MS); pont_arrive(&m, DS1, 1, MS); bail(&m, DS1, "nintendods-001bea010203", 77);
        n = arp_(g, TOUS_, DS1, 1, DS1, 77, NULL, 50); passe(&m, COTE_AIR, g, n); n = arp_(g, MM, MW, 2, MW, 50, MM, 77); passe(&m, COTE_MAISON, g, n); n = maison_udp(g, MW, DS1, 77, 50, 50000, 5009, mo, 1040); passe(&m, COTE_AIR, g, n); n = maison_udp(g, MM, MW, 50, 77, 5009, 50000, mo, 33); passe(&m, COTE_MAISON, g, n); MS += 3000; n = pont_ping(&m, MS, MS * 1000, g); if (n) noter(g, n); fclose(PCAP); return echecs != 0;
    }
    if (c > 2 && !strcmp(v[1], "--relire")) { essai_dessins(v[2]); return echecs != 0; }     // les images que la page a envoyées (page.mjs)
    alea = c > 1 ? (uint32_t)atoi(v[1]) * 2654435761u + 1 : 1; dossier = c > 2 ? v[2] : NULL; essai_dessins("dessins.bin"); essai_dialogue(); essai_ecran(); essai_mains(); essai_pont(); essai_maison(); essai_place(); essai_hasard_pont(); essai_pages(); if (dossier) ecrire_planche(); essai_hasard_pages();
    printf("%d contrôles, %d échec%s\n", controles, echecs, echecs > 1 ? "s" : ""); return echecs != 0;
}
