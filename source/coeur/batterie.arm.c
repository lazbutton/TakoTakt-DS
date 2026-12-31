// TakoTakt DS : les sons de la batterie, calculés d'avance (voir batterie.h).
//
// Les coefficients se calculent en flottants (la DS les émule : une dizaine
// par son), les trames en entiers : les enveloppes en Q30, le reste en Q15.
// Compilé en ARM (« .arm.c ») : en Thumb, chaque produit de 64 bits appelait
// une fonction de bibliothèque (__aeabi_lmul), et le kick le plus long
// prenait 71 ms ; en ARM c'est une instruction (SMULL).
//
// Le premier son de chaque fût (Rond, Claire, 808) est celui d'avant les
// modèles, à l'identique : un projet qui ne choisit rien sonne comme avant.
// Les seize premiers ont chacun leur fonction, ici ; les quatre-vingts
// suivants sont des recettes que calcule la fabrique (fabrique.h).

#include <math.h>
#include <stdio.h>

#include "batterie.h"
#include "fabrique.h"           // tous les sons après les premiers
#include "synthe_interne.h"     // T_SINUS

#ifdef ARM9
// Les seize premiers sons au plus court : 7 Ko de moins, et leur calcul n'est pas le plus long. La fabrique, incluse plus haut,
// reste au plus vite (ses charleys y perdaient 40 ms).
#pragma GCC optimize("Os")
#endif

#define UN_Q30 (1 << 30)

const char *const NOMS_MODELES[NB_FUTS][NB_MODELES_FUT] =
{
    {
        "Rond", "808", "Sec", "Dur", "Tek", "Zap",
        "909", "707", "Numérique", "8 bits", "DMX", "SP-12", "Hexagone", "Jouet", "Salon",
        "Sub", "Trap", "Plongeon", "Boum", "808 sale", "808 brève", "Sous-sol",
        "Club", "Hangar", "Minimal", "Électro", "Psy", "House", "Berlin", "Dub techno", "Peak",
        "Caoutchouc", "Moteur", "Deep", "Verre",
        "Teuf", "Mental", "Acide", "Raggatek", "Pompe", "Boule", "Mur", "Acidcore", "Tribecore",
        "Laser", "Free", "Ressort",
        "Gabber", "Frenchcore", "Hardstyle", "Tribe", "Broyé", "Piep", "Millénium", "Hurlant",
        "Jazz", "Rock", "Feutre",
        "Envers", "Double", "Bulle",
    },
    {
        "Claire", "Clap", "Rim", "Grosse", "Tek",
        "808", "909", "606", "78", "8 bits", "Linn", "DMX", "SP-12", "707",
        "Hexagone", "Jouet", "Cassette",
        "Balai", "Rock", "Rimshot", "Marche", "Studio", "Funk", "Cercle", "Break",
        "Trap", "Jungle", "Crunch", "House", "Teuf", "Mental", "DnB",
        "Clap 909", "Doigts", "Gifle", "Clap 808", "Clap sec", "Clap sale", "Clap caisse",
        "Tom grave", "Tom aigu", "Conga", "Bongo", "Claves", "Tom médium", "Tabla", "Bloc grave",
        "Envers", "Fouet", "Radio", "Goutte",
    },
    {
        "808", "Bruit", "Shaker", "Ride", "Tek",
        "909", "909 ouvert", "808 ouvert", "606", "78", "Numérique", "8 bits", "Linn", "Linn ouv.",
        "707", "SP-12", "505", "Jouet", "Console", "Cassette",
        "Fermé", "Pédale", "Serré", "Sombre", "Balai", "Baguette", "Au pied",
        "Trap", "Pointe", "Poussière", "Cristal", "Techno", "House ouv.", "Teuf", "Mental", "Ciseaux",
        "Laser", "Tube", "DnB", "Limaille", "Écrasé",
        "Splash", "Crash sec", "Crash 909", "Cymb. envers",
        "Tambourin", "Maracas", "Cabasa", "Œuf", "Gros shaker", "Baguettes",
        "Étincelle", "Train", "Vent", "Briquet",
    },
};

// Les familles, chacune à partir de ce rang ; sans nom après la dernière.
#define FAMILLES_FUT_MAX 8
static const struct
{
    uint8_t de;
    const char *nom;
} FAMILLES_FUTS[NB_FUTS][FAMILLES_FUT_MAX] =
{
    { { 0, "Base" }, { 6, "Boîte" }, { 15, "Grave" }, { 22, "Techno" }, { 35, "Tek" }, { 47, "Hard" }, { 55, "Acoustique" }, { 58, "Bruitage" } },
    { { 0, "Base" }, { 5, "Boîte" }, { 17, "Acoustique" }, { 25, "Électro" }, { 32, "Mains" }, { 39, "Percu." }, { 47, "Bruitage" } },
    { { 0, "Base" }, { 5, "Boîte" }, { 20, "Acoustique" }, { 27, "Électro" }, { 41, "Cymbales" }, { 45, "Percu." }, { 51, "Bruitage" } },
};

static int nb_familles(int fut)
{
    int n = 1;
    while (n < FAMILLES_FUT_MAX && FAMILLES_FUTS[fut][n].nom)
        n++;
    return n;
}

static int famille_du(int fut, int modele)
{
    int f = 0;
    while (f + 1 < nb_familles(fut) && FAMILLES_FUTS[fut][f + 1].de <= modele)
        f++;
    return f;
}

const char *batterie_famille(int fut, int modele)
{
    return FAMILLES_FUTS[fut][famille_du(fut, modele)].nom;
}

int batterie_famille_voisine(int fut, int modele, int sens)
{
    const int n = nb_familles(fut);
    return FAMILLES_FUTS[fut][(famille_du(fut, modele) + sens + n) % n].de;
}

// Le Ride du charley n'est plus au choix ; son rang et son calcul restent, pour les projets qui le jouent.
bool batterie_propose(int fut, int modele)
{
    return !(fut == FUT_CHARLEY && modele == 3);
}

int batterie_voisin(int fut, int modele, int sens)
{
    const int n = nb_modeles_fut(fut);
    do
        modele = (modele + sens + n) % n;
    while (!batterie_propose(fut, modele));
    return modele;
}

int batterie_rang(int fut, int modele)
{
    int r = 0;
    for (int m = 0; m < modele; m++)
        r += batterie_propose(fut, m);
    return r;
}

int batterie_au_rang(int fut, int rang)
{
    for (int m = 0; rang >= 0 && m < nb_modeles_fut(fut); m++)
        if (batterie_propose(fut, m) && !rang--)
            return m;
    return -1;
}

// La durée des premiers sons, par rapport à celle que donne le Déclin (les
// suivants : leur recette).
static const double FACTEUR[NB_FUTS][6] =
{
    { 1.0, 1.6, 0.6, 1.0, 1.0, 1.0 },
    { 1.0, 0.8, 0.35, 1.2, 1.0, 1.0 },
    { 1.0, 0.8, 1.2, 3.0, 1.0, 1.0 },
};

static inline int32_t mul30(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 30);
}

static inline int32_t mul15(int32_t a, int32_t b)
{
    return (int32_t)(((int64_t)a * b) >> 15);
}

// Saturation douce, Q15 : linéaire près de zéro, ±1 atteint à ±1,5 sans
// coude (x − 4x³/27).
static inline int32_t douce(int32_t x)
{
    x = borner(x, -49152, 49152);
    int32_t x3 = (int32_t)(((int64_t)x * x * x) >> 30);
    return x - x3 * 4 / 27;
}

// Par trame, en Q30 : une décroissance de 60 dB en « s » secondes, ou de
// constante de temps « s » (1/e).
static int32_t decroissance(double s)
{
    return (int32_t)(pow(0.001, 1.0 / (s * FREQ_ECH)) * UN_Q30);
}

static int32_t constante(double s)
{
    return (int32_t)(exp(-1.0 / (s * FREQ_ECH)) * UN_Q30);
}

static uint32_t increment(double f)
{
    return (uint32_t)(f / FREQ_ECH * 4294967296.0);
}

// Filtres d'un pôle, Q15 : passe-haut y = a (y + x − x'), passe-bas y += b (x − y).
static int32_t coef_haut(double fc)
{
    return (int32_t)(32768.0 / (1.0 + 2.0 * M_PI * fc / FREQ_ECH));
}

static int32_t coef_bas(double fc)
{
    return (int32_t)(32768.0 * (1.0 - exp(-2.0 * M_PI * fc / FREQ_ECH)));
}

// Le sinus d'une phase de 32 bits, interpolé dans la table, Q15.
static inline int32_t sinus(uint32_t ph)
{
    int i = (int)(ph >> 22);
    int32_t a = T_SINUS[i], b = T_SINUS[(i + 1) & 1023];
    return a + (((b - a) * (int32_t)((ph >> 6) & 0xFFFF)) >> 16);
}

// Jusqu'à −60 dB, au plus BATTERIE_MAX
static double secondes(int fut, int modele, int declin)
{
    double x = declin / 127.0, s;
    switch (fut)
    {
        case FUT_KICK: s = 0.08 * pow(10.0, x); break;     // 80 à 800 ms
        case FUT_CAISSE: s = 0.06 * pow(10.0, x); break;   // 60 à 600 ms
        default: s = 0.025 * pow(24.0, x); break;          // 25 à 600 ms
    }
    const fab_recette_t *recette = fab_recette(fut, borner(modele, 0, nb_modeles_fut(fut) - 1));
    s *= recette ? (double)recette->duree : FACTEUR[fut][modele < 0 ? 0 : modele];
    double max = (double)BATTERIE_MAX / FREQ_ECH;
    return s < 0.02 ? 0.02 : (s > max ? max : s);
}

// La fréquence que règle l'Accord : la hauteur d'arrivée du kick, le corps
// de la caisse (ou la bande du clap, la hauteur du rim, le centre du bruit de
// la Tek), la coupure du charley (ou la bande du shaker, la cloche du ride,
// le centre du bruit du Tek).
static double hertz(int fut, int modele, int accord)
{
    double x = accord / 127.0, o = (accord - 64) / 64.0;
    const fab_recette_t *recette = fab_recette(fut, borner(modele, 0, nb_modeles_fut(fut) - 1));
    if (recette)
        return fab_hertz(fut, recette, accord);
    switch (fut)
    {
        case FUT_KICK:
            return 30.0 * pow(4.0, x);                      // 30 à 120 Hz
        case FUT_CAISSE:
            switch (modele)
            {
                case 1: return 1200.0 * pow(2.0, o);        // 600 Hz à 2,4 kHz
                case 2: return 800.0 * pow(2.0, o);         // 400 Hz à 1,6 kHz
                case 3: return 100.0 * pow(2.8, x);         // 100 à 280 Hz
                case 4: return 2800.0 * pow(4.0, x);        // 2,8 à 11,2 kHz
                default: return 120.0 * pow(2.83, x);       // 120 à 340 Hz
            }
        default:
            switch (modele)
            {
                case 1: return 6000.0 * pow(2.0, o);        // 3 à 12 kHz
                case 2: return 5000.0 * pow(2.0, o * 0.67); // 3,1 à 7,9 kHz
                case 3: return 3000.0 * pow(2.0, o);        // 1,5 à 6 kHz
                case 4: return 2000.0 * pow(5.5, x);        // 2 à 11 kHz
                default: return 7000.0 * pow(2.0, (accord - 64) / 127.0);  // 4,9 à 9,9 kHz
            }
    }
}

int batterie_duree_ms(int fut, int modele, int declin)
{
    return (int)(secondes(fut, modele, borner(declin, 0, 127)) * 1000.0 + 0.5);
}

void batterie_texte(int fut, int modele, int reglage, int valeur, char *buf)
{
    switch (reglage)
    {
        case SON_ACCORD:
        {
            int hz = (int)(hertz(fut, modele, valeur) + 0.5);
            if (hz >= 1000)
                sprintf(buf, "%d,%d kHz", hz / 1000, (hz % 1000) / 100);
            else
                sprintf(buf, "%d Hz", hz);
            break;
        }
        case SON_DECLIN: sprintf(buf, "%d ms", batterie_duree_ms(fut, modele, valeur)); break;
        case SON_TIMBRE: sprintf(buf, "%d %%", valeur * 100 / 127); break;
        default: sprintf(buf, "%d", valeur); break;
    }
}

#define ATTENDRE(i)                                 \
    do {                                            \
        if (attente && ((i) & 1023) == 1023)        \
            attente();                              \
    } while (0)

// Kick. Rond : de f × (1 + 9 T) à f, 20 ms de constante de temps. 808 : de
// f × (1 + 2 T), 50 ms. Sec : de f × 5 en 10 ms, et un clic de bruit au-delà
// de 1,5 kHz qui dure 1,5 ms (T : son niveau). Dur : de f × 5 en 20 ms, puis
// saturé (T : de ×1 à ×8 avant la saturation).
static void kick(int modele, int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    static const double RAPPORT[4] = { 9.0, 2.0, 4.0, 4.0 };
    static const double TAU[4] = { 0.02, 0.05, 0.01, 0.02 };
    double tt = t / 127.0;
    uint32_t inc = increment(hertz(FUT_KICK, modele, a));
    int32_t sup = (int32_t)(inc * (modele <= 1 ? RAPPORT[modele] * tt : RAPPORT[modele]));
    int32_t env = UN_Q30, envp = UN_Q30, rp = constante(TAU[modele]);
    int32_t clic = modele == 2 ? (int32_t)(32767.0 * (0.2 + 0.8 * tt)) : 0;
    int32_t envc = UN_Q30, rc = constante(0.0015), ah = coef_haut(1500.0), hp = 0, prec = 0;
    int32_t pousse = modele == 3 ? (int32_t)(4096.0 * (1.0 + 7.0 * tt)) : 0;    // Q12
    uint32_t ph = 0, hasard = 0x6A09E667u;
    for (int i = 0; i < n; i++)
    {
        int32_t v = mul30(sinus(ph), env);
        if (clic)
        {
            int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;
            hp = mul15(hp + x - prec, ah);
            prec = x;
            v += mul15(mul30(hp, envc), clic) * 2;
            envc = mul30(envc, rc);
        }
        if (pousse)
            v = douce((v * pousse) >> 12);
        dest[i] = (int16_t)borner(v, -32767, 32767);
        ph += inc + (uint32_t)mul30(sup, envp);
        envp = mul30(envp, rp);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// La tangente hyperbolique, Q12 → Q15 : la saturation des kicks Tek et Zap
// (ses harmoniques impaires retombent d'un seul trait : −15, −25, −38 dB pour
// les harmoniques 3, 5, 7 d'un sinus poussé ×2, comme mesuré sur ces kicks ;
// la cubique, elle, se plie à ±1,5 et y met un coude).
static int16_t T_TANH[258];

static void tanh_preparer(void)
{
    if (T_TANH[257])
        return;
    for (int i = 0; i < 258; i++)
        T_TANH[i] = (int16_t)(32767.0 * tanh(i / 64.0));
}

static inline int32_t tanh_q(int32_t x)
{
    int32_t v = x < 0 ? -x : x;
    if (v >= 16384)
        v = 16383;                  // au-delà de 4 : ±1
    int i = v >> 6;
    int32_t y = T_TANH[i] + (((T_TANH[i + 1] - T_TANH[i]) * (v & 63)) >> 6);
    return x < 0 ? -y : y;
}

// Kick Tek et kick Zap, ceux des machines de tekno : une chute de hauteur
// puis une note tenue. Leur fabrique est la même, réglée sur quatre kicks de
// hardtek et de tribe mesurés (leur chute par les passages par zéro du kick
// moyen, le reste par la carte de leurs bandes toutes les 10 ms) :
//  - la hauteur : f × (1 + c e^(−t/τ)) plus un clac bref ;
//  - le sinus saturé avant l'enveloppe (sa couleur ne dépend pas du niveau :
//    le Déclin ne change pas la couleur), par une tangente hyperbolique ;
//  - le grain : une part du sinus écrêté net (un carré, ou presque), qui met
//    des harmoniques jusqu'en haut du médium, à −40 ou −50 dB : sans lui le
//    kick est trop propre ; le sinus est aussi décalé un peu avant de saturer
//    (les harmoniques paires) ;
//  - l'attaque en retrait : le niveau part de bas et monte (le Tek : du quart,
//    en 26 ms de constante de temps) ;
//  - tenu plein, puis éteint jusqu'à −48 dB à la fin (ces kicks ne
//    s'éteignent pas jusqu'au silence avant le suivant).
//
// Tek : la chute part de 5,6 fois l'accord au-dessus de lui et y tombe en
// 8,3 ms de constante de temps (61 Hz : 230 Hz après 5,5 ms, 146 Hz après
// 11 ms, 88 Hz après 20 ms, mesuré), après un clac de 1 ms. Le Timbre : du
// sinus presque pur à la saturation (×2 dès le tiers : l'harmonique 3 vers
// −15 dB), puis le grain, de plus en plus (12 % au milieu, le kick sec d'un
// morceau ; 40 % vers la fin, le kick tenu tout le temps d'un autre), qui
// s'arrondit à mesure : au-delà de 55 %, ses harmoniques s'arrêtent de plus
// en plus bas (vers 3 kHz au milieu, 1 kHz à 85 %, pour un kick de 57 Hz).
// Tenu plein le premier quart de sa durée.
//
// Zap : une longue chute en 22 ms de constante de temps, le « piou » des
// kicks de tribe. Le Timbre va d'un son à l'autre des deux kicks mesurés : à
// 0, une chute ample (de 7 fois l'accord au-dessus : 50 Hz : 342 Hz après
// 4 ms, 116 Hz après 35 ms, 58 Hz après 86 ms), un sinus presque pur dont le
// grain s'éteint en 37 ms et dont le niveau monte lentement ; à partir du
// milieu, une chute plus courte (de 4 fois l'accord) qui commence par un clac
// de 900 Hz, très bref (2,5 ms), un sinus saturé (×1,5, davantage au-delà) et
// un grain qui reste, l'attaque plus vive. Tenu plein le premier tiers.
static void tek(bool zap, int a, int t, int n, int16_t *dest, void (*attente)(void))
{
    double tt = t / 127.0;
    double forme = tt < 0.5 ? 2.0 * tt : 1.0;      // le Zap : de la chute ample à la chute courte
    tanh_preparer();
    uint32_t inc = increment(hertz(FUT_KICK, 4, a));
    // La chute : un clac (constante de temps courte) et une traîne
    int32_t clac = (int32_t)increment(zap ? 900.0 * forme : 1500.0);
    int32_t traine = (int32_t)(inc * (zap ? 7.0 - 3.0 * forme : 5.6));
    int32_t e1 = UN_Q30, r1 = constante(zap ? 0.0025 : 0.001), e2 = UN_Q30, r2 = constante(zap ? 0.022 : 0.0083);
    // La saturation (Q12), ce qu'elle a de plus à l'attaque, le grain (Q15) et le décalage (Q15)
    double grain = zap ? 0.34 + (tt > 0.5 ? 0.4 * (tt - 0.5) : 0.0) : (tt > 0.25 ? 0.55 * pow((tt - 0.25) / 0.75, 1.5) : 0.0);
    double g0 = zap ? 0.63 + 1.8 * tt : (tt < 0.35 ? 0.6 + 4.0 * tt : 2.0);
    double decale = zap ? 0.25 - 0.11 * forme : 0.2 * grain;
    int32_t pousse = (int32_t)(4096.0 * g0);
    int32_t plus = zap ? (int32_t)(4096.0 * 3.4 * forme) : 0, rplus = constante(0.032);
    int32_t part = (int32_t)(32768.0 * grain), rpart = constante(zap ? 0.037 + 0.26 * forme : 0.25);
    // le grain du Tek s'arrondit quand il devient fort : ses harmoniques s'arrêtent plus bas
    int32_t net = (int32_t)(zap ? 11.0 + 14.0 * forme : (tt < 0.55 ? 30.0 : 30.0 - 55.0 * (tt - 0.55)));
    int32_t biais = (int32_t)(32768.0 * decale);
    int tenu = zap ? n / 3 : n / 4;
    int32_t env = UN_Q30, r = (int32_t)(pow(0.004, 1.0 / (n - tenu)) * UN_Q30);       // −48 dB
    int32_t creux = (int32_t)((zap ? 0.69 + 0.29 * forme : 0.75) * UN_Q30);
    int32_t ra = constante(zap ? 0.073 - 0.0676 * forme : 0.026);
    uint32_t ph = 0;
    for (int i = 0; i < n; i++)
    {
        int32_t s = sinus(ph), g = pousse + plus;
        // le sinus décalé, saturé, sans la part continue que le décalage y met
        int32_t doux = tanh_q(((s + biais) * g) >> 15) - tanh_q((biais * g) >> 15);
        int32_t dur = borner(s * net, -32767, 32767);
        int32_t v = mul30(doux + mul15(dur - doux, part), env);
        dest[i] = (int16_t)borner(v - mul30(v, creux), -32767, 32767);
        ph += inc + (uint32_t)mul30(clac, e1) + (uint32_t)mul30(traine, e2);
        e1 = mul30(e1, r1);
        e2 = mul30(e2, r2);
        creux = mul30(creux, ra);
        plus = mul30(plus, rplus);
        part = mul30(part, rpart);
        if (i >= tenu)
            env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Un passe-bande à deux pôles, de gain 1 à son centre (coefficients en Q28) :
// y = b (x − x″) − a1 y′ − a2 y″. Pour les deux sons « Tek » en bruit.
typedef struct
{
    int32_t b, a1, a2, x1, x2, y1, y2;
} bande_t;

static void bande_regler(bande_t *f, double fc, double q)
{
    double w = 2.0 * M_PI * fc / FREQ_ECH, al = sin(w) / (2.0 * q), a0 = 1.0 + al;
    f->b = (int32_t)(al / a0 * (1 << 28));
    f->a1 = (int32_t)(-2.0 * cos(w) / a0 * (1 << 28));
    f->a2 = (int32_t)((1.0 - al) / a0 * (1 << 28));
    f->x1 = f->x2 = f->y1 = f->y2 = 0;
}

static inline int32_t bande(bande_t *f, int32_t x)
{
    int64_t s = (int64_t)f->b * (x - f->x2) - (int64_t)f->a1 * f->y1 - (int64_t)f->a2 * f->y2;
    int32_t y = (int32_t)(s >> 28);
    f->x2 = f->x1;
    f->x1 = x;
    f->y2 = f->y1;
    f->y1 = y;
    return y;
}

// Caisse Tek, celle des machines de tekno : du bruit dans une bande autour de
// l'Accord (2,8 à 11 kHz ; la bande mesurée sur une caisse de hardtek : vers
// 5,5 kHz, −5 dB à 4 kHz, −6 à 8, −11 à 2 et à 12,7 kHz, −15 à 1 kHz, soit un
// Q de 1,2), et un corps bref à 280 Hz qui s'éteint en 25 ms (T : sa part).
// Le niveau ne tombe que de 10 dB sur sa durée, puis le son est coupé net
// (son dernier huitième) : 115 ms pour cette caisse.
static void caisse_tek(int a, int t, int n, int16_t *dest, void (*attente)(void))
{
    bande_t f;
    bande_regler(&f, hertz(FUT_CAISSE, 4, a), 1.2);
    int coupe = n - n / 8;
    int32_t env = UN_Q30, r = (int32_t)(pow(0.316, 1.0 / coupe) * UN_Q30);      // −10 dB
    int32_t envc = UN_Q30, rc = constante(0.025), gc = (int32_t)(32768.0 * 0.6 * t / 127.0);
    uint32_t pc = 0, ic = increment(280.0), hasard = 0xBB67AE85u;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 16;
        int32_t v = mul30(bande(&f, x), env) + mul15(mul30(sinus(pc), envc), gc);
        if (i >= coupe)
            v = v * (n - i) / (n - coupe);
        dest[i] = (int16_t)borner(v >> 1, -32767, 32767);
        pc += ic;
        envc = mul30(envc, rc);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Charley Tek : du bruit dans une bande dont l'Accord donne le centre (2 à
// 11 kHz) et le Timbre la largeur, de très large (Q 0,3 : presque plat sur
// deux octaves ; vers Q 0,6 et 6 kHz, le charley ouvert mesuré sur un morceau
// de hardtek) à étroite (Q 6 ; vers Q 2 à 3 et 7 kHz, les charleys en bande
// d'un autre). Sous la bande, deux passe-haut à 0,35 fois le centre : ces
// charleys n'ont presque rien entre 1 et 2 kHz (20 dB sous leur centre), où
// la bande seule en laisserait trop. Plein un douzième de sa durée, puis il
// s'éteint jusqu'à −40 dB et s'arrête là : net, pas traîné.
static void charley_tek(int a, int t, int n, int16_t *dest, void (*attente)(void))
{
    bande_t f;
    double centre = hertz(FUT_CHARLEY, 4, a);
    bande_regler(&f, centre, 0.3 * pow(20.0, t / 127.0));
    int32_t ah = coef_haut(0.35 * centre), h1 = 0, h2 = 0, x1 = 0, x2 = 0;
    int tenu = n / 12;
    int32_t env = UN_Q30, r = (int32_t)(pow(0.01, 1.0 / (n - tenu)) * UN_Q30);  // −40 dB
    uint32_t hasard = 0x1F83D9ABu;
    for (int i = 0; i < n; i++)
    {
        int32_t x = bande(&f, (int32_t)hasard_suivant(&hasard) >> 16);
        h1 = mul15(ah, h1 + x - x1);
        x1 = x;
        h2 = mul15(ah, h2 + h1 - x2);
        x2 = h1;
        dest[i] = (int16_t)borner(mul30(h2, env) >> 1, -32767, 32767);
        if (i >= tenu)
            env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Caisse claire : le corps tombe de 60 % en 10 ms et s'éteint deux fois plus
// vite que le bruit ; le bruit passe entre 1 et 8 kHz.
static void claire(int a, int t, int n, double s, int32_t r, int16_t *dest, void (*attente)(void))
{
    uint32_t inc = increment(hertz(FUT_CAISSE, 0, a));
    int32_t sup = (int32_t)(inc * 0.6);
    int32_t env = UN_Q30, envc = UN_Q30, envp = UN_Q30, rp = constante(0.01);
    int32_t rc = decroissance(s * 0.5 > 0.04 ? s * 0.5 : 0.04);
    int32_t gb = (int32_t)(32768.0 * (0.25 + 0.75 * t / 127.0));
    int32_t gc = (int32_t)(32768.0 * (1.0 - 0.7 * t / 127.0));
    int32_t ah = coef_haut(1000.0), bl = coef_bas(8000.0);
    int32_t hp = 0, prec = 0, lp = 0;
    uint32_t ph = 0, hasard = 0x2545F491u;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;    // ±16384
        hp = mul15(hp + x - prec, ah);
        prec = x;
        lp += mul15(hp - lp, bl);
        int32_t corps = mul15(mul30(sinus(ph), envc), gc);
        int32_t bruit = mul15(mul30(lp, env), gb) * 2;
        dest[i] = (int16_t)borner((corps + bruit) >> 1, -32768, 32767);
        ph += inc + (uint32_t)mul30(sup, envp);
        envp = mul30(envp, rp);
        envc = mul30(envc, rc);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Clap : du bruit entre f/2 et 2 f, trois éclats à 10 ms d'écart (4 ms de
// constante de temps chacun), puis une traîne qui part avec le troisième
// et s'éteint avant la fin (T : son niveau).
static void clap(int a, int t, int n, double s, int16_t *dest, void (*attente)(void))
{
    double fc = hertz(FUT_CAISSE, 1, a);
    int32_t ah = coef_haut(fc * 0.5), bl = coef_bas(fc * 2.0);
    int32_t eclat = 0, re = constante(0.004);
    int32_t traine = 0, rt = decroissance(s > 0.05 ? s - 0.02 : 0.03);
    int32_t gt = (int32_t)(32768.0 * (0.3 + 0.7 * t / 127.0));
    int ecart = FREQ_ECH / 100;
    int32_t hp = 0, prec = 0, lp = 0;
    uint32_t hasard = 0xBB67AE85u;
    for (int i = 0; i < n; i++)
    {
        if (i == 0 || i == ecart || i == 2 * ecart)
            eclat = UN_Q30;
        if (i == 2 * ecart)
            traine = UN_Q30;
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;
        hp = mul15(hp + x - prec, ah);
        prec = x;
        lp += mul15(hp - lp, bl);
        int32_t v = mul30(lp, eclat) + mul15(mul30(lp, traine), gt);
        dest[i] = (int16_t)borner(v * 2, -32767, 32767);
        eclat = mul30(eclat, re);
        traine = mul30(traine, rt);
        ATTENDRE(i);
    }
}

// Rim : deux sinusoïdes (f et 2,3 f, la seconde s'éteint deux fois plus vite,
// T : son niveau) et un clic de 1 ms au-delà de 3 kHz.
static void rim(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    double f = hertz(FUT_CAISSE, 2, a);
    uint32_t i1 = increment(f), i2 = increment(f * 2.3), p1 = 0, p2 = 0;
    int32_t g2 = (int32_t)(32768.0 * t / 127.0);
    int32_t env = UN_Q30, env2 = UN_Q30, r2 = mul30(r, r);
    int32_t envc = UN_Q30, rc = constante(0.001), ah = coef_haut(3000.0), hp = 0, prec = 0;
    uint32_t hasard = 0x3C6EF372u;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;
        hp = mul15(hp + x - prec, ah);
        prec = x;
        int32_t v = mul30(sinus(p1), env) + mul15(mul30(sinus(p2), env2), g2) + mul30(hp, envc) * 2;
        dest[i] = (int16_t)borner(v >> 1, -32767, 32767);
        p1 += i1;
        p2 += i2;
        env = mul30(env, r);
        env2 = mul30(env2, r2);
        envc = mul30(envc, rc);
        ATTENDRE(i);
    }
}

// Grosse caisse claire : deux corps (f et 1,6 f) qui tombent de 30 % en 15 ms
// et durent 70 % du son, un bruit entre 1,5 et 6 kHz (T : sa part).
static void grosse(int a, int t, int n, double s, int32_t r, int16_t *dest, void (*attente)(void))
{
    double f = hertz(FUT_CAISSE, 3, a);
    uint32_t i1 = increment(f), i2 = increment(f * 1.6), p1 = 0, p2 = 0;
    int32_t s1 = (int32_t)(i1 * 0.3), s2 = (int32_t)(i2 * 0.3);
    int32_t env = UN_Q30, envc = UN_Q30, envp = UN_Q30, rp = constante(0.015);
    int32_t rc = decroissance(s * 0.7 > 0.05 ? s * 0.7 : 0.05);
    int32_t gb = (int32_t)(32768.0 * (0.2 + 0.7 * t / 127.0));
    int32_t gc = (int32_t)(32768.0 * (1.0 - 0.6 * t / 127.0));
    int32_t ah = coef_haut(1500.0), bl = coef_bas(6000.0);
    int32_t hp = 0, prec = 0, lp = 0;
    uint32_t hasard = 0xA54FF53Au;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 17;
        hp = mul15(hp + x - prec, ah);
        prec = x;
        lp += mul15(hp - lp, bl);
        int32_t corps = mul15(mul30((sinus(p1) + sinus(p2)) >> 1, envc), gc);
        int32_t bruit = mul15(mul30(lp, env), gb) * 2;
        dest[i] = (int16_t)borner((corps + bruit) >> 1, -32767, 32767);
        p1 += i1 + (uint32_t)mul30(s1, envp);
        p2 += i2 + (uint32_t)mul30(s2, envp);
        envp = mul30(envp, rp);
        envc = mul30(envc, rc);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Les six carrés aux rapports de la TR-808, montés ou descendus d'une octave
// au plus par l'Accord.
static const double METAL[6] = { 205.3, 304.4, 369.6, 522.7, 540.0, 800.0 };

static inline int32_t metal(uint32_t *phs, const uint32_t *incs)
{
    int32_t m = 0;
    for (int j = 0; j < 6; j++)
    {
        phs[j] += incs[j];
        m += (int32_t)phs[j] < 0 ? 5000 : -5000;
    }
    return m;
}

// Charley 808 : les carrés et du bruit (T : sa part), deux passe-haut à la
// coupure.
static void charley(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    double k = pow(2.0, (a - 64) / 64.0);
    uint32_t incs[6], phs[6] = { 0 };
    for (int j = 0; j < 6; j++)
        incs[j] = increment(METAL[j] * k);
    int32_t gm = (int32_t)(32768.0 * (1.0 - t / 127.0)), gn = (int32_t)(32768.0 * t / 127.0);
    int32_t ah = coef_haut(hertz(FUT_CHARLEY, 0, a));
    int32_t env = UN_Q30, h1 = 0, p1 = 0, h2 = 0, p2 = 0;
    uint32_t hasard = 0x9E3779B9u;
    for (int i = 0; i < n; i++)
    {
        int32_t m = metal(phs, incs);
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 16;    // ±32768
        int32_t src = mul15(m, gm) + mul15(x, gn);
        h1 = mul15(h1 + src - p1, ah);
        p1 = src;
        h2 = mul15(h2 + h1 - p2, ah);
        p2 = h1;
        dest[i] = (int16_t)borner(mul30(h2, env) >> 1, -32768, 32767);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Bruit : du bruit seul, deux passe-haut à la coupure, un passe-bas de 8 à
// 15 kHz (T : la brillance).
static void bruit(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    int32_t ah = coef_haut(hertz(FUT_CHARLEY, 1, a)), bl = coef_bas(8000.0 + 7000.0 * t / 127.0);
    int32_t env = UN_Q30, h1 = 0, p1 = 0, h2 = 0, p2 = 0, lp = 0;
    uint32_t hasard = 0x510E527Fu;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 16;
        h1 = mul15(h1 + x - p1, ah);
        p1 = x;
        h2 = mul15(h2 + h1 - p2, ah);
        p2 = h1;
        lp += mul15(h2 - lp, bl);
        dest[i] = (int16_t)borner(mul30(lp, env) >> 1, -32767, 32767);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Shaker : du bruit entre 0,7 f et 1,4 f, qui monte en 5 à 40 ms (T) avant de
// s'éteindre.
static void shaker(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    double fc = hertz(FUT_CHARLEY, 2, a);
    int32_t ah = coef_haut(fc * 0.7), bl = coef_bas(fc * 1.4);
    int na = (int)(FREQ_ECH * (0.005 + 0.035 * t / 127.0));
    if (na > n / 2)
        na = n / 2;
    int32_t env = UN_Q30, h1 = 0, p1 = 0, lp = 0;
    uint32_t hasard = 0x9B05688Cu;
    for (int i = 0; i < n; i++)
    {
        int32_t x = (int32_t)hasard_suivant(&hasard) >> 16;
        h1 = mul15(h1 + x - p1, ah);
        p1 = x;
        lp += mul15(h1 - lp, bl);
        int32_t v = mul30(lp, env);
        if (i < na)
            v = v * i / na;
        dest[i] = (int16_t)borner(v, -32767, 32767);
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

// Ride : les carrés derrière un seul passe-haut à 3,5 kHz (plus de corps),
// long, et une cloche (une sinusoïde à la fréquence de l'Accord, T : son
// niveau).
static void ride(int a, int t, int n, int32_t r, int16_t *dest, void (*attente)(void))
{
    double k = pow(2.0, (a - 64) / 64.0);
    uint32_t incs[6], phs[6] = { 0 };
    for (int j = 0; j < 6; j++)
        incs[j] = increment(METAL[j] * k);
    uint32_t ic = increment(hertz(FUT_CHARLEY, 3, a)), pc = 0;
    int32_t gc = (int32_t)(32768.0 * (0.15 + 0.6 * t / 127.0));
    int32_t ah = coef_haut(3500.0);
    int32_t env = UN_Q30, h1 = 0, p1 = 0;
    for (int i = 0; i < n; i++)
    {
        int32_t m = metal(phs, incs);
        h1 = mul15(h1 + m - p1, ah);
        p1 = m;
        int32_t v = mul30(h1, env) + mul15(mul30(sinus(pc), env), gc);
        dest[i] = (int16_t)borner(v >> 1, -32767, 32767);
        pc += ic;
        env = mul30(env, r);
        ATTENDRE(i);
    }
}

int batterie_calculer(int fut, int modele, const uint8_t son[NB_SONS_FUT], int16_t *dest, void (*attente)(void))
{
    fut = borner(fut, 0, NB_FUTS - 1);
    modele = borner(modele, 0, nb_modeles_fut(fut) - 1);
    int a = borner(son[SON_ACCORD], 0, 127), t = borner(son[SON_TIMBRE], 0, 127);
    double s = secondes(fut, modele, borner(son[SON_DECLIN], 0, 127));
    int n = borner((int)(s * FREQ_ECH), 64, BATTERIE_MAX);
    int32_t r = decroissance(s);
    const fab_recette_t *recette = fab_recette(fut, modele);
    if (recette)
    {
        // (son état tient sur la pile : un seul calcul à la fois, synthe_batterie)
        fabrique_t f;
        tanh_preparer();
        fab_commencer(&f, fut, recette, a, t, n, 0x9E3779B9u ^ (uint32_t)(recette->graine * 0x01000193 + fut * 0x00A4D3C7), T_SINUS, T_TANH, dest);
        while (!fab_avancer(&f, 1024))
            if (attente)
                attente();
    }
    else switch (fut * NB_MODELES_FUT + modele)
    {
        case FUT_KICK * NB_MODELES_FUT + 0:
        case FUT_KICK * NB_MODELES_FUT + 1:
        case FUT_KICK * NB_MODELES_FUT + 2:
        case FUT_KICK * NB_MODELES_FUT + 3: kick(modele, a, t, n, r, dest, attente); break;
        case FUT_KICK * NB_MODELES_FUT + 4: tek(false, a, t, n, dest, attente); break;
        case FUT_KICK * NB_MODELES_FUT + 5: tek(true, a, t, n, dest, attente); break;
        case FUT_CAISSE * NB_MODELES_FUT + 1: clap(a, t, n, s, dest, attente); break;
        case FUT_CAISSE * NB_MODELES_FUT + 2: rim(a, t, n, r, dest, attente); break;
        case FUT_CAISSE * NB_MODELES_FUT + 3: grosse(a, t, n, s, r, dest, attente); break;
        case FUT_CAISSE * NB_MODELES_FUT + 4: caisse_tek(a, t, n, dest, attente); break;
        case FUT_CHARLEY * NB_MODELES_FUT + 1: bruit(a, t, n, r, dest, attente); break;
        case FUT_CHARLEY * NB_MODELES_FUT + 2: shaker(a, t, n, r, dest, attente); break;
        case FUT_CHARLEY * NB_MODELES_FUT + 3: ride(a, t, n, r, dest, attente); break;
        case FUT_CHARLEY * NB_MODELES_FUT + 4: charley_tek(a, t, n, dest, attente); break;
        case FUT_CAISSE * NB_MODELES_FUT + 0: claire(a, t, n, s, r, dest, attente); break;
        default: charley(a, t, n, r, dest, attente); break;
    }

    // Tous à la même crête (au plus ×16), et les 64 dernières trames
    // s'éteignent en ligne droite : pas de clic à la fin.
    int32_t crete = 1;
    for (int i = 0; i < n; i++)
    {
        int32_t v = dest[i] < 0 ? -dest[i] : dest[i];
        if (v > crete)
            crete = v;
    }
    int32_t g = (int32_t)(((int64_t)BATTERIE_CRETE << 16) / crete);
    if (g > 16 << 16)
        g = 16 << 16;
    for (int i = 0; i < n; i++)
    {
        int32_t v = (int32_t)(((int64_t)dest[i] * g) >> 16);
        if (i >= n - 64)
            v = v * (n - i) / 64;
        dest[i] = (int16_t)borner(v, -32767, 32767);
    }
    if (attente)
        attente();
    return n;
}
