// TakoTakt Lab, essais : ce que le Lab entend (../source/modele/ecoute.c, fiche T01).
//
//   make -C labo/essais ecoute && (cd labo/essais && ./ecoute)
//
// Des prises de synthèse, dont on sait tout : une note tenue, des coups, une
// boucle, des syllabes, un souffle, et ce qui s'en approche. Chacune passe par
// prise.c comme une vraie (12 bits, un zéro décalé, du souffle), puis par
// l'oreille : le type, la phrase, la note à 10 centièmes, les coupes à 3 ms, le
// tempo à 0,5. Puis en direct, par paquets de toutes tailles, et par le faux
// micro. Tout passe comme la DS (16 kHz, le tempo lu sur les coups), puis comme
// l'iPhone (32 kHz, outil_tempo).
//
// « ./ecoute voir » : ce qu'il entend de chaque prise ; « ./ecoute 1000 » : autant
// de graines (40 sinon) ; « ./ecoute ds 1000 », « ./ecoute iphone parole 1000 » : une
// machine seule, un essai seul (les noms sont dans ESSAIS) ; « ./ecoute lire prise.wav » : la même chose d'un vrai
// enregistrement.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/accords.h"
#include "coeur/wav.h"
#include "modele/ecoute.h"
#include "modele/outils_temps.h"
#include "prise_essai.h"

static int graines = 40;
static bool voir;

static const char *const TYPES[] = { "NOTE", "KIT", "LOOP", "WAVE", "PLUCK", "TALK", "CLOUD", "PAD", "TAPE" };
static const char *mot(ecoute_type_t t) { return t < 0 ? "rien" : TYPES[t]; }

static uint32_t ms(double t) { return (uint32_t)(t * prise_freq() / 1000.0); }
static double en_ms(double trames) { return trames * 1000.0 / prise_freq(); }
static double entre(double bas, double haut) { return bas + (haut - bas) * faux_hasard(); }

// ---------------------------------------------------------------------------
// Les prises

#define PLACES 32

typedef struct
{
    double *x;
    int16_t *brut, *pcm;        // ce que donne le micro ; ce qu'en fait prise.c
    uint32_t nb;
    int nb_places;
    double places[PLACES];      // là où commencent ses sons, en ms
    prise_t p;
} cas_t;

static ecoute_t E;

static cas_t ouvrir(double duree_ms)
{
    cas_t c = { .nb = ms(duree_ms) };
    c.x = calloc(c.nb, sizeof(double));
    c.brut = malloc(c.nb * sizeof(int16_t));
    c.pcm = malloc(c.nb * sizeof(int16_t));
    return c;
}

static void fermer(cas_t *c)
{
    free(c->x);
    free(c->brut);
    free(c->pcm);
}

static void convertir(cas_t *c)
{
    const faux_fond_t fond = { .souffle = 60, .zero = 700 };
    faux_convertir(c->x, c->nb, &fond, c->brut);
}

static void entendre(cas_t *c)
{
    convertir(c);
    memcpy(c->pcm, c->brut, c->nb * sizeof(int16_t));
    prise_traiter(&c->p, c->pcm, c->nb, DEPART_TENU);
    ecoute_prise(&E, &c->p);
    if (!voir)
        return;
    int secs = 0, chantent = 0, sonnent = 0, clarte = 0, chant = 0;
    int32_t fort = 0;
    for (int i = 0; i < E.nb_coups; i++)
        secs += E.coups[i].sec;
    for (int i = 0; i < E.nb_mesures; i++)
        fort = E.m_force[i] > fort ? E.m_force[i] : fort;
    for (int i = 0; i < E.nb_mesures; i++)
        if (8 * E.m_force[i] >= fort)
        {
            sonnent++;
            chantent += E.m_cents[i] >= 0;
            chant += E.m_cents[i] >= 0 ? E.m_clarte[i] : 0;
            clarte += E.m_clarte[i];
        }
    printf("    %-5s « %s »  %d coups (%d secs), %d syllabes, note %d %+d, chante %d/%d (%.2f), clarté %.2f, %.2f BPM, %d temps, %d hors\n",
           mot(E.type), E.pourquoi, E.nb_coups, secs, E.nb_syllabes, E.note, E.centiemes, chantent, sonnent, chant / 4096.0 / (chantent ? chantent : 1),
           clarte / 4096.0 / (sonnent ? sonnent : 1), E.milli_bpm / 1000.0, E.temps, E.hors);
}

static void voix(cas_t *c, double note, double de, double a, double force, const double *h, int nh, double derive)
{
    faux_voix_t v = { .note = note, .debut = ms(de), .fin = ms(a), .attaque = 0.03, .relache = 0.05, .force = force,
                      .vibrato = 12, .harmoniques = h, .nb_harmoniques = nh, .derive = derive };
    faux_voix(c->x, c->nb, &v);
}

// Trois voyelles : leurs harmoniques, vers 130 à 220 Hz.
static const double VOYELLE_A[] = { 0.6, 0.7, 0.9, 1.0, 0.8, 0.6, 0.4, 0.2, 0.15, 0.1 };
static const double VOYELLE_O[] = { 0.9, 1.0, 0.8, 0.3, 0.1, 0.05, 0.03 };
static const double VOYELLE_I[] = { 1.0, 0.8, 0.1, 0.05, 0.03, 0.05, 0.1, 0.2, 0.4, 0.6, 0.6, 0.4, 0.3 };
static const struct { const double *h; int n; } VOYELLES[] = { { VOYELLE_A, 10 }, { VOYELLE_O, 7 }, { VOYELLE_I, 13 } };

// Du bruit entre deux instants, la bande haute (un « s ») ou un claquement (un « t »).
static void consonne(cas_t *c, double de, double a, double force)
{
    double avant = 0.0;
    for (uint32_t i = ms(de); i < ms(a) && i < c->nb; i++)
    {
        const double u = (double)(i - ms(de)) / (ms(a) - ms(de)), b = faux_bruit();
        c->x[i] += (b - avant) * 0.35 * force * sin(M_PI * u);
        avant = b;
    }
}

static cas_t faire_note(double note)
{
    const double duree = entre(700, 2600);
    cas_t c = ouvrir(duree + 600);
    voix(&c, note, 300, 300 + duree, entre(5000, 20000), NULL, 0, 0);
    return c;
}

// Six coups, à la main : des intervalles à peu près égaux, ou pas du tout.
static const double KIT_ECARTS[6] = { 0, 330, 690, 1080, 1420, 1790 };
static cas_t faire_kit(int n, double large)
{
    cas_t c = ouvrir(400 + 390 * n + 300);
    static const double CORPS[] = { 62, 190, 0, 420, 0, 110 }, CHUTE[] = { 90, 70, 25, 40, 45, 80 };
    double t = 300;
    for (int k = 0; k < n; k++)
    {
        if (large > 0.0 && k)
            t += 370 * entre(1.0 - large, 1.0 + large);
        else if (n == 6)
            t = 300 + KIT_ECARTS[k];
        const int i = (int)(6 * faux_hasard()) % 6;
        c.places[c.nb_places++] = t;
        faux_frappe(c.x, c.nb, ms(t), entre(8000, 20000), CHUTE[i], CORPS[i]);
    }
    return c;
}

// Des mesures de batterie : la grosse caisse, la caisse claire, la charley.
static const char *const MOTIFS[][3] = {
    { "x.......x.......", "....x.......x...", "x.x.x.x.x.x.x.x." },
    { "x...x...x...x...", "................", "..x...x...x...x." },
    { "x..x..x...x.....", "....x.......x..x", "x.x.x.x.x.x.x.x." },
    { "x.......x.x.....", "....x.......x...", "xxxxxxxxxxxxxxxx" },
};
static double swing = 0.5;          // où tombe la double croche faible, entre deux fortes
static cas_t faire_boucle(double bpm, int mesures, int motif, double main_ms, bool juste)
{
    const double pas = 15000.0 / bpm, marge = juste ? 0 : 250;
    cas_t c = ouvrir(2 * marge + 16 * mesures * pas);
    for (int k = 0; k < 16 * mesures; k++)
    {
        const double t = marge + fmax(0.0, (k + (k % 2) * (2 * swing - 1)) * pas + main_ms * (faux_hasard() * 2 - 1));
        if (MOTIFS[motif][0][k % 16] == 'x')
            faux_frappe(c.x, c.nb, ms(t), 17000, 90, 58);
        if (MOTIFS[motif][1][k % 16] == 'x')
            faux_frappe(c.x, c.nb, ms(t), 14000, 70, 190);
        if (MOTIFS[motif][2][k % 16] == 'x')
            faux_frappe(c.x, c.nb, ms(t), 6000, 18, 0);
    }
    return c;
}

// Des mots : des voyelles dont la hauteur bouge, des consonnes devant certaines.
// tenue : chantés sur une note.
static cas_t faire_parole(int n, bool tenue)
{
    cas_t c = ouvrir(300 + 260 * n + 400);
    double t = 300;
    const double la = entre(43, 58);
    for (int k = 0; k < n; k++)
    {
        const double longue = entre(110, 170);
        const int v = (k + (int)(3 * faux_hasard())) % 3, avec = (int)(3 * faux_hasard());
        c.places[c.nb_places++] = t;
        if (avec == 0)                  // « s »
        {
            consonne(&c, t, t + 60, 5000);
            t += 50;
        }
        else if (avec == 1)             // « t »
        {
            consonne(&c, t, t + 12, 7000);
            t += 14;
        }
        voix(&c, tenue ? 52 : la + entre(-3, 4), t, t + longue, entre(9000, 16000), VOYELLES[v].h, VOYELLES[v].n,
             tenue ? 0 : entre(-300, 200));
        t += longue + entre(35, 70);
    }
    return c;
}

// Un souffle : du bruit dans une bande large, qui enfle et retombe.
static cas_t faire_souffle(void)
{
    const double duree = entre(1000, 3000);
    cas_t c = ouvrir(duree + 500);
    double grave = 0, lisse = 0;
    const double f = entre(0.25, 0.7), enfle = entre(0.2, 0.8);
    for (uint32_t i = ms(250); i < ms(250 + duree); i++)
    {
        const double u = (i - ms(250)) / (double)ms(duree);
        lisse += f * (faux_bruit() - lisse);
        grave += 0.08 * (lisse - grave);
        c.x[i] = (lisse - grave) * 5000 * sin(M_PI * u) * (1.0 + enfle * sin(2 * M_PI * 1.3 * u));
    }
    return c;
}

// Une voyelle qui passe de l'une à l'autre, sur une note.
static cas_t faire_onde(void)
{
    cas_t c = ouvrir(2600), a = ouvrir(2600), b = ouvrir(2600);
    const double note = entre(48, 57);
    voix(&a, note, 300, 2300, 12000, VOYELLE_O, 7, 0);
    voix(&b, note, 300, 2300, 12000, VOYELLE_I, 13, 0);
    for (uint32_t i = 0; i < c.nb; i++)
    {
        const double u = fmin(1.0, fmax(0.0, (en_ms(i) - 500) / 1600));
        c.x[i] = a.x[i] * (1 - u) + b.x[i] * u;
    }
    fermer(&a);
    fermer(&b);
    return c;
}

static cas_t faire_accord(void)
{
    cas_t c = ouvrir(2600);
    static const double DOUX[] = { 1.0, 0.4, 0.15 };
    const double la = entre(55, 60);
    const double NOTES[] = { 0, 3, 7, 10, 14 };
    for (int k = 0; k < 5; k++)
    {
        faux_voix_t v = { .note = la + NOTES[k], .centiemes = entre(-6, 6), .debut = ms(300), .fin = ms(2300), .attaque = 0.2,
                          .relache = 0.2, .force = 4500, .harmoniques = DOUX, .nb_harmoniques = 3 };
        faux_voix(c.x, c.nb, &v);
    }
    return c;
}

// ---------------------------------------------------------------------------
// Une prise finie

#define EST(voulu) VERIFIER(E.type == ECOUTE_##voulu, "graine %d : %s (« %s »), pas " #voulu, g, mot(E.type), E.pourquoi)

static void essai_note(void)
{
    banc_titre("une note tenue : NOTE, à 10 centièmes");
    double pire = 0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        const double note = entre(40, 81);
        cas_t c = faire_note(note);
        entendre(&c);
        const double ecart = 100 * E.note + E.centiemes - 100 * note;
        pire = fmax(pire, fabs(ecart));
        EST(NOTE);
        VERIFIER(fabs(ecart) <= 10, "graine %d : %d %+d au lieu de %.2f", g, E.note, E.centiemes, note);
        char nom[8], phrase[ECOUTE_POURQUOI];
        texte_note(E.note, nom);
        snprintf(phrase, sizeof(phrase), "One steady note, %s.", nom);
        VERIFIER(!strcmp(E.pourquoi, phrase), "graine %d : « %s »", g, E.pourquoi);
        VERIFIER(!E.milli_bpm, "graine %d : un tempo", g);
        // Et chacune des mesures de la hauteur, en entiers, contre la vraie.
        for (int i = 2; i < E.nb_mesures - 2; i++)
            VERIFIER(fabs(E.m_cents[i] - 100 * note) <= 25, "graine %d, mesure %d : %d au lieu de %.0f", g, i, E.m_cents[i], 100 * note);
        fermer(&c);
    }
    printf("  la note, au pire à %.1f centièmes\n", pire);
}

static double coupes_justes(const cas_t *c, const ecoute_attaque_t *t, int n, int g, double tolere)
{
    double pire = 0;
    VERIFIER(n == c->nb_places, "graine %d : %d au lieu de %d", g, n, c->nb_places);
    for (int k = 0; k < n && k < c->nb_places; k++)
    {
        const double d = en_ms(t[k].ou) - c->places[k];
        pire = fmax(pire, fabs(d));
        VERIFIER(fabs(d) <= tolere, "graine %d, le %de : à %.1f ms du sien", g, k + 1, d);
    }
    return pire;
}

static void essai_kit(void)
{
    banc_titre("six coups : KIT, six coupes à 3 ms");
    double pire = 0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = faire_kit(6, g % 2 ? entre(0.15, 0.5) : 0);
        entendre(&c);
        EST(KIT);
        pire = fmax(pire, coupes_justes(&c, E.coups, E.nb_coups, g, 3.0));
        VERIFIER(!strncmp(E.pourquoi, "Six hits", 8), "graine %d : « %s »", g, E.pourquoi);
        VERIFIER(ecoute_proposer(&E, ECOUTE_NOTE) == ECOUTE_KIT && ecoute_proposer(&E, ECOUTE_KIT) == ECOUTE_KIT
                     && ecoute_proposer(&E, ECOUTE_LOOP) == ECOUTE_LOOP,
                 "graine %d : ce qu'il propose", g);
        // Les mêmes, demandées à part.
        const int n = E.nb_coups;
        uint32_t ou[ECOUTE_ATTAQUES_MAX];
        for (int k = 0; k < n; k++)
            ou[k] = E.coups[k].ou;
        ecoute_attaques(&E, c.pcm, c.nb, c.p.debut, c.p.fin);
        VERIFIER(E.nb_coups == n, "graine %d : %d à part, pas %d", g, E.nb_coups, n);
        for (int k = 0; k < n && k < E.nb_coups; k++)
            VERIFIER(E.coups[k].ou == ou[k], "graine %d, le %de : ailleurs", g, k + 1);
        fermer(&c);
    }
    printf("  la coupe, au pire à %.1f ms\n", pire);

    // Au hasard, il arrive que des coups battent vraiment une mesure.
    banc_titre("de deux à seize coups");
    int battent = 0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)(500 + g));
        cas_t c = faire_kit(2 + g % 15, entre(0.2, 0.5));
        entendre(&c);
        battent += E.type == ECOUTE_LOOP;
        VERIFIER(E.type == ECOUTE_KIT || E.type == ECOUTE_LOOP, "graine %d : %s (« %s »), pas KIT", g, mot(E.type), E.pourquoi);
        coupes_justes(&c, E.coups, E.nb_coups, g, 3.0);
        fermer(&c);
    }
    VERIFIER(battent <= graines / 50, "%d kits sur %d pris pour des boucles", battent, graines);
}

// Un morceau coupé dans un son tenu ne commence pas par un coup ; coupé juste sur
// un coup, si.
static void essai_morceaux(void)
{
    banc_titre("un morceau de prise");
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = ouvrir(1600);
        voix(&c, entre(45, 70), 0, 1600, 12000, NULL, 0, 0);
        entendre(&c);
        ecoute_attaques(&E, c.pcm, c.nb, ms(entre(300, 900)), c.nb);
        VERIFIER(E.nb_coups == 0, "graine %d : %d coups dans une voix tenue", g, E.nb_coups);
        fermer(&c);
        c = faire_kit(6, 0.3);
        entendre(&c);
        ecoute_attaques(&E, c.pcm, c.nb, ms(c.places[2]), ms(c.places[5] - 5));
        VERIFIER(E.nb_coups == 3 && fabs(en_ms(E.coups[0].ou) - c.places[2]) <= 1, "graine %d : %d coups, le premier à %.1f ms, pas %.1f",
                 g, E.nb_coups, en_ms(E.coups[0].ou), c.places[2]);
        fermer(&c);
    }
}

// Les tranches de SLICE (prise_cuite.c) et l'oreille coupent la même prise aux
// mêmes endroits.
static void essai_tranches(void)
{
    banc_titre("les coupes de SLICE, les mêmes");
    for (int g = 0; g < 8; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = faire_kit(6, g % 2 ? 0.4 : 0);
        entendre(&c);
        VERIFIER(essai_garder(&c.p), "pas gardée");
        son_regler(R_REC_LOOP, REC_LOOP_OFF);
        son_regler(R_SLICE_COUNT, 6);
        son_regler(R_SLICE_MODE, SLICE_HITS);
        uint32_t bords[TRANCHES_MAX + 1];
        const int n = prise_tranches(bords);
        VERIFIER(n == 6 && E.nb_coups == 6, "graine %d : %d tranches, %d coups", g, n, E.nb_coups);
        for (int k = 1; k < n && k < E.nb_coups; k++)
            VERIFIER(fabs(en_ms((double)bords[k] - E.coups[k].ou)) <= 3.0, "graine %d, la %de : à %.1f ms l'une de l'autre", g, k,
                     en_ms((double)bords[k] - E.coups[k].ou));
        fermer(&c);
    }
}

static void essai_boucle(void)
{
    banc_titre("deux mesures à 124 : LOOP, le tempo à 0,5");
    double pire = 0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = faire_boucle(124, 2, g % 4, g % 3 * 3.0, g % 2);
        entendre(&c);
        const double bpm = E.milli_bpm / 1000.0;
        EST(LOOP);
        VERIFIER(fabs(bpm - 124) <= 0.5, "graine %d, motif %d : %.2f", g, g % 4, bpm);
        VERIFIER(E.temps == 8 && !strcmp(E.pourquoi, "Two bars at 124 BPM."), "graine %d : %d temps, « %s »", g, E.temps, E.pourquoi);
        const double un = g % 2 ? 0 : 250;
        VERIFIER(fabs(en_ms(E.debut) - un) <= 12, "graine %d : le premier temps à %.1f ms, pas %.0f", g, en_ms(E.debut), un);
        VERIFIER(E.fin <= c.nb && fabs(en_ms(E.fin) - un - 8 * 60000.0 / 124) <= 15, "graine %d : la fin à %.1f ms", g, en_ms(E.fin));
        VERIFIER(ecoute_proposer(&E, ECOUTE_NOTE) == ECOUTE_LOOP && ecoute_proposer(&E, ECOUTE_KIT) == ECOUTE_KIT, "ce qu'il propose");
        pire = fmax(pire, fabs(bpm - 124));
        fermer(&c);
    }
    printf("  le tempo, au pire à %.2f\n", pire);

    banc_titre("swinguées : la même");
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)(700 + g));
        swing = entre(0.5, 0.58);
        cas_t c = faire_boucle(124, 2, 3, 3, false);
        swing = 0.5;
        entendre(&c);
        EST(LOOP);
        VERIFIER(fabs(E.milli_bpm / 1000.0 - 124) <= 0.5 && E.temps == 8, "graine %d : %.2f, %d temps", g, E.milli_bpm / 1000.0, E.temps);
        fermer(&c);
    }

    banc_titre("de 70 à 180, d'une à quatre mesures : LOOP, au double ou à la moitié près");
    int octaves = 0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)(900 + g));
        const double vrai = floor(entre(70, 180));
        cas_t c = faire_boucle(vrai, vrai > 120 ? 2 + g % 3 : 1 + g % 2, g % 4, 4, false);
        entendre(&c);
        EST(LOOP);
        const double r = E.milli_bpm / 1000.0 / vrai;
        if (voir)
            printf("      motif %d à %.0f\n", g % 4, vrai);
        octaves += fabs(r - 1) > 0.01;
        VERIFIER(fabs(r - 1) < 0.006 || fabs(r - 2) < 0.012 || fabs(r - 0.5) < 0.003, "graine %d : %.2f au lieu de %.0f", g,
                 E.milli_bpm / 1000.0, vrai);
        fermer(&c);
    }
    printf("  comptés au double ou à la moitié : %d sur %d\n", octaves, graines);
}

static void essai_parole(void)
{
    banc_titre("cinq syllabes : TALK");
    double pire = 0;
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = faire_parole(5, g % 4 == 3);
        entendre(&c);
        EST(TALK);
        pire = fmax(pire, coupes_justes(&c, E.syllabes, E.nb_syllabes, g, 25.0));
        VERIFIER(!strncmp(E.pourquoi, "Five syllables", 14), "graine %d : « %s »", g, E.pourquoi);
        VERIFIER(ecoute_proposer(&E, ECOUTE_NOTE) == ECOUTE_TALK && ecoute_proposer(&E, ECOUTE_TAPE) == ECOUTE_TAPE, "ce qu'il propose");
        fermer(&c);
    }
    printf("  la syllabe, au pire à %.1f ms\n", pire);
}

static void essai_autres(void)
{
    banc_titre("un souffle : CLOUD");
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = faire_souffle();
        entendre(&c);
        EST(CLOUD);
        VERIFIER(E.note == PRISE_SANS_NOTE && !E.milli_bpm, "graine %d : une note, un tempo", g);
        fermer(&c);
    }
    banc_titre("une voyelle qui change : WAVE ; un coup : PLUCK ; un accord : PAD");
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = faire_onde();
        entendre(&c);
        EST(WAVE);
        VERIFIER(ecoute_proposer(&E, ECOUTE_NOTE) == ECOUTE_NOTE, "une NOTE le reste");
        fermer(&c);
        c = ouvrir(900);
        faux_frappe(c.x, c.nb, ms(300), entre(6000, 20000), entre(15, 80), g % 2 ? entre(60, 500) : 0);
        entendre(&c);
        EST(PLUCK);
        fermer(&c);
        c = faire_accord();
        entendre(&c);
        EST(PAD);
        fermer(&c);
    }
    banc_titre("rien, ou presque rien");
    for (int g = 0; g < 4; g++)
    {
        cas_t c = ouvrir(g < 2 ? 1500 : 30);
        entendre(&c);
        VERIFIER(E.type == ECOUTE_RIEN && !E.pourquoi[0] && !E.nb_coups, "%d ms : %s", g < 2 ? 1500 : 30, mot(E.type));
        VERIFIER(ecoute_proposer(&E, ECOUTE_NOTE) == ECOUTE_NOTE, "rien à proposer");
        fermer(&c);
    }
}

// ---------------------------------------------------------------------------
// En direct

static ecoute_t D;

// La prise telle que le micro la donne, par paquets de « gros » trames au plus.
static void ecouter(const cas_t *c, int gros)
{
    ecoute_ouvrir(&D);
    for (uint32_t i = 0; i < c->nb;)
    {
        uint32_t n = 1 + (uint32_t)(faux_hasard() * gros);
        n = n < c->nb - i ? n : c->nb - i;
        ecoute_bloc(&D, c->brut + i, n);
        i += n;
    }
}

static void essai_direct(void)
{
    banc_titre("en direct : la note, à 10 centièmes");
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        const double note = g % 3 ? entre(38, 93) : entre(84, 93);      // de 73 à 1 760 Hz
        cas_t c = ouvrir(2200);
        voix(&c, note, 300, 2150, entre(1500, 20000), NULL, 0, 0);
        convertir(&c);
        ecouter(&c, 700);
        VERIFIER(fabs(100 * D.note + D.centiemes - 100 * note) <= 10, "graine %d : %d %+d au lieu de %.2f", g, D.note, D.centiemes, note);
        VERIFIER(D.nb_coups <= 1 && D.nb_syllabes == 1, "graine %d : %d coups, %d syllabes", g, D.nb_coups, D.nb_syllabes);
        fermer(&c);
    }
    banc_titre("en direct : les coups et les syllabes se comptent, le tempo aussi");
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = faire_kit(6, 0.3);
        convertir(&c);
        // À mesure : 50 ms après chacun, il est compté.
        ecoute_ouvrir(&D);
        uint32_t lu = 0;
        for (int k = 0; k < 6; k++)
        {
            const uint32_t a = ms(c.places[k] + 50);
            ecoute_bloc(&D, c.brut + lu, a - lu);
            lu = a;
            VERIFIER(D.nb_coups == k + 1, "graine %d : %d coups comptés au %de", g, D.nb_coups, k + 1);
        }
        ecoute_bloc(&D, c.brut + lu, c.nb - lu);
        coupes_justes(&c, D.coups, D.nb_coups, g, 3.0);
        VERIFIER(D.note == PRISE_SANS_NOTE, "graine %d : la note %d dans des coups", g, D.note);
        // Par miettes : aucune trame ne se perd.
        ecouter(&c, 9);
        coupes_justes(&c, D.coups, D.nb_coups, g, 3.0);
        fermer(&c);

        c = faire_parole(5, false);
        convertir(&c);
        ecouter(&c, 700);
        coupes_justes(&c, D.syllabes, D.nb_syllabes, g, 25.0);
        fermer(&c);

        c = faire_boucle(124, 2, g % 4, 3, false);
        convertir(&c);
        ecouter(&c, 700);
        VERIFIER(ecoute_tempo(&D) && fabs(D.milli_bpm / 1000.0 - 124) <= 0.5 && D.temps == 8, "graine %d : %.2f, %d temps", g,
                 D.milli_bpm / 1000.0, D.temps);
        fermer(&c);
    }
    banc_titre("un petit bruit : compté seul, plus après un vrai coup ; presque rien : jamais");
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = ouvrir(1500);
        faux_frappe(c.x, c.nb, ms(400), 220, 40, 0);
        convertir(&c);
        ecouter(&c, 700);
        VERIFIER(D.nb_coups == 0, "graine %d : un frémissement compté", g);
        faux_frappe(c.x, c.nb, ms(700), 1000, 25, 0);
        convertir(&c);
        ecouter(&c, 700);
        VERIFIER(D.nb_coups == 1, "graine %d : %d coups, le petit bruit seul", g, D.nb_coups);
        c.places[c.nb_places++] = 1000;
        faux_frappe(c.x, c.nb, ms(1000), 60000, 60, 0);
        convertir(&c);
        ecouter(&c, 700);
        coupes_justes(&c, D.coups, D.nb_coups, g, 3.0);
        fermer(&c);
    }
    banc_titre("en direct : le souffle ne compte rien");
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)g);
        cas_t c = ouvrir(4000);
        convertir(&c);
        ecouter(&c, 700);
        VERIFIER(!D.nb_coups && !D.nb_syllabes && D.note == PRISE_SANS_NOTE, "graine %d : %d coups, %d syllabes, note %d", g,
                 D.nb_coups, D.nb_syllabes, D.note);
        VERIFIER(!ecoute_tempo(&D) && !D.milli_bpm, "graine %d : un tempo", g);
        fermer(&c);
    }
}

// La page Record (T10) : ecoute_micro à la place de micro_avancer.
static void essai_micro(void)
{
    static int16_t pcm[2 * PRISE_TRAMES_MAX], temoin[2 * PRISE_TRAMES_MAX];
    banc_titre("par le micro : la même prise que micro_avancer, et ce qu'elle dit");
    uint32_t nb[2] = { 0 };
    for (int passe = 0; passe < 2; passe++)
    {
        faux_micro_son(FAUX_FRAPPE);
        micro_ouvrir();
        ecoute_ouvrir(&D);
        for (int i = 0; i < 60; i++)
            passe ? ecoute_micro(&D) : micro_avancer();
        VERIFIER(!passe || !D.nb_coups, "un coup avant la prise");
        VERIFIER(micro_capture()->ouverte > prise_freq() / 2, "la capture n'a rien reçu");
        micro_prendre(passe ? pcm : temoin, 2 * prise_freq(), DEPART_TENU);
        for (int i = 0; i < 60; i++)
            passe ? ecoute_micro(&D) : micro_avancer();
        micro_arreter();
        nb[passe] = micro_capture()->nb;
        if (passe)
        {
            ecoute_micro(&D);
            VERIFIER(D.nb_coups == 1 && fabs(en_ms(D.coups[0].ou) - 300) <= 3, "%d coups, le premier à %.1f ms", D.nb_coups,
                     en_ms(D.coups[0].ou));
        }
        micro_fermer();
    }
    VERIFIER(nb[0] == nb[1] && nb[0] && !memcmp(pcm, temoin, nb[0] * sizeof(int16_t)), "pas la même prise : %u et %u", nb[0], nb[1]);

    // START Sound : les places comptent le quart de seconde d'avant.
    faux_micro_son(FAUX_FRAPPE);
    micro_ouvrir();
    ecoute_ouvrir(&D);
    for (int i = 0; i < 60; i++)
        ecoute_micro(&D);
    micro_prendre(pcm, prise_freq(), DEPART_SON);
    for (int i = 0; i < 90; i++)
        ecoute_micro(&D);
    micro_fermer();
    uint32_t la = 0;
    while (la < micro_capture()->nb && abs(pcm[la] - 700) < 1500)
        la++;
    VERIFIER(la > ms(90) && D.nb_coups == 1 && fabs(en_ms((double)D.coups[0].ou - la)) <= 3, "START Sound : %d coups, à %.1f ms, pas %.1f",
             D.nb_coups, en_ms(D.coups[0].ou), en_ms(la));

    // Une voix : la note se lit pendant la prise, et la prise finie dit la même.
    faux_micro_son(FAUX_VOIX);
    micro_ouvrir();
    ecoute_ouvrir(&D);
    for (int i = 0; i < 60; i++)
        ecoute_micro(&D);
    VERIFIER(D.note == PRISE_SANS_NOTE, "une note avant la voix");
    micro_prendre(pcm, 4 * prise_freq(), DEPART_TENU);
    for (int i = 0; i < 100; i++)
        ecoute_micro(&D);
    VERIFIER(D.note == 69 && abs(D.centiemes + 12) <= 6, "la voix : %d %+d", D.note, D.centiemes);
    for (int i = 0; i < 100; i++)
        ecoute_micro(&D);
    VERIFIER(D.note == PRISE_SANS_NOTE, "la note reste une seconde et demie après la voix");
    micro_arreter();
    const uint32_t n = micro_capture()->nb;
    micro_fermer();
    static prise_t p;
    prise_traiter(&p, pcm, n, DEPART_TENU);
    ecoute_prise(&D, &p);
    VERIFIER(D.type == ECOUTE_NOTE && D.note == 69 && abs(D.centiemes + 12) <= 3, "finie : %s, %d %+d", mot(D.type), D.note, D.centiemes);
}

// ---------------------------------------------------------------------------

// Des sons au hasard, coupés n'importe où : rien ne sort des bornes, tout finit.
static void essai_hasard(void)
{
    banc_titre("n'importe quoi");
    for (int g = 0; g < graines; g++)
    {
        faux_graine((uint32_t)(3000 + g));
        const uint32_t nb = 1 + (uint32_t)(faux_hasard() * faux_hasard() * ms(8000));
        int16_t *x = malloc(nb * sizeof(int16_t));
        for (uint32_t i = 0; i < nb; i++)
            x[i] = (int16_t)(g % 4 == 0   ? entre(-32768, 32767)
                             : g % 4 == 1 ? (i / 40 % 2 ? 32767 : -32768)
                             : g % 4 == 2 ? (i % ms(23) ? 0 : 32767)
                                          : entre(-1, 2));
        prise_t p;
        ecoute_ouvrir(&D);
        ecoute_bloc(&D, x, nb);
        ecoute_tempo(&D);
        const uint32_t de = (uint32_t)(faux_hasard() * nb);
        ecoute_attaques(&D, x, nb, de, nb);
        for (int k = 0; k < D.nb_coups; k++)
            VERIFIER(D.coups[k].ou >= de && D.coups[k].ou < nb && (!k || D.coups[k].ou > D.coups[k - 1].ou), "graine %d : le %de coup", g, k);
        for (int k = 0; k < D.nb_syllabes; k++)
            VERIFIER(D.syllabes[k].ou >= de && D.syllabes[k].ou < nb, "graine %d : la %de syllabe", g, k);
        prise_traiter(&p, x, nb, DEPART_TENU);
        ecoute_prise(&D, &p);
        VERIFIER(strlen(D.pourquoi) < ECOUTE_POURQUOI - 1 && (D.type == ECOUTE_RIEN) == !D.pourquoi[0], "graine %d : « %s »", g, D.pourquoi);
        VERIFIER(D.fin <= nb && D.debut <= nb, "graine %d : la boucle hors de la prise", g);
        free(x);
    }
}

static int lire(const char *chemin)
{
    wav_lu_t l;
    if (wav_ouvrir(&l, chemin) != WAV_OK)
        return printf("%s : pas un WAV que je sache lire\n", chemin), 1;
    voir = true;
    static int16_t bloc[2 * 512];
    int16_t *x = NULL;
    uint32_t nb = 0, n;
    while ((n = wav_lire(&l, bloc, 512)) > 0)
    {
        x = realloc(x, (nb + n) * sizeof(int16_t));
        for (uint32_t i = 0; i < n; i++)
            x[nb++] = l.canaux == 2 ? (int16_t)((bloc[2 * i] + bloc[2 * i + 1]) / 2) : bloc[i];
    }
    const double freq = l.frequence;
    wav_fermer(&l);
    for (int forte = 0; forte < 2; forte++)
    {
        labo_puissance(forte);
        outil_temps_t o = { 0 };
        if (!outil_reechantillonner(&o, x, nb, freq, prise_freq()) || !outil_temps_finir(&o))
            return 1;
        cas_t c = { 0 };
        int16_t *y = outil_temps_prendre(&o, &c.nb);
        c.nb = c.nb < prise_trames_max() ? c.nb : prise_trames_max();
        c.x = calloc(c.nb, sizeof(double));
        c.brut = malloc(c.nb * sizeof(int16_t));
        c.pcm = malloc(c.nb * sizeof(int16_t));
        for (uint32_t i = 0; i < c.nb; i++)
            c.x[i] = y[i];
        free(y);
        outil_temps_oublier(&o);
        entendre(&c);
        if (!forte)
        {
            printf("      les coups :");
            for (int k = 0; k < E.nb_coups; k++)
                printf(" %.0f%s", en_ms(E.coups[k].ou), E.coups[k].sec ? "" : "~");
            printf("\n      les syllabes :");
            for (int k = 0; k < E.nb_syllabes; k++)
                printf(" %.0f", en_ms(E.syllabes[k].ou));
            printf("\n");
        }
        fermer(&c);
    }
    free(x);
    return 0;
}

static const struct
{
    const char *nom;
    void (*essai)(void);
} ESSAIS[] = {
    { "note", essai_note },     { "kit", essai_kit },       { "boucle", essai_boucle },     { "parole", essai_parole },
    { "autres", essai_autres }, { "direct", essai_direct }, { "micro", essai_micro },       { "tranches", essai_tranches },
    { "morceaux", essai_morceaux }, { "hasard", essai_hasard },
};

int main(int argc, char **argv)
{
    banc_demarrer();
    if (argc > 2 && !strcmp(argv[1], "lire"))
        return lire(argv[2]);
    int seule = -1;
    const char *choix = NULL;
    for (int i = 1; i < argc; i++)
    {
        if (!strcmp(argv[i], "voir"))
        {
            voir = true;
            graines = 6;
        }
        else if (!strcmp(argv[i], "ds") || !strcmp(argv[i], "iphone"))
            seule = argv[i][0] == 'i';
        else if (atoi(argv[i]) > 0)
            graines = atoi(argv[i]);
        else
            choix = argv[i];
    }
    for (int forte = 0; forte < 2; forte++)
    {
        if (seule >= 0 && seule != forte)
            continue;
        banc_demarrer();
        labo_puissance(forte);
        printf(forte ? "Comme l'iPhone\n" : "Comme la DS\n");
        for (int i = 0; i < (int)(sizeof(ESSAIS) / sizeof(ESSAIS[0])); i++)
            if (!choix || !strcmp(choix, ESSAIS[i].nom))
                ESSAIS[i].essai();
    }
    return banc_bilan("ecoute");
}
