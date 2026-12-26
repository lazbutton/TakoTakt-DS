// TakoTakt Lab : essais de la prise au micro, sur le Mac.
//
//   make -C labo/essais prise && (cd labo/essais && ./prise)
//
// Des prises fabriquées (faux_micro.h : une voix, un coup, un signal trop
// fort, un zéro décalé, du souffle, 12 bits), dont on sait tout, passent par
// prise.c : les bords à 10 ms près, le niveau, l'écrêtage là où il est, la
// note à 3 centièmes près ou « pas de note », la boucle sans saut, la capture
// (Hold, Sound et son quart de seconde d'avant). Le vrai micro, lui, ne
// s'entend que sur la console (labo/arm7/essai).
//
// Tout passe deux fois : comme la DS (16 kHz), puis comme l'iPhone (une machine
// forte : 32 kHz, 60 s). Puis les deux se comparent, sur les mêmes sons.
//
// « build/prise 4000 » : autant de graines (100 sinon) pour chaque essai au hasard ;
// « build/prise 4000 note » : pour les seuls essais dont le titre dit « note »
// (de quoi en lancer plusieurs à la fois).

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "faux_micro.h"
#include "moteur/moteur.h"

static int echecs, essais;
static int graines = 100;

#define VERIFIER(cond, ...)                                                                                            \
    do                                                                                                                 \
    {                                                                                                                  \
        essais++;                                                                                                      \
        if (!(cond))                                                                                                   \
        {                                                                                                              \
            echecs++;                                                                                                  \
            printf("  ÉCHEC %s:%d : ", __FILE__, __LINE__);                                                            \
            printf(__VA_ARGS__);                                                                                       \
            printf("\n");                                                                                              \
        }                                                                                                              \
    } while (0)

static const char *choix;

// Faux : pas celui qu'on a demandé.
static bool titre(const char *t)
{
    if (choix && !strstr(t, choix))
        return false;
    printf("[prise, %d kHz] %s\n", prise_freq() > 24000 ? 32 : 16, t);
    return true;
}

#define MS(ms)   ((uint32_t)((ms) * prise_freq() / 1000.0))
#define EN_MS(t) ((t) * 1000.0 / prise_freq())

// Une longueur de la DS, à la fréquence d'ici.
#define T(trames) ((trames) * (prise_freq() / PRISE_FREQ))

static double entre(double bas, double haut) { return bas + (haut - bas) * faux_hasard(); }

// Une prise fabriquée : x en réels, pcm ce que rend le convertisseur. Le
// tampon a juste sa taille : AddressSanitizer voit ce qui en sort.
typedef struct
{
    double *x;
    int16_t *pcm;
    uint32_t nb;
    faux_fond_t fond;
    prise_t p;
} cas_t;

static void ouvrir(cas_t *c, uint32_t nb, double souffle, double zero)
{
    c->nb = nb;
    c->x = calloc(nb + 1, sizeof(double));
    c->pcm = malloc((nb ? nb : 1) * sizeof(int16_t));
    c->fond = (faux_fond_t){ souffle, zero };
}

static void traiter(cas_t *c, depart_t depart)
{
    faux_convertir(c->x, c->nb, &c->fond, c->pcm);
    prise_traiter(&c->p, c->pcm, c->nb, depart);
}

static void fermer(cas_t *c)
{
    free(c->x);
    free(c->pcm);
}

static int crete_de(const int16_t *x, uint32_t de, uint32_t a)
{
    int m = 0;
    for (uint32_t i = de; i < a; i++)
        if (abs(x[i]) > m)
            m = abs(x[i]);
    return m;
}

// ---------------------------------------------------------------------------

static void essai_bords(void)
{
    if (!titre("le silence des deux bouts, à 10 ms près"))
        return;
    double pire = 0.0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        double force = entre(1500, 30000);
        uint32_t debut = MS(entre(200, 700)), fin = debut + MS(entre(250, 2500));
        // Le souffle, de 60 à 30 dB sous la voix.
        ouvrir(&c, fin + MS(entre(120, 700)), force * pow(10.0, -entre(30, 60) / 20.0) / 3.0, entre(-3000, 3000));
        faux_voix_t v = { .note = entre(45, 80),
                          .debut = debut,
                          .fin = fin,
                          .attaque = entre(0.002, 0.03),
                          .relache = entre(0.01, 0.05),
                          .force = force };
        faux_voix(c.x, c.nb, &v);
        traiter(&c, DEPART_TENU);
        double a = EN_MS((double)c.p.debut - debut), b = EN_MS((double)c.p.fin - fin);
        pire = fmax(pire, fmax(fabs(a), fabs(b)));
        VERIFIER(!c.p.vide && fabs(a) <= 10.0 && fabs(b) <= 10.0, "graine %d : %.1f ms au début, %.1f à la fin", g, a,
                 b);
        VERIFIER(a <= 1.0, "graine %d : l'attaque coupée de %.1f ms", g, a);
        fermer(&c);
    }
    printf("  le pire : %.1f ms\n", pire);

    // Un coup : l'attaque est tout.
    for (int g = 0; g < graines; g++)
    {
        faux_graine(1000 + g);
        cas_t c;
        uint32_t debut = MS(entre(200, 900));
        ouvrir(&c, debut + MS(entre(400, 900)), entre(5, 40), entre(-3000, 3000));
        faux_frappe(c.x, c.nb, debut, entre(9000, 30000), entre(8, 60), 0);
        traiter(&c, DEPART_TENU);
        double a = EN_MS((double)c.p.debut - debut);
        VERIFIER(a <= 0.2 && a >= -10.0, "coup, graine %d : %.1f ms", g, a);
        VERIFIER(c.p.fin < c.nb, "coup, graine %d : le silence d'après est gardé", g);
        fermer(&c);
    }
}

static void essai_bruit_du_doigt(void)
{
    if (!titre("le bruit du doigt, au début et à la fin"))
        return;
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        uint32_t debut = MS(entre(260, 600)), fin = debut + MS(entre(300, 1500));
        ouvrir(&c, fin + MS(300), entre(5, 40), 500);
        faux_voix_t v = {
            .note = 60, .debut = debut, .fin = fin, .attaque = 0.01, .relache = 0.02, .force = entre(5000, 20000)
        };
        faux_voix(c.x, c.nb, &v);
        // Plus fort que la voix, et il écrête : ni le niveau ni « trop forte » ne doivent s'y fier.
        faux_frappe(c.x, c.nb, MS(entre(5, 100)), 60000, 3, 0);
        faux_frappe(c.x, c.nb, c.nb - MS(entre(15, 50)), 60000, 3, 0);
        traiter(&c, DEPART_TENU);
        VERIFIER(fabs(EN_MS((double)c.p.debut - debut)) <= 10.0, "graine %d : début à %.0f ms de la voix", g,
                 EN_MS((double)c.p.debut - debut));
        VERIFIER(fabs(EN_MS((double)c.p.fin - fin)) <= 10.0, "graine %d : fin à %.0f ms de la voix", g,
                 EN_MS((double)c.p.fin - fin));
        VERIFIER(!c.p.nb_ecretees && !c.p.trop_forte, "graine %d : l'écrêtage du doigt compté", g);
        // Hors de ce qu'on garde, il sature au niveau remonté, sans se replier.
        int replis = 0;
        for (uint32_t i = 0; i < c.nb; i++)
            replis += fabs(c.x[i]) > 25000 && c.x[i] * c.pcm[i] < 0;
        VERIFIER(!replis, "graine %d : %d trames repliées", g, replis);
        VERIFIER(crete_de(c.pcm, c.p.debut, c.p.fin) > 32000, "graine %d : la voix à %d dB", g,
                 prise_db(crete_de(c.pcm, c.p.debut, c.p.fin)));
        fermer(&c);
    }

    // Un coup seul, dès le début, n'est pas le bruit du doigt.
    faux_graine(3);
    cas_t c;
    ouvrir(&c, MS(1000), 20, 0);
    faux_frappe(c.x, c.nb, MS(60), 20000, 8, 0);
    traiter(&c, DEPART_TENU);
    VERIFIER(EN_MS(c.p.debut) >= 50.0 && EN_MS(c.p.debut) <= 60.2 && EN_MS(c.p.fin) < 200.0,
             "un coup seul : %.0f à %.0f ms", EN_MS(c.p.debut), EN_MS(c.p.fin));
    fermer(&c);
}

static void essai_sans_silence(void)
{
    if (!titre("sans silence, sans rien"))
        return;
    for (int g = 0; g < 50; g++)
    {
        // La voix d'un bout à l'autre : tout est gardé.
        faux_graine(g);
        cas_t c;
        ouvrir(&c, MS(entre(300, 3000)), 20, 800);
        faux_voix_t v = { .note = entre(48, 72), .debut = 0, .fin = c.nb + 1, .force = entre(3000, 25000) };
        faux_voix(c.x, c.nb, &v);
        traiter(&c, DEPART_TENU);
        VERIFIER(!c.p.vide && c.p.debut <= MS(10) && c.p.fin + MS(10) >= c.nb, "graine %d : %.0f à %.0f ms de %.0f", g,
                 EN_MS(c.p.debut), EN_MS(c.p.fin), EN_MS(c.nb));
        fermer(&c);

        // Du souffle seul : vide, tout gardé, et pas remonté.
        ouvrir(&c, MS(2000), entre(0, 120), entre(-2000, 2000));
        traiter(&c, DEPART_TENU);
        VERIFIER(c.p.vide && c.p.debut == 0 && c.p.fin == c.nb && c.p.gain_q9 == 512,
                 "souffle, graine %d : vide %d, gain %d", g, c.p.vide, c.p.gain_q9);
        VERIFIER(c.p.note == PRISE_SANS_NOTE && !c.p.bouclable && !c.p.trop_forte,
                 "souffle, graine %d : une note ou une boucle", g);
        fermer(&c);
    }
}

static void essai_niveau(void)
{
    if (!titre("le niveau"))
        return;
    double pire = 0.0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        double force = 32000 * pow(10.0, -entre(0.5, 33) / 20.0);
        ouvrir(&c, MS(1500), force / 1000.0, entre(-300, 300));
        faux_voix_t v = {
            .note = entre(50, 75), .debut = MS(300), .fin = MS(1200), .attaque = 0.01, .relache = 0.03, .force = force
        };
        faux_voix(c.x, c.nb, &v);
        // Le zéro d'un micro qui vient de s'allumer glisse encore.
        for (uint32_t i = 0; i < c.nb; i++)
            c.x[i] += (g % 2 ? 0.12 : 0.0) * force * exp(-(double)i / MS(400));
        traiter(&c, DEPART_TENU);
        double avant = 20.0 * log10(c.p.crete / force),
               apres = 20.0 * log10(crete_de(c.pcm, c.p.debut, c.p.fin) / 32768.0);
        pire = fmax(pire, fabs(avant));
        VERIFIER(fabs(avant) <= 0.7, "graine %d : crête dite à %.2f dB de la vraie", g, avant);
        VERIFIER(apres <= 0.0 && apres >= -0.2, "graine %d : remontée à %.2f dB", g, apres);
        VERIFIER(abs(prise_db(c.p.crete) - (int)lround(20.0 * log10(force / 32768.0))) <= 1, "graine %d : %d dB", g,
                 prise_db(c.p.crete));
        // Le zéro est rendu.
        double moyenne = 0.0;
        for (uint32_t i = MS(400); i < MS(1100); i++)
            moyenne += c.pcm[i];
        moyenne /= MS(1100) - MS(400);
        VERIFIER(fabs(moyenne) < 200.0, "graine %d : zéro à %.0f", g, moyenne);
        fermer(&c);
    }
    printf("  la crête d'avant, au pire à %.2f dB\n", pire);
    VERIFIER(prise_db(32768) == 0 && prise_db(16384) == -6 && prise_db(0) == -90 && prise_db(1) == -90 &&
                 prise_db(4125) == -18,
             "prise_db");
}

static void essai_ecretage(void)
{
    if (!titre("l'écrêtage, là où il est"))
        return;
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        ouvrir(&c, MS(2200), entre(5, 60), entre(-1000, 1000));
        faux_voix_t v = {
            .note = entre(45, 75), .debut = MS(200), .fin = MS(2000), .attaque = 0.01, .relache = 0.03, .force = 20000
        };
        faux_voix(c.x, c.nb, &v);
        // Un passage deux fois plus fort.
        uint32_t de = MS(entre(400, 1000)), a = de + MS(entre(100, 600));
        for (uint32_t i = de; i < a; i++)
            c.x[i] *= entre(2.0, 2.05);
        // La vérité, comptée sur ce que rend le convertisseur.
        faux_convertir(c.x, c.nb, &c.fond, c.pcm);
        uint32_t vraies = 0, suite = 0;
        for (uint32_t i = 0; i <= c.nb; i++)
        {
            if (i < c.nb && (c.pcm[i] == 32752 || c.pcm[i] == -32768) && (!suite || c.pcm[i] == c.pcm[i - 1]))
            {
                suite++;
                continue;
            }
            if (suite >= 2)
                vraies += suite;
            suite = i < c.nb && (c.pcm[i] == 32752 || c.pcm[i] == -32768);
        }
        prise_traiter(&c.p, c.pcm, c.nb, DEPART_TENU);
        VERIFIER(vraies > 20, "graine %d : le passage n'écrête pas (%u)", g, vraies);
        // −32752 est à un pas du bout : compté aussi.
        VERIFIER(c.p.nb_ecretees >= vraies && c.p.nb_ecretees <= vraies * 1.15 + 4,
                 "graine %d : %u trames écrêtées, %u comptées", g, vraies, c.p.nb_ecretees);
        VERIFIER(c.p.trop_forte, "graine %d : pas dite trop forte", g);
        VERIFIER(prise_ecretees(&c.p, de, a) == c.p.nb_ecretees, "graine %d : marquée hors du passage", g);
        VERIFIER(prise_ecretees(&c.p, 0, de - PRISE_TRANCHE) == 0 && prise_ecretees(&c.p, a + PRISE_TRANCHE, c.nb) == 0,
                 "graine %d : des marques ailleurs", g);
        fermer(&c);
    }

    // L'ampli qui sature avant le convertisseur : des sommets plats, plus bas.
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        double toit = entre(15000, 28000);
        ouvrir(&c, MS(1500), 0, entre(-500, 500));
        faux_voix_t v = { .note = entre(45, 62),
                          .debut = MS(200),
                          .fin = MS(1300),
                          .attaque = 0.01,
                          .relache = 0.03,
                          .force = toit * 1.6 };
        faux_voix(c.x, c.nb, &v);
        for (uint32_t i = 0; i < c.nb; i++)
            c.x[i] = fmax(-toit, fmin(toit, c.x[i])) + entre(-8, 8);
        traiter(&c, DEPART_TENU);
        VERIFIER(c.p.trop_forte, "toit à %.0f, graine %d : %u trames", toit, g, c.p.nb_ecretees);
        fermer(&c);
    }

    // Les mêmes sommets plats, sous un bruit de doigt plus fort qu'eux.
    for (int g = 0; g < graines / 4; g++)
    {
        faux_graine(g);
        cas_t c;
        ouvrir(&c, MS(1500), 0, 0);
        faux_voix_t v = { .note = entre(45, 62), .debut = MS(300), .fin = MS(1300), .attaque = 0.01, .force = 32000 };
        faux_voix(c.x, c.nb, &v);
        for (uint32_t i = 0; i < c.nb; i++)
            c.x[i] = fmax(-20000, fmin(20000, c.x[i])) + entre(-8, 8);
        faux_frappe(c.x, c.nb, MS(40), 60000, 3, 0);
        traiter(&c, DEPART_TENU);
        VERIFIER(c.p.trop_forte, "sous un bruit de doigt, graine %d : %u trames", g, c.p.nb_ecretees);
        fermer(&c);
    }

    // Et ce qui est fort sans écrêter : des sinus graves, des voix, un coup.
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        static const double pur[] = { 1.0 };
        ouvrir(&c, MS(1500), entre(0, 40), entre(-300, 300));
        faux_voix_t v = { .note = entre(33, 90),
                          .debut = MS(200),
                          .fin = MS(1300),
                          .attaque = 0.01,
                          .relache = 0.03,
                          .force = entre(12000, 31500),
                          .harmoniques = g % 3 ? pur : 0,
                          .nb_harmoniques = 1 };
        if (g % 3 == 1)
            v.hertz = entre(45, 80);
        if (g % 5)
            faux_voix(c.x, c.nb, &v);
        else
            faux_frappe(c.x, c.nb, MS(300), 25000, 30, 0);
        traiter(&c, DEPART_TENU);
        VERIFIER(c.p.nb_ecretees <= 8 && !c.p.trop_forte, "graine %d : %u trames écrêtées dans un son propre", g,
                 c.p.nb_ecretees);
        fermer(&c);
    }
}

// L'écart en centièmes entre ce que dit la prise et la vérité.
static double ecart_note(const prise_t *p, double note, double centiemes)
{
    return p->note < 0 ? 9999.0 : (p->note - note) * 100.0 + p->centiemes - centiemes;
}

static void essai_note(void)
{
    if (!titre("la note, à 3 centièmes près"))
        return;
    // L'essai de la fiche : un La3 chanté 12 centièmes trop bas.
    double pire = 0.0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        double force = entre(4000, 25000);
        ouvrir(&c, MS(2200), force * pow(10.0, -entre(25, 50) / 20.0) / 3.0, entre(-2000, 2000));
        faux_voix_t v = { .note = 69,
                          .centiemes = -12,
                          .debut = MS(300),
                          .fin = MS(entre(900, 2000)),
                          .attaque = entre(0.005, 0.08),
                          .relache = 0.05,
                          .vibrato = g % 2 ? entre(0, 15) : 0,
                          .force = force };
        faux_voix(c.x, c.nb, &v);
        traiter(&c, DEPART_TENU);
        double e = ecart_note(&c.p, 69, -12);
        pire = fmax(pire, fabs(e));
        VERIFIER(c.p.note == 69 && fabs(e) <= 3.0, "graine %d : note %d, %+d centièmes", g, c.p.note, c.p.centiemes);
        fermer(&c);
    }
    printf("  La3 − 12 centièmes : au pire à %.1f\n", pire);

    // De Sol0 (49 Hz n'y est pas, 55 Hz y est) à Do7, toutes les voix.
    pire = 0.0;
    for (int g = 0; g < graines * 2; g++)
    {
        faux_graine(g);
        cas_t c;
        static const double pur[] = { 1.0 }, aigus[] = { 0.0, 0.0, 1.0, 0.8, 0.6, 0.4 },
                            scie[] = { 1.0, 0.5, 0.33, 0.25, 0.2, 0.166 };
        ouvrir(&c, MS(1400), 20, 300);
        // Un sinus jusqu'à 4 kHz ; plus riche, jusqu'à 2,6 (le micro n'entend
        // plus la moitié de ses harmoniques).
        double note = floor(entre(34, g % 4 == 1 ? 108 : 101)), centiemes = floor(entre(-49, 50));
        faux_voix_t v = { .note = note,
                          .centiemes = centiemes,
                          .debut = MS(300),
                          .fin = MS(1200),
                          .attaque = 0.02,
                          .relache = 0.05,
                          .chute = entre(0, 30),
                          .force = 15000 };
        // Un petit micro ne rend pas les graves : la note sans sa première harmonique.
        if (g % 4 == 1)
            v.harmoniques = pur, v.nb_harmoniques = 1;
        if (g % 4 == 2 && note < 70)
            v.harmoniques = aigus, v.nb_harmoniques = 6;
        if (g % 4 == 3)
            v.harmoniques = scie, v.nb_harmoniques = 6;
        faux_voix(c.x, c.nb, &v);
        traiter(&c, DEPART_TENU);
        double e = ecart_note(&c.p, note, centiemes);
        pire = fmax(pire, fabs(e));
        VERIFIER(fabs(e) <= 3.0, "graine %d (sorte %d) : %.0f %+.0f, dite %d %+d", g, g % 4, note, centiemes, c.p.note,
                 c.p.centiemes);
        VERIFIER(c.p.centiemes >= -50 && c.p.centiemes < 50, "graine %d : %d centièmes", g, c.p.centiemes);
        fermer(&c);
    }
    printf("  de La#0 à Si6 : au pire à %.1f\n", pire);

    // Une période pile entre deux retards, et l'octave plus forte que la note :
    // ni l'octave du dessous, ni la quinte.
    for (int k = 6; k < 40; k++)
    {
        faux_graine(k);
        cas_t c;
        double hz = 16364.249 / (k + 0.5), note = 69.0 + 12.0 * log2(hz / (440.0 * 32728.498 / 32768.0));
        ouvrir(&c, MS(1400), 20, 300);
        faux_voix_t v = {
            .hertz = hz, .debut = MS(300), .fin = MS(1200), .attaque = 0.02, .relache = 0.05, .force = 15000
        };
        faux_voix(c.x, c.nb, &v);
        traiter(&c, DEPART_TENU);
        VERIFIER(fabs(ecart_note(&c.p, note, 0)) <= 3.0, "%.1f trames : %.2f, dite %d %+d", k + 0.5, note, c.p.note,
                 c.p.centiemes);
        fermer(&c);
    }

    // L'accord d'essai du Lab, au synthé : 440 Hz comptés à FREQ_ECH sortent à
    // 439,47. Une voix à cette hauteur est juste ; une à 440, 2 centièmes au-dessus.
    cas_t c;
    static const double hertz[] = { 440.0 * 32728.498 / 32768.0, 440.0 };
    for (int k = 0; k < 2; k++)
    {
        faux_graine(9);
        ouvrir(&c, MS(1500), 10, 0);
        faux_voix_t v = {
            .hertz = hertz[k], .debut = MS(300), .fin = MS(1300), .attaque = 0.02, .relache = 0.05, .force = 15000
        };
        faux_voix(c.x, c.nb, &v);
        traiter(&c, DEPART_TENU);
        VERIFIER(c.p.note == 69 && abs(c.p.centiemes - 2 * k) <= 1, "%.2f Hz : %d %+d", hertz[k], c.p.note,
                 c.p.centiemes);
        fermer(&c);
    }
}

static void essai_pas_de_note(void)
{
    if (!titre("pas de note"))
        return;
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        ouvrir(&c, MS(1500), entre(5, 60), entre(-1000, 1000));
        const char *quoi = "un coup";
        switch (g % 4)
        {
            case 0:
                faux_frappe(c.x, c.nb, MS(300), entre(8000, 30000), entre(8, 80), 0);
                break;
            case 1: // sur une table : son corps s'éteint avec lui
                quoi = "un coup sur la table";
                faux_frappe(c.x, c.nb, MS(300), entre(8000, 30000), entre(8, 25), entre(90, 500));
                break;
            case 2:
                quoi = "du bruit tenu";
                for (uint32_t i = MS(300); i < MS(1200); i++)
                    c.x[i] = 6000 * faux_bruit() / 2.0;
                break;
            case 3: // une phrase parlée : la hauteur glisse sans cesse
            {
                quoi = "une glissade";
                double phase = 0.0, bas = entre(90, 200), sens = g % 8 < 4 ? 1.0 : -1.0;
                for (uint32_t i = MS(300); i < MS(1200); i++)
                {
                    double t = (i - MS(300)) / (double)MS(900);
                    phase += bas * exp2(sens * 1.2 * t) / prise_freq();
                    c.x[i] = 8000 * (sin(2 * M_PI * phase) + 0.7 * sin(4 * M_PI * phase) + 0.4 * sin(6 * M_PI * phase));
                }
                break;
            }
        }
        traiter(&c, DEPART_TENU);
        VERIFIER(c.p.note == PRISE_SANS_NOTE && c.p.centiemes == 0, "%s, graine %d : note %d %+d", quoi, g, c.p.note,
                 c.p.centiemes);
        fermer(&c);
    }
}

// La boucle cuite : ce qu'on entend quand elle tourne.
static double energie(const int16_t *x, uint32_t n)
{
    double s = 0.0;
    for (uint32_t i = 0; i < n; i++)
        s += (double)x[i] * x[i];
    return s / n;
}

// Vérifie une boucle proposée : ses bornes, puis sa couture. Rend l'écart de
// force (en dB) d'un côté à l'autre du fondu.
static double verifier_boucle(const cas_t *c, uint32_t de, uint32_t a, const prise_boucle_t *b, const char *quoi, int g)
{
    bool bornes = b->debut >= de && b->debut < b->fin && b->fin <= a && b->fondu > 0 && b->fondu <= b->debut - de &&
                  b->fondu <= b->fin - b->debut;
    VERIFIER(bornes, "%s, graine %d : [%u, %u[ boucle %u à %u, fondu %u", quoi, g, de, a, b->debut, b->fin, b->fondu);
    if (!bornes)
        return 0.0;

    uint32_t n = b->fin - b->debut;
    int16_t *queue = malloc(b->fondu * sizeof(int16_t)), *deux = malloc(2 * n * sizeof(int16_t));
    prise_fondre(c->pcm, b, queue);
    memcpy(deux, c->pcm + b->debut, n * sizeof(int16_t));
    memcpy(deux + n - b->fondu, queue, b->fondu * sizeof(int16_t));
    memcpy(deux + n, deux, n * sizeof(int16_t));

    // Le plus grand saut de la prise elle-même, dans la boucle et autour.
    int ailleurs = 0, couture = abs(deux[n] - deux[n - 1]);
    for (uint32_t i = b->debut - b->fondu + 1; i < b->fin; i++)
        if (abs(c->pcm[i] - c->pcm[i - 1]) > ailleurs)
            ailleurs = abs(c->pcm[i] - c->pcm[i - 1]);
    VERIFIER(couture <= ailleurs, "%s, graine %d : un saut de %d à la couture, %d au plus ailleurs", quoi, g, couture,
             ailleurs);
    // Exactement : la trame d'avant la couture est celle d'avant le début.
    VERIFIER(deux[n - 1] == c->pcm[b->debut - 1], "%s, graine %d : la couture ne suit pas", quoi, g);
    int dans = 0;
    for (uint32_t i = n - b->fondu; i < n; i++)
        if (abs(deux[i] - deux[i - 1]) > dans)
            dans = abs(deux[i] - deux[i - 1]);
    VERIFIER(dans <= ailleurs * 1.5 + 64, "%s, graine %d : un saut de %d dans le fondu, %d au plus ailleurs", quoi, g,
             dans, ailleurs);

    // Le creux : la force au milieu du fondu contre celle de ses deux côtés.
    uint32_t tiers = b->fondu / 3;
    double milieu = energie(deux + n - 2 * tiers, tiers),
           cotes = (energie(deux + n - b->fondu - tiers, tiers) + energie(deux + n, tiers)) / 2.0;
    free(queue);
    free(deux);
    return 10.0 * log10((milieu + 1.0) / (cotes + 1.0));
}

static void essai_boucle(void)
{
    if (!titre("la boucle, sans saut"))
        return;
    double creux = 0.0, couture = 100.0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        ouvrir(&c, MS(entre(1500, 4500)), entre(5, 40), 400);
        faux_voix_t v = { .note = entre(40, 90),
                          .debut = MS(200),
                          .fin = c.nb - MS(200),
                          .attaque = entre(0.01, 0.1),
                          .relache = entre(0.05, 0.4),
                          .vibrato = entre(0, 25),
                          .derive = g % 2 ? entre(-200, 60) : 0,
                          .chute = g % 3 ? 0 : entre(0, 8),
                          .force = 20000 };
        faux_voix(c.x, c.nb, &v);
        traiter(&c, DEPART_TENU);
        VERIFIER(c.p.bouclable, "voix, graine %d : pas de boucle", g);
        double d = verifier_boucle(&c, c.p.debut, c.p.fin, &c.p.boucle, "voix", g);
        creux = fmin(creux, d);
        couture = fmin(couture, c.p.boucle.couture);
        VERIFIER(d > -3.0 && d < 3.0, "voix, graine %d : le fondu à %.1f dB du reste (couture %d)", g, d,
                 c.p.boucle.couture);
        VERIFIER(c.p.boucle.couture >= (v.derive ? 40 : 80), "voix, graine %d : couture à %d", g, c.p.boucle.couture);
        VERIFIER(c.p.boucle.fin - c.p.boucle.debut >= MS(100), "voix, graine %d : une boucle de %.0f ms", g,
                 EN_MS(c.p.boucle.fin - c.p.boucle.debut));
        // La fin libre s'arrête avant que la voix s'éteigne.
        VERIFIER(c.p.boucle.fin <= v.fin - (uint32_t)(v.relache * prise_freq() * 0.3),
                 "voix, graine %d : la boucle va jusqu'à l'extinction", g);

        // END posée à la main : la boucle finit là.
        uint32_t fin = c.p.debut + (c.p.fin - c.p.debut) * entre(0.5, 0.9);
        prise_boucle_t b;
        VERIFIER(prise_boucler(c.pcm, c.p.debut, fin, c.p.note, false, &b) && b.fin == fin,
                 "voix, graine %d : END à %u, boucle à %u", g, fin, b.fin);
        verifier_boucle(&c, c.p.debut, fin, &b, "END", g);
        fermer(&c);
    }
    printf("  voix : le creux du fondu %.1f dB au pire, la couture %.0f au moins\n", creux, couture);

    // Une voix coupée d'un silence : la boucle tient d'un côté ou de l'autre,
    // même si les deux se ressemblent à la perfection.
    for (int g = 0; g < graines / 4; g++)
    {
        faux_graine(g);
        cas_t c;
        uint32_t a1 = MS(200) + MS(entre(400, 1200)), d2 = a1 + MS(entre(100, 500)), a2 = d2 + MS(entre(400, 1200));
        ouvrir(&c, a2 + MS(200), 15, 0);
        faux_voix_t v = { .note = 62, .debut = MS(200), .fin = a2, .attaque = 0.02, .relache = 0.04, .force = 18000 };
        faux_voix(c.x, c.nb, &v);
        for (uint32_t i = a1; i < d2; i++)
            c.x[i] = 0;
        traiter(&c, DEPART_TENU);
        const prise_boucle_t *b = &c.p.boucle;
        VERIFIER(c.p.bouclable && (b->fin <= a1 || b->debut >= d2),
                 "graine %d : boucle de %.0f à %.0f ms, silence de %.0f à %.0f", g, EN_MS(b->debut), EN_MS(b->fin),
                 EN_MS(a1), EN_MS(d2));
        fermer(&c);
    }

    // Ce qui n'a pas de note : du bruit, un accord, un coup qui résonne.
    creux = 0.0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        cas_t c;
        ouvrir(&c, MS(entre(700, 3000)), entre(5, 40), 400);
        uint32_t fin = c.nb - MS(150);
        const char *quoi = "bruit";
        if (g % 3 == 0)
            for (uint32_t i = MS(200); i < fin; i++)
                c.x[i] = 5000 * faux_bruit();
        if (g % 3 == 1)
        {
            quoi = "accord";
            static const int notes[] = { 57, 60, 64 };
            for (int k = 0; k < 3; k++)
            {
                faux_voix_t v = {
                    .note = notes[k], .debut = MS(200), .fin = fin, .attaque = 0.02, .relache = 0.1, .force = 8000
                };
                faux_voix(c.x, c.nb, &v);
            }
        }
        if (g % 3 == 2)
        {
            quoi = "coup";
            faux_frappe(c.x, c.nb, MS(200), 25000, entre(60, 200), entre(80, 400));
        }
        traiter(&c, DEPART_TENU);
        if (c.p.bouclable)
        {
            double d = verifier_boucle(&c, c.p.debut, c.p.fin, &c.p.boucle, quoi, g);
            if (g % 3 != 2)
                creux = fmin(creux, d);
        }
        else
            VERIFIER(g % 3 == 2 && c.p.boucle.debut == c.p.fin && c.p.boucle.fin == c.p.fin && !c.p.boucle.fondu,
                     "%s, graine %d : pas de boucle", quoi, g);
        fermer(&c);
    }
    printf("  bruit et accords : le creux du fondu %.1f dB au pire\n", creux);
    VERIFIER(creux > -4.5, "un creux de %.1f dB", creux);
}

// ---------------------------------------------------------------------------
// La capture

static capture_t capture;

static void ecouter(uint32_t nb, const faux_fond_t *f)
{
    double x[64] = { 0 };
    int16_t pcm[64];
    for (; nb; nb -= nb < 64 ? nb : 64)
    {
        faux_convertir(x, 64, f, pcm);
        capture_bloc(&capture, pcm, nb < 64 ? nb : 64);
    }
}

static void essai_capture(void)
{
    if (!titre("la capture : Hold, Sound, le quart de seconde d'avant"))
        return;
    static double x[4 * 2 * PRISE_FREQ];
    static int16_t brut[4 * 2 * PRISE_FREQ];
    double avant_min = 1e9, avant_max = 0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        faux_fond_t f = { entre(5, 90), entre(-3000, 3000) };
        // Une fois sur trois, le son vient si tôt qu'il n'y a pas un quart de
        // seconde à garder d'avant lui.
        bool tot = g % 3 == 0;
        uint32_t onset = tot ? MS(entre(260, 420)) : MS(entre(780, 1500)), nb = onset + MS(450);
        memset(x, 0, sizeof x);
        faux_voix_t v = {
            .note = entre(50, 75), .debut = onset, .fin = nb, .attaque = entre(0.002, 0.03), .force = entre(9000, 25000)
        };
        faux_voix(x, nb, &v);
        faux_convertir(x, nb, &f, brut);
        bool son = g % 2;
        int secondes = 1 << (1 + g / 2 % 3);
        uint32_t trames = secondes * prise_freq();
        int16_t *pcm = malloc((trames + (son ? prise_avant() : 0)) * sizeof(int16_t));

        capture_ouvrir(&capture);
        ecouter(MS(entre(tot ? 700 : 0, 1500)), &f);
        VERIFIER(capture.etat == CAPTURE_ECOUTE, "graine %d : pas en écoute", g);
        capture_prendre(&capture, pcm, trames, son ? DEPART_SON : DEPART_TENU);
        VERIFIER(capture.etat == (son ? CAPTURE_ATTEND : CAPTURE_PREND), "graine %d : état %d", g, capture.etat);
        // Par paquets de n'importe quelle taille.
        for (uint32_t i = 0; i < nb;)
        {
            uint32_t n = 1 + (uint32_t)entre(0, 700);
            if (n > nb - i)
                n = nb - i;
            capture_bloc(&capture, brut + i, n);
            i += n;
        }
        VERIFIER(capture.etat == CAPTURE_PREND, "graine %d : état %d après %.0f ms", g, capture.etat, EN_MS(nb));
        if (son)
        {
            // Où la prise commence dans ce qu'on a donné : le quart de seconde d'avant.
            uint32_t de = nb - capture.nb;
            double avant = EN_MS((double)onset - de);
            avant_min = fmin(avant_min, avant);
            avant_max = fmax(avant_max, avant);
            VERIFIER(!memcmp(pcm, brut + de, capture.nb * sizeof(int16_t)),
                     "graine %d : la prise n'est pas ce que le micro a dit", g);
            double attendu = fmin(250.0, EN_MS(onset) - 200.0);
            VERIFIER(avant >= attendu - 30.0 && avant <= attendu + 4.5, "graine %d : %.0f ms d'avant, %.0f attendues",
                     g, avant, attendu);
            VERIFIER(capture.max <= trames + prise_avant() && capture.max >= trames &&
                         (tot || capture.max == trames + prise_avant()),
                     "graine %d : %u trames au plus", g, capture.max);
        }
        else
        {
            VERIFIER(capture.nb == nb && !memcmp(pcm, brut, nb * sizeof(int16_t)),
                     "graine %d : Hold perd des trames (%u sur %u)", g, capture.nb, nb);
        }
        // Les traits de l'onde : rien après la prise, quelque chose dedans.
        int dernier = 0;
        for (int b = 0; b < CAPTURE_BARRES; b++)
            if (capture.barres[b])
                dernier = b;
        VERIFIER(abs(dernier - (int)(capture.nb * CAPTURE_BARRES / capture.max)) <= 1,
                 "graine %d : l'onde va jusqu'au trait %d, la prise jusqu'au %u", g, dernier,
                 capture.nb * CAPTURE_BARRES / capture.max);
        VERIFIER(abs(prise_db(capture.crete) - prise_db(v.force)) <= 3, "graine %d : niveau à %d dB, la voix à %d", g,
                 prise_db(capture.crete), prise_db(v.force));

        // Pleine : elle s'arrête seule, au compte juste (AddressSanitizer garde le bout).
        if (g % 8 < 2)
        {
            uint32_t max = capture.max;
            ecouter(max + 1000, &f);
            VERIFIER(capture.etat == CAPTURE_FINIE && capture.nb == max, "graine %d : %u trames sur %u", g, capture.nb,
                     max);
        }
        else
        {
            capture_arreter(&capture);
            VERIFIER(capture.etat == CAPTURE_FINIE, "graine %d : arrêtée, état %d", g, capture.etat);
        }
        free(pcm);
    }
    printf("  Sound : de %.0f à %.0f ms gardées d'avant le premier son\n", avant_min, avant_max);

    // Une minute de souffle ne déclenche rien, à aucun niveau de souffle.
    static int16_t pcm[2 * (2 * PRISE_FREQ + PRISE_AVANT)];
    for (int g = 0; g < 30; g++)
    {
        faux_graine(g);
        faux_fond_t f = { 4.0 * (1 << (g % 7)), 1000 };
        capture_ouvrir(&capture);
        capture_prendre(&capture, pcm, 2 * prise_freq(), DEPART_SON);
        ecouter(60 * prise_freq(), &f);
        VERIFIER(capture.etat == CAPTURE_ATTEND, "souffle de %.0f : la prise est partie seule", f.souffle);
        capture_arreter(&capture);
        VERIFIER(capture.etat == CAPTURE_ECOUTE && capture.nb == 0, "arrêtée sans un son : état %d", capture.etat);
    }

    // Le bruit du doigt qui arme ne déclenche pas ; un micro qui s'allume (son
    // zéro qui se pose, un claquement) non plus.
    for (int g = 0; g < 100; g++)
    {
        faux_graine(g);
        faux_fond_t f = { 30, 0 };
        uint32_t nb = MS(1500);
        memset(x, 0, sizeof x);
        for (uint32_t i = 0; i < nb; i++)
            x[i] = g % 2 ? 9000.0 * exp(-(double)i / MS(80)) : 0.0;
        faux_frappe(x, nb, MS(entre(0, 60)), 25000, 5, 0);
        if (g % 2)
            faux_frappe(x, nb, MS(entre(250, 450)), 15000, 5, 0);
        faux_convertir(x, nb, &f, brut);
        capture_ouvrir(&capture);
        if (g % 2 == 0 || g % 4 == 1)
            ecouter(MS(800), &f);
        if (g % 4 == 1)
            capture_rouvrir(&capture);      // il connaît son souffle, et claque pourtant
        capture_prendre(&capture, pcm, 2 * prise_freq(), DEPART_SON);
        capture_bloc(&capture, brut, nb);
        VERIFIER(capture.etat == CAPTURE_ATTEND, "graine %d : le bruit du doigt a lancé la prise", g);
    }

    // Armé dès l'ouverture (AGAIN, puis le bouton aussitôt) : une voix qui commence
    // pendant que le micro se pose lance la prise, et rien n'en manque. Rouvert,
    // même si elle chantait déjà.
    for (int g = 0; g < graines; g++)
    {
        faux_graine(g);
        faux_fond_t f = { entre(5, 90), entre(-3000, 3000) };
        bool rouvert = g % 2, deja = g % 4 == 3;
        uint32_t nb = MS(1500), onset = deja ? 0 : MS(entre(260, 480));
        memset(x, 0, sizeof x);
        faux_voix_t v = { .note = entre(50, 75), .debut = onset, .fin = nb, .attaque = 0.01, .force = entre(6000, 25000) };
        faux_voix(x, nb, &v);
        faux_convertir(x, nb, &f, brut);
        capture_ouvrir(&capture);
        if (rouvert)
        {
            ecouter(MS(1500), &f);
            capture_rouvrir(&capture);
        }
        capture_prendre(&capture, pcm, 2 * prise_freq(), DEPART_SON);
        capture_bloc(&capture, brut, nb);
        VERIFIER(capture.etat == CAPTURE_PREND, "graine %d : sourde à une voix, état %d, souffle %d", g, capture.etat,
                 capture.souffle);
        if (capture.etat == CAPTURE_PREND)
            VERIFIER(deja || nb - capture.nb <= onset, "graine %d : %.0f ms de la voix manquent", g,
                     EN_MS((double)(nb - capture.nb) - onset));
    }
    // Le gain qui change emmène le souffle connu.
    capture_ouvrir(&capture);
    ecouter(MS(2000), &(faux_fond_t){ 60, 0 });
    int souffle = capture.souffle;
    capture_gain(&capture, 2);
    VERIFIER(capture.souffle == 4 * souffle, "deux crans de plus : %d, puis %d", souffle, capture.souffle);
    capture_gain(&capture, -2);
    VERIFIER(capture.souffle == souffle, "et de moins : %d", capture.souffle);
    capture_ouvrir(&capture);
    capture_gain(&capture, -1);
    VERIFIER(capture.souffle == 32767, "rien de connu : %d", capture.souffle);

    // L'écrêtage en direct, et sa demi-seconde.
    faux_fond_t f = { 0, 0 };
    capture_ouvrir(&capture);
    ecouter(1000, &f);
    VERIFIER(!capture.ecrete, "écrête sans son");
    int16_t plein[64];
    for (int i = 0; i < 64; i++)
        plein[i] = i & 8 ? 32752 : -32768;
    capture_bloc(&capture, plein, 64);
    ecouter(200, &f);
    VERIFIER(capture.ecrete, "l'écrêtage ne se voit pas");
    ecouter(prise_freq(), &f);
    VERIFIER(!capture.ecrete, "l'écrêtage se voit encore une seconde après");
}

// Tout le chemin, par micro.h : ce que fera la page Record.
static void essai_faux_micro(void)
{
    if (!titre("par le faux micro"))
        return;
    static int16_t pcm[2 * PRISE_TRAMES_MAX];
    static prise_t p;
    static const struct
    {
        faux_son_t son;
        int gain;
        depart_t depart;
        int note;
        bool forte, vide;
    } cas[] = {
        { FAUX_VOIX, 1, DEPART_TENU, 69, false, false },
        { FAUX_VOIX, 1, DEPART_SON, 69, false, false },
        { FAUX_FRAPPE, 1, DEPART_SON, PRISE_SANS_NOTE, false, false },
        { FAUX_FORT, 1, DEPART_TENU, 69, true, false },
        { FAUX_FORT, 0, DEPART_TENU, 69, false, false },
        { FAUX_SILENCE, 1, DEPART_TENU, PRISE_SANS_NOTE, false, true },
    };
    for (size_t k = 0; k < sizeof cas / sizeof *cas; k++)
    {
        faux_micro_son(cas[k].son);
        VERIFIER(micro_ouvrir() && micro_ouvert() && micro_gain_reglable(), "cas %zu : le micro ne s'ouvre pas", k);
        micro_regler_gain(cas[k].gain);
        for (int i = 0; i < 60; i++)
            micro_avancer();
        VERIFIER(prise_db(micro_capture()->crete) < -35, "cas %zu : %d dB sans son", k,
                 prise_db(micro_capture()->crete));
        micro_prendre(pcm, 4 * prise_freq(), cas[k].depart);
        for (int i = 0; i < 150; i++) // deux secondes et demie
            micro_avancer();
        micro_arreter();
        const capture_t *c = micro_capture();
        VERIFIER(c->etat == CAPTURE_FINIE, "cas %zu : état %d", k, c->etat);
        micro_fermer();
        VERIFIER(!micro_ouvert(), "cas %zu : encore ouvert", k);
        prise_traiter(&p, pcm, c->nb, cas[k].depart);
        VERIFIER(p.note == cas[k].note && (p.note < 0 || abs(p.centiemes + 12) <= 3), "cas %zu : note %d %+d", k,
                 p.note, p.centiemes);
        VERIFIER(p.trop_forte == cas[k].forte && p.vide == cas[k].vide, "cas %zu : trop forte %d, vide %d", k,
                 p.trop_forte, p.vide);
        if (cas[k].son == FAUX_VOIX)
            VERIFIER(fabs(EN_MS(p.fin - p.debut) - 1800) < 20 && p.bouclable, "cas %zu : %.0f ms gardées sur %.0f", k,
                     EN_MS(p.fin - p.debut), EN_MS(p.nb));
    }
    faux_micro_gain(false);
    micro_ouvrir();
    VERIFIER(!micro_gain_reglable() && micro_gain() == 3, "sans l'ARM7 du Lab, le gain se règle");
    micro_regler_gain(0);
    VERIFIER(micro_gain() == 3, "sans l'ARM7 du Lab, le gain a changé");
    micro_fermer();
    faux_micro_gain(true);
}

// N'importe quoi, de n'importe quelle longueur : rien ne sort des tampons
// (AddressSanitizer), rien ne déborde (UBSan), et ce qui est dit tient debout.
static void essai_robustesse(void)
{
    if (!titre("n'importe quoi, sans sortir des tampons"))
        return;
    static const uint32_t longueurs[] = { 0,    1,    2,    47,   63,   64,   65,
                                          127,  128,  129,  1023, 1024, 1355, 1356,
                                          1357, 1963, 1964, 1965, 2100, 4000, PRISE_TRAMES_MAX };
    const int nb_longueurs = sizeof longueurs / sizeof *longueurs;
    for (int g = 0; g < graines * 2; g++)
    {
        faux_graine(g);
        cas_t c;
        // À 32 kHz : les mêmes longueurs, et leur double.
        uint32_t nb = g < nb_longueurs * 6 ? longueurs[g / 6] * (g % 4 < 2 ? 1 : T(1)) : (uint32_t)entre(0, T(20000));
        ouvrir(&c, nb, 0, 0);
        for (uint32_t i = 0; i < nb; i++)
            switch (g % 6)
            {
                case 0:
                    c.pcm[i] = (int16_t)(entre(-32768, 32768));
                    break;
                case 1:
                    c.pcm[i] = -32768;
                    break;
                case 2:
                    c.pcm[i] = i & 1 ? 32767 : -32768;
                    break;
                case 3:
                    c.pcm[i] = i / 500 % 2 ? 32767 : -32768;
                    break;
                case 4:
                    c.pcm[i] = i == nb / 2 ? 32767 : 0;
                    break;
                case 5:
                    c.pcm[i] = i < nb / 2 ? -32768 : (int16_t)(32000 * sin(i * 0.05));
                    break;
            }
        prise_commencer(&c.p, c.pcm, c.nb, g % 2 ? DEPART_SON : DEPART_TENU);
        int etapes = 0;
        while (prise_avancer(&c.p) && etapes < 1000)
            etapes++;
        const prise_t *p = &c.p;
        VERIFIER(etapes < 45, "graine %d : %d étapes", g, etapes);
        VERIFIER(p->debut <= p->fin && p->fin <= p->nb && p->nb == nb, "graine %d : [%u, %u[ de %u", g, p->debut,
                 p->fin, nb);
        VERIFIER(p->note >= -1 && p->note <= 127, "graine %d : note %d", g, p->note);
        if (p->bouclable)
            verifier_boucle(&c, p->debut, p->fin, &p->boucle, "n'importe quoi", g);
        uint8_t barres[120];
        prise_barres(c.pcm, c.nb, barres, 120);
        prise_ecretees(p, 0, UINT32_MAX);

        // La capture aussi, à n'importe quels paquets.
        if (nb)
        {
            uint32_t trames = 1 + (uint32_t)entre(0, 3000);
            int16_t *pcm = malloc((trames + prise_avant()) * sizeof(int16_t));
            capture_ouvrir(&capture);
            capture_prendre(&capture, pcm, trames, g % 2 ? DEPART_SON : DEPART_TENU);
            for (uint32_t i = 0; i < nb;)
            {
                uint32_t n = 1 + (uint32_t)entre(0, 300);
                if (n > nb - i)
                    n = nb - i;
                capture_bloc(&capture, c.pcm + i, n);
                i += n;
            }
            VERIFIER(capture.nb <= capture.max && capture.max <= trames + prise_avant(), "graine %d : %u trames sur %u",
                     g, capture.nb, capture.max);
            free(pcm);
        }
        fermer(&c);
    }
}

// Les deux fréquences, sur les mêmes sons : la même note à 3 centièmes près, la
// même boucle à 2 ms près, le même silence coupé.
typedef struct
{
    double debut, fin, boucle_de, boucle_a, fondu;  // en millisecondes
    int note, centiemes, couture;
    bool bouclable, forte;
} vue_t;

static vue_t voir(int g, bool forte)
{
    labo_puissance(forte);
    faux_graine(500 + g);
    cas_t c;
    double fin = entre(1200, 3500);
    ouvrir(&c, MS(fin + 400), 0, 600);
    // Rien au-dessus de 7 kHz, que la DS n'entendrait pas.
    faux_voix_t v = { .note = floor(entre(45, 76)),
                      .centiemes = floor(entre(-40, 40)),
                      .debut = MS(300),
                      .fin = MS(fin),
                      .attaque = entre(0.01, 0.1),
                      .relache = entre(0.03, 0.2),
                      .vibrato = entre(5, 20),
                      .derive = entre(-60, 60),
                      .chute = entre(0, 4),
                      .force = g % 5 ? 15000 : 60000 };
    faux_voix(c.x, c.nb, &v);
    traiter(&c, DEPART_TENU);
    const prise_t *p = &c.p;
    vue_t r = { EN_MS(p->debut), EN_MS(p->fin), EN_MS(p->boucle.debut), EN_MS(p->boucle.fin), EN_MS(p->boucle.fondu),
                p->note, p->centiemes, p->boucle.couture, p->bouclable, p->trop_forte };
    fermer(&c);
    return r;
}

static void essai_deux_frequences(void)
{
    labo_puissance(false);
    if (!titre("contre 32 kHz : la même note, la même boucle, le même silence"))
        return;
    double bords = 0, note = 0, boucle = 0;
    int ailleurs = 0;
    for (int g = 0; g < graines; g++)
    {
        vue_t a = voir(g, false), b = voir(g, true);
        double e = fabs((a.note - b.note) * 100.0 + a.centiemes - b.centiemes);
        double s = fmax(fabs(a.debut - b.debut), fabs(a.fin - b.fin));
        double l = fmax(fabs(a.boucle_de - b.boucle_de), fabs(a.boucle_a - b.boucle_a));
        note = fmax(note, e);
        bords = fmax(bords, s);
        VERIFIER(a.note >= 0 && e <= 3.0, "graine %d : %d %+d, puis %d %+d", g, a.note, a.centiemes, b.note, b.centiemes);
        VERIFIER(s <= 4.0, "graine %d : de %.1f à %.1f ms, puis de %.1f à %.1f", g, a.debut, a.fin, b.debut, b.fin);
        VERIFIER(a.forte == (g % 5 == 0) && b.forte == a.forte, "graine %d : trop forte %d, puis %d", g, a.forte, b.forte);
        VERIFIER(a.bouclable && b.bouclable && abs(a.couture - b.couture) <= 2, "graine %d : couture %d, puis %d", g,
                 a.couture, b.couture);
        // Deux boucles aussi bonnes l'une que l'autre : d'une fréquence à l'autre, la
        // première peut changer.
        if (l > 2.0)
        {
            ailleurs++;
            printf("  graine %d : la boucle de %.1f à %.1f ms, puis de %.1f à %.1f (couture %d, %d)\n", g, a.boucle_de,
                   a.boucle_a, b.boucle_de, b.boucle_a, a.couture, b.couture);
        }
        else
            boucle = fmax(boucle, l);
    }
    printf("  au pire : la note à %.0f centièmes, les bords à %.2f ms, la boucle à %.2f ms ; %d ailleurs\n", note, bords,
           boucle, ailleurs);
    VERIFIER(ailleurs * 5 <= graines, "%d boucles ailleurs sur %d", ailleurs, graines);

    // Le faux micro, l'essai de la fiche.
    static int16_t pcm[2][2 * PRISE_TRAMES_MAX];
    static prise_t p[2];
    for (int k = 0; k < 2; k++)
    {
        labo_puissance(k);
        faux_micro_son(FAUX_VOIX);
        micro_ouvrir();
        for (int i = 0; i < 60; i++)
            micro_avancer();
        micro_prendre(pcm[k], 4 * prise_freq(), DEPART_TENU);
        for (int i = 0; i < 150; i++)
            micro_avancer();
        micro_arreter();
        micro_fermer();
        prise_traiter(&p[k], pcm[k], micro_capture()->nb, DEPART_TENU);
    }
    const double ms = 1000.0 / PRISE_FREQ;
    printf("  le faux micro : %d %+d et %d %+d ; de %.1f à %.1f ms et de %.1f à %.1f ; la boucle de %.1f à %.1f et de %.1f à %.1f\n",
           p[0].note, p[0].centiemes, p[1].note, p[1].centiemes, p[0].debut * ms, p[0].fin * ms, p[1].debut * ms / 2,
           p[1].fin * ms / 2, p[0].boucle.debut * ms, p[0].boucle.fin * ms, p[1].boucle.debut * ms / 2, p[1].boucle.fin * ms / 2);
    VERIFIER(p[0].note == 69 && p[1].note == 69 && abs(p[0].centiemes - p[1].centiemes) <= 3, "la note du faux micro");
    VERIFIER(fabs(p[0].debut * ms - p[1].debut * ms / 2) <= 4 && fabs(p[0].fin * ms - p[1].fin * ms / 2) <= 4, "ses bords");

    VERIFIER(fabs(p[0].boucle.debut * ms - p[1].boucle.debut * ms / 2) <= 2 && fabs(p[0].boucle.fin * ms - p[1].boucle.fin * ms / 2) <= 2,
             "sa boucle");

    // Ce qu'entend le micro de l'iPhone, et le même air réduit à 16 kHz pour la DS :
    // la même note, une boucle aussi bonne (la même ou une autre : le souffle départage).
    labo_puissance(true);
    faux_micro_son(FAUX_VOIX);
    micro_ouvrir();
    for (int i = 0; i < 60; i++)
        micro_avancer();
    micro_prendre(pcm[1], 4 * prise_freq(), DEPART_TENU);
    for (int i = 0; i < 150; i++)
        micro_avancer();
    micro_arreter();
    micro_fermer();
    const uint32_t nb = micro_capture()->nb;
    prise_reduire(pcm[1], nb, 0, nb / 2, pcm[0]);
    prise_traiter(&p[1], pcm[1], nb, DEPART_TENU);
    labo_puissance(false);
    prise_traiter(&p[0], pcm[0], nb / 2, DEPART_TENU);
    printf("  le même air : la boucle de %.2f à %.2f ms et de %.2f à %.2f, couture %d et %d\n", p[0].boucle.debut * ms, p[0].boucle.fin * ms,
           p[1].boucle.debut * ms / 2, p[1].boucle.fin * ms / 2, p[0].boucle.couture, p[1].boucle.couture);
    VERIFIER(p[0].note == p[1].note && abs(p[0].centiemes - p[1].centiemes) <= 3 && p[0].bouclable && p[1].bouclable
                 && abs(p[0].boucle.couture - p[1].boucle.couture) <= 2,
             "le même air, une autre note ou une boucle moins bonne");
    labo_puissance(false);
}

// D'une fréquence à l'autre.
static double raie(const int16_t *x, uint32_t nb, double hz, double freq)
{
    double a = 0, b = 0, f = 0;
    for (uint32_t i = 0; i < nb; i++)
    {
        double w = 0.5 - 0.5 * cos(2 * M_PI * i / nb);
        a += w * x[i] * cos(2 * M_PI * hz * i / freq);
        b += w * x[i] * sin(2 * M_PI * hz * i / freq);
        f += w;
    }
    return 2.0 * hypot(a, b) / f;
}

static void essai_changer_de_frequence(void)
{
    if (!titre("doubler et réduire : le même son, à l'octet au retour"))
        return;
    enum { N = 16364 };
    static int16_t bas[N + 1], haut[2 * N + 2], retour[N + 1];
    for (int g = 0; g < graines; g++)
    {
        // Du bruit au plus fort : doublé puis une trame sur deux, le même.
        faux_graine(g);
        uint32_t nb = 1 + (uint32_t)entre(0, g % 3 ? N : 80);
        for (uint32_t i = 0; i < nb; i++)
            bas[i] = (int16_t)entre(-32768, 32768);
        prise_doubler(bas, nb, 0, 2 * nb, haut);
        int faux = 0;
        for (uint32_t i = 0; i < nb; i++)
            faux += haut[2 * i] != bas[i];
        VERIFIER(!faux, "graine %d : %d trames changées", g, faux);
        // Par morceaux comme d'un trait, dans les deux sens.
        uint32_t au = (uint32_t)entre(0, 2 * nb);
        static int16_t deux[2 * N + 2];
        prise_doubler(bas, nb, 0, au, deux);
        prise_doubler(bas, nb, au, 2 * nb, deux + au);
        VERIFIER(!memcmp(deux, haut, 2 * nb * sizeof(int16_t)), "graine %d : doublée en deux fois, une autre", g);
        uint32_t n = nb / 2 + (nb & 1), ici = (uint32_t)entre(0, n);
        prise_reduire(bas, nb, 0, n, retour);
        prise_reduire(bas, nb, 0, ici, deux);
        prise_reduire(bas, nb, ici, n, deux + ici);
        VERIFIER(!memcmp(deux, retour, n * sizeof(int16_t)), "graine %d : réduite en deux fois, une autre", g);
    }
    static const double HZ[] = { 200, 1000, 4000, 6500 };
    for (int k = 0; k < 4; k++)
    {
        for (int i = 0; i < N; i++)
            bas[i] = (int16_t)lrint(12000 * sin(2 * M_PI * HZ[k] * i / 16364));
        prise_doubler(bas, N, 0, 2 * N, haut);
        double la = 20 * log10(raie(haut, 2 * N, HZ[k], 32728) / 12000), image = 20 * log10(raie(haut, 2 * N, 16364 - HZ[k], 32728) / 12000 + 1e-9);
        VERIFIER(fabs(la) < 0.05 && image < -65, "%.0f Hz doublé : %.2f dB, son image %.0f", HZ[k], la, image);
        prise_reduire(haut, 2 * N, 0, N, retour);
        la = 20 * log10(raie(retour, N, HZ[k], 16364) / 12000);
        VERIFIER(fabs(la) < 0.05, "%.0f Hz réduit : %.2f dB", HZ[k], la);
    }
    // Ce que 16 kHz ne sait pas dire ne s'y replie pas.
    for (int i = 0; i < 2 * N; i++)
        haut[i] = (int16_t)lrint(12000 * sin(2 * M_PI * 11000.0 * i / 32728));
    prise_reduire(haut, 2 * N, 0, N, retour);
    VERIFIER(crete_de(retour, 100, N - 100) < 12, "11 kHz se replie : %d", crete_de(retour, 100, N - 100));
}

int main(int argc, char **argv)
{
    if (argc > 1)
        graines = atoi(argv[1]);
    if (argc > 2)
        choix = argv[2];
    labo_init();                // labo_puissance règle aussi le synthé
    for (int forte = 0; forte < 2; forte++)
    {
        labo_puissance(forte);
        VERIFIER(prise_freq() == (forte ? 32728 : 16364) && prise_secondes_max() == (forte ? 60 : 8)
                     && prise_avant() == (forte ? 8182 : 4091) && prise_trames_max() == (forte ? 1971862u : 135003u)
                     && prise_trames_max() <= PRISE_TRAMES_PLACE,
                 "la machine : %u Hz, %u s, %u trames", prise_freq(), prise_secondes_max(), prise_trames_max());
        essai_bords();
        essai_bruit_du_doigt();
        essai_sans_silence();
        essai_niveau();
        essai_ecretage();
        essai_note();
        essai_pas_de_note();
        essai_boucle();
        essai_capture();
        essai_faux_micro();
        essai_robustesse();
        // À 32 kHz, tout est deux fois plus long : la moitié des graines, sauf demande.
        if (argc <= 1)
            graines = 50;
    }
    essai_deux_frequences();
    essai_changer_de_frequence();
    printf("%d vérifications, %d échec%s\n", essais, echecs, echecs > 1 ? "s" : "");
    return echecs != 0;
}
