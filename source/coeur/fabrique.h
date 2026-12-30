// TakoTakt DS : la fabrique, le moteur de tous les sons de batterie venus après les seize premiers.
//
// Un son est une recette (fab_recette_t, la table de fabrique_recettes.h) : un corps et ses partiels, un bruit, un clic, une
// couleur. La fabrique les ajoute l'un après l'autre dans le tampon du fût, puis passe la couleur dessus. En ajouter un : une
// recette à la fin de celles de son fût, et son nom dans NOMS_MODELES (batterie.arm.c) ; rien d'autre à écrire ici.
//
// Ce fichier est inclus, jamais compilé seul : par batterie.arm.c (la DS, l'app TakoTakt DS, la 3DS, l'iPad) et par
// mac/moteur/src/batterie/son_ds.cpp (l'app TakoTakt, en C++). C'est donc du C que le C++ relit : conversions écrites, noms à
// lui (fab_, FAB_). Le calcul se coupe en morceaux (fab_avancer), que le fil du son de l'app fait entre deux lots.
//
// Comme batterie.arm.c : les coefficients en flottants, une fois ; les trames en entiers, enveloppes en Q30, le reste en Q15.
// Une couche éteinte ne se calcule plus : un clic coûte quelques millisecondes de son, pas toutes.
//
// Ce que mènent les trois réglages d'un fût, autour de leur valeur de départ (FAB_NEUTRE), où la recette sonne telle qu'écrite :
//   Accord   le corps et les filtres du bruit, de tant d'octaves (corps.octaves, bruit.octaves)
//   Déclin   toute la durée, d'après la loi du fût (secondes, batterie.arm.c)
//   Timbre   une chose par recette (timbre), multipliée de t_bas (Timbre à 0) à t_haut (à 127)

#ifndef FABRIQUE_H
#define FABRIQUE_H

#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <string.h>

// Ce qui ne sert qu'une fois par son, au plus court : sur la DS, 3 Ko de moins.
#ifdef ARM9
#define FAB_POSE __attribute__((optimize("Os"), noinline))
#else
#define FAB_POSE
#endif

#define FAB_FREQ 32768                  // FREQ_ECH
#define FAB_UN (1 << 30)

enum { FAB_SINUS, FAB_TRIANGLE, FAB_CARRE, FAB_SCIE, FAB_FINE };         // fine : un carré étroit, nasillard
// Le bruit : blanc ; les six carrés de la TR-808 ; un hasard tenu (le bruit d'une console) ; des grains rares
enum { FAB_MUET, FAB_BLANC, FAB_METAL, FAB_TENU, FAB_RARE };
enum { FAB_SANS_CLIC, FAB_CLIC_BRUIT, FAB_CLIC_SINUS };
// La saturation : douce, nette, ou repliée (au-delà du plein, l'onde revient sur elle-même)
enum { FAB_PROPRE, FAB_TANH, FAB_NET, FAB_PLI };
// Ce que mène le Timbre
enum
{
    FAB_T_CHUTE, FAB_T_CLIC, FAB_T_POUSSE, FAB_T_BRUIT, FAB_T_CORPS, FAB_T_PARTIELS, FAB_T_FM, FAB_T_TRAINE, FAB_T_ATTAQUE,
    FAB_T_ECART, FAB_T_GLISSE, FAB_T_BALAI, FAB_T_HACHE, FAB_T_ECHO,
    FAB_T_BRILLANCE,                    // les filtres : t_bas et t_haut sont des octaves
};

#define FAB_PARTIELS 3                  // en plus du corps

// Une recette tient en demi-flottants (onze bits, un pour deux mille) : la moitié de la place, qui compte dans la mémoire de la DS.
// (GCC, sur ARM : -mfp16-format=ieee.)
typedef __fp16 fab_nombre_t;

typedef struct
{
    fab_nombre_t rapport, niveau, declin;      // au corps : sa hauteur, son niveau, la part de sa durée
} fab_partiel_t;

typedef struct
{
    uint8_t onde;
    fab_nombre_t hz, octaves, niveau;          // à l'Accord de départ ; niveau 1 : plein ; hz 0 : pas de corps
    fab_nombre_t declin, tenu;                 // −60 dB à cette part de la durée du son (0 : 1) ; plein jusqu'à cette part
    fab_nombre_t chute, chute_ms;              // hz × (1 + chute × e^(−t / chute_ms))
    fab_nombre_t clac_hz, clac_ms;             // un second bout de chute, en hertz, très bref
    fab_nombre_t fm, fm_rapport, fm_ms;        // en radians ; la hauteur de ce qui le plie, au corps ; sa constante de temps
    fab_partiel_t partiels[FAB_PARTIELS];
} fab_corps_t;

typedef struct
{
    uint8_t sorte;
    fab_nombre_t niveau, octaves;
    fab_nombre_t haut, bande, q, bas;          // Hz ; 0 : pas ce filtre-là. haut : deux pôles
    fab_nombre_t declin, tenu, attaque_ms;
    fab_nombre_t grain;                        // métal : × ses hauteurs ; tenu : Hz ; rare : par seconde
    uint8_t eclats;                     // des départs espacés (un clap), puis une traîne
    fab_nombre_t ecart_ms, eclat_ms, traine;
    fab_nombre_t glisse, glisse_ms;            // haut et bande × (1 + glisse × e^(−t / glisse_ms))
} fab_bruit_t;

typedef struct
{
    uint8_t sorte;
    fab_nombre_t niveau, hz, ms;               // du bruit au-dessus de hz, ou un sinus à hz ; constante de temps
} fab_clic_t;

typedef struct
{
    uint8_t satur;
    fab_nombre_t pousse, biais;                // ce qui entre dans la saturation, 1 : plein ; le décalage (harmoniques paires)
    uint8_t bits, tient;                // moins de bits, moins d'échantillons (0 : tous)
    fab_nombre_t coupe;                        // Hz : deux pôles, sur tout
    fab_nombre_t porte;                        // la dernière part du son, coupée en ligne droite (0 : il s'éteint)
    fab_nombre_t balai, balai_chute, balai_ms, balai_q;    // un passe-bas qui résonne et se ferme : Hz × (1 + chute × e^(−t / ms)) ; 0 : non
    uint8_t balai_bande;                // sa bande au lieu de son grave
    fab_nombre_t hache_hz, hache;              // le volume qui bat : combien de fois par seconde, jusqu'où (1 : jusqu'au silence)
    fab_nombre_t echo_ms, echo, echo_coupe;    // il se répète, chaque fois × echo, plus sourd (Hz, 0 : non) ; quelques ms : un tube, un ressort
    uint8_t envers;                     // joué à l'envers
} fab_couleur_t;

typedef struct
{
    fab_nombre_t duree;                        // × la loi du fût
    fab_corps_t corps;
    fab_bruit_t bruit;
    fab_clic_t clic;
    fab_couleur_t couleur;
    uint8_t graine;                     // le hasard de son bruit : celui avec lequel il a été choisi à l'oreille, où que soit son rang
    uint8_t timbre;
    fab_nombre_t t_bas, t_haut;
} fab_recette_t;

// Les réglages d'un projet neuf (batterie_vide) : là, une recette sonne telle qu'elle est écrite.
#define FAB_FUTS 3
static const uint8_t FAB_NEUTRE_ACCORD[FAB_FUTS] = { 50, 64, 64 };
static const uint8_t FAB_NEUTRE_TIMBRE[FAB_FUTS] = { 64, 80, 40 };

#include "fabrique_recettes.h"

// Les seize premiers sons ont chacun leur calcul (batterie.arm.c) ; après eux, les recettes. NULL : ce son n'en est pas une.
static const uint8_t FAB_PREMIER[FAB_FUTS] = { 6, 5, 5 };

static inline const fab_recette_t *fab_recette(int fut, int modele)
{
    if (modele < FAB_PREMIER[fut])
        return 0;
    const int k = modele - FAB_PREMIER[fut];
    return fut == 0 ? &FAB_KICKS[k] : fut == 1 ? &FAB_CAISSES[k] : &FAB_CHARLEYS[k];
}

// Ce que le Timbre fait à ce qu'il mène : 1 à sa place de départ, t_bas et t_haut aux deux bouts (des octaves, 0 au départ, pour la
// brillance).
static inline double fab_timbre(int fut, const fab_recette_t *r, int timbre)
{
    const int neutre = FAB_NEUTRE_TIMBRE[fut];
    const double centre = r->timbre == FAB_T_BRILLANCE ? 0.0 : 1.0;
    return timbre < neutre ? centre + ((double)r->t_bas - centre) * (neutre - timbre) / neutre
                           : centre + ((double)r->t_haut - centre) * (timbre - neutre) / (127 - neutre);
}

// La fréquence que montre l'Accord : celle du corps, sinon le centre ou le bas du bruit.
static inline double fab_hertz(int fut, const fab_recette_t *r, int accord)
{
    const double o = (accord - FAB_NEUTRE_ACCORD[fut]) / 64.0;
    if (r->corps.hz > 0)
        return (double)r->corps.hz * pow(2.0, o * (double)r->corps.octaves);
    const float hz = r->bruit.bande > 0 ? r->bruit.bande : r->bruit.haut;
    return (double)hz * pow(2.0, o * (double)r->bruit.octaves);
}

// --- Les entiers --------------------------------------------------------------------------------------------------------------------

static inline int32_t fab_mul30(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 30);
}

static inline int32_t fab_mul15(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 15);
}

static inline int32_t fab_mul12(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 12);
}

static inline int32_t fab_borner(int32_t v, int32_t max)
{
    return v < -max ? -max : (v > max ? max : v);
}

static inline uint32_t fab_hasard(uint32_t x)       // xorshift32 : jamais zéro
{
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    return x;
}

static inline int32_t fab_decroissance(double s)    // 60 dB en s secondes
{
    return (int32_t)(pow(0.001, 1.0 / (s * FAB_FREQ)) * FAB_UN);
}

static inline int32_t fab_constante(double s)
{
    return s > 0 ? (int32_t)(exp(-1.0 / (s * FAB_FREQ)) * FAB_UN) : 0;
}

static inline uint32_t fab_increment(double hz)
{
    const double max = 0.49 * FAB_FREQ;
    return (uint32_t)((hz > max ? max : hz) / FAB_FREQ * 4294967296.0);
}

static inline int32_t fab_pole_haut(double hz)
{
    return (int32_t)(32768.0 / (1.0 + 2.0 * M_PI * hz / FAB_FREQ));
}

static inline int32_t fab_pole_bas(double hz)
{
    return (int32_t)(32768.0 * (1.0 - exp(-2.0 * M_PI * hz / FAB_FREQ)));
}

static inline int32_t fab_niveau(double x)          // Q12
{
    return (int32_t)(4096.0 * x);
}

// --- Le calcul ----------------------------------------------------------------------------------------------------------------------
//
// Sur la DS (67 MHz, pas de division) : rien ne se divise ni ne s'interroge à chaque trame. Où chaque chose commence et finit se
// compte d'avance, en trames ; une boucle ne va que d'une borne à la suivante. Le bruit et la couleur avancent par petits blocs
// (FAB_BLOC trames, sur la pile : la mémoire rapide), un filtre après l'autre, chacun tout entier dans les registres.

#define FAB_BLOC 64

typedef struct
{
    uint32_t ph, inc;
    int32_t sup, clac;                  // ce que la chute et le clac ajoutent à sa hauteur
    int32_t env, dec;                   // l'enveloppe, son niveau compris (Q30, le quart du plein)
    int tenu, bouge, fin;               // plein jusque-là ; sa hauteur change jusque-là ; éteint
} fab_voix_t;

enum { FAB_CORPS, FAB_BRUIT = FAB_CORPS + 1 + FAB_PARTIELS, FAB_CLIC, FAB_COULEUR, FAB_ECHO, FAB_FONDU, FAB_ENVERS, FAB_FINI };

typedef struct
{
    const int16_t *sinus, *tanh;        // T_SINUS (1024), T_TANH (258)
    int16_t *dest;
    int n;                              // la longueur du son
    int etape, i;                       // la couche en cours, sa trame
    // Le corps et ses partiels ; leur chute, leur FM, reprises du début par chacun
    fab_voix_t voix[1 + FAB_PARTIELS];
    uint8_t onde;
    int32_t e_chute, d_chute, e_clac, d_clac;
    uint32_t ph_fm, inc_fm;
    int32_t fm, e_fm, d_fm;
    // Le bruit
    uint8_t sorte;
    uint32_t hasard, phs[6], incs[6], grain, ph_grain;
    int32_t tenu_v;
    int32_t ah, bl, h1, x1, h2, x2, lp;
    int32_t b0, a1, a2, bx1, bx2, by1, by2;         // la bande, Q28
    uint32_t b_reste;
    int32_t b_niveau, b_env, b_dec, traine, e_eclat, d_eclat, rampe, d_rampe;
    int b_tenu, b_attaque, b_fin, ecart, eclats, prochain, dernier;
    uint32_t g_haut, g_bande;           // où ses filtres arrivent (une phase par trame) ; le reste du chemin, qui s'éteint
    int32_t g_sup_haut, g_sup_bande, g_env, g_dec;
    float g_q;
    // Le clic
    uint8_t clic;
    int32_t c_env, c_dec, c_haut, c_hp, c_x;
    uint32_t c_ph, c_inc;
    int c_fin;
    // La couleur
    uint8_t satur, bits, tient, reste;
    bool colore;                        // elle a quelque chose à faire
    int32_t pousse, biais, continu, coupe, l1, l2, garde;
    int32_t a_continu, c1, cx;          // une onde décalée sature d'un côté : ce qu'elle y gagne de continu s'ôte (12 Hz)
    int porte;
    int32_t d_porte;
    uint32_t v_inc;                     // le filtre qui balaie
    int32_t v_sup, v_env, v_dec, v_f, v_q, v_entree, v_grave, v_bande;
    bool v_sort_bande;
    uint32_t t_ph, t_inc;               // le volume qui bat
    int32_t t_fond;
    // L'écho, puis l'envers
    int e_ecart, e_fin;
    int32_t e_retour, e_coupe, e_lp, e_pente, e_entree;
    bool envers;
} fabrique_t;

static inline int32_t fab_lire_sinus(const int16_t *t, uint32_t ph)
{
    const int i = (int)(ph >> 22);
    const int32_t a = t[i], b = t[(i + 1) & 1023];
    return a + (((b - a) * (int32_t)((ph >> 6) & 0xFFFF)) >> 16);
}

static inline int32_t fab_lire_tanh(const int16_t *t, int32_t x)       // Q12 → Q15
{
    int32_t v = x < 0 ? -x : x;
    if (v >= 16384)
        v = 16383;
    const int i = v >> 6;
    const int32_t y = t[i] + (((t[i + 1] - t[i]) * (v & 63)) >> 6);
    return x < 0 ? -y : y;
}

static inline int fab_min(int a, int b)
{
    return a < b ? a : b;
}

static inline int fab_max(int a, int b)
{
    return a > b ? a : b;
}

// Les trames d'un morceau de son de s secondes, au plus n.
static inline int fab_trames(double s, int n)
{
    const double t = s * FAB_FREQ;
    return t < n ? (int)t + 1 : n;
}

// Les filtres du bruit, à cette place des réglages.
static void fab_filtres(fabrique_t *f, const fab_bruit_t *b, double k)
{
    const double max = 0.46 * FAB_FREQ;
    const double haut = b->haut * k, bas = b->bas * k, bande = b->bande * k < max ? b->bande * k : max;
    f->ah = b->haut > 0 ? fab_pole_haut(haut) : 0;
    f->bl = b->bas > 0 && bas < max ? fab_pole_bas(bas) : 0;
    f->g_haut = b->haut > 0 ? fab_increment(haut) : 0;
    f->g_bande = b->bande > 0 ? fab_increment(bande) : 0;
    f->g_q = b->q;
    if (b->bande > 0)
    {
        const double w = 2.0 * M_PI * bande / FAB_FREQ, al = sin(w) / (2.0 * (double)b->q), a0 = 1.0 + al;
        f->b0 = (int32_t)(al / a0 * (1 << 28));
        f->a1 = (int32_t)(-2.0 * cos(w) / a0 * (1 << 28));
        f->a2 = (int32_t)((1.0 - al) / a0 * (1 << 28));
    }
}

// Où en est une fréquence qui glisse, en phase par trame ; jamais plus haut que « max ».
static inline uint32_t fab_glissee(uint32_t inc, int32_t sup, int32_t env, uint32_t max)
{
    const uint32_t p = inc + (uint32_t)fab_mul30(sup, env);
    return p > max ? max : p;
}

// Les filtres du bruit à cet instant, refaits tous les FAB_BLOC trames : le sinus vient de la table, il reste deux divisions.
static void fab_glisser(fabrique_t *f)
{
    if (f->g_haut)
    {
        const uint32_t p = fab_glissee(f->g_haut, f->g_sup_haut, f->g_env, 0x70000000u);
        f->ah = (int32_t)(32768.0f / (1.0f + (float)p * (6.2831853f / 4294967296.0f)));
    }
    if (f->g_bande)
    {
        const uint32_t p = fab_glissee(f->g_bande, f->g_sup_bande, f->g_env, 0x74000000u);
        const float sw = (float)fab_lire_sinus(f->sinus, p) / 32767.0f, cw = (float)fab_lire_sinus(f->sinus, p + 0x40000000u) / 32767.0f;
        const float al = sw / (2.0f * f->g_q), k = 268435456.0f / (1.0f + al);
        f->b0 = (int32_t)(al * k);
        f->a1 = (int32_t)(-2.0f * cw * k);
        f->a2 = (int32_t)((1.0f - al) * k);
    }
    f->g_env = fab_mul30(f->g_env, f->g_dec);
}

// Les six carrés de la TR-808, en hertz
static const double FAB_CARRES[6] = { 205.3, 304.4, 369.6, 522.7, 540.0, 800.0 };

// Le son « r » du fût, aux trois réglages, de n trames ; « graine » : son hasard, toujours le même.
static FAB_POSE void fab_commencer(fabrique_t *f, int fut, const fab_recette_t *r, int accord, int timbre, int n, uint32_t graine,
                          const int16_t *sinus, const int16_t *tanhs, int16_t *dest)
{
    memset(f, 0, sizeof(*f));
    f->sinus = sinus;
    f->tanh = tanhs;
    f->dest = dest;
    f->n = n;
    const double s = (double)n / FAB_FREQ;
    const double o = (accord - FAB_NEUTRE_ACCORD[fut]) / 64.0;
    const double t = fab_timbre(fut, r, timbre);
    double mene[FAB_T_BRILLANCE];
    for (int i = 0; i < FAB_T_BRILLANCE; i++)
        mene[i] = r->timbre == i ? t : 1.0;
    const double brille = r->timbre == FAB_T_BRILLANCE ? pow(2.0, t) : 1.0;

    // Le corps
    const fab_corps_t *c = &r->corps;
    if (c->hz > 0)
    {
        const double hz = (double)c->hz * pow(2.0, o * (double)c->octaves), chute = (double)c->chute * mene[FAB_T_CHUTE];
        const double declin = c->declin > 0 ? (double)c->declin : 1.0, fm = (double)c->fm * mene[FAB_T_FM];
        f->onde = c->onde;
        f->d_chute = fab_constante((double)c->chute_ms / 1000.0);
        f->d_clac = fab_constante((double)c->clac_ms / 1000.0);
        f->fm = (int32_t)(fm / (2.0 * M_PI) * 131072.0);
        f->inc_fm = fab_increment(hz * (double)c->fm_rapport);
        f->d_fm = fab_constante((double)c->fm_ms / 1000.0);
        // Au bout de quatorze constantes de temps, il ne reste qu'un millionième d'une chute : la hauteur ne bouge plus.
        double ms = chute > 0 || chute < 0 ? (double)c->chute_ms : 0.0;     // (négative : il monte)
        if (c->clac_hz > 0 && (double)c->clac_ms > ms)
            ms = (double)c->clac_ms;
        if (fm > 0 && (double)c->fm_ms > ms)
            ms = (double)c->fm_ms;
        const int bouge = ms > 0 ? fab_trames(0.014 * ms, n) : 0;
        for (int j = 0; j <= FAB_PARTIELS; j++)
        {
            const double rapport = j ? (double)c->partiels[j - 1].rapport : 1.0;
            const double niveau = (j ? (double)c->partiels[j - 1].niveau * mene[FAB_T_PARTIELS] : 1.0) * (double)c->niveau * mene[FAB_T_CORPS];
            const double part = declin * (j ? (double)c->partiels[j - 1].declin : 1.0);
            fab_voix_t *v = &f->voix[j];
            if (rapport <= 0 || niveau <= 0)
                continue;
            v->inc = fab_increment(hz * rapport);
            const double sup = fab_increment(hz) * chute * rapport;             // (jamais plus haut que la moitié de FAB_FREQ)
            v->sup = (int32_t)(sup < 2.1e9 ? sup : 2.1e9);
            v->clac = (int32_t)fab_increment((double)c->clac_hz);
            v->env = (int32_t)(FAB_UN / 4 * (niveau < 7.9 ? niveau : 7.9));
            v->tenu = fab_trames(s * (double)c->tenu * part, n);
            v->dec = fab_decroissance(s * part * (1.0 - (double)c->tenu));
            v->bouge = bouge;
            v->fin = fab_trames(s * part, n);
        }
    }

    // Le bruit
    const fab_bruit_t *b = &r->bruit;
    if (b->sorte != FAB_MUET)
    {
        const double k = pow(2.0, o * (double)b->octaves), declin = b->declin > 0 ? (double)b->declin : 1.0;
        f->sorte = b->sorte;
        f->hasard = graine;
        fab_filtres(f, b, k * brille);
        if (b->glisse > 0)
        {
            const double g = (double)b->glisse * mene[FAB_T_GLISSE];
            const double h = (double)f->g_haut * g, z = (double)f->g_bande * g;
            f->g_sup_haut = (int32_t)(h < 1.8e9 ? h : 1.8e9);
            f->g_sup_bande = (int32_t)(z < 1.8e9 ? z : 1.8e9);
            f->g_env = FAB_UN;
            f->g_dec = (int32_t)(exp(-FAB_BLOC * 1000.0 / ((double)b->glisse_ms * FAB_FREQ)) * FAB_UN);
        }
        for (int i = 0; b->sorte == FAB_METAL && i < 6; i++)
        {
            f->incs[i] = fab_increment(FAB_CARRES[i] * (double)b->grain * k);
            f->phs[i] = i & 1 ? 0x80000000u : 0;        // trois en haut, trois en bas : le métal part de zéro, sans claquer
        }
        if (b->sorte == FAB_TENU)
            f->grain = fab_increment((double)b->grain * k * brille);
        if (b->sorte == FAB_RARE)
            f->grain = (uint32_t)((double)b->grain / FAB_FREQ * 4294967296.0);
        f->b_niveau = fab_niveau((double)b->niveau * mene[FAB_T_BRUIT]);
        f->b_env = FAB_UN;
        f->b_dec = fab_decroissance(s * declin * (1.0 - (double)b->tenu));
        f->b_attaque = fab_min((int)((double)b->attaque_ms * mene[FAB_T_ATTAQUE] * FAB_FREQ / 1000.0), n / 4);
                                                        // (plus longue, il s'éteindrait avant d'être monté)
        f->d_rampe = f->b_attaque ? FAB_UN / f->b_attaque : 0;
        f->eclats = b->eclats;
        f->ecart = (int)((double)b->ecart_ms * mene[FAB_T_ECART] * FAB_FREQ / 1000.0);
        // Tous les éclats tiennent dans les trois quarts du son : le dernier s'éteint avant sa fin.
        if (f->eclats && f->ecart * f->eclats > n * 3 / 4)
            f->ecart = n * 3 / 4 / f->eclats;
        f->dernier = f->eclats ? (f->eclats - 1) * f->ecart : 0;
        f->d_eclat = fab_constante((double)b->eclat_ms / 1000.0);
        f->traine = fab_niveau((double)b->traine * mene[FAB_T_TRAINE]);
        f->b_tenu = fab_max(f->dernier, (int)(n * declin * (double)b->tenu));
        f->b_fin = fab_min(n, f->b_tenu + fab_trames(s * declin * (1.0 - (double)b->tenu), n));
        if (f->eclats)
            f->b_fin = fab_max(f->b_fin, fab_min(n, f->dernier + fab_trames(0.007 * (double)b->eclat_ms, n)));
    }

    // Le clic : sept constantes de temps (−60 dB)
    if (r->clic.sorte != FAB_SANS_CLIC)
    {
        f->clic = r->clic.sorte;
        f->c_env = (int32_t)(FAB_UN / 4 * (double)r->clic.niveau * mene[FAB_T_CLIC]);
        f->c_dec = fab_constante((double)r->clic.ms / 1000.0);
        f->c_haut = fab_pole_haut((double)r->clic.hz);
        f->c_inc = fab_increment((double)r->clic.hz);
        f->c_fin = fab_trames(0.007 * (double)r->clic.ms, n);
        if (!f->hasard)
            f->hasard = graine;
    }

    // La couleur
    const fab_couleur_t *q = &r->couleur;
    f->satur = q->satur;
    f->pousse = fab_niveau((double)q->pousse * mene[FAB_T_POUSSE]);
    f->biais = fab_niveau((double)q->biais);
    f->continu = q->satur == FAB_TANH ? fab_lire_tanh(tanhs, f->biais) : 0;
    f->a_continu = f->biais ? fab_pole_haut(12) : 0;
    f->bits = q->bits;
    f->tient = q->tient;
    f->coupe = q->coupe > 0 && (double)q->coupe * brille < 0.46 * FAB_FREQ ? fab_pole_bas((double)q->coupe * brille) : 0;
    f->porte = q->porte > 0 ? n - (int)(n * (double)q->porte) : n;
    f->d_porte = f->porte < n ? FAB_UN / (n - f->porte) : 0;
    if (q->balai > 0)
    {
        const double hz = (double)q->balai * brille * pow(2.0, o * (double)c->octaves), z = hz * (double)q->balai_chute * mene[FAB_T_BALAI];
        f->v_inc = fab_increment(hz);
        f->v_sup = (int32_t)(fab_increment(z < 12000 ? z : 12000));
        f->v_env = FAB_UN;
        f->v_dec = (int32_t)(exp(-FAB_BLOC * 1000.0 / ((double)q->balai_ms * FAB_FREQ)) * FAB_UN);
        f->v_q = (int32_t)(32768.0 / (double)q->balai_q);
        f->v_entree = q->balai_q > 1.6f ? (int32_t)(32768.0 * 1.6 / (double)q->balai_q) : 32768;    // plus il résonne, moins il entre
        f->v_sort_bande = q->balai_bande != 0;
    }
    if (q->hache > 0)
    {
        const double p = (double)q->hache * mene[FAB_T_HACHE];
        f->t_inc = fab_increment((double)q->hache_hz);
        f->t_fond = (int32_t)(16384.0 * (p < 1 ? p : 1));
    }
    f->colore = f->satur || f->bits || f->tient || f->coupe || f->porte < n || f->v_inc || f->t_fond;
    if (q->echo > 0)
    {
        const double g = (double)q->echo * mene[FAB_T_ECHO];
        // Sous douze millisecondes, ce n'est plus un écho : un tube, que l'Accord accorde, et qui enfle (il entre moins fort).
        const bool tube = q->echo_ms < 12;
        const double k = tube ? pow(2.0, -o * (double)(c->hz > 0 ? c->octaves : b->octaves)) : 1.0;
        f->e_ecart = fab_max(8, (int)((double)q->echo_ms * k * FAB_FREQ / 1000.0));
        f->e_entree = tube ? (int32_t)(32768.0 * (1.15 - 0.95 * (g < 0.96 ? g : 0.96) < 1 ? 1.15 - 0.95 * (g < 0.96 ? g : 0.96) : 1)) : 32768;
        f->e_fin = n / 5;
        f->e_pente = FAB_UN / f->e_fin;
        f->e_retour = (int32_t)(32768.0 * (g < 0.96 ? g : 0.96));
        f->e_coupe = q->echo_coupe > 0 ? fab_pole_bas((double)q->echo_coupe) : 32768;
    }
    f->envers = q->envers != 0;
    for (int i = 0; i < n; i++)
        dest[i] = 0;
}

static inline int32_t fab_onde(const int16_t *sinus, int onde, uint32_t p)
{
    if (onde == FAB_SINUS)
        return fab_lire_sinus(sinus, p);
    if (onde == FAB_TRIANGLE)
    {
        const int32_t w = (int32_t)(p + 0x40000000u);           // part de zéro et monte, comme le sinus
        return ((w < 0 ? ~w : w) >> 15) - 32768;
    }
    if (onde == FAB_SCIE)
        return ((int32_t)p >> 17) + ((int32_t)p >> 19);
    if (onde == FAB_FINE)
        return p < 0x30000000u ? 26000 : -6000;                 // (autant au-dessus de zéro qu'au-dessous)
    return (int32_t)p < 0 ? -20000 : 20000;
}

static inline int16_t fab_ajouter(int32_t avant, int32_t v)
{
    v += avant;
    return (int16_t)(v < -32767 ? -32767 : (v > 32767 ? 32767 : v));
}

// Un partiel du corps, ajouté au quart du plein, de la trame « de » à « a » ; rend vrai quand il s'est éteint.
static bool fab_corps(fabrique_t *f, fab_voix_t *v, int de, int a)
{
    const int16_t *const sinus = f->sinus;
    const int onde = f->onde;
    if (de == 0)
    {
        f->e_chute = f->e_clac = f->e_fm = FAB_UN;
        f->ph_fm = 0;
    }
    a = fab_min(a, v->fin);
    for (int i = de; i < a;)
    {
        int z = i < v->tenu ? fab_min(a, v->tenu) : a;
        const int32_t dec = i < v->tenu ? FAB_UN : v->dec;
        int16_t *d = f->dest + i;
        uint32_t ph = v->ph;
        const uint32_t inc = v->inc;
        int32_t env = v->env;
        if (i < v->bouge)
        {
            z = fab_min(z, v->bouge);
            const int32_t sup = v->sup, clac = v->clac, fm = f->fm, d_chute = f->d_chute, d_clac = f->d_clac;
            int32_t e_chute = f->e_chute, e_clac = f->e_clac;
            if (fm)
            {
                const int32_t d_fm = f->d_fm;
                const uint32_t inc_fm = f->inc_fm;
                uint32_t ph_fm = f->ph_fm;
                int32_t e_fm = f->e_fm;
                for (int k = z - i; k > 0; k--, d++)
                {
                    const uint32_t p = ph + (uint32_t)fab_lire_sinus(sinus, ph_fm) * (uint32_t)fab_mul30(fm, e_fm);
                    ph_fm += inc_fm;
                    e_fm = fab_mul30(e_fm, d_fm);
                    *d = fab_ajouter(*d, fab_mul30(fab_onde(sinus, onde, p), env));
                    ph += inc + (uint32_t)fab_mul30(sup, e_chute) + (uint32_t)fab_mul30(clac, e_clac);
                    e_chute = fab_mul30(e_chute, d_chute);
                    e_clac = fab_mul30(e_clac, d_clac);
                    env = fab_mul30(env, dec);
                }
                f->ph_fm = ph_fm;
                f->e_fm = e_fm;
            }
            else if (clac)
                for (int k = z - i; k > 0; k--, d++)
                {
                    *d = fab_ajouter(*d, fab_mul30(fab_onde(sinus, onde, ph), env));
                    ph += inc + (uint32_t)fab_mul30(sup, e_chute) + (uint32_t)fab_mul30(clac, e_clac);
                    e_chute = fab_mul30(e_chute, d_chute);
                    e_clac = fab_mul30(e_clac, d_clac);
                    env = fab_mul30(env, dec);
                }
            else
                for (int k = z - i; k > 0; k--, d++)
                {
                    *d = fab_ajouter(*d, fab_mul30(fab_onde(sinus, onde, ph), env));
                    ph += inc + (uint32_t)fab_mul30(sup, e_chute);
                    e_chute = fab_mul30(e_chute, d_chute);
                    env = fab_mul30(env, dec);
                }
            f->e_chute = e_chute;
            f->e_clac = e_clac;
        }
        else if (onde == FAB_SINUS)
            for (int k = z - i; k > 0; k--, d++)
            {
                *d = fab_ajouter(*d, fab_mul30(fab_lire_sinus(sinus, ph), env));
                ph += inc;
                env = fab_mul30(env, dec);
            }
        else
            for (int k = z - i; k > 0; k--, d++)
            {
                *d = fab_ajouter(*d, fab_mul30(fab_onde(sinus, onde, ph), env));
                ph += inc;
                env = fab_mul30(env, dec);
            }
        v->ph = ph;
        v->env = env;
        i = z;
    }
    return a >= v->fin;
}

// Un bloc de ce bruit-là, avant ses filtres.
static void fab_source(fabrique_t *f, int32_t *x, int nb)
{
    uint32_t hasard = f->hasard;
    if (f->sorte == FAB_METAL)
    {
        // Chaque carré à son tour : une phase dans un registre, et son signe.
        for (int k = 0; k < nb; k++)
            x[k] = 30000;
        for (int j = 0; j < 6; j++)
        {
            uint32_t ph = f->phs[j];
            const uint32_t inc = f->incs[j];
            for (int k = 0; k < nb; k++)
            {
                ph += inc;
                if ((int32_t)ph >= 0)
                    x[k] -= 10000;
            }
            f->phs[j] = ph;
        }
        return;
    }
    if (f->sorte == FAB_BLANC)
        for (int k = 0; k < nb; k++)
        {
            hasard = fab_hasard(hasard);
            x[k] = (int32_t)hasard >> 16;
        }
    else if (f->sorte == FAB_TENU)
        for (int k = 0; k < nb; k++)
        {
            const uint32_t avant = f->ph_grain;
            hasard = fab_hasard(hasard);
            f->ph_grain += f->grain;
            if (f->ph_grain < avant || !f->tenu_v)
                f->tenu_v = (int32_t)hasard >> 16;
            x[k] = f->tenu_v;
        }
    else
        for (int k = 0; k < nb; k++)
        {
            hasard = fab_hasard(hasard);
            x[k] = 0;
            if (hasard < f->grain)
            {
                hasard = fab_hasard(hasard);            // un grain : sa force et son signe au hasard
                x[k] = (int32_t)hasard >> 16;
            }
        }
    f->hasard = hasard;
}

static bool fab_bruit(fabrique_t *f, int de, int a)
{
    int32_t x[FAB_BLOC];
    a = fab_min(a, f->b_fin);
    for (int i = de; i < a;)
    {
        const int nb = fab_min(FAB_BLOC - (i & (FAB_BLOC - 1)), a - i);         // les mêmes blocs, d'où qu'on reprenne
        if (f->g_env && !(i & (FAB_BLOC - 1)))
            fab_glisser(f);
        fab_source(f, x, nb);
        if (f->ah)
        {
            const int32_t ah = f->ah;
            int32_t h1 = f->h1, x1 = f->x1, h2 = f->h2, x2 = f->x2;
            for (int k = 0; k < nb; k++)
            {
                h1 = fab_mul15(h1 + x[k] - x1, ah);
                x1 = x[k];
                h2 = fab_mul15(h2 + h1 - x2, ah);
                x2 = h1;
                x[k] = h2;
            }
            f->h1 = h1, f->x1 = x1, f->h2 = h2, f->x2 = x2;
        }
        if (f->b0)
        {
            const int32_t b0 = f->b0, a1 = f->a1, a2 = f->a2;
            int32_t bx1 = f->bx1, bx2 = f->bx2, by1 = f->by1, by2 = f->by2;
            uint32_t reste = f->b_reste;
            for (int k = 0; k < nb; k++)
            {
                // Ce que l'arrondi ôte revient à la trame d'après : dans le grave, il s'ajouterait jusqu'à couvrir le son.
                const int64_t somme = (int64_t)b0 * (x[k] - bx2) - (int64_t)a1 * by1 - (int64_t)a2 * by2 + reste;
                bx2 = bx1;
                bx1 = x[k];
                by2 = by1;
                by1 = (int32_t)(somme >> 28);
                reste = (uint32_t)somme & ((1u << 28) - 1);
                x[k] = by1;
            }
            f->bx1 = bx1, f->bx2 = bx2, f->by1 = by1, f->by2 = by2, f->b_reste = reste;
        }
        if (f->bl)
        {
            const int32_t bl = f->bl;
            int32_t lp = f->lp;
            for (int k = 0; k < nb; k++)
            {
                lp += fab_mul15(x[k] - lp, bl);
                x[k] = lp;
            }
            f->lp = lp;
        }
        // Son enveloppe
        int32_t env = f->b_env;
        if (f->eclats)
        {
            int32_t eclat = f->e_eclat;
            for (int k = 0; k < nb; k++)
            {
                if (i + k == f->prochain)
                {
                    eclat = FAB_UN;
                    f->prochain = f->prochain < f->dernier ? f->prochain + f->ecart : -1;
                }
                int32_t v = fab_mul30(x[k], eclat);
                eclat = fab_mul30(eclat, f->d_eclat);
                if (i + k >= f->dernier)
                {
                    v += fab_mul12(fab_mul30(x[k], env), f->traine);
                    if (i + k >= f->b_tenu)
                        env = fab_mul30(env, f->b_dec);
                }
                x[k] = v;
            }
            f->e_eclat = eclat;
        }
        else
        {
            int k = 0;
            if (i < f->b_tenu)
                k = fab_min(nb, f->b_tenu - i);         // plein : rien à faire
            for (const int32_t dec = f->b_dec; k < nb; k++)
            {
                x[k] = fab_mul30(x[k], env);
                env = fab_mul30(env, dec);
            }
        }
        f->b_env = env;
        if (i < f->b_attaque)
        {
            const int32_t d_rampe = f->d_rampe;
            int32_t rampe = f->rampe;
            for (int k = 0; k < nb && i + k < f->b_attaque; k++)
            {
                x[k] = fab_mul30(x[k], rampe);
                rampe += d_rampe;
            }
            f->rampe = rampe;
        }
        const int32_t niveau = f->b_niveau;
        int16_t *const d = f->dest + i;
        for (int k = 0; k < nb; k++)
            d[k] = fab_ajouter(d[k], fab_mul12(x[k], niveau) >> 2);
        i += nb;
    }
    return a >= f->b_fin;
}

static bool fab_clic(fabrique_t *f, int de, int a)
{
    a = fab_min(a, f->c_fin);
    int32_t env = f->c_env;
    for (int i = de; i < a; i++)
    {
        int32_t x;
        if (f->clic == FAB_CLIC_BRUIT)
        {
            f->hasard = fab_hasard(f->hasard);
            const int32_t b = (int32_t)f->hasard >> 16;
            f->c_hp = fab_mul15(f->c_hp + b - f->c_x, f->c_haut);
            f->c_x = b;
            x = f->c_hp;
        }
        else
        {
            x = fab_lire_sinus(f->sinus, f->c_ph);
            f->c_ph += f->c_inc;
        }
        f->dest[i] = fab_ajouter(f->dest[i], fab_mul30(x, env));
        env = fab_mul30(env, f->c_dec);
    }
    f->c_env = env;
    return a >= f->c_fin;
}

static void fab_couleur(fabrique_t *f, int de, int a)
{
    int32_t x[FAB_BLOC];
    for (int i = de; i < a;)
    {
        const int nb = fab_min(FAB_BLOC - (i & (FAB_BLOC - 1)), a - i);
        int16_t *const d = f->dest + i;
        const int32_t pousse = f->pousse, biais = f->biais;
        // Plein, une trame vaut 8 192 ; en Q12, 4 096.
        if (f->satur == FAB_PROPRE)
            for (int k = 0; k < nb; k++)
                x[k] = d[k];
        else if (f->satur == FAB_TANH)
        {
            const int16_t *const t = f->tanh;
            const int32_t continu = f->continu;
            for (int k = 0; k < nb; k++)
                x[k] = (fab_lire_tanh(t, fab_mul12(d[k], pousse) / 2 + biais) - continu) >> 1;
        }
        else if (f->satur == FAB_NET)
        {
            const int32_t zero = fab_borner(biais, 4095);
            for (int k = 0; k < nb; k++)
                x[k] = (fab_borner(fab_mul12(d[k], pousse) / 2 + biais, 4095) - zero) * 4;
        }
        else
        {
            const int16_t *const t = f->sinus;
            const int32_t zero = fab_lire_sinus(t, (uint32_t)biais << 18);
            for (int k = 0; k < nb; k++)
                x[k] = (fab_lire_sinus(t, (uint32_t)(fab_mul12(d[k], pousse) / 2 + biais) << 18) - zero) >> 1;
        }
        if (f->a_continu)
        {
            const int32_t ac = f->a_continu;
            int32_t c1 = f->c1, cx = f->cx;
            for (int k = 0; k < nb; k++)
            {
                c1 = fab_mul15(c1 + x[k] - cx, ac);
                cx = x[k];
                x[k] = c1;
            }
            f->c1 = c1;
            f->cx = cx;
        }
        if (f->v_inc)
        {
            if (!(i & (FAB_BLOC - 1)))
            {
                // (au-dessus de 5 200 Hz, ce filtre-là ne tient plus)
                f->v_f = 2 * fab_lire_sinus(f->sinus, fab_glissee(f->v_inc, f->v_sup, f->v_env, 0x28A00000u) >> 1);
                f->v_env = fab_mul30(f->v_env, f->v_dec);
            }
            const int32_t vf = f->v_f, vq = f->v_q, ve = f->v_entree;
            const bool sort_bande = f->v_sort_bande;
            int32_t grave = f->v_grave, bande = f->v_bande;     // ×16 : l'arrondi ne s'entend pas
            for (int k = 0; k < nb; k++)
            {
                grave += fab_mul15(bande, vf);
                bande += fab_mul15(fab_mul15(x[k] * 16, ve) - grave - fab_mul15(bande, vq), vf);
                x[k] = (sort_bande ? bande : grave) >> 4;
            }
            f->v_grave = grave;
            f->v_bande = bande;
        }
        if (f->tient)
            for (int k = 0; k < nb; k++)
            {
                if (!f->reste)
                {
                    f->garde = x[k];
                    f->reste = f->tient;
                }
                f->reste--;
                x[k] = f->garde;
            }
        if (f->bits)
        {
            const int q = 15 - f->bits;                         // le plein tient sur « bits » bits
            for (int k = 0; k < nb; k++)
                x[k] = ((x[k] + (1 << (q - 1))) >> q) * (1 << q);
        }
        if (f->coupe)
        {
            const int32_t coupe = f->coupe;
            int32_t l1 = f->l1, l2 = f->l2;
            for (int k = 0; k < nb; k++)
            {
                l1 += fab_mul15(x[k] - l1, coupe);
                l2 += fab_mul15(l1 - l2, coupe);
                x[k] = l2;
            }
            f->l1 = l1;
            f->l2 = l2;
        }
        if (f->t_fond)
        {
            const int16_t *const t = f->sinus;
            uint32_t ph = f->t_ph;
            for (int k = 0; k < nb; k++)
            {
                x[k] = fab_mul15(x[k], 32768 - fab_mul15(32767 - fab_lire_sinus(t, ph + 0x40000000u), f->t_fond));
                ph += f->t_inc;
            }
            f->t_ph = ph;
        }
        for (int k = fab_max(0, f->porte - i); k < nb; k++)
            x[k] = fab_mul30(x[k], (f->n - (i + k)) * f->d_porte);
        for (int k = 0; k < nb; k++)
            d[k] = (int16_t)fab_borner(x[k], 32767);
        i += nb;
    }
}

// L'écho lit le son déjà écrit : aucune mémoire de plus. Il ne s'éteint pas de lui-même à temps : son dernier cinquième s'en va
// en ligne droite (une fois l'écho fini : il relit ce qu'il a écrit).
static void fab_echo(fabrique_t *f, int de, int a)
{
    int16_t *const d = f->dest;
    const int ecart = f->e_ecart;
    const int32_t retour = f->e_retour, coupe = f->e_coupe;
    int32_t lp = f->e_lp;
    const int32_t entree = f->e_entree;
    if (entree < 32768)
        for (int i = de; i < fab_min(a, ecart); i++)
            d[i] = (int16_t)fab_mul15(d[i], entree);
    for (int i = fab_max(de, ecart); i < a; i++)
    {
        lp += fab_mul15(d[i - ecart] - lp, coupe);
        d[i] = fab_ajouter(fab_mul15(d[i], entree), fab_mul15(lp, retour));
    }
    f->e_lp = lp;

}

static void fab_fondu(fabrique_t *f, int de, int a)
{
    for (int i = fab_max(de, f->n - f->e_fin); i < a; i++)
        f->dest[i] = (int16_t)fab_mul30(f->dest[i], (f->n - i) * f->e_pente);
}

static bool fab_envers(fabrique_t *f, int de, int a)
{
    a = fab_min(a, f->n / 2);
    for (int i = de; i < a; i++)
    {
        const int16_t v = f->dest[i];
        f->dest[i] = f->dest[f->n - 1 - i];
        f->dest[f->n - 1 - i] = v;
    }
    return a >= f->n / 2;
}

// Avance de tant de trames au plus, toutes couches confondues ; vrai quand le son est prêt (à mettre au niveau : chacun a le sien).
static bool fab_avancer(fabrique_t *f, int trames)
{
    while (trames > 0 && f->etape < FAB_FINI)
    {
        const bool la = f->etape < FAB_BRUIT ? f->voix[f->etape].env != 0
                        : f->etape == FAB_BRUIT ? f->sorte != FAB_MUET : f->etape == FAB_CLIC ? f->clic != FAB_SANS_CLIC
                        : f->etape == FAB_COULEUR ? f->colore : f->etape < FAB_ENVERS ? f->e_ecart > 0 : f->envers;
        bool fini = !la;
        if (la)
        {
            const int k = fab_min(trames, f->n - f->i);
            if (f->etape < FAB_BRUIT)
                fini = fab_corps(f, &f->voix[f->etape], f->i, f->i + k);
            else if (f->etape == FAB_BRUIT)
                fini = fab_bruit(f, f->i, f->i + k);
            else if (f->etape == FAB_CLIC)
                fini = fab_clic(f, f->i, f->i + k);
            else if (f->etape == FAB_COULEUR)
                fab_couleur(f, f->i, f->i + k);
            else if (f->etape == FAB_ECHO)
                fab_echo(f, f->i, f->i + k);
            else if (f->etape == FAB_FONDU)
                fab_fondu(f, f->i, f->i + k);
            else
                fini = fab_envers(f, f->i, f->i + k);
            f->i += k;
            trames -= k;
            fini = fini || f->i >= f->n;
        }
        if (fini)
        {
            f->etape++;
            f->i = 0;
        }
    }
    return f->etape == FAB_FINI;
}

#endif
