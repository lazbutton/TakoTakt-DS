// La prise (voir prise.h) : la capture en direct, puis le traitement.
//
// En entiers là où passe chaque échantillon ; quelques flottants par fenêtre
// pour la note et la boucle (l'ARM9 les calcule par logiciel : une centaine
// de cycles chacun).

#include <math.h>
#include <stdlib.h>
#include <string.h>
#include "prise.h"

// Les boucles chaudes en ARM sur la DS (le reste est en Thumb).
#ifdef ARM9
#define EN_ARM __attribute__((target("arm"), noinline))
#else
#define EN_ARM
#endif

static inline int32_t borner(int32_t v, int32_t bas, int32_t haut) { return v < bas ? bas : v > haut ? haut : v; }
static inline uint32_t umin(uint32_t a, uint32_t b) { return a < b ? a : b; }
static inline uint32_t umax(uint32_t a, uint32_t b) { return a > b ? a : b; }
static inline int32_t absolu(int32_t v) { return v < 0 ? -v : v; }

// ---------------------------------------------------------------------------
// La fréquence et la longueur (voir prise.h) : celles de la machine. Les
// fenêtres de ce fichier sont écrites en trames de la DS et multipliées par
// fois() : 1, ou 2 à 32 kHz. Le temps qu'elles durent est le même.

bool labo_est_forte(void);      // moteur/moteur.h, que l'essai du micro (labo/arm7/essai) n'a pas

static inline uint32_t fois(void) { return labo_est_forte() ? 2 : 1; }

uint32_t prise_freq(void) { return PRISE_FREQ * fois(); }
uint32_t prise_secondes_max(void) { return labo_est_forte() ? 60 : PRISE_SECONDES; }
uint32_t prise_avant(void) { return prise_freq() / 4; }
uint32_t prise_trames_max(void) { return prise_secondes_max() * prise_freq() + prise_avant(); }
_Static_assert(PRISE_AVANT == PRISE_FREQ / 4 && PRISE_TRAMES_PLACE >= PRISE_TRAMES_MAX, "les tables tiennent la DS");

// ---------------------------------------------------------------------------
// D'une fréquence à l'autre : un filtre demi-bande de 63 points (un sinus
// cardinal sous une fenêtre de Kaiser), droit jusqu'à 7 kHz, −70 dB à 9,4. Un
// point sur deux y est nul, et celui du milieu vaut la moitié : les trames de la
// prise passent telles quelles d'une fréquence à l'autre. En Q14, la somme des
// deux côtés vaut un ; au pire, seize paires tiennent en 32 bits.

#define DEMI_BANDE 16
static const int16_t DEMI[DEMI_BANDE] = { 10398, -3379, 1927, -1274, 893, -640, 460, -328,
                                          230,   -157,  103,  -65,   39,  -21,  10,  -4 };

static inline int32_t trame_ou_rien(const int16_t *x, int32_t nb, int32_t i) { return i >= 0 && i < nb ? x[i] : 0; }

EN_ARM void prise_doubler(const int16_t *x, uint32_t nb, uint32_t de, uint32_t a, int16_t *sortie)
{
    for (uint32_t k = de; k < a; k++)
    {
        int32_t i = (int32_t)(k >> 1), s = 8192;
        if (!(k & 1))
        {
            *sortie++ = (int16_t)trame_ou_rien(x, (int32_t)nb, i);
            continue;
        }
        for (int32_t j = 0; j < DEMI_BANDE; j++)
            s += DEMI[j] * (trame_ou_rien(x, (int32_t)nb, i - j) + trame_ou_rien(x, (int32_t)nb, i + 1 + j));
        *sortie++ = (int16_t)borner(s >> 14, -32768, 32767);
    }
}

// La trame i, et ce qui l'entoure à un, trois, cinq… trames.
static inline int32_t sous_7k(const int16_t *x, int32_t nb, int32_t i)
{
    int32_t s = 16384 + 16384 * trame_ou_rien(x, nb, i);
    if (i >= 2 * DEMI_BANDE && i < nb - 2 * DEMI_BANDE)
        for (int32_t j = 0; j < DEMI_BANDE; j++)
            s += DEMI[j] * (x[i - 1 - 2 * j] + x[i + 1 + 2 * j]);
    else
        for (int32_t j = 0; j < DEMI_BANDE; j++)
            s += DEMI[j] * (trame_ou_rien(x, nb, i - 1 - 2 * j) + trame_ou_rien(x, nb, i + 1 + 2 * j));
    return borner(s >> 15, -32768, 32767);
}

EN_ARM void prise_reduire(const int16_t *x, uint32_t nb, uint32_t de, uint32_t a, int16_t *sortie)
{
    for (uint32_t k = de; k < a; k++)
        *sortie++ = (int16_t)sous_7k(x, (int32_t)nb, (int32_t)(2 * k));
}

// ---------------------------------------------------------------------------
// La composante continue
//
// Le micro de la DS n'a pas son zéro au milieu du convertisseur, et ce zéro
// glisse (une seconde après l'allumage, à chaque changement de gain). Un
// passe-haut du premier ordre à 20 Hz le suit et le retire. acc : ce zéro,
// en Q14 ; suivi : de combien il va vers la trame, moitié moins à 32 kHz.

static inline int32_t suivi_du_continu(void) { return 128 / (int32_t)fois(); }

static inline int32_t sans_continu(int32_t *acc, int32_t x, int32_t suivi)
{
    int32_t y = x - (*acc >> 14);
    *acc += y * suivi;
    return y;
}

// Son point de départ : le milieu (la médiane) des 125 premières
// millisecondes. Une moyenne s'y laisserait prendre par le bruit du doigt.
static int32_t continu_depart(const int16_t *x, uint32_t nb)
{
    uint32_t n = umin(nb, 2048 * fois());
    int32_t bas = -32768, haut = 32767;
    while (n && bas < haut)
    {
        int32_t m = (bas + haut) >> 1;
        uint32_t sous = 0;
        for (uint32_t i = 0; i < n; i++)
            sous += x[i] <= m;
        if (sous * 2 > n)
            haut = m;
        else
            bas = m + 1;
    }
    return n ? bas * 16384 : 0;
}

// Les deux bouts du convertisseur : 12 bits décalés en 16 sur la DS (−32768 à
// 32752), 16 bits sur une DSi. À moins d'un pas du bout, il écrête.
#define PLAFOND 32752

// ---------------------------------------------------------------------------
// La capture

#define PAS           (64 * fois())        // trames d'une mesure du niveau (3,9 ms)
#define PRET          (prise_freq() / 2)   // le micro met une demi-seconde à se poser
#define CREUX         (prise_freq() / 10)  // d'où son souffle se cherche pourtant
#define SOURDE        (prise_freq() / 5)   // le bruit du doigt qui vient d'armer
#define DECLENCHE     4                    // le premier son : quatre fois le souffle (12 dB)
#define DECLENCHE_MIN 330                  // et au moins −40 dB
#define PAS_ECRETE    128                  // une demi-seconde

void capture_ouvrir(capture_t *c)
{
    memset(c, 0, sizeof *c);
    c->etat = CAPTURE_ECOUTE;
    c->souffle = c->creux = 32767;
}

void capture_rouvrir(capture_t *c)
{
    int souffle = c->souffle;
    capture_ouvrir(c);
    if (souffle)                // 0 : jamais ouvert
        c->souffle = souffle;
}

void capture_gain(capture_t *c, int crans)
{
    for (; crans > 0; crans--)
        c->souffle = c->souffle > 16383 ? 32767 : c->souffle * 2;
    for (; crans < 0; crans++)
        c->souffle = c->souffle == 32767 ? 32767 : (c->souffle + 1) / 2;
}

static void trait(uint8_t *barre, int crete)
{
    int v = borner(crete >> 7, 0, 255);
    if (v > *barre)
        *barre = v;
}

// Le trait de l'onde qui porte la trame i de la prise.
static int trait_de(const capture_t *c, uint32_t i) { return umin(i * CAPTURE_BARRES / c->max, CAPTURE_BARRES - 1); }

static void avant_ranger(capture_t *c, const int16_t *x, uint32_t nb)
{
    const uint32_t place = prise_avant();
    for (uint32_t i = 0; i < nb; i++)
    {
        c->avant[c->avant_tete] = x[i];
        if (++c->avant_tete >= place)
            c->avant_tete = 0;
    }
    c->avant_nb = umin(c->avant_nb + nb, place);
}

// Le premier son est là : la prise commence un quart de seconde plus tôt.
static void declencher(capture_t *c)
{
    const uint32_t place = prise_avant();
    uint32_t i = (c->avant_tete + place - c->avant_nb) % place;
    c->max = c->trames + c->avant_nb;
    for (uint32_t k = 0; k < c->avant_nb; k++)
    {
        c->pcm[k] = c->avant[i];
        trait(&c->barres[trait_de(c, k)], absolu(c->avant[i] - (c->continu >> 14)));
        if (++i == place)
            i = 0;
    }
    c->nb = c->avant_nb;
    c->etat = CAPTURE_PREND;
}

static void pas_fini(capture_t *c)
{
    int crete = borner(c->crete_pas, 0, 32767);
    c->crete_pas = 0;
    c->dans_pas = 0;
    const uint32_t pas = PAS, pret = PRET;
    c->ouverte += pas;
    c->sourde -= umin(c->sourde, pas);
    if (c->reste_ecrete)
        c->reste_ecrete--;
    c->ecrete = c->reste_ecrete > 0;

    // Le niveau monte d'un coup et retombe de 35 dB par seconde.
    c->crete -= (c->crete >> 6) + (c->crete > 0);
    if (crete > c->crete)
        c->crete = crete;

    // Le souffle : les creux du niveau. Il descend vite et remonte de moitié
    // par seconde et demie : une voix qui dure ne le fait pas monter trop.
    // Pendant que le micro se pose, seul son creux se retient (sans le zéro d'un
    // convertisseur qui ne parle pas encore) : une voix qui commence là n'est pas
    // prise pour le souffle.
    if (c->ouverte <= pret)
    {
        if (c->ouverte > CREUX && crete && crete < c->creux)
            c->creux = crete;
        if (c->ouverte + pas > pret && c->creux < c->souffle)
            c->souffle = c->creux;
    }
    else
    {
        if (crete < c->souffle)
            c->souffle -= (c->souffle - crete + 3) / 4;
        else
            c->souffle = borner(c->souffle + (c->souffle >> 10) + 1, 0, 32767);
    }

    // L'onde des deux dernières secondes : un trait par soixantième.
    if (crete > c->crete_barre)
        c->crete_barre = crete;
    if (++c->pas_barre == 4)
    {
        c->ecoute[c->ecoute_tete] = 0;
        trait(&c->ecoute[c->ecoute_tete], c->crete_barre);
        if (++c->ecoute_tete == CAPTURE_BARRES)
            c->ecoute_tete = 0;
        c->crete_barre = 0;
        c->pas_barre = 0;
    }

    if (c->etat == CAPTURE_PREND && c->nb)
        trait(&c->barres[trait_de(c, c->nb - 1)], crete);
    if (c->etat == CAPTURE_ATTEND)
    {
        // Un claquement du micro qui se pose ne se distingue pas d'un coup :
        // rien ne part avant. Un son qui dure encore part alors, avec le quart de
        // seconde d'avant : il n'y manque rien.
        if (c->sourde)
            c->avant_nb = 0;
        else if (c->ouverte > pret && crete > DECLENCHE_MIN && crete > c->souffle * DECLENCHE)
            declencher(c);
    }
}

void capture_bloc(capture_t *c, const int16_t *x, uint32_t nb)
{
    if (!c->ouverte && !c->dans_pas && nb)
        c->continu = continu_depart(x, nb);
    const uint32_t pas = PAS;
    const int32_t suivi = suivi_du_continu();
    while (nb)
    {
        uint32_t n = umin(nb, pas - (uint32_t)c->dans_pas);
        int crete = c->crete_pas;
        for (uint32_t i = 0; i < n; i++)
        {
            int32_t v = absolu(sans_continu(&c->continu, x[i], suivi));
            if (v > crete)
                crete = v;
            if (x[i] >= PLAFOND || x[i] <= -PLAFOND)
                c->reste_ecrete = PAS_ECRETE;
        }
        c->crete_pas = crete;

        if (c->etat == CAPTURE_PREND)
        {
            uint32_t k = umin(n, c->max - c->nb);
            memcpy(c->pcm + c->nb, x, k * sizeof *x);
            c->nb += k;
        }
        else if (c->etat == CAPTURE_ATTEND)
        {
            avant_ranger(c, x, n);
        }

        c->dans_pas += n;
        x += n;
        nb -= n;
        if ((uint32_t)c->dans_pas >= pas)
            pas_fini(c);
        if (c->etat == CAPTURE_PREND && c->nb == c->max)
            c->etat = CAPTURE_FINIE;
    }
}

void capture_prendre(capture_t *c, int16_t *pcm, uint32_t trames, depart_t depart)
{
    c->pcm = pcm;
    c->nb = 0;
    c->trames = borner(trames, 1, prise_secondes_max() * prise_freq());
    c->max = c->trames;
    c->depart = depart;
    memset(c->barres, 0, sizeof c->barres);
    c->avant_nb = 0;
    c->sourde = SOURDE;
    c->etat = depart == DEPART_SON ? CAPTURE_ATTEND : CAPTURE_PREND;
}

bool capture_prete(const capture_t *c)
{
    return c->ouverte > PRET;
}

void capture_arreter(capture_t *c)
{
    if (c->etat == CAPTURE_PREND && c->nb)
        c->etat = CAPTURE_FINIE;
    else if (c->etat != CAPTURE_FINIE)
        c->etat = CAPTURE_ECOUTE;
}

int prise_db(int crete)
{
    if (crete < 1)
        return -90;
    return borner((int)lroundf(20.0f * log10f((float)crete / 32768.0f)), -90, 0);
}

// ---------------------------------------------------------------------------
// Le traitement : la mesure
//
// Un passage sur la prise brute compte, toutes les 3,9 ms (un grain : 64
// trames, 128 à 32 kHz), sa force (la moyenne de |y|) et sa crête, sans le
// continu ; un second (monter) la réécrit. Le travail d'une prise à la fois :
// ces tables ne sont pas dans prise_t.

#ifdef ARM9
#define NB_GRAINS (PRISE_TRAMES_PLACE / 64 + 1)
#else
#define NB_GRAINS (PRISE_TRAMES_PLACE / 128 + 1)
#endif
// Les trames d'un grain, en puissance de deux.
static inline int bits_du_grain(void) { return fois() == 2 ? 7 : 6; }

static struct
{
    uint16_t force[NB_GRAINS], crete[NB_GRAINS];
    int nb;             // grains
    int32_t depart;     // le continu au début
} M;

EN_ARM static void mesurer_grains(const int16_t *x, uint32_t nb, int32_t acc, int bits, int32_t suivi)
{
    uint32_t i = 0;
    for (int g = 0; g < M.nb; g++)
    {
        uint32_t a = umin(i + (1u << bits), nb), s = 0;
        int32_t crete = 0;
        for (; i < a; i++)
        {
            int32_t v = absolu(sans_continu(&acc, x[i], suivi));
            s += v;
            if (v > crete)
                crete = v;
        }
        M.force[g] = umin(s >> bits, 65535);
        M.crete[g] = umin(crete, 65535);
    }
}

// L'écrêtage. Au bout du convertisseur, deux trames de suite suffisent (une
// seule n'a rien coupé) ; toute la prise en porte les marques. Mais l'ampli du
// micro peut saturer avant lui : des sommets plats, quatre trames de suite à
// deux pas près de l'extrême de ce qu'on garde. Un son grave a aussi des
// sommets presque plats, mais il y entre et en sort en douceur : deux trames
// plus loin, il n'est descendu que comme une parabole. Coupé, il tombe d'un
// coup, au moins trois fois plus bas. (Des trames de la DS : le double à 32 kHz.)
#define PLAT       4
#define PLAT_ECART 32
#define PLAT_FORCE 12000

static void marquer(prise_t *p, uint32_t de, uint32_t a)
{
    for (; de < a; de++)
        p->ecretees[de / PRISE_TRANCHE]++;
}

EN_ARM static void marquer_le_bout(prise_t *p)
{
    const int16_t *x = p->pcm;
    uint32_t n = 0;
    int cote = 0;
    for (uint32_t i = 0; i < p->nb; i++)
    {
        int ici = x[i] >= PLAFOND ? 1 : x[i] <= -PLAFOND ? -1 : 0;
        if (ici == cote)
        {
            n++;
            continue;
        }
        if (cote && n >= 2)
            marquer(p, i - n, i);
        cote = ici;
        n = 1;
    }
    if (cote && n >= 2)
        marquer(p, p->nb - n, p->nb);
}

// signe : 1, les sommets ; −1, les creux.
EN_ARM static void marquer_les_plats(prise_t *p, int32_t zero, int signe)
{
    const int16_t *x = p->pcm;
    int32_t haut = -32768;
    for (uint32_t i = p->debut; i < p->fin; i++)
        if (x[i] * signe > haut)
            haut = x[i] * signe;
    if (haut >= PLAFOND || haut - zero * signe < PLAT_FORCE)
        return;
    const uint32_t k = fois();
    int32_t n = 0, plat = PLAT * (int32_t)k;
    for (uint32_t i = p->debut; i <= p->fin; i++)
    {
        if (i < p->fin && x[i] * signe >= haut - PLAT_ECART)
        {
            n++;
            continue;
        }
        if (n >= plat)
        {
            int32_t chute = 0;
            if (i - n >= p->debut + 2 * k)
                chute = haut - x[i - n - 2 * k] * signe;
            if (i + 2 * k - 1 < p->fin && haut - x[i + 2 * k - 1] * signe > chute)
                chute = haut - x[i + 2 * k - 1] * signe;
            // (Au-delà d'un seizième de seconde, c'est plat sans calcul ; en deçà, 64 bits :
            // une chute de 65 535 y ferait déborder 32.)
            if (n >= 1024 * (int32_t)k || (int64_t)chute * n * n >= 3 * PLAT_ECART * (n + 4 * (int32_t)k) * (n + 4 * (int32_t)k))
                marquer(p, i - n, i);
        }
        n = 0;
    }
}

uint32_t prise_ecretees(const prise_t *p, uint32_t de, uint32_t a)
{
    a = umin(a, p->nb);
    if (a <= de)
        return 0;
    uint32_t n = 0;
    for (uint32_t t = de / PRISE_TRANCHE; t <= (a - 1) / PRISE_TRANCHE; t++)
        n += p->ecretees[t];
    return n;
}

void prise_barres(const int16_t *pcm, uint32_t nb, uint8_t *barres, int nb_barres)
{
    for (int b = 0; b < nb_barres; b++)
    {
        uint32_t i = (uint64_t)nb * b / nb_barres, a = (uint64_t)nb * (b + 1) / nb_barres;
        barres[b] = 0;
        for (; i < a; i++)
            trait(&barres[b], absolu(pcm[i]));
    }
}

// ---------------------------------------------------------------------------
// Le silence des deux bouts
//
// Le souffle est la force que dépassent neuf grains sur dix ; un grain sonne
// au double. Bornes : jamais sous −42 dB du plus fort (une prise sans aucun
// souffle garderait des poussières), jamais au-dessus de −22 dB (une prise
// sans silence n'a pas de souffle : c'est la voix qu'on mesurerait).

#define MUETTE     150      // en dessous, et sans rien qui dépasse : une prise vide (−47 dB)
#define TROU       8        // grains de silence qui séparent deux sons (31 ms)
#define TAPE       16       // le bruit du doigt sur l'écran ou sur A : au plus 62 ms,
#define TAPE_DEBUT 38       // dans les 150 premières millisecondes,
#define TAPE_FIN   16       // ou les 60 dernières,
#define SON        25       // et un vrai son à côté (100 ms)
#define MARGE      (48 * fois())    // trames gardées de part et d'autre (3 ms) : l'attaque

// La valeur que n'atteignent pas « pour cent » valeurs sur cent.
static int centile(const uint16_t *v, int n, int pour_cent)
{
    int bas = 0, haut = 65535, rang = n * pour_cent / 100;
    while (bas < haut)
    {
        int m = (bas + haut) / 2, sous = 0;
        for (int i = 0; i < n; i++)
            sous += v[i] <= m;
        if (sous > rang)
            haut = m;
        else
            bas = m + 1;
    }
    return bas;
}

// Le prochain grain qui sonne, de g vers sens ; −1 : aucun.
static int grain_suivant(int g, int sens, int seuil)
{
    for (; g >= 0 && g < M.nb; g += sens)
        if (M.force[g] > seuil)
            return g;
    return -1;
}

// Le bout du son qui commence en g, en passant les trous courts.
static int bout_du_son(int g, int sens, int seuil)
{
    int bout = g;
    for (int trou = 0; g >= 0 && g < M.nb && trou < TROU; g += sens)
    {
        if (M.force[g] > seuil)
        {
            bout = g;
            trou = 0;
        }
        else
            trou++;
    }
    return bout;
}

// Un son bref au bord, séparé d'un vrai son : le bruit du doigt. Rend le
// bord de ce qui suit, ou g s'il n'y a rien à écarter.
static int sans_tape(int g, int sens, int bord, int seuil)
{
    int bout = bout_du_son(g, sens, seuil);
    int du_bord = sens > 0 ? g : M.nb - 1 - g;
    if (absolu(bout - g) >= TAPE || du_bord >= bord)
        return g;
    int suite = grain_suivant(bout + sens, sens, seuil), sonnent = 0;
    if (suite < 0)
        return g;
    for (int i = suite; i >= 0 && i < M.nb; i += sens)
        sonnent += M.force[i] > seuil;
    return sonnent >= SON ? suite : g;
}

static void couper(prise_t *p)
{
    p->debut = 0;
    p->fin = p->nb;
    int fort = 0;
    for (int g = 0; g < M.nb; g++)
        if (M.force[g] > fort)
            fort = M.force[g];
    int souffle = centile(M.force, M.nb, 10);
    if (fort < souffle * 3)
    {
        // Rien ne dépasse : du souffle, ou un son sans silence.
        p->vide = fort < MUETTE;
        return;
    }
    if (fort < 16)
    {
        p->vide = true;
        return;
    }

    int seuil = borner(souffle * 2, fort / 128, fort / 12);
    int premier = grain_suivant(0, 1, seuil), dernier = grain_suivant(M.nb - 1, -1, seuil);
    if (p->depart == DEPART_TENU)
        premier = sans_tape(premier, 1, TAPE_DEBUT, seuil);
    dernier = sans_tape(dernier, -1, TAPE_FIN, seuil);
    if (dernier < premier)
        return;
    const int bits = bits_du_grain();
    const uint32_t marge = MARGE, de = (uint32_t)premier << bits;
    p->debut = de > marge ? de - marge : 0;
    p->fin = umin(((uint32_t)(dernier + 1) << bits) + marge, p->nb);
}

// ---------------------------------------------------------------------------
// Le niveau

#define PLEIN    32440       // −0,1 dB
#define GAIN_MAX 64          // 36 dB : au-delà, on ne remonterait que du souffle

EN_ARM static void monter(int16_t *x, uint32_t nb, int32_t acc, int32_t gain, int32_t suivi)
{
    for (uint32_t i = 0; i < nb; i++)
    {
        int32_t y = borner(sans_continu(&acc, x[i], suivi), -60000, 60000);
        x[i] = borner((y * gain + 256) >> 9, -32767, 32767);
    }
}

// Un bord sur un passage par zéro, au plus une milliseconde plus loin.
static uint32_t vers_zero(const prise_t *p, uint32_t i, int sens)
{
    const int ms = (int)(prise_freq() / 1000);
    for (int k = 0; k < ms && i > 0 && i < p->nb; k++, i += sens)
        if (p->pcm[i] == 0 || (p->pcm[i - 1] ^ p->pcm[i]) < 0)
            return i;
    return i;
}

static void remonter(prise_t *p)
{
    int crete = 0;
    const int bits = bits_du_grain();
    for (uint32_t g = p->debut >> bits; g < umin((p->fin + (1u << bits) - 1) >> bits, M.nb); g++)
        if (M.crete[g] > crete)
            crete = M.crete[g];
    p->crete = umin(crete, 32768);
    p->gain_q9 = p->vide || !crete ? 512 : borner(PLEIN * 512 / crete, 1, GAIN_MAX * 512);
    monter(p->pcm, p->nb, M.depart, p->gain_q9, suivi_du_continu());
    if (p->debut)
        p->debut = vers_zero(p, p->debut, -1);
    if (p->fin < p->nb)
        p->fin = vers_zero(p, p->fin, 1);
    p->nb_ecretees = prise_ecretees(p, p->debut, p->fin);
    p->trop_forte = p->nb_ecretees >= prise_freq() / 1000;
}

// ---------------------------------------------------------------------------
// La note
//
// Sur douze fenêtres au plus (62 ms, étalées sur ce qu'on garde), la
// ressemblance du son avec lui-même décalé (l'autocorrélation normée de
// McLeod : 1 quand il se répète). Le premier décalage où elle remonte presque
// à son plus haut est la période ; les suivants, deux, quatre, huit périodes
// plus loin, la précisent d'autant. Il y a une note si les fenêtres qui
// sonnent s'accordent.
//
// Les fenêtres se lisent à 16 kHz sur toutes les machines : à 32, une trame sur
// deux, sous un passe-bas (droit jusqu'à 5 kHz, −60 dB à 7,4 : plus haut, une
// harmonique tomberait entre deux retards et ferait croire à l'octave du
// dessous). La recherche est donc la même, aussi juste, et une voix a la même
// note des deux côtés.

#define FENETRE     1024
#define RETARD_MAX  330         // 50 Hz
#define PERIODE_MIN 3.8f        // 4 300 Hz
#define NB_FENETRES 12
#define CLARTE      0.6f        // en dessous : du bruit
#define ACCORD      70.0f       // centièmes : un vibrato y tient, une phrase parlée non

static struct
{
    int nb;                         // fenêtres
    uint32_t de, a, ecart;          // la première, le bout, et l'écart de l'une à la suivante (Q8)
    float hauteur[NB_FENETRES];     // en centièmes depuis la note 0 ; négatif : du bruit
    int force[NB_FENETRES];
    int16_t w[FENETRE + RETARD_MAX + 2];
    float n[RETARD_MAX + 2];
} N;

static void note_commencer(uint32_t de, uint32_t a)
{
    const uint32_t k = fois(), long_fenetre = (FENETRE + RETARD_MAX + 2) * k;
    uint32_t reste = a > de ? a - de : 0;
    N.nb = 0;
    if (reste < long_fenetre)
        return;
    reste -= long_fenetre;
    N.nb = umin(1 + reste / (FENETRE / 2 * k), NB_FENETRES);
    N.de = de;
    N.a = a;
    N.ecart = N.nb > 1 ? (reste << 8) / (N.nb - 1) : 0;
}

EN_ARM static int32_t produit(const int16_t *x, const int16_t *y, int n, int pas)
{
    int32_t s = 0;
    for (int i = 0; i < n; i += pas)
        s += x[i] * y[i];
    return s;
}

// Le sommet d'une parabole par trois points : son écart au point du milieu.
static float sommet(float a, float b, float c)
{
    float d = a - 2.0f * b + c;
    return d < 0.0f ? 0.5f * (a - c) / d : 0.0f;
}

// Et sa hauteur : une période courte tombe entre deux retards.
static float hauteur_du_sommet(float a, float b, float c) { return b - 0.25f * (a - c) * sommet(a, b, c); }

// La ressemblance entre deux retards entiers (un sinus cardinal sur huit).
static float entre_retards(float t)
{
    int i = (int)t;
    float f = t - i;
    if (f < 0.001f)
        return N.n[i];
    float s = 0.0f, onde = sinf((float)M_PI * f) / (float)M_PI;
    for (int j = -3; j <= 4; j++)
    {
        float d = f - j, fenetre = 1.0f - d * d / 16.0f;
        s += N.n[i + j] * (j & 1 ? -onde : onde) / d * fenetre * fenetre;
    }
    return s;
}

// Une période de quelques trames tombe entre deux retards, et la recherche a pu
// s'arrêter à son double ou à son triple. Son m-ième est la vraie période si
// le son se répète aussi à ses multiples.
static float plus_courte(float periode, float haut)
{
    for (int m = 5; m > 1; m--)
    {
        float vraie = periode / m, somme = 0.0f;
        int vus = 0;
        if (vraie < PERIODE_MIN)
            continue;
        for (int k = 1; k < 8; k++)
        {
            if (k % m == 0)
                continue;
            somme += entre_retards(k * vraie);
            vus++;
        }
        if (somme > 0.85f * haut * vus)
            return vraie;
    }
    return periode;
}

// La période de N.w, en trames ; 0 : du bruit.
static float periode_de(void)
{
    const int16_t *w = N.w;
    float *n = N.n;
    // Une trame sur deux : la même ressemblance pour la moitié du prix. Les
    // retards pairs et impairs glissent chacun leur énergie.
    int32_t e0 = produit(w, w, FENETRE, 2);
    int32_t e[2] = { e0, produit(w + 1, w + 1, FENETRE, 2) };
    for (int t = 0; t <= RETARD_MAX; t++)
    {
        n[t] = 2.0f * (float)produit(w, w + t, FENETRE, 2) / ((float)e0 + (float)e[t & 1] + 1.0f);
        e[t & 1] += w[t + FENETRE] * w[t + FENETRE] - w[t] * w[t];
    }

    int t = 1;
    while (t < RETARD_MAX && n[t] > 0.0f)
        t++;
    float haut = 0.0f;
    for (int k = t; k < RETARD_MAX; k++)
        if (n[k] > haut)
            haut = n[k];
    if (haut < CLARTE)
        return 0.0f;
    for (; t < RETARD_MAX; t++)
    {
        // Un sommet de sept trames ou moins n'est vu que par trois points.
        float assez = (t < 8 ? 0.8f : 0.9f) * haut;
        if (n[t] >= n[t - 1] && n[t] >= n[t + 1] && hauteur_du_sommet(n[t - 1], n[t], n[t + 1]) >= assez)
            break;
    }
    if (t >= RETARD_MAX)
        return 0.0f;

    float periode = t + sommet(n[t - 1], n[t], n[t + 1]);
    if (periode < PERIODE_MIN)
        return 0.0f;
    for (int k = 2; k * periode < RETARD_MAX - 3; k *= 2)
    {
        int m = (int)(k * periode + 0.5f), s = m;
        for (int d = -2; d <= 2; d++)
            if (n[m + d] > n[s])
                s = m + d;
        // Entre deux retards, ou trop loin pour un son qui bouge : la suite.
        if (n[s] < 0.75f * haut || n[s - 1] > n[s] || n[s + 1] > n[s])
            continue;
        periode = (s + sommet(n[s - 1], n[s], n[s + 1])) / k;
    }
    return periode < 48.0f ? plus_courte(periode, haut) : periode;
}

// Le passe-bas : la trame du milieu, puis les paires qui l'entourent. En Q14, la
// somme vaut un ; au pire, elle tient en 32 bits.
#define NOTE_PAIRES 31
static const int16_t NOTE_BAS[NOTE_PAIRES + 1] =
{
    6308, 4867, 1707, -794, -1240, -228, 653, 534, -136, -462, -180, 229, 272, -4, -203, -120, 76, 133,
    25, -80, -65, 17, 54, 19, -24, -26, 1, 16, 8, -4, -6, -1,
};

static int32_t sous_5k(const int16_t *x, int32_t nb, int32_t i)
{
    int32_t s = 8192 + NOTE_BAS[0] * trame_ou_rien(x, nb, i);
    for (int32_t j = 1; j <= NOTE_PAIRES; j++)
        s += NOTE_BAS[j] * (trame_ou_rien(x, nb, i - j) + trame_ou_rien(x, nb, i + j));
    return borner(s >> 14, -32768, 32767);
}

static void note_fenetre(const int16_t *pcm, int k)
{
    const uint32_t ou = (N.ecart * k) >> 8;
    int16_t *x = N.w;
    if (fois() == 1)
        memcpy(x, pcm + N.de + ou, sizeof N.w);
    else
        for (int i = 0; i < FENETRE + RETARD_MAX + 2; i++)
            x[i] = (int16_t)sous_5k(pcm + N.de, (int32_t)(N.a - N.de), (int32_t)(ou + 2 * i));
    int32_t crete = 0, force = 0;
    for (int i = 0; i < FENETRE + RETARD_MAX + 2; i++)
        crete = umax(crete, absolu(x[i]));
    for (int i = 0; i < FENETRE; i++)
        force += absolu(x[i]);
    N.force[k] = force / FENETRE;
    N.hauteur[k] = -1.0f;
    if (crete < 64)
        return;
    // À ±1000 : les sommes de 512 produits tiennent en 32 bits.
    int32_t g = 1000 * 32768 / crete;
    for (int i = 0; i < FENETRE + RETARD_MAX + 2; i++)
        N.w[i] = (x[i] * g) >> 15;
    float periode = periode_de();
    // 16 384 et non 16 364 : la note du synthé, dont le son sort 2 centièmes
    // sous le diapason (il compte à FREQ_ECH ; commun.h), à la moitié de sa
    // fréquence.
    if (periode > 0.0f)
        N.hauteur[k] = 6900.0f + 1200.0f * log2f(16384.0f / 440.0f / periode);
}

static bool note_conclure(int *note, int *centiemes)
{
    *note = PRISE_SANS_NOTE;
    *centiemes = 0;
    int fort = 0, sonnent = 0, n = 0;
    float h[NB_FENETRES];
    for (int k = 0; k < N.nb; k++)
        if (N.force[k] > fort)
            fort = N.force[k];
    for (int k = 0; k < N.nb; k++)
    {
        if (N.force[k] * 8 < fort)
            continue;
        sonnent++;
        if (N.hauteur[k] < 0.0f)
            continue;
        int i = n++;
        for (; i > 0 && h[i - 1] > N.hauteur[k]; i--)
            h[i] = h[i - 1];
        h[i] = N.hauteur[k];
    }
    if (n < 2)
        return false;
    float milieu = h[n / 2], somme = 0.0f;
    int accord = 0;
    for (int i = 0; i < n; i++)
        if (h[i] > milieu - ACCORD && h[i] < milieu + ACCORD)
        {
            somme += h[i];
            accord++;
        }
    if (accord < 2 || accord * 2 < sonnent)
        return false;
    int total = (int)lroundf(somme / accord);
    if (total < 0 || total >= 12750)
        return false;
    *note = (total + 50) / 100;
    *centiemes = total - *note * 100;
    return true;
}

bool prise_note(const int16_t *pcm, uint32_t de, uint32_t a, int *note, int *centiemes)
{
    note_commencer(de, a);
    for (int k = 0; k < N.nb; k++)
        note_fenetre(pcm, k);
    return note_conclure(note, centiemes);
}

// ---------------------------------------------------------------------------
// La boucle
//
// Le fondu recouvre deux morceaux de la prise : celui d'avant la fin et celui
// d'avant le début de la boucle. On cherche le début qui rend ces deux
// morceaux les plus semblables (même phase, même force) : quarante-huit
// places, étalées, et autour de chacune les décalages d'une période (celle de
// la note, ou 20 ms). À ressemblance égale, la boucle la plus longue. La fin
// libre se cherche aussi, à six endroits de la seconde moitié : une voix
// baisse en finissant, et rien d'avant ne ressemble à sa toute fin.
//
// Elle se cherche à 16 kHz sur toutes les machines : à 32, dans une copie réduite
// de moitié (prise_reduire), le temps de la recherche. Une voix tenue a beaucoup
// de boucles presque aussi bonnes : c'est ce qui rend la même des deux côtés.
// La couture se cale ensuite à la trame près, dans la prise elle-même.

#define FONDU        655        // 40 ms, 10 pour un son aigu
#define BOUCLE_MIN   1964       // rien ne boucle à moins de 120 ms de son
#define NB_PLACES    48
#define NB_FINS      6          // et la moitié moins de places pour chacune
#define GRAIN_BOUCLE 256        // la force, pour la partie tenue (15,6 ms)
#ifdef ARM9
#define NB_GRAINS_BOUCLE (PRISE_TRAMES_PLACE / GRAIN_BOUCLE)
#else
#define NB_GRAINS_BOUCLE (PRISE_TRAMES_PLACE / 2 / GRAIN_BOUCLE)
#endif

static struct
{
    const int16_t *prise;       // telle quelle ; [de, a[ : où chercher
    uint32_t de, a;
    int16_t *reduite;           // à 32 kHz, sa copie à 16, le temps de chercher
    const int16_t *pcm;         // où l'on cherche, à 16 kHz : l'une ou l'autre
    uint32_t bas, bout;         // le premier début possible, et le bout de la partie où l'on boucle
    uint32_t etendue;           // de cette partie
    uint32_t fondu;
    int nb_places, nb_fins;
    int nb_decalages, pas;      // les décalages essayés autour d'une place
    int saut;                   // et les trames comparées à chacun : une sur « saut », 164 à 300
    float score;
    uint32_t debut, fin;        // la meilleure
} B;

typedef struct
{
    int32_t ab, aa, bb;
} croise_t;

// Deux morceaux comparés, une trame sur « pas » ; ramenés à 11 bits, deux mille
// produits tiennent en 32 bits (tout un fondu en fait 1310, à 32 kHz).
EN_ARM static void croiser(const int16_t *a, const int16_t *b, uint32_t n, uint32_t pas, croise_t *c)
{
    int32_t ab = 0, aa = 0, bb = 0;
    for (uint32_t i = 0; i < n; i += pas)
    {
        int32_t x = a[i] >> 5, y = b[i] >> 5;
        ab += x * y;
        aa += x * x;
        bb += y * y;
    }
    c->ab = ab;
    c->aa = aa;
    c->bb = bb;
}

// La ressemblance de deux morceaux, −1 à 1 ; *egalite : le rapport de leurs
// forces (1 : la même).
static float ressemblance(const int16_t *a, const int16_t *b, uint32_t n, uint32_t pas, float *egalite)
{
    croise_t c;
    croiser(a, b, n, pas, &c);
    float aa = (float)c.aa + 1.0f, bb = (float)c.bb + 1.0f;
    if (egalite)
        *egalite = aa < bb ? aa / bb : bb / aa;
    return (float)c.ab / sqrtf(aa * bb);
}

static float noter(uint32_t debut, uint32_t fin, uint32_t pas)
{
    float egalite, r = ressemblance(B.pcm + fin - B.fondu, B.pcm + debut - B.fondu, B.fondu, pas, &egalite);
    return r - 0.3f * (1.0f - egalite) + 0.15f * (float)(fin - debut) / (float)B.etendue;
}

// Le dernier début possible pour cette fin : une boucle trop courte
// bourdonne.
static uint32_t dernier_debut(uint32_t fin)
{
    uint32_t mini = umax(B.fondu, umin(B.etendue / 3, PRISE_FREQ / 4));
    return fin > mini ? fin - mini : 0;
}

// La partie tenue : le plus long passage dont la force ne descend pas sous
// la moitié de celle que dépasse un quart de la prise.
static void partie_tenue(uint32_t *de, uint32_t *a)
{
    static uint16_t force[NB_GRAINS_BOUCLE];
    int n = umin((*a - *de) / GRAIN_BOUCLE, NB_GRAINS_BOUCLE);
    for (int g = 0; g < n; g++)
    {
        const int16_t *x = B.pcm + *de + g * GRAIN_BOUCLE;
        uint32_t s = 0;
        for (int i = 0; i < GRAIN_BOUCLE; i++)
            s += absolu(x[i]);
        force[g] = s / GRAIN_BOUCLE;
    }
    int seuil = centile(force, n, 75) / 2, long_max = 0, ici = 0, debut = 0;
    for (int g = 0; g <= n; g++)
    {
        if (g < n && force[g] >= seuil)
        {
            ici++;
            continue;
        }
        if (ici > long_max)
        {
            long_max = ici;
            debut = g - ici;
        }
        ici = 0;
    }
    // Le premier et le dernier grain sont peut-être à cheval sur un silence.
    debut++;
    long_max -= 2;
    if (long_max * GRAIN_BOUCLE < BOUCLE_MIN)
        return;
    *de += debut * GRAIN_BOUCLE;
    *a = *de + long_max * GRAIN_BOUCLE;
}

static void boucle_oublier(void)
{
    free(B.reduite);
    B.reduite = NULL;
}

// Faux : trop court (ou, à 32 kHz, pas de mémoire pour la copie). note : pour les
// décalages à essayer.
static bool boucle_commencer(const int16_t *pcm, uint32_t de, uint32_t a, int note, bool fin_libre)
{
    boucle_oublier();
    B.prise = B.pcm = pcm;
    B.de = de;
    B.a = a;
    if (a < de)
        return false;
    if (fois() == 2)
    {
        const uint32_t nb = (a - de) / 2;
        if (nb < BOUCLE_MIN || !(B.reduite = malloc(nb * sizeof(int16_t))))
            return false;
        prise_reduire(pcm + de, a - de, 0, nb, B.reduite);
        B.pcm = B.reduite;
        de = 0;
        a = nb;
    }
    if (a < de + BOUCLE_MIN)
        return false;
    uint32_t bord = de;
    if (fin_libre)
        partie_tenue(&de, &a);
    B.bout = a;
    B.etendue = a - de;
    B.fondu = FONDU;
    int etendue = PRISE_FREQ / 50;
    B.pas = 4;
    if (note >= 0)
    {
        etendue = borner((int)(16384.0f / 440.0f * exp2f((69 - note) / 12.0f)) + 1, 4, etendue);
        B.pas = borner(etendue / 16, 1, 16);
        // Douze périodes suffisent. Plus long, un son aigu dont la hauteur bouge
        // un peu battrait dans le fondu.
        B.fondu = borner(12 * etendue, FONDU / 4, FONDU);
    }
    B.fondu = umin(B.fondu, B.etendue / 4);
    B.saut = borner(B.fondu / 160, 1, 4);
    // L'attaque ne boucle pas, et le fondu ne puise pas avant ce qu'on garde.
    B.bas = umax(bord + B.fondu, de + B.etendue / 8);
    if (dernier_debut(a) <= B.bas)
        return false;
    B.nb_decalages = etendue / B.pas + 1;
    B.nb_fins = fin_libre ? NB_FINS : 1;
    B.nb_places = fin_libre ? NB_PLACES / 2 : NB_PLACES;
    B.score = -10.0f;
    B.debut = B.bas;
    B.fin = a;
    return true;
}

// Rend faux après la dernière place.
static bool boucle_place(int k)
{
    uint32_t fin = B.bout - B.etendue / (2 * NB_FINS) * (k / B.nb_places), haut = dernier_debut(fin);
    if (haut > B.bas)
    {
        uint32_t place = B.bas + (uint32_t)((uint64_t)(haut - B.bas) * (k % B.nb_places) / B.nb_places);
        for (int d = 0; d < B.nb_decalages && place + d * B.pas <= haut; d++)
        {
            float s = noter(place + d * B.pas, fin, B.saut);
            if (s > B.score)
            {
                B.score = s;
                B.debut = place + d * B.pas;
                B.fin = fin;
            }
        }
    }
    return k + 1 < B.nb_places * B.nb_fins;
}

static void boucle_conclure(prise_boucle_t *b)
{
    // À la trame près, sur tout le fondu.
    uint32_t debut = B.debut;
    B.score = -10.0f;
    for (uint32_t d = umax(debut - B.pas, B.bas); d <= umin(debut + B.pas, dernier_debut(B.fin)); d++)
    {
        float s = noter(d, B.fin, 1);
        if (s > B.score)
        {
            B.score = s;
            B.debut = d;
        }
    }
    b->debut = B.debut;
    b->fin = B.fin;
    b->fondu = B.fondu;
    float r = ressemblance(B.pcm + b->fin - b->fondu, B.pcm + b->debut - b->fondu, b->fondu, 1, 0);
    // Deux morceaux qui se ressemblent peu se fondent plus longtemps.
    if (r < 0.8f)
        b->fondu = umax(b->fondu, umin(umin(3 * FONDU, (b->fin - b->debut) / 2), b->debut - (B.bas - B.fondu)));
    b->couture = borner((int)(r * 100.0f), 0, 100);
    if (!B.reduite)
        return;

    // De la copie à la prise : le double, puis la meilleure des trames voisines.
    // La fin posée à la main reste où elle est, même impaire.
    const uint32_t court = 2 * B.fondu, bout = b->fin == (B.a - B.de) / 2 ? B.a : B.de + 2 * b->fin;
    const uint32_t ici = B.de + 2 * b->debut;
    b->fin = bout;
    b->fondu *= 2;
    b->debut = ici;
    float mieux = -10.0f;
    for (uint32_t d = umax(ici - 2, B.de + b->fondu); d <= umin(ici + 2, bout - b->fondu); d++)
    {
        float s = ressemblance(B.prise + bout - court, B.prise + d - court, court, 1, 0);
        if (s > mieux)
        {
            mieux = s;
            b->debut = d;
        }
    }
    boucle_oublier();
}

bool prise_boucler(const int16_t *pcm, uint32_t de, uint32_t a, int note, bool fin_libre, prise_boucle_t *b)
{
    b->debut = b->fin = a;
    b->fondu = 0;
    b->couture = 0;
    if (!boucle_commencer(pcm, de, a, note, fin_libre))
    {
        boucle_oublier();
        return false;
    }
    for (int k = 0; boucle_place(k); k++)
    {
    }
    boucle_conclure(b);
    return true;
}

// Les deux gains du fondu, en Q15, à u (0 à 1). La somme de deux sons de
// ressemblance r a la puissance a² + b² + 2rab : on la ramène à 1.
static void gains_du_fondu(float u, float r, int32_t *a, int32_t *b)
{
    float y = u * u * (3.0f - 2.0f * u), x = 1.0f - y;
    float g = 32768.0f / sqrtf(x * x + y * y + 2.0f * r * x * y);
    *a = (int32_t)(x * g);
    *b = (int32_t)(y * g);
}

void prise_fondre(const int16_t *pcm, const prise_boucle_t *b, int16_t *sortie)
{
    if (!b->fondu)
        return;
    const int16_t *finit = pcm + b->fin - b->fondu, *entre = pcm + b->debut - b->fondu;
    float r = ressemblance(finit, entre, b->fondu, b->fondu / 1024 + 1, 0);
    if (r < 0.0f)
        r = 0.0f;
    // Un gain toutes les seize trames, une droite entre deux (Q23).
    int32_t a0, b0, a1, b1;
    gains_du_fondu(1.0f / b->fondu, r, &a0, &b0);
    for (uint32_t i = 0; i < b->fondu; i += 16)
    {
        int32_t n = umin(16, b->fondu - i);
        gains_du_fondu((float)umin(i + n + 1, b->fondu) / b->fondu, r, &a1, &b1);
        int32_t ga = a0 * 256, gb = b0 * 256, pa = (a1 - a0) * 256 / n, pb = (b1 - b0) * 256 / n;
        for (int32_t k = 0; k < n; k++, ga += pa, gb += pb)
        {
            int32_t v = (finit[i + k] * (ga >> 9) + entre[i + k] * (gb >> 9)) >> 14;
            sortie[i + k] = borner(v, -32767, 32767);
        }
        a0 = a1;
        b0 = b1;
    }
    // La dernière est celle d'avant le début de la boucle, telle quelle.
    sortie[b->fondu - 1] = entre[b->fondu - 1];
}

// ---------------------------------------------------------------------------
// Les étapes

enum
{
    ETAPE_MESURER,
    ETAPE_COUPER,
    ETAPE_MONTER,
    ETAPE_NOTE,
    ETAPE_BOUCLE,
    ETAPE_FINIE
};

#define PLACES_PAR_ETAPE 6

void prise_commencer(prise_t *p, int16_t *pcm, uint32_t nb, depart_t depart)
{
    boucle_oublier();           // celle d'une prise abandonnée en route
    memset(p, 0, sizeof *p);
    p->pcm = pcm;
    p->nb = umin(nb, prise_trames_max());
    p->fin = p->nb;
    p->depart = depart;
    p->note = PRISE_SANS_NOTE;
    p->gain_q9 = 512;
    p->vide = !p->nb;
    p->etape = p->nb ? ETAPE_MESURER : ETAPE_FINIE;
}

bool prise_avancer(prise_t *p)
{
    switch (p->etape)
    {
        case ETAPE_MESURER:
            M.nb = (int)((p->nb + (1u << bits_du_grain()) - 1) >> bits_du_grain());
            M.depart = continu_depart(p->pcm, p->nb);
            marquer_le_bout(p);
            mesurer_grains(p->pcm, p->nb, M.depart, bits_du_grain(), suivi_du_continu());
            p->etape = ETAPE_COUPER;
            break;
        case ETAPE_COUPER:
            couper(p);
            marquer_les_plats(p, M.depart >> 14, 1);
            marquer_les_plats(p, M.depart >> 14, -1);
            p->etape = ETAPE_MONTER;
            break;
        case ETAPE_MONTER:
            remonter(p);
            p->etape = p->vide ? ETAPE_FINIE : ETAPE_NOTE;
            p->rang = 0;
            break;
        case ETAPE_NOTE:
            if (!p->rang)
                note_commencer(p->debut, p->fin);
            if (p->rang < N.nb)
                note_fenetre(p->pcm, p->rang);
            if (++p->rang < N.nb)
                break;
            note_conclure(&p->note, &p->centiemes);
            p->etape = ETAPE_BOUCLE;
            p->rang = 0;
            break;
        case ETAPE_BOUCLE:
            if (!p->rang)
            {
                p->boucle.debut = p->boucle.fin = p->fin;
                p->bouclable = boucle_commencer(p->pcm, p->debut, p->fin, p->note, true);
                if (!p->bouclable)
                {
                    boucle_oublier();
                    p->etape = ETAPE_FINIE;
                    break;
                }
            }
            for (int k = 0; k < PLACES_PAR_ETAPE; k++)
                if (!boucle_place(p->rang++))
                {
                    p->rang = -1;
                    break;
                }
            if (p->rang > 0)
                break;
            boucle_conclure(&p->boucle);
            p->etape = ETAPE_FINIE;
            break;
    }
    return p->etape != ETAPE_FINIE;
}

void prise_traiter(prise_t *p, int16_t *pcm, uint32_t nb, depart_t depart)
{
    prise_commencer(p, pcm, nb, depart);
    while (prise_avancer(p))
    {
    }
}
