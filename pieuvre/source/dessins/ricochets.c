// RÉGLAGES, LECTURE : L'ÉCHO, un galet qui ricoche (`maquette/dessins-ds/ricochets.js`). Une note le lance ; chaque bond est une
// répétition. L'écart des bonds est le temps, leur nombre et leur hauteur le retour ; leur éclat la part de l'écho.
// v : le temps (ms), RETURN (0 à 127), les pistes qui envoient à l'écho (un bit chacune, la batterie le cinquième), LEVEL (0 à 127) ; dits : TIME (« 6/16 »),
// RETURN, -, LEVEL ; plus : un lecture_t (le tempo).
//
// La version haute définition de la maquette, sans la cachette ni la dérive : l'écho de la DS n'en a pas. La maquette compte le retour
// et la part de 0 à 100 ; la DS de 0 à 127 : à 50 et 70 comme elle, et 127 au bout.
#include "lecture.h"
#include "../trait/tampon.h"

#define EAU PT(34)
#define X0 PT(15)
#define TOUCHES_MAX 24

#define Q(a, b) pt(PT(a), PT(b))

// log2(x), en 1/256
static int log2_256(uint32_t x)
{
    const int n = 31 - __builtin_clz(x), m = (int)(x << (31 - n) >> 23 & 255);
    return n * 256 + m + ((89 * m * (256 - m)) >> 16);
}

// L'angle (en angle du crayon) d'un vecteur dont la composante en x est positive ou nulle
static int pente(int dx, int dy)
{
    const int a = absolu(dy);
    if (!a && !dx)
        return 0;
    const int z = a <= dx ? a * 256 / dx : dx * 256 / a;                         // 0 à 256
    int q = (8192 * z >> 8) + (2847 * z * (256 - z) >> 16);                     // atan(z / 256)
    if (a > dx)
        q = 16384 - q;
    return dy < 0 ? -q : q;
}

// Le rond d'une touche, en tampon : quoi, son rayon en quarts de point
static void un_rond(const vue_t *V, int x, int y, int gris, int quoi)
{
    pt_t *P = brouillon;
    const int rayon = quoi * PT(0.25), m = arc(P, x, y, rayon, maxi(PT(1), rayon / 3), 0, TOUR(1), 0);
    trait(V, P, m, gris);
}

// Le bond k : de la touche a à la b, de hauteur h ; u de 0 à 1024
typedef struct { int ax, bx, h; } bond_t;           // h : quatre fois sa flèche
static pt_t au(const bond_t *B, int u)
{
    return pt(B->ax + (B->bx - B->ax) * u / 1024, EAU - ((((B->h * u) >> 10) * (1024 - u)) >> 10));
}

void dessin_ricochets(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const lecture_t *L = E->plus;
    const int ms = maxi(E->v[0], 40), actif = E->actif, tempo = L ? maxi(L->tempo, 1) : 140;
    const bool libre = actif < 0, joue = L && L->joue;
    // le retour et la part, comme la maquette les voit
    const int r = E->v[1] <= 50 ? E->v[1] : 50 + (E->v[1] - 50) * 50 / 77, f = mini(r, 100) * 256 / 100;
    const int part = E->v[3] <= 70 ? E->v[3] : 70 + (E->v[3] - 70) * 30 / 57, mix = mel(PART(0.28), 256, mini(part, 100) * 256 / 100);
    // où en est le galet, en bonds (1/256) ; -1 : aucune note ne l'a lancé
    int temps;
    if (!joue)
        temps = (int)(PAS(8.2) * 15000 / (140 * ms));
    else
    {
        int32_t age = JAMAIS;
        for (int t = 0; t < 4; t++)
            if (E->v[2] >> t & 1 && M->note[t].age < age)
                age = M->note[t].age;
        for (int f_ = 0; f_ < 3 && E->v[2] >> 4 & 1; f_++)
            age = M->coup[f_].age < age ? M->coup[f_].age : age;
        temps = age >= JAMAIS ? -1 : (int)(age * 15000 / (tempo * ms));
    }

    // les touches : la première est la note, les autres ses répétitions
    const int k_log = log2_256((uint32_t)ms) * 256 / 3063, l = PT(11) + PT(33) * k_log / 256 * k_log / 256;
    int tx[TOUCHES_MAX], nb = 1, puiss = 4096;                                  // puiss : f à la puissance k - 1, sur 4096
    tx[0] = X0;
    for (int k = 1; k < TOUCHES_MAX && (k == 1 || puiss > 369) && tx[k - 1] < PT(132); k++, puiss = puiss * f >> 8)
    {
        tx[k] = X0 + k * l;
        nb = k + 1;
    }

    // l'eau : une ligne qui s'interrompt autour des touches
    pt_t *P = brouillon;
    const int eau = libre ? GRIS(5) : GRIS(3);
    for (int k = 0, de = 0; k <= nb; k++)
    {
        const int a = k < nb ? tx[k] - PT(7) : PT(127);
        if (a > de && de < PT(127))
        {
            P[0] = pt(de, EAU);
            P[1] = pt(mini(a, PT(127)), EAU);
            trait(V, P, 2, eau);
        }
        de = k < nb ? tx[k] + PT(7) : de;
    }
    // l'arrivée, puis un arc par répétition : ceux qu'il a faits sont clairs
    for (int i = 0; i <= 12; i++)
    {
        const int u = i * 256 / 12, w = (159 * u + 97 * u * u / 256) >> 8;
        P[i] = pt(mel(PT(-1), X0, u), mel(PT(7), EAU, w));
    }
    trait_degrade(V, P, 13, libre ? GRIS(3) : GRIS(1.35), libre ? GRIS(11) : GRIS(4.95));
    bond_t galet = { 0, 0, 0 };
    int k_galet = temps >= 0 ? temps >> 8 : -1, fk = 256;
    for (int k = 0; k < nb - 1; k++, fk = fk * f >> 8)
    {
        // la hauteur : 27 × (0,75 + 0,25 f) × f^k, et pour le premier 7 × (1 - f) de plus
        bond_t b = { tx[k], tx[k + 1], PT(27) * (PART(0.75) + f / 4) / 256 * (f ? fk : 0) / 256 + (k ? 0 : PT(7) * (256 - f) / 256) };
        b.h *= 4;
        if (k == k_galet)
            galet = b;
        const int n = mel(GRIS(13), GRIS(8), mini(k * 256 / 7, 256)) * mix >> 8;
        const int fait = temps < 0 ? 0 : borne(temps - (k << 8), 0, 256) * 4, ombre = maxi(GRIS(3), n * PART(0.42) >> 8);
        const int m = borne((b.bx - b.ax) / PT(1.7), 8, 20);
        int i = 0, j = 0;
        if (fait > 0)
        {
            for (; i <= m && i * 1024 / m < fait; i++)
                P[j++] = au(&b, i * 1024 / m);
            P[j++] = au(&b, fait);
            trait(V, P, j, n);
            j = 0;
        }
        if (fait < 1024)
        {
            P[j++] = au(&b, fait);
            for (; i <= m; i++)
                if (i * 1024 / m > fait)
                    P[j++] = au(&b, i * 1024 / m);
            trait(V, P, j, ombre);
        }
        if (k % 4 == 3)
            souffler();
    }
    // un rond à chaque touche, qui s'ouvre quand il passe
    for (int k = 0; k < nb; k++)
    {
        const int a = temps < 0 ? -256 : temps - (k << 8);
        const int rayon = a < 0 ? PT(3) : mini(PT(6), PT(3) + a);                 // 3 points, puis 4 de plus par bond
        const int n = (k ? mix : 256) * (a < 0 ? GRIS(5) : mel(GRIS(15), GRIS(7), mini(a / 2, 256))) >> 8;
        if (tx[k] - rayon > PT(128))
            break;
        tampon(V, un_rond, (rayon + PT(0.125)) / PT(0.25), tx[k], EAU, maxi(GRIS(3), n), (boite_t){ PT(-7), PT(-3), PT(7), PT(3) });
    }
    // le galet, penché dans le sens de son vol
    if (k_galet >= 0 && k_galet < nb - 1)
    {
        const int u = (temps & 255) * 4;
        const pt_t ici = au(&galet, u), av = au(&galet, maxi(0, u - 20)), ap = au(&galet, mini(1024, u + 20));
        const int rot = pente(ap.x - av.x, ap.y - av.y) * PART(0.45) >> 8;
        const int m = arc(P, ici.x, ici.y - PT(0.4), PT(3), PT(1.7), 0, TOUR(1), rot);
        cacher(V, P, m);
        trait_epais(V, P, m, GRIS(15) * maxi(mix, PART(0.5)) >> 8, PART(1.15));
    }

    // un bond trop haut passe derrière le nom
    static const pt_t NOM[4] = { { PT(82), PT(-1) }, { PT(128), PT(-1) }, { PT(128), PT(16) }, { PT(82), PT(16) } };
    cacher(V, NOM, 4);
    texte_a_droite(V, 3, PT(126), PT(1), "ECHO", libre ? GRIS(15) : GRIS(6));
    static const char *const NOMS[4] = { "TIME", "RETURN", "", "LEVEL" };
    char t[8];
    for (int i = 0; i < 4; i++)
    {
        if (i == 2)
            continue;
        texte_au_centre(V, 0, PT(16 + i * 32), PT(44), NOMS[i], gris_mot(actif, i));
        texte_au_centre(V, 3, PT(16 + i * 32), PT(51), dit(E, i, t), gris_nombre(actif, i));
    }
    }
