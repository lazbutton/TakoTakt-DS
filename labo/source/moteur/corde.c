// TakoTakt Lab : la corde (voir corde.h).
//
//   la prise → le coup (HIT, PICK) → le corps (BODY) → la corde → la zone
//
// La corde est une ligne à retard qui se nourrit d'elle-même : ce qui en sort y rentre un
// tour plus tard, un peu plus faible (DECAY), un peu plus sourd (DAMP). Son tour dure une
// période de la note, à la fraction de trame près : le reste se rattrape dans un
// passe-tout. Trois autres passe-tout retardent moins l'aigu que le grave : les partiels
// s'écartent, du bois vers le métal (STIFF).
//
// Le corps passe avant la corde et non après : tout est linéaire, l'ordre ne s'entend
// pas, et il ne se calcule ainsi que le temps du coup, au lieu de toute la note.
//
// Avec FEED, la prise tourne en boucle, un nombre entier de périodes de la note. Une corde
// nourrie en boucle finit par se répéter elle-même : on la laisse se poser, puis on garde
// un tour, dont le début se fond dans ce qu'elle joue après sa fin. La tête, partie du
// silence, y mène en fondu.
//
// Une zone se fait en deux fois : un tour pour mesurer la crête (le temps du coup), puis
// le vrai, à l'échelle qui laisse douze bits sous le sample. Les quatre faites, elles se
// mettent au même niveau.
//
// Tout est en entiers. Un angle est une part de tour sur 32 bits (2^32 : un tour) ; un
// coefficient, un sinus, en Q30.

#include "moteur/corde.h"

#include <string.h>

// Les filtres en ARM : le Thumb de la DS n'a pas de produit sur 64 bits.
#if defined(__arm__) && !defined(__ARM_64BIT_STATE)
#define EN_ARM __attribute__((target("arm"), noinline))
#else
#define EN_ARM
#endif

#define UN (1 << 30)
#define TOUR (1ll << 32)
#define TRAMES_BLOC 64
#define RAIDES 3                        // les passe-tout de STIFF : à trois, les partiels d'une lame libre

// Les notes des zones, et leur fréquence sur 2^20.
static const uint8_t NOTES[CORDE_ZONES] = { 43, 55, 67, 79 };
static const uint8_t DERNIERES[CORDE_ZONES] = { 47, 59, 71, 127 };
static const uint32_t F0[CORDE_ZONES] = { 102759252, 205518503, 411037006, 822074013 };
// Ce que dure chacune, sur 65 536, pour que le La à 220 Hz (deux demi-tons au-dessus de
// G2, donc un peu plus vite que sa zone) dure DECAY, et que la durée baisse de moitié
// en deux octaves : 2^(2/3), 2^(1/6), 2^(−1/3), 2^(−5/6).
static const uint32_t DUREES[CORDE_ZONES] = { 104032, 73562, 52016, 36781 };

// Ce que tient une corde que la prise nourrit (ms) : plus court, elle choisirait mal sa note
// dans un souffle. Mesuré sur vingt souffles : sous 3 centièmes partout, en moyenne d'énergie.
static const uint16_t FEED_DUREES[CORDE_ZONES] = { 9000, 5400, 3200, 1900 };
#define FEED_TETE 1                     // sa tête, en secondes
#define FEED_MAX 8                      // sa boucle, en secondes
#define COUP_MAX 1                      // HIT à All, en secondes
#define PLEIN 32440                     // −0,1 dB, comme une prise
#define ECART_MAX 23170                 // une zone ne descend pas de plus de 9 dB sous le plein (sur 65 536)
#define SOUS 12                         // les bits sous ceux du sample
#define PENTE_HZ 400                    // le coup est une poussée, on écoute ce que la corde se déplace : moins d'aigu
#define VISE 93952409                   // la crête visée pendant le calcul : 0,7 × 2^27

enum { ETAPE_RIEN, ETAPE_REGLER, ETAPE_MESURER, ETAPE_ECRIRE, ETAPE_NIVEAU, ETAPE_FINIE };

static int borne(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
static uint32_t le_moindre(uint32_t a, uint32_t b) { return a < b ? a : b; }

// ---------------------------------------------------------------------------
// Le calcul des réglages, en entiers

static const uint32_t ARCS[28] =        // atan(2^−i), en part de tour
{
    536870912, 316933406, 167458907, 85004756, 42667331, 21354465, 10679838, 5340245, 2670163, 1335087,
    667544, 333772, 166886, 83443, 41722, 20861, 10430, 5215, 2608, 1304, 652, 326, 163, 81, 41, 20, 10, 5,
};

static int32_t mul(int32_t a, int32_t b) { return (int32_t)(((int64_t)a * b + UN / 2) >> 30); }

// Le sinus et le cosinus d'un angle (CORDIC).
static void sin_cos(uint32_t angle, int32_t *s, int32_t *c)
{
    const bool retourne = angle + 0x40000000u >= 0x80000000u;   // hors d'un quart de tour : on retourne
    int32_t z = (int32_t)(retourne ? angle + 0x80000000u : angle);
    int32_t x = 652032874, y = 0;
    for (int i = 0; i < 28; i++)
    {
        const int32_t dx = y >> i, dy = x >> i;
        if (z >= 0)
            x -= dx, y += dy, z -= (int32_t)ARCS[i];
        else
            x += dx, y -= dy, z += (int32_t)ARCS[i];
    }
    *s = retourne ? -y : y;
    *c = retourne ? -x : x;
}

// L'angle d'un point dont x est positif, en part de tour (de −un quart à un quart).
static int32_t angle_de(int32_t y, int32_t x)
{
    int32_t z = 0;
    x >>= 2;
    y >>= 2;
    for (int i = 0; i < 28; i++)
    {
        const int32_t dx = y >> i, dy = x >> i;
        if (y > 0)
            x += dx, y -= dy, z += (int32_t)ARCS[i];
        else
            x -= dx, y += dy, z -= (int32_t)ARCS[i];
    }
    return z;
}

// 2^−e, e sur 2^24 ; en Q30.
static int32_t deux_moins(uint64_t e)
{
    const uint32_t entier = (uint32_t)(e >> 24);
    if (entier >= 30)
        return 0;
    const int32_t x = mul((int32_t)(e & 0xFFFFFF) << 6, 744261118);     // ln 2
    int64_t terme = UN, somme = UN;
    for (int k = 1; k <= 12; k++)
    {
        terme = -(terme * x >> 30) / k;
        somme += terme;
    }
    return (int32_t)(somme >> entier);
}

static uint32_t racine(uint64_t v)
{
    uint64_t r = 0;
    for (uint64_t bit = 1ull << 62; bit; bit >>= 2)
    {
        if (v >= r + bit)
        {
            v -= r + bit;
            r = (r >> 1) + bit;
        }
        else
            r >>= 1;
    }
    return (uint32_t)r;
}

// Un pôle p (0 à presque 1) vu à une pulsation : 1 / (1 − p z^−1).
typedef struct
{
    uint32_t w;                         // la pulsation, en part de tour par trame
    int32_t s, c;                       // son sinus, son cosinus
    int32_t demi2;                      // le carré du sinus de sa moitié
} pulsation_t;

static pulsation_t pulsation(uint32_t w)
{
    pulsation_t o = { .w = w };
    int32_t c;
    sin_cos(w / 2, &o.demi2, &c);
    o.demi2 = mul(o.demi2, o.demi2);
    sin_cos(w, &o.s, &o.c);
    return o;
}

// |1 − p z^−1|², en Q30 (4 au plus).
static int64_t carre(int32_t p, const pulsation_t *o)
{
    return mul(UN - p, UN - p) + 4 * (int64_t)mul(p, o->demi2);
}

// Son retard de phase, en part de tour.
static int64_t retard_pole(int32_t p, const pulsation_t *o)
{
    return angle_de(mul(p, o->s), UN - mul(p, o->c));
}
// Celui d'un passe-tout (−q + z^−1) / (1 − q z^−1) : plus d'une trame dans le grave, moins dans l'aigu.
static int64_t retard_raide(int32_t q, const pulsation_t *o)
{
    return (int64_t)o->w + 2 * retard_pole(q, o);
}
// Leurs retards de groupe, en trames sur 65 536 : ce qui compte pour la durée.
static int64_t groupe_pole(int32_t p, const pulsation_t *o)
{
    return (int64_t)mul(p, o->c - p) * 65536 / carre(p, o);
}
static int64_t groupe_raide(int32_t q, const pulsation_t *o)
{
    return (int64_t)(UN - mul(q, q)) * 65536 / carre(q, o);
}

// STIFF : le q qui met le second partiel à cette place (2 : une corde souple ; 2,76 : une
// lame), sur 65 536.
static int32_t raideur(const pulsation_t *o, uint32_t place)
{
    const pulsation_t second = pulsation((uint32_t)((uint64_t)o->w * place >> 16));
    int32_t bas = 0, haut = UN - UN / 128;
    for (int k = 0; k < 26; k++)
    {
        const int32_t q = bas + (haut - bas) / 2;
        const int64_t reste = TOUR - RAIDES * retard_raide(q, o);
        // Ce que tourne la boucle entière à cette place : deux tours, c'est un partiel.
        if (reste >= 3 * (int64_t)o->w && (reste * place >> 16) + RAIDES * retard_raide(q, &second) > 2 * TOUR)
            bas = q;
        else
            haut = q;
    }
    return bas;
}

// La corde d'une zone : son accord, sa perte. duree : le temps qu'elle met à perdre 60 dB.
static void regler_corde(corde_filtres_t *f, uint32_t freq, uint32_t f0, uint32_t duree_ms, int damp, int stiff)
{
    const pulsation_t o = pulsation((uint32_t)(((uint64_t)f0 << 12) / freq));
    const pulsation_t aigu = pulsation((uint32_t)((4000ull << 32) / freq));
    f->nb_raides = stiff ? RAIDES : 0;
    f->raide = stiff ? raideur(&o, 131072 + (uint32_t)(49807 * stiff * stiff / 10000)) : 0;
    const int64_t libre = TOUR - f->nb_raides * retard_raide(f->raide, &o);

    // La perte : un gain et un pôle. Le gain tient la durée de la note, quoi que vaille
    // le pôle ; le pôle éteint l'aigu (à 4 kHz) tant de fois plus vite, mais jamais au
    // point que ce qui est sous la note tienne plus longtemps qu'elle.
    const uint32_t fois = (uint32_t)(deux_moins((8 << 24) - (uint64_t)124151399 * (uint32_t)damp / 100) >> 6);    // 2^(7,4 × DAMP), sur 65 536
    int32_t p = 0;
    int64_t g0 = UN;
    for (int tour = 0; tour < 3; tour++)
    {
        // Un partiel perd à chaque tour de la boucle : la durée de ce tour, c'est son retard de groupe.
        const int64_t ligne = ((libre - retard_pole(p, &o)) << 16) / o.w;
        const int64_t ici = ligne + f->nb_raides * groupe_raide(f->raide, &o) + groupe_pole(p, &o);
        const int64_t la = ligne + f->nb_raides * groupe_raide(f->raide, &aigu) + groupe_pole(p, &aigu);
        const uint64_t e0 = (uint64_t)(167198116ll * ici >> 16) * 1000 / ((uint64_t)freq * duree_ms);       // log2(1000)
        uint64_t e = (uint64_t)(167198116ll * (la > 0 ? la : 0) >> 16) * 1000 / ((uint64_t)freq * duree_ms);
        e = e * fois >> 16;
        if (e > 14 << 24)
            e = 14 << 24;
        const int64_t rapport = e > e0 ? deux_moins(2 * (e - e0)) : UN;     // ce que l'aigu garde de plus que la note, au carré
        g0 = deux_moins(e0);
        const int64_t grave = deux_moins(e0 / 8);
        const int64_t g2 = g0 * g0 >> 30, grave2 = grave * grave >> 30;
        int32_t bas = 0, haut = UN - UN / 64;
        for (int k = 0; k < 28 && rapport < UN; k++)
        {
            p = bas + (haut - bas) / 2;
            const int64_t moi = carre(p, &o);
            if (moi * UN >= carre(p, &aigu) * rapport && moi * g2 <= (int64_t)mul(UN - p, UN - p) * grave2
                && libre - retard_pole(p, &o) >= 2 * (int64_t)o.w)
                bas = p;
            else
                haut = p;
        }
        p = bas;
    }
    f->pole = p;
    f->entree = (int32_t)(g0 * racine((uint64_t)carre(p, &o) << 30) >> 30);

    // L'accord : ce qui manque pour un tour juste, des trames entières et un passe-tout
    // d'une demi-trame à une trame et demie, exact à la note.
    const int64_t reste = libre - retard_pole(p, &o);
    f->longueur = (int)((reste - o.w / 2) / o.w);
    const int64_t fin = reste - f->longueur * (int64_t)o.w;
    int32_t moins, plus, c;
    sin_cos((uint32_t)(((int64_t)o.w - fin) / 2), &moins, &c);
    sin_cos((uint32_t)(((int64_t)o.w + fin) / 2), &plus, &c);
    f->accord = (int32_t)((int64_t)moins * UN / plus);
}

// Les corps : trois résonances (Hz, largeur en Hz, gain sur 256), et ce qui passe droit.
// Le tube : ses harmoniques impairs, par un écho retourné.
static const struct
{
    int16_t direct;
    int16_t f[3], large[3], gain[3];
} CORPS[NB_CORDE_CORPS] =
{
    [CORDE_NUE] = { .direct = 256 },
    [CORDE_BOIS] = { 110, { 105, 210, 420 }, { 38, 46, 90 }, { 380, 420, 260 } },
    [CORDE_BOITE] = { 70, { 270, 590, 1240 }, { 60, 120, 260 }, { 400, 420, 300 } },
    [CORDE_TUBE] = { .direct = 90 },
};
#define TUBE_HZ 170                     // un tuyau de 50 cm, bouché d'un côté

static void regler_corps(corde_filtres_t *f, uint32_t freq, int corps)
{
    f->direct = CORPS[corps].direct << 22;
    f->nb_corps = CORPS[corps].f[0] ? 3 : 0;
    for (int k = 0; k < f->nb_corps; k++)
    {
        const int32_t a2 = deux_moins((uint64_t)152080770 * (uint32_t)CORPS[corps].large[k] / freq);    // 2π / ln 2
        int32_t s, c;
        sin_cos((uint32_t)(((uint64_t)CORPS[corps].f[k] << 32) / freq), &s, &c);
        f->c0[k] = (UN - a2) / 2;
        f->c1[k] = (int32_t)(((int64_t)UN + a2) * c >> 30);
        f->c2[k] = a2;
        f->gain[k] = CORPS[corps].gain[k] << 22;
    }
    f->tube = corps == CORDE_TUBE ? (int)(freq / (2 * TUBE_HZ)) : 0;
}

// ---------------------------------------------------------------------------
// Les filtres

static const int32_t RIEN[TRAMES_BLOC];

// Un bloc de la corde. x : ce qui la touche.
EN_ARM static void bloc_corde(corde_filtres_t *f, const int32_t *x, int32_t *y, int n)
{
    const int32_t accord = f->accord, raide = -f->raide, entree = f->entree, pole = f->pole;
    int32_t e0 = f->e.avant[0], e1 = f->e.avant[1], e2 = f->e.avant[2], e3 = f->e.avant[3], e4 = f->e.avant[4];
    int32_t perte = f->e.perte;
    int ici = f->e.ici;
#define PASSE(q, s, x1, y1) (int32_t)((((int64_t)(q) * ((s) - (y1)) + UN / 2) >> 30) + (x1))
#define PERTE(s) perte = (int32_t)(((int64_t)entree * (s) + (int64_t)pole * perte + UN / 2) >> 30)
    while (n)
    {
        int suite = f->longueur - ici;
        if (suite > n)
            suite = n;
        int32_t *l = f->e.ligne + ici, *const fin = l + suite;
        ici = ici + suite == f->longueur ? 0 : ici + suite;
        n -= suite;
        if (f->nb_raides)
            while (l < fin)
            {
                const int32_t v = *l, s1 = PASSE(accord, v, e0, e1), s2 = PASSE(raide, s1, e1, e2), s3 = PASSE(raide, s2, e2, e3),
                              s4 = PASSE(raide, s3, e3, e4);
                e0 = v, e1 = s1, e2 = s2, e3 = s3, e4 = s4;
                PERTE(s4);
                *l++ = *y++ = perte + *x++;
            }
        else
            while (l < fin)
            {
                const int32_t v = *l, s1 = PASSE(accord, v, e0, e1);
                e0 = v, e1 = s1;
                PERTE(s1);
                *l++ = *y++ = perte + *x++;
            }
    }
#undef PASSE
#undef PERTE
    f->e.avant[0] = e0, f->e.avant[1] = e1, f->e.avant[2] = e2, f->e.avant[3] = e3, f->e.avant[4] = e4;
    f->e.perte = perte;
    f->e.ici = ici;
}

// Un bloc du corps, sur place.
EN_ARM static void bloc_corps(corde_filtres_t *f, int32_t *x, int n)
{
    if (f->tube)
    {
        for (int i = 0; i < n; i++)
        {
            int32_t *t = &f->e.tuyau[f->e.tube_ici];
            const int32_t ecart = *t - f->e.tube_doux;
            f->e.tube_doux += ecart - (ecart >> 2);
            *t = x[i] - (int32_t)((int64_t)f->e.tube_doux * 205 >> 8);        // 0,8 : il s'éteint en 80 ms
            x[i] = (int32_t)((int64_t)*t * f->direct >> 30);
            f->e.tube_ici = f->e.tube_ici + 1 == f->tube ? 0 : f->e.tube_ici + 1;
        }
        return;
    }
    if (!f->nb_corps)
        return;
    int32_t x1 = f->e.x1, x2 = f->e.x2;
    for (int i = 0; i < n; i++)
    {
        const int32_t v = x[i], bord = v - x2;
        int64_t somme = (int64_t)v * f->direct;
        x2 = x1;
        x1 = v;
        for (int k = 0; k < 3; k++)
        {
            const int32_t r = (int32_t)(((int64_t)f->c0[k] * bord + (int64_t)f->c1[k] * f->e.r1[k] - (int64_t)f->c2[k] * f->e.r2[k]
                                         + UN / 2) >> 30);
            f->e.r2[k] = f->e.r1[k];
            f->e.r1[k] = r;
            somme += (int64_t)r * f->gain[k];
        }
        x[i] = (int32_t)(somme >> 30);
    }
    f->e.x1 = x1;
    f->e.x2 = x2;
}

// Un bloc du coup : ce qui touche la corde moins ce qui en revient, l'aigu en pente, à
// l'échelle du calcul (après la pente : elle seule sait ce qu'il restera de l'aigu).
EN_ARM static int32_t bloc_coup(int32_t *x, const int32_t *retour, int32_t penche, int32_t pente, int32_t echelle, int n)
{
    for (int i = 0; i < n; i++)
    {
        penche += (int32_t)((int64_t)((x[i] - retour[i]) * 1024 - penche) * pente >> 15);
        x[i] = (int32_t)((int64_t)penche * echelle >> 18);
    }
    return penche;
}

// Ce que lit le coup, de la trame n (négative : rien encore), les fondus compris.
EN_ARM static void lire_coup(const corde_t *c, int32_t n, int32_t *x, int nb)
{
    for (int i = 0; i < nb; i++, n++)
    {
        if (n < 0 || n >= (int32_t)c->coup)
        {
            x[i] = 0;
            continue;
        }
        const uint32_t u = (uint32_t)n, reste = c->coup - u;
        int32_t v = c->prise[c->debut + u];
        if (u < c->montee)
            v = v * (int32_t)u / (int32_t)c->montee;
        if (reste < c->chute)
            v = v * (int32_t)reste / (int32_t)c->chute;           // un quart de seconde au plus : 28 bits
        x[i] = v;
    }
}

// FEED : la prise, son bout en fondu (elle peut être coupée en plein son), puis rien.
static inline int32_t lue(const corde_t *c, uint32_t u)
{
    const uint32_t reste = u < c->coup ? c->coup - u : 0;
    return !reste ? 0 : reste < c->chute ? c->prise[u] * (int32_t)reste / (int32_t)c->chute : c->prise[u];
}

// Elle tourne en boucle, sa fin fondue dans ce qui suit son début.
EN_ARM static void lire_boucle(const corde_t *c, int32_t n, int32_t *x, int nb)
{
    const uint32_t tour = c->tour[c->zone], pont = c->montee;
    uint32_t u = n < 0 ? 0 : (uint32_t)n % tour;
    for (int i = 0; i < nb; i++, n++)
    {
        if (n < 0)
        {
            x[i] = 0;
            continue;
        }
        int32_t v = lue(c, u);
        if (u < pont && n >= (int32_t)tour)
        {
            const int32_t suite = lue(c, u + tour);
            v = (v * (int32_t)(u >> 2) + suite * (int32_t)((pont - u) >> 2)) / (int32_t)(pont >> 2);
        }
        x[i] = v;
        if (++u == tour)
            u = 0;
    }
}

// Un bloc de la zone, à partir de la trame n.
static void calculer(corde_t *c, uint32_t n, int32_t *y, int nb)
{
    corde_filtres_t *f = &c->f;
    if (n >= c->fin_coup)
    {
        bloc_corde(f, RIEN, y, nb);
        return;
    }
    // PICK : ce qui part vers le chevalet en revient retourné. Rien n'y reste de continu.
    int32_t x[TRAMES_BLOC], retour[TRAMES_BLOC];
    if (c->r.feed)
    {
        lire_boucle(c, (int32_t)n, x, nb);
        lire_boucle(c, (int32_t)n - c->pince, retour, nb);
    }
    else
    {
        lire_coup(c, (int32_t)n, x, nb);
        lire_coup(c, (int32_t)n - c->pince, retour, nb);
    }
    f->e.penche = bloc_coup(x, retour, f->e.penche, f->pente, c->echelle, nb);
    bloc_corps(f, x, nb);
    bloc_corde(f, x, y, nb);
}

// ---------------------------------------------------------------------------
// Les zones

int corde_note_zone(int zone) { return NOTES[borne(zone, 0, CORDE_ZONES - 1)]; }
int corde_derniere_zone(int zone) { return DERNIERES[borne(zone, 0, CORDE_ZONES - 1)]; }

static uint32_t duree_zone(int decay_ms, int zone)
{
    return (uint32_t)((uint64_t)(uint32_t)borne(decay_ms, 100, 20000) * DUREES[zone] >> 16);
}

int corde_duree_ms(int decay_ms, int note)
{
    int zone = 0;
    while (zone < CORDE_ZONES - 1 && DERNIERES[zone] < note)
        zone++;
    const int haut = borne(note, 0, 127) - NOTES[zone] + 120;           // jamais négatif
    return (int)(((uint64_t)duree_zone(decay_ms, zone) * (uint32_t)deux_moins(((uint64_t)haut << 24) / 12) + (1 << 19)) >> 20);
}

uint32_t corde_attaque(const int16_t *prise, uint32_t trames, uint32_t frequence)
{
    const uint32_t nb = le_moindre(trames, frequence);
    int pic = 0;
    for (uint32_t i = 0; i < nb; i++)
    {
        const int v = prise[i] < 0 ? -prise[i] : prise[i];
        pic = v > pic ? v : pic;
    }
    uint32_t i = 0;
    while (i < nb && 8 * (prise[i] < 0 ? -prise[i] : prise[i]) < pic)
        i++;
    const uint32_t avant = frequence / 1000;
    return i > avant ? i - avant : 0;
}

// La période d'une zone, en trames sur 65 536.
static uint64_t periode(int zone, uint32_t freq) { return ((uint64_t)freq << 36) / F0[zone]; }

// FEED : la boucle, un nombre entier de périodes de la note (la corde y chante juste), dans
// ce que donne la prise et au plus « plafond » trames. Sous un quart de seconde, la prise
// revient après un silence : plus vite, on entendrait une note, et pas la sienne.
static uint32_t boucle_zone(int zone, uint32_t trames, uint32_t freq, uint32_t plafond)
{
    const uint32_t pont = freq / 20, moins = freq / 4;
    uint32_t tour = trames > moins + pont ? trames - pont : moins;
    tour = le_moindre(le_moindre(tour, FEED_MAX * freq), plafond);
    const uint64_t p = periode(zone, freq);
    return (uint32_t)((((uint64_t)tour << 16) / p * p + 32768) >> 16);
}

// Ce que HIT prend de la prise.
static uint32_t coup_de(const corde_reglages_t *r, uint32_t trames, uint32_t freq)
{
    const uint32_t voulu = r->hit_ms > 0 ? (uint32_t)((uint64_t)(uint32_t)r->hit_ms * freq / 1000) : COUP_MAX * freq;
    return le_moindre(le_moindre(voulu, COUP_MAX * freq), trames);
}

static bool permis(const corde_reglages_t *r, uint32_t trames, uint32_t freq)
{
    return r && trames && (freq == SAMPLE_FREQ_PLEINE || freq == SAMPLE_FREQ_DEMI);
}

static uint32_t longueur_zone(const corde_reglages_t *r, int zone, uint32_t trames, uint32_t freq)
{
    if (r->feed)
        return FEED_TETE * freq + boucle_zone(zone, trames, freq, FEED_MAX * freq);
    return coup_de(r, trames, freq) + (uint32_t)((uint64_t)duree_zone(r->decay_ms, zone) * freq / 1000);
}

uint32_t corde_octets(const corde_reglages_t *r, uint32_t trames, uint32_t frequence)
{
    uint32_t total = 0;
    for (int z = 0; z < CORDE_ZONES && permis(r, trames, frequence); z++)
        total += longueur_zone(r, z, trames, frequence);
    return 2 * total;
}

bool corde_commencer(corde_t *c, const int16_t *prise, uint32_t trames, uint32_t frequence, const corde_reglages_t *r,
                     int16_t *place, uint32_t octets)
{
    c->etape = ETAPE_RIEN;
    c->fait = c->total = 0;
    if (!prise || !place || !permis(r, trames, frequence) || octets < CORDE_OCTETS_MIN)
        return false;
    c->r = *r;
    c->r.damp = borne(r->damp, 0, 100);
    c->r.pick = borne(r->pick, 0, 100);
    c->r.stiff = borne(r->stiff, 0, 100);
    c->r.body = borne(r->body, 0, NB_CORDE_CORPS - 1);
    c->prise = prise;

    // Ce que chaque zone aura : ce qu'il lui faut, ou, si la place manque, les plus longues coupées.
    uint32_t longueur[CORDE_ZONES], bas = 0, haut = 0;
    const uint32_t tient = octets / 2;
    if (r->feed)
    {
        // Toute la place qu'il faut : chaque boucle à sa longueur ; sinon, la même part à chacune.
        const uint32_t tete = FEED_TETE * frequence;
        const bool large = octets >= corde_octets(r, trames, frequence);
        const uint32_t part = large ? tete + FEED_MAX * frequence : tient / CORDE_ZONES;
        if (part < tete + frequence / 4)
            return false;
        for (int z = 0; z < CORDE_ZONES; z++)
        {
            c->tour[z] = boucle_zone(z, trames, frequence, part - tete);
            longueur[z] = tete + c->tour[z];
            // Assez de tours pour que le départ soit 30 dB dessous ; le pont fait le reste.
            const uint32_t pose = (uint32_t)((uint64_t)FEED_DUREES[z] * frequence / 1000) / 2;
            c->saut[z] = pose > tete ? (pose - tete + c->tour[z] - 1) / c->tour[z] * c->tour[z] : 0;
        }
        c->debut = 0;
        c->coup = trames;
        c->montee = frequence / 20;         // le pont de la boucle
        c->chute = frequence / 250;
    }
    else
    {
        for (int z = 0; z < CORDE_ZONES; z++)
        {
            longueur[z] = longueur_zone(r, z, trames, frequence);
            haut = longueur[z] > haut ? longueur[z] : haut;
        }
        while (bas < haut)
        {
            const uint32_t m = bas + (haut - bas + 1) / 2;
            uint64_t total = 0;
            for (int z = 0; z < CORDE_ZONES; z++)
                total += le_moindre(longueur[z], m);
            if (total <= tient)
                bas = m;
            else
                haut = m - 1;
        }
        c->debut = corde_attaque(prise, trames, frequence);
        c->coup = coup_de(r, trames - c->debut, frequence);
        c->montee = frequence / 2000;
        c->chute = c->coup / 4 + 1;
    }

    sample_t *s = &c->sample;
    memset(s, 0, sizeof(*s));
    s->frequence = (uint16_t)frequence;
    s->canaux = 1;
    s->nb_zones = CORDE_ZONES;
    c->place[0] = 0;
    for (int z = 0; z < CORDE_ZONES; z++)
    {
        c->coupee[z] = !r->feed && longueur[z] > bas;
        if (!r->feed)
            c->saut[z] = 0;
        if (c->coupee[z])
            longueur[z] = bas;
        c->place[z + 1] = c->place[z] + longueur[z];
        const uint32_t boucle = r->feed ? c->tour[z] : 0;
        s->zones[z] = (sample_zone_t){ place + c->place[z], longueur[z] - boucle, boucle, NOTES[z], 0, DERNIERES[z] };
        c->cretes[z] = 0;
        c->force[z] = 0;
    }
    c->ech = place;

    // Ce qu'il y a à calculer : les zones, leur mesure, et leur mise au niveau (qui compte pour un huitième).
    for (c->zone = CORDE_ZONES - 1; c->zone >= 0; c->zone--)
        c->total += longueur[c->zone] + c->saut[c->zone]
                    + (r->feed ? 2 * FEED_TETE * frequence + c->montee : le_moindre(longueur[c->zone], c->coup + frequence / 8));
    c->total += c->place[CORDE_ZONES] / 8;
    c->zone = 0;
    c->etape = ETAPE_REGLER;
    return true;
}

// La zone reprend à sa première trame, la corde immobile.
static void repartir(corde_t *c)
{
    memset(&c->f.e, 0, sizeof(c->f.e));
    c->n = 0;
    c->crete = 0;
    c->somme = 0;
    c->sommees = 0;
    c->force[c->zone] = 0;
}

static void regler(corde_t *c)
{
    const uint32_t freq = c->sample.frequence;
    const int z = c->zone;
    regler_corde(&c->f, freq, F0[z], c->r.feed ? FEED_DUREES[z] : duree_zone(c->r.decay_ms, z), c->r.damp, c->r.stiff);
    regler_corps(&c->f, freq, c->r.body);
    c->f.pente = (int32_t)(PENTE_HZ * 205887ull / (freq + PENTE_HZ * 6283ull / 1000));
    // PICK : du cinquantième de la corde à son milieu.
    c->pince = (uint32_t)((periode(z, freq) * (uint32_t)(2 + 48 * c->r.pick / 100) / 100 + 32768) >> 16);
    c->pince = c->pince ? c->pince : 1;
    const uint32_t longueur = c->place[z + 1] - c->place[z];
    c->fin_coup = c->r.feed ? ~0u : le_moindre(longueur, c->coup + c->pince + freq / (c->r.body ? 10 : 100));
    c->a_mesurer = c->r.feed ? 2 * FEED_TETE * freq : le_moindre(longueur, c->fin_coup + (uint32_t)(periode(z, freq) >> 14));
    // La fin : le dernier seizième en fondu ; coupée par la place, son dernier tiers.
    c->fondu = c->r.feed ? longueur : longueur - longueur / (c->coupee[z] ? 3 : 16);
    // Pour mesurer, la prise sur 18 bits : la plus longue des cordes, frappée une seconde en
    // cadence, y gagne mille fois et ne déborde pas.
    c->echelle = 8 << 8;
    repartir(c);
}

EN_ARM static int32_t crete_bloc(const int32_t *y, int n)
{
    int32_t crete = 0;
    for (int i = 0; i < n; i++)
    {
        const int32_t v = y[i] < 0 ? -y[i] : y[i];
        crete = v > crete ? v : crete;
    }
    return crete;
}

EN_ARM static uint64_t ecrire_bloc(const int32_t *y, int16_t *ech, int n)
{
    uint64_t somme = 0;
    for (int i = 0; i < n; i++)
    {
        const int32_t v = (y[i] + (1 << (SOUS - 1))) >> SOUS;
        ech[i] = (int16_t)v;
        somme += (uint32_t)(v * v);
    }
    return somme;
}

// La fin d'une zone : « reste » trames avant son bout, le fondu en prend « duree ».
EN_ARM static void baisser(int32_t *y, uint32_t reste, uint32_t duree, int n)
{
    const uint32_t pas = UN / duree;
    for (int i = 0; i < n; i++, reste--)
        if (reste < duree)
            y[i] = (int32_t)((int64_t)y[i] * (int32_t)(reste * pas) >> 30);
}

// Le début d'une boucle, fondu dans ce qui suit sa fin (« y »), de la trame « de » du pont.
EN_ARM static void joindre(int16_t *ech, const int32_t *y, uint32_t de, uint32_t pont, int n)
{
    const uint32_t pas = (1024 << 16) / pont;
    for (int i = 0; i < n; i++)
    {
        const int32_t part = (int32_t)((de + (uint32_t)i) * pas >> 16), suite = (y[i] + (1 << (SOUS - 1))) >> SOUS;
        ech[i] = (int16_t)((ech[i] * part + suite * (1024 - part)) >> 10);
    }
}

EN_ARM static void monter(int16_t *ech, int32_t gain, int n)
{
    for (int i = 0; i < n; i++)
        ech[i] = (int16_t)(((int64_t)ech[i] * gain + 32768) >> 16);
}

// Une zone finie. FEED : la tête va de la corde qui part du silence à celle qui est posée,
// la même que dans la boucle, un tour plus tôt.
EN_ARM static void finir_zone(corde_t *c)
{
    const uint32_t tour = c->r.feed ? c->tour[c->zone] : 0, tete = c->place[c->zone + 1] - c->place[c->zone] - tour;
    const uint32_t pas = (1024 << 16) / tete;
    int16_t *ech = c->ech + c->place[c->zone];
    for (uint32_t i = tour ? tete : 0, j = tour; i--;)
    {
        const int32_t part = (int32_t)(i * pas >> 16);
        j = j ? j - 1 : tour - 1;
        ech[i] = (int16_t)((ech[i] * (1024 - part) + ech[tete + j] * part) >> 10);
    }
    c->cretes[c->zone] = (c->crete + (1 << (SOUS - 1))) >> SOUS;
}

// Les quatre au même niveau : aussi fortes l'une que l'autre, la plus piquante au plein.
static void peser(corde_t *c)
{
    uint64_t moindre = ~0ull, f[CORDE_ZONES];
    for (int z = 0; z < CORDE_ZONES; z++)
    {
        const uint32_t crete = (uint32_t)c->cretes[z];
        f[z] = crete ? (c->force[z] << 20) / ((uint64_t)crete * crete) : 0;
        if (f[z] && f[z] < moindre)
            moindre = f[z];
    }
    for (int z = 0; z < CORDE_ZONES; z++)
    {
        uint32_t part = f[z] ? racine((moindre << 24) / f[z]) << 4 : 65536;
        part = part < ECART_MAX ? ECART_MAX : part;
        c->gain[z] = c->cretes[z] ? (int32_t)((uint64_t)PLEIN * part / (uint32_t)c->cretes[z]) : 0;
    }
}

bool corde_avancer(corde_t *c, uint32_t trames)
{
    int32_t y[TRAMES_BLOC];
    while (c->etape > ETAPE_RIEN && c->etape < ETAPE_FINIE)
    {
        const int z = c->zone;
        const uint32_t longueur = z < CORDE_ZONES ? c->place[z + 1] - c->place[z] : 0;
        if (c->etape == ETAPE_REGLER)
        {
            regler(c);
            c->etape = ETAPE_MESURER;
            continue;
        }
        // Ce qui reste avant la fin de l'étape, ou avant que ce qu'on garde ne change : la
        // tête, ce que la corde joue en se posant, la boucle, le pont (FEED).
        const uint32_t saut = c->saut[z], tete = c->r.feed ? FEED_TETE * c->sample.frequence : longueur;
        const uint32_t bout = longueur + saut, tout = c->r.feed ? bout + c->montee : bout;
        const uint32_t fin = c->etape == ETAPE_MESURER ? c->a_mesurer : c->etape == ETAPE_NIVEAU ? longueur
                             : c->n < tete ? tete : c->n < tete + saut ? tete + saut : c->n < bout ? bout : tout;
        const int nb = (int)le_moindre(fin - c->n, TRAMES_BLOC);
        if (c->etape == ETAPE_MESURER)
        {
            calculer(c, c->n, y, nb);
            const int32_t v = crete_bloc(y, nb);
            c->crete = v > c->crete ? v : c->crete;
            c->n += (uint32_t)nb;
            c->fait += (uint32_t)nb;
            if (c->n == c->a_mesurer)
            {
                if (c->crete)
                {
                    // Une corde nourrie monte encore après cette mesure : moitié moins.
                    const int64_t e = (int64_t)c->echelle * (c->r.feed ? VISE / 2 : VISE) / c->crete;
                    c->echelle = e > INT32_MAX ? INT32_MAX : (int32_t)e;
                }
                repartir(c);
                c->etape = ETAPE_ECRIRE;
            }
        }
        else if (c->etape == ETAPE_ECRIRE)
        {
            calculer(c, c->n, y, nb);
            const int32_t v = crete_bloc(y, nb);
            if (v >> SOUS >= INT16_MAX)
            {
                // Plus fort que pendant la mesure : la zone recommence, moitié moins fort.
                c->echelle /= 2;
                repartir(c);
                continue;
            }
            if (c->n >= bout)
            {
                joindre(c->ech + c->place[z] + tete + c->n - bout, y, c->n - bout, c->montee, nb);
                c->crete = v > c->crete ? v : c->crete;
            }
            else if (c->n < tete || c->n >= tete + saut)
            {
                const uint32_t ici = c->n < tete ? c->n : c->n - saut;
                c->crete = v > c->crete ? v : c->crete;
                if (ici + (uint32_t)nb > c->fondu)
                    baisser(y, longueur - ici, longueur - c->fondu, nb);
                c->somme += ecrire_bloc(y, c->ech + c->place[z] + ici, nb);
                c->sommees += (uint32_t)nb;
            }
            c->n += (uint32_t)nb;
            c->fait += (uint32_t)nb;
            // La force : la plus grande des seizièmes de seconde.
            if (c->sommees >= c->sample.frequence / 16 || c->n == tout)
            {
                c->force[z] = c->somme > c->force[z] ? c->somme : c->force[z];
                c->somme = 0;
                c->sommees = 0;
            }
            if (c->n == tout)
            {
                finir_zone(c);
                c->etape = ETAPE_REGLER;
                if (++c->zone == CORDE_ZONES)
                {
                    peser(c);
                    c->zone = 0;
                    c->n = 0;
                    c->etape = ETAPE_NIVEAU;
                }
            }
        }
        else
        {
            monter(c->ech + c->place[z] + c->n, c->gain[z], nb);
            c->n += (uint32_t)nb;
            c->fait += (uint32_t)nb / 8;
            if (c->n == longueur)
            {
                c->n = 0;
                if (++c->zone == CORDE_ZONES)
                    c->etape = ETAPE_FINIE;
            }
        }
        const uint32_t cout = c->etape == ETAPE_NIVEAU ? (uint32_t)nb / 8 : (uint32_t)nb;
        if (trames <= cout)
            break;
        trames -= cout;
    }
    return c->etape > ETAPE_RIEN && c->etape < ETAPE_FINIE;
}

void corde_finir(corde_t *c)
{
    while (corde_avancer(c, ~0u))
        ;
}

int corde_avance(const corde_t *c)
{
    if (c->etape == ETAPE_FINIE)
        return 100;
    return c->total ? borne((int)((uint64_t)c->fait * 100 / c->total), 0, 99) : 0;
}

uint32_t corde_travail(const corde_t *c) { return c->total; }

const sample_t *corde_sample(const corde_t *c) { return c->etape == ETAPE_FINIE ? &c->sample : NULL; }
