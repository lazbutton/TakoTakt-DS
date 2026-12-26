// TakoTakt Lab : GRAIN, le sixième module de PUSH (voir nuage.h).

#include <math.h>
#include <string.h>

#include "coeur/grain.h"
#include "modele/prise.h"
#include "moteur/moteur.h"
#include "moteur/nuage.h"

#if MACHINE_FORTE

#define ANNEAU_TRAMES 65536             // 2 s ; 256 Ko
#define GRAINE 0x4752u
#define EPAIS 1                         // 48 grains à la fois, trois couches : au départ de la table, le nuage est plein
#define RETOUR_MAX 0.85f                // au-delà, il ne s'éteindrait plus
#define GLISSE (1 / 20.0f)              // un mélange va d'un bout à l'autre en 20 ms

// La tête suit le présent d'un demi-grain : le nuage répond au son au lieu de
// le doubler, et FEEDBACK le répète. Jamais au ras du présent (le bout de la
// fenêtre, un cran avant la fin de l'anneau : 16 ms) : un grain qui le frôle le
// dépasse à la fin d'un bloc, et le moteur de grains y lit un miroir, qui claque.
#define FENETRE_FIN 126
#define FENETRE_TRAMES (ANNEAU_TRAMES / 127 * FENETRE_FIN)
#define RETARD_MIN (ANNEAU_TRAMES - FENETRE_TRAMES)

// Le gel
#define SEUIL 400.0f                    // −38 dB : au-dessus, quelque chose sonne (sous lui, le souffle d'un micro)
#define TENUE 0.98f                     // le niveau suivi retombe en 50 ms
#define GEL_PLEIN TRAMES_MS(500)        // de quoi tenir le plus long des grains
#define GEL_COURT TRAMES_MS(60)         // un son qui s'éteint avant : ce qu'il a donné suffit
// L'anneau dégelé (ou rouvert en plein son) reprend par un fondu.
#define REPRISE 256

// Le micro : une file, à la fréquence du son. Il arrive par images entières et
// part par blocs : 50 ms d'avance avant de l'entendre.
#define FILE_MICRO 8192                 // une puissance de 2
#define AMORCE TRAMES_MS(50)
#define TROP TRAMES_MS(180)
#define MONTEE (1 / 256.0f)
#define MI_BANDE 8                      // les poids de chaque côté, entre deux trames

static struct
{
    nuage_reglages_t r;
    uint8_t bloc[GRAIN_OCTETS];
    double recul;                       // la tête, avant la fin de la fenêtre (en part de celle-ci)
    float sec, mouille, retour;         // là où ils en sont
    bool vide;                          // rien dans l'anneau, le nuage à son départ
    uint32_t silence;                   // les trames depuis la dernière qui ne soit pas un zéro

    grain_anneau_t anneau;
    grain_nuage_t nuage;
    float g[BLOC], d[BLOC];             // le dernier bloc du nuage, pour le retour

    bool gele;
    float niveau, sommet;               // ce qui entre, et le plus fort depuis que ça sonne
    uint32_t sonne;                     // les trames depuis que ça sonne (0 : rien)
    int reprise;                        // les trames de fondu qui restent
    int16_t avant[2 * REPRISE];         // d'où l'on part : la fin de l'anneau, à rebours

    bool micro, casque, coule;          // ouvert ; un casque ; sa file s'écoute
    float frein;                        // ce qu'on ôte au nuage pour rester sous NUAGE_CRETE_MAX
    float monte, reste;                 // le micro qui arrive, et ce qu'il laisse en s'arrêtant
    float zero_x, zero_y;               // le zéro du convertisseur, ôté
    bool zero_pose;
    float passe[2 * MI_BANDE];          // ses dernières trames, à demi-fréquence
    uint32_t ecrites, lues;
} N;
static int16_t memoire[2 * ANNEAU_TRAMES];
static float file_micro[FILE_MICRO];
static float poids[MI_BANDE];

static int melange_permis(void)
{
    return N.micro && !N.casque && N.r.melange > NUAGE_PLAFOND ? NUAGE_PLAFOND : N.r.melange;
}

// À puissance égale : le nuage et le son ne sont pas en phase.
static void viser(float *sec, float *mouille, float *retour)
{
    int m = N.r.marche ? melange_permis() : 0;
    *sec = m == 0 ? 1 : m >= 100 ? 0 : cosf((float)M_PI_2 * (float)m / 100);
    *mouille = m == 0 ? 0 : m >= 100 ? 1 : sinf((float)M_PI_2 * (float)m / 100);
    *retour = RETOUR_MAX * (float)N.r.retour / 100;
}

static float vers(float x, float but, float pas)
{
    return x < but - pas ? x + pas : x > but + pas ? x - pas : but;
}

static void micro_vider(void)
{
    N.coule = false;
    N.monte = N.reste = 0;
    N.zero_pose = false;
    N.zero_x = N.zero_y = 0;
    memset(N.passe, 0, sizeof(N.passe));
    N.ecrites = N.lues = 0;
}

static void anneau_vider(void)
{
    grain_anneau_vider(&N.anneau, memoire, ANNEAU_TRAMES, 2);
    grain_partir(&N.nuage, GRAINE);
    memset(N.g, 0, sizeof(N.g));
    memset(N.d, 0, sizeof(N.d));
    N.gele = false;
    N.niveau = N.sommet = 0;
    N.sonne = 0;
    N.reprise = 0;
    N.silence = 0;
    N.frein = 1;
    N.vide = true;
}

void nuage_init(void)
{
    grain_init();
    memset(&N, 0, sizeof(N));
    N.sec = 1;
    // Entre deux trames : un sinus cardinal, sous une fenêtre de Hann.
    float somme = 0;
    for (int i = 0; i < MI_BANDE; i++)
    {
        float u = (float)i + 0.5f, w = cosf((float)M_PI_2 * u / MI_BANDE);
        poids[i] = sinf((float)M_PI * u) / ((float)M_PI * u) * w * w;
        somme += 2 * poids[i];
    }
    for (int i = 0; i < MI_BANDE; i++)
        poids[i] /= somme;
    grain_defaut(N.bloc);
    anneau_vider();
}

static double retard_ms(int taille)
{
    const double ms = grain_taille_dms(taille) / 20.0;
    return ms > 16 ? ms : 16;
}

void nuage_regler(const nuage_reglages_t *r)
{
    if (r->marche && !N.r.marche)
    {
        // Rallumé pendant qu'il s'éteignait, ou en plein son : on repart de rien, par un fondu.
        anneau_vider();
        memset(N.avant, 0, sizeof(N.avant));
        N.reprise = REPRISE;
    }
    N.r = *r;
    const uint8_t de = N.gele ? N.bloc[G_FENETRE_DE] : 0;
    grain_defaut(N.bloc);
    N.bloc[G_PLACE] = 127;
    N.bloc[G_FENETRE_DE] = de;
    N.bloc[G_FENETRE_A] = FENETRE_FIN;
    const double retard = retard_ms(r->taille) * HORLOGE_BUS / TOPS_PAR_TRAME / 1000;
    N.recul = retard > RETARD_MIN ? (retard - RETARD_MIN) / FENETRE_TRAMES : 0;
    N.bloc[G_TAILLE] = r->taille;
    N.bloc[G_DENSITE] = r->densite;
    N.bloc[G_D_PLACE] = r->dispersion;
    N.bloc[G_D_PAN] = (uint8_t)(r->largeur * 127 / 100);
    N.bloc[G_INTERVALLE] = r->intervalle;
    N.bloc[G_EPAIS] = EPAIS;
    grain_borner(N.bloc);
}

void nuage_vider(void)
{
    anneau_vider();
    micro_vider();
    viser(&N.sec, &N.mouille, &N.retour);
}

uint32_t nuage_memoire(const nuage_reglages_t *r)
{
    if (!r->marche || !labo_est_forte())
        return 0;
    const double taille = grain_taille_dms(r->taille) / 10.0;
    if (r->gel)                         // il a pris ce qu'il tient, et n'écoute plus
        return GEL_PLEIN + TRAMES_MS(taille + 1);
    // Un passage : le retard, la dispersion, un grain. Un grain plus aigu part de plus loin.
    const double passage = retard_ms(r->taille) + grain_ecart_ms(r->dispersion, 2000) + taille * (r->intervalle ? 2 : 1) + 2;
    double passages = 1;
    if (r->retour)                      // jusqu'à 50 dB dessous
        passages += -50 / (20 * log10(RETOUR_MAX * r->retour / 100.0));
    double ms = passage * passages;
    return TRAMES_MS(ms > 12000 ? 12000 : ms);
}

// Le micro

void nuage_micro(bool ouvert, bool casque)
{
    if (ouvert && !N.micro)
        micro_vider();
    N.micro = ouvert;
    N.casque = casque;
}

static void ranger_micro(float x)
{
    file_micro[N.ecrites++ & (FILE_MICRO - 1)] = x;
}

void nuage_micro_donner(const int16_t *pcm, uint32_t nb)
{
    if (!N.micro || !N.r.marche || !labo_est_forte())
        return;
    const bool doubler = prise_freq() < 24000;
    for (uint32_t i = 0; i < nb; i++)
    {
        // Le zéro du convertisseur battrait au rythme des grains.
        float x = pcm[i];
        if (!N.zero_pose)
        {
            N.zero_x = x;
            N.zero_pose = true;
        }
        float y = x - N.zero_x + 0.985f * N.zero_y;
        N.zero_x = x;
        N.zero_y = y;
        if (!doubler)
        {
            ranger_micro(y);
            continue;
        }
        memmove(N.passe, N.passe + 1, sizeof(N.passe) - sizeof(N.passe[0]));
        N.passe[2 * MI_BANDE - 1] = y;
        float milieu = 0;
        for (int k = 0; k < MI_BANDE; k++)
            milieu += poids[k] * (N.passe[MI_BANDE - 1 - k] + N.passe[MI_BANDE + k]);
        ranger_micro(N.passe[MI_BANDE - 1]);
        ranger_micro(milieu);
    }
}

// Une trame du micro. Sa file vide (il a tardé) ou trop pleine (c'est le son
// qui a tardé) : ce qui sortait s'éteint, et il revient par un fondu.
static float trame_micro(void)
{
    const uint32_t la = N.ecrites - N.lues;
    float x = 0;
    if (!N.coule && N.micro && la >= AMORCE)
    {
        N.lues = N.ecrites - AMORCE;
        N.coule = true;
        N.monte = 0;
    }
    else if (N.coule && (!N.micro || !la || la > TROP))
    {
        N.coule = false;
        N.reste += file_micro[(N.lues - 1) & (FILE_MICRO - 1)] * N.monte;
    }
    if (N.coule)
    {
        N.monte = N.monte + MONTEE > 1 ? 1 : N.monte + MONTEE;
        x = file_micro[N.lues++ & (FILE_MICRO - 1)] * N.monte;
    }
    x += N.reste;
    N.reste = fabsf(N.reste) < 0.5f ? 0 : N.reste * 0.98f;
    return x;
}

// Ce qui entre dans l'anneau ne claque pas en butant sur 16 bits : au-delà de
// trois quarts, il s'arrondit.
static float tasser(float x)
{
    const float a = fabsf(x);
    if (a <= 24576)
        return x;
    return copysignf(24576 + 8191 * tanhf((a - 24576) / 8191), x);
}

// Ce qui sonne, et depuis quand ; le gel s'y décide.
static void suivre(const int16_t *e)
{
    int c = 0;
    for (int i = 0; i < 2 * BLOC; i++)
    {
        int v = e[i] < 0 ? -e[i] : e[i];
        c = v > c ? v : c;
    }
    N.silence = c ? 0 : N.silence + BLOC;
    N.niveau = (float)c > N.niveau * TENUE ? (float)c : N.niveau * TENUE;
    if (N.niveau < SEUIL)
    {
        N.sonne = 0;
        N.sommet = 0;
        return;
    }
    N.sonne = N.sonne > ANNEAU_TRAMES ? N.sonne : N.sonne + BLOC;
    N.sommet = N.niveau > N.sommet ? N.niveau : N.sommet;
}

static void geler(void)
{
    if (N.sonne >= GEL_PLEIN || (N.sonne >= GEL_COURT && N.niveau < N.sommet / 4))
    {
        N.gele = true;
        // La fenêtre ne garde que ce qui sonnait : pas le silence d'avant la note.
        N.bloc[G_FENETRE_DE] = (uint8_t)(127 - borner((int)(N.sonne * 127 / ANNEAU_TRAMES), 3, 127));
    }
}

// L'anneau reprend là où il s'était arrêté : ce qu'il tenait repart à rebours,
// sans marche, et s'efface sous le son neuf.
static void degeler(void)
{
    N.gele = false;
    N.bloc[G_FENETRE_DE] = 0;
    for (int i = 0; i < REPRISE; i++)
    {
        int64_t k = (N.anneau.ecrites - 1 - i) % ANNEAU_TRAMES;
        k = k < 0 ? k + ANNEAU_TRAMES : k;
        N.avant[2 * i] = memoire[2 * k];
        N.avant[2 * i + 1] = memoire[2 * k + 1];
    }
    N.reprise = REPRISE;
}

void nuage_bloc(int16_t *bloc)
{
    if (!labo_est_forte())
        return;
    float sec, mouille, retour;
    viser(&sec, &mouille, &retour);
    if (!N.r.marche && N.mouille == 0 && N.sec == 1)
    {
        if (!N.vide)
        {
            anneau_vider();
            micro_vider();
        }
        return;
    }
    N.vide = false;

    // Le gel d'abord : gelé, ce qui entre ne va nulle part.
    if (N.r.gel && !N.gele)
        geler();
    else if (N.gele && !N.r.gel)
        degeler();
    N.bloc[G_GEL] = N.gele;

    // Ce qui entre. Le retour prend un peu de place au son : un nuage qui se
    // nourrit garde son niveau.
    const float r1 = vers(N.retour, retour, GLISSE);
    const float entree = sqrtf(1 - r1 * r1), retour0 = N.retour, dr = (r1 - N.retour) / BLOC;
    N.retour = r1;
    int16_t e[2 * BLOC];
    for (int i = 0; i < BLOC; i++)
    {
        const float r = retour0 + dr * (float)(i + 1), m = trame_micro();
        float g = tasser(((float)bloc[2 * i] + m) * entree + r * N.g[i]);
        float d = tasser(((float)bloc[2 * i + 1] + m) * entree + r * N.d[i]);
        if (N.reprise)
        {
            const int k = REPRISE - N.reprise--;
            const float part = (float)(k + 1) / REPRISE;
            g = g * part + (float)N.avant[2 * k] * (1 - part);
            d = d * part + (float)N.avant[2 * k + 1] * (1 - part);
        }
        e[2 * i] = (int16_t)g;          // vers zéro : un retour finit par s'éteindre
        e[2 * i + 1] = (int16_t)d;
    }
    suivre(e);

    // Deux secondes de zéros dans l'anneau, et le plus long des grains : rien ne sort.
    if (!N.gele && N.silence > ANNEAU_TRAMES + TRAMES_MS(600))
    {
        memset(N.g, 0, sizeof(N.g));
        memset(N.d, 0, sizeof(N.d));
    }
    else
    {
        // grain_effet, la tête reculée.
        if (!N.gele)
            grain_anneau_ecrire(&N.anneau, e, BLOC);
        grain_entree_t lue;
        memset(&lue, 0, sizeof(lue));
        lue.source[0] = grain_source_anneau(&N.anneau, !N.gele);
        lue.pas[0] = lue.pas[1] = 1;
        lue.allure = 1;
        lue.place = -N.recul;
        grain_bloc(&N.nuage, N.bloc, &lue, N.g, N.d);
    }
    // Le mélange.
    const float s0 = N.sec, m0 = N.mouille, s1 = vers(s0, sec, GLISSE), m1 = vers(m0, mouille, GLISSE);
    N.sec = s1;
    N.mouille = m1;
    const bool garde = N.micro && !N.casque;
    float frein1 = 1;
    if (garde)
    {
        float c = 0;
        for (int i = 0; i < BLOC; i++)
            c = fmaxf(c, fmaxf(fabsf(N.g[i]), fabsf(N.d[i])));
        c *= m0 > m1 ? m0 : m1;
        frein1 = c > NUAGE_CRETE_MAX ? NUAGE_CRETE_MAX / c : 1;
    }
    // Il serre tout de suite, et se rouvre en un quart de seconde.
    const float frein0 = N.frein;
    frein1 = frein1 < frein0 ? frein1 : vers(frein0, frein1, 1 / 256.0f);
    N.frein = frein1;
    if (m0 == 0 && m1 == 0 && s0 == 1 && s1 == 1)
        return;                         // MIX à 0 : le son, à l'octet
    for (int i = 0; i < BLOC; i++)
    {
        const float t = (float)(i + 1) / BLOC, s = s0 + (s1 - s0) * t;
        const float m = (m0 + (m1 - m0) * t) * (frein0 + (frein1 - frein0) * t);
        float g = m * N.g[i], d = m * N.d[i];
        if (garde)
        {
            g = fmaxf(-NUAGE_CRETE_MAX, fminf(NUAGE_CRETE_MAX, g));
            d = fmaxf(-NUAGE_CRETE_MAX, fminf(NUAGE_CRETE_MAX, d));
        }
        bloc[2 * i] = (int16_t)lrintf(tasser(s * (float)bloc[2 * i] + g));
        bloc[2 * i + 1] = (int16_t)lrintf(tasser(s * (float)bloc[2 * i + 1] + d));
    }
}

nuage_etat_t nuage_etat(void)
{
    nuage_etat_t e = { 0 };
    if (!labo_est_forte() || !N.r.marche)
        return e;
    e.gele = N.gele && N.r.gel;
    e.attend = N.r.gel && !N.gele;
    e.melange = (uint8_t)melange_permis();
    return e;
}

#else

// La DS : GRAIN ne se calcule pas, le son sort sec.
void nuage_init(void) {}
void nuage_regler(const nuage_reglages_t *r) { (void)r; }
void nuage_bloc(int16_t *bloc) { (void)bloc; }
void nuage_vider(void) {}
uint32_t nuage_memoire(const nuage_reglages_t *r) { (void)r; return 0; }
void nuage_micro(bool ouvert, bool casque) { (void)ouvert; (void)casque; }
void nuage_micro_donner(const int16_t *pcm, uint32_t nb) { (void)pcm; (void)nb; }
nuage_etat_t nuage_etat(void) { return (nuage_etat_t){ 0 }; }

#endif
