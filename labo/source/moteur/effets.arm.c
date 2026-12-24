// TakoTakt Lab : CHORUS, SPACE et TONE, sur le bloc stéréo du synthé.
//
// Ce que cela coûte
//
// À 32 728 trames par seconde, la DS a 2 048 cycles par trame ; la visée était
// 512 (un quart) pour les trois. Compté en faisant tourner le code que GCC
// produit pour la DS dans un modèle de son processeur (les attentes entre
// instructions, les caches, la mémoire principale), aux réglages des planches
// et DRIVE à 30, par trame stéréo :
//
//                       instructions   dont produits   cycles   du processeur
//   CHORUS seul                  100              14      153           7,5 %
//   SPACE seul                   171              27      358            17 %
//   TONE seul                     98              24      147             7 %
//   les trois                    310              61      573            28 %
//   les trois, en ITCM           310              61      534            26 %
//   un silence fini               58               5      131             6 %
//   les trois éteints              1               0        6           0,3 %
//
// (Chacun seul compte l'entrée et la sortie, une trentaine de cycles, que les
// trois se partagent.) C'est une estimation, prudente : la mesure se fait dans
// melonDS, puis sur la console. Un tiers des cycles attend la mémoire
// principale : les treize retards de SPACE n'en tiennent pas une ligne en
// cache. SPACE calcule un bloc sur deux : celui-là prend 40 à 48 %, l'autre
// moins de 20 ; le flux du son, rempli au moins deux blocs à la fois, n'y voit
// que la moyenne. Régler refait les coefficients du module réglé, une fois par
// changement (36 000 cycles si les trois changent, un demi-bloc) ; puis, tant
// que cela glisse, le calcul coûte plus : moitié plus si tout glisse à la fois.
//
// Comment c'est fait
//
// Les échantillons portent huit bits de fraction (plein : 2^23) d'un bout à
// l'autre de la chaîne ; les coefficients tiennent sur 16 bits, souvent deux
// par registre : un produit coûte un cycle (SMULWB, SMULWT) au lieu de trois.
// Chaque étape est une petite boucle dont tout tient dans les registres, et
// passe la suite par un tampon de la pile (en DTCM : un cycle par accès).
//
// CHORUS : une ligne à retard mono (gauche + droite), lue en trois endroits
// qui vont et viennent en sinus, à un tiers de tour l'un de l'autre.
//
// SPACE : un réseau de huit lignes à retard qui se renourrissent par une
// matrice de Hadamard, précédé de quatre diffuseurs (des passe-tout). Le tout
// à demi-fréquence (16 364 Hz) : une queue vit sous 8 kHz, et cela coûte
// moitié moins ; deux blocs du son à la fois, pour la même raison. Le gain de
// chaque ligne vient de sa longueur et de DECAY : toutes retombent de 60 dB
// dans le même temps. Les lignes se mêlent deux à deux par une rotation dont
// l'angle va et vient lentement (le brassage) : une rotation garde l'énergie,
// donc DECAY, et la queue n'est pas figée. Peu (un son tenu y remue de 1 à
// 4 dB), sauf dans Cloud, dont c'est le caractère.
//
// TONE : une cloche (MID), deux plateaux (LOW, HIGH), puis le grain, puis le
// niveau. Les filtres sont à intégrateurs trapézoïdaux, comme celui du synthé :
// stables quoi qu'on règle en jouant.
//
// Ce qui se règle glisse (glisse_t) : le coefficient va vers le sien en une
// quinzaine de millisecondes, en rampe d'échantillon en échantillon. Une
// longueur de retard change par un fondu de huit blocs entre deux lectures.
//
// Rien ne divise ni n'appelle dans une boucle. Les divisions et les fonctions
// (sinus, puissances de 2) ne servent qu'à un réglage qui bouge, et, une fois
// par bloc, à ce qui tourne.

#include <string.h>

#include "effets.h"

#define DEMI EFF_DEMI
#define TOUJOURS static inline __attribute__((always_inline))
#define RARE(x) __builtin_expect(!!(x), 0)
// Ce qui ne sert que quand un réglage bouge reste hors du chemin de chaque
// bloc : celui-ci tient alors dans le cache (8 Ko) et y reste.
#define A_PART __attribute__((noinline))
// Le chemin de chaque bloc, lui, peut aller en ITCM (-DEFFETS_ITCM : 6 Ko), s'il
// en reste au Lab : son code n'a alors jamais à attendre la mémoire principale.
#if defined(ARM9) && defined(EFFETS_ITCM)
#define CHAUD __attribute__((section(".itcm"), long_call))
#else
#define CHAUD
#endif
// Deux tours d'une petite boucle à la fois, quatre d'une toute petite : la
// branche en prenait un quart.
#if defined(__arm__)
#define DEROULEE _Pragma("GCC unroll 2")
#define DEROULEE_4 _Pragma("GCC unroll 4")
#else
#define DEROULEE
#define DEROULEE_4
#endif

// La fréquence du son en centièmes de hertz, fois 1024 : HORLOGE_BUS × 100.
#define BUS_CHZ (HORLOGE_BUS * 100u)

// Les produits : (a × b) >> 16, b pris dans les 16 bits du bas (mulb) ou du
// haut (mulh) de son mot, avec ou sans une somme (mulba, mulha).

#if defined(__arm__) && !defined(__thumb__)
#define PRODUIT(nom, op)                                                \
    TOUJOURS int32_t nom(int32_t a, int32_t b)                          \
    {                                                                   \
        int32_t r;                                                      \
        __asm__(op " %0, %1, %2" : "=r"(r) : "r"(a), "r"(b));           \
        return r;                                                       \
    }
#define PRODUIT_SOMME(nom, op)                                          \
    TOUJOURS int32_t nom(int32_t a, int32_t b, int32_t c)               \
    {                                                                   \
        int32_t r;                                                      \
        __asm__(op " %0, %1, %2, %3" : "=r"(r) : "r"(a), "r"(b), "r"(c)); \
        return r;                                                       \
    }
PRODUIT(mulb, "smulwb")
PRODUIT(mulh, "smulwt")
PRODUIT_SOMME(mulba, "smlawb")
PRODUIT_SOMME(mulha, "smlawt")
#else
TOUJOURS int32_t mulb(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * (int16_t)b) >> 16);
}
TOUJOURS int32_t mulh(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * (b >> 16)) >> 16);
}
TOUJOURS int32_t mulba(int32_t a, int32_t b, int32_t c)
{
    return mulb(a, b) + c;
}
TOUJOURS int32_t mulha(int32_t a, int32_t b, int32_t c)
{
    return mulh(a, b) + c;
}
#endif

// Deux sommes à la fois, leurs produits entrelacés : le résultat d'un produit
// se fait attendre un cycle, que l'autre somme occupe (le compilateur, qui ne
// sait pas ce que durent ces instructions, les mettrait à la suite).

// g et d, chacun par le bas de k, plus x et y par le haut.
TOUJOURS void meler_deux(int32_t *g, int32_t *d, int32_t x, int32_t y, int32_t k)
{
#if defined(__arm__) && !defined(__thumb__)
    __asm__("smulwb %0, %0, %4\n\tsmulwb %1, %1, %4\n\t"
            "smlawt %0, %2, %4, %0\n\tsmlawt %1, %3, %4, %1"
            : "+&r"(*g), "+&r"(*d) : "r"(x), "r"(y), "r"(k));
#else
    *g = mulha(x, k, mulb(*g, k));
    *d = mulha(y, k, mulb(*d, k));
#endif
}

// (a, b) tourné : a par k0, b par k1 ; les bas donnent y, les hauts z.
TOUJOURS void tourner_deux(int32_t *y, int32_t *z, int32_t a, int32_t b, int32_t k0, int32_t k1)
{
#if defined(__arm__) && !defined(__thumb__)
    __asm__("smulwb %0, %2, %4\n\tsmulwt %1, %2, %4\n\t"
            "smlawb %0, %3, %5, %0\n\tsmlawt %1, %3, %5, %1"
            : "=&r"(*y), "=&r"(*z) : "r"(a), "r"(b), "r"(k0), "r"(k1));
#else
    *y = mulba(b, k1, mulb(a, k0));
    *z = mulha(b, k1, mulh(a, k0));
#endif
}

// g et d par le bas de k, plus trois sons, chacun par le bas (g) et le haut
// (d) de son mot.
TOUJOURS void meler_quatre(int32_t *g, int32_t *d, int32_t k, int32_t t0, int32_t k0, int32_t t1, int32_t k1,
                           int32_t t2, int32_t k2)
{
#if defined(__arm__) && !defined(__thumb__)
    __asm__("smulwb %0, %0, %2\n\tsmulwb %1, %1, %2\n\t"
            "smlawb %0, %3, %4, %0\n\tsmlawt %1, %3, %4, %1\n\t"
            "smlawb %0, %5, %6, %0\n\tsmlawt %1, %5, %6, %1\n\t"
            "smlawb %0, %7, %8, %0\n\tsmlawt %1, %7, %8, %1"
            : "+&r"(*g), "+&r"(*d)
            : "r"(k), "r"(t0), "r"(k0), "r"(t1), "r"(k1), "r"(t2), "r"(k2));
#else
    *g = mulba(t2, k2, mulba(t1, k1, mulba(t0, k0, mulb(*g, k))));
    *d = mulha(t2, k2, mulha(t1, k1, mulha(t0, k0, mulb(*d, k))));
#endif
}

// Deux coefficients (ou deux pas) dans un mot. L'arrondi du bas peut coûter
// 1/65 536 à celui du haut.
TOUJOURS int32_t deux(int32_t bas, int32_t haut)
{
    return (int32_t)((uint32_t)bas + ((uint32_t)haut << 16));
}

// n mots (un multiple de 8), par rafales de huit : la mémoire principale rend
// et prend une rafale en bien moins de temps que des mots un à un.
TOUJOURS void copier(void *vers, const void *de, int n)
{
#if defined(__arm__) && !defined(__thumb__)
    const void *fin = (const int32_t *)de + n;
    __asm__ volatile("1:\n\t"
                     "ldmia %1!, {r4-r6, r8-r10, r12, lr}\n\t"
                     "stmia %0!, {r4-r6, r8-r10, r12, lr}\n\t"
                     "cmp %1, %2\n\t"
                     "bne 1b"
                     : "+r"(vers), "+r"(de)
                     : "r"(fin)
                     : "r4", "r5", "r6", "r8", "r9", "r10", "r12", "lr", "cc", "memory");
#else
    memcpy(vers, de, (size_t)n * sizeof(int32_t));
#endif
}

// Les fonctions, en entiers (hors des boucles)

// sin(2π × phase / 2^32), sur 2^30, à 2 millionièmes près.
static int32_t sinus(uint32_t phase)
{
    // Replié sur un quart de tour, z de −1 à 1 (sur 2^30).
    int32_t z = (int32_t)phase;
    if (z > (1 << 30))
        z = (int32_t)(0x80000000u - (uint32_t)z);
    else if (z < -(1 << 30))
        z = (int32_t)(0x80000000u - (uint32_t)z);
    int64_t z2 = ((int64_t)z * z) >> 30;
    int64_t s = -4684173;                               // −0,004362476
    s = 85349228 + ((s * z2) >> 30);                    // 0,079487663
    s = -693552370 + ((s * z2) >> 30);                  // −0,645920978
    s = 1686628138 + ((s * z2) >> 30);                  // 1,570794852
    s = (s * z) >> 30;
    return (int32_t)(s > (1 << 30) ? (1 << 30) : (s < -(1 << 30) ? -(1 << 30) : s));
}

// Le même en trois produits, sur 16 384, à un millième près : pour une houle.
static inline int32_t houle(uint32_t phase)
{
    int32_t z = (int32_t)phase >> 16;                   // un demi-tour vaut 32 768
    int32_t y = (z * (32768 - (z < 0 ? -z : z))) >> 13; // une parabole
    int32_t y2 = (y * (y < 0 ? -y : y)) >> 15;
    return (y + (((y2 - y) * 7373) >> 15)) >> 1;        // 0,225 vers son carré
}

static int32_t cosinus(uint32_t phase)
{
    return sinus(phase + 0x40000000u);
}

// 2^x sur 2^bits, x sur 2^24.
static uint32_t puissance2(int32_t x, int bits)
{
    int n = x >> 24;
    int64_t f = x & 0xFFFFFF;
    int64_t m = 2016033;                                // 0,0018775767
    m = 9652230 + ((m * f) >> 24);                      // 0,0089893397
    m = 59943062 + ((m * f) >> 24);                     // 0,055826318
    m = 257862977 + ((m * f) >> 24);                    // 0,24015361
    m = 744267451 + ((m * f) >> 24);                    // 0,69315308
    m = 1073741760 + ((m * f) >> 24);                   // 0,99999994
    int d = 30 - n - bits;                              // de 2^(30 − n) à 2^bits
    if (d > 40)
        return 0;
    return (uint32_t)(d > 0 ? (m + ((int64_t)1 << (d - 1))) >> d : m << -d);
}

// log2(v) sur 2^16.
static int32_t logarithme2(uint64_t v)
{
    if (!v)
        return -(64 << 16);
    int n = 63 - __builtin_clzll(v);
    uint64_t m = n > 31 ? v >> (n - 31) : v << (31 - n);    // de 2^31 à 2^32
    int32_t r = n << 16;
    for (int bit = 1 << 15; bit; bit >>= 1)
    {
        m = (m * m) >> 31;
        if (m >> 32)
        {
            m >>= 1;
            r += bit;
        }
    }
    return r;
}

static uint32_t racine(uint32_t v)
{
    uint32_t r = 0;
    for (uint32_t b = 1u << 15; b; b >>= 1)
        if ((uint64_t)(r + b) * (r + b) <= v)
            r += b;
    return r;
}

// La phase (en tours sur 2^32) de π f / Fe : un demi-tour vaut Fe.
static uint32_t phase_de(uint32_t hz)
{
    return (uint32_t)((((uint64_t)hz * TOPS_PAR_TRAME << 31) + HORLOGE_BUS / 2) / HORLOGE_BUS);
}

// Les tours d'une vitesse (en centièmes de hertz) dans une boucle : au moins un.
static uint32_t tours_de(uint32_t chz, uint32_t boucle)
{
    uint32_t n = (uint32_t)(((uint64_t)chz * TOPS_PAR_TRAME * boucle + BUS_CHZ / 2) / BUS_CHZ);
    return n ? n : 1;
}

// L'avance par trame d'une vitesse, en tours sur 2^64 : assez fine pour qu'un
// nombre entier de tours tombe juste au bout de la boucle, et d'une heure.
static uint64_t pas_de(uint32_t chz, uint32_t boucle)
{
    uint64_t haut = (uint64_t)(boucle ? tours_de(chz, boucle) : chz * TOPS_PAR_TRAME) << 32;
    uint32_t den = boucle ? boucle : BUS_CHZ;
    return ((haut / den) << 32) + ((haut % den) << 32) / den;
}

// Glisser

// Une rampe : la valeur au début du bloc, et son pas par échantillon.
typedef struct
{
    int32_t v, d;
} glisse_t;

// Un bloc de 2^n échantillons plus près de la cible : 1/2^part du chemin, un
// pas au moins ; le reste (moins d'un pas par échantillon) d'un coup.
static glisse_t glisser(int32_t *vu, int32_t cible, int n, int part)
{
    int32_t ecart = cible - *vu;
    int32_t d = ecart / (1 << (n + part));
    if (!d)
    {
        if (ecart >= 1 << n)
            d = 1;
        else if (ecart <= -(1 << n))
            d = -1;
        else
            *vu = cible;
    }
    glisse_t r = { *vu, d };
    *vu += d * (1 << n);
    return r;
}

// Jusqu'à la cible en un bloc, à un demi-pas par échantillon près.
static glisse_t rejoindre(int32_t *vu, int32_t cible, int n)
{
    int32_t d = (cible - *vu + (1 << (n - 1))) >> n;
    if (!d)
        *vu = cible;
    glisse_t r = { *vu, d };
    *vu += d * (1 << n);
    return r;
}

#define N_BLOC 5                    // BLOC = 2^5
#define N_DEMI 5
_Static_assert(BLOC == 1 << N_BLOC && DEMI == 1 << N_DEMI, "la longueur d'un bloc");

#define MOITIE (DEMI / 2)           // un bloc du son, à demi-fréquence

// Le tampon de travail d'un bloc, sur la pile : la gauche, la droite, et ce
// que l'étape en cours y range. D'un seul tenant : une boucle y lit cinq
// colonnes avec un seul pointeur.
typedef struct
{
    int32_t g[BLOC], d[BLOC];
    int32_t t[3][BLOC];
} travail_t;

// Vider par tranches : 4 Ko par bloc, sans prendre au son de quoi décrocher.
#define TRANCHE 4096
static void vider_tranche(void *memoire, int32_t *vide)
{
    int32_t n = *vide > TRANCHE ? TRANCHE : *vide;
    *vide -= n;
    memset((uint8_t *)memoire + *vide, 0, (size_t)n);
}

// CHORUS

#define MS_Q16(ms) ((int32_t)((ms) * 32.7285 * 65536))

typedef struct
{
    int32_t base[3];                // les trois retards au repos
    int32_t ampleur;                // DEPTH à 100 : ce qu'ils parcourent, au plus
    int32_t vibrato;                // DEPTH à 100 : l'écart de hauteur, au plus, sur 65 536
    int32_t frisson;                // DEPTH à 100 : une seconde ondulation, rapide
    int8_t milieu[3], cote[3];      // ce qu'un retard met au milieu, et d'un côté à WIDTH 100, sur 64
} chorus_type_t;

// Un chorus qui tourne vite avec une grande course chante faux : la course se
// borne à l'écart de hauteur « vibrato ».
static const chorus_type_t CHORUS[NB_CHORUS] = {
    // Light : court, peu de course ; il épaissit sans qu'on l'entende tourner.
    { { MS_Q16(6.5), MS_Q16(8.7), MS_Q16(10.9) }, MS_Q16(2.2), 460, 0, { 32, 32, 32 }, { 32, 0, -32 } },
    // Rich : l'ensemble à cordes, une houle lente et un frisson par-dessus.
    { { MS_Q16(10.7), MS_Q16(13.9), MS_Q16(17.3) }, MS_Q16(4.5), 980, MS_Q16(0.22), { 32, 32, 32 }, { 32, 0, -32 } },
    // Wide : plus long, un retard de chaque côté et le troisième en opposition
    // (à gauche, à l'envers à droite) ; il disparaît en mono.
    { { MS_Q16(17.9), MS_Q16(23.3), MS_Q16(28.1) }, MS_Q16(5.0), 780, 0, { 32, 0, 32 }, { 32, 45, -32 } },
};
#define FRISSON_CHZ 550
#define TIERS 0x55555555u           // un tiers de tour
#define RETARD_PAS (4 << 16)        // un retard ne bouge pas de plus de 4 trames par bloc
#define AMORCE 36                   // le plus long retard, en blocs (35 ms)

static void chorus_regler(effets_t *e)
{
    const chorus_type_t *t = &CHORUS[e->r.chorus.type];
    uint32_t chz = e->r.chorus.vitesse;
    e->chorus.pas[0] = pas_de(chz, e->boucle);
    e->chorus.pas[1] = pas_de(FRISSON_CHZ, e->boucle);
    if (e->boucle)
        chz = (uint32_t)effets_chorus_vitesse((int)chz, e->boucle);

    // La course : un sinus de course a et de vitesse f fait varier la hauteur
    // de 2π f a (en trames) / Fe.
    int32_t p = e->r.chorus.profondeur;
    int64_t bornee = (int64_t)t->vibrato * BUS_CHZ / ((int64_t)(chz ? chz : 1) * 6434);     // 6434 = 2π × 1024
    int32_t a = bornee < t->ampleur ? (int32_t)bornee : t->ampleur;
    e->chorus.ampleur = (int32_t)((int64_t)a * p / 100);
    e->chorus.frisson = (int32_t)((int64_t)t->frisson * p / 100);
    memcpy(e->chorus.base, t->base, sizeof(t->base));

    // MIX à puissance constante ; les trois retards ensemble, au niveau de ce
    // qui entre, quelle que soit la largeur.
    int32_t m = e->r.chorus.marche ? e->r.chorus.mix : 0;
    uint32_t quart = (uint32_t)m * ((1u << 30) / 100);
    int32_t sec = m == 100 ? 0 : (cosinus(quart) + (1 << 15)) >> 16;
    int32_t mouille = (sinus(quart) + (1 << 15)) >> 16;
    int32_t l = e->r.chorus.largeur, somme = 0;
    int32_t gd[6];
    for (int k = 0; k < 3; k++)
    {
        int32_t cote = t->cote[k] * l, milieu = t->milieu[k] * 100;     // sur 6 400
        gd[2 * k] = milieu + cote;
        gd[2 * k + 1] = milieu - cote;
        somme += (gd[2 * k] >> 2) * (gd[2 * k] >> 2) + (gd[2 * k + 1] >> 2) * (gd[2 * k + 1] >> 2);
    }
    int32_t norme = (int32_t)racine((uint32_t)somme / 2);               // sur 1 600
    e->chorus.vise[0] = sec;
    for (int k = 0; k < 6; k++)
        e->chorus.vise[1 + k] = (int32_t)((int64_t)gd[k] * mouille / (4 * (norme ? norme : 1)));
    e->chorus.pose = memcmp(e->chorus.gain, e->chorus.vise, sizeof(e->chorus.gain)) == 0;
}

// Où un retard doit être, d'après la phase.
static inline int32_t chorus_vise(const effets_t *e, int k)
{
    uint32_t tiers = (uint32_t)k * TIERS;
    int32_t v = e->chorus.base[k] + mulb(e->chorus.ampleur, houle((uint32_t)(e->chorus.phase[0] >> 32) + tiers)) * 4;
    if (e->chorus.frisson)
        v += mulb(e->chorus.frisson, houle((uint32_t)(e->chorus.phase[1] >> 32) + tiers)) * 4;
    return v;
}

// Un bloc de plus pour ce qui tourne : le bout de chaque retard au bout du
// bloc, le début et le pas de chacun.
static void chorus_tourner(effets_t *e, glisse_t r[3])
{
    e->chorus.phase[0] += e->chorus.pas[0] * BLOC;
    e->chorus.phase[1] += e->chorus.pas[1] * BLOC;
    for (int k = 0; k < 3; k++)
    {
        int32_t v = chorus_vise(e, k);
        int32_t vu = e->chorus.retard[k];
        v = vu + borner(v - vu, -RETARD_PAS, RETARD_PAS);
        r[k] = rejoindre(&e->chorus.retard[k], v, N_BLOC);
    }
}

// Une lecture de la ligne, entre deux échantillons a et b. D'une trame à la
// suivante elle avance presque toujours d'un échantillon : un seul à lire. La
// part entre les deux est en haut de f, sur 2^31 : quand elle en sort, d'un
// côté ou de l'autre, f devient négatif, et la lecture saute ou refait un
// échantillon.
static void chorus_lire(const int16_t *ligne, int32_t pos, glisse_t r, int32_t *vers)
{
    // La place de la première trame, sur 65 536, le retard déjà d'un pas plus loin.
    uint32_t q = ((uint32_t)(pos + EFF_CHORUS_LIGNE) << 16) - (uint32_t)r.v - (uint32_t)r.d;
    const int16_t *lu = ligne + ((q >> 16) & (EFF_CHORUS_LIGNE - 1));
    uint32_t f = (q & 0xFFFF) << 15;
    const uint32_t df = 0u - ((uint32_t)r.d << 15);
    int32_t a = *lu++;
    DEROULEE_4
    for (int i = 0; i < BLOC; i++)
    {
        int32_t b = *lu++;
        vers[i] = mulha((b - a) * 512, (int32_t)f, a * 256);
        a = b;
        f += df;
        if (RARE((int32_t)f < 0))
        {
            f ^= 0x80000000u;
            if ((int32_t)df >= 0)
                a = *lu++;
            else
                a = *(--lu - 1);
        }
    }
}

TOUJOURS void chorus_meler(const int glisse, travail_t *w, int32_t sec, int32_t a, int32_t b, int32_t c,
                           const int32_t pas[4])
{
    int32_t dsec = pas[0], da = pas[1], db = pas[2], dc = pas[3];
    int32_t *x = w->g;
    for (int i = 0; i < BLOC; i++, x++)
    {
        int32_t g = x[0], d = x[BLOC];
        meler_quatre(&g, &d, sec, x[2 * BLOC], a, x[3 * BLOC], b, x[4 * BLOC], c);
        x[0] = g * 4;
        x[BLOC] = d * 4;
        if (glisse)
        {
            sec += dsec;
            a += da;
            b += db;
            c += dc;
        }
    }
}

static A_PART void chorus_meler_glisse(effets_t *e, travail_t *w)
{
    glisse_t m[7];
    for (int k = 0; k < 7; k++)
        m[k] = glisser(&e->chorus.gain[k], e->chorus.vise[k], N_BLOC, 3);
    e->chorus.pose = memcmp(e->chorus.gain, e->chorus.vise, sizeof(e->chorus.gain)) == 0;
    int32_t pas[4] = { m[0].d, deux(m[1].d, m[2].d), deux(m[3].d, m[4].d), deux(m[5].d, m[6].d) };
    chorus_meler(1, w, m[0].v, deux(m[1].v, m[2].v), deux(m[3].v, m[4].v), deux(m[5].v, m[6].v), pas);
}

static void chorus_bloc(effets_t *e, travail_t *w)
{
    glisse_t r[3];
    chorus_tourner(e, r);

    int32_t pos = e->chorus.pos;
    int16_t *ecrit = e->retards + pos, *m = (int16_t *)(void *)w->t[0];
    DEROULEE_4
    for (int i = 0; i < BLOC; i++)
        m[i] = (int16_t)((w->g[i] + w->d[i]) >> 9);
    copier(ecrit, m, BLOC / 2);
    if (pos < EFF_CHORUS_GARDE)
        copier(ecrit + EFF_CHORUS_LIGNE, m, BLOC / 2);
    e->chorus.pos = (pos + BLOC) & (EFF_CHORUS_LIGNE - 1);
    if (e->chorus.amorce)       // il vient de s'allumer : rien à lire encore
    {
        e->chorus.amorce--;
        return;
    }
    for (int k = 0; k < 3; k++)
        chorus_lire(e->retards, pos, r[k], w->t[k]);

    if (e->chorus.pose)
    {
        const int32_t *g = e->chorus.gain;
        static const int32_t RIEN[4];
        chorus_meler(0, w, g[0], deux(g[1], g[2]), deux(g[3], g[4]), deux(g[5], g[6]), RIEN);
    }
    else
        chorus_meler_glisse(e, w);
}

// SPACE

typedef struct
{
    int16_t ligne[EFF_LIGNES];      // les huit retards à SIZE 100, en trames à demi-fréquence
    int16_t diff[EFF_DIFFUSEURS];   // les diffuseurs
    int32_t diffusion;              // leur gain, sur 32 768
    int32_t brassage;               // la vitesse du brassage, en centièmes de hertz
    int32_t course;                 // et sa course, de chaque côté : 2^16 fait un quart de tour
} space_type_t;

// Les lignes 0 à 3 s'entendent à gauche, 4 à 7 à droite : des courtes et des
// longues de chaque côté.
static const space_type_t SPACE[NB_SPACES] = {
    // Room : des murs proches, vite serrés.
    { { 331, 577, 733, 947, 409, 487, 661, 829 }, { 41, 67, 103, 113 }, 19000, 11, 6000 },
    // Hall : long, les échos se posent un à un avant de se fondre.
    { { 691, 1087, 1381, 1747, 823, 947, 1223, 1559 }, { 79, 113, 167, 181 }, 20000, 17, 8000 },
    // Plate : dense dès le début, comme une tôle.
    { { 487, 743, 941, 1187, 563, 647, 839, 1063 }, { 43, 71, 103, 127 }, 22300, 29, 6000 },
    // Cloud : très long, qui monte lentement et remue.
    { { 1103, 1489, 1741, 2003, 1229, 1361, 1607, 1877 }, { 149, 233, 379, 431 }, 23000, 43, 20000 },
};
// Chaque paire va et vient à sa vitesse, une sur deux à l'envers, autour d'un
// autre angle.
static const uint8_t BRASSAGE[EFF_PAIRES] = { 100, 131, 83, 157 };     // sur 100
static const uint32_t ANGLES[EFF_PAIRES] = { 0x15000000u, 0x4B000000u, 0x9F000000u, 0xD3000000u };

#define TOUR_BRASSAGE 4             // une paire refait ses gains tous les quatre calculs, chacune son tour
#define FONDU 4                     // une longueur change en quatre calculs (8 ms)
#define SPACE_LIGNE(e, k) ((e)->lignes + (k) * (EFF_LIGNE + DEMI))
#define SPACE_AVANCE(e) SPACE_LIGNE(e, EFF_LIGNES)
#define SPACE_DIFF(e, k) (SPACE_LIGNE(e, EFF_LIGNES + 1) + (k) * (EFF_DIFFUSEUR + DEMI))
#define PLEIN_2 (1 << 24)           // deux fois le plein
#define PERTE_60 167198054u         // log2(1000), sur 2^24 : 60 dB en bits

// Le nombre premier d'avant (des longueurs sans diviseur commun : leurs échos
// ne tombent pas ensemble).
static int32_t premier(int32_t n)
{
    for (n |= 1; n > 17; n -= 2)
    {
        int32_t d = 3;
        while (d * d <= n && n % d)
            d += 2;
        if (d * d > n)
            break;
    }
    return n;
}

// Des millisecondes en trames à demi-fréquence.
static int32_t demi_trames(int32_t ms)
{
    return (int32_t)(((uint64_t)ms * HORLOGE_BUS + 1000u * TOPS_PAR_TRAME) / (2000u * TOPS_PAR_TRAME));
}

static void space_regler(effets_t *e)
{
    const space_type_t *t = &SPACE[e->r.space.type];
    int32_t taille = 30 + (e->r.space.taille * 70 + 50) / 100;          // sur 100
    // Un calcul pour deux blocs met la réverbe en retard d'un bloc : PRE le rend.
    int32_t avance = demi_trames(e->r.space.avance) - MOITIE;
    e->space.avance.cible = (int16_t)(avance > 0 ? avance : 0);
    for (int k = 0; k < EFF_DIFFUSEURS; k++)
        e->space.diff[k].cible = t->diff[k];

    // −60 dB en DECAY : chaque ligne perd log2(1000) × longueur / durée (en
    // bits), sur 2^24.
    uint32_t duree = (uint32_t)demi_trames(e->r.space.duree);
    // DAMP : la durée des plus aigus, divisée par 1 (0) à 16 (100).
    int32_t rapport = (int32_t)puissance2(((int32_t)e->r.space.amorti << 24) / 25, 16) - 65536;     // moins 1, sur 65 536
    // Un diffuseur se renourrit aussi : il ne dure jamais plus de 40 % de DECAY
    // (sinon c'est lui qu'on entendrait finir).
    for (int k = 0; k < EFF_DIFFUSEURS; k++)
    {
        int32_t perte = (int32_t)(((uint64_t)(uint32_t)t->diff[k] * 5 / 2 * PERTE_60) / duree);
        int32_t c = (int32_t)puissance2(-perte, 15);
        e->space.vdiffusion[k] = c < t->diffusion ? c : t->diffusion;
    }
    uint32_t reste = 0;             // la moyenne de g², sur 2^30
    for (int k = 0; k < EFF_LIGNES; k++)
    {
        int32_t l = premier((t->ligne[k] * taille + 50) / 100);
        e->space.ligne[k].cible = (int16_t)l;
        int32_t perte = (int32_t)(((uint64_t)(uint32_t)l * PERTE_60 + duree / 2) / duree);
        e->space.vg[k] = (int32_t)(((uint64_t)puissance2(-perte, 30) * 23170 + (1 << 29)) >> 30);
        reste += puissance2(-2 * perte, 30) >> 3;
        // Un passe-bas d'un pôle b, de gain 1 en bas et (1 − b) / (1 + b) tout
        // en haut : ce qu'il faut pour que les aigus durent « rapport » fois
        // moins. Au-delà d'un demi, le pôle s'arrête : c'est déjà très mat.
        int64_t aigus = ((int64_t)perte * rapport) >> 16;
        uint32_t h = aigus > (20 << 24) ? 0 : puissance2(-(int32_t)aigus, 16);
        e->space.vb[k] = borner((int32_t)(((uint64_t)(65536 - h) << 16) / (65536 + h)), 0, 32767);
    }
    // Ce qui entre, pour que la réverbe d'un son tenu ait le niveau du son,
    // quelle que soit DECAY.
    e->space.ventree = borner((int32_t)racine((1u << 30) - reste), 0, 32767);
    e->space.pose = false;

    int32_t m = e->r.space.marche ? e->r.space.mix : 0;
    uint32_t quart = (uint32_t)m * ((1u << 30) / 100);
    e->space.vmix[0] = m == 100 ? 0 : (cosinus(quart) + (1 << 15)) >> 16;
    e->space.vmix[1] = (sinus(quart) + (1 << 15)) >> 16;

    e->space.course = t->course;
    for (int p = 0; p < EFF_PAIRES; p++)
    {
        uint64_t pas = pas_de((uint32_t)(t->brassage * BRASSAGE[p] + 50) / 100, e->boucle);
        e->space.pas[p] = p & 1 ? 0 - pas : pas;
    }
}

// Les quatre gains d'une paire de lignes, pour son angle : une rotation, et
// le gain de chaque ligne.
static void brasser_vers(const effets_t *e, int p, int32_t k[4])
{
    uint32_t angle = ANGLES[p] + (uint32_t)(houle((uint32_t)(e->space.phase[p] >> 32)) * e->space.course);
    int64_t c = cosinus(angle), s = sinus(angle);
    int32_t ga = e->space.g[2 * p], gb = e->space.g[2 * p + 1];
    k[0] = (int32_t)((ga * c) >> 22);
    k[1] = (int32_t)((ga * s) >> 22);
    k[2] = (int32_t)((-gb * s) >> 22);
    k[3] = (int32_t)((gb * c) >> 22);
}

// Le tour d'une paire : où elle en sera dans quatre calculs, et le chemin. Les
// gains ne dépendent que de l'angle, pas de ce qui précède : au bout d'une
// boucle, ce sont les mêmes.
static void brasser(effets_t *e, int p)
{
    for (int k = 2 * p; k < 2 * p + 2; k++)
    {
        int32_t dg = e->space.vg[k] - e->space.g[k], db = e->space.vb[k] - e->space.b[k];
        e->space.g[k] = dg > -8 && dg < 8 ? e->space.vg[k] : e->space.g[k] + dg / 4;
        e->space.b[k] = db > -64 && db < 64 ? e->space.vb[k] : e->space.b[k] + db / 4;
    }
    e->space.phase[p] += e->space.pas[p] * (TOUR_BRASSAGE * 2 * BLOC);
    int32_t vise[4];
    brasser_vers(e, p, vise);
    for (int i = 0; i < 4; i++)
        e->space.dbrasse[p][i] = (vise[i] - e->space.brasse[p][i]) / TOUR_BRASSAGE;
}

// Pendant un fondu entre deux longueurs : le mélange des deux lectures.
static A_PART const int32_t *lire_fondu(const int32_t *ligne, uint32_t masque, uint32_t pos, eff_retard_t *r,
                                         int32_t *tmp)
{
    if (r->longueur == r->vers)
    {
        r->vers = r->cible;
        r->fondu = 0;
    }
    const int32_t *a = ligne + ((pos - (uint32_t)r->longueur) & masque);
    const int32_t *b = ligne + ((pos - (uint32_t)r->vers) & masque);
    int32_t part = r->fondu * DEMI * (16384 / (FONDU * DEMI));
    for (int i = 0; i < DEMI; i++)
    {
        part += 16384 / (FONDU * DEMI);
        tmp[i] = a[i] + mulb(b[i] - a[i], part) * 4;
    }
    if (++r->fondu == FONDU)
        r->longueur = r->vers;
    return tmp;
}

// DEMI échantillons, « longueur » en arrière : là où ils sont dans la ligne,
// ou, si la longueur change, leur mélange dans tmp.
TOUJOURS const int32_t *lire(const int32_t *ligne, uint32_t masque, uint32_t pos, eff_retard_t *r, int32_t *tmp)
{
    if (RARE(r->longueur != r->cible || r->longueur != r->vers))
        return lire_fondu(ligne, masque, pos, r, tmp);
    return ligne + ((pos - (uint32_t)r->longueur) & masque);
}

// La ligne garde après sa fin une copie de son début : une lecture de DEMI
// échantillons ne fait jamais le tour.
TOUJOURS void ecrire(int32_t *ligne, uint32_t longueur, uint32_t pos, const int32_t *x)
{
    copier(ligne + pos, x, DEMI);
    if (RARE(!pos))
        copier(ligne + longueur, x, DEMI);
}

// Le demi-bande : deux branches de passe-tout, y = x1 + c (x − y1). −47 dB
// au-delà de 9,5 kHz, plat jusqu'à 6,9.
#define DB_A0 4922                  // 0,1502 sur 32 768
#define DB_B 15499                  // 0,4730
#define DB_A1 26733                 // 0,8158

// La gauche et la droite ensemble, à demi-fréquence et à leur niveau (n).
static void moitie(const travail_t *w, int32_t *u, int32_t z[5], glisse_t n)
{
    int32_t xa = z[0], a1 = z[1], a2 = z[2], xb = z[3], b1 = z[4];
    const int32_t ca = deux(DB_A0, DB_A1), cb = DB_B;
    const int32_t *x = w->g;
    for (int i = 0; i < MOITIE; i++, x += 2)
    {
        int32_t s0 = x[0] + x[BLOC], s1 = x[1] + x[BLOC + 1];
        int32_t a = xa + mulb(s1 - a1, ca) * 2;
        int32_t aa = a1 + mulh(a - a2, ca) * 2;
        int32_t b = xb + mulb(s0 - b1, cb) * 2;
        xa = s1;
        a1 = a;
        a2 = aa;
        xb = s0;
        b1 = b;
        u[i] = mulb(aa + b, n.v) >> 1;
        n.v += n.d;
    }
    z[0] = xa;
    z[1] = a1;
    z[2] = a2;
    z[3] = xb;
    z[4] = b1;
}

// L'inverse, et MIX : un côté de la réverbe revient à la fréquence du son et
// s'y mêle. « mix » : le son en bas, la réverbe en haut.
TOUJOURS void doubler(const int glisse, const int32_t *y, int32_t *x, int32_t z[4], int32_t mix, int32_t dmix)
{
    int32_t x1 = z[0], a1 = z[1], a2 = z[2], b1 = z[3];
    const int32_t ca = deux(DB_A0, DB_A1), cb = DB_B;
    for (const int32_t *fin = y + MOITIE; y != fin; y++, x += 2)
    {
        int32_t v = borner(*y, -PLEIN_2, PLEIN_2);
        int32_t a = x1 + mulb(v - a1, ca) * 2;
        int32_t aa = a1 + mulh(a - a2, ca) * 2;
        int32_t b = x1 + mulb(v - b1, cb) * 2;
        x1 = v;
        a1 = a;
        a2 = aa;
        b1 = b;
        int32_t s0 = x[0], s1 = x[1];
        meler_deux(&s0, &s1, aa, b, mix);
        x[0] = s0 * 4;
        x[1] = s1 * 4;
        if (glisse)
            mix += dmix;
    }
    z[0] = x1;
    z[1] = a1;
    z[2] = a2;
    z[3] = b1;
}

// Un diffuseur : un passe-tout de Schroeder. Il rend ce qui entre en une
// grappe d'échos serrés, sans changer le timbre. « garde » reçoit ce qui va
// dans sa ligne ; « c », les gains de deux diffuseurs.
TOUJOURS int32_t passe_tout(const int haut, int32_t x, int32_t d, int32_t c, int32_t *garde)
{
    int32_t v = x + (haut ? mulh(d, c) : mulb(d, c)) * 2;
    *garde = v;
    return d - (haut ? mulh(v, c) : mulb(v, c)) * 2;
}

// Deux diffuseurs : l'un après l'autre (x dans x), ou chacun de son côté
// (x dans y et dans y + DEMI).
TOUJOURS void diffuser(const int suite, const int32_t *x, const int32_t *la, const int32_t *lb, int32_t *y,
                       int32_t *garde, int32_t c, int32_t dc)
{
    DEROULEE
    for (int i = 0; i < DEMI; i++)
    {
        int32_t v = x[i];
        int32_t a = passe_tout(0, v, la[i], c, &garde[i]);
        int32_t b = passe_tout(1, suite ? a : v, lb[i], c, &garde[i + DEMI]);
        if (suite)
            y[i] = b;
        else
        {
            y[i] = a;
            y[i + DEMI] = b;
        }
        c += dc;
    }
}

// Deux lignes : l'amorti de chacune, puis la rotation et leurs gains, en rampe
// (un pas tous les deux échantillons : l'arrondi du pas y est deux fois plus fin).
static void paire(const int32_t *la, const int32_t *lb, int32_t *y, int32_t lp[2], int32_t b, const int32_t k[2],
                  const int32_t dk[2])
{
    int32_t pa = lp[0], pb = lp[1], k0 = k[0], k1 = k[1], dk0 = dk[0], dk1 = dk[1];
    for (int i = 0; i < DEMI; i += 2)
    {
        int32_t xa = la[i], xb = lb[i], ya, yb;
        pa = mulba(pa - xa, b, xa);
        pb = mulha(pb - xb, b, xb);
        tourner_deux(&ya, &yb, pa, pb, k0, k1);
        y[i] = ya;
        y[i + DEMI] = yb;
        xa = la[i + 1];
        xb = lb[i + 1];
        pa = mulba(pa - xa, b, xa);
        pb = mulha(pb - xb, b, xb);
        tourner_deux(&ya, &yb, pa, pb, k0, k1);
        y[i + 1] = ya;
        y[i + 1 + DEMI] = yb;
        k0 += dk0;
        k1 += dk1;
    }
    lp[0] = pa;
    lp[1] = pb;
}

// La matrice de Hadamard, sur place : colonnes 0 à 7, les lignes ; 8 et 9, ce
// qui entre à gauche et à droite, puis ce qu'on y entend. L'entrée se pose sur
// une ligne de chaque côté : la matrice la donne à toutes, et on l'entend
// aussitôt (les premiers échos, avant que la première ligne ne rende).
static void hadamard(int32_t *t)
{
    for (int32_t *fin = t + DEMI; t != fin; t++)
    {
        int32_t a0 = t[0] + t[8 * DEMI], a1 = t[1 * DEMI], a2 = t[2 * DEMI], a3 = t[3 * DEMI];
        int32_t s0 = a0 + a1, d0 = a0 - a1, s1 = a2 + a3, d1 = a2 - a3;
        int32_t p0 = s0 + s1, p1 = d0 + d1, p2 = s0 - s1, p3 = d0 - d1;
        t[8 * DEMI] = p0;
        int32_t a4 = t[4 * DEMI] + t[9 * DEMI], a5 = t[5 * DEMI], a6 = t[6 * DEMI], a7 = t[7 * DEMI];
        int32_t s2 = a4 + a5, d2 = a4 - a5, s3 = a6 + a7, d3 = a6 - a7;
        int32_t q0 = s2 + s3, q1 = d2 + d3, q2 = s2 - s3, q3 = d2 - d3;
        t[9 * DEMI] = q0;
        t[0] = p0 + q0 + 8;             // 8 : ce que seize produits arrondis vers le bas ont pris
        t[4 * DEMI] = p0 - q0;
        t[1 * DEMI] = p1 + q1;
        t[5 * DEMI] = p1 - q1;
        t[2 * DEMI] = p2 + q2;
        t[6 * DEMI] = p2 - q2;
        t[3 * DEMI] = p3 + q3;
        t[7 * DEMI] = p3 - q3;
    }
}

static A_PART void diffuseurs_glisser(effets_t *e, int32_t c[2], int32_t dc[2])
{
    bool pose = e->space.entree == e->space.ventree;
    glisse_t g[EFF_DIFFUSEURS];
    for (int k = 0; k < EFF_DIFFUSEURS; k++)
    {
        g[k] = glisser(&e->space.diffusion[k], e->space.vdiffusion[k], N_DEMI, 3);
        pose = pose && e->space.diffusion[k] == e->space.vdiffusion[k];
    }
    for (int k = 0; k < 2; k++)
    {
        c[k] = deux(g[2 * k].v, g[2 * k + 1].v);
        dc[k] = deux(g[2 * k].d, g[2 * k + 1].d);
    }
    e->space.pose = pose;
}

// La réverbe elle-même, DEMI échantillons : de la ligne de PRE à la gauche et
// à la droite, dans les colonnes 8 et 9 de t.
static void space_calculer(effets_t *e, int32_t t[EFF_LIGNES + 2][DEMI])
{
    int32_t tmp[2][DEMI], garde[2][DEMI], *u = t[0];
    uint32_t pos = (uint32_t)e->space.pos, posd = pos & (EFF_DIFFUSEUR - 1);
    brasser(e, (int)(e->blocs / 2 % TOUR_BRASSAGE));

    // Les diffuseurs : deux pour tout le monde, puis un de chaque côté.
    const int32_t *x = lire(SPACE_AVANCE(e), EFF_LIGNE - 1, pos, &e->space.avance, u);
    int32_t c[2] = { deux(e->space.diffusion[0], e->space.diffusion[1]), deux(e->space.diffusion[2], e->space.diffusion[3]) };
    int32_t dc[2] = { 0, 0 };
    if (RARE(!e->space.pose))
        diffuseurs_glisser(e, c, dc);
    for (int k = 0; k < EFF_DIFFUSEURS; k += 2)
    {
        const int32_t *la = lire(SPACE_DIFF(e, k), EFF_DIFFUSEUR - 1, posd, &e->space.diff[k], tmp[0]);
        const int32_t *lb = lire(SPACE_DIFF(e, k + 1), EFF_DIFFUSEUR - 1, posd, &e->space.diff[k + 1], tmp[1]);
        if (k == 0)
            diffuser(1, x, la, lb, u, garde[0], c[0], dc[0]);
        else
            diffuser(0, u, la, lb, t[EFF_LIGNES], garde[0], c[1], dc[1]);
        ecrire(SPACE_DIFF(e, k), EFF_DIFFUSEUR, posd, garde[0]);
        ecrire(SPACE_DIFF(e, k + 1), EFF_DIFFUSEUR, posd, garde[1]);
    }

    // Les huit lignes, deux par deux.
    for (int p = 0; p < EFF_PAIRES; p++)
    {
        // Les gains au début du calcul, et leur pas jusqu'à ceux du suivant.
        int32_t v[4], d[4];
        for (int i = 0; i < 4; i++)
        {
            int32_t ici = e->space.brasse[p][i], pas = e->space.dbrasse[p][i];
            e->space.brasse[p][i] = ici + pas;
            v[i] = ici >> 8;
            d[i] = (pas + (1 << (N_DEMI + 6))) >> (N_DEMI + 7);     // pour deux échantillons
        }
        const int32_t k[2] = { deux(v[0], v[1]), deux(v[2], v[3]) }, dk[2] = { deux(d[0], d[1]), deux(d[2], d[3]) };
        const int32_t *la = lire(SPACE_LIGNE(e, 2 * p), EFF_LIGNE - 1, pos, &e->space.ligne[2 * p], tmp[0]);
        const int32_t *lb = lire(SPACE_LIGNE(e, 2 * p + 1), EFF_LIGNE - 1, pos, &e->space.ligne[2 * p + 1], tmp[1]);
        paire(la, lb, t[2 * p], &e->space.lp[2 * p], deux(e->space.b[2 * p], e->space.b[2 * p + 1]), k, dk);
    }
    hadamard(t[0]);
}

// Ce que rend la matrice, dans ses lignes : les quatre premières ou les quatre
// autres.
static void space_ecrire(effets_t *e, int32_t t[EFF_LIGNES + 2][DEMI], int k)
{
    uint32_t pos = (uint32_t)e->space.pos;
    for (int fin = k + EFF_LIGNES / 2; k < fin; k++)
        ecrire(SPACE_LIGNE(e, k), EFF_LIGNE, pos, t[k]);
}

static A_PART void space_meler_glisse(effets_t *e, travail_t *w, const int32_t *g, const int32_t *d)
{
    glisse_t s = glisser(&e->space.mix[0], e->space.vmix[0], N_DEMI - 1, 4);
    glisse_t m = glisser(&e->space.mix[1], e->space.vmix[1], N_DEMI - 1, 4);
    int32_t mix = deux(s.v, m.v), dmix = deux(s.d, m.d);
    doubler(1, g, w->g, e->space.plein[0], mix, dmix);
    doubler(1, d, w->d, e->space.plein[1], mix, dmix);
}

// Un bloc du son. Deux font un calcul : le pair pose son entrée dans la ligne
// de PRE et prend la fin de ce qu'a rendu le calcul d'avant ; l'impair pose la
// sienne, calcule, et prend le début.
static void space_bloc(effets_t *e, travail_t *w)
{
    int32_t t[EFF_LIGNES + 2][DEMI];
    int impair = (int)(e->blocs & 1);
    uint32_t pos = (uint32_t)(e->space.pos + impair * MOITIE);
    glisse_t n = { e->space.entree, 0 };
    if (RARE(!e->space.pose))
        n = glisser(&e->space.entree, e->space.ventree, N_DEMI - 1, 4);
    moitie(w, t[0], e->space.demi, n);
    copier(SPACE_AVANCE(e) + pos, t[0], MOITIE);
    if (pos < DEMI)
        copier(SPACE_AVANCE(e) + EFF_LIGNE + pos, t[0], MOITIE);

    const int32_t *g = e->space.rendu[0], *d = e->space.rendu[1];
    if (impair)
    {
        space_calculer(e, t);
        g = t[EFF_LIGNES];
        d = t[EFF_LIGNES + 1];
        copier(e->space.rendu[0], g + MOITIE, MOITIE);
        copier(e->space.rendu[1], d + MOITIE, MOITIE);
    }

    // Les lignes s'écrivent en deux fois, entre les calculs : la mémoire
    // principale finit de prendre les unes pendant que l'autre étape avance.
    if (impair)
        space_ecrire(e, t, 0);
    bool glisse = e->space.mix[0] != e->space.vmix[0] || e->space.mix[1] != e->space.vmix[1];
    int32_t mix = deux(e->space.mix[0], e->space.mix[1]);
    if (RARE(glisse))
        space_meler_glisse(e, w, g, d);
    else
        doubler(0, g, w->g, e->space.plein[0], mix, 0);
    if (impair)
    {
        space_ecrire(e, t, EFF_LIGNES / 2);
        e->space.pos = (e->space.pos + DEMI) & (EFF_LIGNE - 1);
    }
    if (!glisse)
        doubler(0, d, w->d, e->space.plein[1], mix, 0);
}

// TONE

enum { EQ_GRAVE, EQ_MILIEU, EQ_HZ, EQ_AIGU, EQ_GRAIN, EQ_NIVEAU, NB_EQ };
// Les coefficients, deux par mot dans la boucle.
enum { K_A1, K_A2, K_G, K_CLOCHE, K_BAS, K_GRAVE, K_HAUT, K_AIGU, NB_K };

#define TAN_GRAVE 257690            // tan(π f / Fe) sur 2^24, au milieu du plateau de LOW : 160 Hz
#define TAN_AIGU 9146828            // et de celui de HIGH : 5 200 Hz
#define CLOCHE_1_Q 75328            // 1 / 0,87 sur 65 536 : la cloche couvre une octave et demie
#define LOG2_A 1393318              // log2(10) / 40 sur 2^24 : A = 10^(dB / 40), par décibel

static void tone_regler(effets_t *e)
{
    int32_t *v = e->tone.vise;
    bool m = e->r.tone.marche;
    v[EQ_GRAVE] = m ? e->r.tone.grave * 65536 : 0;
    v[EQ_MILIEU] = m ? e->r.tone.milieu * 65536 : 0;
    v[EQ_AIGU] = m ? e->r.tone.aigu * 65536 : 0;
    v[EQ_HZ] = logarithme2(e->r.tone.milieu_hz);
    v[EQ_GRAIN] = m ? e->r.tone.grain * 65536 : 0;
    v[EQ_NIVEAU] = (m && e->r.tone.niveau == TONE_AUTO ? e->r.tone.gain_auto : TONE_GAIN_UN) * 256;
    if (memcmp(v, e->tone.vu, sizeof(e->tone.vu)) != 0)
        e->tone.pose = false;
}

// Les coefficients de ce qu'on entend (vu). Pour la cloche, g = tan(π f / Fe)
// = S / C, d'où a1 = 1 / (1 + g (g + k)) = C² / (1 + k S C), a2 = g a1.
static void tone_coefficients(const int32_t *vu, int32_t k[NB_K])
{
    // La cloche : (s² + s A / Q + 1) / (s² + s / (A Q) + 1), soit
    // 1 + (A² − 1) / (A Q) × le passe-bande.
    int32_t la = (int32_t)(((int64_t)vu[EQ_MILIEU] * LOG2_A) >> 16);
    int64_t un_a = puissance2(-la, 16), a = puissance2(la, 16);
    uint32_t phase = (uint32_t)(((uint64_t)phase_de(1) * puissance2(vu[EQ_HZ] * 256, 8)) >> 8);
    int64_t s = sinus(phase), c = cosinus(phase);
    int64_t sc = (s * c) >> 30;
    int64_t den = (1 << 30) + ((sc * ((un_a * CLOCHE_1_Q) >> 16)) >> 16);
    k[K_A1] = borner((int)((((c * c) >> 30) << 15) / den), 0, 32767);
    k[K_A2] = borner((int)((sc << 15) / den), 0, 32767);
    k[K_G] = borner((int)((s << 15) / c), 0, 32767);
    k[K_CLOCHE] = (int32_t)(((a - un_a) * CLOCHE_1_Q) >> 18);           // sur 16 384

    // Les plateaux : g / (1 + g), g = tan(π × 160 / Fe) / A pour LOW, soit
    // 1 + (A² − 1) × un passe-bas ; g = tan(π × 5 200 / Fe) × A pour HIGH,
    // 1 + (A² − 1) × un passe-haut.
    la = (int32_t)(((int64_t)vu[EQ_GRAVE] * LOG2_A) >> 16);
    int64_t g = ((int64_t)TAN_GRAVE * puissance2(-la, 16)) >> 16;
    k[K_BAS] = (int32_t)((g << 18) / ((1 << 24) + g));                  // sur 2^18
    k[K_GRAVE] = (int32_t)puissance2(2 * la, 13) - 8192;                // sur 8 192
    la = (int32_t)(((int64_t)vu[EQ_AIGU] * LOG2_A) >> 16);
    g = ((int64_t)TAN_AIGU * puissance2(la, 16)) >> 16;
    k[K_HAUT] = (int32_t)((g << 15) / ((1 << 24) + g));                 // sur 32 768
    k[K_AIGU] = (int32_t)puissance2(2 * la, 13) - 8192;
}

// Le grain : le son monte de « avant », passe dans la courbe (rendre), et
// redescend de « après », avec le niveau. DRIVE monte « avant » de 1/4 à 6 ;
// « après » garde à son niveau un son d'usine moyen (une crête à 0,16). Les
// deux sur 2^28 : la boucle n'en prend que le haut du mot, le reste sert à
// glisser finement.
static void grain_gains(int32_t grain, int32_t niveau, int32_t *avant, int32_t *apres)
{
    int32_t n = niveau >> 8;
    if (!grain)
    {
        *avant = 0;
        *apres = n * 65536;
        return;
    }
    int32_t p = (int32_t)puissance2((int32_t)(((int64_t)grain * 769233) >> 16), 10);    // de 1 024 à 24 576
    int32_t u = (p * 655) >> 12;                                        // 0,16 p, sur 4 096
    int32_t den = 6144 - ((((u * u) >> 12) * 1536) >> 12);              // 1,5 − 0,375 u²
    int64_t g = ((int64_t)1 << 36) / ((int64_t)p * den);
    *avant = p * 65536;
    *apres = borner((int)((g * n) >> 12), 0, 32767) * 65536;
}

static void tone_glisser(effets_t *e, glisse_t k[NB_K], glisse_t *avant, glisse_t *apres)
{
    // Un seizième du chemin par bloc ; le reste d'un coup quand il ne s'entend plus.
    static const int32_t FINI[NB_EQ] = { 1300, 1300, 200, 1300, 6500, 1000 };
    bool pose = true;
    int32_t niveau = e->tone.vu[EQ_NIVEAU];
    for (int i = 0; i < NB_EQ; i++)
    {
        int32_t ecart = e->tone.vise[i] - e->tone.vu[i];
        e->tone.vu[i] = ecart > -FINI[i] && ecart < FINI[i] ? e->tone.vise[i] : e->tone.vu[i] + ecart / 16;
        pose = pose && !ecart;
    }
    int32_t vise[NB_K], a, b;
    tone_coefficients(e->tone.vu, vise);
    for (int i = 0; i < NB_K; i++)
    {
        k[i] = rejoindre(&e->tone.k[i], vise[i], N_BLOC);
        pose = pose && e->tone.k[i] == vise[i];
    }
    grain_gains(e->tone.vu[EQ_GRAIN], e->tone.vu[EQ_NIVEAU], &a, &b);
    // Le grain commence ou finit : ses deux gains changent ensemble, d'un coup
    // (à peine, il ne s'entend pas) ; le niveau, lui, part d'où il en était.
    if (!a != !e->tone.avant)
        grain_gains(e->tone.vu[EQ_GRAIN], niveau, &e->tone.avant, &e->tone.apres);
    *avant = (glisse_t){ e->tone.avant, (a - e->tone.avant) / BLOC };
    *apres = (glisse_t){ e->tone.apres, (b - e->tone.apres) / BLOC };
    e->tone.avant = a;
    e->tone.apres = b;
    e->tone.pose = pose;
}

TOUJOURS void egaliser(const int glisse, int32_t *p, int32_t z[4], const int32_t k[4], const int32_t dk[4])
{
    int32_t k0 = k[0], k1 = k[1], k2 = k[2], k3 = k[3];
    int32_t ic1 = z[0], ic2 = z[1], bas = z[2], haut = z[3];
    DEROULEE
    for (int i = 0; i < BLOC; i++, p++)
    {
        int32_t x = *p;
        // La cloche, trois bits plus fins (dans le grave, un arrondi s'ajoute
        // au suivant pendant des centaines d'échantillons).
        int32_t v = x * 8 - ic2;
        v = mulha(v, k0, mulb(ic1, k0));            // la moitié du passe-bande
        ic2 += mulb(v, k1) * 8;
        ic1 = v * 4 - ic1;
        x = mulha(v, k1, x);
        // LOW, deux bits plus fins
        v = mulb(x - (bas >> 2), k2);
        bas += v;
        x += mulh(bas, k2) * 2;
        bas += v;
        // HIGH
        int32_t h = x - haut;
        v = mulb(h, k3);
        h -= v * 2;
        haut += v * 4;
        x += mulh(h, k3) * 8;
        *p = x;
        if (glisse)
        {
            k0 += dk[0];
            k1 += dk[1];
            k2 += dk[2];
            k3 += dk[3];
        }
    }
    z[0] = ic1;
    z[1] = ic2;
    z[2] = bas;
    z[3] = haut;
}

// La sortie

// Le plafond : tel quel jusqu'aux trois quarts, puis une parabole jusqu'au
// plein (celui du synthé est une hyperbole, qui divise).
static A_PART int32_t plafond(int32_t n)
{
    int32_t a = n < 0 ? -n : n;
    a = a > 24576 + 16383 ? 16383 : a - 24576;
    a = 24576 + a - ((a * a) >> 15);
    a = a > 32767 ? 32767 : a;
    return n < 0 ? -a : a;
}

// Un échantillon de la chaîne en 16 bits, arrondi : le grain entre ses deux
// gains, ou le niveau seul (apres).
TOUJOURS int32_t rendre(const int grain, int32_t x, int32_t avant, int32_t apres)
{
    if (grain)
    {
        // y = u (3 − u²) / 2, u borné à ±1 : la courbe arrive à plat au
        // plafond, et ne fait que des harmoniques 3.
        int32_t u = mulh(x, avant);                 // 1 vaut 2^19
        u = borner(u, -524287, 524287);
        int32_t q = u >> 4;
        q = 24576 - (((int16_t)q * (int16_t)q) >> 17);
        x = mulb(u * 64, q);
    }
    int32_t n = mulha(x, apres, 8) >> 4;
    if (RARE((uint32_t)(n + 24576) > 49152))
        n = plafond(n);
    return n;
}

TOUJOURS void sortir(const int glisse, const int grain, const travail_t *w, int16_t *bloc, glisse_t avant,
                     glisse_t apres)
{
    for (const int32_t *x = w->g, *fin = w->g + BLOC; x != fin; x++, bloc += 2)
    {
        bloc[0] = (int16_t)rendre(grain, x[0], avant.v, apres.v);
        bloc[1] = (int16_t)rendre(grain, x[BLOC], avant.v, apres.v);
        if (glisse)
        {
            avant.v += avant.d;
            apres.v += apres.d;
        }
    }
}

static A_PART void tone_bloc_glisse(effets_t *e, travail_t *w, int16_t *bloc)
{
    glisse_t k[NB_K], a, b;
    tone_glisser(e, k, &a, &b);
    int32_t kk[4], dk[4];
    for (int i = 0; i < 4; i++)
    {
        kk[i] = deux(k[2 * i].v, k[2 * i + 1].v);
        dk[i] = deux(k[2 * i].d, k[2 * i + 1].d);
    }
    egaliser(1, w->g, e->tone.etat[0], kk, dk);
    egaliser(1, w->d, e->tone.etat[1], kk, dk);
    if (e->tone.avant)
        sortir(1, 1, w, bloc, a, b);
    else
        sortir(1, 0, w, bloc, a, b);
}

static void tone_bloc(effets_t *e, travail_t *w, int16_t *bloc)
{
    if (RARE(!e->tone.pose))
    {
        tone_bloc_glisse(e, w, bloc);
        return;
    }
    const int32_t *k = e->tone.k;
    int32_t kk[4] = { deux(k[0], k[1]), deux(k[2], k[3]), deux(k[4], k[5]), deux(k[6], k[7]) };
    egaliser(0, w->g, e->tone.etat[0], kk, kk);
    egaliser(0, w->d, e->tone.etat[1], kk, kk);
    glisse_t a = { e->tone.avant, 0 }, b = { e->tone.apres, 0 };
    if (e->tone.avant)
        sortir(0, 1, w, bloc, a, b);
    else
        sortir(0, 0, w, bloc, a, b);
}

// L'ensemble

// Le silence : rien n'entre et rien ne sort depuis plus longtemps que ce que
// peuvent garder PRE, les diffuseurs et la plus longue ligne.
#define CALME ((2 * (2 * EFF_LIGNE + EFF_DIFFUSEURS * EFF_DIFFUSEUR) + BLOC) / BLOC * BLOC)

static uint8_t borner8(int v, int hi)
{
    return (uint8_t)borner(v, 0, hi);
}

// Chaque réglage à sa valeur, tout de suite : personne n'entend.

static void chorus_poser(effets_t *e)
{
    for (int k = 0; k < 3; k++)
        e->chorus.retard[k] = chorus_vise(e, k);
}

static void chorus_gains_poser(effets_t *e)
{
    memcpy(e->chorus.gain, e->chorus.vise, sizeof(e->chorus.gain));
    e->chorus.pose = true;
}

static void retard_poser(eff_retard_t *r)
{
    r->longueur = r->vers = r->cible;       // d'un coup
    r->fondu = 0;
}

static void space_poser(effets_t *e)
{
    retard_poser(&e->space.avance);
    for (int k = 0; k < EFF_DIFFUSEURS; k++)
        retard_poser(&e->space.diff[k]);
    for (int k = 0; k < EFF_LIGNES; k++)
        retard_poser(&e->space.ligne[k]);
    memcpy(e->space.g, e->space.vg, sizeof(e->space.g));
    memcpy(e->space.b, e->space.vb, sizeof(e->space.b));
    e->space.entree = e->space.ventree;
    memcpy(e->space.diffusion, e->space.vdiffusion, sizeof(e->space.diffusion));
    memset(e->space.dbrasse, 0, sizeof(e->space.dbrasse));
    for (int p = 0; p < EFF_PAIRES; p++)
        brasser_vers(e, p, e->space.brasse[p]);
}

// Ce que la réverbe garde hors de ses lignes.
static void space_oublier(effets_t *e)
{
    memset(e->space.lp, 0, sizeof(e->space.lp));
    memset(e->space.demi, 0, sizeof(e->space.demi));
    memset(e->space.plein, 0, sizeof(e->space.plein));
    memset(e->space.rendu, 0, sizeof(e->space.rendu));
}

static void tone_poser(effets_t *e)
{
    memcpy(e->tone.vu, e->tone.vise, sizeof(e->tone.vu));
    tone_coefficients(e->tone.vu, e->tone.k);
    grain_gains(e->tone.vu[EQ_GRAIN], e->tone.vu[EQ_NIVEAU], &e->tone.avant, &e->tone.apres);
    e->tone.pose = true;
}

void effets_regler(effets_t *e, const effets_reglages_t *r)
{
    effets_reglages_t avant = e->r, *n = &e->r;
    *n = *r;
    n->chorus.marche = r->chorus.marche != 0;
    n->space.marche = r->space.marche != 0;
    n->tone.marche = r->tone.marche != 0;
    n->chorus.type = borner8(r->chorus.type, NB_CHORUS - 1);
    n->chorus.profondeur = borner8(r->chorus.profondeur, 100);
    n->chorus.largeur = borner8(r->chorus.largeur, 100);
    n->chorus.mix = borner8(r->chorus.mix, 100);
    n->chorus.vitesse = (uint16_t)borner(r->chorus.vitesse, CHORUS_CHZ_MIN, CHORUS_CHZ_MAX);
    n->space.type = borner8(r->space.type, NB_SPACES - 1);
    n->space.taille = borner8(r->space.taille, 100);
    n->space.amorti = borner8(r->space.amorti, 100);
    n->space.avance = borner8(r->space.avance, SPACE_AVANCE_MAX);
    n->space.mix = borner8(r->space.mix, 100);
    n->space.duree = (uint16_t)borner(r->space.duree, SPACE_MS_MIN, SPACE_MS_MAX);
    n->tone.grave = (int8_t)borner(r->tone.grave, -TONE_DB_MAX, TONE_DB_MAX);
    n->tone.milieu = (int8_t)borner(r->tone.milieu, -TONE_DB_MAX, TONE_DB_MAX);
    n->tone.aigu = (int8_t)borner(r->tone.aigu, -TONE_DB_MAX, TONE_DB_MAX);
    n->tone.grain = borner8(r->tone.grain, 100);
    n->tone.niveau = borner8(r->tone.niveau, NB_TONE_NIVEAUX - 1);
    n->tone.milieu_hz = (uint16_t)borner(r->tone.milieu_hz, TONE_HZ_MIN, TONE_HZ_MAX);
    n->tone.gain_auto = (uint16_t)borner(r->tone.gain_auto, 0, 32767);
    // Seul le module qui change refait ses calculs (un octet de remplissage
    // différent les referait pour rien, sans dommage).
    if (memcmp(&n->chorus, &avant.chorus, sizeof(n->chorus)))
        chorus_regler(e);
    if (memcmp(&n->space, &avant.space, sizeof(n->space)))
        space_regler(e);
    if (memcmp(&n->tone, &avant.tone, sizeof(n->tone)))
        tone_regler(e);
}

void effets_boucle(effets_t *e, uint32_t trames)
{
    if (trames == e->boucle)
        return;
    e->boucle = trames;
    chorus_regler(e);
    space_regler(e);
}

void effets_vider(effets_t *e)
{
    effets_reglages_t r = e->r;
    uint32_t boucle = e->boucle;
    memset(e, 0, sizeof(*e));
    e->r = r;
    e->boucle = boucle;
    chorus_regler(e);
    space_regler(e);
    tone_regler(e);
    e->chorus_joue = r.chorus.marche;
    e->space_joue = r.space.marche;
    e->tone_joue = r.tone.marche;
    memcpy(e->space.mix, e->space.vmix, sizeof(e->space.mix));
    chorus_poser(e);
    chorus_gains_poser(e);
    space_poser(e);
    tone_poser(e);
}

void effets_init(effets_t *e)
{
    static const effets_reglages_t DEPART = {
        .chorus = { .type = CHORUS_RICH, .vitesse = 50, .profondeur = 40, .largeur = 100, .mix = 35 },
        .space = { .type = SPACE_HALL, .taille = 60, .duree = 3200, .amorti = 40, .avance = 20, .mix = 30 },
        .tone = { .milieu_hz = 800, .niveau = TONE_AUTO, .gain_auto = TONE_GAIN_UN },
    };
    e->r = DEPART;
    e->boucle = 0;
    effets_vider(e);
}

// Allumer et éteindre. Un effet qu'on éteint joue jusqu'à ce que MIX (ou ses
// réglages) l'ait fait disparaître, puis sa mémoire se vide par tranches ; on
// ne le rallume qu'une fois vide (21 ms au plus).

static A_PART bool chorus_changer(effets_t *e)
{
    if (!e->chorus_joue)
    {
        if (e->chorus.vide)
            vider_tranche(e->retards, &e->chorus.vide);
        else if (e->r.chorus.marche)
        {
            e->chorus_joue = true;
            chorus_poser(e);
            memset(e->chorus.gain, 0, sizeof(e->chorus.gain));
            e->chorus.gain[0] = 16384;
            e->chorus.pose = false;
            e->chorus.amorce = AMORCE;
        }
    }
    else if (!e->r.chorus.marche && (e->chorus.amorce || e->chorus.pose))
    {
        e->chorus_joue = false;
        e->chorus.vide = sizeof(e->retards);
    }
    return e->chorus_joue;
}

static A_PART bool space_changer(effets_t *e)
{
    if (!e->space_joue)
    {
        if (e->space.vide)
            vider_tranche(e->lignes, &e->space.vide);
        else if (e->r.space.marche)
        {
            e->space_joue = true;
            space_poser(e);
            space_oublier(e);
            e->space.mix[0] = 16384;
            e->space.mix[1] = 0;
            e->space.entree = 0;
        }
    }
    else if (!e->r.space.marche && e->space.mix[0] == 16384 && e->space.mix[1] == 0)
    {
        e->space_joue = false;
        e->space.vide = sizeof(e->lignes);
    }
    return e->space_joue;
}

static A_PART bool tone_changer(effets_t *e)
{
    if (!e->tone_joue && e->r.tone.marche)
    {
        e->tone_joue = true;
        memset(e->tone.etat, 0, sizeof(e->tone.etat));
        e->tone.vu[EQ_HZ] = e->tone.vise[EQ_HZ];    // la cloche est à 0 dB : elle peut être n'importe où
    }
    else if (e->tone_joue && !e->r.tone.marche && e->tone.pose)
        e->tone_joue = false;
    return e->tone_joue;
}

// Il ne reste rien qui s'entende : la suite repart de zéro.
static A_PART void oublier(effets_t *e)
{
    space_oublier(e);
    memset(e->tone.etat, 0, sizeof(e->tone.etat));
    e->chorus.vide = sizeof(e->retards);
    e->space.vide = sizeof(e->lignes);
}

// Le bloc d'un silence fini : rien à calculer. Ce qui tourne tourne, ce qui
// se règle arrive, les mémoires se vident.
static A_PART void se_taire(effets_t *e)
{
    glisse_t r[3];
    chorus_tourner(e, r);
    chorus_poser(e);
    chorus_gains_poser(e);
    if (e->blocs & 1)
        brasser(e, (int)(e->blocs / 2 % TOUR_BRASSAGE));
    space_poser(e);
    memcpy(e->space.mix, e->space.vmix, sizeof(e->space.mix));
    if (!e->tone.pose)
        tone_poser(e);
    if (e->chorus.vide)
        vider_tranche(e->retards, &e->chorus.vide);
    if (e->space.vide)
        vider_tranche(e->lignes, &e->space.vide);
}

typedef uint32_t __attribute__((may_alias)) mot_t;

CHAUD void effets_bloc(effets_t *e, int16_t *bloc)
{
    // Un effet allumé qui joue, ou éteint et vide : rien ne change.
    bool chorus = e->chorus_joue, space = e->space_joue, tone = e->tone_joue;
    if (RARE(chorus != e->r.chorus.marche || e->chorus.vide))
        chorus = chorus_changer(e);
    if (RARE(space != e->r.space.marche || e->space.vide))
        space = space_changer(e);
    if (RARE(tone != e->r.tone.marche))
        tone = tone_changer(e);
    if (!chorus && !space && !tone)
    {
        e->calme = 0;
        e->blocs++;
        return;
    }

    travail_t w;
    uint32_t entre = 0;
    const mot_t *lu = (const mot_t *)(const void *)bloc;
    DEROULEE_4
    for (int i = 0; i < BLOC; i++)
    {
        uint32_t m = lu[i];
        entre |= m;
        w.g[i] = (int32_t)(m << 16) >> 8;
        w.d[i] = ((int32_t)m >> 16) * 256;
    }
    if (!entre && e->calme >= CALME)
    {
        se_taire(e);
        e->blocs++;
        return;
    }

    if (chorus)
        chorus_bloc(e, &w);
    if (space)
        space_bloc(e, &w);
    if (tone)
        tone_bloc(e, &w, bloc);
    else
        sortir(0, 0, &w, bloc, (glisse_t){ 0, 0 }, (glisse_t){ TONE_GAIN_UN * 65536, 0 });
    e->blocs++;

    uint32_t sort = entre;
    if (!sort)
        for (int i = 0; i < BLOC; i++)
            sort |= lu[i];
    if (sort)
        e->calme = 0;
    else if ((e->calme += BLOC) >= CALME)
        oublier(e);
}

// Pour l'écran et pour le rendu

int effets_chorus_tours(int vitesse, uint32_t boucle)
{
    return boucle ? (int)tours_de((uint32_t)borner(vitesse, CHORUS_CHZ_MIN, CHORUS_CHZ_MAX), boucle) : 0;
}

int effets_chorus_vitesse(int vitesse, uint32_t boucle)
{
    vitesse = borner(vitesse, CHORUS_CHZ_MIN, CHORUS_CHZ_MAX);
    if (!boucle)
        return vitesse;
    uint64_t den = (uint64_t)TOPS_PAR_TRAME * boucle;
    return (int)(((uint64_t)tours_de((uint32_t)vitesse, boucle) * BUS_CHZ + den / 2) / den);
}

// Un plateau et une cloche ont la même forme, à une distance x de leur milieu
// (x² sur 2^16) : |H|² = (x² + A²) / (x² + 1 / A²). En dixièmes de décibel,
// sur 2^16.
static int64_t forme_db(uint64_t x2, int32_t db)
{
    int32_t la2 = 2 * db * LOG2_A;                                      // log2(A²), sur 2^24
    int64_t r = logarithme2(x2 + puissance2(la2, 16)) - logarithme2(x2 + puissance2(-la2, 16));
    return (r * 1972854) >> 16;                                         // 10 × 10 log10(2) = 30,103, sur 65 536
}

int effets_tone_reponse(const effets_reglages_t *r, int hz)
{
    // tan(π f / Fe) : la place d'une fréquence sur l'axe des filtres.
    hz = borner(hz, 1, 16000);
    uint32_t phase = phase_de((uint32_t)hz);
    int64_t t = ((int64_t)sinus(phase) << 16) / cosinus(phase);
    int64_t total = 0;
    for (int i = 0; i < 2; i++)
    {
        int64_t c = (i ? TAN_AIGU : TAN_GRAVE) >> 8;
        uint64_t x = (uint64_t)(i ? (c << 16) / (t ? t : 1) : (t << 16) / c);           // le grave : f / 160 ; l'aigu : 5 200 / f
        x = x > (1u << 26) ? 1u << 26 : x;
        total += forme_db((x * x) >> 16, borner(i ? r->tone.aigu : r->tone.grave, -TONE_DB_MAX, TONE_DB_MAX));
    }
    uint32_t p = phase_de((uint32_t)borner(r->tone.milieu_hz, TONE_HZ_MIN, TONE_HZ_MAX));
    int64_t c = ((int64_t)sinus(p) << 16) / cosinus(p);
    int64_t x = (t << 16) / c - (c << 16) / (t ? t : 1);                // Q (f / f0 − f0 / f)
    x = x * 65536 / CLOCHE_1_Q;
    x = x > (1 << 26) ? 1 << 26 : (x < -(1 << 26) ? -(1 << 26) : x);
    total += forme_db((uint64_t)(x * x) >> 16, borner(r->tone.milieu, -TONE_DB_MAX, TONE_DB_MAX));
    return (int)((total + (1 << 15)) >> 16);
}

uint32_t effets_memoire(const effets_reglages_t *r)
{
    uint32_t n = TRAMES_MS(50);     // TONE, à son plus grave
    if (r->chorus.marche)
        n += EFF_CHORUS_LIGNE;
    if (r->space.marche)
        n += TRAMES_MS((uint32_t)r->space.duree * 11 / 10 + r->space.avance + 125u);
    return n;
}
