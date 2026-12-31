// TakoTakt DS : le calcul du son.
//
// Sur la DS, ce fichier est compilé en mode ARM (« .arm.c ») et placé dans la
// mémoire rapide ITCM (« .itcm ») : c'est la boucle qui tourne 32 768 fois par
// seconde. Sur le Mac, c'est un fichier C ordinaire.
//
// Une voix, par bloc : les oscillateurs selon le mode (mélange, synchro, FM,
// anneau), le sous-oscillateur et le bruit dans un tampon, puis une seule
// boucle de filtre et de gain. Le filtre et le gain multiplient par des
// coefficients de 16 bits : une instruction de l'ARM9 (SMULWB) au lieu de
// trois.

#include <string.h>

#include "synthe_interne.h"
#if MACHINE_FORTE
#include <math.h>       // le lecteur fin des samples
#include <stdlib.h>
#endif

// Ce qui ne sert que rarement n'a pas à prendre la mémoire rapide du code
// (32 Ko, presque pleins) : dans la mémoire principale. (Les sections .text de
// ce fichier vont toutes en ITCM ; celles-ci, avec le reste du programme.)
#if defined(ARM9)
#define RAREMENT __attribute__((noinline, section(".gnu.linkonce.t.rendu_rare")))
#else
#define RAREMENT __attribute__((noinline))
#endif

// Le chemin d'une voix d'oscillateurs, d'un seul tenant : un appel de fonction
// de moins par bloc et par voix se voit au banc (0,1 %). Le Lab en a plusieurs
// autres, et la même mémoire rapide : une seule copie de chaque.
#if LABO
#define SUR_PLACE
#else
#define SUR_PLACE inline __attribute__((always_inline))
#endif

static inline int32_t sat16(int32_t x)
{
    return x > 32767 ? 32767 : (x < -32768 ? -32768 : x);
}

// (a × b) >> 16, b sur 16 bits signés. Sur la DS, l'instruction SMULWB (le
// compilateur ne la trouve pas seul).
static inline int32_t mulw(int32_t a, int32_t b)
{
#if defined(__arm__) && !defined(__thumb__)
    int32_t r;
    __asm__("smulwb %0, %1, %2" : "=r"(r) : "r"(a), "r"(b));
    return r;
#else
    return (int32_t)(((int64_t)a * (int16_t)b) >> 16);
#endif
}

// Saturation douce de la sortie : linéaire jusqu'aux trois quarts, puis
// courbe vers le plafond.
static inline int16_t douce(int32_t x)
{
    const int32_t seuil = 24576;
    x = borner(x, -131072, 131072);
    if (x > seuil)
    {
        int32_t d = x - seuil;
        x = seuil + (d * 8192) / (d + 8192);
    }
    else if (x < -seuil)
    {
        int32_t d = -seuil - x;
        x = -seuil - (d * 8192) / (d + 8192);
    }
    return (int16_t)sat16(x);
}

// Un volume réglé en jouant glisse vers sa valeur : 1/16 de l'écart par bloc
// (≈ 15 ms), le reste d'un coup quand il ne s'entend plus (1/2 000). Une
// marche d'un bloc à l'autre s'entendrait comme un craquement.
static inline int32_t glisser(int32_t actuel, int32_t cible)
{
    int32_t d = cible - actuel;
    return (d > -16 && d < 16) ? cible : actuel + d / 16;
}

static inline void hauteur_vers_inc(int32_t h, uint32_t *inc, uint32_t *inv)
{
    if (h < 0)
        h = 0;
    if (h > 127 * 256)
        h = 127 * 256;
    int n = h >> 8, f = h & 255;
    *inc = (uint32_t)(((uint64_t)T_INC[n] * T_FRAC[f]) >> 16);
    *inv = (uint32_t)(((uint64_t)T_INV[n] * T_FRAC_INV[f]) >> 16);
}

#define RARE(x) __builtin_expect(!!(x), 0)

// Près d'un saut (à moins d'un échantillon de la phase 0) : un seul test,
// p < inc ou p > −inc, que le calcul de p + inc réunit (inc2 = 2 × inc).
#define PRES(p, inc, inc2) RARE((uint32_t)((p) + (inc)) < (inc2))

// Correction polyBLEP d'un saut de −1 à +1 à la phase 0, en Q16.
static inline int32_t blep(uint32_t p, uint32_t inc, uint32_t inv)
{
    if (p < inc)
    {
        uint32_t x = (uint32_t)(((uint64_t)p * inv) >> 16);
        if (x > 65536)
            x = 65536;
        uint32_t d = 65536 - x;
        return -(int32_t)(((uint64_t)d * d) >> 16);
    }
    if (p > (uint32_t)0 - inc)
    {
        uint32_t u = (uint32_t)(((uint64_t)((uint32_t)0 - p) * inv) >> 16);
        if (u > 65536)
            u = 65536;
        uint32_t d = 65536 - u;
        return (int32_t)(((uint64_t)d * d) >> 16);
    }
    return 0;
}

// Un oscillateur sur un bloc, multiplié par « gain » (sur 128), écrit dans x
// ou ajouté à ce qu'il contient.
static inline __attribute__((always_inline)) void osc(
    const int ajouter, int32_t *x, int forme, uint32_t *phase, uint32_t inc,
    uint32_t inv, uint32_t largeur, uint32_t *bruit, int32_t gain)
{
    uint32_t p = *phase, inc2 = inc << 1;
    switch (forme)
    {
        case FORME_SCIE:
            for (int i = 0; i < BLOC; i++)
            {
                int32_t s = (int32_t)(p >> 16) - 32768;
                if (PRES(p, inc, inc2))
                    s -= blep(p, inc, inv) >> 1;
                s = (s * gain) >> 7;
                x[i] = ajouter ? x[i] + s : s;
                p += inc;
            }
            break;
        case FORME_CARRE:
        {
            // Une impulsion qui n'est pas à 50 % a une moyenne : on la retire.
            int32_t moyenne = (int32_t)(largeur >> 16) - 32768;
            for (int i = 0; i < BLOC; i++)
            {
                int32_t s = (p < largeur ? 32767 : -32768) - moyenne;
                if (PRES(p, inc, inc2))
                    s += blep(p, inc, inv) >> 1;
                if (PRES(p - largeur, inc, inc2))
                    s -= blep(p - largeur, inc, inv) >> 1;
                s = (s * gain) >> 7;
                x[i] = ajouter ? x[i] + s : s;
                p += inc;
            }
            break;
        }
        case FORME_TRIANGLE:
            for (int i = 0; i < BLOC; i++)
            {
                int32_t s = (int32_t)(p >> 16) - 32768;
                s = 2 * (s < 0 ? -s : s) - 32768;
                s = (s * gain) >> 7;
                x[i] = ajouter ? x[i] + s : s;
                p += inc;
            }
            break;
        case FORME_SINUS:
            for (int i = 0; i < BLOC; i++)
            {
                int32_t s = (T_SINUS[p >> 22] * gain) >> 7;
                x[i] = ajouter ? x[i] + s : s;
                p += inc;
            }
            break;
        default:
        {
            uint32_t h = *bruit;
            for (int i = 0; i < BLOC; i++)
            {
                int32_t s = (((int32_t)(hasard_suivant(&h) >> 16) - 32768) * gain) >> 7;
                x[i] = ajouter ? x[i] + s : s;
            }
            *bruit = h;
            p += inc * BLOC;
            break;
        }
    }
    *phase = p;
}

static void osc_ecrire(int32_t *x, int forme, uint32_t *phase, uint32_t inc, uint32_t inv,
                       uint32_t largeur, uint32_t *bruit, int32_t gain)
{
    osc(0, x, forme, phase, inc, inv, largeur, bruit, gain);
}

static void osc_ajouter(int32_t *x, int forme, uint32_t *phase, uint32_t inc, uint32_t inv,
                        uint32_t largeur, uint32_t *bruit, int32_t gain)
{
    osc(1, x, forme, phase, inc, inv, largeur, bruit, gain);
}

// Un échantillon d'une forme (sauf le bruit) à la phase p, corrigé près de
// ses sauts comme dans osc() ; inc2 = 2 × inc.
static inline __attribute__((always_inline)) int32_t echantillon(const int forme, uint32_t p, uint32_t inc,
                                                                  uint32_t inc2, uint32_t inv, uint32_t largeur,
                                                                  int32_t moyenne)
{
    int32_t s;
    switch (forme)
    {
        case FORME_SCIE:
            s = (int32_t)(p >> 16) - 32768;
            if (PRES(p, inc, inc2))
                s -= blep(p, inc, inv) >> 1;
            return s;
        case FORME_CARRE:
            s = (p < largeur ? 32767 : -32768) - moyenne;
            if (PRES(p, inc, inc2))
                s += blep(p, inc, inv) >> 1;
            if (PRES(p - largeur, inc, inc2))
                s -= blep(p - largeur, inc, inv) >> 1;
            return s;
        case FORME_TRIANGLE:
            s = (int32_t)(p >> 16) - 32768;
            return 2 * (s < 0 ? -s : s) - 32768;
        default:
            return T_SINUS[p >> 22];
    }
}

// Les deux oscillateurs mélangés (mode Mix, sans bruit) en une seule boucle :
// le même son qu'osc() écrit puis osc() ajouté, sans relire le tampon ni
// refaire une boucle. Une boucle par paire de formes.
static inline __attribute__((always_inline)) void deux_osc(const int f1, const int f2, int32_t *x, uint32_t *phase1,
                                                            uint32_t inc1, uint32_t inv1, uint32_t *phase2,
                                                            uint32_t inc2, uint32_t inv2, uint32_t largeur,
                                                            int32_t m1, int32_t m2)
{
    uint32_t p1 = *phase1, p2 = *phase2, inc1x = inc1 << 1, inc2x = inc2 << 1;
    int32_t moyenne = (int32_t)(largeur >> 16) - 32768;
    for (int i = 0; i < BLOC; i++)
    {
        int32_t a = echantillon(f1, p1, inc1, inc1x, inv1, largeur, moyenne);
        int32_t b = echantillon(f2, p2, inc2, inc2x, inv2, largeur, moyenne);
        x[i] = ((a * m1) >> 7) + ((b * m2) >> 7);
        p1 += inc1;
        p2 += inc2;
    }
    *phase1 = p1;
    *phase2 = p2;
}

#define DEUX(a, b)                                                                  \
    case (a) * 4 + (b):                                                             \
        deux_osc(a, b, x, phase1, inc1, inv1, phase2, inc2, inv2, largeur, m1, m2); \
        break;

// Rend 0 si la paire n'a pas sa boucle : avec un carré (deux sauts à
// surveiller, et sa largeur), les valeurs d'une trame ne tiennent plus dans
// les registres, et deux boucles vont plus vite (mesuré au banc).
static SUR_PLACE int osc_deux(int f1, int f2, int32_t *x, uint32_t *phase1, uint32_t inc1, uint32_t inv1, uint32_t *phase2,
                    uint32_t inc2, uint32_t inv2, uint32_t largeur, int32_t m1, int32_t m2)
{
    switch (f1 * 4 + f2)
    {
        DEUX(FORME_SCIE, FORME_SCIE) DEUX(FORME_SCIE, FORME_TRIANGLE) DEUX(FORME_SCIE, FORME_SINUS)
        DEUX(FORME_TRIANGLE, FORME_SCIE) DEUX(FORME_TRIANGLE, FORME_TRIANGLE) DEUX(FORME_TRIANGLE, FORME_SINUS)
        DEUX(FORME_SINUS, FORME_SCIE) DEUX(FORME_SINUS, FORME_TRIANGLE) DEUX(FORME_SINUS, FORME_SINUS)
        default: return 0;
    }
    return 1;
}

// La valeur d'une forme à une phase, sans correction (l'esclave de la synchro).
static inline __attribute__((always_inline)) int32_t valeur(const int forme, uint32_t p,
                                                            uint32_t largeur, int32_t moyenne)
{
    switch (forme)
    {
        case FORME_CARRE:
            return (p < largeur ? 32767 : -32768) - moyenne;
        case FORME_TRIANGLE:
        {
            int32_t s = (int32_t)(p >> 16) - 32768;
            return 2 * (s < 0 ? -s : s) - 32768;
        }
        case FORME_SINUS:
            return T_SINUS[p >> 22];
        default:
            return (int32_t)(p >> 16) - 32768;
    }
}

// Synchro : l'oscillateur 2 (l'esclave) repart de zéro à chaque cycle de
// l'oscillateur 1 (le maître), dont la phase n'est que lue ici (comme dans
// osc() : la valeur d'un échantillon est celle de sa phase, puis la phase
// avance). Le saut de la remise à zéro est adouci comme les autres :
// polyBLEP de sa hauteur, des deux côtés ; la correction d'un saut naturel
// posée à l'échantillon d'avant est alors remplacée par la sienne.
static inline __attribute__((always_inline)) void synchro(
    const int forme, int32_t *x, uint32_t p1, uint32_t inc1, uint32_t inv1,
    uint32_t *phase2, uint32_t inc2, uint32_t inv2, uint32_t largeur, int32_t gain)
{
    uint32_t p2 = *phase2;
    // inc2 / inc1 en Q16, sans division : inv1 = 2^48 / inc1.
    uint32_t r = (uint32_t)(((uint64_t)inc2 * inv1) >> 32);
    int32_t moyenne = (int32_t)(largeur >> 16) - 32768;
    int32_t debut = valeur(forme, 0, largeur, moyenne);
    uint32_t inc2x = inc2 << 1;
    int32_t avant = 0;      // la correction « avant un saut » de l'échantillon d'avant
    for (int i = 0; i < BLOC; i++)
    {
        int32_t s, ce_avant = 0;
        if (RARE(p1 < inc1))
        {
            // Le maître est reparti depuis l'échantillon d'avant : d est la
            // part de l'échantillon écoulée depuis (Q16), « depuis » le
            // chemin de l'esclave depuis.
            uint32_t d = (uint32_t)(((uint64_t)p1 * inv1) >> 16);
            if (d > 65536)
                d = 65536;
            uint32_t depuis = (uint32_t)(((uint64_t)p1 * r) >> 16);
            // La valeur juste avant le saut (limite à gauche : un pas de
            // phase en moins), puis celle d'après.
            int32_t saut = debut - valeur(forme, p2 - depuis - 1, largeur, moyenne);
            p2 = depuis;
            int32_t h = saut >> 1;
            uint32_t a = 65536 - d;
            s = valeur(forme, p2, largeur, moyenne);
            s -= (int32_t)(((int64_t)h * (int32_t)((a * a) >> 16)) >> 16);
            if (i > 0)
            {
                int32_t c = (int32_t)(((int64_t)h * (int32_t)((d * d) >> 16)) >> 16);
                x[i - 1] += ((c - avant) * gain) >> 7;
            }
        }
        else
        {
            s = valeur(forme, p2, largeur, moyenne);
            if (forme == FORME_SCIE)
            {
                if (PRES(p2, inc2, inc2x))
                {
                    int32_t b = blep(p2, inc2, inv2) >> 1;
                    s -= b;
                    if (p2 >= inc2)
                        ce_avant = -b;
                }
            }
            else if (forme == FORME_CARRE)
            {
                if (PRES(p2, inc2, inc2x))
                {
                    int32_t b = blep(p2, inc2, inv2) >> 1;
                    s += b;
                    if (p2 >= inc2)
                        ce_avant += b;
                }
                uint32_t q = p2 - largeur;
                if (PRES(q, inc2, inc2x))
                {
                    int32_t b = blep(q, inc2, inv2) >> 1;
                    s -= b;
                    if (q >= inc2)
                        ce_avant -= b;
                }
            }
        }
        x[i] = (s * gain) >> 7;
        avant = ce_avant;
        p1 += inc1;
        p2 += inc2;
    }
    *phase2 = p2;
}

static void synchro_esclave(int forme, int32_t *x, uint32_t p1, uint32_t inc1, uint32_t inv1,
                            uint32_t *phase2, uint32_t inc2, uint32_t inv2, uint32_t largeur,
                            int32_t gain)
{
    switch (forme)
    {
        case FORME_CARRE:
            synchro(FORME_CARRE, x, p1, inc1, inv1, phase2, inc2, inv2, largeur, gain);
            break;
        case FORME_TRIANGLE:
            synchro(FORME_TRIANGLE, x, p1, inc1, inv1, phase2, inc2, inv2, largeur, gain);
            break;
        case FORME_SINUS:
            synchro(FORME_SINUS, x, p1, inc1, inv1, phase2, inc2, inv2, largeur, gain);
            break;
        default:
            synchro(FORME_SCIE, x, p1, inc1, inv1, phase2, inc2, inv2, largeur, gain);
            break;
    }
}

// FM (de phase) : l'oscillateur 2 module la phase d'une sinusoïde à la
// hauteur de l'oscillateur 1. « Mix » fait entendre aussi le modulant.
static void fm(int32_t *x, const int32_t *mod, uint32_t *phase, uint32_t inc,
               uint32_t indice, int32_t d_indice, int32_t m1, int32_t m2)
{
    uint32_t p = *phase;
    for (int i = 0; i < BLOC; i++)
    {
        int32_t b = mod[i];
        int32_t s = T_SINUS[(p + (uint32_t)b * indice) >> 22];
        x[i] = (s * m1 + b * m2) >> 7;
        indice += (uint32_t)d_indice;
        p += inc;
    }
    *phase = p;
}

// Anneau : le produit des deux oscillateurs ; « Mix » va de l'oscillateur 1
// seul au produit seul.
static void anneau(int32_t *x, const int32_t *b, int32_t m1, int32_t m2)
{
    for (int i = 0; i < BLOC; i++)
    {
        int32_t a = x[i];
        // Un carré étroit dépasse ±32768 : le produit sur 64 bits.
        x[i] = (a * m1 + (int32_t)(((int64_t)a * b[i]) >> 15) * m2) >> 7;
    }
}

// Le bruit, à « niveau » sur 32 768.
static void ajouter_bruit(int32_t *x, uint32_t *bruit, int32_t niveau)
{
    uint32_t h = *bruit;
    for (int i = 0; i < BLOC; i++)
        x[i] += (((int32_t)(hasard_suivant(&h) >> 16) - 32768) * niveau) >> 15;
    *bruit = h;
}

// Son niveau dans ce bloc : une part en suit l'enveloppe du filtre (une claque à
// l'attaque, qui s'en va avec elle).
static inline int32_t niveau_bruit(const voix_t *v, const cuit_t *c)
{
    if (!c->bruit_env)
        return c->bruit;
    const int32_t part = 32768 - c->bruit_env + ((c->bruit_env * (env_lue(v->env_f, c->fc) >> 9)) >> 15);
    return (c->bruit * part) >> 15;
}

// Le sous-oscillateur : un carré une octave sous l'oscillateur 1.
static SUR_PLACE void ajouter_sub(int32_t *x, uint32_t *phase, uint32_t inc, uint32_t inv, int32_t niveau)
{
    uint32_t p = *phase, inc2 = inc << 1;
    for (int i = 0; i < BLOC; i++)
    {
        int32_t s = p < 0x80000000u ? 32767 : -32768;
        if (PRES(p, inc, inc2))
            s += blep(p, inc, inv) >> 1;
        if (PRES(p - 0x80000000u, inc, inc2))
            s -= blep(p - 0x80000000u, inc, inv) >> 1;
        x[i] += (s * niveau) >> 7;
        p += inc;
    }
    *phase = p;
}

// Les autres subs (SUB_…) : un sinus, ou deux octaves dessous. « inc » et « inv » sont
// ceux de l'oscillateur 1 d'un sub à l'octave. (Rares : hors de la mémoire rapide.)
static RAREMENT void ajouter_autre_sub(int32_t *x, uint32_t *phase, uint32_t inc, uint32_t inv, int32_t niveau, int sorte)
{
    if (sorte >= SUB_CARRE_2)
    {
        inc >>= 1;
        inv = inv < 0x80000000u ? inv << 1 : 0xFFFFFFFFu;
    }
    if (sorte == SUB_CARRE_2)
    {
        ajouter_sub(x, phase, inc, inv, niveau);
        return;
    }
    uint32_t p = *phase;
    for (int i = 0; i < BLOC; i++)
    {
        x[i] += (T_SINUS[p >> 22] * niveau) >> 7;
        p += inc;
    }
    *phase = p;
}

// Le sub d'une voix, s'il y en a un. « fin » : inc1 est déjà celui d'une demi-trame.
static inline __attribute__((always_inline)) void ajouter_le_sub(voix_t *v, const cuit_t *c, int32_t *x, uint32_t inc1,
                                                                uint32_t inv1, int fin)
{
    if (!c->sub)
        return;
#if LABO
    // Le sien suit la boucle fermée (deux octaves dessous, il est déjà à sa hauteur).
    uint32_t inc = (v->inc3 >> fin) << (c->sub_sorte >= SUB_CARRE_2);
    (void)inc1;
#else
    uint32_t inc = inc1 >> 1;
    (void)fin;
#endif
    if (c->sub_sorte == SUB_CARRE)
        ajouter_sub(x, &v->ph3, inc, inv1 << 1, c->sub);
    else
        ajouter_autre_sub(x, &v->ph3, inc, inv1 << 1, c->sub, c->sub_sorte);
}

// Le lo-fi : la voix tombe sur des marches (de plus en plus hautes), et chaque valeur
// tient plusieurs trames.
static RAREMENT void abimer(int32_t *x, const cuit_t *c)
{
    const int32_t marche = c->lofi, inv = c->lofi_inv, tient = c->lofi_tient, demi = marche >> 1;
    for (int i = 0; i < BLOC; i += tient)
    {
        const int32_t y = (int32_t)(((int64_t)(x[i] + demi) * inv) >> 16) * marche;
        for (int k = 0; k < tient; k++)
            x[i + k] = y;
    }
}

// Les autres saturations (SATUR_…), avant le filtre : dure, coupée net ; en pli, un
// sinus la replie d'autant plus qu'elle est forte. Au plus bas, comme la douce, elles
// ne changent presque rien.
static RAREMENT void saturer_autrement(int32_t *x, const cuit_t *c)
{
    const int32_t gain = c->sat;
    if (c->sat_sorte == SATUR_DURE)
    {
        for (int i = 0; i < BLOC; i++)
        {
            const int32_t y = (x[i] * gain) >> 8;
            x[i] = borner(y + (y >> 1), -32768, 32767);
        }
        return;
    }
    for (int i = 0; i < BLOC; i++)
        x[i] = T_SINUS[(uint32_t)((x[i] * gain) >> 15) & 1023];
}

static RAREMENT void colorer(const cuit_t *c, int32_t *x)
{
    if (c->lofi)
        abimer(x, c);
    if (c->sat && c->sat_sorte)
        saturer_autrement(x, c);
}

static inline void env_avancer(int32_t *niv, uint8_t *etape, int32_t pas_att, int32_t pas_tenue,
                               int32_t coef_dec, int32_t maintien, int32_t coef_rel)
{
    int32_t n = *niv;
    switch (*etape)
    {
        case ETAPE_ATTAQUE:
            n += pas_att;
            if (n >= UN_Q24)
            {
                n = UN_Q24;
                *etape = pas_tenue ? ETAPE_TENUE : ETAPE_DECLIN;
            }
            break;
        case ETAPE_TENUE:
            n += pas_tenue;
            if (n >= 2 * UN_Q24 || !pas_tenue)
            {
                n = UN_Q24;
                *etape = ETAPE_DECLIN;
            }
            break;
        case ETAPE_DECLIN:
            n = maintien + (int32_t)(((int64_t)(n - maintien) * coef_dec) >> 24);
            if (n - maintien < 4096 && n - maintien > -4096)
            {
                n = maintien;
                *etape = ETAPE_MAINTIEN;
            }
            break;
        case ETAPE_MAINTIEN:
            n += (maintien - n) >> 4;   // un maintien tourné en jouant glisse
            break;
        case ETAPE_RELACHE:
            if (n > UN_Q24)
                n = UN_Q24;             // lâchée pendant sa tenue
            n = (int32_t)(((int64_t)n * coef_rel) >> 24);
            if (n < 8192)
            {
                n = 0;
                *etape = ETAPE_ARRET;
            }
            break;
        default:
            n = 0;
            break;
    }
    *niv = n;
}

// Un LFO avance d'un bloc : sa valeur, de −32 768 à 32 767.
static inline __attribute__((always_inline)) int32_t lfo_suivant(int forme, uint32_t *phase, uint32_t pas, int32_t *tenu, int32_t *quitte, uint32_t *hasard)
{
    uint32_t avant = *phase;
    uint32_t p = avant + pas;
    *phase = p;
    if (p < avant && (forme == LFO_HASARD || forme == LFO_DERIVE))
    {
        *quitte = *tenu;
        *tenu = (int32_t)(hasard_suivant(hasard) >> 16) - 32768;
    }
    int32_t s = (int32_t)(p >> 16) - 32768;
    switch (forme)
    {
        case LFO_TRIANGLE:
            return 2 * (s < 0 ? -s : s) - 32768;
        case LFO_CARRE:
            return p < 0x80000000u ? 32767 : -32767;
        case LFO_SCIE:
            return -s;
        case LFO_HASARD:
            return *tenu;
        case LFO_RAMPE:
            return s;
        case LFO_DERIVE:
        {
            const int32_t q = (int32_t)(p >> 17);           // la place dans le tour, sur 32 768, adoucie aux deux bouts
            const int32_t d = (((q * q) >> 15) * (98304 - 2 * q)) >> 15;
            return *quitte + (((*tenu - *quitte) >> 1) * d >> 14);
        }
        case LFO_POMPE:
        {
            const int32_t r = 32767 - (int32_t)(p >> 17);   // ce qui reste du tour : au cube
            return 32767 - ((((r * r) >> 15) * r) >> 14);
        }
        default:
            return T_SINUS[p >> 22];
    }
}

// Son fondu d'entrée : la part de ses effets, de 0 à 32 768.
static inline int32_t lfo_entrer(int32_t *monte, int32_t pas)
{
    if (!pas || *monte >= UN_Q24 - pas)
        *monte = UN_Q24;
    else
        *monte += pas;
    return *monte >> 9;
}

// Ce qu'un LFO laisse du volume : à fond, il va du silence au volume entier.
static inline int32_t lfo_volume(int32_t lfo, int32_t tremolo)
{
    return 32768 - ((tremolo * ((32768 - lfo) >> 1)) >> 15);
}

// Ce que les deux LFO d'une piste poussent dans ce bloc, une fois pour toutes ses voix :
// « a », la valeur du premier, et le second, qui n'avance qu'ici.
static __attribute__((noinline)) void lfo_pousser(piste_synthe_t *ps, int32_t a)
{
    cuit_t *c = &ps->c;
    int32_t part = lfo_entrer(&ps->lfo_monte, c->lfo_fondu);
    int32_t volume = lfo_volume(a, part == 32768 ? c->tremolo : (c->tremolo * part) >> 15);
    a = part == 32768 ? a : (a * part) >> 15;
    ps->lfo = a;
    int32_t hauteur = (a * c->lfo_hauteur) >> 15, filtre = (a * c->lfo_filtre) >> 15;
    int32_t largeur = (a * c->lfo_largeur) >> 15, indice = (int32_t)(((int64_t)a * c->lfo_indice) >> 15);
    int32_t pano = a * c->lfo_pano;
    if (c->lfo_sert & LFO_SECOND)
    {
        int32_t b = lfo_suivant(c->lfo2_forme, &ps->lfo2_phase, c->lfo2_pas, &ps->lfo2_tenu, &ps->lfo2_quitte,
                                &ps->lfo2_hasard);
        part = lfo_entrer(&ps->lfo2_monte, c->lfo2_fondu);
        volume = (volume * lfo_volume(b, (c->tremolo2 * part) >> 15)) >> 15;
        b = (b * part) >> 15;
        ps->lfo2 = b;
        hauteur += (b * c->lfo2_hauteur) >> 15;
        filtre += (b * c->lfo2_filtre) >> 15;
        largeur += (b * c->lfo2_largeur) >> 15;
        indice += (int32_t)(((int64_t)b * c->lfo2_indice) >> 15);
        pano += b * c->lfo2_pano;
    }
    ps->m_hauteur = hauteur;
    ps->m_filtre = filtre;
    ps->m_largeur = largeur;
    ps->m_indice = indice;
    ps->m_volume = volume;
    if (c->lfo_pano | c->lfo2_pano)
    {
        const int32_t place = borner(c->pan + (pano >> 15), -128, 128);
        c->pan_g = place > 0 ? 128 - place : 128;
        c->pan_d = place < 0 ? 128 + place : 128;
    }
}

// Les LFO d'une piste avancent d'un bloc. S'ils ne poussent rien, cuire() l'a dit, et ce
// qu'ils ajoutent est déjà nul ; le premier tourne quand même (un nuage le lit).
static void avancer_lfo(piste_synthe_t *ps)
{
    const cuit_t *c = &ps->c;
    ps->lfo = lfo_suivant(c->lfo_forme, &ps->lfo_phase, c->lfo_pas, &ps->lfo_tenu, &ps->lfo_quitte, &ps->lfo_hasard);
    if (c->lfo_sert)
        lfo_pousser(ps, ps->lfo);
}

// Ce que l'enveloppe de la hauteur, à ce niveau, ajoute à une voix (demi-tons × 256, ou
// un indice de FM) : moins à une note douce, selon P_VEL_HAUTEUR.
static inline int32_t env_hauteur(const voix_t *v, const cuit_t *c, int32_t niveau)
{
    int32_t env = (int32_t)(((int64_t)c->env_mod * env_lue(niveau, c->hc)) >> 24);
    if (c->vel_h)
        env = (int32_t)(((int64_t)env * (16129 - c->vel_h * (127 - v->vel)) * 4161) >> 26);     // 2^26 / 127²
    return env;
}

#if LABO
// La pile et la boucle fermée du Lab (synthe_pile, synthe_boucle).

// Ce qui s'ajoute à la hauteur d'une voix (demi-tons × 256) : le mouvement de
// sa piste et, dans une pile, son écart, son octave et sa dérive.
static inline int32_t pile_hauteur(const voix_t *v, const cuit_t *c, const uint32_t derive[2], int32_t mouvement)
{
    if (!v->pile_nb)
        return mouvement;
    int32_t octave = v->uni == RANG_GRAVE ? -3072 : v->uni == RANG_AIGU ? 3072 : 0;
    int32_t d = T_SINUS[derive[0] >> 22] + T_SINUS[derive[1] >> 22];
    return mouvement + octave + c->pile_ecart * v->place / 256 + ((d * c->pile_derive) >> 20);
}

// Le gain d'une voix de la pile, sur 32 768 : celui de l'unisson (GAIN_UNISSON),
// continué ; une octave à son niveau.
static inline int32_t pile_gain(const voix_t *v, const piste_synthe_t *ps)
{
    static const uint16_t GAIN_PILE[PILE_MAX] =
        { 128 << 8, 96 << 8, 80 << 8, 70 << 8, 63 << 8, 58 << 8, 54 << 8 };
    return v->uni == RANG_GRAVE ? ps->pile_grave : v->uni == RANG_AIGU ? ps->pile_aigu : GAIN_PILE[v->pile_nb - 1];
}

// La part d'une voix de la pile qui va de son côté, sur 32 768, à cette largeur.
static inline int32_t pile_part(const voix_t *v, int32_t largeur)
{
    return ((v->place < 0 ? -v->place : v->place) * largeur) >> 8;
}

// Au début de la boucle : ce que chaque oscillateur de la voix avancerait d'ici
// sa fin, et ce qui y manque pour un tour entier. Tout ce qui mène sa hauteur
// (enveloppe, glisse, LFO, dérive, mouvement) se rejoue à blanc, bloc par bloc,
// comme le fera rendre_voix, d'où viennent ces hauteurs h1 et h2 (un changement
// de l'un se reporte dans l'autre ; l'esclave de la synchro, que son maître
// ramène à chaque tour, n'a pas à s'accorder).
static __attribute__((noinline)) void boucle_accorder(voix_t *v, const piste_synthe_t *ps)
{
    piste_synthe_t t = *ps;         // son LFO, à blanc
    const cuit_t *c = &ps->c;
    int32_t env_h = v->env_h, hauteur = v->hauteur, mouvement = ps->decalage.hauteur;
    uint8_t etape_h = v->etape_h;
    uint32_t derive[2] = { v->derive[0], v->derive[1] };
    int32_t vu1 = INT32_MIN, vu2 = INT32_MIN;
    uint32_t inc1 = 0, inc2 = 0, inv;
    uint64_t total[3] = { 0, 0, 0 };
    for (int b = 0;;)
    {
        int32_t h = hauteur + v->ecart + t.m_hauteur + pile_hauteur(v, c, derive, mouvement);
        int32_t env = env_hauteur(v, c, env_h);
        int32_t h1 = h, h2 = h + c->ecart2;
        if (c->mode == MODE_MIX || c->mode == MODE_ANNEAU)
        {
            h1 += env;
            h2 += env;
        }
        if (h1 != vu1)
            hauteur_vers_inc(h1, &inc1, &inv);
        if (h2 != vu2)
            hauteur_vers_inc(h2, &inc2, &inv);
        vu1 = h1;
        vu2 = h2;
        total[0] += inc1;
        total[1] += inc2;
        total[2] += inc1 >> (c->sub_sorte >= SUB_CARRE_2 ? 2 : 1);
        if (++b >= S.boucle)
            break;
        avancer_lfo(&t);
        env_avancer(&env_h, &etape_h, c->ha, c->ht, c->hd, c->hs, c->hr);
        if (c->glisse)
        {
            int32_t ecart = (int32_t)(((int64_t)(hauteur - v->cible) * c->glisse) >> 24);
            hauteur = (ecart > -2 && ecart < 2) ? v->cible : v->cible + ecart;
        }
        derive[0] += v->derive_pas[0];
        derive[1] += v->derive_pas[1];
        if (S.boucle_hauteur)
            mouvement = S.boucle_hauteur((int)(ps - S.pistes), b);
    }
    for (int k = 0; k < 3; k++)
    {
        uint64_t avance = total[k] * BLOC, tours = (avance + (1u << 31)) >> 32;
        int64_t manque = (int64_t)((tours ? tours : 1) << 32) - (int64_t)avance;
        int32_t q = (int32_t)(manque / S.boucle), r = (int32_t)(manque % S.boucle);
        v->tour_q[k] = r < 0 ? q - 1 : q;
        v->tour_r[k] = r < 0 ? r + S.boucle : r;
        v->tour_a[k] = 0;
    }
}

// L'avance d'un oscillateur sur ce bloc, sa part du tour entier comprise ; son
// avance par trame suit (à moins d'une unité près, que rendre_voix rattrape).
static inline uint32_t boucle_avance(voix_t *v, int k, uint32_t *inc)
{
    int32_t plus = v->tour_q[k];
    v->tour_a[k] += v->tour_r[k];
    if (v->tour_a[k] >= S.boucle)
    {
        v->tour_a[k] -= S.boucle;
        plus++;
    }
    uint32_t avance = *inc * BLOC + (uint32_t)plus;
    *inc += (uint32_t)(plus >> 5);
    return avance;
}

// Avant chaque bloc : la place dans la boucle. À son début, ce qui tourne
// repart exactement d'où il était au début de la précédente, le hasard compris.
static void boucle_suivre(void)
{
    S.boucle_debut = S.boucle_pos == 0;
    if (++S.boucle_pos >= S.boucle)
        S.boucle_pos = 0;
    if (!S.boucle_debut)
        return;
    for (int p = 0; p < NB_PISTES; p++)
    {
        S.pistes[p].lfo_phase = S.pistes[p].lfo_depart;
        S.pistes[p].lfo_hasard = S.pistes[p].lfo_hasard_depart;
        S.pistes[p].lfo2_phase = S.pistes[p].lfo2_depart;
        S.pistes[p].lfo2_hasard = S.pistes[p].lfo2_hasard_depart;
        S.pistes[p].lfo_tenu = S.pistes[p].lfo_tenu_depart;
        S.pistes[p].lfo_quitte = S.pistes[p].lfo_quitte_depart;
        S.pistes[p].lfo2_tenu = S.pistes[p].lfo2_tenu_depart;
        S.pistes[p].lfo2_quitte = S.pistes[p].lfo2_quitte_depart;
    }
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        v->bruit = 0x12345u + i * 7919u;
        v->derive[0] = v->derive_depart[0];
        v->derive[1] = v->derive_depart[1];
    }
}
#endif

typedef struct
{
    int32_t ic1, ic2, a1, a2, a3, k, gc, dg;
} etat_filtre_t;

// Saturation, filtre et gain : la sortie mono de la voix s'ajoute au tampon
// de sa piste. Les coefficients sont en Q15 (k en Q14), le gain en Q15.
static inline __attribute__((always_inline)) void filtrer(
    const int filtre, const int avec_sat, etat_filtre_t *e, const int32_t *x,
    int32_t sat, int32_t *dest)
{
    int32_t ic1 = e->ic1, ic2 = e->ic2, a1 = e->a1, a2 = e->a2, a3 = e->a3, k = e->k;
    int32_t gc = e->gc, dg = e->dg;
    for (int i = 0; i < BLOC; i++)
    {
        int32_t xx = x[i];
        if (avec_sat)
        {
            int32_t y = (xx * sat) >> 8;
            y = borner(y, -32768, 32768);
            int32_t y2 = (y * y) >> 15;
            xx = (y * (49152 - (y2 >> 1))) >> 15;
        }

        int32_t v3 = xx - ic2;
        int32_t v1 = (mulw(ic1, a1) + mulw(v3, a2)) * 2;
        int32_t v2 = ic2 + (mulw(ic1, a2) + mulw(v3, a3)) * 2;
        ic1 = 2 * v1 - ic1;
        ic2 = 2 * v2 - ic2;

        int32_t y;
        if (filtre == FILTRE_BAS)
            y = v2;
        else if (filtre == FILTRE_BANDE)
            y = v1;
        else if (filtre == FILTRE_HAUT)
            y = xx - mulw(v1, k) * 4 - v2;
        else
            y = xx - mulw(v1, k) * 4;       // le creux : tout sauf la bande

        dest[i] += mulw(y, gc) * 2;
        gc += dg;
    }
    e->ic1 = ic1;
    e->ic2 = ic2;
}

#define FILTRE(f, s)                                                            \
    case (f) * 2 + (s):                                                         \
        filtrer(f, s, &ef, x, sat, sortie);                                     \
        break;

#if SAMPLES
// Le second passe-bas d'une voix à 24 dB : les coefficients du premier (« ef »), ses
// états à lui, le gain de la voix.
static __attribute__((noinline)) void second_filtre(voix_t *v, etat_filtre_t ef, int32_t gc, int32_t dg,
                                                     const int32_t *x, int32_t *dest)
{
    ef.ic1 = v->ic1_d;
    ef.ic2 = v->ic2_d;
    ef.gc = gc;
    ef.dg = dg;
    filtrer(FILTRE_BAS, 0, &ef, x, 0, dest);
    v->ic1_d = borner(ef.ic1, -(1 << 24), 1 << 24);
    v->ic2_d = borner(ef.ic2, -(1 << 24), 1 << 24);
}
#endif

// Les enveloppes d'une voix avancent d'un bloc ; rend vrai si elle est finie
// (relâchée jusqu'au bout, coupée par le garde-fou, ou sans maintien et
// tombée à rien) : elle se libère à la fin du bloc (voix_liberer).
static inline __attribute__((always_inline)) int voix_avancer(voix_t *v, const cuit_t *c)
{
    env_avancer(&v->env_a, &v->etape_a, c->aa, c->at, c->ad, c->as, c->ar);
    env_avancer(&v->env_f, &v->etape_f, c->fa, c->ft, c->fd, c->fs, c->fr);
    if (c->env_mod)
        env_avancer(&v->env_h, &v->etape_h, c->ha, c->ht, c->hd, c->hs, c->hr);
    return v->etape_a == ETAPE_ARRET || v->coupee || (v->etape_a == ETAPE_MAINTIEN && c->as == 0 && v->env_a < 8192);
}

static inline __attribute__((always_inline)) void voix_liberer(voix_t *v)
{
    v->etat = VOIX_LIBRE;
    v->coupee = 0;
    v->etape_a = v->etape_f = v->etape_h = ETAPE_ARRET;
    v->env_a = v->env_f = v->env_h = 0;
    v->ic1 = v->ic2 = 0;
#if SAMPLES
    oublier_source(v);
#endif
}

#if SAMPLES
// Un sample à la place des oscillateurs (sample.h). La voix en lit la zone de
// sa note, d'après sa hauteur : interpolée entre deux trames, sans filtre
// contre le repliement au-dessus de la racine. (Au processeur maximum d'une
// machine forte : lire_fin, plus bas.)

// 2^(n/12) en Q16.
static const uint32_t DEMITONS[12] = { 65536, 69433, 73562, 77936, 82570, 87480,
                                       92682, 98193, 104032, 110218, 116772, 123715 };

// L'avance dans une zone par trame du son, en Q16, pour la hauteur h (demi-tons
// × 256, bornée comme celle des oscillateurs) : 1 à la racine, 1/2 si le sample
// est à la demi-fréquence. Au plus 1 625 (la note 127 d'une racine 0 à −100
// centièmes) : un bloc entier tient encore sur 32 bits.
static __attribute__((noinline)) uint32_t pas_sample(const sample_t *s, const sample_zone_t *z, int32_t h)
{
    int32_t cents = z->centiemes * 256;
    int32_t d = borner(h, 0, 127 * 256) - z->racine * 256 - (cents + (cents < 0 ? -50 : 50)) / 100;
    uint32_t u = (uint32_t)(d + 11 * 3072);                 // au-dessus de zéro : d ≥ −128 demi-tons
    uint32_t octave = u / 3072, reste = u % 3072;
    uint32_t r = (uint32_t)(((uint64_t)DEMITONS[reste >> 8] * T_FRAC[reste & 255]) >> 4);   // de 1 à 2, Q28
    uint32_t decale = 12 + 11 - octave + (s->frequence == SAMPLE_FREQ_DEMI);
    return (r + (1u << (decale - 1))) >> decale;
}

// La boucle chaude, une par nombre de canaux : BLOC trames de suite, toutes
// dans la zone, la suivante de chacune comprise. La différence de deux
// trames (17 bits) par une fraction de 15 bits tient sur 32.
static inline __attribute__((always_inline)) void lire_dedans(const int canaux, const int16_t *e, uint32_t p,
                                                               uint32_t pas, int32_t *x, int32_t *xd)
{
    for (int i = 0; i < BLOC; i++)
    {
        const int16_t *q = e + (p >> 16) * canaux;
        int32_t f = (int32_t)((p << 16) >> 17);
        int32_t a = q[0], b = q[canaux];
        x[i] = a + (((b - a) * f) >> 15);
        if (canaux == 2)
        {
            a = q[1];
            b = q[3];
            xd[i] = a + (((b - a) * f) >> 15);
        }
        p += pas;
    }
}

// Une place au-delà de la boucle, ramenée dedans. La division ne sert qu'aux
// boucles plus courtes que l'avance.
static inline uint32_t rentrer(const sample_zone_t *z, uint32_t pos)
{
    pos -= z->boucle;
    return pos < z->tete + z->boucle ? pos : z->tete + (pos - z->tete) % z->boucle;
}

// Un bloc qui touche la fin de la zone, trame par trame : la dernière de la
// boucle s'interpole avec sa première ; sans boucle, la dernière trame tient
// jusqu'au bout du bloc. Rend 1 si le sample est fini.
// « sens », constant à chaque appel : 1, ou −1 pour une zone lue à l'envers
// (zone_envers).
static inline __attribute__((always_inline)) int lire_bord(const int sens, voix_t *v, const sample_zone_t *z, int stereo,
                                                           int32_t *x, int32_t *xd)
{
    const int16_t *e = z->ech;
    const uint32_t tete = z->tete, boucle = z->boucle, fin = tete + boucle;
    uint32_t pos = v->pos, p = v->frac, pas = v->pas;
    // Une boucle plus courte que l'avance : la même place, sans en faire
    // plusieurs tours par trame (elle a moins de 1 625 trames).
    uint32_t pas_boucle = boucle && (pas >> 16) >= boucle ? pas % (boucle << 16) : pas;
    for (int i = 0; i < BLOC; i++)
    {
        if (pos >= fin && boucle)
            pos = rentrer(z, pos);
        uint32_t suivante = pos + 1;
        if (suivante >= fin)
        {
            if (!boucle)
            {
                const int16_t *q = e + sens * (int32_t)((fin - 1) << stereo);
                for (; i < BLOC; i++)
                {
                    x[i] = q[0];
                    if (stereo)
                        xd[i] = q[1];
                }
                v->zone = ZONE_FINIE;
                return 1;
            }
            suivante = tete;
        }
        int32_t f = (int32_t)(p >> 1);
        const int16_t *q = e + sens * (int32_t)(pos << stereo), *r = e + sens * (int32_t)(suivante << stereo);
        x[i] = q[0] + (((r[0] - q[0]) * f) >> 15);
        if (stereo)
            xd[i] = q[1] + (((r[1] - q[1]) * f) >> 15);
        p += pos < tete ? pas : pas_boucle;
        pos += p >> 16;
        p &= 0xFFFF;
    }
    v->pos = pos;
    v->frac = p;
    return 0;
}

#if MACHINE_FORTE
// Le lecteur fin, au processeur maximum d'une machine forte (l'iPhone) : au
// lieu d'une droite entre deux trames, chaque trame qui sort est la somme de
// ses voisines pesées par un sinus cardinal fenêtré (T_NOYAU), NOYAU_DEMI de
// chaque côté. Ce qu'une droite laisse passer s'en va : les images d'un
// sample à 16 kHz (ce qu'il n'a pas, au-delà de 8 kHz, et qu'on entend en
// grain), et, au-dessus de la racine, les aigus qui se replieraient : le noyau
// s'étire alors d'autant, et coupe plus bas. À la racine, trame pour trame,
// le sample sort tel quel, comme du lecteur de la DS.
//
// Les trames d'avant le début valent la première ; celles d'après la fin, la
// dernière, ou, dans une boucle, celles du début de la boucle (la boucle du Lab
// se referme comme si sa première trame suivait sa dernière). Du calcul
// flottant, que seule une machine forte se permet.

static inline float noyau(float u)
{
    float a = (u < 0 ? -u : u) * NOYAU_PAR;
    if (a >= NOYAU_DEMI * NOYAU_PAR)
        return 0;
    int i = (int)a;
    return T_NOYAU[i] + (T_NOYAU[i + 1] - T_NOYAU[i]) * (a - (float)i);
}

// Un bloc, trame par trame. Rend 1 si le sample est fini. « sens » : 1, ou −1 pour
// une zone lue à l'envers (zone_envers) ; elle est alors toute dans sa boucle, et les
// trames d'avant son début sont celles de la fin du tour.
static __attribute__((noinline)) int lire_fin(const int sens, voix_t *v, const sample_zone_t *z, int stereo, int32_t *x,
                                              int32_t *xd)
{
    const int16_t *e = z->ech;
    const uint32_t tete = z->tete, boucle = z->boucle, fin = tete + boucle;
    uint32_t pos = v->pos, p = v->frac, pas = v->pas;
    uint32_t pas_boucle = boucle && (pas >> 16) >= boucle ? pas % (boucle << 16) : pas;
    // Au-dessus de la racine : le noyau étiré de ce dont on transpose.
    const float etire = pas > 65536 ? (float)pas * (1.0f / 65536.0f) : 1.0f, serre = 1.0f / etire;
    const int demi = (int)((float)NOYAU_DEMI * etire) + 1;
    for (int i = 0; i < BLOC; i++)
    {
        if (pos >= fin && boucle)
            pos = rentrer(z, pos);
        if (pos + 1 >= fin && !boucle)
        {
            const int16_t *q = e + sens * (int32_t)((fin - 1) << stereo);
            for (; i < BLOC; i++)
            {
                x[i] = q[0];
                if (stereo)
                    xd[i] = q[1];
            }
            v->zone = ZONE_FINIE;
            return 1;
        }
        const float t = (float)p * (1.0f / 65536.0f);
        float g = 0, d = 0, somme = 0;
        if (pos >= (uint32_t)demi && pos + (uint32_t)demi < fin)
        {
            // Loin des bords : les trames telles qu'elles sont rangées.
            const int16_t *q = e + sens * (int32_t)((pos + 1 - (uint32_t)demi) << stereo);
            float u = ((float)(1 - demi) - t) * serre;
            for (int j = 1 - demi; j <= demi; j++, u += serre, q += sens * (1 + stereo))
            {
                float c = noyau(u);
                somme += c;
                g += c * (float)q[0];
                if (stereo)
                    d += c * (float)q[1];
            }
        }
        else
        {
            for (int j = 1 - demi; j <= demi; j++)
            {
                float c = noyau(((float)j - t) * serre);
                int64_t k = (int64_t)pos + j;
                if (k < 0)
                    k = sens < 0 && boucle ? boucle - 1 - (-k - 1) % boucle : 0;
                uint32_t q = (uint32_t)k;
                if (q >= fin)
                    q = boucle ? tete + (q - tete) % boucle : fin - 1;
                const int16_t *r = e + sens * (int32_t)(q << stereo);
                somme += c;
                g += c * (float)r[0];
                if (stereo)
                    d += c * (float)r[1];
            }
        }
        // Pesée par la somme du noyau : le niveau ne dépend pas de la place entre deux trames.
        const float n = 1.0f / somme;
        x[i] = (int32_t)lrintf(g * n);
        if (stereo)
            xd[i] = (int32_t)lrintf(d * n);
        p += pos < tete ? pas : pas_boucle;
        pos += p >> 16;
        p &= 0xFFFF;
    }
    v->pos = pos;
    v->frac = p;
    return 0;
}
#endif

// La trame qui suit la dernière que lirait ce bloc : dans la zone, le bloc se
// lit d'une traite.
static inline uint32_t bout_du_bloc(const voix_t *v)
{
    return v->pos + ((v->frac + (BLOC - 1) * v->pas) >> 16) + 1;
}

static inline void avancer_bloc(voix_t *v)
{
    uint32_t p = v->frac + BLOC * v->pas;
    v->pos += p >> 16;
    v->frac = p & 0xFFFF;
}

// À l'envers, et en table d'ondes (synthe_envers, LECTURE_TABLE) : rien de cela n'est
// dans la mémoire rapide de la DS, et une voix lue d'un trait n'en paie rien.

// Une zone lue depuis sa fin est la même retournée : sa dernière trame y est la
// première, et chacune recule. Avec une boucle, on part de sa fin et on y reste : la
// tête, qui la précède, n'est jamais atteinte. v->pos compte dans cette zone-là.
static inline sample_zone_t zone_envers(const sample_zone_t *z, int stereo)
{
    sample_zone_t r = *z;
    r.ech = z->ech + ((z->tete + z->boucle - 1) << stereo);
    if (z->boucle)
        r.tete = 0;
    return r;
}

// Comme lire_dedans, en reculant.
static inline __attribute__((always_inline)) void reculer_dedans(const int canaux, const int16_t *e, uint32_t p,
                                                                  uint32_t pas, int32_t *x, int32_t *xd)
{
    for (int i = 0; i < BLOC; i++)
    {
        const int16_t *q = e - (int32_t)(p >> 16) * canaux;
        int32_t f = (int32_t)((p << 16) >> 17);
        int32_t a = q[0], b = q[-canaux];
        x[i] = a + (((b - a) * f) >> 15);
        if (canaux == 2)
        {
            a = q[1];
            b = q[-1];
            xd[i] = a + (((b - a) * f) >> 15);
        }
        p += pas;
    }
}

static RAREMENT int lire_envers(voix_t *v, const sample_zone_t *zone, int stereo, int32_t *x, int32_t *xd)
{
    const sample_zone_t z = zone_envers(zone, stereo);
#if MACHINE_FORTE
    if (S.proc == PROC_MAX)
        return lire_fin(-1, v, &z, stereo, x, xd);
#endif
    if (bout_du_bloc(v) >= z.tete + z.boucle)
        return lire_bord(-1, v, &z, stereo, x, xd);
    const int16_t *e = z.ech - (int32_t)(v->pos << stereo);
    if (stereo)
        reculer_dedans(2, e, v->frac, v->pas, x, xd);
    else
        reculer_dedans(1, e, v->frac, v->pas, x, xd);
    avancer_bloc(v);
    return 0;
}

// La place d'une voix dans sa table à la fin de ce bloc, comme voix_t.cycle : celle
// que demandent le bloc et ce qui la pousse (les mêmes lois que pour un nuage : grain.h),
// rejointe d'un quart de l'écart par bloc. Un saut du premier cycle au dernier
// passe donc par tous les autres, en quelques millisecondes.
static RAREMENT int32_t cycle_suivant(const voix_t *v, int32_t dernier)
{
    const piste_synthe_t *ps = son_de(v->piste), *sienne = &S.pistes[v->piste];
    const uint8_t *b = ps->grain;
    int32_t place;      // Q15
    if (sienne->geste_place >= 0)
    {
        place = sienne->geste_place * 32768 / 127;      // sous le doigt, rien ne la pousse
    }
    else if (v->cycle >= 0 && (sienne->geste_gel >= 0 ? sienne->geste_gel : b[G_GEL]))
    {
        return v->cycle;
    }
    else
    {
        place = (v->nuage_place >= 0 ? v->nuage_place : b[G_PLACE]) * 32768 / 127;
        place += ps->lfo * (b[G_LFO_PLACE] - 64) / 126;
        place += (env_lue(v->env_f, ps->c.fc) >> 9) * (b[G_ENV_PLACE] - 64) / 63;
        place += (v->vel - 64) * (b[G_VEL_PLACE] - 64) * 16384 / (63 * 63);
        place = borner(place, 0, 32768);
    }
    const int32_t cible = (int32_t)(((int64_t)place * dernier) >> 15);
    if (v->cycle < 0)
        return cible;
    const int32_t ecart = cible - v->cycle;
    return ecart > -256 && ecart < 256 ? cible : v->cycle + ecart / 4;
}

// Des trames d'une table : la même place dans deux cycles voisins (le second est
// « voisin » échantillons plus loin), mêlés d'après la place dans la table (c, Q16, qui
// glisse de dc par trame, sans sortir de ce cycle). « tour » : les trames d'un cycle, et p
// la place dans le cycle, Q16.
static inline __attribute__((always_inline)) uint32_t tourner(const int canaux, int n, const int16_t *q, int32_t voisin,
                                                              uint32_t tour, uint32_t p, uint32_t pas, int32_t c, int32_t dc,
                                                              int32_t *x, int32_t *xd)
{
    const uint32_t bout = tour - 65536;
    uint32_t part = (uint32_t)c << 16 >> 1;         // celle du voisin, dans les bits du haut
    const uint32_t de_plus = (uint32_t)dc << 15;
    do
    {
        const int16_t *a = q + (p >> 16) * (uint32_t)canaux, *b = p >= bout ? q : a + canaux;
        int32_t f = (int32_t)((p << 16) >> 17), m = (int32_t)(part >> 16);
        int32_t u = a[0], w = a[voisin];
        u += ((b[0] - u) * f) >> 15;
        w += ((b[voisin] - w) * f) >> 15;
        *x++ = u + (((w - u) * m) >> 15);
        if (canaux == 2)
        {
            u = a[1];
            w = a[voisin + 1];
            u += ((b[1] - u) * f) >> 15;
            w += ((b[voisin + 1] - w) * f) >> 15;
            *xd++ = u + (((w - u) * m) >> 15);
        }
        part += de_plus;
        p += pas;
        if (p >= tour)
            p -= tour;
    } while (--n);
    return p;
}

#if MACHINE_FORTE
// Le même, finement : le noyau de lire_fin sur un cycle qui se suit lui-même.
static __attribute__((noinline)) uint32_t tourner_fin(const int16_t *e, int stereo, uint32_t long_, int32_t dernier, uint32_t p,
                                                      uint32_t pas, float etire, int32_t c, int32_t dc, int32_t *x, int32_t *xd)
{
    const uint32_t tour = long_ << 16;
    const int32_t un_cycle = (int32_t)long_ << stereo;
    const float serre = 1.0f / etire;
    const int demi = (int)((float)NOYAU_DEMI * etire) + 1;
    const uint32_t recul = (long_ - (uint32_t)(demi - 1) % long_) % long_;
    for (int i = 0; i < BLOC; i++, c += dc)
    {
        const int16_t *q = e + (c >> 16) * un_cycle;
        const int32_t voisin = c < dernier ? un_cycle : 0;
        const float m = (float)(c & 0xFFFF) * (1.0f / 65536.0f), t = (float)(p & 0xFFFF) * (1.0f / 65536.0f);
        float a[2] = { 0, 0 }, b[2] = { 0, 0 }, somme = 0;
        uint32_t la = ((p >> 16) + recul) % long_;
        for (int j = 1 - demi; j <= demi; j++)
        {
            const float n = noyau(((float)j - t) * serre);
            somme += n;
            for (int k = 0; k <= stereo; k++)
            {
                const int16_t *r = q + (la << stereo) + k;
                a[k] += n * (float)r[0];
                b[k] += n * (float)r[voisin];
            }
            if (++la == long_)
                la = 0;
        }
        for (int k = 0; k <= stereo; k++)
            (k ? xd : x)[i] = (int32_t)lrintf((a[k] + (b[k] - a[k]) * m) / somme);
        p += pas;
        if (p >= tour)
            p -= tour;
    }
    return p;
}
#endif

static RAREMENT void lire_table(voix_t *v, const sample_t *s, int stereo, int32_t *x, int32_t *xd)
{
    const int32_t dernier = cycle_dernier(s);
    const uint32_t long_ = s->cycle, tour = long_ << 16;
    // (Une table changée sous la note peut avoir moins de cycles.)
    v->cycle = v->cycle > dernier ? dernier : v->cycle;
    const int32_t apres = cycle_suivant(v, dernier), avant = v->cycle < 0 ? apres : v->cycle, dc = (apres - avant) / BLOC;
    const uint32_t pas = v->pas < tour ? v->pas : v->pas % tour;
    const int16_t *e = s->zones[0].ech;
    uint32_t p = v->pos << 16 | v->frac;
#if MACHINE_FORTE
    if (S.proc == PROC_MAX)
        p = tourner_fin(e, stereo, long_, dernier, p, pas, v->pas > 65536 ? (float)v->pas * (1.0f / 65536.0f) : 1.0f, avant, dc,
                        x, xd);
    else
#endif
    // D'une traite dans le même cycle ; trame par trame dans un bloc qui en change.
    for (int i = 0, c = avant, n = c >> 16 == (c + (BLOC - 1) * dc) >> 16 ? BLOC : 1; i < BLOC; i += n, c += n * dc)
    {
        const int32_t un_cycle = (int32_t)long_ << stereo, voisin = c < dernier ? un_cycle : 0;
        const int16_t *q = e + (c >> 16) * un_cycle;
        if (stereo)
            p = tourner(2, n, q, voisin, tour, p, pas, c, dc, x + i, xd + i);
        else
            p = tourner(1, n, q, voisin, tour, p, pas, c, dc, x + i, xd + i);
    }
    v->pos = p >> 16;
    v->frac = p & 0xFFFF;
    v->cycle = apres;
}

#if AVEC_BANDE
// La bande de TakoTakt Lab (synthe_bande) : un sample lu d'un trait à une vitesse qui
// change, dans les deux sens. Une voix en bande (SENS_BANDE) passe par source_rare :
// rien de ce qui suit n'est dans la mémoire rapide, et aucune autre voix n'en paie rien.
// v->pos y compte toujours depuis le début de la zone, même en reculant.

// Choisis en simulation : un trait régulier au pixel près (2,6 par image à 100 %) donne
// une vitesse à 4 % près, et la bande a 40 ms de retard sur lui.
#define BANDE_IMMOBILE 32       // blocs : le temps dans lequel la bande suit un stylet presque arrêté
#define BANDE_PRES (64 * BLOC)  // trames d'écart, à la hauteur de la note, qui le divisent par deux
#define BANDE_LOIN ((int64_t)1 << 40)   // 16 millions de trames : au-delà, un geste ne se compte plus
#define BANDE_PAS_MAX (1000 << 16)      // l'avance d'une voix par trame : un bloc entier tient sur 32 bits

// Sous le doigt. Ce que le stylet a demandé arrive par images, et au pixel près : la
// bande le reçoit étalé sur la durée d'une image, puis le rejoint sans jamais le
// dépasser (un ressort à l'amorti critique), d'autant plus vite qu'elle en est loin.
// Ainsi un trait régulier donne une vitesse régulière, et un coup sec s'entend. « pas » :
// l'avance de la note qui mène, à 100 %.
static RAREMENT void bande_suivre(bande_piste_t *b, uint32_t pas)
{
    b->depuis++;
    if (b->etale)
    {
        const int64_t part = b->a_venir / b->etale--;
        b->a_venir -= part;
        b->manque += part;
        if (b->manque > BANDE_LOIN || b->manque < -BANDE_LOIN)
            b->manque = b->manque < 0 ? -BANDE_LOIN : BANDE_LOIN;
    }
    const int64_t loin = (b->manque < 0 ? -b->manque : b->manque) / pas;       // en trames, à 100 %
    const int32_t k = loin >= 5 * BANDE_PRES ? 65536 / 4 : (int32_t)(65536 + loin * 65536 / BANDE_PRES) / BANDE_IMMOBILE;
    // En trames du sample par bloc, Q16.
    const int64_t avant = (int64_t)b->vitesse * pas / (BANDE_UN / BLOC);
    int64_t apres = avant + ((k * (((k * b->manque) >> 16) - 2 * avant)) >> 16);
    apres = apres * (BANDE_UN / BLOC) / pas;
    b->vitesse = apres > BANDE_VITE ? BANDE_VITE : apres < -BANDE_VITE ? -BANDE_VITE : (int32_t)apres;
    b->manque -= (avant + (int64_t)b->vitesse * pas / (BANDE_UN / BLOC)) / 2;
}

// Une fois par bloc et par piste, quand la première de ses voix la lit : une bande que
// rien ne lit n'avance pas (bande_reposer la mettra à sa vitesse).
static RAREMENT void bande_avancer(bande_piste_t *b, const voix_t *v)
{
    b->bloc++;
    b->passe = glisser(b->passe, b->passe_voulu);
    if (b->doigt)
    {
        const voix_t *mene = bande_meneuse(b);
        bande_suivre(b, mene && mene->pas ? mene->pas : v->pas);
    }
    else if (b->reste)
    {
        b->vitesse += (bande_cible(b) - b->vitesse) / b->reste--;       // en ligne droite, et juste à l'arrivée
    }
}

// D'une traite, quand le bloc reste loin des bords : comme lire_dedans, l'avance (Q16,
// signée) changeant de ds par trame. Rend la place d'après le bloc.
static inline __attribute__((always_inline)) int32_t derouler(const int canaux, const int16_t *e, int32_t p, int32_t s,
                                                              const int32_t ds, int32_t *x, int32_t *xd)
{
    for (int i = 0; i < BLOC; i++)
    {
        const int16_t *q = e + (p >> 16) * canaux;
        int32_t f = (int32_t)(((uint32_t)p << 16) >> 17);
        int32_t a = q[0], b = q[canaux];
        x[i] = a + (((b - a) * f) >> 15);
        if (canaux == 2)
        {
            a = q[1];
            b = q[3];
            xd[i] = a + (((b - a) * f) >> 15);
        }
        p += s;
        s += ds;
    }
    return p;
}

// Une avance de « a » (Q16) depuis la place d'une voix, les bords compris : la boucle se
// tourne dans les deux sens ; sans elle, la bande bute sur sa première et sa dernière
// trame.
static inline __attribute__((always_inline)) void bande_place(const sample_zone_t *z, uint32_t *pos, uint32_t *frac, int32_t a)
{
    const uint32_t tete = z->tete, boucle = z->boucle, fin = tete + boucle;
    const int32_t q = (int32_t)*frac + a, n = q >> 16;
    const uint32_t f = (uint32_t)q & 0xFFFF;
    if (n < 0 && boucle && *pos >= tete && *pos - tete < (uint32_t)-n)
    {
        const uint32_t manque = ((uint32_t)-n - (*pos - tete)) % boucle;        // reculée d'autant au-delà de la couture
        *pos = manque ? fin - manque : tete;
        *frac = f;
        return;
    }
    if (n < 0 && *pos < (uint32_t)-n)
    {
        *pos = *frac = 0;
        return;
    }
    *pos += (uint32_t)n;
    *frac = f;
    if (boucle)
    {
        if (*pos >= fin)
            *pos = rentrer(z, *pos);
    }
    else if (*pos + 1 >= fin)
    {
        *pos = fin - 1;
        *frac = 0;
    }
}

#if MACHINE_FORTE
// Une trame, finement : le noyau de lire_fin, étiré de l'avance qu'a la bande à cette
// trame-là (32 fois au plus : une bande lancée sur une note très haute).
static void bande_noyau(const sample_zone_t *z, int stereo, uint32_t pos, uint32_t frac, int32_t s, int32_t *x, int32_t *xd)
{
    const uint32_t tete = z->tete, boucle = z->boucle, fin = tete + boucle;
    const float vite = (float)(s < 0 ? -s : s) * (1.0f / 65536.0f), etire = vite > 32 ? 32 : vite > 1 ? vite : 1;
    const float serre = 1.0f / etire, t = (float)frac * (1.0f / 65536.0f);
    const int demi = (int)((float)NOYAU_DEMI * etire) + 1;
    const bool loin = pos >= (uint32_t)demi && pos + (uint32_t)demi < fin;
    float g = 0, d = 0, somme = 0;
    for (int j = 1 - demi; j <= demi; j++)
    {
        int64_t k = (int64_t)pos + j;
        if (!loin)
        {
            // Avant le début, la première trame ; ou, si tout est boucle, la fin du tour.
            if (k < 0)
                k = boucle && !tete ? boucle - 1 - (-k - 1) % boucle : 0;
            else if (k >= fin)
                k = boucle ? tete + (k - tete) % boucle : fin - 1;
        }
        const int16_t *q = z->ech + (k << stereo);
        const float c = noyau(((float)j - t) * serre);
        somme += c;
        g += c * (float)q[0];
        if (stereo)
            d += c * (float)q[1];
    }
    *x = (int32_t)lrintf(g / somme);
    if (stereo)
        *xd = (int32_t)lrintf(d / somme);
}
#endif

// L'usure : deux passe-bas d'un pôle à la suite, puis un souffle, qui se tait avec la
// bande (« allure » : sa vitesse, sur BANDE_UN, sans son signe). À 0, rien ne se
// calcule ; les états suivent le son, pour que l'usure vienne sans clic.
static RAREMENT void user(const bande_piste_t *b, bande_voix_t *t, voix_t *v, int stereo, int32_t allure, int32_t *x,
                          int32_t *xd)
{
    const int32_t a = b->passe, souffle = b->souffle * (allure < BANDE_UN ? allure : BANDE_UN) / BANDE_UN;
    for (int c = 0; c <= stereo; c++, x = xd)
    {
        int32_t u = t->passe[c][0], w = t->passe[c][1];
        if (a >= BANDE_OUVERTE)
        {
            u = w = x[BLOC - 1] * 16;
        }
        else
        {
            for (int i = 0; i < BLOC; i++)
            {
                u += mulw(x[i] * 16 - u, a) * 2;
                w += mulw(u - w, a) * 2;
                x[i] = w >> 4;
            }
        }
        t->passe[c][0] = u;
        t->passe[c][1] = w;
        for (int i = 0; i < BLOC && souffle; i++)
            x[i] += (((int32_t)(hasard_suivant(&v->bruit) >> 16) - 32768) * souffle) >> 15;
    }
}

static RAREMENT int lire_bande(voix_t *v, const sample_zone_t *z, int stereo, int32_t *x, int32_t *xd)
{
    bande_piste_t *b = bande_de(v);
    bande_voix_t *t = bande_de_voix(v);
    const uint32_t tete = z->tete, boucle = z->boucle, fin = tete + boucle;
    if (t->bloc == b->bloc)
        bande_avancer(b, v);
    t->bloc = b->bloc;

    // SPIN : l'élan de cette note, qui monte tant qu'elle est tenue et retombe ensuite.
    const int32_t part = b->spin ? UN_Q24 / b->spin + 1 : UN_Q24;
    t->elan = borner(t->elan + (v->etat == VOIX_RELACHEE && b->spin ? -part : part), 0, UN_Q24);
    const int32_t allure = (int32_t)(((int64_t)b->vitesse * t->elan) >> 24);
    const int64_t voulu = ((int64_t)allure * v->pas) >> 16;
    const int32_t pas = voulu > BANDE_PAS_MAX ? BANDE_PAS_MAX : voulu < -BANDE_PAS_MAX ? -BANDE_PAS_MAX : (int32_t)voulu;
    const int32_t avant = !t->neuve ? t->pas : t->elan < UN_Q24 ? 0 : pas, ds = (pas - avant) / BLOC;
    t->pas = pas;
    t->neuve = false;

    // Où elle en est. (Une zone changée sous la note peut finir plus tôt.)
    uint32_t pos = v->pos, frac = v->frac;
    if (t->butee && boucle && pas < 0)
    {
        pos = fin - 1;          // reculée au-delà de la tête : elle continue dans la boucle
        frac = 0;
        v->raccord = RACCORD_NEUF;
    }
    t->butee = false;
    if (pos >= fin)
    {
        pos = boucle ? rentrer(z, pos) : fin - 1;
        frac = boucle ? frac : 0;
    }

    int bout = 0;
    const uint32_t vite = (uint32_t)(avant < 0 ? -avant : avant), vite2 = (uint32_t)(pas < 0 ? -pas : pas);
    const uint32_t loin = (((vite > vite2 ? vite : vite2) * BLOC) >> 16) + 2, bas = boucle && pos >= tete ? tete : 0;
#if MACHINE_FORTE
    const bool fine = S.proc == PROC_MAX;
#else
    const bool fine = false;
#endif
    if (!fine && pos - bas >= loin && pos + loin < fin)
    {
        const int16_t *e = z->ech + (pos << stereo);
        const int32_t p = stereo ? derouler(2, e, (int32_t)frac, avant, ds, x, xd) : derouler(1, e, (int32_t)frac, avant, ds, x, xd);
        pos += (uint32_t)(p >> 16);
        frac = (uint32_t)p & 0xFFFF;
    }
    else
    {
        // (Posée sur sa dernière trame, sans boucle : elle y est, sans fraction.)
        if (!boucle && pos == fin - 1)
            frac = 0;
        for (int i = 0, s = avant; i < BLOC; i++, s += ds)
        {
            // Au bout où elle va, elle tient sa trame, telle quelle. (La première d'une
            // boucle sans tête n'en est pas un : la dernière la suit.)
            bout = s < 0 ? -(!(pos | frac) && (tete || !boucle)) : !boucle && pos == fin - 1;
#if MACHINE_FORTE
            if (fine && !bout)
                bande_noyau(z, stereo, pos, frac, s, x + i, xd + i);
            else
#endif
            {
                const uint32_t suivante = pos + 1 < fin ? pos + 1 : boucle ? tete : pos;
                const int16_t *q = z->ech + (pos << stereo), *r = z->ech + (suivante << stereo);
                const int32_t f = (int32_t)(frac >> 1);
                x[i] = q[0] + (((r[0] - q[0]) * f) >> 15);
                if (stereo)
                    xd[i] = q[1] + (((r[1] - q[1]) * f) >> 15);
            }
            bande_place(z, &pos, &frac, s);
        }
        t->butee = bout < 0;
    }
    v->pos = pos;
    v->frac = frac;
    // Sous le doigt, elle glisse au bout de la prise : ce qu'il tire au-delà est perdu.
    if (bout && !boucle && b->doigt && (bout > 0) == (b->manque > 0) && v == bande_meneuse(b))
        b->manque = b->a_venir = 0;
    user(b, t, v, stereo, allure < 0 ? -allure : allure, x, xd);

    // Arrêtée (ou SPIN ôté entre-temps) : la note relâchée peut s'éteindre.
    if (v->etat == VOIX_RELACHEE && v->etape_a != ETAPE_RELACHE && (!b->spin || !(avant | pas)))
        v->etape_a = v->etape_f = v->etape_h = ETAPE_RELACHE;
    // Au bout où la menait sa vitesse, sans que rien ne la tienne : c'est la fin.
    if (!boucle && !b->doigt && bout && (bout < 0 ? pas < 0 && bande_sienne(b) < 0 : pas > 0 && bande_sienne(b) > 0))
    {
        v->zone = ZONE_FINIE;
        return 1;
    }
    return 0;
}
#endif

// Une voix qui ne se lit pas d'un trait à l'endroit (ou plus du tout : le silence qui
// suit la fin d'un sample).
static RAREMENT int source_rare(voix_t *v, const sample_t *s, int stereo, int32_t *x, int32_t *xd)
{
    if (v->zone == ZONE_FINIE)
    {
        memset(x, 0, BLOC * sizeof(int32_t));
        if (v->stereo)
            memset(xd, 0, BLOC * sizeof(int32_t));
        return 0;
    }
#if AVEC_BANDE
    if (v->sens == SENS_BANDE)
        return lire_bande(v, &s->zones[v->zone - 1], stereo, x, xd);
#endif
    if (v->sens == SENS_ENVERS)
        return lire_envers(v, &s->zones[v->zone - 1], stereo, x, xd);
    lire_table(v, s, stereo, x, xd);
    return 0;
}

// La source d'une voix à sample sur un bloc : la gauche dans x et, pour une
// voix stéréo, la droite dans xd. Rend 1 si le sample finit dans ce bloc.
static __attribute__((noinline)) int source_sample(voix_t *v, const sample_t *s, int32_t *x, int32_t *xd)
{
    int fini = 0, stereo = s->canaux - 1;
    if (v->zone == ZONE_FINIE || v->sens)
    {
        fini = source_rare(v, s, stereo, x, xd);
    }
    else
    {
        const sample_zone_t *z = &s->zones[v->zone - 1];
#if MACHINE_FORTE
        if (S.proc == PROC_MAX)
            fini = lire_fin(1, v, z, stereo, x, xd);
        else
#endif
        if (bout_du_bloc(v) >= z->tete + z->boucle)
        {
            fini = lire_bord(1, v, z, stereo, x, xd);
        }
        else
        {
            const int16_t *e = z->ech + (v->pos << stereo);
            if (stereo)
                lire_dedans(2, e, v->frac, v->pas, x, xd);
            else
                lire_dedans(1, e, v->frac, v->pas, x, xd);
            avancer_bloc(v);
        }
    }
    if (v->stereo && !stereo)
        memcpy(xd, x, BLOC * sizeof(int32_t));
    return fini;
}

#if AVEC_GRAINS
// Les nuages (grain.h) : une voix dont la piste se lit par grains prend son son
// là, à la place de lire_fin. Ce fichier dit au moteur ce qui entoure chaque
// nuage : le sample et sa hauteur, le LFO, l'enveloppe et la vélocité, les gestes,
// le tempo.

// Un nuage pour toute une piste : ce qui naît dans ce bloc, et entre combien de
// voix le partager. Rien de cela ne sert au bloc suivant.
static struct
{
    int voix, nb;
    grain_naissance_t nais[GRAIN_NAISSANCES];
} PARTAGE[NB_PISTES];
static uint8_t RANGS[VOIX_MAX];     // le tour de chaque voix dans ce partage

// Une poussée réglée de 0 à 127, 64 au milieu : de −1 à 1.
static inline double poussee(uint8_t v)
{
    return (v - 64) * (1.0 / 63.0);
}

// Le bloc du nuage d'une voix, gestes compris, et ce qui l'entoure. « h » : la
// hauteur du second sample (celle du premier est dans v->pas).
static void entourer(const voix_t *v, const piste_synthe_t *ps, int32_t h, uint8_t b[GRAIN_OCTETS], grain_entree_t *e)
{
    const piste_synthe_t *sienne = &S.pistes[v->piste];
    memcpy(b, ps->grain, GRAIN_OCTETS);
    memset(e, 0, sizeof(*e));
    e->source[0] = grain_source_zone(&ps->sample, v->zone - 1);
    e->pas[0] = v->pas / 65536.0;
    if (ps->sample2.nb_zones)
    {
        int note = v->note;
#if !LABO
        note += (ps->c.ecart2 + 128) >> 8;      // comme prendre_source
#endif
        int zone = sample_zone_de(&ps->sample2, note);
        e->source[1] = grain_source_zone(&ps->sample2, zone);
        e->pas[1] = pas_sample(&ps->sample2, &ps->sample2.zones[zone], h) / 65536.0;
    }
    e->allure = 1;
    if (b[G_SUIVRE] && ps->boucle_trames)
        e->allure = (double)ps->boucle_trames / ps->boucle_pas / S.grain_temps.trames;
    const double lfo = ps->lfo * (1.0 / 32768.0);
    e->place = lfo * poussee(b[G_LFO_PLACE]) / 2 + env_lue(v->env_f, ps->c.fc) * (1.0 / UN_Q24) * poussee(b[G_ENV_PLACE])
               + poussee(v->vel) * poussee(b[G_VEL_PLACE]) / 2;
    e->taille = lfo * poussee(b[G_LFO_TAILLE]) * 2;
    e->max = S.nb_nuages ? GRAINS_SYNTHE / S.nb_nuages : GRAINS_SYNTHE;
    e->temps = &S.grain_temps;

    int place = b[G_NUAGE] ? sienne->tete_place : v->nuage_place;
    if (place >= 0)
        b[G_PLACE] = (uint8_t)place;
    if (sienne->geste_place >= 0)
    {
        b[G_PLACE] = (uint8_t)sienne->geste_place;
        e->place_tenue = true;
    }
    if (sienne->geste_taille >= 0)
    {
        b[G_TAILLE] = (uint8_t)sienne->geste_taille;
        e->taille = 0;
    }
    if (sienne->geste_gel >= 0)
        b[G_GEL] = (uint8_t)sienne->geste_gel;
}

// La plus récente des voix d'une piste qui se partagent un nuage (elle le mène),
// et leur nombre ; chacune prend son rang.
static const voix_t *meneuse(int piste, int *combien)
{
    const voix_t *derniere = NULL;
    *combien = 0;
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat == VOIX_LIBRE || v->piste != piste || !en_nuage(v) || !son_de(piste)->grain[G_NUAGE])
            continue;
        RANGS[i] = (uint8_t)(*combien)++;
        if (!derniere || v->age > derniere->age)
            derniere = v;
    }
    return derniere;
}

// Avant les voix : combien de nuages, et les naissances de ceux qu'on partage.
static __attribute__((noinline)) void preparer_nuages(void)
{
    const voix_t *menent[NB_PISTES];
    S.nb_nuages = 0;
    for (int p = 0; p < NB_PISTES; p++)
    {
        menent[p] = meneuse(p, &PARTAGE[p].voix);
        PARTAGE[p].nb = 0;
        S.nb_nuages += menent[p] != NULL;
    }
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        S.nb_nuages += v->etat != VOIX_LIBRE && en_nuage(v) && !menent[v->piste];
    }
    for (int p = 0; p < NB_PISTES; p++)
    {
        if (!menent[p])
            continue;
        uint8_t b[GRAIN_OCTETS];
        grain_entree_t e;
        entourer(menent[p], son_de(p), menent[p]->hauteur, b, &e);
        PARTAGE[p].nb = grain_tete_bloc(&S.pistes[p].tete, b, &e, PARTAGE[p].nais);
    }
}

// La source d'une voix en nuage, des deux côtés, sur un bloc.
static __attribute__((noinline)) void source_nuage(voix_t *v, const piste_synthe_t *ps, int32_t h, int32_t *x, int32_t *xd)
{
    grain_nuage_t *n = nuage_de(v);
    uint8_t b[GRAIN_OCTETS];
    grain_entree_t e;
    float g[BLOC], d[BLOC];
    entourer(v, ps, h, b, &e);
    if (b[G_NUAGE])
    {
        // À chacune sa part des naissances, l'une après l'autre : trois notes
        // sonnent trois fois plus clairsemées, pas trois fois moins fort.
        const int piste = v->piste, voix = PARTAGE[piste].voix;
        const uint32_t rang = RANGS[v - S.voix];
        if (v->nuage_entre)
        {
            grain_naissance_t q;
            grain_rejoindre(&S.pistes[piste].tete, b, &e, &q);
            q.ensemble /= (float)voix;
            grain_naitre(n, b, &e, &q);
            v->nuage_entre = 0;
        }
        for (int k = 0; k < PARTAGE[piste].nb; k++)
        {
            grain_naissance_t *q = &PARTAGE[piste].nais[k];
            if (q->rang % (uint32_t)voix != rang)
                continue;
            q->ensemble /= (float)voix;
            grain_naitre(n, b, &e, q);
        }
        grain_lire(n, &e, g, d);
    }
    else
    {
        grain_bloc(n, b, &e, g, d);
    }
    for (int i = 0; i < BLOC; i++)
    {
        x[i] = borner((int)lrintf(g[i]), -(1 << 18), 1 << 18);
        xd[i] = borner((int)lrintf(d[i]), -(1 << 18), 1 << 18);
    }
}

// Le son joué ailleurs : la tête avance, aucun grain n'est lu.
static void nuage_muet(voix_t *v, const piste_synthe_t *ps)
{
    uint8_t b[GRAIN_OCTETS];
    grain_entree_t e;
    entourer(v, ps, v->hauteur, b, &e);
    nuage_de(v)->nb = 0;
    v->nuage_entre = 0;
    int combien;
    if (!b[G_NUAGE])
        grain_tete_muette(&nuage_de(v)->tete, b, &e);
    else if (meneuse(v->piste, &combien) == v)
        grain_tete_muette(&S.pistes[v->piste].tete, b, &e);
}
#endif

// Une voix qui sonnait et change de source, ou de place dans son sample (une
// note rejouée, la fin d'un sample) : l'écart entre ce qu'elle donnait et ce
// qu'elle donne s'ajoute, puis s'éteint d'un quart par bloc. Sans lui, un
// claquement. (Q8 : les pas de la rampe ne s'entendent pas.)
static void raccorder(voix_t *v, int32_t *x, int32_t *xd)
{
    if (v->raccord == RACCORD_NEUF)
    {
        v->saut_g = borner(v->fin_g - x[0], -(1 << 18), 1 << 18) * 256;
        if (v->stereo)
            v->saut_d = borner(v->fin_d - xd[0], -(1 << 18), 1 << 18) * 256;
    }
    v->raccord--;
    int32_t *y = x, *saut = &v->saut_g;
    for (int cote = 0; cote <= v->stereo; cote++, y = xd, saut = &v->saut_d)
    {
        int32_t s = *saut, apres = v->raccord ? s - s / 4 : 0, ds = (apres - s) / BLOC;
        for (int i = 0; i < BLOC; i++)
        {
            y[i] += s >> 8;
            s += ds;
        }
        *saut = apres;
    }
}

// Ce qui suit la source d'une voix qui lit un sample, ou qui en a lu un.
static __attribute__((noinline)) void apres_sample(voix_t *v, int sample_fini, int32_t *x, int32_t *xd)
{
    if (v->stereo && !v->zone)
        memcpy(xd, x, BLOC * sizeof(int32_t));      // revenue aux oscillateurs : les deux côtés pareils
    if (v->raccord)
        raccorder(v, x, xd);
    if (v->stereo)
        v->fin_d = xd[BLOC - 1];
    if (sample_fini)
        v->raccord = RACCORD_NEUF;                  // de sa dernière trame au silence
}
#endif

#if VOIX_EN_PLUS
// L'iPhone au processeur maximum : les oscillateurs d'une voix se calculent
// à deux fois la fréquence (deux demi-blocs par bloc, les avances de phase de
// moitié), puis reviennent à celle de la DS par le filtre demi-bande T_DECIM.
// Ce qu'ils font au-delà de la moitié de la fréquence de la DS (les aigus de
// la FM, de la synchro, de l'anneau, des scies et des carrés) ne se replie
// plus dans ce qu'on entend ; leurs sinus lisent la table fine. Le filtre, la
// saturation et le gain restent ceux de la DS : le son garde sa couleur.
// Mêmes cas que rendre_voix, dans le même ordre (un changement de l'un se
// reporte dans l'autre).

// Un oscillateur fin : le sinus sur la table fine, les autres formes comme osc().
static void osc_fin(int ajouter, int32_t *x, int forme, uint32_t *phase, uint32_t inc, uint32_t inv,
                    uint32_t largeur, uint32_t *bruit, int32_t gain)
{
    if (forme != FORME_SINUS)
    {
        if (ajouter)
            osc_ajouter(x, forme, phase, inc, inv, largeur, bruit, gain);
        else
            osc_ecrire(x, forme, phase, inc, inv, largeur, bruit, gain);
        return;
    }
    uint32_t p = *phase;
    for (int i = 0; i < BLOC; i++)
    {
        int32_t s = (T_SINUS_FIN[p >> (32 - SINUS_FIN_BITS)] * gain) >> 7;
        x[i] = ajouter ? x[i] + s : s;
        p += inc;
    }
    *phase = p;
}

// La FM, sur la sinusoïde fine.
static void fm_fin(int32_t *x, const int32_t *mod, uint32_t *phase, uint32_t inc, uint32_t indice,
                   int32_t d_indice, int32_t m1, int32_t m2)
{
    uint32_t p = *phase;
    for (int i = 0; i < BLOC; i++)
    {
        int32_t b = mod[i];
        int32_t s = T_SINUS_FIN[(p + (uint32_t)b * indice) >> (32 - SINUS_FIN_BITS)];
        x[i] = (s * m1 + b * m2) >> 7;
        indice += (uint32_t)d_indice;
        p += inc;
    }
    *phase = p;
}

// Un demi-bloc : BLOC échantillons fins.
static void demi_bloc_fin(voix_t *v, const cuit_t *c, int32_t *x, int32_t *b, uint32_t inc1, uint32_t inv1,
                          uint32_t inc2, uint32_t inv2, uint32_t largeur, uint32_t indice, int32_t d_indice)
{
    int32_t m1 = c->m1, m2 = c->m2;
    switch (c->mode)
    {
        case MODE_SYNC:
            if (m2)
                synchro_esclave(c->forme2, x, v->ph1, inc1, inv1, &v->ph2, inc2, inv2, largeur, m2);
            else
                memset(x, 0, BLOC * sizeof(int32_t));
            if (m1)
                osc_fin(1, x, c->forme1, &v->ph1, inc1, inv1, largeur, &v->bruit, m1);
            else
                v->ph1 += inc1 * BLOC;
            break;
        case MODE_FM:
            osc_fin(0, b, c->forme2, &v->ph2, inc2, inv2, largeur, &v->bruit, 128);
            fm_fin(x, b, &v->ph1, inc1, indice, d_indice, m1, m2);
            break;
        case MODE_ANNEAU:
            osc_fin(0, x, c->forme1, &v->ph1, inc1, inv1, largeur, &v->bruit, 128);
            osc_fin(0, b, c->forme2, &v->ph2, inc2, inv2, largeur, &v->bruit, 128);
            anneau(x, b, m1, m2);
            break;
        default:
            // Le bruit, deux fois plus large, perdrait 3 dB au retour : rehaussé d'autant.
            if (c->forme1 == FORME_BRUIT)
                m1 = (m1 * 181) >> 7;
            if (c->forme2 == FORME_BRUIT)
                m2 = (m2 * 181) >> 7;
            if (m1 && m2 && c->forme1 != FORME_BRUIT && c->forme2 != FORME_BRUIT && c->forme1 != FORME_SINUS
                && c->forme2 != FORME_SINUS
                && osc_deux(c->forme1, c->forme2, x, &v->ph1, inc1, inv1, &v->ph2, inc2, inv2, largeur, m1, m2))
                break;
            if (m1)
                osc_fin(0, x, c->forme1, &v->ph1, inc1, inv1, largeur, &v->bruit, m1);
            if (m2 && m1)
                osc_fin(1, x, c->forme2, &v->ph2, inc2, inv2, largeur, &v->bruit, m2);
            else if (m2)
                osc_fin(0, x, c->forme2, &v->ph2, inc2, inv2, largeur, &v->bruit, m2);
            else if (!m1)
                memset(x, 0, BLOC * sizeof(int32_t));
            break;
    }
    ajouter_le_sub(v, c, x, inc1, inv1, 1);
    if (c->bruit)
        ajouter_bruit(x, &v->bruit, (niveau_bruit(v, c) * 181) >> 7);
}

// Les oscillateurs d'une voix, finement, ramenés dans x (BLOC trames).
static void oscillateurs_fins(voix_t *v, const cuit_t *c, int32_t *x, uint32_t inc1, uint32_t inv1, uint32_t inc2,
                              uint32_t inv2, uint32_t largeur, int32_t env)
{
    // Un échantillon fin dure une demi-trame : l'avance de moitié, 2^48 /
    // avance du double (une note dépasse 8 Hz : il tient sur 32 bits).
    inc1 >>= 1;
    inc2 >>= 1;
    inv1 <<= 1;
    inv2 <<= 1;
    int32_t indice = c->mode == MODE_FM ? borner(c->fm + env, 0, 1 << 18) : v->indice;
    int32_t d_indice = (indice - v->indice) / (2 * BLOC);
    // À la suite de ce que le filtre demi-bande garde du bloc d'avant.
    int32_t y[DECIM_L - 1 + 2 * BLOC], b[BLOC];
    memcpy(y, v->decim, sizeof(v->decim));
    int32_t *fin = y + DECIM_L - 1;
    for (int h = 0; h < 2; h++)
        demi_bloc_fin(v, c, fin + h * BLOC, b, inc1, inv1, inc2, inv2, largeur,
                      (uint32_t)(v->indice + d_indice * BLOC * h), d_indice);
    v->indice = indice;
    // Une trame sur deux : la sortie j filtre les échantillons 2j à
    // 2j + DECIM_L − 1 (le filtre est symétrique, nul aux écarts pairs).
    for (int j = 0; j < BLOC; j++)
    {
        const int32_t *e = y + 2 * j;
        int64_t s = (int64_t)e[DECIM_M] * T_DECIM[DECIM_M];
        for (int m = 1; m <= DECIM_M; m += 2)
            s += (int64_t)(e[DECIM_M - m] + e[DECIM_M + m]) * T_DECIM[DECIM_M + m];
        x[j] = (int32_t)(s >> 16);
    }
    memcpy(v->decim, y + 2 * BLOC, sizeof(v->decim));
}
#endif

// La glisse d'une voix vers sa note, sur un bloc.
static inline __attribute__((always_inline)) void voix_glisser(voix_t *v, const cuit_t *c)
{
    if (c->glisse)
    {
        int32_t ecart = (int32_t)(((int64_t)(v->hauteur - v->cible) * c->glisse) >> 24);
        v->hauteur = (ecart > -2 && ecart < 2) ? v->cible : v->cible + ecart;
    }
    else
    {
        v->hauteur = v->cible;
    }
}

// Les oscillateurs d'une voix selon le mode, sur un bloc.
static inline __attribute__((always_inline)) void oscillateurs(voix_t *v, const cuit_t *c, int32_t x[BLOC],
                                                                uint32_t inc1, uint32_t inv1, uint32_t inc2,
                                                                uint32_t inv2, uint32_t largeur, int32_t env)
{
    int32_t b[BLOC];
    int32_t m1 = c->m1, m2 = c->m2;
    switch (c->mode)
    {
        case MODE_SYNC:
            // Le maître avance même muet : c'est lui qui remet l'esclave à zéro.
            if (m2)
                synchro_esclave(c->forme2, x, v->ph1, inc1, inv1, &v->ph2, inc2, inv2, largeur, m2);
            else
                memset(x, 0, BLOC * sizeof(int32_t));
            if (m1)
                osc_ajouter(x, c->forme1, &v->ph1, inc1, inv1, largeur, &v->bruit, m1);
            else
                v->ph1 += inc1 * BLOC;
            break;
        case MODE_FM:
        {
            int32_t indice = borner(c->fm + env, 0, 1 << 18);
            osc_ecrire(b, c->forme2, &v->ph2, inc2, inv2, largeur, &v->bruit, 128);
            fm(x, b, &v->ph1, inc1, (uint32_t)v->indice, (indice - v->indice) / BLOC, m1, m2);
            v->indice = indice;
            break;
        }
        case MODE_ANNEAU:
            osc_ecrire(x, c->forme1, &v->ph1, inc1, inv1, largeur, &v->bruit, 128);
            osc_ecrire(b, c->forme2, &v->ph2, inc2, inv2, largeur, &v->bruit, 128);
            anneau(x, b, m1, m2);
            break;
        default:
            if (m1 && m2 && c->forme1 != FORME_BRUIT && c->forme2 != FORME_BRUIT
                && osc_deux(c->forme1, c->forme2, x, &v->ph1, inc1, inv1, &v->ph2, inc2, inv2, largeur, m1, m2))
                break;
            if (m1)
                osc_ecrire(x, c->forme1, &v->ph1, inc1, inv1, largeur, &v->bruit, m1);
            if (m2 && m1)
                osc_ajouter(x, c->forme2, &v->ph2, inc2, inv2, largeur, &v->bruit, m2);
            else if (m2)
                osc_ecrire(x, c->forme2, &v->ph2, inc2, inv2, largeur, &v->bruit, m2);
            else if (!m1)
                memset(x, 0, BLOC * sizeof(int32_t));
            break;
    }
}

#if SAMPLES && !LABO
// Les mêmes, pour une voix qui a lu un sample (il vient d'être ôté) : le temps
// de se raccorder, ou jusqu'à sa fin si elle est restée stéréo.
static RAREMENT void oscillateurs_retour(voix_t *v, const cuit_t *c, int32_t x[BLOC], uint32_t inc1, uint32_t inv1,
                                         uint32_t inc2, uint32_t inv2, uint32_t largeur, int32_t env)
{
    oscillateurs(v, c, x, inc1, inv1, inc2, inv2, largeur, env);
}
#endif

// « sample » : la voix en lit un, ou en a lu un (voix_a_sample). Constant à
// chaque appel, sauf dans le Lab : deux fonctions en sortent (rendre_voix), et
// une voix d'oscillateurs ne paie rien de ce qui suit pour les samples.
static inline __attribute__((always_inline)) void rendre(const bool sample, voix_t *v, int32_t *dest)
{
    piste_synthe_t *ps = son_de(v->piste);
    // Le compilateur recalculerait sinon cette adresse (une multiplication par
    // la taille de piste_synthe_t) à chaque réglage lu : une dizaine de fois.
    __asm__("" : "+r"(ps));
    const cuit_t *c = &ps->c;

    int fini = voix_avancer(v, c);
    voix_glisser(v, c);

    int32_t h = v->hauteur + v->ecart + ps->m_hauteur;
#if LABO
    h += pile_hauteur(v, c, v->derive, ps->decalage.hauteur);
#endif
    // L'enveloppe de la hauteur : celle des deux oscillateurs (mélange, anneau),
    // celle de l'esclave (synchro), ou l'indice (FM), que les LFO poussent aussi.
    int32_t env = c->env_mod ? env_hauteur(v, c, v->env_h) : 0;
    int32_t h1 = h, h2 = h + c->ecart2;
    if (c->mode == MODE_MIX || c->mode == MODE_ANNEAU)
    {
        h1 += env;
        h2 += env;
    }
    else if (c->mode == MODE_SYNC)
    {
        h2 += env;
    }
    else
    {
        env += ps->m_indice;
    }
#if SAMPLES
    if (sample && v->zone)
    {
#if !LABO
        h1 += c->ecart2;                // les demi-tons et le désaccord le transposent, sub compris
#endif
        if (v->zone == ZONE_FINIE)
            fini |= !v->raccord;        // lu jusqu'au bout, et son raccord éteint
        else if (h1 != v->h1 || !v->pas)
            v->pas = pas_sample(&ps->sample, &ps->sample.zones[v->zone - 1], h1);
    }
#endif
    // L'avance de phase ne se recalcule que si la hauteur a bougé (sans
    // vibrato, glisse ni enveloppe de hauteur, elle ne bouge pas).
    if (h1 != v->h1)
    {
        hauteur_vers_inc(h1, &v->inc1, &v->inv1);
        v->h1 = h1;
    }
    if (h2 != v->h2)
    {
        hauteur_vers_inc(h2, &v->inc2, &v->inv2);
        v->h2 = h2;
    }
    uint32_t inc1 = v->inc1, inv1 = v->inv1, inc2 = v->inc2, inv2 = v->inv2;
#if LABO
    // La boucle fermée : où chaque phase sera à la fin du bloc. (L'esclave de la
    // synchro suit son maître.)
    uint32_t suite1 = v->ph1, suite2 = v->ph2, suite3 = v->ph3;
    v->inc3 = inc1 >> (c->sub_sorte >= SUB_CARRE_2 ? 2 : 1);
    if (S.boucle)
    {
        if (S.boucle_debut)
            boucle_accorder(v, ps);
        suite1 += boucle_avance(v, 0, &inc1);
        if (c->mode != MODE_SYNC)
            suite2 += boucle_avance(v, 1, &inc2);
        suite3 += boucle_avance(v, 2, &v->inc3);
    }
    v->derive[0] += v->derive_pas[0];
    v->derive[1] += v->derive_pas[1];
#endif

    int32_t d = c->largeur + ps->m_largeur;
    d = borner(d, 3277, 62259);
    uint32_t largeur = (uint32_t)d << 16;

    // Filtre : coupure du bloc, puis ses coefficients (filtre d'état à
    // intégrateurs trapézoïdaux, stable à toute coupure).
    int32_t coupure = c->coupure
                      + (int32_t)(((int64_t)c->env_filtre * env_lue(v->env_f, c->fc)) >> 24)
                      + (((v->note - 60) * 256 * c->suivi) >> 7)
                      + (((v->vel - 64) * c->vel_f * 3) >> 2)
                      + ps->m_filtre;
    coupure = borner(coupure, 0, 130 * 256);
    int n = coupure >> 8, f = coupure & 255;
    int32_t g = T_G[n] + (((T_G[n + 1] - T_G[n]) * f) >> 8);
    int32_t k = c->k;
    uint32_t den = 65536 + (uint32_t)(((int64_t)g * (g + k)) >> 16);
    int32_t a1 = (int32_t)diviser_ffffffff(den);    // den < 2^22
    int32_t a2 = mulq16(g, a1);
    int32_t a3 = mulq16(g, a2);

    // Gain : enveloppe × vélocité × volume × unisson × trémolo, glissé sur le bloc.
    int32_t e = env_lue(v->env_a, c->ac) >> 9;
    int32_t velg = 32767 - (((127 - v->vel) * c->vel) << 1);
    // Sur 32 bits : e ≤ 32 768, velg et le volume < 32 768, le facteur du
    // trémolo ≤ 32 768 ; aucun produit n'atteint 2^31.
    int32_t gain = (((e * velg) >> 15) * ps->volume) >> 15;
#if LABO
    if (v->pile_nb)
        gain = (gain * pile_gain(v, ps)) >> 15;
    else
#endif
    gain = (gain * c->gain_uni) >> 7;
    gain = (gain * ps->m_volume) >> 15;
    if (fini)
        gain = 0;
    gain = borner(gain, 0, 32767);
    int32_t gc = v->gain;
    int32_t dg = (gain - gc) / BLOC;

    // Les oscillateurs (au processeur maximum, ceux du calcul fin)
    int32_t x[BLOC];
#if SAMPLES
    // Ou un sample (lu finement au processeur maximum d'une machine forte :
    // lire_fin) ; xd : la droite d'une voix stéréo.
    int32_t xd[BLOC];
    int sample_fini = 0;
#endif
#if VOIX_EN_PLUS
    if (S.proc == PROC_MAX && !(sample && lit_un_sample(v)))
#if SAMPLES
        // Revenue d'un sample : deux blocs pour rien remplissent d'abord le
        // filtre demi-bande. Il rend une trame 23 trames plus tard : sans
        // eux, le son arriverait d'un coup, une fois l'écart pris.
        for (int n = sample && v->raccord == RACCORD_NEUF ? 3 : 1; n; n--)
#endif
        oscillateurs_fins(v, c, x, inc1, inv1, inc2, inv2, largeur, env);
    else
#endif
    {
#if SAMPLES
#if AVEC_GRAINS
    if (sample && en_nuage(v))
        source_nuage(v, ps, h1, x, xd);
    else
#endif
    if (sample && v->zone)
        sample_fini = source_sample(v, &ps->sample, x, xd);
#if !LABO
    else if (sample)
        oscillateurs_retour(v, c, x, inc1, inv1, inc2, inv2, largeur, env);
#endif
    else
#endif
        oscillateurs(v, c, x, inc1, inv1, inc2, inv2, largeur, env);
#if SAMPLES
    // Le sub et le bruit vont des deux côtés d'une voix stéréo : sa droite les
    // attend, moins la gauche.
    const bool des_deux_cotes = sample && v->stereo && v->zone && (c->sub | c->bruit);
    if (des_deux_cotes)
        for (int i = 0; i < BLOC; i++)
            xd[i] -= x[i];
#endif
    ajouter_le_sub(v, c, x, inc1, inv1, 0);
    if (c->bruit)
        ajouter_bruit(x, &v->bruit, niveau_bruit(v, c));
#if SAMPLES
    if (des_deux_cotes)
        for (int i = 0; i < BLOC; i++)
            xd[i] += x[i];
#endif
    }

#if SAMPLES
    if (sample)
        apres_sample(v, sample_fini, x, xd);
    v->fin_g = x[BLOC - 1];
#endif

    // Ce qui sert rarement passe avant le filtre, sur place : le lo-fi, une autre
    // saturation que la douce (elle, le filtre la fait en passant).
    int32_t sat = c->sat;
    if (c->lofi | (sat ? c->sat_sorte : 0))
    {
        colorer(c, x);
#if SAMPLES
        if (sample && v->stereo)
            colorer(c, xd);
#endif
        if (c->sat_sorte)
            sat = 0;
    }

#if SAMPLES
    // Une voix stéréo passe deux fois par le filtre et le gain : la gauche,
    // puis la droite (ses états prennent la place des autres), chacune baissée
    // si l'unisson étale la voix de l'autre côté.
    const int32_t gain_avant = gc;
    const int stereo = sample && v->stereo;
    for (int cote = 0;; cote++)
    {
    if (stereo)
    {
        int32_t avant = 16384, apres = 16384;
        if (v->cote == (cote ? COTE_GAUCHE : COTE_DROITE))
        {
#if LABO
            if (v->pile_nb)
            {
                avant -= pile_part(v, ps->pile_largeur_avant) >> 1;
                apres -= pile_part(v, ps->pile_largeur) >> 1;
            }
            else
#endif
            {
                avant -= ps->etale_avant;
                apres -= ps->etale;
            }
        }
        gc = (gain_avant * avant) >> 14;
        dg = (((gain * apres) >> 14) - gc) / BLOC;
    }
#endif
    // Coefficients en Q15 (a1 ≤ 1, a2 ≤ 1/2, a3 ≤ 1), k en Q14 (k ≤ 2).
    etat_filtre_t ef = { v->ic1, v->ic2, a1 >= 65535 ? 32767 : (a1 + 1) >> 1, (a2 + 1) >> 1,
                         a3 >= 65535 ? 32767 : (a3 + 1) >> 1, k >= 131072 ? 32767 : k >> 2, gc, dg };
    // Une boucle par sorte de filtre, avec ou sans saturation : pas de test
    // à chaque échantillon.
    int filtre = c->filtre;
    int32_t *sortie = dest;
#if SAMPLES
    // À 24 dB : le passe-bas deux fois. Les états du second sont ceux de la droite
    // d'une voix stéréo, qui n'en a donc qu'un.
    int32_t milieu[BLOC];
    const bool deux = filtre == FILTRE_BAS_24 && !(sample && v->stereo);
    if (deux)
    {
        memset(milieu, 0, sizeof(milieu));
        sortie = milieu;
        ef.gc = 32767;
        ef.dg = 0;
    }
#endif
    if (filtre == FILTRE_BAS_24)
        filtre = FILTRE_BAS;
    switch (filtre * 2 + (sat ? 1 : 0))
    {
        FILTRE(0, 0) FILTRE(0, 1)
        FILTRE(1, 0) FILTRE(1, 1)
        FILTRE(2, 0) FILTRE(2, 1)
        FILTRE(4, 0) FILTRE(4, 1)
        default: break;
    }
#if SAMPLES
    if (deux)
        second_filtre(v, ef, gc, dg, milieu, dest);
#endif

    v->ic1 = borner(ef.ic1, -(1 << 24), 1 << 24);
    v->ic2 = borner(ef.ic2, -(1 << 24), 1 << 24);
#if SAMPLES
    if (!stereo)
        break;
    int32_t ic1 = v->ic1, ic2 = v->ic2;
    v->ic1 = v->ic1_d;
    v->ic2 = v->ic2_d;
    v->ic1_d = ic1;
    v->ic2_d = ic2;
    if (cote)
        break;
    memcpy(x, xd, sizeof(x));
    dest += BLOC;                       // COTE_STEREO_D suit COTE_STEREO_G
    }
#endif
    v->gain = gain;
#if LABO
    if (S.boucle)
    {
        v->ph1 = suite1;
        if (c->mode != MODE_SYNC)
            v->ph2 = suite2;
        v->ph3 = suite3;
    }
#endif

    if (fini)
        voix_liberer(v);
}

#if SAMPLES && !LABO
static __attribute__((noinline)) void rendre_voix_sample(voix_t *v, int32_t *dest)
{
    rendre(true, v, dest);
}
#endif

static SUR_PLACE void rendre_voix(voix_t *v, int32_t *dest)
{
#if LABO
    // Le Lab : une seule, la mémoire rapide du code n'en tiendrait pas deux.
    rendre(voix_a_sample(v), v, dest);
#elif SAMPLES
    if (voix_a_sample(v))
        rendre_voix_sample(v, dest);
    else
        rendre(false, v, dest);
#else
    rendre(false, v, dest);
#endif
}

#if LABO
// Une voix de la pile, à sa place entre les côtés : la part que mesure sa
// distance au centre va dans le tampon de son côté (tout à gauche ou tout à
// droite), le reste dans celui du centre. Le côté opposé baisse, le sien reste
// plein et l'écho reçoit tout, comme dans l'unisson. « bus » et « active » : les
// tampons de la piste.
static void rendre_pile(voix_t *v, int32_t (*bus)[BLOC], bool *active)
{
    const piste_synthe_t *ps = son_de(v->piste);
    int cote = v->cote;
    int32_t part = pile_part(v, ps->pile_largeur_avant), fin = pile_part(v, ps->pile_largeur);
    const bool sert[2] = { part < 32768 || fin < 32768, part || fin };     // le centre, le côté
    for (int k = 0; k < 2; k++)
    {
        int b = k ? cote : COTE_CENTRE;
        if (sert[k] && !active[b])
        {
            memset(bus[b], 0, sizeof(bus[b]));
            active[b] = true;
        }
    }
    if (!sert[1] || !sert[0])
    {
        rendre_voix(v, bus[sert[1] ? cote : COTE_CENTRE]);
        return;
    }
    int32_t x[BLOC];
    memset(x, 0, sizeof(x));
    rendre_voix(v, x);
    int32_t *centre = bus[COTE_CENTRE], *bord = bus[cote], d = (fin - part) / BLOC;
    if (part > 32767)
        part = 32767;
    for (int i = 0; i < BLOC; i++)
    {
        int32_t y = mulw(x[i], part) * 2;
        bord[i] += y;
        centre[i] += x[i] - y;
        part += d;
    }
}
#endif

// Sortie « son + clic » : le son en mono à gauche, les impulsions à droite.
static void ajouter_clic(int16_t *sortie)
{
    if (S.casque == CASQUE_CLIC)
    {
        int32_t debut = S.clic_debut, reste = S.clic_reste, niveau = S.clic_niveau;
        for (int i = 0; i < BLOC; i++)
        {
            sortie[2 * i] = (int16_t)((sortie[2 * i] + sortie[2 * i + 1]) >> 1);
            if (i == debut)
            {
                reste = CLIC_DUREE;
                niveau = S.clic_prochain;
            }
            sortie[2 * i + 1] = (int16_t)(reste > 0 ? niveau : 0);
            if (reste > 0)
                reste--;
        }
        S.clic_reste = reste;
        S.clic_niveau = niveau;
    }
    S.clic_debut = -1;
}

// Le garde-fou : au-delà des voix permises, les plus faibles se taisent en
// un bloc (les relâchées d'abord, puis les plus anciennes).
static void couper_en_trop(void)
{
    int actives = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        actives += S.voix[i].etat != VOIX_LIBRE && !S.voix[i].coupee;
    int permises = voix_permises();
    while (actives > permises)
    {
        voix_t *pire = NULL;
        for (int i = 0; i < VOIX_MAX; i++)
        {
            voix_t *v = &S.voix[i];
            if (v->etat == VOIX_LIBRE || v->coupee)
                continue;
            if (!pire || (v->etat == VOIX_RELACHEE && pire->etat != VOIX_RELACHEE)
                || (v->etat == pire->etat && v->age < pire->age))
                pire = v;
        }
#if LABO
        // Une pile : chaque note en rend, au lieu que la plus ancienne se taise.
        int combien;
        voix_t *autre = pire->etat == VOIX_RELACHEE ? NULL : pile_victime(&combien);
        if (autre)
            pire = autre;
#endif
        pire->coupee = 1;
        actives--;
    }
}

// Les rampes d'un bloc : le volume, le retour et le niveau de l'écho (sur
// 32 768) et leur pas par trame ; pendant un fondu, la lecture qu'on quitte
// et la part de la nouvelle (sur 16 384).
typedef struct
{
    int32_t gs, dgs, rq, drq, nq, dnq, la, a;
} rampes_t;

// L'écho, trame par trame : ce qu'on en entend s'ajoute au mélange (mg, md).
// Écho ping-pong : l'entrée va à gauche, la gauche nourrit la droite, la
// droite nourrit la gauche ; un passe-bas doux assombrit les répétitions.
// Appelée avec ses trois choix constants : le compilateur en fait une boucle
// par cas, et les tests ne se font qu'une fois par bloc.
// - separe : le synthé et son écho en mono dans mg, la batterie (mb) dans
//   md ; en stéréo, mb n'est pas lu ;
// - glisse : le retour et le niveau de l'écho en rampe sur le bloc (rp) ;
//   sinon, ils sont à leur valeur, et la boucle prend celle du synthé ;
// - fondu (avec glisse) : l'écho lu aux deux temps, mêlés.
// La sortie (sortir) est une seconde boucle : en une seule, ses valeurs ne
// tenaient pas dans les registres de l'ARM, et une trame en relisait une
// dizaine sur la pile.
static inline __attribute__((always_inline)) void echo_bloc(const int separe, const int glisse, const int fondu,
                                                             const int contigu, const rampes_t *rp, int32_t *mg,
                                                             int32_t *md, const int32_t *mb, const int32_t *me)
{
    int32_t pos = S.echo_pos;
    int32_t lu = (pos - S.echo_entendu) & (ECHO_MAX - 1);
    const int32_t retour = S.echo_retour, niveau = S.echo_niveau;
    int32_t lpg = S.echo_lp_g, lpd = S.echo_lp_d;
    uint32_t *echo = S.echo;
    // Contigu : ni la lecture ni l'écriture ne font le tour du tampon dans ce
    // bloc (presque toujours), des pointeurs suffisent, sans masque.
    uint32_t *lit = echo + lu, *ecrit = echo + pos;
    int32_t rq = rp->rq, drq = rp->drq, nq = rp->nq, dnq = rp->dnq;
    int32_t la = rp->la, a = rp->a;
    // La dernière trame du bloc où l'écho écrit quelque chose d'audible
    // (−1 : aucune) : le compte des trames muettes s'en déduit à la fin.
    int dernier = -1;

    for (int i = 0; i < BLOC; i++)
    {
        uint32_t e = contigu ? lit[i] : echo[lu];
        int32_t eg = (int16_t)e, ed = (int32_t)e >> 16;
        if (fondu)
        {
            uint32_t q = echo[la];
            int32_t qg = (int16_t)q, qd = (int32_t)q >> 16;
            eg = qg + (((eg - qg) * a) >> 14);
            ed = qd + (((ed - qd) * a) >> 14);
            la = (la + 1) & (ECHO_MAX - 1);
            a += 16384 / ECHO_FONDU;
        }
        // Arrondi vers zéro (pas vers le bas) : une répétition négative
        // s'éteint au lieu de se nourrir elle-même à −3 pour toujours.
        int32_t wg = me[i] + (glisse ? (ed * rq) / 32768 : (ed * retour) / 128);
        int32_t wd = glisse ? (eg * rq) / 32768 : (eg * retour) / 128;
        lpg += ((wg - lpg) * 5) >> 3;
        lpd += ((wd - lpd) * 5) >> 3;
        int16_t vg = (int16_t)sat16(lpg), vd = (int16_t)sat16(lpd);
        uint32_t mot = (uint16_t)vg | ((uint32_t)(uint16_t)vd << 16);
        if (contigu)
            ecrit[i] = mot;
        else
            echo[pos] = mot;
        if ((uint32_t)(vg + 2) > 4 || (uint32_t)(vd + 2) > 4)
            dernier = i;
        if (!contigu)
        {
            pos = (pos + 1) & (ECHO_MAX - 1);
            lu = (lu + 1) & (ECHO_MAX - 1);
        }

        if (separe)
        {
            // Le synthé et son écho en mono à gauche, la batterie à droite.
            mg[i] = ((mg[i] + md[i]) >> 1) + (glisse ? ((eg + ed) * nq) >> 16 : ((eg + ed) * niveau) >> 8);
            md[i] = mb[i];
        }
        else
        {
            mg[i] += glisse ? (eg * nq) >> 15 : (eg * niveau) >> 7;
            md[i] += glisse ? (ed * nq) >> 15 : (ed * niveau) >> 7;
        }
        if (glisse)
        {
            rq += drq;
            nq += dnq;
        }
    }

    S.echo_pos = contigu ? (pos + BLOC) & (ECHO_MAX - 1) : pos;
    int32_t calme = dernier < 0 ? S.echo_calme + BLOC : BLOC - 1 - dernier;
    S.echo_calme = calme < ECHO_MAX ? calme : ECHO_MAX;
    S.echo_lp_g = lpg;
    S.echo_lp_d = lpd;
}

#if AVEC_ECHO_GRAIN
// Ce que le tampon tient là où liront les grains : le gel attend qu'il y sonne
// quelque chose depuis au moins un demi-grain, sans quoi il tiendrait du silence
// (ou la seule attaque, la moitié des grains lisant avant elle).
static bool echo_a_tenir(void)
{
    const int demi = (int)(grain_taille_dms(S.eg.bloc[G_TAILLE]) * (HORLOGE_BUS / TOPS_PAR_TRAME) / 10000 / 2);
    int fort = 0;
    for (int i = demi * 3 / 4; i < demi; i += 8)
    {
        const uint32_t e = S.echo[(S.echo_pos - S.echo_entendu - i) & (ECHO_MAX - 1)];
        const int g = abs((int16_t)e), d = abs((int32_t)e >> 16);
        fort = g > fort ? g : fort;
        fort = d > fort ? d : fort;
    }
    return fort > 300;          // −40 dB
}

// La couture d'un écho qui se remet à écrire, à la trame k : ce que tenait le tampon,
// relu à rebours, et dans la pente où il s'était arrêté (sans elle, un coin, que
// chaque grain qui passe dessus ferait entendre).
static inline int32_t echo_suite(int cote, int k)
{
    const int16_t *a = S.eg.avant + cote;
    const int t = 2 * k + 1;
    return a[2 * k] + (t < 64 ? (a[0] - a[2]) * t / 64 * (64 - t) * (64 - t) / 64 : 0);
}

// L'écho granulaire, à la place d'echo_bloc : le même ping-pong, le même
// passe-bas, le même compte des trames muettes ; ce qu'on lit du tampon passe
// par un nuage (grain.h), qui y lit autour du temps de l'écho. D'un écho à
// l'autre, un fondu de 16 ms. Gelé, le tampon ne s'écrit plus : les envois
// n'y entrent plus, le nuage tient ce qu'il y a.
static RAREMENT void echo_en_nuage(const int separe, const rampes_t *rp, int32_t *mg, int32_t *md, const int32_t *mb,
                                   const int32_t *me)
{
    if (S.eg.neuf)
    {
        grain_partir(&S.eg.nuage, 0xEC40);
        S.eg.ecrites = ECHO_MAX + S.echo_pos;
        S.eg.neuf = false;
    }
    const bool gele = S.eg.marche && S.eg.bloc[G_GEL] && S.eg.mele == ECHO_MELE && (S.eg.gele || echo_a_tenir());
    if (S.eg.gele && !gele)
    {
        for (int i = 0; i < ECHO_REPRISE; i++)
        {
            const uint32_t m = S.echo[(S.echo_pos - 1 - i) & (ECHO_MAX - 1)];
            S.eg.avant[2 * i] = (int16_t)m;
            S.eg.avant[2 * i + 1] = (int16_t)(m >> 16);
        }
        S.eg.reprise = ECHO_REPRISE;
    }
    S.eg.gele = gele;

    uint8_t bloc[GRAIN_OCTETS];
    memcpy(bloc, S.eg.bloc, sizeof(bloc));
    bloc[G_GEL] = gele;
    grain_entree_t e;
    memset(&e, 0, sizeof(e));
    e.source[0] = (grain_source_t){ .ech = (const int16_t *)S.echo, .canaux = 2, .anneau = true, .vivant = !gele,
                                    .trames = ECHO_MAX, .vitesse = 1, .ecrites = S.eg.ecrites };
    e.pas[0] = e.pas[1] = e.allure = 1;
    // Le bloc qui se calcule ne s'écrira qu'après : le présent est un bloc plus tôt.
    e.place = -(double)(S.echo_entendu - BLOC) / ECHO_MAX;
    float ng[BLOC], nd[BLOC];
    grain_bloc(&S.eg.nuage, bloc, &e, ng, nd);

    int32_t mele = S.eg.mele, rq = rp->rq, nq = rp->nq, a = rp->a, lpg = S.echo_lp_g, lpd = S.echo_lp_d;
    const int32_t dmele = (S.eg.marche && mele < ECHO_MELE) - (!S.eg.marche && mele > 0);
    int dernier = -1;
    for (int i = 0; i < BLOC; i++)
    {
        const uint32_t m = S.echo[(S.echo_pos + i - S.echo_entendu) & (ECHO_MAX - 1)];
        int32_t eg = (int16_t)m, ed = (int32_t)m >> 16;
        if (S.echo_fondu)
        {
            const uint32_t q = S.echo[(rp->la + i) & (ECHO_MAX - 1)];
            const int32_t qg = (int16_t)q, qd = (int32_t)q >> 16;
            eg = qg + (((eg - qg) * a) >> 14);
            ed = qd + (((ed - qd) * a) >> 14);
            a += 16384 / ECHO_FONDU;
        }
        const float part = (float)mele / ECHO_MELE;
        eg = (int32_t)sat16((int32_t)((float)eg + (ng[i] - (float)eg) * part));
        ed = (int32_t)sat16((int32_t)((float)ed + (nd[i] - (float)ed) * part));
        mele += dmele * (ECHO_MELE / 512);

        if (!gele)
        {
            const int32_t wg = me[i] + (ed * rq) / 32768, wd = (eg * rq) / 32768;
            lpg += ((wg - lpg) * 5) >> 3;
            lpd += ((wd - lpd) * 5) >> 3;
            int32_t vg = sat16(lpg), vd = sat16(lpd);
            if (S.eg.reprise)
            {
                const int k = ECHO_REPRISE - S.eg.reprise--;
                vg = sat16((vg * (k + 1) + echo_suite(0, k) * (ECHO_REPRISE - 1 - k)) / ECHO_REPRISE);
                vd = sat16((vd * (k + 1) + echo_suite(1, k) * (ECHO_REPRISE - 1 - k)) / ECHO_REPRISE);
            }
            S.echo[S.echo_pos + i] = (uint16_t)vg | ((uint32_t)(uint16_t)vd << 16);
            if ((uint32_t)(vg + 2) > 4 || (uint32_t)(vd + 2) > 4)
                dernier = i;
        }
        if (separe)
        {
            mg[i] = ((mg[i] + md[i]) >> 1) + (((eg + ed) * nq) >> 16);
            md[i] = mb[i];
        }
        else
        {
            mg[i] += (eg * nq) >> 15;
            md[i] += (ed * nq) >> 15;
        }
        rq += rp->drq;
        nq += rp->dnq;
    }
    S.eg.mele = mele;
    S.eg.neuf = !mele;          // parti : le suivant repartira de rien
    if (gele)
        return;
    S.echo_pos = (S.echo_pos + BLOC) & (ECHO_MAX - 1);
    S.eg.ecrites += BLOC;
    const int32_t calme = dernier < 0 ? S.echo_calme + BLOC : BLOC - 1 - dernier;
    S.echo_calme = calme < ECHO_MAX ? calme : ECHO_MAX;
    S.echo_lp_g = lpg;
    S.echo_lp_d = lpd;
}
#endif

// La saturation douce d'un bloc déjà écrit tel quel (sortir), où un niveau
// a dépassé son seuil.
static void adoucir(const int32_t *mg, const int32_t *md, int16_t *sortie)
{
    for (int i = 0; i < BLOC; i++)
    {
        sortie[2 * i] = douce(mg[i]);
        sortie[2 * i + 1] = douce(md[i]);
    }
}

// Le passe-haut, le volume général et les crêtes, jusqu'à la sortie. Avec
// « glisse », le volume (pour SMULWB) en rampe sur le bloc.
//
// La saturation douce (douce) divise, et l'appel de la division dans la
// boucle lui prenait la moitié de ses registres : une dizaine de valeurs
// relues et réécrites sur la pile à chaque trame. La boucle écrit donc la
// sortie telle quelle, juste tant qu'on reste sous le seuil (où douce ne
// change rien), garde les niveaux dans mg et md et retient le plus fort de
// chaque côté ; au-delà du seuil, adoucir() reprend le bloc. douce étant
// symétrique et croissante, la crête d'un côté est douce(son plus fort).
static inline __attribute__((always_inline)) void sortir(const int glisse, const rampes_t *rp, int32_t *mg,
                                                          int32_t *md, int16_t *sortie)
{
    const int32_t volume = S.volume;
    int32_t xg = S.dc_xg, xd = S.dc_xd, yg = S.dc_yg, yd = S.dc_yd;
    int32_t gs = rp->gs, dgs = rp->dgs;
    int32_t fg = 0, fd = 0;

    for (int i = 0; i < BLOC; i++)
    {
        int32_t l = borner(mg[i], -(1 << 22), 1 << 22);
        int32_t r = borner(md[i], -(1 << 22), 1 << 22);
        // Sans composante continue (la FM en fait, selon la phase du
        // modulant) : un passe-haut d'un pôle vers 5 Hz.
        yg += (l - xg) * 16 - (yg >> 10);
        yd += (r - xd) * 16 - (yd >> 10);
        xg = l;
        xd = r;
        l = yg >> 4;
        r = yd >> 4;
        l = glisse ? mulw(l, gs) : (l * volume) >> 9;
        r = glisse ? mulw(r, gs) : (r * volume) >> 9;
        if (glisse)
            gs += dgs;
        mg[i] = l;
        md[i] = r;
        sortie[2 * i] = (int16_t)l;
        sortie[2 * i + 1] = (int16_t)r;
        int32_t al = l < 0 ? -l : l, ar = r < 0 ? -r : r;
        fg = al > fg ? al : fg;
        fd = ar > fd ? ar : fd;
    }

    S.dc_xg = xg;
    S.dc_xd = xd;
    S.dc_yg = yg;
    S.dc_yd = yd;
    if (fg > 24576 || fd > 24576)
    {
        adoucir(mg, md, sortie);
        fg = douce(fg);
        fd = douce(fd);
    }
    if (fg > S.crete_g)
        S.crete_g = fg;
    if (fd > S.crete_d)
        S.crete_d = fd;
}

// Le son d'une piste par un côté, ajouté au mélange à ses valeurs (sur 128) :
// une boucle par cas. Au centre (128 des deux côtés), sans multiplication ;
// sans envoi, rien vers l'écho.
static inline __attribute__((always_inline)) void melanger(const int centre, const int echo, const int32_t *b,
                                                            const int32_t cible[3], int32_t *mg, int32_t *md,
                                                            int32_t *me)
{
    int32_t pg = cible[0], pd = cible[1], envoi = cible[2];
    for (int i = 0; i < BLOC; i++)
    {
        int32_t x = borner(b[i], -(1 << 23), 1 << 23);
        mg[i] += centre ? x : (x * pg) >> 7;
        md[i] += centre ? x : (x * pd) >> 7;
        if (echo)
            me[i] += (x * envoi) >> 7;
    }
}

// Les côtés « premier » à « fin » − 1 de chaque piste, vers la gauche, la
// droite et l'écho.
static inline __attribute__((always_inline)) void melanger_cotes(const int premier, const int fin,
                                                                  int32_t (*pistes)[NB_COTES][BLOC],
                                                                  bool (*active)[NB_COTES], int32_t *mg, int32_t *md,
                                                                  int32_t *me)
{
    for (int p = 0; p < NB_PISTES; p++)
    {
        piste_synthe_t *ps = &S.pistes[p];
        for (int cote = premier; cote < fin; cote++)
        {
            bool a = active[p][cote];
            if (a && !S.sonne[p][cote])
                mix_figer(ps, cote);
            S.sonne[p][cote] = a;
            if (!a)
                continue;
            int32_t cible[3];
            mix_cible(&ps->c, cote, cible);
            int32_t *m = ps->mix[cote];
            const int32_t *b = pistes[p][cote];
            if (m[0] == cible[0] << 7 && m[1] == cible[1] << 7 && m[2] == cible[2] << 7)
            {
                int centre = cible[0] == 128 && cible[1] == 128;
                if (centre && !cible[2])
                    melanger(1, 0, b, cible, mg, md, me);
                else if (centre)
                    melanger(1, 1, b, cible, mg, md, me);
                else if (!cible[2])
                    melanger(0, 0, b, cible, mg, md, me);
                else
                    melanger(0, 1, b, cible, mg, md, me);
            }
            else
            {
                int32_t g = m[0], d = m[1], e = m[2];
                m[0] = glisser(g, cible[0] << 7);
                m[1] = glisser(d, cible[1] << 7);
                m[2] = glisser(e, cible[2] << 7);
                int32_t dg = (m[0] - g) / BLOC, dd = (m[1] - d) / BLOC, de = (m[2] - e) / BLOC;
                for (int i = 0; i < BLOC; i++)
                {
                    int32_t x = borner(b[i], -(1 << 23), 1 << 23);
                    mg[i] += mulw(x, g) * 4;
                    md[i] += mulw(x, d) * 4;
                    me[i] += mulw(x, e) * 4;
                    g += dg;
                    d += dd;
                    e += de;
                }
            }
        }
    }
}

#if SAMPLES
// Ce que seuls demandent les samples stéréo : à part, pour que le reste ne
// paie rien.
static __attribute__((noinline)) void melanger_stereo(int32_t (*pistes)[NB_COTES][BLOC], bool (*active)[NB_COTES],
                                                      int32_t *mg, int32_t *md, int32_t *me)
{
    melanger_cotes(COTE_STEREO_G, NB_COTES, pistes, active, mg, md, me);
}

static __attribute__((noinline)) void glisser_etalement(void)
{
    for (int p = 0; p < NB_PISTES; p++)
    {
        piste_synthe_t *ps = &S.pistes[p];
        ps->etale_avant = ps->etale;
        ps->etale = glisser(ps->etale, ps->c.stereo << 7);
    }
}
#endif

#ifdef ESSAI_HOTE
uint32_t synthe_blocs_calcules;
#endif

#if AVEC_BEGAIEMENT
static inline float en_s(float t)
{
    return t * t * (3 - 2 * t);     // un fondu sans coude à ses bouts
}

// Le bégaiement (synthe_begayer), sur le bloc qui sort, avant le clic. La boucle est
// prise d'un coup dans l'anneau, avec les BEGAIE_FONDU trames d'avant elle : à la
// couture, sa fin passe à elles par un fondu, et son début, l'attaque comprise, arrive
// entier, à sa suite. Elle change donc de longueur sans rien raccorder, tant que sa fin
// n'est pas entamée.
static void begayer(int16_t *sortie)
{
    typeof(S.begaie) *b = &S.begaie;
    if (S.muet)
        return;
    if (!b->fondu && b->tient != (b->voulu > 0))
    {
        b->tient = !b->tient;
        b->fondu = BEGAIE_FONDU;
        if (b->tient)
        {
            b->longueur = b->pris = b->voulu;
            b->pos = 0;
            const uint32_t debut = b->ecrites - (uint32_t)(b->pris + BEGAIE_FONDU);
            for (int i = 0; i < b->pris + BEGAIE_FONDU; i++)
                memcpy(b->boucle + 2 * i, b->anneau + 2 * ((debut + (uint32_t)i) & (BEGAIE_ANNEAU - 1)), 4);
        }
    }
    for (int i = 0; i < BLOC && (b->tient || b->fondu); i++)
    {
        const int32_t voulu = b->voulu < b->pris ? b->voulu : b->pris;
        if (b->voulu && b->pos < (voulu < b->longueur ? voulu : b->longueur) - BEGAIE_FONDU)
            b->longueur = voulu;
        const int32_t reste = b->longueur - b->pos;
        const int16_t *x = b->boucle + 2 * (BEGAIE_FONDU + b->pos);
        float part = 1;         // celle de la boucle, contre ce qui joue dessous
        if (b->fondu)
        {
            const float u = en_s((float)b->fondu-- / BEGAIE_FONDU);
            part = b->tient ? 1 - u : u;
        }
        const float couture = reste <= BEGAIE_FONDU ? en_s((float)(BEGAIE_FONDU - reste + 1) / BEGAIE_FONDU) : 0;
        for (int c = 0; c < 2; c++)
        {
            float y = x[c];
            if (reste <= BEGAIE_FONDU)
                y += (b->boucle[2 * (BEGAIE_FONDU - reste) + c] - y) * couture;
            // (Établie, la boucle sort telle quelle : passer par ce qui joue dessous en
            // arrondirait les coutures d'un cran, un tour sur l'autre.)
            sortie[2 * i + c] = (int16_t)lrintf(part < 1 ? sortie[2 * i + c] + (y - sortie[2 * i + c]) * part : y);
        }
        if (++b->pos >= b->longueur)
            b->pos = 0;
    }
    memcpy(b->anneau + 2 * (b->ecrites & (BEGAIE_ANNEAU - 1)), sortie, BLOC * 2 * sizeof(int16_t));
    b->ecrites += BLOC;
}
#endif

// Un bloc muet, l'écho éteint : ce qu'on entend repart du silence au bloc
// suivant (le volume et l'écho à leur valeur, les pistes sans voix).
static void repartir_du_silence(int16_t *sortie)
{
    memset(sortie, 0, BLOC * 2 * sizeof(int16_t));
    S.echo_lp_g = S.echo_lp_d = 0;
    S.dc_xg = S.dc_xd = S.dc_yg = S.dc_yd = 0;
    S.gain_sortie = S.volume << 7;
    S.echo_retour_q = S.echo_retour << 8;
    S.echo_niveau_q = S.echo_niveau << 8;
    S.echo_entendu = S.echo_long;
    S.echo_fondu = 0;
#if AVEC_ECHO_GRAIN
    S.eg.mele = S.eg.marche ? ECHO_MELE : 0;
    S.eg.neuf = true;
    S.eg.gele = false;
    S.eg.reprise = 0;
#endif
    memset(S.sonne, 0, sizeof(S.sonne));
#if AVEC_BEGAIEMENT
    begayer(sortie);
#endif
    ajouter_clic(sortie);
}

#if SAMPLES
// Un sample aussi avance sans se lire : sans boucle, sa voix se libère à la
// fin, au même bloc que si on l'entendait (au vibrato près : les LFO
// attendent). Rend 1 quand elle est finie.
static RAREMENT int sample_muet(voix_t *v, const piste_synthe_t *ps)
{
    const cuit_t *c = &ps->c;
    v->fin_d = v->saut_g = v->saut_d = 0;
    v->ic1_d = v->ic2_d = 0;
    if (!v->zone)
    {
        v->hauteur = v->cible;      // revenue aux oscillateurs
        return 0;
    }
    int fini = v->zone == ZONE_FINIE && !v->raccord;
    if (v->raccord)
        v->raccord--;
    voix_glisser(v, c);
    if (v->zone == ZONE_FINIE)
        return fini;
#if AVEC_GRAINS
    if (v->nuage)
    {
        nuage_muet(v, ps);
        v->h1 = INT32_MIN;
        return 0;
    }
#endif
    const sample_zone_t *z = &ps->sample.zones[v->zone - 1];
    int32_t h = v->hauteur + v->ecart;
    if (c->mode == MODE_MIX || c->mode == MODE_ANNEAU)
        h += env_hauteur(v, c, v->env_h);
    v->pas = pas_sample(&ps->sample, z, h);
    v->h1 = INT32_MIN;      // l'avance se recalcule au retour du son
    if (v->sens == SENS_TABLE)
    {
        const uint32_t p = ((v->pos << 16 | v->frac) + (uint64_t)v->pas * BLOC) % ((uint32_t)ps->sample.cycle << 16);
        v->pos = p >> 16;
        v->frac = p & 0xFFFF;
        v->cycle = CYCLE_NEUF;
        return 0;
    }
#if AVEC_BANDE
    // (Le Lab ne se tait jamais par là. Une bande y avancerait comme un sample d'un trait,
    // sans attendre son arrêt ; la lire ici ferait grossir bloc_muet, en mémoire rapide.)
    if (v->sens == SENS_BANDE && v->etat == VOIX_RELACHEE)
        v->etape_a = v->etape_f = v->etape_h = ETAPE_RELACHE;
#endif
    // (À l'envers aussi : sans boucle, la même longueur ; avec, le lecteur ramène dans
    // le tour une place comptée avec la tête.)
    if (!z->boucle && bout_du_bloc(v) >= z->tete)
    {
        v->zone = ZONE_FINIE;
        v->raccord = RACCORD_NEUF;
        return 0;
    }
    avancer_bloc(v);
    if (v->pos >= z->tete + z->boucle && z->boucle)
        v->pos = rentrer(z, v->pos);
    return 0;
}
#endif

// Une frappe à part (batterie.h) : un sample à la demi-fréquence, stéréo ou
// coupé dans sa boucle, toute frappe qu'une autre étouffe, et la batterie de la
// sortie séparée. « bus » : ceux de synthe_bloc. Un sample se lit comme par une
// voix qui le jouerait à sa racine (à la demi-fréquence, deux trames pour une) ;
// stéréo, chacun de ses côtés va du sien, et leur moyenne à l'écho.
static RAREMENT void fut_a_part(int f, int32_t *bus, bool separe)
{
    const int32_t pos = S.bat_pos[f], reste = S.bat_long[f] - pos;
    const int debut = S.bat_debut[f], n = reste < BLOC - debut ? reste : BLOC - debut;
    const int32_t gain = S.bat_gain[f], envoi = S.bat_envoi[f];
    S.bat_debut[f] = 0;
    S.bat_pos[f] = pos + n;
    int32_t g[BLOC], d[BLOC];
    int stereo = 0;
#if SAMPLES
    const sample_t *s = &FUTS.sample[f];
    const int demi = s->nb_zones && s->frequence == SAMPLE_FREQ_DEMI;
    stereo = s->nb_zones && s->canaux == 2;
    if (demi | stereo)
    {
        voix_t v;
        memset(&v, 0, sizeof(v));
        v.zone = 1;
        v.pos = (uint32_t)pos >> demi;
        v.frac = (uint32_t)(pos & demi) << 15;
        v.pas = 65536u >> demi;
        source_sample(&v, s, g, d);
        for (int i = 0; i < n; i++)
            g[i] = (g[i] * gain) >> 6;
        for (int i = 0; i < n && stereo; i++)
            d[i] = (d[i] * gain) >> 6;
    }
    else
#endif
    {
        const int16_t *son = FUTS.lu[f] + pos;
        for (int i = 0; i < n; i++)
            g[i] = (son[i] * gain) >> 6;
    }
    if (FUTS.fondu[f] && reste - n < FUT_FONDU)
        for (int i = reste > FUT_FONDU ? reste - FUT_FONDU : 0; i < n; i++)
        {
            g[i] = g[i] * (reste - i) / FUT_FONDU;
            if (stereo)
                d[i] = d[i] * (reste - i) / FUT_FONDU;
        }
    int32_t *mg = bus + debut;
    if (!separe)
    {
        const int32_t *droite = stereo ? d : g;
        for (int i = 0; i < n; i++)
        {
            mg[i] += g[i];
            mg[BLOC + i] += droite[i];
        }
        if (!envoi)
            return;
    }
    for (int i = 0; i < n && stereo; i++)
        g[i] = (g[i] + d[i]) >> 1;
    if (separe)
        for (int i = 0; i < n; i++)
            mg[3 * BLOC + i] += g[i];
    else
        for (int i = 0; i < n; i++)
            mg[2 * BLOC + i] += (g[i] * envoi) >> 7;
}

// Les frappes avancent sans son, comme les voix de bloc_muet.
static RAREMENT void futs_muets(void)
{
    for (int f = 0; f < NB_FUTS; f++)
    {
        int32_t pos = S.bat_pos[f], n = S.bat_long[f];
        if (pos >= n)
            continue;
        int32_t i = S.bat_debut[f];
        S.bat_debut[f] = 0;
        S.bat_pos[f] = pos + (n - pos < BLOC - i ? n - pos : BLOC - i);
    }
}

// Le son joué ailleurs (synthe_muet) : aucun échantillon calculé, mais tout
// avance comme si, au bloc près : les enveloppes (une voix relâchée se
// libère quand elle l'aurait fait, l'allocation des suivantes est la même),
// les frappes, le garde-fou. Les oscillateurs et les filtres attendent ;
// la voix qui sonnera de nouveau part d'un gain nul, le temps d'un bloc.
// Le clic continue. (synthe_muet a vidé l'écho, que rien n'écrit plus.)
static __attribute__((noinline)) void bloc_muet(int16_t *sortie)
{
    for (int p = 0; p < NB_PISTES; p++)
        S.pistes[p].volume = S.pistes[p].c.volume;
#if SAMPLES
    if (S.stereo_sonne | S.sample_stereo)
        for (int p = 0; p < NB_PISTES; p++)
            S.pistes[p].etale = S.pistes[p].etale_avant = S.pistes[p].c.stereo << 7;
#endif
    couper_en_trop();
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat == VOIX_LIBRE)
            continue;
        const piste_synthe_t *ps = son_de(v->piste);
        __asm__("" : "+r"(ps));     // comme dans rendre()
        int fini = voix_avancer(v, &ps->c);
#if SAMPLES
        if (voix_a_sample(v))
            fini |= sample_muet(v, ps);
        else
#endif
        v->hauteur = v->cible;
#if SAMPLES
        v->fin_g = 0;
#endif
        v->gain = 0;
        v->ic1 = v->ic2 = 0;
#if SAMPLES
        v->ic1_d = v->ic2_d = 0;
#endif
        if (fini)
            voix_liberer(v);
    }
    futs_muets();
    S.echo_calme = ECHO_MAX;
    repartir_du_silence(sortie);
}

void synthe_bloc(int16_t *sortie)
{
#if AVEC_GRAINS
    S.grain_temps.pas = S.grain_suivant;
    S.grain_suivant += BLOC / S.grain_temps.trames;
#endif
    if (S.muet)
    {
        bloc_muet(sortie);
        return;
    }
    // Les bus du mélange (gauche, droite, écho, batterie seule) d'un seul
    // tenant : un seul registre les adresse tous dans une boucle.
    int32_t bus[4 * BLOC];
    int32_t *mg = bus, *md = bus + BLOC, *me = bus + 2 * BLOC, *mb = bus + 3 * BLOC;
    // En sortie séparée, la batterie a son bus à elle (mb), qui sort à droite.
    bool separe = S.casque == CASQUE_SEPARE;
    int32_t pistes[NB_PISTES][NB_COTES][BLOC];
    bool active[NB_PISTES][NB_COTES];
    memset(active, 0, sizeof(active));
    memset(bus, 0, (separe ? 4 : 3) * BLOC * sizeof(int32_t));
#if LABO
    if (S.boucle)
        boucle_suivre();
#endif

    for (int p = 0; p < NB_PISTES; p++)
    {
        piste_synthe_t *ps = &S.pistes[p];
#if LABO
        ps->pile_largeur_avant = ps->pile_largeur;
        ps->pile_largeur = glisser(ps->pile_largeur, ps->c.pile_largeur);
        ps->pile_grave = glisser(ps->pile_grave, ps->c.pile_grave);
        ps->pile_aigu = glisser(ps->pile_aigu, ps->c.pile_aigu);
#endif
        avancer_lfo(ps);
        ps->volume = glisser(ps->volume, ps->c.volume);
    }
#if SAMPLES
    if (S.stereo_sonne | S.sample_stereo)
        glisser_etalement();
#endif

    // Le silence ne se calcule pas : aucune voix ni frappe, et l'écho éteint
    // dans tout son tampon. Le clic, lui, continue.
    bool voix = false;
    for (int i = 0; i < VOIX_MAX && !voix; i++)
        voix = S.voix[i].etat != VOIX_LIBRE;
    for (int f = 0; f < NB_FUTS && !voix; f++)
        voix = S.bat_pos[f] < S.bat_long[f];
    if (!voix && S.echo_calme >= ECHO_MAX)
    {
        repartir_du_silence(sortie);
        return;
    }
#ifdef ESSAI_HOTE
    synthe_blocs_calcules++;
#endif

    couper_en_trop();
#if SAMPLES
    bool stereo = false;
#endif
#if AVEC_GRAINS
    preparer_nuages();
#endif
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (v->etat == VOIX_LIBRE)
            continue;
        int p = S.solo ? 0 : v->piste, cote = v->cote;
#if LABO
        bool en_pile = v->pile_nb;
#if SAMPLES
        en_pile = en_pile && !v->stereo;    // sa largeur : rendre_voix, entre ses deux côtés
#endif
        if (en_pile)
        {
            rendre_pile(v, pistes[p], active[p]);
            continue;
        }
#endif
#if SAMPLES
        if (v->stereo)
        {
            // Ses deux tampons se suivent ; la gauche, comme une autre.
            cote = COTE_STEREO_G;
            if (!active[p][COTE_STEREO_D])
            {
                memset(pistes[p][COTE_STEREO_D], 0, sizeof(pistes[0][0]));
                active[p][COTE_STEREO_D] = stereo = true;
            }
        }
#endif
        if (!active[p][cote])
        {
            memset(pistes[p][cote], 0, sizeof(pistes[0][0]));
            active[p][cote] = true;
        }
        rendre_voix(v, pistes[p][cote]);
    }

    // Pano, étalement de l'unisson et envoi d'écho : une fois par piste et
    // par côté. Réglés en jouant, ils glissent comme le volume (sur 16 384,
    // pour SMULWB) ; à leur valeur, la boucle simple. Un côté qui se tait
    // n'est pas suivi : il repart de sa valeur.
    melanger_cotes(0, NB_COTES_MONO, pistes, active, mg, md, me);
#if SAMPLES
    if (stereo | S.stereo_sonne)        // et au bloc où elles se taisent : leurs côtés repartiront de leur valeur
        melanger_stereo(pistes, active, mg, md, me);
    S.stereo_sonne = stereo;
#endif

    // La batterie : chaque frappe en cours rejoue son son calculé, au centre
    // (une multiplication et deux additions par trame), et l'envoie à l'écho
    // si son fût en a (une multiplication et une addition de plus). En sortie
    // séparée, elle va seule dans son bus, sèche : l'écho est commun au
    // synthé et à la batterie, et ses répétitions mêleraient les deux côtés.
    // (Elle s'y rend à part, comme un sample qui ne se lit pas tel quel et une
    // frappe étouffée : fut_a_part.)
    for (int f = 0; f < NB_FUTS; f++)
    {
        int32_t pos = S.bat_pos[f], n = S.bat_long[f];
        if (pos >= n)
            continue;
        const int16_t *son = FUTS.direct[f];
        if (!son || separe)
        {
            fut_a_part(f, bus, separe);
            continue;
        }
        int i = S.bat_debut[f];
        S.bat_debut[f] = 0;
        int fin = n - pos < BLOC - i ? i + (n - pos) : BLOC;
        son += pos;
        int32_t g = S.bat_gain[f], envoi = S.bat_envoi[f];
        S.bat_pos[f] = pos + (fin - i);
        if (envoi)
        {
            for (; i < fin; i++)
            {
                int32_t x = (*son++ * g) >> 6;
                mg[i] += x;
                md[i] += x;
                me[i] += (x * envoi) >> 7;
            }
        }
        else
        {
            for (; i < fin; i++)
            {
                int32_t x = (*son++ * g) >> 6;
                mg[i] += x;
                md[i] += x;
            }
        }
    }

    // Le temps de l'écho changé : la lecture passe de l'ancien au nouveau par
    // un fondu de ECHO_FONDU trames (tout de suite si le tampon est muet). Un
    // changement pendant un fondu attend sa fin.
    if (S.echo_entendu != S.echo_long && !S.echo_fondu)
    {
        S.echo_quitte = S.echo_entendu;
        S.echo_entendu = S.echo_long;
        S.echo_fondu = S.echo_calme >= ECHO_MAX ? 0 : ECHO_FONDU;
    }

    // Écho ping-pong, passe-haut et volume général (sortir), en rampe si l'un
    // d'eux glisse.
    int32_t gs = S.gain_sortie, rq = S.echo_retour_q, nq = S.echo_niveau_q;
    int32_t gs_fin = glisser(gs, S.volume << 7), rq_fin = glisser(rq, S.echo_retour << 8),
            nq_fin = glisser(nq, S.echo_niveau << 8);
    bool glisse = gs != gs_fin || rq != rq_fin || nq != nq_fin;
    rampes_t rp = {
        gs, (gs_fin - gs) / BLOC, rq, (rq_fin - rq) / BLOC, nq, (nq_fin - nq) / BLOC,
        (S.echo_pos - S.echo_quitte) & (ECHO_MAX - 1), (ECHO_FONDU - S.echo_fondu + 1) * (16384 / ECHO_FONDU),
    };
    S.gain_sortie = gs_fin;
    S.echo_retour_q = rq_fin;
    S.echo_niveau_q = nq_fin;
    // L'écriture avance d'un bloc à la fois depuis 0 : elle ne fait jamais le
    // tour du tampon au milieu d'un bloc ; la lecture, une fois par tour.
    bool contigu = !(S.echo_pos & (BLOC - 1))
                   && ((S.echo_pos - S.echo_entendu) & (ECHO_MAX - 1)) <= ECHO_MAX - BLOC;
#if AVEC_ECHO_GRAIN
    if (S.eg.marche || S.eg.mele)
    {
        echo_en_nuage(separe, &rp, mg, md, mb, me);
        if (S.echo_fondu)
            S.echo_fondu -= BLOC;
    }
    else
#endif
    if (S.echo_fondu)
    {
        if (separe)
            echo_bloc(1, 1, 1, 0, &rp, mg, md, mb, me);
        else
            echo_bloc(0, 1, 1, 0, &rp, mg, md, mb, me);
        S.echo_fondu -= BLOC;
    }
    else if (glisse)
    {
        if (separe)
            echo_bloc(1, 1, 0, 0, &rp, mg, md, mb, me);
        else
            echo_bloc(0, 1, 0, 0, &rp, mg, md, mb, me);
    }
    else if (separe)
    {
        if (contigu)
            echo_bloc(1, 0, 0, 1, &rp, mg, md, mb, me);
        else
            echo_bloc(1, 0, 0, 0, &rp, mg, md, mb, me);
    }
    else if (contigu)
        echo_bloc(0, 0, 0, 1, &rp, mg, md, mb, me);
    else
        echo_bloc(0, 0, 0, 0, &rp, mg, md, mb, me);
    // Le volume à sa valeur, gs vaut volume << 7 : mulw(l, gs) et
    // (l × volume) >> 9 donnent le même nombre.
    if (gs != gs_fin)
        sortir(1, &rp, mg, md, sortie);
    else
        sortir(0, &rp, mg, md, sortie);
#if AVEC_BEGAIEMENT
    begayer(sortie);
#endif
    ajouter_clic(sortie);
}
