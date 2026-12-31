// TakoTakt Lab : essais de la pile du synthé et de la boucle fermée
// (make -C essais essai_pile ; « ./pile 1 5000 » : le hasard seul, plus long).
//
// Ce que « #if LABO » ajoute à source/coeur : STACK (synthe_pile), le mouvement
// (synthe_decaler) et la boucle fermée (synthe_boucle). Les mouvements eux-mêmes
// s'essaient dans labo/essais/mouvement.c.
//
// Compilé sans LABO (pile_temoin), il n'écrit que l'empreinte de chaque
// préréglage : le son de TakoTakt DS, que le Lab doit rendre à l'octet quand il
// n'y a pas de pile. « ./pile » la relit (pile_temoin.txt).

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../source/coeur/synthe_interne.h"

// Le son de chaque préréglage, joué de la même façon par les deux programmes :
// un accord, une note liée, une note rejouée, puis ce qui reste après le
// relâché. Jamais plus de 12 voix : ce que permet la DS.
static uint32_t empreinte(int prereglage, int proc)
{
    synthe_init();
    synthe_processeur(proc);
    S.voix_limite = NB_VOIX;    // le Lab en permet plus : à voix comptées pareil des deux côtés
    synthe_echo(6000, 70, 60);
    synthe_patch(0, &PREREGLAGES[prereglage].patch);
    uint32_t h = 2166136261u;
    for (int b = 0; b < 900; b++)
    {
        if (b == 0)
        {
            synthe_note_on(0, 57, 100);
            synthe_note_on(0, 60, 80);
            synthe_note_on(0, 64, 127);
        }
        if (b == 250)
            synthe_note_on(0, 62, 90);
        if (b == 300)
            synthe_note_off(0, 62);
        if (b == 400)
            for (int n = 57; n <= 64; n++)
                synthe_note_off(0, n);
        if (b == 420)
            synthe_note_on(0, 57, 60);
        if (b == 600)
            synthe_note_off(0, 57);
        int16_t s[2 * BLOC];
        synthe_bloc(s);
        for (int i = 0; i < 2 * BLOC; i++)
            h = (h ^ (uint16_t)s[i]) * 16777619u;
    }
    return h;
}

#if !LABO

int main(void)
{
    for (int i = 0; i < NB_PREREGLAGES; i++)
        printf("%08x\n", empreinte(i, PROC_NORMAL));
    return 0;
}

#else

static int echecs, essais;

#define VERIFIER(cond, ...)                                     \
    do {                                                        \
        essais++;                                               \
        if (!(cond)) {                                          \
            echecs++;                                           \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);     \
            printf(__VA_ARGS__);                                \
            printf("\n");                                       \
        }                                                       \
    } while (0)

static void titre(const char *t)
{
    printf("[essai] %s\n", t);
}

// Les outils

#define QUATRE_S 4091           // une boucle de 4 s, en blocs
#define TRAMES_MAX (3 * QUATRE_S * BLOC)
static float G[TRAMES_MAX], D[TRAMES_MAX];

static void rendre(int debut, int blocs)
{
    for (int b = 0; b < blocs; b++)
    {
        int16_t s[2 * BLOC];
        synthe_bloc(s);
        for (int i = 0; i < BLOC; i++)
        {
            G[(debut + b) * BLOC + i] = s[2 * i];
            D[(debut + b) * BLOC + i] = s[2 * i + 1];
        }
    }
}

static void passer(int blocs)
{
    int16_t s[2 * BLOC];
    while (blocs-- > 0)
        synthe_bloc(s);
}

static double efficace(const float *x, int n)
{
    double s = 0;
    for (int i = 0; i < n; i++)
        s += (double)x[i] * x[i];
    return sqrt(s / n);
}

static double db(double x)
{
    return 20 * log10(x > 1e-9 ? x : 1e-9);
}

// L'amplitude d'une raie à la fréquence f, sous une fenêtre de Hann.
static double raie(const float *x, int n, double f)
{
    double w = 2 * M_PI * f / FREQ_ECH, re = 0, im = 0;
    double cr = 1, ci = 0, pr = cos(w), pi = sin(w), hr = 1, hi = 0, qr = cos(2 * M_PI / n), qi = sin(2 * M_PI / n);
    for (int i = 0; i < n; i++)
    {
        double y = x[i] * (0.5 - 0.5 * hr);
        re += y * cr;
        im -= y * ci;
        double t = cr * pr - ci * pi;
        ci = cr * pi + ci * pr;
        cr = t;
        t = hr * qr - hi * qi;
        hi = hr * qi + hi * qr;
        hr = t;
    }
    return 4 * sqrt(re * re + im * im) / n;
}

// La raie la plus forte à moins de « marge » centièmes de f : son écart à f, en
// centièmes, et son amplitude.
static double chercher(const float *x, int n, double f, double marge, double *amplitude)
{
    double mieux = 0;
    *amplitude = 0;
    for (double pas = marge / 8; pas > 0.02; pas /= 4)
    {
        double centre = mieux;
        for (int k = -8; k <= 8; k++)
        {
            double a = raie(x, n, f * pow(2, (centre + k * pas) / 1200));
            if (a > *amplitude)
            {
                *amplitude = a;
                mieux = centre + k * pas;
            }
        }
    }
    return mieux;
}

static double freq(int note)
{
    return 440.0 * pow(2, (note - 69) / 12.0);
}

// Un son simple : une forme, un oscillateur, filtre ouvert, sans vélocité,
// tenu, relâché en 1 ms.
static patch_t simple(int forme)
{
    patch_t p;
    memset(&p, 0, sizeof(p));
    patch_completer(&p);
    p.p[P_FORME1] = p.p[P_FORME2] = (uint8_t)forme;
    p.p[P_DEMITONS] = 24;
    p.p[P_DESACCORD] = 50;
    p.p[P_COUPURE] = 127;
    p.p[P_ENV_FILTRE] = 64;
    p.p[P_FS] = p.p[P_AS] = 127;
    p.p[P_VOLUME] = 100;
    p.p[P_PAN] = 64;
    patch_depuis_v9(&p);        // les réglages d'après les 40 premiers : neutres
    return p;
}

static void partir(const patch_t *p, const pile_t *pile)
{
    synthe_init();
    synthe_volume(40);          // loin de la saturation de sortie : une pile calée est forte
    passer(1);                  // le volume prend sa valeur dans le silence
    synthe_patch(0, p);
    synthe_pile(0, pile);
}

static int voix_de(int note, int etat)
{
    int n = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        n += S.voix[i].etat == etat && !S.voix[i].coupee && (note < 0 || S.voix[i].note == note);
    return n;
}

// Les essais

static void essai_sans_pile(void)
{
    titre("sans pile, le Lab rend le son de TakoTakt DS");
    FILE *f = fopen("pile_temoin.txt", "r");
    VERIFIER(f, "pile_temoin.txt manque (make pile)");
    if (!f)
        return;
    int lus = 0;
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        unsigned attendu = 0;
        lus += fscanf(f, "%x", &attendu) == 1;
        VERIFIER(empreinte(i, PROC_NORMAL) == attendu, "%s : le son a changé", PREREGLAGES[i].nom);
    }
    fclose(f);
    VERIFIER(lus == NB_PREREGLAGES, "%d empreintes sur %d", lus, NB_PREREGLAGES);
}

// Le même son par deux chemins, à l'octet.
static int trames_pareilles(const patch_t *a, const pile_t *pa, const patch_t *b, const pile_t *pb, int proc, bool *muet)
{
    static int16_t un[1200][2 * BLOC];
    *muet = true;
    for (int tour = 0; tour < 2; tour++)
    {
        synthe_init();
        synthe_processeur(proc);
        synthe_patch(0, tour ? b : a);
        synthe_pile(0, tour ? pb : pa);
        for (int n = 0; n < 1200; n++)
        {
            if (n % 400 == 0)
            {
                synthe_note_on(0, 50 + n / 100, 100);
                synthe_note_on(0, 57 + n / 100, 70);
            }
            if (n % 400 == 300)
                synthe_note_off(0, 50 + n / 100 - 3);
            if (n % 400 == 350)
                synthe_note_off(0, 57 + n / 100 - 3);
            int16_t s[2 * BLOC];
            synthe_bloc(s);
            for (int i = 0; i < 2 * BLOC; i++)
                *muet &= !s[i];
            if (!tour)
                memcpy(un[n], s, sizeof(s));
            else if (memcmp(un[n], s, sizeof(s)))
                return n;
        }
    }
    return -1;
}

static void essai_une_voix(void)
{
    titre("une voix : le son d'avant, à l'octet");
    static const pile_t une = { .voix = 1, .ecart = 50, .largeur = 100 };   // l'écart et la largeur n'ont rien à étaler
    for (int i = 0; i < NB_PREREGLAGES; i++)
        for (int proc = PROC_NORMAL; proc <= PROC_MAX; proc++)
        {
            // La pile remplace l'unisson et la dérive du patch par les siens : une voix, c'est lui sans eux.
            patch_t seul = PREREGLAGES[i].patch;
            seul.p[P_UNISSON] = seul.p[P_DERIVE] = 0;
            bool muet;
            int n = trames_pareilles(&seul, NULL, &PREREGLAGES[i].patch, &une, proc, &muet);
            VERIFIER(n < 0, "%s (processeur %d) : autre son au bloc %d", PREREGLAGES[i].nom, proc, n);
            VERIFIER(!muet, "%s : muet", PREREGLAGES[i].nom);
        }

    // Deux voix d'un bord à l'autre : l'unisson à deux du patch, à l'octet aussi.
    patch_t deux = PREREGLAGES[prereglage_nomme("Pad chaud")].patch;
    deux.p[P_UNISSON] = 1;
    deux.p[P_ECART] = 127;
    deux.p[P_STEREO] = 127;
    static const pile_t pile2 = { .voix = 2, .ecart = 50, .largeur = 100 };
    bool muet;
    int n = trames_pareilles(&deux, NULL, &deux, &pile2, PROC_NORMAL, &muet);
    VERIFIER(n < 0 && !muet, "deux voix : pas l'unisson du patch (bloc %d)", n);
}

static void essai_raies(void)
{
    titre("DETUNE : autant de raies que de voix, aux écarts demandés");
    patch_t p = simple(FORME_SINUS);
    static const int ECARTS[] = { 50, 18 };
    for (int e = 0; e < 2; e++)
        for (int voix = 1; voix <= PILE_MAX; voix++)
        {
            pile_t pile = { .voix = (uint8_t)voix, .ecart = (uint8_t)ECARTS[e] };
            // Sept voix à 18 centièmes : 6 centièmes entre deux raies, à séparer
            // en 4 s (elles font 1 Hz de large) : une note assez haute.
            int note = 88;
            partir(&p, &pile);
            synthe_note_on(0, note, 100);
            passer(200);
            rendre(0, QUATRE_S);
            int n = QUATRE_S * BLOC;
            double total = efficace(G, n), somme = 0, plus = 0, moins = 1e9;
            for (int k = 0; k < voix; k++)
            {
                double demande = voix > 1 ? ECARTS[e] * (2.0 * k / (voix - 1) - 1) : 0, a;
                double trouve = chercher(G, n, freq(note) * pow(2, demande / 1200), 2, &a);
                // La hauteur du synthé va par 1/256 de demi-ton : 0,4 centième.
                VERIFIER(fabs(trouve) < 0.5, "%d voix à %d c : la raie %d à %+.2f c de sa place", voix, ECARTS[e], k,
                         trouve);
                somme += a * a / 2;
                plus = a > plus ? a : plus;
                moins = a < moins ? a : moins;
            }
            VERIFIER(db(plus / moins) < 0.5, "%d voix à %d c : %.1f dB d'une raie à l'autre", voix, ECARTS[e],
                     db(plus / moins));
            VERIFIER(fabs(sqrt(somme) / total - 1) < 0.02, "%d voix à %d c : les raies font %.3f du son", voix,
                     ECARTS[e], sqrt(somme) / total);
        }
}

static void essai_octaves(void)
{
    titre("LOW OCT, HIGH OCT : une octave dessous, une dessus, à leur niveau");
    patch_t p = simple(FORME_SINUS);
    static const pile_t seule = { .voix = 1 };
    double a0;
    partir(&p, &seule);
    synthe_note_on(0, 69, 100);
    passer(200);
    rendre(0, QUATRE_S);
    chercher(G, QUATRE_S * BLOC, freq(69), 2, &a0);
    for (int niveau = 0; niveau <= 100; niveau += 25)
        for (int voix = 1; voix <= 5; voix += 4)
        {
            pile_t pile = { .voix = (uint8_t)voix, .ecart = 20, .largeur = 100, .grave = (uint8_t)niveau,
                            .aigu = (uint8_t)(100 - niveau) };
            partir(&p, &pile);
            synthe_note_on(0, 69, 100);
            int attendues = voix + (niveau > 0) + (niveau < 100);
            VERIFIER(voix_de(69, VOIX_TENUE) == attendues, "%d voix au lieu de %d", voix_de(69, VOIX_TENUE), attendues);
            passer(200);
            rendre(0, QUATRE_S);
            double g, a, dg, da;
            dg = chercher(G, QUATRE_S * BLOC, freq(57), 2, &g);
            da = chercher(G, QUATRE_S * BLOC, freq(81), 2, &a);
            VERIFIER(fabs(g / a0 - niveau / 100.0) < 0.01, "octave grave à %d : %.3f", niveau, g / a0);
            VERIFIER(fabs(a / a0 - 1 + niveau / 100.0) < 0.01, "octave aiguë à %d : %.3f", 100 - niveau, a / a0);
            VERIFIER((!niveau || fabs(dg) < 0.5) && (niveau == 100 || fabs(da) < 0.5), "octaves fausses : %.2f, %.2f c",
                     dg, da);
            // Au centre : la même de chaque côté.
            double d;
            chercher(D, QUATRE_S * BLOC, freq(57), 2, &d);
            VERIFIER(fabs(d - g) < 0.01 * a0, "octave grave pas au centre : %.0f à gauche, %.0f à droite", g, d);
        }
}

// Ce que la largeur devrait donner, les voix ne se ressemblant pas : le côté
// opposé d'une voix baisse à mesure qu'elle s'écarte du centre.
static double correlation_prevue(int voix, double largeur)
{
    double gd = 0, gg = 0, dd = 0;
    for (int k = 0; k < voix; k++)
    {
        double place = voix > 1 ? 2.0 * k / (voix - 1) - 1 : 0;
        double g = place > 0 ? 1 - largeur * place : 1, d = place < 0 ? 1 + largeur * place : 1;
        gd += g * d;
        gg += g * g;
        dd += d * d;
    }
    return gd / sqrt(gg * dd);
}

static double correlation(int n)
{
    double gd = 0, gg = 0, dd = 0;
    for (int i = 0; i < n; i++)
    {
        gd += (double)G[i] * D[i];
        gg += (double)G[i] * G[i];
        dd += (double)D[i] * D[i];
    }
    return gd / sqrt(gg * dd);
}

static void essai_largeur(void)
{
    titre("WIDTH : la corrélation de la gauche et de la droite");
    patch_t p = simple(FORME_SCIE);
    for (int voix = 1; voix <= PILE_MAX; voix++)
    {
        double avant = 2;
        for (int largeur = 0; largeur <= 100; largeur += 50)
        {
            pile_t pile = { .voix = (uint8_t)voix, .ecart = 50, .largeur = (uint8_t)largeur };
            partir(&p, &pile);
            synthe_note_on(0, 64, 100);
            passer(200);
            rendre(0, QUATRE_S);
            double c = correlation(QUATRE_S * BLOC), prevue = correlation_prevue(voix, largeur / 100.0);
            VERIFIER(fabs(c - prevue) < 0.03, "%d voix, largeur %d : corrélation %.3f au lieu de %.3f", voix, largeur,
                     c, prevue);
            VERIFIER(voix == 1 || c < avant, "%d voix : la largeur %d n'élargit pas", voix, largeur);
            VERIFIER(largeur || c > 0.9999, "%d voix, largeur 0 : pas au centre (%.4f)", voix, c);
            // Personne ne penche : autant à gauche qu'à droite.
            double gauche = efficace(G, QUATRE_S * BLOC), droite = efficace(D, QUATRE_S * BLOC);
            VERIFIER(fabs(db(gauche / droite)) < 0.3, "%d voix, largeur %d : %.2f dB d'un côté à l'autre", voix,
                     largeur, db(gauche / droite));
            avant = c;
        }
    }
    // La plus basse à gauche, la plus haute à droite.
    patch_t sinus = simple(FORME_SINUS);
    pile_t pile = { .voix = 5, .ecart = 50, .largeur = 100 };
    partir(&sinus, &pile);
    synthe_note_on(0, 76, 100);
    passer(200);
    rendre(0, QUATRE_S);
    for (int k = 0; k < 5; k++)
    {
        double place = k / 2.0 - 1, f = freq(76) * pow(2, 50 * place / 1200), g, d;
        chercher(G, QUATRE_S * BLOC, f, 2, &g);
        chercher(D, QUATRE_S * BLOC, f, 2, &d);
        double part = place < 0 ? d / g : g / d;
        VERIFIER(fabs(part - (1 - fabs(place))) < 0.01, "la voix %d : %.3f du mauvais côté", k, part);
    }
}

static void essai_niveau(void)
{
    titre("le niveau ne change guère avec le nombre de voix");
    patch_t p = simple(FORME_SCIE);
    double une = 0;
    for (int voix = 1; voix <= PILE_MAX; voix++)
    {
        pile_t pile = { .voix = (uint8_t)voix, .ecart = 40, .largeur = 0 };
        partir(&p, &pile);
        synthe_note_on(0, 60, 100);
        passer(200);
        rendre(0, 2 * QUATRE_S);
        double e = efficace(G, 2 * QUATRE_S * BLOC);
        if (voix == 1)
            une = e;
        VERIFIER(db(e / une) > -0.5 && db(e / une) < 1.6, "%d voix : %+.1f dB", voix, db(e / une));
    }
}

static void essai_derive(void)
{
    titre("DRIFT : une hauteur qui flotte, propre à chaque voix");
    patch_t p = simple(FORME_SCIE);
    for (int derive = 0; derive <= 100; derive += 50)
    {
        pile_t pile = { .voix = 7, .ecart = 0, .derive = (uint8_t)derive };
        partir(&p, &pile);
        synthe_note_on(0, 60, 100);
        int bas[7], haut[7], avant[7], bond = 0, ensemble = 0;
        for (int k = 0; k < 7; k++)
        {
            bas[k] = 1 << 20;
            haut[k] = -(1 << 20);
        }
        for (int b = 0; b < 40000; b++)     // 40 s
        {
            passer(1);
            int pareilles = 0;
            for (int k = 0; k < 7; k++)
            {
                int h = S.voix[k].h1 - (60 << 8);
                bas[k] = h < bas[k] ? h : bas[k];
                haut[k] = h > haut[k] ? h : haut[k];
                if (b && abs(h - avant[k]) > bond)
                    bond = abs(h - avant[k]);
                avant[k] = h;
                pareilles += h == avant[0];
            }
            ensemble += pareilles == 7;
        }
        for (int k = 0; k < 7; k++)
        {
            double c = 100.0 / 256;     // en centièmes
            VERIFIER(haut[k] * c <= 0.15 * derive + 0.5 && bas[k] * c >= -0.15 * derive - 0.5,
                     "dérive %d, voix %d : de %.1f à %.1f c", derive, k, bas[k] * c, haut[k] * c);
            VERIFIER((haut[k] - bas[k]) * c >= 0.2 * derive, "dérive %d, voix %d : ne flotte que de %.1f c", derive, k,
                     (haut[k] - bas[k]) * c);
        }
        VERIFIER(bond <= 1, "dérive %d : un bond de %d/256 de demi-ton en un bloc", derive, bond);
        VERIFIER(derive ? ensemble < 400 : ensemble == 40000, "dérive %d : %d blocs où toutes ont la même hauteur",
                 derive, ensemble);
    }
}

// Une note du silence au silence (une seconde après la relâche, le passe-haut
// de sortie repart de zéro) : ce qu'elle rend, dans G et D.
static void une_note(int debut)
{
    synthe_note_on(0, 60, 100);
    rendre(debut, 400);
    synthe_note_off(0, 60);
    passer(1200);
}

static void essai_phase(void)
{
    titre("PHASE : calée, chaque note pareille ; libre, chacune la sienne");
    patch_t p = simple(FORME_SCIE);
    p.p[P_FORME2] = FORME_CARRE;
    p.p[P_DESACCORD] = 60;
    p.p[P_MIX] = 50;
    p.p[P_SUB] = 60;
    for (int phase = 0; phase < NB_PHASES; phase++)
    {
        pile_t pile = { .voix = 5, .ecart = 20, .largeur = 60, .derive = 80, .grave = 30, .aigu = 30,
                        .phase = (uint8_t)phase };
        partir(&p, &pile);
        une_note(0);
        VERIFIER(!synthe_voix_actives(), "la note sonne encore");
        une_note(400);
        int n = 400 * BLOC;
        bool pareilles = !memcmp(G, G + n, n * sizeof(G[0])) && !memcmp(D, D + n, n * sizeof(D[0]));
        VERIFIER(pareilles == (phase == PHASE_CALEE), "phase %d : deux notes %s", phase,
                 pareilles ? "pareilles" : "différentes");
        VERIFIER(efficace(G, n) > 100, "phase %d : muet", phase);
    }
    // Calée, tout part ensemble : la première milliseconde a l'amplitude de la somme.
    pile_t pile = { .voix = 7, .ecart = 0, .phase = PHASE_CALEE };
    patch_t sinus = simple(FORME_SINUS);
    partir(&sinus, &pile);
    synthe_note_on(0, 60, 100);
    passer(100);
    rendre(0, 400);
    double calee = efficace(G, 400 * BLOC);
    pile.voix = 1;
    partir(&sinus, &pile);
    synthe_note_on(0, 60, 100);
    passer(100);
    rendre(0, 400);
    double seule = efficace(G, 400 * BLOC);
    VERIFIER(fabs(calee / seule - 7 * 54 / 128.0) < 0.05, "sept voix calées : %.2f fois une seule", calee / seule);
}

// La boucle fermée

static int M_pos, M_tour;       // le mouvement de hauteur de l'essai : sa place, sa durée en blocs

static int32_t vibrato_lent(int piste, int blocs)
{
    return piste ? 0 : (int32_t)lround(300 * sin(2 * M_PI * ((M_pos + blocs) % M_tour) / M_tour));
}

typedef struct
{
    double suite;       // dB : une boucle contre la précédente
    double raccord;     // dB : son début contre celui de la première, où finit la tête
    int phases;         // oscillateurs dont la phase n'est pas revenue
} fermeture_t;

#define RACCORD 32              // 1 ms par bloc
static float Raccord[RACCORD * BLOC];

// « tete » blocs, puis trois boucles de « blocs » ; compare les deux dernières.
static fermeture_t fermer(const patch_t *p, const pile_t *pile, int proc, int tete, int blocs, bool fermee,
                          bool mouvement)
{
    partir(p, pile);
    synthe_processeur(proc);
    M_pos = 0;
    M_tour = blocs;
    fermeture_t r = { 0, 0, 0 };
    synthe_note_on(0, 45, 100);
    synthe_note_on(0, 60, 90);
    uint32_t ph[VOIX_MAX][3];
    for (int boucle = -1; boucle < 3; boucle++)
    {
        if (!boucle && fermee)
            synthe_boucle(blocs, mouvement ? vibrato_lent : NULL);
        for (int i = 0; i < VOIX_MAX; i++)
        {
            const voix_t *v = &S.voix[i];
            uint32_t q[3] = { v->ph1, p->p[P_MODE] == MODE_SYNC ? 0 : v->ph2, p->p[P_SUB] ? v->ph3 : 0 };
            for (int k = 0; k < 3; k++)
                r.phases += boucle > 0 && v->etat != VOIX_LIBRE && q[k] != ph[i][k];
            memcpy(ph[i], q, sizeof(q));
        }
        for (int b = 0; b < (boucle < 0 ? tete : blocs); b++)
        {
            decalage_t d = { .hauteur = vibrato_lent(0, 0) };
            if (mouvement)
                synthe_decaler(0, &d);
            rendre(boucle < 0 ? 0 : (boucle % 2) * blocs + b, 1);
            M_pos++;
        }
        if (!boucle)
            memcpy(Raccord, G, sizeof(Raccord));
    }
    // La boucle 2 a remplacé la 0 dans le tampon : la 1 la suit.
    int n = blocs * BLOC;
    double e = 0, t = 0;
    for (int i = 0; i < RACCORD * BLOC; i++)
    {
        double d = G[n + i] - Raccord[i];
        e += d * d;
        t += (double)Raccord[i] * Raccord[i];
    }
    r.raccord = db(sqrt(e / (t > 0 ? t : 1)));
    e = t = 0;
    for (int i = 0; i < n; i++)
    {
        double dg = G[i] - G[n + i], dd = D[i] - D[n + i];
        e += dg * dg + dd * dd;
        t += (double)G[i] * G[i] + (double)D[i] * D[i];
    }
    r.suite = db(sqrt(e / (t > 0 ? t : 1)));
    synthe_boucle(0, NULL);
    return r;
}

static void essai_boucle(void)
{
    titre("la boucle fermée : la fin rejoint le début");
    static const pile_t pile = { .voix = 5, .ecart = 18, .largeur = 80, .derive = 60, .grave = 20, .aigu = 20 };
    double pire = -999, ouverte = 999, raccord = -999;
    // Chaque préréglage, ses enveloppes posées (elles ne bouclent pas), avec
    // tout ce qui tourne : son LFO, la dérive, un mouvement de hauteur ; le
    // bruit, la FM, la synchro et l'anneau compris.
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        patch_t p = PREREGLAGES[i].patch;
        p.p[P_AA] = p.p[P_FA] = p.p[P_FD] = p.p[P_AD] = p.p[P_HA] = p.p[P_HD] = 0;
        p.p[P_AS] = 110;
        for (int proc = PROC_NORMAL; proc <= PROC_MAX; proc++)
        {
            fermeture_t f = fermer(&p, i % 2 ? &pile : NULL, proc, 300, 700 + i, true, i % 3 == 0);
            VERIFIER(!f.phases, "%s (processeur %d) : %d phases ne reviennent pas", PREREGLAGES[i].nom, proc, f.phases);
            VERIFIER(f.suite < -60, "%s (processeur %d) : la fin à %.0f dB du début", PREREGLAGES[i].nom, proc, f.suite);
            pire = f.suite > pire ? f.suite : pire;
        }
    }
    // Les réglages qui tournent le plus, un par un, contre la boucle ouverte.
    for (int cas = 0; cas < 6; cas++)
    {
        patch_t p = simple(FORME_SCIE);
        p.p[P_SUB] = 80;
        p.p[P_MIX] = 60;
        p.p[P_DESACCORD] = 57;
        pile_t q = { .voix = 7, .ecart = 50, .largeur = 100 };
        if (cas == 1)
            q.derive = 100;
        if (cas == 2 || cas == 3)
        {
            p.p[P_LFO_FORME] = cas == 2 ? LFO_TRIANGLE : LFO_HASARD;
            p.p[P_LFO_VITESSE] = 90;
            p.p[P_LFO_HAUTEUR] = 60;
            p.p[P_LFO_FILTRE] = 60;
        }
        if (cas == 5)
            p.p[P_FORME2] = FORME_BRUIT;
        fermeture_t f = fermer(&p, &q, PROC_NORMAL, 100, QUATRE_S, true, cas == 4);
        fermeture_t sans = fermer(&p, &q, PROC_NORMAL, 100, QUATRE_S, false, cas == 4);
        VERIFIER(!f.phases && f.suite < -60, "cas %d : %.0f dB, %d phases", cas, f.suite, f.phases);
        // La tête rejoint aussi la boucle gardée (le LFO au hasard, lui, y tire
        // une autre valeur).
        VERIFIER(cas == 3 || f.raccord < -40, "cas %d : la tête à %.0f dB de la boucle", cas, f.raccord);
        raccord = cas != 3 && f.raccord > raccord ? f.raccord : raccord;
        VERIFIER(sans.suite > -20 && sans.phases, "cas %d : l'essai ne voit pas une boucle ouverte (%.0f dB)", cas,
                 sans.suite);
        pire = f.suite > pire ? f.suite : pire;
        ouverte = sans.suite < ouverte ? sans.suite : ouverte;
    }
    printf("  la fin contre le début : %.0f dB au pire (la tête : %.0f) ; boucle ouverte : %.0f dB au mieux\n", pire,
           raccord, ouverte);

    // Une enveloppe qui mène encore la hauteur : chaque boucle se ferme sur
    // elle-même, sans attendre qu'elle se pose.
    patch_t p = simple(FORME_SCIE);
    p.p[P_HS] = 0;
    p.p[P_HD] = 110;
    p.p[P_ENV_MOD] = 100;
    p.p[P_GLISSE] = 90;
    static const pile_t trois = { .voix = 3, .ecart = 20 };
    fermeture_t f = fermer(&p, &trois, PROC_NORMAL, 50, 900, true, false);
    VERIFIER(!f.phases, "hauteur en mouvement : %d phases ne reviennent pas", f.phases);

    // Une note jouée au milieu d'une boucle s'accorde à la suivante.
    patch_t t = PREREGLAGES[prereglage_nomme("Chœur")].patch;
    t.p[P_AA] = 0;
    partir(&t, &pile);
    synthe_boucle(800, NULL);
    passer(123);
    synthe_note_on(0, 52, 100);
    passer(677 + 3 * 800);
    rendre(0, 1600);
    VERIFIER(!memcmp(G, G + 800 * BLOC, 800 * BLOC * sizeof(G[0])) && efficace(G, 800 * BLOC) > 100,
             "une note jouée en route ne boucle pas");
    synthe_boucle(0, NULL);
}

static void essai_boucle_hauteur(void)
{
    titre("la boucle fermée ne désaccorde pas : un demi-tour au plus");
    patch_t p = simple(FORME_SCIE);
    static const pile_t une = { .voix = 1 };
    for (int note = 24; note <= 96; note++)
    {
        partir(&p, &une);
        synthe_note_on(0, note, 100);
        passer(1);
        synthe_boucle(QUATRE_S, NULL);
        uint32_t avant = S.voix[0].ph1;
        uint64_t total = 0;
        for (int b = 0; b < QUATRE_S; b++)
        {
            passer(1);
            uint32_t ph = S.voix[0].ph1;
            total += (uint32_t)(ph - avant) % (1u << 31) | ((uint64_t)(uint32_t)(ph - avant) & (1u << 31));
            avant = ph;
        }
        double tours = freq(note) * QUATRE_S * BLOC / FREQ_ECH, ecart = S.voix[0].tour_q[0] / 4294967296.0 * QUATRE_S;
        VERIFIER(fabs(ecart) < 0.501, "note %d : %.3f tour ajouté", note, ecart);
        // Le nombre de tours se lit à la phase tant qu'un bloc en fait moins d'un.
        if (freq(note) < 1000)
            VERIFIER(!(uint32_t)total && fabs(total / 4294967296.0 - tours) < 0.55, "note %d : %.3f tours au lieu de %.3f",
                     note, total / 4294967296.0, tours);
        if (note == 45)
            VERIFIER(fabs(1200 * log2(1 + ecart / tours)) < 2, "110 Hz : %.2f centièmes",
                     1200 * log2(1 + ecart / tours));
        synthe_boucle(0, NULL);
    }
    // Entrer dans la boucle ne claque pas : le son d'un bloc à l'autre ne saute
    // pas plus qu'ailleurs.
    patch_t s = simple(FORME_SINUS);
    static const pile_t cinq = { .voix = 5, .ecart = 30, .largeur = 50, .derive = 100 };
    partir(&s, &cinq);
    synthe_note_on(0, 45, 100);
    passer(300);
    rendre(0, 500);
    synthe_boucle(1000, NULL);
    rendre(500, 1100);
    double pas = 0, couture = 0;
    for (int i = 2; i < 1600 * BLOC; i++)
    {
        double d = fabs(G[i] - 2 * G[i - 1] + G[i - 2]);    // la courbure : un saut s'y voit
        if (abs(i - 500 * BLOC) < 3 || abs(i - 1500 * BLOC) < 3)
            couture = d > couture ? d : couture;
        else
            pas = d > pas ? d : pas;
    }
    VERIFIER(couture <= pas * 1.05, "l'entrée dans la boucle saute : %.1f contre %.1f", couture, pas);
    synthe_boucle(0, NULL);

    // Le LFO et la dérive arrivent d'eux-mêmes à leur place au bout de la
    // boucle, sans y sauter ; le LFO, au tour entier le plus proche, un au moins.
    for (int v = 0; v < 128; v++)
    {
        synthe_param(0, P_LFO_VITESSE, v);
        synthe_boucle(700, NULL);
        passer(700);
        const piste_synthe_t *ps = &S.pistes[0];
        VERIFIER(abs((int32_t)(ps->lfo_phase - ps->lfo_depart)) <= 350, "LFO %d : %d de la fin au début", v,
                 (int32_t)(ps->lfo_phase - ps->lfo_depart));
        VERIFIER(abs((int32_t)(S.voix[0].derive[1] - S.voix[0].derive_depart[1])) <= 350, "la dérive saute");
        synthe_boucle(0, NULL);
        double hz = 0.05 * pow(400, v / 127.0), tours = hz * QUATRE_S * BLOC / FREQ_ECH;
        double attendu = 1000 * (tours < 1 ? 1 : floor(tours + 0.5)) / tours;
        int lu = synthe_boucle_lfo(0, QUATRE_S);
        VERIFIER(fabs(lu - attendu) <= 2 + attendu / 500, "LFO %d : %d ‰ au lieu de %.0f", v, lu, attendu);
    }
}

// Les voix

static void essai_partage(void)
{
    titre("le garde-fou : les notes se partagent les voix");
    patch_t p = simple(FORME_SCIE);
    static const pile_t cinq = { .voix = 5, .ecart = 20, .largeur = 80 };
    partir(&p, &cinq);
    VERIFIER(synthe_voix_permises() == 32, "le Lab permet %d voix", synthe_voix_permises());
    static const int NOTES[6] = { 48, 55, 60, 64, 67, 72 };
    for (int n = 0; n < 3; n++)
        synthe_note_on(0, NOTES[n], 100);
    VERIFIER(voix_de(-1, VOIX_TENUE) == 15, "trois notes : %d voix", voix_de(-1, VOIX_TENUE));

    // La limite baisse en jouant : chaque note en rend.
    for (int limite = 12; limite >= 3; limite--)
    {
        synthe_limiter_voix(limite);
        passer(2);
        int total = 0, moins = 99, plus = 0;
        for (int n = 0; n < 3; n++)
        {
            int k = voix_de(NOTES[n], VOIX_TENUE);
            total += k;
            moins = k < moins ? k : moins;
            plus = k > plus ? k : plus;
        }
        VERIFIER(total == limite && plus - moins <= 1, "limite %d : %d voix, de %d à %d par note", limite, total, moins,
                 plus);
    }
    // Celle qui reste à chaque note est la première : au milieu.
    for (int i = 0; i < VOIX_MAX; i++)
        VERIFIER(S.voix[i].etat != VOIX_TENUE || !S.voix[i].place, "une voix du bord est restée seule");

    // Un accord joué sous la limite : la même chose dès le départ.
    for (int limite = 4; limite <= 32; limite++)
        for (int notes = 1; notes <= 6; notes++)
        {
            partir(&p, &cinq);
            synthe_limiter_voix(limite);
            for (int n = 0; n < notes; n++)
                synthe_note_on(0, NOTES[n], 100);
            passer(2);
            int total = 0, moins = 99, plus = 0, sonnent = notes < limite ? notes : limite;
            for (int n = notes - sonnent; n < notes; n++)
            {
                int k = voix_de(NOTES[n], VOIX_TENUE);
                total += k;
                moins = k < moins ? k : moins;
                plus = k > plus ? k : plus;
            }
            VERIFIER(moins >= 1 && total <= limite && (plus == 5 || plus - moins <= 2),
                     "limite %d, %d notes : %d voix, de %d à %d par note", limite, notes, total, moins, plus);
            VERIFIER(total == (5 * notes < limite ? 5 * notes : limite) || plus - moins <= 1,
                     "limite %d, %d notes : %d voix seulement", limite, notes, total);
        }

    // Les octaves passent avant les voix du bord.
    static const pile_t octaves = { .voix = 7, .ecart = 20, .grave = 50, .aigu = 50 };
    partir(&p, &octaves);
    synthe_limiter_voix(4);
    synthe_note_on(0, 60, 100);
    int rangs = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat == VOIX_TENUE)
            rangs |= 1 << S.voix[i].uni;
    VERIFIER(rangs == (1 | 2 | 1 << RANG_GRAVE | 1 << RANG_AIGU), "quatre voix pour neuf : rangs %x", rangs);
}

static void essai_mono(void)
{
    titre("en mono, la pile suit la note, et change de taille en jouant");
    for (int jeu = JEU_MONO; jeu <= JEU_LEGATO; jeu++)
    {
        patch_t p = simple(FORME_SCIE);
        p.p[P_JEU] = (uint8_t)jeu;
        pile_t pile = { .voix = 3, .ecart = 20, .largeur = 50 };
        partir(&p, &pile);
        synthe_note_on(0, 48, 100);
        passer(50);
        VERIFIER(voix_de(48, VOIX_TENUE) == 3, "%d voix", voix_de(48, VOIX_TENUE));
        pile.voix = 6;
        pile.grave = 40;
        synthe_pile(0, &pile);
        synthe_note_on(0, 50, 100);
        VERIFIER(voix_de(50, VOIX_TENUE) == 7 && !voix_de(48, VOIX_TENUE), "la pile grandit : %d voix",
                 voix_de(50, VOIX_TENUE));
        passer(50);
        pile.voix = 2;
        synthe_pile(0, &pile);
        synthe_note_on(0, 52, 100);
        VERIFIER(voix_de(52, VOIX_TENUE) == 3 && voix_de(-1, VOIX_TENUE) == 3, "elle rapetisse : %d voix",
                 voix_de(52, VOIX_TENUE));
        passer(50);
        synthe_note_off(0, 52);
        VERIFIER(voix_de(50, VOIX_TENUE) == 3 && voix_de(-1, VOIX_TENUE) == 3, "revenir à la note tenue : %d voix",
                 voix_de(50, VOIX_TENUE));
        synthe_pile(0, NULL);
        synthe_note_on(0, 55, 100);
        VERIFIER(voix_de(55, VOIX_TENUE) == 1 && voix_de(-1, VOIX_TENUE) == 1, "plus de pile : %d voix",
                 voix_de(-1, VOIX_TENUE));
        synthe_note_off(0, 55);
        synthe_note_off(0, 50);
        synthe_note_off(0, 48);
        passer(200);
        VERIFIER(!synthe_voix_actives(), "%d voix restent", synthe_voix_actives());
    }
}

static void essai_sous_une_note(void)
{
    titre("les réglages s'entendent sous une note tenue, sans claquer");
    patch_t p = simple(FORME_SINUS);
    pile_t pile = { .voix = 5, .ecart = 10, .largeur = 0, .grave = 100 };
    partir(&p, &pile);
    synthe_note_on(0, 60, 100);
    passer(300);
    rendre(0, 300);
    double courbe = 0, saut = 0;
    for (int i = 2; i < 300 * BLOC; i++)
        courbe = fmax(courbe, fabs(D[i] - 2 * D[i - 1] + D[i - 2]));
    pile.ecart = 50;
    pile.largeur = 100;
    pile.grave = 0;
    synthe_pile(0, &pile);
    rendre(300, 300);
    for (int i = 300 * BLOC; i < 600 * BLOC; i++)
        saut = fmax(saut, fabs(D[i] - 2 * D[i - 1] + D[i - 2]));
    VERIFIER(saut < 1.6 * courbe, "un claquement : %.1f contre %.1f", saut, courbe);
    int bas = 1 << 20, haut = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat == VOIX_TENUE && S.voix[i].uni < PILE_MAX)
        {
            bas = S.voix[i].h1 < bas ? S.voix[i].h1 : bas;
            haut = S.voix[i].h1 > haut ? S.voix[i].h1 : haut;
        }
    VERIFIER(haut - bas == 256, "DETUNE à 50 : les bords à %d/256 de demi-ton", haut - bas);
    rendre(0, QUATRE_S);
    double grave;
    chercher(G, QUATRE_S * BLOC, freq(48), 2, &grave);
    VERIFIER(grave < 1, "LOW OCT à 0 : l'octave s'entend encore (%.1f)", grave);
}

static void essai_decaler(void)
{
    titre("le mouvement : le patch intact, tout à zéro le remet tel quel");
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        partir(&PREREGLAGES[i].patch, NULL);
        cuit_t avant = S.pistes[0].c;
        for (int k = 0; k < 200; k++)
        {
            decalage_t d = { rand() % 60000 - 30000, rand() % 2000 - 1000, rand() % 80000 - 40000,
                             rand() % 80000 - 40000, rand() % 33000 };
            synthe_decaler(0, &d);
            const cuit_t *c = &S.pistes[0].c;
            VERIFIER(c->pan_g >= 0 && c->pan_g <= 128 && c->pan_d >= 0 && c->pan_d <= 128 && c->stereo >= 0
                         && c->stereo <= 128 && c->volume >= 0 && c->volume <= avant.volume,
                     "un réglage déborde");
        }
        VERIFIER(!memcmp(synthe_lire_patch(0), &PREREGLAGES[i].patch, sizeof(patch_t)), "le patch a changé");
        synthe_decaler(0, NULL);
        VERIFIER(!memcmp(&avant, &S.pistes[0].c, sizeof(avant)), "%s : pas revenu", PREREGLAGES[i].nom);
    }
}

// Un jeu au hasard sous un garde-fou qui bouge, toujours assez haut pour une
// voix par note : chaque note tenue garde sa première voix, celle du milieu.
static void essai_partage_hasard(int premiere_graine, int derniere)
{
    titre("le partage des voix, au hasard");
    for (int g = premiere_graine; g <= derniere; g++)
    {
        uint32_t h = (uint32_t)g * 2654435761u;
        patch_t p = simple(FORME_SCIE);
        p.p[P_AR] = 60;
        pile_t pile = { .voix = 5, .ecart = 20 };
        partir(&p, &pile);
        int tenues[8], nb = 0;
        for (int k = 0; k < 200; k++)
        {
            int geste = (hasard_suivant(&h) >> 8) % 8, x = (int)(hasard_suivant(&h) >> 8) & 0xFFFF;
            if (geste < 4 && nb < 8)
            {
                int note = 40 + x % 40;
                bool deja = false;
                for (int i = 0; i < nb; i++)
                    deja |= tenues[i] == note;
                synthe_note_on(0, note, 100);
                if (!deja)
                    tenues[nb++] = note;
            }
            else if (geste < 6 && nb)
            {
                int i = x % nb;
                synthe_note_off(0, tenues[i]);
                tenues[i] = tenues[--nb];
            }
            else if (geste == 6)
                synthe_limiter_voix(8 + x % 25);
            else
            {
                pile.voix = (uint8_t)(1 + x % 7);
                pile.grave = (uint8_t)(x & 256 ? 50 : 0);
                pile.aigu = (uint8_t)(x & 512 ? 50 : 0);
                synthe_pile(0, &pile);
            }
            passer(1 + x % 40);
            for (int i = 0; i < nb; i++)
            {
                int premiere = 0;
                for (int v = 0; v < VOIX_MAX; v++)
                    premiere += S.voix[v].etat == VOIX_TENUE && S.voix[v].note == tenues[i] && !S.voix[v].uni;
                VERIFIER(premiere == 1, "graine %d, geste %d : la note %d a %d première voix", g, k, tenues[i], premiere);
            }
        }
    }
}

// Des gestes au hasard : jamais une voix de trop, jamais une note qui reste.
static void essai_hasard(int premiere_graine, int derniere)
{
    titre("des gestes au hasard");
    for (int g = premiere_graine; g <= derniere; g++)
    {
        uint32_t h = (uint32_t)g * 2654435761u;
#define TIRER(n) ((int)(hasard_suivant(&h) >> 8) % (n))
        synthe_init();
        bool tenue[128] = { false };
        int avant = echecs;
        for (int k = 0; k < 150; k++)
        {
            int note = 30 + TIRER(60);
            switch (TIRER(12))
            {
                case 0:
                {
                    pile_t q = { (uint8_t)TIRER(9), (uint8_t)TIRER(60), (uint8_t)TIRER(110), (uint8_t)TIRER(110),
                                 (uint8_t)(TIRER(2) * TIRER(110)), (uint8_t)(TIRER(2) * TIRER(110)), (uint8_t)TIRER(3) };
                    synthe_pile(0, TIRER(5) ? &q : NULL);
                    break;
                }
                case 1:
                    synthe_limiter_voix(1 + TIRER(32));
                    break;
                case 2:
                    synthe_boucle(TIRER(3) ? TIRER(60) : 0, NULL);
                    break;
                case 3:
                {
                    decalage_t d = { TIRER(1 << 17) - (1 << 16), TIRER(1 << 17) - (1 << 16), TIRER(1 << 17) - (1 << 16),
                                     TIRER(1 << 17) - (1 << 16), TIRER(1 << 16) - (1 << 14) };
                    synthe_decaler(0, &d);
                    break;
                }
                case 4:
                {
                    patch_t p = PREREGLAGES[TIRER(NB_PREREGLAGES)].patch;
                    p.p[P_JEU] = 0;
                    p.p[P_AS] = 100;
                    synthe_patch(0, &p);
                    break;
                }
                case 5:
                    synthe_processeur(1 + TIRER(3));
                    break;
                case 6:
                {
                    // Sauf le jeu : passer de poly à mono sous un accord tenu en
                    // laisse des notes, pile ou pas (déjà dans TakoTakt DS).
                    int id = TIRER(NB_PARAMS), valeur = TIRER(128);
                    if (id != P_JEU)
                        synthe_param(0, id, valeur);
                    break;
                }
                case 7: case 8:
                    for (int n = 0; n < 128; n++)
                        if (tenue[n] && TIRER(2))
                        {
                            synthe_note_off(0, n);
                            tenue[n] = false;
                        }
                    break;
                default:
                    synthe_note_on(0, note, 1 + TIRER(127));
                    tenue[note] = true;
                    break;
            }
            passer(TIRER(8));
            passer(1);
            int actives = 0;
            for (int i = 0; i < VOIX_MAX; i++)
                actives += S.voix[i].etat != VOIX_LIBRE;
            VERIFIER(actives <= synthe_voix_permises(), "graine %d, geste %d : %d voix pour %d", g, k, actives,
                     synthe_voix_permises());
        }
        // Tout lâché : tout se tait, quels qu'aient été la pile, le jeu et la limite.
        synthe_param(0, P_AR, 0);
        for (int n = 0; n < 128; n++)
            synthe_note_off(0, n);
        passer(300);
        VERIFIER(!synthe_voix_actives(), "graine %d : %d voix restent", g, synthe_voix_actives());
        if (echecs > avant + 3)
            break;
    }
}

static void essai_jeu_change(void)
{
    titre("le jeu changé sous un accord : la dernière note garde toute sa pile, octaves comprises");
    for (int jeu = JEU_MONO; jeu <= JEU_LEGATO; jeu++)
    {
        patch_t p = simple(FORME_SCIE);
        pile_t pile = { .voix = 3, .ecart = 20, .largeur = 50, .grave = 40, .aigu = 40 };
        partir(&p, &pile);
        synthe_note_on(0, 48, 100);
        synthe_note_on(0, 52, 100);
        synthe_note_on(0, 55, 100);
        passer(50);
        VERIFIER(voix_de(-1, VOIX_TENUE) == 15, "l'accord en Poly : %d voix", voix_de(-1, VOIX_TENUE));
        synthe_param(0, P_JEU, jeu);
        VERIFIER(voix_de(55, VOIX_TENUE) == 5 && voix_de(-1, VOIX_TENUE) == 5,
                 "au changement : %d voix sur la dernière note, %d tenues en tout", voix_de(55, VOIX_TENUE),
                 voix_de(-1, VOIX_TENUE));
        passer(50);
        synthe_note_off(0, 55);
        VERIFIER(voix_de(52, VOIX_TENUE) == 5 && voix_de(-1, VOIX_TENUE) == 5,
                 "la note lâchée : %d voix reviennent à celle d'avant", voix_de(52, VOIX_TENUE));
        synthe_note_off(0, 52);
        synthe_note_off(0, 48);
        passer(300);
        VERIFIER(!synthe_voix_actives(), "%d voix restent", synthe_voix_actives());
    }
}

int main(int argc, char **argv)
{
    // « ./pile 1000 2000 » : seulement les essais au hasard, sur ces graines.
    if (argc > 2)
    {
        essai_partage_hasard(atoi(argv[1]), atoi(argv[2]));
        essai_hasard(atoi(argv[1]), atoi(argv[2]));
        printf("%d essais, %d échecs\n", essais, echecs);
        return echecs ? 1 : 0;
    }
    essai_sans_pile();
    essai_une_voix();
    essai_raies();
    essai_octaves();
    essai_largeur();
    essai_niveau();
    essai_derive();
    essai_phase();
    essai_boucle();
    essai_boucle_hauteur();
    essai_partage();
    essai_mono();
    essai_jeu_change();
    essai_sous_une_note();
    essai_decaler();
    essai_partage_hasard(1, 160);
    essai_hasard(1, 300);
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}

#endif
