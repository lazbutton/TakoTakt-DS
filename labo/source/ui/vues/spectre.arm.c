// TakoTakt Lab : la vue « spectre » de l'écran du haut (fiche L13).
//
// Ce qui sort, de 20 Hz à 20 kHz (échelle logarithmique) : une raie par
// partiel, plus claire pour ceux de la note la plus grave, 67 dB de haut en
// bas (le haut : −6 dB du plein). Par-dessus, la courbe du filtre, et celle de
// TONE quand il est allumé ; le filtre ouvert passe à 30 lignes du haut.
//
// Deux transformées de 1 024 points : sous 2 kHz sur le son à un quart de la
// fréquence (8 Hz de fin, 125 ms : les notes d'un accord s'y séparent),
// au-dessus sur le son tel quel. Le travail se répartit sur huit images : sept
// ou huit spectres par seconde. En ARM : des boucles sur le son et des produits de
// 64 bits, qu'en Thumb une fonction calcule.

#include <string.h>

#include "coeur/synthe_interne.h"
#include "moteur/effets.h"
#include "ui/vues/fourier.h"
#include "ui/vues/mesure.h"

#define BANDE 16
#define HAUT 84                 // la hauteur d'une raie à −6 dB du plein
#define ZERO_DB 30              // la ligne du filtre ouvert
// Des 256es de log2 d'une puissance aux lignes : 3,01 dB et 1,25 ligne par dB.
#define LIGNES(l) (((l) * 963) >> 16)
// Ce que rend fourier_niveaux pour un sinus de 16 384 de crête (essai : à
// 0,5 dB près).
#define PLEIN 13066
// Le passage d'une transformée à l'autre : 2 kHz, à 8 et à 32 Hz par raie.
#define COUPE_GRAVE 250
#define COUPE_AIGU 62
#define DEMIE 512               // un anneau à la moitié de la fréquence
#define QUART FOURIER_POINTS    // un à son quart

// 256 × log2(tan(π f / 32 768)) à chaque colonne, f = 20 × 1000^(colonne / 240) :
// l'axe des filtres du synthé. Au-delà de la moitié de la fréquence, la
// dernière valeur. (L'essai refait la table.)
const int16_t SPECTRE_TAN[VUE_COLONNES + 1] =
{
    -2311, -2300, -2290, -2279, -2268, -2258, -2247, -2236, -2226, -2215, -2205, -2194, -2183, -2173, -2162, -2151,
    -2141, -2130, -2119, -2109, -2098, -2088, -2077, -2066, -2056, -2045, -2034, -2024, -2013, -2003, -1992, -1981,
    -1971, -1960, -1949, -1939, -1928, -1917, -1907, -1896, -1886, -1875, -1864, -1854, -1843, -1832, -1822, -1811,
    -1801, -1790, -1779, -1769, -1758, -1747, -1737, -1726, -1716, -1705, -1694, -1684, -1673, -1662, -1652, -1641,
    -1630, -1620, -1609, -1599, -1588, -1577, -1567, -1556, -1545, -1535, -1524, -1514, -1503, -1492, -1482, -1471,
    -1460, -1450, -1439, -1428, -1418, -1407, -1397, -1386, -1375, -1365, -1354, -1343, -1333, -1322, -1311, -1301,
    -1290, -1280, -1269, -1258, -1248, -1237, -1226, -1216, -1205, -1194, -1184, -1173, -1163, -1152, -1141, -1131,
    -1120, -1109, -1099, -1088, -1077, -1067, -1056, -1045, -1035, -1024, -1013, -1003, -992, -981, -971, -960,
    -949, -939, -928, -917, -907, -896, -885, -875, -864, -853, -843, -832, -821, -810, -800, -789,
    -778, -768, -757, -746, -735, -724, -714, -703, -692, -681, -671, -660, -649, -638, -627, -616,
    -605, -595, -584, -573, -562, -551, -540, -529, -518, -507, -496, -484, -473, -462, -451, -440,
    -428, -417, -406, -394, -383, -371, -360, -348, -336, -324, -313, -301, -289, -277, -264, -252,
    -240, -227, -214, -202, -189, -176, -162, -149, -135, -121, -107, -93, -78, -63, -48, -32,
    -16, 0, 17, 35, 53, 71, 91, 111, 132, 155, 178, 203, 230, 258, 289, 323,
    360, 401, 448, 501, 565, 643, 743, 885, 1124, 2120, 2128, 2128, 2128, 2128, 2128, 2128,
    2128,
};

static struct
{
    int etape;
    // Le son, ramené à la moitié puis au quart de sa fréquence.
    int16_t demie[DEMIE + 10], quart[QUART];     // (les 10 premières recopiées au bout)
    uint32_t lues, demies, quarts;      // trames passées de chaque anneau
    uint32_t suite;                     // au quart, d'un seul tenant
    // Le spectre en cours, puis celui qui se dessine.
    uint8_t calcul[VUE_COLONNES], haut[VUE_COLONNES];
    uint8_t calcul_clair[VUE_COLONNES], clair[VUE_COLONNES];
    uint8_t trace[VUE_COLONNES + 1];    // la courbe qui se dessine (trace[0] à 0 : pas encore)
    vue_bornes_t bornes;
    int images;
    bool muet;
    uint32_t fonda;                     // la note la plus grave, en Hz × 256 (0 : aucune)
    // La courbe du filtre et de TONE
    uint8_t courbe[VUE_COLONNES + 1];
    int16_t tone[VUE_COLONNES / 2 + 1]; // en dixièmes de dB, une colonne sur deux
    int tone_fait;                      // colonnes calculées (0 : tout à refaire)
    uint32_t tone_signature, courbe_signature;
} V;
static int32_t travail[FOURIER_POINTS];

static void ouvrir(void)
{
    memset(&V, 0, sizeof(V));
    mesure_debut();
    fourier_preparer();
}

// La fréquence, moitié par moitié. Un filtre demi-bande à chaque fois (un
// coefficient sur deux est nul) ; le second, plus long, garde 2 kHz à 0,1 dB
// près et ôte 50 dB à ce qui se replierait dessous.
static void ralentir(void)
{
    if (ECOUTE.suite < ECOUTE.trames - V.lues)
    {
        // Un trou dans l'écoute : le grave repart de zéro.
        V.lues = ECOUTE.trames - ECOUTE.suite;
        V.suite = 0;
    }
    for (; V.lues + 8 <= ECOUTE.trames; V.lues += 2)
    {
        const int16_t *m = ECOUTE.mono + (V.lues & (MONO_TRAMES - 1));
        int v = (16 * m[3] + 9 * (m[2] + m[4]) - m[0] - m[6]) >> 5;
        uint32_t k = V.demies++ & (DEMIE - 1);
        V.demie[k] = (int16_t)borner(v, -32768, 32767);
        if (k < 10)
            V.demie[DEMIE + k] = V.demie[k];
        if (V.demies & 1)
            continue;
        m = V.demie + ((V.demies - 11) & (DEMIE - 1));
        v = 256 * m[5] + 150 * (m[4] + m[6]) - 25 * (m[2] + m[8]) + 3 * (m[0] + m[10]);
        V.quart[V.quarts++ & (QUART - 1)] = (int16_t)borner(v >> 9, -32768, 32767);
        V.suite++;
    }
}

// Une raie : f en Hz × 256, l son niveau (fourier_niveaux).
static void raie(uint32_t f, int l, uint32_t fin)
{
    int h = HAUT + LIGNES(l - PLEIN);
    if (h < 2)
        return;
    h = h > HAUT ? HAUT : h;
    // La colonne : 240 log(f / 20) / log(1000) = 24,08 log2(f / 20).
    int x = ((log2_q8(f) - 3155) * 6165 + 32768) >> 16;
    if (x < 0 || x >= VUE_COLONNES || h <= V.calcul[x])
        return;
    V.calcul[x] = (uint8_t)h;
    // Un partiel de la note la plus grave ? À 6 % d'elle près, ou à la finesse
    // de la transformée. Sans note, tout est clair.
    bool clair = true;
    if (V.fonda)
    {
        uint32_t reste = (f + V.fonda / 2) % V.fonda;
        uint32_t ecart = reste > V.fonda / 2 ? reste - V.fonda / 2 : V.fonda / 2 - reste;
        uint32_t marge = V.fonda / 16;
        clair = f > V.fonda / 2 && ecart <= (marge > fin ? marge : fin);
    }
    V.calcul_clair[x] = clair;
}

// Les sommets d'une transformée : la raie est où passe la parabole de ses
// trois points (la fenêtre en fait presque une).
static void sommets(int de, int a, uint32_t pas)
{
    static uint16_t l[FOURIER_POINTS / 2 + 1];
    fourier_niveaux(travail, l, de - 1, a + 1);
    for (int k = de; k <= a; k++)
    {
        int g = l[k - 1], m = l[k], d = l[k + 1];
        if (m <= g || m < d || HAUT + LIGNES(m - PLEIN) < 2)
            continue;
        int creux = 2 * m - g - d, delta = creux > 0 ? (d - g) * 128 / creux : 0;   // sur 256
        raie((uint32_t)(k * 256 + delta) * pas, m + (d - g) * delta / 1024, pas * 180);
    }
}

// La courbe

static uint32_t signer_tone(const effets_reglages_t *r)
{
    uint32_t g = sig(16, r->tone.marche);
    g = sig(sig(g, (uint32_t)(r->tone.grave + 128)), (uint32_t)(r->tone.milieu + 128));
    return sig(sig(g, (uint32_t)(r->tone.aigu + 128)), r->tone.milieu_hz);
}

static void tracer_courbe(void)
{
    const son_t *s = son();
    effets_reglages_t r;
    memset(&r, 0, sizeof(r));
    r.tone.marche = son_lire(s, R_TONE_ON) != 0;
    if (r.tone.marche)
    {
        r.tone.grave = (int8_t)son_lire(s, R_TONE_LOW);
        r.tone.milieu = (int8_t)son_lire(s, R_TONE_MID);
        r.tone.aigu = (int8_t)son_lire(s, R_TONE_HIGH);
        r.tone.milieu_hz = (uint16_t)loi_milieu_hz(son_lire(s, R_TONE_MID_AT));
    }
    uint32_t g = signer_tone(&r);
    if (g != V.tone_signature)
    {
        V.tone_signature = g;
        V.tone_fait = 0;
        if (!r.tone.marche)
        {
            memset(V.tone, 0, sizeof(V.tone));
            V.tone_fait = VUE_COLONNES / 2 + 1;
        }
    }
    // TONE coûte des divisions : dix colonnes par image, la courbe d'avant
    // reste à l'écran d'ici là.
    for (int k = 0; k < 10 && V.tone_fait <= VUE_COLONNES / 2; k++, V.tone_fait++)
        V.tone[V.tone_fait] = (int16_t)effets_tone_reponse(&r, (int)((20u * (uint64_t)exp2_q16(V.tone_fait * 2 * 2721 / 256)) >> 16));
    if (V.tone_fait <= VUE_COLONNES / 2)
        return;

    const cuit_t *c = &S.pistes[PISTE_LABO].c;
    g = sig(sig(sig(g, c->filtre), (uint32_t)c->coupure), (uint32_t)c->k);
    if (g == V.courbe_signature)
        return;
    V.courbe_signature = g;
    // Le filtre à état, r = tan(π f / Fe) / tan(π fc / Fe) :
    //   bas 1 / D, bande r² / D, haut r⁴ / D, avec D = (1 − r²)² + k² r².
    int fc = borner(c->coupure, 0, 130 * 256), n = fc >> 8, f = fc & 255;     // la borne du synthé
    int coupure = log2_q8((uint64_t)(T_G[n] + (((T_G[n + 1] - T_G[n]) * f) >> 8))) - 16 * 256;
    uint64_t k2 = (uint64_t)c->k * (uint64_t)c->k >> 16;
    for (int x = 0; x <= VUE_COLONNES; x++)
    {
        int d = borner(2 * (SPECTRE_TAN[x] - coupure), -20 * 256, 18 * 256);
        uint64_t r2 = exp2_q16(d - 4 * 256);            // sur 4 096
        if (d >= 12 * 256)
            r2 = (uint64_t)exp2_q16(d - 12 * 256) << 8;
        int64_t un = 4096 - (int64_t)r2;
        int l = d * c->filtre - (log2_q8((uint64_t)(un * un) + ((k2 * r2) >> 4)) - 24 * 256);
        int t = x & 1 ? (V.tone[x / 2] + V.tone[x / 2 + (x < VUE_COLONNES)]) / 2 : V.tone[x / 2];
        V.courbe[x] = (uint8_t)borner(ZERO_DB - LIGNES(l) - t / 8, 2, 86);
    }
}

// Ce qui vient d'être calculé, et la courbe : une image à dessiner.
static void montrer(void)
{
    V.images = 0;
    memcpy(V.haut, V.calcul, sizeof(V.haut));
    memcpy(V.clair, V.calcul_clair, sizeof(V.clair));
    memcpy(V.trace, V.courbe, sizeof(V.trace));
    vue_bornes_debut(&V.bornes);
    for (int x = 0; x < VUE_COLONNES; x++)
    {
        int b = x / BANDE;
        if (V.haut[x])
            vue_bornes(&V.bornes, b, VUE_DESSIN_H - V.haut[x], VUE_DESSIN_H - 1);
        if (V.trace[0])
        {
            vue_bornes(&V.bornes, b, V.trace[x], V.trace[x]);
            vue_bornes(&V.bornes, b, V.trace[x + 1], V.trace[x + 1]);
        }
    }
}

static void lignes(void)
{
    for (int x = 56; x < VUE_COLONNES; x += 80)         // 100 Hz, 1 kHz, 10 kHz
        vue_rect(x, 0, 1, VUE_DESSIN_H, K_FILET);
}

// Une étape par image.
static void tache(void)
{
    mesure_lire(LIRE_MONO);
    ralentir();
    tracer_courbe();
    switch (V.etape++)
    {
        case 0:
        {
            memset(V.calcul, 0, sizeof(V.calcul));
            memset(V.calcul_clair, 0, sizeof(V.calcul_clair));
            int note = mesure_note();
            V.fonda = note < 0 ? 0 : (uint32_t)(((uint64_t)T_INC[note] * FREQ_ECH) >> 24);
            V.muet = true;
            for (int i = 0; i < MONO_TRAMES && V.muet; i += 4)
                V.muet = ECOUTE.mono[i] > -8 && ECOUTE.mono[i] < 8;
            V.muet = V.muet || ECOUTE.trames < FOURIER_POINTS;
            if (V.muet)
            {
                // Du silence : rien à calculer.
                V.etape = 0;
                if (++V.images >= VUE_CADENCE)
                    montrer();
                return;
            }
            fourier_charger(travail, V.quart, V.quarts & (QUART - 1), QUART - 1);
            break;
        }
        case 1:
            fourier(travail);
            break;
        case 2:
            // Après un trou, le grave attend d'avoir ses 125 ms.
            if (V.suite >= QUART)
                sommets(2, COUPE_GRAVE, 8);
            break;
        case 3:
            fourier_charger(travail, ECOUTE.mono, ECOUTE.trames - FOURIER_POINTS, MONO_TRAMES - 1);
            break;
        case 4:
            fourier(travail);
            break;
        case 5:
        case 6:
            break;              // rien : du temps au son
        default:
            sommets(V.suite >= QUART ? COUPE_AIGU + 1 : 2, FOURIER_POINTS / 2 - 2, 32);
            montrer();
            V.etape = 0;
            break;
    }
}

static void dessiner(void)
{
    vue_titre("SPECTRUM", "20 HZ – 20 K");
    if (k_zone(K_CLE(20), 17))
        lignes();
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        uint32_t g = sig(17, V.trace[x0 + BANDE]);
        for (int x = x0; x < x0 + BANDE; x++)
            g = sig(g, (uint32_t)V.haut[x] | (uint32_t)V.clair[x] << 8 | (uint32_t)V.trace[x] << 16);
        if (!vue_bande(x0 / BANDE, g, x0, x0 + BANDE, &V.bornes))
            continue;
        if (x0 == 48 || x0 == 128 || x0 == 208)
            lignes();
        for (int x = x0; x < x0 + BANDE; x++)
            if (V.haut[x])
                vue_rect(x, VUE_DESSIN_H - V.haut[x], 1, V.haut[x], V.clair[x] ? K_TEXTE : K_SECOND);
        if (V.trace[0])
            vue_trace(V.trace, x0, x0 + BANDE, K_BLANC);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "spectre",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
