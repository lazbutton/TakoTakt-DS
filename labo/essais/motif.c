// TakoTakt Lab, essais : BEAT et l'ordre d'une boucle, sans écran (fiche T03).
//
// Chaque note est datée à la trame depuis le départ ; les dates attendues se
// calculent ici en secondes, d'après le tempo.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe.h"
#include "modele/motif.h"

typedef struct
{
    int trame, quoi, note, vel;
} trace_t;
#define TRACE_MAX 20000
static trace_t trace[TRACE_MAX];
static int nb_trace, ici;       // ici : le bloc à calculer
static int tenues[128];
static a_jouer_t ev[A_JOUER_MAX];

static void garder(int n)
{
    int avant = 0;
    for (int i = 0; i < n; i++)
    {
        VERIFIER(ev[i].trame < BLOC && ev[i].trame >= avant, "bloc %d : la trame %d après %d", ici, ev[i].trame, avant);
        avant = ev[i].trame;
        if (ev[i].quoi == JOUER_ON)
        {
            VERIFIER(!tenues[ev[i].note], "bloc %d : la note %d repart sans avoir été lâchée", ici, ev[i].note);
            tenues[ev[i].note] = 1;
        }
        else if (ev[i].quoi == JOUER_OFF)
        {
            VERIFIER(tenues[ev[i].note], "bloc %d : la note %d lâchée sans être tenue", ici, ev[i].note);
            tenues[ev[i].note] = 0;
        }
        if (nb_trace < TRACE_MAX)
            trace[nb_trace++] = (trace_t){ ici * BLOC + ev[i].trame, ev[i].quoi, ev[i].note, ev[i].velocite };
    }
}

static int nb_tenues(void)
{
    int n = 0;
    for (int i = 0; i < 128; i++)
        n += tenues[i];
    return n;
}

static void vider(void)
{
    beat_arreter(ev);
    boucle_arreter(ev);
    nb_trace = ici = 0;
    memset(tenues, 0, sizeof(tenues));
}

// La trame où tombe un moment, en secondes : la première qui ne le précède pas.
static int trame_a(double s)
{
    return (int)ceil(s * HORLOGE_BUS / TOPS_PAR_TRAME - 1e-6);
}

static double pas_s(double pas, int tempo)
{
    return pas * 15.0 / tempo;
}

static void beat_blocs(const beat_t *b, const beat_yours_t *y, int n)
{
    for (int i = 0; i < n; i++, ici++)
        garder(beat_bloc(b, y, ev));
}

static int blocs_de(double s)
{
    return trame_a(s) / BLOC + 1;
}

// Les notes qui partent, comparées à une grille écrite à la main.
static void comparer(const char *const *rangs, int nb_rangs, int pas, int passes, int swing, int tempo, int note)
{
    int i = 0, manque = 0, faux = 0, attendues = 0;
    for (int k = 0; k < pas * passes; k++)
        for (int c = 0; c < nb_rangs; c++)
        {
            if (rangs[c][k % pas] == '.')
                continue;
            attendues++;
            while (i < nb_trace && trace[i].quoi != JOUER_ON)
                i++;
            if (i >= nb_trace)
            {
                manque++;
                continue;
            }
            int t = trame_a(pas_s(k + (k & 1 ? swing / 200.0 : 0), tempo));
            faux += trace[i].note != note + c || trace[i].trame != t;
            VERIFIER(trace[i].note == note + c && trace[i].trame == t, "pas %d, coup %d : note %d à la trame %d, pas %d", k, c,
                     trace[i].note, trace[i].trame, t);
            i++;
            if (faux > 3)
                return;
        }
    VERIFIER(!manque && attendues > 0, "%d notes manquent sur %d", manque, attendues);
}

static const char *const TEK[6] =
{
    "X...X...X...X...", "....X.......X...", "..X...X...X...X.", ".......X.......X", "................", "..........X.....",
};

static void essai_tek(void)
{
    banc_titre("TEK à 150 : chaque pas à sa trame, sur huit mesures");
    vider();
    beat_t b = { BEAT_TEK, 16, 0, 150, 100, 6, 36 };
    beat_lancer();
    beat_blocs(&b, NULL, blocs_de(pas_s(8 * 16 - 0.5, 150)));
    comparer(TEK, 6, 16, 8, 0, 150, 36);
    VERIFIER(beat_place() == 15, "le pas %d", beat_place());
    garder(beat_arreter(ev));
    VERIFIER(!nb_tenues() && beat_place() == -1 && !beat_joue(), "%d notes tenues après l'arrêt", nb_tenues());

    banc_titre("aucune dérive : mille mesures à 149, SWING 33");
    vider();
    b.tempo = 149;
    b.swing = 33;
    b.coups = 1;
    b.motif = BEAT_YOURS;
    beat_yours_t y = { { { 0 } } };
    beat_poser(&y, 0, 15, FORCE_FORT);
    beat_lancer();
    int fin = blocs_de(pas_s(1000 * 16, 149));
    trace_t derniere = { 0, 0, 0, 0 };
    for (int i = 0; i < fin; i++, ici++)
    {
        int n = beat_bloc(&b, &y, ev);
        for (int k = 0; k < n; k++)
            if (ev[k].quoi == JOUER_ON)
                derniere = (trace_t){ ici * BLOC + ev[k].trame, JOUER_ON, ev[k].note, 0 };
    }
    int voulue = trame_a(pas_s(999 * 16 + 15 + 0.165, 149));
    VERIFIER(derniere.trame == voulue, "la millième : trame %d, pas %d", derniere.trame, voulue);

    banc_titre("SWING, à trois tempos : les pas impairs seuls, à leur trame");
    static const int TEMPOS[3] = { 40, 97, 240 };
    for (int t = 0; t < 3; t++)
        for (int s = 0; s <= 100; s += 25)
        {
            vider();
            b = (beat_t){ BEAT_TEK, 16, s, TEMPOS[t], 100, 6, 36 };
            beat_lancer();
            beat_blocs(&b, NULL, blocs_de(pas_s(31.9, TEMPOS[t])));
            comparer(TEK, 6, 16, 2, s, TEMPOS[t], 36);
        }

    banc_titre("les coups du kit seuls ; la force ; un coup va jusqu'au suivant");
    vider();
    b = (beat_t){ BEAT_BREAK, 16, 0, 120, 100, 2, 60 };
    beat_lancer();
    beat_blocs(&b, NULL, blocs_de(pas_s(16, 120)));
    int doux = 0;
    for (int i = 0; i < nb_trace; i++)
    {
        VERIFIER(trace[i].note == 60 || trace[i].note == 61, "la note %d", trace[i].note);
        doux += trace[i].quoi == JOUER_ON && trace[i].vel == 40;
    }
    VERIFIER(doux == 3, "%d fantômes à 40", doux);
    VERIFIER(nb_tenues() == 2, "%d coups tenus", nb_tenues());

    banc_titre("le tempo changé en route : le motif continue d'où il en est");
    vider();
    b = (beat_t){ BEAT_FOUR, 16, 0, 90, 100, 1, 36 };
    beat_lancer();
    beat_blocs(&b, NULL, 1000);
    b.tempo = 180;
    nb_trace = 0;
    beat_blocs(&b, NULL, 1000);
    double s_bloc = BLOC * (double)TOPS_PAR_TRAME / HORLOGE_BUS;
    double fait = 1000 * s_bloc / (15.0 / 90);
    double suivant = ceil(fait / 4) * 4;
    int t = trame_a(1000 * s_bloc + pas_s(suivant - fait, 180));
    for (int i = 0; i < nb_trace; i++)
        if (trace[i].quoi == JOUER_ON)
        {
            VERIFIER(abs(trace[i].trame - t) <= 1, "trame %d, pas %d", trace[i].trame, t);
            break;
        }

    banc_titre("STEPS : 8 pas tournent, 32 ont leur seconde mesure ; changé en route, le compte reste sur la mesure");
    vider();
    b = (beat_t){ BEAT_TEK, 8, 0, 150, 100, 6, 36 };
    beat_lancer();
    beat_blocs(&b, NULL, blocs_de(pas_s(23.9, 150)));
    static const char *const TEK_8[6] = { "X...X...", "....X...", "..X...X.", ".......X", "........", "........" };
    comparer(TEK_8, 6, 8, 3, 0, 150, 36);
    b.pas = 32;
    beat_blocs(&b, NULL, blocs_de(pas_s(8, 150)));
    VERIFIER(beat_place() % 8 == 7 || beat_place() % 8 == 0, "le pas %d", beat_place());
    for (int m = 0; m < BEAT_YOURS; m++)
    {
        bool differe = false;
        for (int c = 0; c < BEAT_COUPS; c++)
            for (int p = 0; p < 16; p++)
                differe |= beat_force(m, NULL, c, p) != beat_force(m, NULL, c, p + 16);
        VERIFIER(differe, "motif %d : la seconde mesure est la première", m);
    }
    VERIFIER(beat_pas(0) == 8 && beat_pas(1) == 16 && beat_pas(2) == 32, "les rangs de STEPS");
}

static void essai_synthe(void)
{
    banc_titre("jusqu'au synthé : a_jouer_faire tient et lâche les voix");
    vider();
    labo_init();
    son_demarrer();
    beat_t b = { BEAT_TEK, 16, 0, 150, 100, 6, 36 };
    int16_t s[BLOC * 2];        // (synthe_bloc : labo_bloc ferait jouer la phrase du son, modele/phrase.c)
    uint8_t notes[128];
    beat_lancer();
    for (int i = 0; i < blocs_de(pas_s(4.5, 150)); i++)
    {
        a_jouer_faire(ev, beat_bloc(&b, NULL, ev));
        synthe_bloc(s);
    }
    synthe_notes(notes);
    VERIFIER(notes[36] && notes[37] && notes[38], "le pas 5 : les trois premiers coups sonnent");
    a_jouer_faire(ev, beat_arreter(ev));
    for (int i = 0; i < 6000; i++)
        synthe_bloc(s);
    VERIFIER(labo_voix() == 0, "%d voix après l'arrêt", labo_voix());
}

static void essai_yours(void)
{
    banc_titre("YOURS : quatre coups tapés, à 40 ms près, retrouvés à leur pas et rejoués ; aucun redit");
    static const struct { int coup, pas, ecart_ms, vel, force; } TAPES[4] =
        { { 0, 0, 0, 110, FORCE_FORT }, { 2, 6, -40, 70, FORCE_MOYEN }, { 1, 9, 40, 30, FORCE_DOUX }, { 5, 14, -25, 100, FORCE_FORT } };
    static const int RETARDS[3] = { 0, 1024, 3000 };
    for (int r = 0; r < 3; r++)
    {
        vider();
        beat_yours_t y = { { { 0 } } };
        beat_t b = { BEAT_YOURS, 16, 0, 120, 100, 6, 36 };
        VERIFIER(beat_vide(&y), "vide au départ");
        VERIFIER(beat_taper(&b, &y, 0, 110, RETARDS[r]) == 0 && beat_joue(), "le premier coup lance le motif au premier pas");
        for (int k = 1; k < 4; k++)
        {
            // Tapé quand on entend le pas : « retard » trames après son calcul.
            int quand = (trame_a(pas_s(TAPES[k].pas, 120) + TAPES[k].ecart_ms / 1000.0) + RETARDS[r]) / BLOC;
            beat_blocs(&b, &y, quand - ici);
            int p = beat_taper(&b, &y, TAPES[k].coup, TAPES[k].vel, RETARDS[r]);
            VERIFIER(p == TAPES[k].pas, "retard %d : le coup %d au pas %d, pas %d", RETARDS[r], k, p, TAPES[k].pas);
        }
        int mesure = blocs_de(pas_s(15.99, 120));
        beat_blocs(&b, &y, mesure - ici);
        int ons = 0;
        for (int i = 0; i < nb_trace; i++)
            ons += trace[i].quoi == JOUER_ON;
        VERIFIER(ons == 0, "retard %d : %d coups redits à la première mesure", RETARDS[r], ons);
        nb_trace = 0;
        beat_blocs(&b, &y, blocs_de(pas_s(31.9, 120)) - ici);
        int i = 0;
        for (int k = 0; k < 4; k++)
        {
            while (i < nb_trace && trace[i].quoi != JOUER_ON)
                i++;
            VERIFIER(i < nb_trace && trace[i].note == 36 + TAPES[k].coup && trace[i].trame == trame_a(pas_s(16 + TAPES[k].pas, 120)),
                     "retard %d : le coup %d rejoué", RETARDS[r], k);
            VERIFIER(beat_force(BEAT_YOURS, &y, TAPES[k].coup, TAPES[k].pas) == TAPES[k].force, "sa force");
            i++;
        }
        for (; i < nb_trace; i++)
            VERIFIER(trace[i].quoi != JOUER_ON, "un coup de trop : %d", trace[i].note);
    }

    banc_titre("un pas touché ; un motif recopié ; effacer ; hors bornes");
    beat_yours_t y;
    for (int m = 0; m < BEAT_YOURS; m++)
    {
        beat_copier(&y, m);
        for (int c = 0; c < BEAT_COUPS; c++)
            for (int p = 0; p < BEAT_PAS_MAX; p++)
                if (beat_force(BEAT_YOURS, &y, c, p) != beat_force(m, NULL, c, p))
                    VERIFIER(false, "motif %d, coup %d, pas %d", m, c, p);
        VERIFIER(!beat_vide(&y), "motif %d recopié", m);
    }
    beat_effacer(&y);
    VERIFIER(beat_basculer(&y, 15, 31) && beat_force(BEAT_YOURS, &y, 15, 31) == FORCE_FORT && beat_force(BEAT_YOURS, &y, 15, 30) == 0,
             "allumé");
    VERIFIER(!beat_basculer(&y, 15, 31) && beat_vide(&y), "éteint");
    beat_poser(&y, 16, 0, 3);
    beat_poser(&y, 0, 32, 3);
    beat_poser(&y, -1, -1, 3);
    VERIFIER(beat_vide(&y) && beat_force(9, &y, 0, 0) == 0 && beat_force(BEAT_TEK, NULL, 6, 0) == 0, "hors bornes : rien");
}

// ---------------------------------------------------------------------------
// La boucle

static void boucle_blocs(const boucle_t *b, ordre_yours_t *y, int n)
{
    for (int i = 0; i < n; i++, ici++)
        garder(boucle_bloc(b, y, ev));
}

static uint32_t bords[BOUCLE_TRANCHES + 1];
static void parts_egales(int n, int mesures)
{
    for (int i = 0; i <= n; i++)
        bords[i] = 500 + (uint32_t)i * 4000;
    boucle_couper(bords, n, mesures);
}

// Les départs de la trace : la tranche de chacun, et sa date en pas.
static void departs(const int *tranches, const double *pas, int n, int note, int tempo)
{
    int i = 0;
    for (int k = 0; k < n; k++)
    {
        while (i < nb_trace && trace[i].quoi != JOUER_ON)
            i++;
        VERIFIER(i < nb_trace, "le départ %d manque", k);
        if (i >= nb_trace)
            return;
        int t = trame_a(pas_s(pas[k], tempo));
        VERIFIER(trace[i].note == note + tranches[k] && abs(trace[i].trame - t) <= 0, "départ %d : tranche %d à %d, attendu %d à %d", k,
                 trace[i].note - note + 1, trace[i].trame, tranches[k] + 1, t);
        i++;
    }
    for (; i < nb_trace; i++)
        VERIFIER(trace[i].quoi != JOUER_ON, "un départ de trop à %d", trace[i].trame);
}

static void essai_ordres(void)
{
    static const int ATTENDUS[NB_ORDRES][16] =
    {
        { 0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7 },
        { 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7 },
        { 0, 2, 4, 6, 0, 2, 4, 6, 0, 2, 4, 6, 0, 2, 4, 6 },
        { 7, 6, 5, 4, 3, 2, 1, 0, 7, 6, 5, 4, 3, 2, 1, 0 },
        { 0, 0, 2, 3, 4, 4, 4, 7, 0, 0, 2, 3, 4, 4, 4, 7 },     // celui de la planche : 1 1 3 4 5 5 5 8
    };
    ordre_yours_t y = { { 1, 1, 3, 4, 5, 5, 5, 8 } };
    double pas[16];
    for (int i = 0; i < 16; i++)
        pas[i] = 4 * i;
    for (int o = 0; o < NB_ORDRES; o++)
    {
        char titre[80];
        snprintf(titre, sizeof(titre), "l'ordre %d à 150, deux tours : chaque tranche sur son temps", o);
        banc_titre(titre);
        vider();
        parts_egales(8, 2);
        boucle_t b = { o, 100, 0, 150, 100, 60, false };
        boucle_lancer();
        boucle_blocs(&b, &y, blocs_de(pas_s(63.9, 150)));
        departs(ATTENDUS[o], pas, 16, 60, 150);
        int tranche;
        VERIFIER(boucle_place(&tranche) == 7 && tranche == ATTENDUS[o][15] && boucle_passe() == 1, "la place");
        VERIFIER(boucle_tete() >= 990, "la tête à %d", boucle_tete());
        for (int i = 0; i < 16; i++)
            VERIFIER(boucle_tranche(o, &y, i & 7, 8, i >> 3) == ATTENDUS[o][i], "ce que montre la case %d", i);
        garder(boucle_arreter(ev));
        VERIFIER(!nb_tenues() && boucle_place(NULL) == -1 && boucle_tete() == -1, "%d tenues après l'arrêt", nb_tenues());
    }
    for (int o = 0; o < NB_ORDRES; o++)
        for (int n = 1; n <= 16; n++)
            for (int i = 0; i < n; i++)
                for (int tour = 0; tour < 2; tour++)
                {
                    int t = boucle_tranche(o, &y, i, n, tour);
                    VERIFIER(t >= 0 && t < n, "ordre %d, %d tranches, case %d : %d", o, n, i, t);
                }
    ordre_yours_t zero = { { 0 } };
    VERIFIER(boucle_tranche(ORDRE_YOURS, &zero, 5, 8, 0) == 5, "YOURS vide : la boucle telle quelle");

    banc_titre("GATE et SWING");
    vider();
    parts_egales(16, 1);
    boucle_t b = { ORDRE_DROIT, 50, 0, 120, 100, 60, false };
    boucle_lancer();
    boucle_blocs(&b, &y, blocs_de(pas_s(4.9, 120)));
    int k = 0;
    for (int i = 0; i < nb_trace; i++)
        if (trace[i].quoi == JOUER_OFF)
        {
            VERIFIER(trace[i].trame == trame_a(pas_s(k + 0.5, 120)), "GATE 50 : la tranche %d s'arrête à %d", k, trace[i].trame);
            k++;
        }
    VERIFIER(k >= 4, "%d fins", k);
    vider();
    b.gate = 100;
    b.swing = 50;
    static const int DROIT[6] = { 0, 1, 2, 3, 4, 5 };
    static const double BALANCE[6] = { 0, 1.25, 2, 3.25, 4, 5.25 };
    boucle_lancer();
    boucle_blocs(&b, &y, blocs_de(pas_s(5.9, 120)));
    departs(DROIT, BALANCE, 6, 60, 120);

    banc_titre("des tranches inégales (aux attaques) : chacune à sa place dans la mesure");
    vider();
    static const uint32_t INEGAUX[5] = { 1000, 1500, 3000, 3500, 5000 };
    static const double OU[4] = { 0, 2, 8, 10 };
    boucle_couper(INEGAUX, 4, 1);
    b = (boucle_t){ ORDRE_DROIT, 100, 0, 124, 100, 60, false };
    boucle_lancer();
    boucle_blocs(&b, &y, blocs_de(pas_s(15.9, 124)));
    departs(DROIT, OU, 4, 60, 124);
}

static void essai_saut(void)
{
    banc_titre("un pad touché : la case suivante, sur le temps ; la boucle garde sa place");
    vider();
    parts_egales(8, 2);
    ordre_yours_t y = { { 0 } };
    boucle_t b = { ORDRE_YOURS, 100, 0, 150, 100, 60, true };
    VERIFIER(!boucle_toucher(3), "arrêtée : le pad se joue comme une touche");
    boucle_notee();
    boucle_lancer();
    boucle_blocs(&b, &y, blocs_de(pas_s(2.1, 150)));
    VERIFIER(boucle_toucher(0), "touché dans la première case");
    boucle_lever();
    boucle_blocs(&b, &y, blocs_de(pas_s(31.9, 150)) - ici);
    static const int SAUT[8] = { 0, 0, 2, 3, 4, 5, 6, 7 };
    static const double TEMPS[16] = { 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60 };
    departs(SAUT, TEMPS, 8, 60, 150);
    VERIFIER(y.tranches[1] == 1 && y.tranches[0] == 0 && boucle_notee() && !boucle_notee(), "RECORD l'a gardé");

    banc_titre("tenu : il bégaie, deux fois puis quatre par case ; RECORD garde l'ordre de la planche");
    boucle_blocs(&b, &y, blocs_de(pas_s(32 + 13, 150)) - ici);
    nb_trace = 0;
    boucle_toucher(4);
    boucle_blocs(&b, &y, blocs_de(pas_s(32 + 25, 150)) - ici);
    boucle_lever();
    boucle_blocs(&b, &y, blocs_de(pas_s(63.9, 150)) - ici);
    static const int BEGAIE[] = { 4, 4, 4, 4, 4, 4, 4, 4, 7 };
    static const double QUAND[] = { 48, 50, 52, 53, 54, 55, 56, 57, 60 };
    // Lâché après 57 : la tranche va au bout de sa case, sans se redire à 58.
    departs(BEGAIE, QUAND, 9, 60, 150);
    static const uint8_t PLANCHE[8] = { 0, 1, 0, 0, 5, 5, 5, 0 };
    VERIFIER(!memcmp(y.tranches, PLANCHE, 8), "YOURS : %d %d %d %d %d %d %d %d", y.tranches[0], y.tranches[1], y.tranches[2],
             y.tranches[3], y.tranches[4], y.tranches[5], y.tranches[6], y.tranches[7]);
    nb_trace = 0;
    boucle_blocs(&b, &y, blocs_de(pas_s(95.9, 150)) - ici);
    static const int REJOUE[8] = { 0, 0, 2, 3, 4, 4, 4, 7 };
    double apres[8];
    for (int i = 0; i < 8; i++)
        apres[i] = 64 + 4 * i;
    departs(REJOUE, apres, 8, 60, 150);

    banc_titre("sans RECORD, YOURS ne change pas ; un ordre recopié");
    b.prise = false;
    boucle_notee();
    ordre_yours_t avant = y;
    boucle_toucher(6);
    boucle_blocs(&b, &y, 600);
    boucle_lever();
    VERIFIER(!memcmp(&avant, &y, sizeof(y)) && !boucle_notee(), "YOURS a changé");
    boucle_copier(&y, ORDRE_ENVERS, 8);
    for (int i = 0; i < 8; i++)
        VERIFIER(boucle_tranche(ORDRE_YOURS, &y, i, 8, 0) == 7 - i, "la case %d", i);

    banc_titre("les coupes changées en jouant : la boucle garde sa place, le bégaiement serré s'arrête, rien ne reste tenu");
    vider();
    parts_egales(8, 2);
    b = (boucle_t){ ORDRE_DROIT, 100, 0, 150, 100, 60, false };
    boucle_lancer();
    boucle_blocs(&b, &y, blocs_de(pas_s(17, 150)));
    parts_egales(16, 2);
    nb_trace = 0;
    boucle_blocs(&b, &y, blocs_de(pas_s(21, 150)) - ici);
    static const int SEIZE[2] = { 9, 10 };
    static const double SEIZE_OU[2] = { 18, 20 };
    departs(SEIZE, SEIZE_OU, 2, 60, 150);
    // Au hasard : tout change sans cesse ; garder() vérifie chaque note.
    uint32_t h = 12345;
    for (int i = 0; i < 4000; i++)
    {
        nb_trace = 0;
        uint32_t x = hasard_suivant(&h);
        switch (x % 9)
        {
            case 0: b.ordre = (int)(x >> 8) % NB_ORDRES; break;
            case 1: b.swing = (int)(x >> 8) % 101; break;
            case 2: b.gate = 10 + (int)(x >> 8) % 91; break;
            case 3: b.tempo = 40 + (int)(x >> 8) % 201; break;
            case 4: boucle_toucher((int)(x >> 8) % 16); break;
            case 5: boucle_lever(); break;
            case 6: b.prise = x >> 8 & 1; break;
            case 7: parts_egales(1 + (int)(x >> 8) % 16, 1 + (int)(x >> 16) % 4); break;
            default: break;
        }
        boucle_blocs(&b, &y, 40);
        VERIFIER(boucle_tete() >= 0 && boucle_tete() < 1000 && boucle_place(NULL) < boucle_cases(), "la tête à %d", boucle_tete());
    }
    garder(boucle_arreter(ev));
    VERIFIER(nb_tenues() == 0, "%d notes tenues", nb_tenues());
}

int main(void)
{
    essai_tek();
    essai_synthe();
    essai_yours();
    essai_ordres();
    essai_saut();
    return banc_bilan("motif");
}
