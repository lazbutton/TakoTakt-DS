// TakoTakt DS : le moteur de grains (grain.h).
//
// Trois temps par bloc. La tête (grain_tete_bloc) avance dans le son et décide
// de ce qui naît, à la trame. Chaque naissance (grain_naitre) tire ses hasards,
// se cale sur le grain d'avant et prend son niveau. Puis chaque grain vivant
// (lire_grain) lit ses trames, par un sinus cardinal fenêtré comme lire_fin, et
// les ajoute sous son enveloppe.
//
// Un grain ne tient pas compte des bords du son : il avance tout droit dans un
// son prolongé (repli), et c'est en rangeant les trames qu'il va lire qu'on
// revient dedans : par la boucle si le son en a une, sinon en miroir. Rien n'est
// donc lu dehors, et rien ne claque.

#include <math.h>
#include <stdlib.h>
#include <string.h>

#include "grain.h"

// Le bloc

static const uint8_t BORNES[GRAIN_OCTETS] =
{
    [G_LECTURE] = NB_LECTURES - 1,
    [G_TAILLE] = 127, [G_DENSITE] = 127, [G_PLACE] = 127, [G_VITESSE] = 200, [G_GEL] = 1,
    [G_D_PLACE] = 127, [G_D_HAUTEUR] = 127, [G_D_PAN] = 127, [G_D_NIVEAU] = 127,
    [G_FORME] = NB_FORMES_GRAIN - 1,
    [G_FENETRE_DE] = 127, [G_FENETRE_A] = 127,
    [G_INTERVALLE] = NB_INTERVALLES - 1, [G_INT_PART] = 100, [G_ENVERS] = 100,
    [G_TEMPO] = NB_TEMPOS - 1,
    [G_LFO_PLACE] = 127, [G_LFO_TAILLE] = 127, [G_ENV_PLACE] = 127, [G_VEL_PLACE] = 127,
    [G_NUAGE] = 1, [G_EPAIS] = 3, [G_MELANGE] = 127, [G_SUIVRE] = 1,
};

int grain_borne(int octet)
{
    return octet >= 0 && octet < GRAIN_OCTETS ? BORNES[octet] : 0;
}

int grain_centre(int octet)
{
    if (octet == G_VITESSE)
        return 100;
    return octet >= G_LFO_PLACE && octet <= G_VEL_PLACE ? 64 : -1;
}

void grain_borner(uint8_t bloc[GRAIN_OCTETS])
{
    for (int i = 0; i < GRAIN_OCTETS; i++)
        if (bloc[i] > BORNES[i])
            bloc[i] = BORNES[i];
}

void grain_defaut(uint8_t bloc[GRAIN_OCTETS])
{
    memset(bloc, 0, GRAIN_OCTETS);
    bloc[G_LECTURE] = LECTURE_GRAINS;
    bloc[G_TAILLE] = 83;            // 102 ms
    bloc[G_DENSITE] = 93;           // 29 par seconde : trois grains se recouvrent, leurs cloches font une somme plate
    bloc[G_VITESSE] = 150;
    bloc[G_FENETRE_A] = 127;
    bloc[G_INT_PART] = 50;          // sans effet sans intervalle ; un intervalle choisi s'entend aussitôt, un grain sur deux
    bloc[G_LFO_PLACE] = bloc[G_LFO_TAILLE] = bloc[G_ENV_PLACE] = bloc[G_VEL_PLACE] = 64;
}

const char *const NOMS_NUAGES[NB_NUAGES] = { "Gel", "Pluie", "Essaim", "Nappe", "Bégaiement" };

bool grain_prereglage(int n, uint8_t bloc[GRAIN_OCTETS])
{
    // Taille, densité, vitesse, gel | hasards : place, hauteur, pano, niveau |
    // forme, intervalle et sa part, à rebours, tempo, épaisseur.
    static const struct
    {
        uint8_t taille, densite, vitesse, gel, d_place, d_hauteur, d_pan, d_niveau, forme, intervalle, part, envers,
            tempo, epais;
    } NUAGES[NB_NUAGES] =
    {
        // Un instant tenu : des grains longs qui se fondent, à peine dispersés.
        [NUAGE_GEL] = { 105, 95, 150, 1, 30, 1, 50, 0, GRAIN_CLOCHE, 0, 0, 0, 0, 1 },
        // Des gouttes : courtes, sèches, une à une, partout.
        [NUAGE_PLUIE] = { 45, 84, 150, 0, 108, 92, 127, 90, GRAIN_PERCUSSIVE, INTERVALLE_AIGU, 20, 0, 0, 0 },
        // Une foule de petits grains autour de la tête, qui frémit.
        [NUAGE_ESSAIM] = { 58, 127, 125, 0, 80, 45, 100, 60, GRAIN_CLOCHE, 0, 0, 15, 0, 1 },
        // Le son étalé, presque à l'arrêt, avec un peu de son octave.
        [NUAGE_NAPPE] = { 122, 84, 110, 0, 95, 12, 90, 20, GRAIN_CLOCHE, INTERVALLE_AIGU, 12, 25, 0, 1 },
        // Le même instant, redit à chaque double croche.
        [NUAGE_BEGAIEMENT] = { 88, 89, 150, 1, 0, 0, 0, 0, GRAIN_PERCUSSIVE, 0, 0, 0, TEMPO_DOUBLE, 0 },
    };
    if (n < 0 || n >= NB_NUAGES)
        return false;
    uint8_t avant[GRAIN_OCTETS];
    memcpy(avant, bloc, sizeof(avant));
    grain_defaut(bloc);
    if (avant[G_LECTURE] == LECTURE_GRAINS)
    {
        static const uint8_t GARDES[] = { G_PLACE, G_FENETRE_DE, G_FENETRE_A, G_MELANGE, G_NUAGE, G_SUIVRE };
        for (unsigned i = 0; i < sizeof(GARDES); i++)
            bloc[GARDES[i]] = avant[GARDES[i]];
    }
    bloc[G_TAILLE] = NUAGES[n].taille;
    bloc[G_DENSITE] = NUAGES[n].densite;
    bloc[G_VITESSE] = NUAGES[n].vitesse;
    bloc[G_GEL] = NUAGES[n].gel;
    bloc[G_D_PLACE] = NUAGES[n].d_place;
    bloc[G_D_HAUTEUR] = NUAGES[n].d_hauteur;
    bloc[G_D_PAN] = NUAGES[n].d_pan;
    bloc[G_D_NIVEAU] = NUAGES[n].d_niveau;
    bloc[G_FORME] = NUAGES[n].forme;
    bloc[G_INTERVALLE] = NUAGES[n].intervalle;
    bloc[G_INT_PART] = NUAGES[n].part;
    bloc[G_ENVERS] = NUAGES[n].envers;
    bloc[G_TEMPO] = NUAGES[n].tempo;
    bloc[G_EPAIS] = NUAGES[n].epais;
    grain_borner(bloc);
    return true;
}

// Les lois : la même proportion à chaque cran, l'oreille compte ainsi.
static double loi_taille_ms(int v)
{
    return 5.0 * pow(100.0, borner(v, 0, 127) / 127.0);
}

static double loi_densite(int v)
{
    return pow(100.0, borner(v, 0, 127) / 127.0);
}

static double loi_hauteur_c(int v)
{
    return v <= 0 ? 0.0 : 3.0 * pow(400.0, (borner(v, 1, 127) - 1) / 126.0);
}

// Le hasard de la place, dans l'unité de « demi » (la demi-fenêtre) ; « ms » :
// une milliseconde dans cette unité.
static double loi_ecart(int v, double demi, double ms)
{
    if (v <= 0)
        return 0.0;
    return demi <= ms ? demi : ms * pow(demi / ms, (borner(v, 1, 127) - 1) / 126.0);
}

int grain_taille_dms(int v)
{
    return (int)(loi_taille_ms(v) * 10.0 + 0.5);
}

int grain_densite_c(int v)
{
    return (int)(loi_densite(v) * 100.0 + 0.5);
}

int grain_hauteur_c(int v)
{
    return (int)(loi_hauteur_c(v) + 0.5);
}

int grain_ecart_ms(int v, int fenetre_ms)
{
    return (int)(loi_ecart(v, fenetre_ms / 2.0, 1.0) + 0.5);
}

int grain_a_la_fois(int epais)
{
    static const uint8_t FOIS[4] = { 16, 48, 100, GRAINS_MAX };
    return FOIS[borner(epais, 0, 3)];
}

int grain_couches(int epais)
{
    static const uint8_t COUCHES[4] = { 1, 3, 6, 12 };
    return COUCHES[borner(epais, 0, 3)];
}

#if MACHINE_FORTE
// Le moteur

#define FREQ_SON ((double)HORLOGE_BUS / TOPS_PAR_TRAME)     // 32 728,5 : ce qui compte le temps
#define TAILLE_MIN 48           // 1,5 ms : la taille poussée au plus court…
#define TAILLE_MAX 65536        // … et au plus long, 2 s

// Le lecteur : pour chaque hauteur au-dessus de la racine, demi-ton par
// demi-ton, un noyau étiré d'autant (il coupe ce qui se replierait), déroulé
// sur PHASES places entre deux trames ; entre deux places, une droite. Les
// trames qu'il pèse : 32 à la racine, 64 à une et à deux octaves, 128 à trois.
// Au-delà, le son se lit en sautant des trames, et se replie.
#define ETIRES 37               // de 0 à 36 demi-tons
#define PHASES 256
#define LOBES 16                // de chaque côté, comme lire_fin ; moins au-dessus d'une octave
#define LOBES_MIN 8
#define DEMI_MAX 64
#define PAS_MAX_LU 8.0          // trois octaves
typedef struct
{
    const float *t;             // (phases + 1) lignes de 2 × demi poids, chacune de somme 1
    int16_t demi, phases;
} noyau_t;
static noyau_t NOYAUX[ETIRES];
static float POIDS[320000];

// Les enveloppes, un point de plus au bout pour la droite ; leur moyenne, et
// celle de leur carré.
#define COURBE 1024
static float COURBES[NB_FORMES_GRAIN][COURBE + 2];
static float MOYENNE[NB_FORMES_GRAIN], CARRE[NB_FORMES_GRAIN];
#define ATTAQUE 32              // 1 ms : le bord raide d'un grain percussif, à toute taille (un huitième au plus)

typedef float v4f __attribute__((vector_size(16)));
typedef int16_t v4s __attribute__((vector_size(8)));

static inline v4f prendre4(const float *p)
{
    v4f v;
    memcpy(&v, p, sizeof(v));
    return v;
}

static inline float somme4(v4f v)
{
    return (v[0] + v[1]) + (v[2] + v[3]);
}

static double bessel_i0(double x)
{
    double s = 1, t = 1;
    for (int k = 1; k < 40; k++)
    {
        t *= (x / (2 * k)) * (x / (2 * k));
        s += t;
    }
    return s;
}

void grain_init(void)
{
    static bool fait;
    if (fait)
        return;
    fait = true;

    // La fenêtre de Kaiser (β = 7,5, comme lire_fin), de son centre à son bord.
    static float kaiser[4097 + 1];
    for (int i = 0; i <= 4096; i++)
    {
        double r = i / 4096.0;
        kaiser[i] = (float)(bessel_i0(7.5 * sqrt(1.0 - r * r)) / bessel_i0(7.5));
    }
    float *t = POIDS;
    for (int k = 0; k < ETIRES; k++)
    {
        double etire = pow(2.0, k / 12.0);
        double lobes = LOBES;
        if (etire > 2)
            lobes = LOBES * 2 / etire > LOBES_MIN ? LOBES * 2 / etire : LOBES_MIN;
        const double portee = lobes * etire;                    // en trames, de chaque côté
        const int demi = ((int)ceil(portee - 1e-9) + 3) & ~3;   // deux vecteurs de quatre par tour
        const int phases = (int)ceil(PHASES / etire);
        NOYAUX[k] = (noyau_t){ t, (int16_t)demi, (int16_t)phases };
        for (int p = 0; p <= phases; p++)
        {
            double somme = 0;
            for (int j = 0; j < 2 * demi; j++)
            {
                double u = j - (demi - 1) - (double)p / phases, a = fabs(u) / portee, c = 0;
                if (a < 1)
                {
                    double x = u / etire;
                    // Aux trames entières de la racine, zéro tout rond : elle sort telle quelle.
                    double cardinal = fabs(x) < 1e-9 ? 1.0 : (fabs(x - rint(x)) < 1e-9 ? 0.0 : sin(M_PI * x) / (M_PI * x));
                    int i = (int)(a * 4096);
                    c = cardinal * (kaiser[i] + (kaiser[i + 1] - kaiser[i]) * (a * 4096 - i));
                }
                t[j] = (float)c;
                somme += c;
            }
            for (int j = 0; j < 2 * demi; j++)
                t[j] = (float)(t[j] / somme);
            t += 2 * demi;
        }
    }

    for (int f = 0; f < NB_FORMES_GRAIN; f++)
    {
        double somme = 0, carre = 0;
        for (int i = 0; i <= COURBE; i++)
        {
            double u = (double)i / COURBE, w;
            if (f == GRAIN_CLOCHE)
                w = 0.5 - 0.5 * cos(2 * M_PI * u);
            else if (f == GRAIN_TRIANGLE)
                w = u < 0.5 ? 2 * u : 2 - 2 * u;
            else
                w = (exp(-5 * u) - exp(-5)) / (1 - exp(-5));    // le déclin ; retourné, il se lit à l'envers
            COURBES[f][i] = (float)w;
            somme += i < COURBE ? w : 0;
            carre += i < COURBE ? w * w : 0;
        }
        COURBES[f][COURBE + 1] = COURBES[f][COURBE];
        MOYENNE[f] = (float)(somme / COURBE);
        CARRE[f] = (float)(carre / COURBE);
    }
}

// Les sources

grain_source_t grain_source_zone(const sample_t *s, int zone)
{
    grain_source_t r;
    memset(&r, 0, sizeof(r));
    if (!s || zone < 0 || zone >= s->nb_zones)
        return r;
    const sample_zone_t *z = &s->zones[zone];
    r.ech = z->ech;
    r.canaux = s->canaux;
    r.trames = z->tete + z->boucle;
    r.boucle = z->boucle;
    r.vitesse = s->frequence == SAMPLE_FREQ_DEMI ? 0.5 : 1.0;
    return r;
}

void grain_anneau_vider(grain_anneau_t *a, int16_t *memoire, uint32_t trames, int canaux)
{
    a->ech = memoire;
    a->trames = trames;
    a->canaux = (uint8_t)borner(canaux, 1, 2);
    a->ecrites = 0;
    if (memoire)
        memset(memoire, 0, (size_t)trames * a->canaux * sizeof(int16_t));
}

void grain_anneau_ecrire(grain_anneau_t *a, const int16_t *ech, int trames)
{
    if (!a->ech || !a->trames)
        return;
    const size_t octets = a->canaux * sizeof(int16_t);
    while (trames > 0)
    {
        uint32_t ou = (uint32_t)(a->ecrites % a->trames), k = a->trames - ou;
        if (k > (uint32_t)trames)
            k = (uint32_t)trames;
        memcpy(a->ech + (size_t)ou * a->canaux, ech, k * octets);
        ech += (size_t)k * a->canaux;
        a->ecrites += k;
        trames -= (int)k;
    }
}

grain_source_t grain_source_anneau(const grain_anneau_t *a, bool vivant)
{
    grain_source_t r;
    memset(&r, 0, sizeof(r));
    r.ech = a->ech;
    r.canaux = a->canaux;
    r.anneau = true;
    r.vivant = vivant;
    r.trames = a->trames;
    r.vitesse = 1.0;
    r.ecrites = a->ecrites;
    return r;
}

// La fenêtre d'un nuage dans une source : d'où il ne sort pas, et où il reprend
// après la fin (la boucle du son, si la fenêtre la contient jusqu'au bout avec
// ce qui la précède : elle ne se referme qu'à son début). Un anneau compte
// depuis toujours : il finit à la dernière trame écrite.
typedef struct
{
    int64_t de, a, retour;
} cadre_t;

static cadre_t cadre_de(const uint8_t *b, const grain_source_t *s)
{
    const int64_t n = s->trames, origine = s->anneau ? s->ecrites - n : 0;
    int de = b[G_FENETRE_DE], a = b[G_FENETRE_A];
    if (de > a)
    {
        int c = de;
        de = a;
        a = c;
    }
    cadre_t c = { n * de / 127, n * a / 127, 0 };
    if (c.a - c.de < TAILLE_MIN)        // une fenêtre fermée garde 1,5 ms
    {
        c.a = c.de + TAILLE_MIN < n ? c.de + TAILLE_MIN : n;
        c.de = c.a > TAILLE_MIN ? c.a - TAILLE_MIN : 0;
    }
    c.retour = c.a;
    if (s->boucle && c.a == n && c.de <= n - (int64_t)s->boucle)
        c.retour = n - s->boucle;
    c.de += origine;
    c.a += origine;
    c.retour += origine;
    return c;
}

// Le bout de la fenêtre, passé par la tête : elle reprend à son début (ou à la
// boucle) ; en reculant (« pas » négatif), à sa fin. À l'arrêt, le bout est une
// place comme une autre. Compté depuis le début de la fenêtre.
static double plier_tete(double h, double l, double retour, double pas)
{
    if (pas > 0 ? h >= l : h > l)
    {
        const double tour = l - (retour < l ? retour : 0);
        return h - tour * (floor((h - l) / tour) + 1);
    }
    if (pas < 0 && h <= 0)
        return h + l * (floor(-h / l) + 1);
    if (h < 0)
    {
        h += l * ceil(-h / l);
        return h < l ? h : 0;
    }
    return h;
}

// Une trame du son prolongé, ramenée dedans : après la fin, la boucle ; sinon
// un miroir.
static int64_t repli(int64_t k, int64_t de, int64_t a, int64_t retour)
{
    if (k >= de && k < a)
        return k;
    if (k >= a && retour < a)
        return retour + (k - retour) % (a - retour);
    int64_t n = a - de;
    if (n <= 1)
        return de;
    int64_t tour = 2 * (n - 1), m = (k - de) % tour;
    if (m < 0)
        m += tour;
    return de + (m < n ? m : tour - m);
}

// Les trames « k » et suivantes (une sur « saut ») du son prolongé, en flottant.
typedef int16_t ech_t __attribute__((may_alias));     // (l'écho du synthé est rangé en mots de 32 bits)

static inline int64_t dans_l_anneau(int64_t k, int64_t trames)
{
    k %= trames;
    return k < 0 ? k + trames : k;
}

static void ranger(const grain_source_t *s, const int16_t *ech, int canaux, int64_t de, int64_t a, int64_t retour,
                   int64_t k, int n, int saut, float *g, float *d)
{
    const ech_t *e = (const ech_t *)ech;
    if (saut == 1 && k >= de && k + n <= a)
    {
        int64_t p = s->anneau ? dans_l_anneau(k, s->trames) : k;
        if (!s->anneau || p + n <= (int64_t)s->trames)
        {
            // D'un seul tenant : presque toujours.
            const ech_t *q = e + p * canaux;
            if (canaux == 1)
            {
                int i = 0;
                for (; i + 4 <= n; i += 4)
                {
                    v4s x;
                    memcpy(&x, q + i, sizeof(x));
                    v4f y = __builtin_convertvector(x, v4f);
                    memcpy(g + i, &y, sizeof(y));
                }
                for (; i < n; i++)
                    g[i] = q[i];
            }
            else
            {
                for (int i = 0; i < n; i++)
                {
                    g[i] = q[2 * i];
                    d[i] = q[2 * i + 1];
                }
            }
            return;
        }
    }
    for (int i = 0; i < n; i++, k += saut)
    {
        int64_t p = repli(k, de, a, retour);
        if (s->anneau)
            p = dans_l_anneau(p, s->trames);
        g[i] = e[p * canaux];
        if (canaux == 2)
            d[i] = e[2 * p + 1];
    }
}

// La somme de 2 × demi trames, pesées par un noyau pris entre deux lignes.
static inline float peser(const float *x, const float *a, const float *b, v4f f, int n)
{
    v4f s = { 0, 0, 0, 0 }, t = s;
    for (int j = 0; j < n; j += 8)
    {
        v4f p = prendre4(a + j), q = prendre4(a + j + 4);
        s += prendre4(x + j) * (p + f * (prendre4(b + j) - p));
        t += prendre4(x + j + 4) * (q + f * (prendre4(b + j + 4) - q));
    }
    return somme4(s + t);
}

static const noyau_t *noyau_de(double pas)
{
    if (pas <= 1.0001)
        return &NOYAUX[0];
    // (un demi-ton juste ne prend pas le suivant pour un arrondi)
    int k = (int)ceil(12.0 * log2(pas) - 0.01);
    return &NOYAUX[k < ETIRES ? k : ETIRES - 1];
}

// Ce qu'un grain lit au-delà de sa place, à ce pas, en trames (une de plus, pour
// l'arrondi).
static double portee_de(double pas)
{
    pas = fabs(pas);
    const double saut = pas > PAS_MAX_LU ? ceil(pas / PAS_MAX_LU) : 1;
    return saut * (noyau_de(pas / saut)->demi + 1);
}

// n trames d'un grain (32 au plus), sans son enveloppe ; en mono, d n'est pas
// écrit.
#define RANGEES (BLOC * 8 + 2 * DEMI_MAX + 8)
static void lire_trames(const grain_t *q, const grain_source_t *s, int64_t de, int64_t a, int64_t retour, double pas,
                        int n, float *g, float *d)
{
    double pos = q->pos;
    int saut = 1;
    if (fabs(pas) > PAS_MAX_LU)
    {
        saut = (int)ceil(fabs(pas) / PAS_MAX_LU);
        pas /= saut;
        pos /= saut;
    }
    const noyau_t *no = noyau_de(fabs(pas));
    const int demi = no->demi, poids = 2 * demi;
    const double fin = pos + (n - 1) * pas;
    const int64_t bas = (int64_t)floor(fin < pos ? fin : pos), haut = (int64_t)floor(fin < pos ? pos : fin);
    const int64_t debut = bas - demi + 1;
    float xg[RANGEES], xd[RANGEES];
    ranger(s, q->ech, q->canaux, de, a, retour, debut * saut, (int)(haut - bas) + poids, saut, xg, xd);
    double r = pos - (double)bas;       // dans la première rangée
    if (pas == 1.0 && r == 0.0)
    {
        // À la racine, trame pour trame : telles quelles.
        memcpy(g, xg + demi - 1, (size_t)n * sizeof(float));
        if (q->canaux == 2)
            memcpy(d, xd + demi - 1, (size_t)n * sizeof(float));
        return;
    }
    const int dernier = (int)(haut - bas);
    for (int i = 0; i < n; i++, r += pas)
    {
        int k = r <= 0 ? 0 : (int)r;    // (un arrondi peut sortir d'un rien)
        if (k > dernier)
            k = dernier;
        double t = (r - k) * no->phases;
        int p = t <= 0 ? 0 : (int)t;
        if (p >= no->phases)
            p = no->phases - 1;
        const float f = (float)(t - p);
        const v4f vf = { f, f, f, f };
        const float *l = no->t + (size_t)p * (size_t)poids;
        g[i] = peser(xg + k, l, l + poids, vf, poids);
        if (q->canaux == 2)
            d[i] = peser(xd + k, l, l + poids, vf, poids);
    }
}

// La tête

static uint32_t melanger_graine(uint32_t graine)
{
    uint32_t h = (graine + 1) * 0x9E3779B9u;
    h ^= h >> 15;
    h *= 0x85EBCA6Bu;
    h ^= h >> 13;
    if (!h)
        h = 1;
    hasard_suivant(&h);
    return h;
}

void grain_graine(grain_tete_t *t, uint32_t graine)
{
    t->hasard = melanger_graine(graine);
}

void grain_tete_partir(grain_tete_t *t, uint32_t graine)
{
    memset(t, 0, sizeof(*t));
    t->neuf = true;
    grain_graine(t, graine);
}

void grain_partir(grain_nuage_t *n, uint32_t graine)
{
    grain_tete_partir(&n->tete, graine);
    n->nb = 0;
    n->numero = 0;
    memset(n->dernier, 0, sizeof(n->dernier));
    n->accord = n->en_plus = n->en_phase = 0;
    n->commence = false;
    n->blocs = 0;
}

static float tirer(uint32_t *hasard)
{
    return (float)(hasard_suivant(hasard) >> 8) * (1.0f / 16777216.0f);
}

// Le pas de la tête dans une source, par trame du son.
static double allure_de(const uint8_t *b, const grain_entree_t *e, int s)
{
    if (b[G_GEL])
        return 0;
    return (b[G_VITESSE] - 100) / 50.0 * e->source[s].vitesse * e->allure;
}

// Les divisions du tempo, en pas (double croches).
static const double DIVISIONS[NB_TEMPOS] = { 0, 4, 2, 4 / 3.0, 1, 2 / 3.0, 0.5 };

static double taille_de(const uint8_t *b, const grain_entree_t *e)
{
    double t = loi_taille_ms(b[G_TAILLE]) * FREQ_SON / 1000.0;
    if (e->taille != 0)
        t *= exp2(e->taille);
    return t < TAILLE_MIN ? TAILLE_MIN : t > TAILLE_MAX ? TAILLE_MAX : t;
}

// La tête de chaque source à cette trame du bloc, dans sa fenêtre de 0 à 1.
// Une trame d'avant le bloc (un grain déjà commencé) : tout droit d'où elle est,
// au-delà des bords s'il le faut.
static void placer_tete(const grain_tete_t *t, const uint8_t *b, const grain_entree_t *e, const cadre_t c[2],
                        double trame, grain_naissance_t *q)
{
    double base = b[G_PLACE] / 127.0;
    if (!e->place_tenue)
        base += t->poussee;
    base = base < 0 ? 0 : base > 1 ? 1 : base;
    for (int s = 0; s < 2; s++)
    {
        q->tete[s] = 0;
        q->allure[s] = 0;
        if (!e->source[s].ech)
            continue;
        const double l = (double)(c[s].a - c[s].de), retour = (double)(c[s].retour - c[s].de);
        const double present = e->source[s].vivant ? 1 : 0;
        const double va = e->place_tenue ? present : allure_de(b, e, s), pas = va - present;
        double h = plier_tete(base * l + (e->place_tenue ? 0 : t->avance[s]), l, retour, pas) + pas * trame;
        if (trame > 0)
            h = plier_tete(h, l, retour, pas);
        q->allure[s] = va;
        q->tete[s] = h / l;
    }
}

// Ce que la tête avance en un bloc, gardé court.
static void avancer_tete(grain_tete_t *t, const uint8_t *b, const grain_entree_t *e, const cadre_t c[2])
{
    for (int s = 0; s < 2; s++)
    {
        const grain_source_t *src = &e->source[s];
        if (!src->ech)
            continue;
        t->avance[s] += (allure_de(b, e, s) - (src->vivant ? 1 : 0)) * BLOC;
        const double l = (double)(c[s].a - c[s].de), tour = (double)(c[s].a - c[s].retour);
        const double cycle = tour > 0 ? tour : l;
        // Au-delà de ce qu'une place peut demander : des tours entiers en moins.
        if (t->avance[s] >= 2 * l + cycle)
            t->avance[s] -= cycle * floor((t->avance[s] - 2 * l) / cycle);
        else if (t->avance[s] < -2 * l)
            t->avance[s] += l * ceil((-2 * l - t->avance[s]) / l);
    }
}

static grain_temps_t temps_de(const grain_tete_t *t, const grain_entree_t *e)
{
    if (e->temps && e->temps->trames >= 1)
        return *e->temps;
    grain_temps_t r = { t->pas_libres, FREQ_SON * 60 / 120 / 4 };
    return r;
}

// Ce que les réglages demandent : la taille des grains (en trames), combien se
// recouvrent, et quand ils naissent (toutes les « periode » trames, ou toutes les
// « division » doubles croches), « couches » à la fois.
typedef struct
{
    double taille, ensemble, periode, division;
    int couches;
} cadence_t;

static cadence_t cadence_de(const uint8_t *b, const grain_entree_t *e, const grain_temps_t *temps)
{
    cadence_t r = { taille_de(b, e), 1, 0, DIVISIONS[b[G_TEMPO]], grain_couches(b[G_EPAIS]) };
    int permis = grain_a_la_fois(b[G_EPAIS]);
    if (e->max > 0 && e->max < permis)
        permis = e->max;
    if (r.division > 0)
    {
        // Autant de grains que de couches à chaque division, à moins qu'ils ne
        // se recouvrent trop : plus courts, alors.
        if (r.couches > permis)
            r.couches = permis;
        const double entre = r.division * temps->trames;
        if (r.taille * r.couches > entre * permis)
            r.taille = entre * permis / r.couches;
        r.ensemble = r.couches * (r.taille > entre ? r.taille / entre : 1);
    }
    else
    {
        // Tant par seconde, une couche après l'autre ; au-delà de ce qui est
        // permis à la fois, moins souvent, mais toujours à intervalles égaux.
        double taux = loi_densite(b[G_DENSITE]) * r.couches / FREQ_SON;
        if (taux * r.taille > permis)
            taux = permis / r.taille;
        r.periode = 1 / taux;
        r.ensemble = taux * r.taille;
        r.couches = 1;
    }
    return r;
}

static void remplir(grain_naissance_t *q, grain_tete_t *t, const cadence_t *k, int trame, int age)
{
    q->trame = trame;
    q->age = age;
    q->taille = (int)(k->taille + 0.5);
    q->ensemble = (float)k->ensemble;
    q->rang = t->nes++;
    for (int i = 0; i < 8; i++)
        q->hasard[i] = tirer(&t->hasard);
}

int grain_tete_bloc(grain_tete_t *t, const uint8_t *b, const grain_entree_t *e, grain_naissance_t *nais)
{
    const cadre_t c[2] = { cadre_de(b, &e->source[0]), cadre_de(b, &e->source[1]) };
    int nb = 0;
    if (!b[G_GEL] || t->neuf)
        t->poussee = e->place;
    const grain_temps_t temps = temps_de(t, e);
    const cadence_t k = cadence_de(b, e, &temps);

    if (k.division > 0)
    {
        const double debut = temps.pas / k.division, par_trame = 1 / (temps.trames * k.division);
        const int64_t ici = (int64_t)floor(debut + 1e-6);
        double quand = 0;
        if (t->neuf)
            t->coup = (int64_t)floor(debut + 0.25) - 1;     // le premier part avec la note ; une division toute proche est la même
        else if (ici < t->coup - 1 || ici > t->coup + 1)
            t->coup = ici - 1;                              // le temps a sauté
        for (bool premier = t->neuf;; premier = false)
        {
            if (!premier)
                quand = ((double)(t->coup + 1) - debut) / par_trame;
            if (quand >= BLOC - 1e-3 || nb + k.couches > GRAIN_NAISSANCES)
                break;
            quand = quand < 0 ? 0 : ceil(quand - 1e-3);
            for (int i = 0; i < k.couches; i++, nb++)
            {
                remplir(&nais[nb], t, &k, (int)quand, 0);
                placer_tete(t, b, e, c, quand, &nais[nb]);
            }
            t->coup++;
        }
        t->attente = 0;
    }
    else
    {
        if (t->neuf)
        {
            // Ceux qui seraient déjà là si le nuage avait toujours tourné : la
            // note sort à son niveau dès sa première trame, son attaque est
            // celle de l'enveloppe et du son.
            for (int i = (int)(k.taille / k.periode) + 1; i > 0; i--)
            {
                int age = (int)(i * k.periode + 0.5);
                if (age >= (int)(k.taille + 0.5) || nb >= GRAINS_MAX - 1)
                    continue;
                remplir(&nais[nb], t, &k, 0, age);
                placer_tete(t, b, e, c, -(double)age, &nais[nb++]);
            }
            t->attente = 0;
        }
        if (t->attente > k.periode)
            t->attente = k.periode;     // la densité vient de monter
        // Dispersé, le nuage n'a plus de battement.
        const double hors = 0.9 * b[G_D_PLACE] / 127.0;
        while (t->attente < BLOC && nb < GRAIN_NAISSANCES)
        {
            remplir(&nais[nb], t, &k, (int)t->attente, 0);
            placer_tete(t, b, e, c, (int)t->attente, &nais[nb++]);
            t->attente += k.periode * (1 + hors * (2 * tirer(&t->hasard) - 1));
        }
        t->attente -= BLOC;
        t->coup = -((int64_t)1 << 40);  // le tempo, s'il revient, part tout de suite
    }

    grain_naissance_t vue;
    placer_tete(t, b, e, c, 0, &vue);
    t->vue[0] = (float)vue.tete[0];
    t->vue[1] = (float)vue.tete[1];
    avancer_tete(t, b, e, c);
    t->pas_libres += BLOC / (FREQ_SON * 60 / 120 / 4);
    t->neuf = false;
    return nb;
}

void grain_rejoindre(grain_tete_t *t, const uint8_t *b, const grain_entree_t *e, grain_naissance_t *q)
{
    const cadre_t c[2] = { cadre_de(b, &e->source[0]), cadre_de(b, &e->source[1]) };
    const grain_temps_t temps = temps_de(t, e);
    const cadence_t k = cadence_de(b, e, &temps);
    remplir(q, t, &k, 0, (int)(k.taille / 2));
    placer_tete(t, b, e, c, -(double)(q->age + BLOC), q);
}

void grain_tete_muette(grain_tete_t *t, const uint8_t *b, const grain_entree_t *e)
{
    const cadre_t c[2] = { cadre_de(b, &e->source[0]), cadre_de(b, &e->source[1]) };
    if (!b[G_GEL] || t->neuf)
        t->poussee = e->place;
    avancer_tete(t, b, e, c);
    t->pas_libres += BLOC / (FREQ_SON * 60 / 120 / 4);
    t->neuf = true;
}

// Une naissance

// Un grain neuf qui n'est pas dispersé se cale sur celui d'avant : à 10 ms près
// autour de sa place, là où le son ressemble le plus à ce que l'autre est en
// train de lire. Ils s'ajoutent alors en phase : un sinus gelé reste un sinus,
// une voyelle étirée ne bat pas (c'est le principe de WSOLA). « p » : sa place ;
// « q » : celle qu'a l'autre à la même trame ; il ne va ni sous « mini » ni
// au-dessus de « maxi ».
#define CALER_POINTS 160        // 20 ms, une trame sur quatre
#define CALER_PAS 4
#define CALER_LARGE 82          // ± 10 ms

static float correler(const float *x, const float *y)
{
    v4f s = { 0, 0, 0, 0 }, t = s;
    for (int i = 0; i < CALER_POINTS; i += 8)
    {
        s += prendre4(x + i) * prendre4(y + i);
        t += prendre4(x + i + 4) * prendre4(y + i + 4);
    }
    return somme4(s + t);
}

// Une trame sur « saut », les deux côtés ensemble.
static void ranger_mono(const grain_source_t *s, const cadre_t *c, int64_t k, int n, int saut, float *x)
{
    float d[CALER_POINTS * CALER_PAS + 32];
    ranger(s, s->ech, s->canaux, c->de, c->a, c->retour, k, n, saut, x, d);
    if (s->canaux == 2)
        for (int i = 0; i < n; i++)
            x[i] += d[i];
}

static float ressembler(const float *ref, float e_ref, const float *y)
{
    float e = correler(y, y);
    return e < 1 ? 0 : correler(ref, y) / sqrtf(e_ref * e);
}

static void caler(const grain_source_t *s, const cadre_t *c, double *p, double q, double mini, double maxi,
                  double large, bool envers)
{
    const int pas = s->vitesse < 0.75 ? CALER_PAS / 2 : CALER_PAS;
    // Ce qu'ils vont lire : après leur place, avant elle à rebours.
    const int64_t avant = envers ? (CALER_POINTS - 1) * pas : 0;
    const int64_t iq = (int64_t)floor(q) - avant, ip = (int64_t)floor(*p + 0.5) - avant;
    int m = (int)(CALER_LARGE * large + 0.5);
    float ref[CALER_POINTS], vu[CALER_POINTS + 2 * CALER_LARGE];
    ranger_mono(s, c, iq, CALER_POINTS, pas, ref);
    const float e_ref = correler(ref, ref);
    if (e_ref < CALER_POINTS)           // du silence : rien à quoi ressembler
        return;

    // À gros pas d'abord ; à ressemblance presque égale, le plus près de sa place
    // (gelés, les grains lisent alors tous le même instant).
    ranger_mono(s, c, ip - (int64_t)m * pas, CALER_POINTS + 2 * m, pas, vu);
    float mieux = -2;
    int ou = 0;
    for (int o = -m; o <= m; o++)
    {
        const double la = (double)(ip + avant + (int64_t)o * pas);
        if (o && (la < mini || la > maxi))
            continue;
        float note = ressembler(ref, e_ref, vu + m + o) - 0.15f * (float)abs(o) / (float)(m + 1);
        if (note > mieux)
        {
            mieux = note;
            ou = o * pas;
        }
    }
    // Puis trame par trame autour, et entre deux trames.
    float fin[CALER_POINTS * CALER_PAS + 2 * CALER_PAS + 3], y[CALER_POINTS], r[2 * CALER_PAS + 3];
    const int k = 2 * pas + 3;          // de −pas − 1 à pas + 1
    ranger_mono(s, c, ip + ou - pas - 1, (CALER_POINTS - 1) * pas + k, 1, fin);
    for (int o = 0; o < k; o++)
    {
        for (int i = 0; i < CALER_POINTS; i++)
            y[i] = fin[o + i * pas];
        r[o] = ressembler(ref, e_ref, y);
    }
    int b = 1;
    for (int o = 2; o < k - 1; o++)
        if (r[o] > r[b])
            b = o;
    double la = (double)(ip + avant + ou + b - pas - 1), autour = (r[b - 1] + r[b + 1]) / 2.0;
    if (r[b] > 0 && autour < r[b] && autour > -r[b])
    {
        // Le sommet d'un cosinus : juste pour un sinus, même aigu, et comme une
        // parabole pour un sommet large.
        double w = acos(autour / r[b]), f = atan((r[b + 1] - r[b - 1]) / (2 * r[b] * sin(w))) / w;
        la += f < -1 ? -1 : f > 1 ? 1 : f;
    }
    la += q - floor(q);
    *p = la < mini ? mini : la > maxi ? maxi : la;
}

// Le niveau d'un grain, pour que le nuage garde celui du son : tant se recouvrent
// sous cette forme, qui s'accordent tant. En phase, leurs amplitudes s'ajoutent ;
// sinon leurs puissances. Sous un grain à la fois, chacun garde le sien.
static float niveau_de(float ensemble, int forme, float accord)
{
    const float phase = ensemble * MOYENNE[forme], hasard = ensemble * CARRE[forme];
    const float p = accord > 0 ? accord * phase * phase + (1 - accord) * hasard : (1 + accord) * hasard;
    return p > 1 ? 1 / sqrtf(p) : 1;
}

void grain_naitre(grain_nuage_t *n, const uint8_t *b, const grain_entree_t *e, const grain_naissance_t *q)
{
    if (n->nb >= GRAINS_MAX)
        return;
    const float *h = q->hasard;
    int si = 0;
    if (e->source[1].ech && (!e->source[0].ech || h[0] * 127 < b[G_MELANGE]))
        si = 1;
    const grain_source_t *s = &e->source[si];
    if (!s->ech || !s->trames)
        return;
    const cadre_t c = cadre_de(b, s);
    const double de = (double)c.de, a = (double)c.a, l = a - de;

    // Sa hauteur, contre celle du nuage.
    double demitons = 0, rapport = 1;
    bool saute = b[G_INTERVALLE] && h[5] * 100 < b[G_INT_PART];
    if (saute)
    {
        static const int8_t SAUTS[NB_INTERVALLES] = { 0, 12, -12, 7, 5, 12 };
        demitons = SAUTS[b[G_INTERVALLE]];
        if (b[G_INTERVALLE] == INTERVALLE_DEUX && h[6] < 0.5f)
            demitons = -12;
    }
    const double demitons_saut = demitons;
    if (b[G_D_HAUTEUR])
        demitons += (2 * h[2] - 1) * loi_hauteur_c(b[G_D_HAUTEUR]) / 100;
    if (demitons != 0)
        rapport = exp2(demitons / 12);
    const double r = e->pas[si] * rapport;
    const bool envers = h[7] * 100 < b[G_ENVERS];
    const bool dessous = saute && demitons_saut < 0;
    uint32_t *dernier = &n->dernier[si + 2 * ((saute ? 1 + dessous : 0) + 3 * envers)];

    // Sa taille. Dans un anneau, ce qu'il lit doit tenir entre le plus vieux et
    // le présent, qui avancent tous les deux pendant sa vie.
    double t = q->taille;
    const double avance = s->vivant ? 1 : 0, demi = DEMI_MAX * (r > 1 ? 1 : 0.25) + 1;
    if (s->anneau)
    {
        double place = (double)s->trames - 2 * demi - 2 * BLOC, ecarte = envers ? r + avance : fabs(r - avance);
        if (place < TAILLE_MIN)
            return;
        if (t * ecarte > place)
            t = place / ecarte;
    }
    const int duree = t < 2 ? 2 : (int)t;
    t = duree;

    // Sa place : son milieu passe où est la tête à ce moment-là. « depart » est
    // sa première trame lue (la dernière, à rebours), « mini » et « maxi » d'où à
    // où elle peut être.
    const double va = q->allure[si];
    const bool immobile = va == 0;
    double depart = de + q->tete[si] * l + (va - r) * t / 2;
    double mini = de, maxi = a - 1;
    if (b[G_D_PLACE])
    {
        double ecart = loi_ecart(b[G_D_PLACE], l / 2, s->vitesse * FREQ_SON / 1000);
        depart += (2 * h[1] - 1) * ecart;
        if (depart < de)
            depart = 2 * de - depart;
        if (depart > a)
            depart = 2 * a - depart;
    }
    if (s->anneau)
    {
        const double fin = (double)s->ecrites, debut = fin - s->trames;
        const double tot = debut + demi + BLOC + (envers || r < avance ? (envers ? avance : avance - r) * t : 0);
        const double tard = fin - demi - (envers ? r : r > avance ? r - avance : 0) * t;
        mini = de > tot ? de : tot;
        maxi = a < tard ? a : tard;
        // Tout cela depuis la fin du bloc, déjà écrit ; lui naît avant, à sa
        // trame : le présent d'alors en était à autant.
        const double recul = avance * (BLOC - q->trame + q->age);
        depart -= recul;
        mini -= recul;
        maxi -= recul;
    }
    else if (immobile && c.retour == c.a)
    {
        maxi = a - r * t;               // tout entier dans la fenêtre, s'il y tient
    }
    if (maxi < mini)
        maxi = mini;
    // « pos » : la trame qu'il lit maintenant.
    const double lu = r * (envers ? t - 1 - q->age : q->age);
    mini += lu;
    maxi += lu;
    double pos = depart + lu;
    if (q->age && !immobile && !s->anneau)
        mini = de;                      // il a pu naître avant le début du son, d'où venait la tête
    pos = pos < mini ? mini : pos > maxi ? maxi : pos;
    pos = rint(pos * 1024) / 1024;

    // Le caler sur le dernier né de sa sorte, s'il vit encore. La dispersion
    // l'en détache peu à peu.
    double net = (1 - b[G_D_PLACE] / 32.0) * (1 - b[G_D_HAUTEUR] / 32.0);
    if (b[G_D_PLACE] >= 32 || b[G_D_HAUTEUR] >= 32)
        net = 0;
    const grain_t *autre = NULL;
    for (int i = 0; i < n->nb && !autre; i++)
        if (n->grains[i].numero == *dernier)
            autre = &n->grains[i];
    if (autre && net > 0)
    {
        double la = autre->pos + autre->rapport * e->pas[si] * (q->trame - autre->depart);
        if (c.retour < c.a && la >= a)
            la = (double)c.retour + fmod(la - (double)c.retour, (double)(c.a - c.retour));
        if (fabs(la - pos) <= 1)
            pos = la;                   // la suite de l'autre, exactement
        else if (la >= de && la < a)
            caler(s, &c, &pos, la, mini, maxi, net, envers);
    }

    if (q->age)
        n->commence = true;

    grain_t *g = &n->grains[n->nb++];
    memset(g, 0, sizeof(*g));
    g->ech = s->ech;
    g->canaux = s->canaux;
    g->source = (uint8_t)si;
    g->rapport = envers ? -rapport : rapport;
    g->pos = pos;
    g->de = c.de;
    g->a = s->anneau ? INT64_MAX : c.a;     // (un anneau : lire_grain le pose, si le grain y arrive)
    g->retour = c.retour;
    g->depart = q->trame;
    g->age = q->age;
    g->duree = duree;
    g->forme = b[G_FORME];
    g->ensemble = q->ensemble;
    g->niveau = -1;
    g->part = 1 - h[4] * b[G_D_NIVEAU] / 127.0f;
    g->g = g->d = 1;
    if (b[G_D_PAN])
    {
        float ou = (float)M_PI_4 * (1 + (2 * h[3] - 1) * b[G_D_PAN] / 127.0f);
        g->g = (float)M_SQRT2 * cosf(ou);
        g->d = (float)M_SQRT2 * sinf(ou);
    }
    if (!++n->numero)
        n->numero = 1;
    g->numero = n->numero;
    *dernier = g->numero;
}

// De quoi mesurer l'accord des grains, trame par trame : leur somme, la somme de
// leurs carrés, celle de leurs poids et celle des carrés de ces poids.
typedef struct
{
    float somme[BLOC], carres[BLOC], poids[BLOC], poids_carres[BLOC];
} mesure_t;

// Un grain sur ce bloc, ajouté à g et d. Rend vrai quand il a fini.
// « niveau » : celui des grains de ce nuage ; il glisse sur le bloc.
static bool lire_grain(grain_t *q, const grain_entree_t *e, float niveau, float *g, float *d, mesure_t *m)
{
    const int debut = q->depart;
    int n = q->duree - q->age;
    if (n > BLOC - debut)
        n = BLOC - debut;
    q->depart = 0;
    if (n <= 0)
        return true;
    const grain_source_t *s = &e->source[q->source];
    const double pas = q->rapport * e->pas[q->source];
    int64_t de = q->de, a = q->a, retour = q->retour;
    if (s->anneau)
    {
        // Le présent ne se dépasse pas : un grain qui l'atteint (gelé en route)
        // revient sur ses pas depuis là, même si l'anneau se remplit de nouveau.
        // Un miroir qui suivrait le présent sauterait à chaque bloc.
        const double loin = pas > 0 ? q->pos + (n - 1) * pas : q->pos;
        if (a > s->ecrites && loin + portee_de(pas) >= (double)s->ecrites)
            q->a = s->ecrites;
        a = retour = q->a < s->ecrites ? q->a : s->ecrites;
        de = s->ecrites - (int64_t)s->trames;
    }
    float xg[BLOC], xd[BLOC], w[BLOC];
    lire_trames(q, s, de, a, retour, pas, n, xg, xd);

    const float *courbe = COURBES[q->forme];
    if (q->forme < GRAIN_PERCUSSIVE)
    {
        const float ech = (float)COURBE / (float)q->duree;
        for (int i = 0; i < n; i++)
        {
            float u = (float)(q->age + i) * ech;
            int k = (int)u;
            w[i] = courbe[k] + (courbe[k + 1] - courbe[k]) * (u - (float)k);
        }
    }
    else
    {
        // Le bord raide, une rampe ; puis tout le déclin (retourné, avant).
        const int rampe = q->duree / 8 < ATTAQUE ? q->duree / 8 + 1 : ATTAQUE;
        const float ech = (float)COURBE / (float)(q->duree - rampe);
        for (int i = 0; i < n; i++)
        {
            int k = q->forme == GRAIN_PERCUSSIVE ? q->age + i : q->duree - q->age - i;
            w[i] = k < rampe ? (float)k / (float)rampe : courbe[(int)((float)(k - rampe) * ech)];
        }
    }
    const float cg = q->g, cd = q->d, *x = q->canaux == 2 ? xd : xg;
    const float n0 = (q->niveau < 0 ? niveau : q->niveau) * q->part, dn = (niveau * q->part - n0) / BLOC;
    q->niveau = niveau;
    for (int i = 0; i < n; i++)
        w[i] *= n0 + dn * (float)(debut + i);
    for (int i = 0; i < n; i++)
    {
        g[debut + i] += xg[i] * w[i] * cg;
        d[debut + i] += x[i] * w[i] * cd;
    }
    if (m)
        for (int i = 0; i < n; i++)
        {
            float y = (xg[i] + x[i]) * w[i];
            m->somme[debut + i] += y;
            m->carres[debut + i] += y * y;
            m->poids[debut + i] += w[i];
            m->poids_carres[debut + i] += w[i] * w[i];
        }
    q->pos += n * pas;
    q->age += n;
    return q->age >= q->duree;
}

static void lire_grains(grain_nuage_t *n, const grain_entree_t *e, float g[BLOC], float d[BLOC], mesure_t *m)
{
    memset(g, 0, BLOC * sizeof(float));
    memset(d, 0, BLOC * sizeof(float));
    if (m)
        memset(m, 0, sizeof(*m));
    float ensemble = -1, niveau = 1;
    int forme = -1;
    for (int i = 0; i < n->nb;)
    {
        grain_t *q = &n->grains[i];
        if (q->ensemble != ensemble || q->forme != forme)       // presque toujours le même d'un grain à l'autre
        {
            ensemble = q->ensemble;
            forme = q->forme;
            niveau = niveau_de(ensemble, forme, n->accord);
        }
        // Une source retirée ou changée emporte ses grains.
        if (q->ech != e->source[q->source].ech || lire_grain(q, e, niveau, g, d, m))
            *q = n->grains[--n->nb];
        else
            i++;
    }
}

// L'accord des grains, d'après un bloc où il s'en recouvre : ce que leur somme a
// de plus que leurs puissances, contre ce qu'elle aurait s'ils jouaient tous la
// même chose. « garde » : la part de ce qu'on savait déjà.
static void mesurer(grain_nuage_t *n, const mesure_t *m, float garde)
{
    float plus = 0, phase = 0, chacun = 0;
    for (int i = 0; i < BLOC; i++)
    {
        if (m->poids_carres[i] <= 0)
            continue;
        chacun += m->carres[i];
        plus += m->somme[i] * m->somme[i] - m->carres[i];
        phase += m->carres[i] * (m->poids[i] * m->poids[i] / m->poids_carres[i] - 1);
    }
    if (chacun < BLOC || phase < 0.2f * chacun)     // du silence, ou un seul grain : rien à en dire
        return;
    n->en_plus = n->en_plus * garde + plus / chacun * (1 - garde);
    n->en_phase = n->en_phase * garde + phase / chacun * (1 - garde);
    if (n->en_plus > 0)
        n->accord = n->en_plus < n->en_phase ? n->en_plus / n->en_phase : 1;
    else
        n->accord = n->en_plus < -0.75f ? -0.75f : n->en_plus;     // (6 dB rendus au plus)
}

// Les premiers grains d'un nuage naissent ensemble : on écoute d'abord, sur une
// copie, ce qu'ils font pendant COMMENCE_BLOCS blocs, pour partir au bon niveau.
#define COMMENCE_BLOCS 6
#define MESURE_BLOCS 4          // puis un bloc sur quatre
#define MESURE_GARDE (31 / 32.0f)   // un huitième de seconde
static __attribute__((noinline)) void commencer(grain_nuage_t *n, const grain_entree_t *e)
{
    grain_nuage_t copie = *n;
    float g[BLOC], d[BLOC];
    mesure_t m;
    for (int k = 0; k < COMMENCE_BLOCS; k++)
    {
        lire_grains(&copie, e, g, d, &m);
        mesurer(&copie, &m, k / (k + 1.0f));
    }
    n->accord = copie.accord;
    n->en_plus = copie.en_plus;
    n->en_phase = copie.en_phase;
}

void grain_lire(grain_nuage_t *n, const grain_entree_t *e, float g[BLOC], float d[BLOC])
{
    if (n->commence)
    {
        n->commence = false;
        if (n->nb > 1)
            commencer(n, e);
    }
    mesure_t m;
    const bool ecoute = n->nb > 1 && n->blocs++ % MESURE_BLOCS == 0;
    lire_grains(n, e, g, d, ecoute ? &m : NULL);
    if (ecoute)
        mesurer(n, &m, MESURE_GARDE);
}

void grain_oublier(grain_nuage_t *n, int source)
{
    for (int i = 0; i < n->nb;)
        if (n->grains[i].source == source)
            n->grains[i] = n->grains[--n->nb];
        else
            i++;
    for (int i = 0; i < GRAIN_SORTES; i++)
        if (i % 2 == source)
            n->dernier[i] = 0;
}

void grain_bloc(grain_nuage_t *n, const uint8_t *bloc, const grain_entree_t *e, float g[BLOC], float d[BLOC])
{
    grain_naissance_t nais[GRAIN_NAISSANCES];
    int nb = grain_tete_bloc(&n->tete, bloc, e, nais);
    for (int i = 0; i < nb; i++)
        grain_naitre(n, bloc, e, &nais[i]);
    grain_lire(n, e, g, d);
}

void grain_effet(grain_nuage_t *n, grain_anneau_t *a, const uint8_t *bloc, const int16_t *entre, float g[BLOC],
                 float d[BLOC])
{
    if (!bloc[G_GEL])
        grain_anneau_ecrire(a, entre, BLOC);
    grain_entree_t e;
    memset(&e, 0, sizeof(e));
    e.source[0] = grain_source_anneau(a, !bloc[G_GEL]);
    e.pas[0] = e.pas[1] = 1;
    e.allure = 1;
    grain_bloc(n, bloc, &e, g, d);
}
#endif
