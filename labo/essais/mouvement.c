// TakoTakt Lab : essais de MOTION (labo/source/moteur/mouvement.c).
//
// Seul, sans le Makefile du Lab, depuis labo/essais :
// cc -std=gnu11 -O1 -g -Wall -Wextra -Wno-deprecated-declarations -fsanitize=address,undefined -fno-sanitize-recover=undefined -DESSAI_HOTE -DLABO -DNB_VOIX_MAX=32 -I../source -I../../source -o mouvement mouvement.c ../source/moteur/mouvement.c ../../source/coeur/synthe.c ../../source/coeur/rendu.itcm.arm.c ../../source/coeur/batterie.arm.c -lm && ./mouvement

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "coeur/synthe_interne.h"
#include "moteur/mouvement.h"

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

#define QUATRE_S 4091           // une boucle de 4 s, en blocs
static float G[3 * QUATRE_S * BLOC], D[3 * QUATRE_S * BLOC];

static const char *const VERS[NB_VERS] = { "coupure", "pano", "hauteur", "largeur", "niveau" };

// Des blocs joués comme le fera le Lab : le mouvement, puis le synthé.
static void jouer(int debut, int blocs)
{
    for (int b = 0; b < blocs; b++)
    {
        int16_t s[2 * BLOC];
        mouvement_bloc(0);
        synthe_bloc(s);
        for (int i = 0; i < BLOC && debut >= 0; i++)
        {
            G[(debut + b) * BLOC + i] = s[2 * i];
            D[(debut + b) * BLOC + i] = s[2 * i + 1];
        }
    }
}

static double efficace(const float *x, int bloc, int blocs)
{
    double s = 0;
    for (int i = bloc * BLOC; i < (bloc + blocs) * BLOC; i++)
        s += (double)x[i] * x[i];
    return sqrt(s / (blocs * BLOC));
}

static double db(double x)
{
    return 20 * log10(x > 1e-9 ? x : 1e-9);
}

// Deux scies tenues, le filtre à mi-course.
static patch_t patch_essai(void)
{
    patch_t p;
    memset(&p, 0, sizeof(p));
    patch_completer(&p);
    p.p[P_DEMITONS] = 24;
    p.p[P_DESACCORD] = 50;
    p.p[P_COUPURE] = 64;
    p.p[P_RESO] = 30;
    p.p[P_ENV_FILTRE] = 64;
    p.p[P_FS] = p.p[P_AS] = 127;
    p.p[P_VOLUME] = 90;
    p.p[P_PAN] = 64;
    patch_depuis_v9(&p);        // les réglages d'après les 40 premiers : neutres
    return p;
}

static void partir(const mouvement_t m[NB_MOUVEMENTS], int blocs, const pile_t *pile)
{
    patch_t p = patch_essai();
    synthe_init();
    synthe_volume(60);
    synthe_patch(0, &p);
    synthe_pile(0, pile);
    mouvement_regler(m, blocs);
    mouvement_placer(0);
    jouer(-1, 1);               // le volume prend sa valeur dans le silence
    mouvement_placer(0);
}

static void essai_courbes(void)
{
    titre("les courbes : dans leurs bornes, des tours entiers");
    static const int BLOCS[] = { 1, 2, 7, 1023, QUATRE_S, 8183 };
    static const uint8_t PLANCHE[NB_TOURS] = { 1, 2, 3, 4, 6, 8 };      // Push-Motion
    VERIFIER(!memcmp(PLANCHE, MOUVEMENT_TOURS, sizeof(PLANCHE)), "pas les tours de la planche");
    for (int l = 0; l < 6; l++)
        for (int a = 0; a < NB_ALLURES; a++)
            for (int t = 0; t < NB_TOURS; t++)
            {
                mouvement_t m = { VERS_COUPURE, (uint8_t)a, (uint8_t)t, 100 };
                int n = BLOCS[l], tours = MOUVEMENT_TOURS[t], montees = 0;
                int32_t bas = 1 << 20, haut = -(1 << 20), bond = 0;
                for (int b = 0; b < n; b++)
                {
                    int32_t v = mouvement_valeur(&m, b, n), w = mouvement_valeur(&m, b + 1, n);
                    bas = v < bas ? v : bas;
                    haut = v > haut ? v : haut;
                    bond = abs(w - v) > bond ? abs(w - v) : bond;
                    // Un tour : une montée par le milieu (la scie n'en a pas d'autre).
                    montees += v < 0 && w >= 0;
                    double p = fmod((double)b * tours / n, 1), attendu;
                    switch (a)
                    {
                        case ALLURE_SINUS: attendu = sin(2 * M_PI * p); break;
                        case ALLURE_TRIANGLE: attendu = 1 - 4 * fabs(p - 0.5); break;
                        case ALLURE_SCIE: attendu = 2 * p - 1; break;
                        default: attendu = p < 0.5 ? 1 : -1; break;
                    }
                    VERIFIER(fabs(v / 32767.0 - attendu) < 4e-4 || fabs(p - 0.5) < 1e-9,
                             "allure %d, %d tours sur %d, bloc %d : %.4f au lieu de %.4f", a, tours, n, b, v / 32767.0,
                             attendu);
                }
                VERIFIER(bas >= -32767 && haut <= 32767, "de %d à %d", bas, haut);
                // La courbe d'un écran, sans division : la même formule.
                int16_t trace[241];
                mouvement_tracer(&m, trace, 240);
                double pire = 0;
                for (int x = 0; x <= 240; x++)
                {
                    double p = x < 240 ? fmod(x * tours / 240.0, 1) : 1 - 1e-9;
                    double vrai = a == ALLURE_SINUS ? sin(2 * M_PI * p) : a == ALLURE_TRIANGLE ? 1 - 4 * fabs(p - 0.5)
                                  : a == ALLURE_SCIE ? 2 * p - 1 : p < 0.5 ? 1 : -1;
                    bool saut = a >= ALLURE_SCIE && x < 240 && (p < 1e-6 || p > 1 - 1e-6 || fabs(p - 0.5) < 1e-6);
                    if (!saut)
                        pire = fmax(pire, fabs(trace[x] / 32767.0 - vrai));
                }
                VERIFIER(pire < 1e-3, "allure %d, %d tours : la courbe tracée à %.4f", a, tours, pire);
                VERIFIER(mouvement_valeur(&m, n, n) == mouvement_valeur(&m, 0, n), "la fin n'est pas le début");
                if (n < 1000)
                    continue;
                VERIFIER(montees == tours, "allure %d : %d tours au lieu de %d", a, montees, tours);
                VERIFIER(bas < -32000 && haut > 32000, "allure %d : de %d à %d seulement", a, bas, haut);
                VERIFIER(a > ALLURE_TRIANGLE || bond <= 32768 * 7 * tours / n + 1, "allure %d : un bond de %d", a, bond);
            }
}

static void essai_eteint(void)
{
    titre("éteint : le son tel quel, à l'octet, et le patch jamais touché");
    static const mouvement_t rien[NB_MOUVEMENTS] = { { VERS_COUPURE, 0, 0, 0 }, { VERS_HAUTEUR, 0, 3, 0 } };
    static const mouvement_t fort[NB_MOUVEMENTS] = { { VERS_COUPURE, 0, 0, 80 }, { VERS_PANO, 1, 2, 60 } };
    int n = 400 * BLOC;
    // Sans jamais passer par MOTION, puis éteint, puis une profondeur de 0.
    for (int cas = 0; cas < 3; cas++)
    {
        partir(cas == 2 ? rien : NULL, 1000, NULL);
        synthe_note_on(0, 45, 100);
        for (int b = 0; b < 400; b++)
        {
            int16_t s[2 * BLOC];
            if (cas)
                mouvement_bloc(0);
            synthe_bloc(s);
            for (int i = 0; i < BLOC; i++)
            {
                float *x = cas ? D : G;
                x[b * BLOC + i] = s[2 * i];
            }
        }
        VERIFIER(!cas || !memcmp(G, D, n * sizeof(G[0])), "cas %d : un autre son", cas);
        VERIFIER(efficace(G, 0, 400) > 100, "muet");
    }
    // Allumé puis éteint : ce que lit le rendu revient exactement.
    partir(NULL, 0, NULL);
    cuit_t avant = S.pistes[0].c;
    patch_t patch = patch_essai();
    mouvement_regler(fort, 1000);
    jouer(-1, 300);
    VERIFIER(memcmp(&avant, &S.pistes[0].c, sizeof(avant)), "les mouvements ne font rien");
    VERIFIER(!memcmp(synthe_lire_patch(0), &patch, sizeof(patch)), "le patch a changé");
    mouvement_regler(NULL, 0);
    jouer(-1, 1);
    VERIFIER(!memcmp(&avant, &S.pistes[0].c, sizeof(avant)), "éteint, quelque chose reste");
}

static void essai_filtre(void)
{
    titre("un tour sur la coupure : le filtre s'ouvre, se ferme, revient à sa place");
    for (int t = 0; t < NB_TOURS; t++)
    {
        const mouvement_t m[NB_MOUVEMENTS] = { { VERS_COUPURE, ALLURE_SINUS, (uint8_t)t, 50 }, { 0, 0, 0, 0 } };
        int tours = MOUVEMENT_TOURS[t];
        partir(m, QUATRE_S, NULL);
        patch_t p = patch_essai();
        int32_t regle = 20 * 256 + p.p[P_COUPURE] * 112 * 256 / 127, debut = 0, plus = 0, moins = 1 << 20, bond = 0, vu = 0;
        synthe_note_on(0, 33, 100);
        for (int b = 0; b <= QUATRE_S; b++)
        {
            jouer(b, 1);
            int32_t c = S.pistes[0].c.coupure;
            if (!b)
                debut = c;
            else
                bond = abs(c - vu) > bond ? abs(c - vu) : bond;
            vu = c;
            plus = c > plus ? c : plus;
            moins = c < moins ? c : moins;
            // La fin de la boucle : le bloc qui suit est le premier.
            VERIFIER(b < QUATRE_S || c == debut, "%d tours : la coupure finit à %d au lieu de %d", tours, c, debut);
        }
        VERIFIER(debut == regle, "%d tours : la boucle commence à %d, le réglage est à %d", tours, debut, regle);
        // DEPTH à 50 : deux octaves de part et d'autre.
        VERIFIER(abs(plus - regle - 24 * 256) < 16 && abs(regle - moins - 24 * 256) < 16,
                 "%d tours : de %.1f à %+.1f demi-tons", tours, (moins - regle) / 256.0, (plus - regle) / 256.0);
        // Jamais de marche : moins d'un dixième de demi-ton par bloc à un tour.
        VERIFIER(bond <= 25 * tours, "%d tours : la coupure saute de %d/256 de demi-ton", tours, bond);
    }
    // Ce qu'on entend : plus fort au quart du tour qu'aux trois quarts, et au
    // même niveau d'une boucle à l'autre.
    const mouvement_t m[NB_MOUVEMENTS] = { { VERS_COUPURE, ALLURE_SINUS, 0, 50 }, { 0, 0, 0, 0 } };
    partir(m, QUATRE_S, NULL);
    synthe_note_on(0, 60, 100);
    jouer(-1, QUATRE_S);
    jouer(0, 2 * QUATRE_S);
    double ouvert = efficace(G, QUATRE_S / 4 - 50, 100), ferme = efficace(G, 3 * QUATRE_S / 4 - 50, 100);
    // Fermé à 165 Hz sous un do de 262 : deux tiers d'octave à 12 dB, au moins 8.
    VERIFIER(db(ouvert / ferme) > 8, "ouvert contre fermé : %.1f dB", db(ouvert / ferme));
    for (int b = 0; b + 100 <= QUATRE_S; b += 100)
    {
        double e = db(efficace(G, b, 100) / efficace(G, QUATRE_S + b, 100));
        VERIFIER(fabs(e) < 0.2, "bloc %d : %.2f dB d'une boucle à l'autre", b, e);
    }
}

static void essai_destinations(void)
{
    titre("TO : chaque destination bouge comme il faut, et revient");
    static const pile_t pile = { .voix = 5, .ecart = 30, .largeur = 50 };
    // Le pano : tout à droite au quart du tour, tout à gauche aux trois quarts
    // (il va par 1/128 et glisse sur 15 ms : à 2 % près).
    mouvement_t m[NB_MOUVEMENTS] = { { VERS_PANO, ALLURE_SINUS, 0, 100 }, { 0, 0, 0, 0 } };
    partir(m, 2000, NULL);
    synthe_note_on(0, 50, 100);
    jouer(0, 2100);
    VERIFIER(efficace(G, 480, 40) < 0.02 * efficace(D, 480, 40), "au quart du tour, le son n'est pas tout à droite");
    VERIFIER(efficace(D, 1480, 40) < 0.02 * efficace(G, 1480, 40), "aux trois quarts, pas tout à gauche");
    VERIFIER(fabs(db(efficace(G, 1990, 20) / efficace(D, 1990, 20))) < 0.6, "à la fin, pas au centre");

    // Le niveau : du silence (le bas du triangle) à celui du réglage.
    m[0] = (mouvement_t){ VERS_NIVEAU, ALLURE_TRIANGLE, 0, 100 };
    partir(NULL, 0, NULL);
    synthe_note_on(0, 50, 100);
    jouer(-1, 200);
    jouer(0, 100);
    double plein = efficace(G, 0, 100);
    partir(m, 2000, NULL);
    synthe_note_on(0, 50, 100);
    jouer(0, 2100);
    VERIFIER(fabs(db(efficace(G, 990, 40) / plein)) < 0.5, "au plus fort : %.1f dB du réglage",
             db(efficace(G, 990, 40) / plein));
    VERIFIER(db(efficace(G, 1995, 10) / plein) < -30, "au plus bas : %.1f dB", db(efficace(G, 1995, 10) / plein));
    for (int b = 0; b < 2100; b += 50)
        VERIFIER(efficace(G, b, 50) < plein * 1.05, "le niveau dépasse son réglage");

    // La hauteur, au carré : 12 demi-tons à 100, 3 à 50, 12 centièmes à 10.
    static const int PROFONDEURS[3] = { 100, 50, 10 };
    for (int k = 0; k < 3; k++)
    {
        int prof = PROFONDEURS[k];
        m[0] = (mouvement_t){ VERS_HAUTEUR, ALLURE_SINUS, 1, (uint8_t)prof };
        partir(m, 2000, NULL);
        synthe_note_on(0, 60, 100);
        int bas = 1 << 20, haut = 0;
        for (int b = 0; b < 2000; b++)
        {
            int prevue = mouvement_hauteur(0, 1);       // le bloc qui vient
            jouer(-1, 1);
            int h = S.voix[0].h1;
            VERIFIER(h == (60 << 8) + prevue && mouvement_hauteur(0, 0) == prevue,
                     "bloc %d : la hauteur prévue %d, jouée %d", b, prevue, h - (60 << 8));
            bas = h < bas ? h : bas;
            haut = h > haut ? h : haut;
        }
        double attendu = 12 * prof * prof / 10000.0;
        VERIFIER(fabs((haut - (60 << 8)) / 256.0 - attendu) < 0.02 && fabs(((60 << 8) - bas) / 256.0 - attendu) < 0.02,
                 "DEPTH %d : %+.2f, %+.2f demi-tons au lieu de %.2f", prof, (haut - (60 << 8)) / 256.0,
                 (bas - (60 << 8)) / 256.0, attendu);
    }

    // La largeur : celle de la pile, puis celle de l'unisson du patch.
    for (int unisson = 0; unisson < 2; unisson++)
    {
        m[0] = (mouvement_t){ VERS_LARGEUR, ALLURE_CARRE, 0, 50 };
        partir(m, QUATRE_S, unisson ? NULL : &pile);
        if (unisson)
        {
            synthe_param(0, P_UNISSON, 1);
            synthe_param(0, P_ECART, 100);
            synthe_param(0, P_STEREO, 64);
        }
        synthe_note_on(0, 60, 100);
        jouer(0, QUATRE_S);
        double c[2];
        for (int moitie = 0; moitie < 2; moitie++)
        {
            double gd = 0, gg = 0, dd = 0;
            for (int i = (moitie * QUATRE_S / 2 + 100) * BLOC; i < ((moitie + 1) * QUATRE_S / 2 - 10) * BLOC; i++)
            {
                gd += (double)G[i] * D[i];
                gg += (double)G[i] * G[i];
                dd += (double)D[i] * D[i];
            }
            c[moitie] = gd / sqrt(gg * dd);
        }
        VERIFIER(c[0] < 0.75 && c[1] > 0.995, "unisson %d : corrélation %.2f large, %.3f étroit", unisson, c[0], c[1]);
    }
}

static void essai_boucle(void)
{
    titre("la boucle fermée avec MOTION : la fin rejoint le début");
    static const pile_t pile = { .voix = 5, .ecart = 18, .largeur = 60, .derive = 40, .aigu = 20 };
    double pire = -999;
    for (int vers = 0; vers < NB_VERS; vers++)
        for (int allure = 0; allure < NB_ALLURES; allure++)
        {
            const mouvement_t m[NB_MOUVEMENTS] = { { (uint8_t)vers, (uint8_t)allure, (uint8_t)(allure + 1), 60 },
                                                   { VERS_HAUTEUR, ALLURE_SINUS, 5, 15 } };
            const int n = 1023;
            partir(m, n, &pile);
            synthe_note_on(0, 45, 100);
            synthe_note_on(0, 52, 100);
            jouer(-1, 250);
            synthe_boucle(n, mouvement_hauteur);
            jouer(-1, n);
            jouer(0, 2 * n);
            double e = 0, t = 0;
            for (int i = 0; i < n * BLOC; i++)
            {
                double dg = G[i] - G[n * BLOC + i], dd = D[i] - D[n * BLOC + i];
                e += dg * dg + dd * dd;
                t += (double)G[i] * G[i] + (double)D[i] * D[i];
            }
            double suite = db(sqrt(e / t));
            VERIFIER(suite < -60, "%s, allure %d : la fin à %.0f dB du début", VERS[vers], allure, suite);
            pire = suite > pire ? suite : pire;
            synthe_boucle(0, NULL);
        }
    printf("  la fin contre le début : %.0f dB au pire\n", pire);
}

static void essai_reglages(void)
{
    titre("les réglages en jouant : la place reste, rien ne déborde");
    mouvement_t m[NB_MOUVEMENTS] = { { VERS_COUPURE, ALLURE_SINUS, 0, 50 }, { VERS_PANO, ALLURE_TRIANGLE, 2, 20 } };
    partir(m, 4000, NULL);
    jouer(-1, 1000);
    VERIFIER(mouvement_place() == 1000, "place %d", mouvement_place());
    mouvement_regler(m, 2000);          // la boucle deux fois plus courte : toujours au quart
    VERIFIER(mouvement_place() == 500, "place %d après une boucle plus courte", mouvement_place());
    mouvement_regler(m, 4000);
    VERIFIER(mouvement_place() == 1000, "place %d après une boucle plus longue", mouvement_place());

    uint32_t h = 12345;
#define TIRER(n) ((int)(hasard_suivant(&h) >> 8) % (n))
    static const pile_t pile = { .voix = 3, .ecart = 18, .largeur = 60 };
    partir(NULL, 0, &pile);
    for (int k = 0; k < 3000; k++)
    {
        for (int i = 0; i < NB_MOUVEMENTS; i++)
            m[i] = (mouvement_t){ (uint8_t)TIRER(256), (uint8_t)TIRER(256), (uint8_t)TIRER(256), (uint8_t)TIRER(256) };
        mouvement_regler(TIRER(6) ? m : NULL, TIRER(10) ? 1 + TIRER(9000) : 0);
        if (!TIRER(8))
            mouvement_placer(TIRER(20000) - 5000);
        if (!TIRER(8))
            synthe_note_on(0, TIRER(128), 1 + TIRER(127));
        if (!TIRER(8))
            synthe_relacher_tout();
        jouer(-1, 1 + TIRER(4));
        const cuit_t *c = &S.pistes[0].c;
        VERIFIER(c->pan_g >= 0 && c->pan_g <= 128 && c->pan_d >= 0 && c->pan_d <= 128 && c->volume >= 0
                     && c->volume < 32768 && c->pile_largeur >= 0 && c->pile_largeur <= 32768,
                 "tirage %d : un réglage déborde", k);
    }
}

int main(void)
{
    essai_courbes();
    essai_eteint();
    essai_filtre();
    essai_destinations();
    essai_boucle();
    essai_reglages();
    printf("%d essais, %d échecs\n", essais, echecs);
    return echecs ? 1 : 0;
}
