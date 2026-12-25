// TakoTakt Lab, essais : WAVE (PLAN-TYPES.md, fiche T16), la table et ce qui la parcourt.
//
// Une voix de synthèse qui s'éclaircit : chaque cycle est une période, avec les couleurs
// que la prise a là ; la table est juste sur ses touches ; POSITION, SCAN (Env, LFO, Loop)
// comparés à l'enveloppe et au LFO du synthé ; ce que SCAN emprunte au patch et rend ;
// ROOT, SMOOTH, REVERSE ; du bruit, une prise trop courte ; rouvert à l'octet. Comme la DS,
// puis comme l'iPhone.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/grain.h"
#include "coeur/synthe_interne.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/cuire_wave.h"
#include "modele/historique.h"
#include "modele/type.h"
#include "moteur/jeu.h"
#include "prise_essai.h"

static bool forte;

// Sur la DS, une table se coupe d'image en image : ici, chaque geste attend la sienne.
static bool regler_et_finir(int id, int v) { const bool b = son_regler(id, v); type_finir(); return b; }
static bool changer_et_finir(int type) { const bool b = type_changer(type); type_finir(); return b; }
static void charger_et_finir(const son_t *s, const char *quoi) { son_charger(s, quoi); type_finir(); }
static bool revenir_et_finir(int ligne) { const bool b = historique_revenir(ligne); type_finir(); return b; }
#define son_regler regler_et_finir
#define type_changer changer_et_finir
#define son_charger charger_et_finir
#define historique_revenir revenir_et_finir

#define NOTE 57                 // 220 Hz
#define HARMO 8
// Le synthé compte en FREQ_ECH ce qui sort au bus divisé par 1024 : ses notes, et les prises
// accordées sur lui, sont 2 centièmes sous le diapason. À prise_freq(), le même rapport.
#define FREQ_ECH_REEL (((double)HORLOGE_BUS / TOPS_PAR_TRAME) / FREQ_ECH)

static double hz(double note) { return 440.0 * pow(2, (note - 69) / 12) * FREQ_ECH_REEL; }

// La force de l'harmonique h quand la prise en est à u (0 à 1) : de plus en plus claire.
static double force(int h, double u) { return exp(-(h - 1) * (1.6 - 1.3 * u)); }

typedef struct
{
    double note, glisse;        // en demi-tons ; elle monte d'autant, du début à la fin
    double secondes, bruit;
    double avant, apres;        // du silence, en secondes
} chant_t;

static void chanter(const chant_t *c)
{
    const uint32_t f = prise_freq(), avant = (uint32_t)(c->avant * f), dure = (uint32_t)(c->secondes * f);
    const uint32_t nb = avant + dure + (uint32_t)(c->apres * f);
    int16_t *pcm = calloc(nb, sizeof(int16_t));
    double phase = 0;
    faux_graine(16);
    for (uint32_t i = 0; i < dure; i++)
    {
        const double u = (double)i / dure;
        double v = 0;
        for (int h = 1; h <= HARMO && c->note > 0; h++)
            v += force(h, u) * sin(2 * M_PI * h * phase + 0.4 * h);
        phase += hz(c->note + c->glisse * u) / prise_freq();
        pcm[avant + i] = (int16_t)(9000 * v + c->bruit * faux_bruit());
    }
    const double centre = c->note + c->glisse / 2;
    prise_t p = { .pcm = pcm, .nb = nb, .debut = 0, .fin = nb, .note = c->note > 0 ? (int)lround(centre) : PRISE_SANS_NOTE };
    p.centiemes = c->note > 0 ? (int)lround(100 * (centre - p.note)) : 0;
    VERIFIER(essai_garder(&p), "pas gardée");
    free(pcm);
    type_changer(TYPE_WAVE);
}

static void demarrer(void)
{
    banc_demarrer();
    faux_carte_vider();
    labo_puissance(forte);
    carte_init();
}

static void voix(void)
{
    demarrer();
    chanter(&(chant_t){ .note = NOTE, .secondes = 2 });
}

static uint32_t empreinte(void)
{
    const sample_t *c = prise_cuite();
    uint32_t h = 2166136261u;
    for (uint32_t i = 0; c && i < c->zones[0].tete + c->zones[0].boucle; i++)
        h = (h ^ (uint16_t)c->zones[0].ech[i]) * 16777619u;
    return c ? (h ^ c->cycle ^ (uint32_t)c->nb_cycles << 16) * 16777619u ^ c->zones[0].racine : 0;
}

static double harmonique(const int16_t *y, int h)
{
    double r = 0, m = 0;
    for (int i = 0; i < WAVE_CYCLE; i++)
    {
        r += y[i] * cos(2 * M_PI * h * i / WAVE_CYCLE);
        m += y[i] * sin(2 * M_PI * h * i / WAVE_CYCLE);
    }
    return hypot(r, m);
}

static double efficace(const int16_t *y)
{
    double s = 0;
    for (int i = 0; i < WAVE_CYCLE; i++)
        s += (double)y[i] * y[i];
    return sqrt(s / WAVE_CYCLE);
}

// Chaque cycle : refermé, d'une seule période, aux couleurs de l'endroit d'où il vient, au
// niveau des autres, et semblable à son voisin.
static void verifier_cycles(const char *quoi, int voulus, double secondes, double avant, double tolerance)
{
    const wave_table_t *t = wave_table();
    const sample_t *c = prise_cuite();
    VERIFIER(t && c && sample_valide(c) && c->cycle == WAVE_CYCLE && c->nb_cycles == t->nb && t->cycles == voulus && c->nb_zones == 1,
             "%s : pas de table de %d cycles", quoi, voulus);
    if (!t)
        return;
    const int fois = t->nb / t->cycles;
    double pire = 0, marche = 0, proche = 1, niveau = efficace(t->ech), ecart = 0;
    for (int k = 0; k < t->cycles; k++)
    {
        const int16_t *y = t->ech + k * fois * WAVE_CYCLE;
        const double ou = (double)wave_trame(t, k * 65535 / (t->cycles - 1)) / prise_freq(), u = (ou - avant) / secondes;
        const double h1 = harmonique(y, 1);
        for (int h = 2; h <= 4; h++)
        {
            const double db = 20 * log10(harmonique(y, h) / h1 / (force(h, u) / force(1, u)));
            pire = fabs(db) > pire ? fabs(db) : pire;
        }
        double pas = 0;
        for (int i = 1; i < WAVE_CYCLE; i++)
            pas = abs(y[i] - y[i - 1]) > pas ? abs(y[i] - y[i - 1]) : pas;
        marche = abs(y[0] - y[WAVE_CYCLE - 1]) / pas > marche ? abs(y[0] - y[WAVE_CYCLE - 1]) / pas : marche;
        const double e = fabs(20 * log10(efficace(y) / niveau));
        ecart = e > ecart ? e : ecart;
        if (k)
        {
            double s = 0;
            for (int i = 0; i < WAVE_CYCLE; i++)
                s += (double)y[i] * y[i - fois * WAVE_CYCLE];
            s /= WAVE_CYCLE * efficace(y) * efficace(y - fois * WAVE_CYCLE);
            proche = s < proche ? s : proche;
        }
    }
    printf("  %s : les couleurs à %.2f dB, la couture %.2f, les niveaux à %.2f dB, deux voisins à %.3f\n", quoi, pire, marche, ecart, proche);
    VERIFIER(pire < tolerance, "%s : un cycle à %.2f dB de la prise", quoi, pire);
    VERIFIER(marche <= 1.1, "%s : un cycle ne se referme pas (%.2f)", quoi, marche);
    VERIFIER(ecart < 0.1, "%s : des niveaux à %.2f dB", quoi, ecart);
    VERIFIER(proche > 0.95, "%s : deux cycles voisins ne se ressemblent pas (%.3f)", quoi, proche);
}

static void essai_table(void)
{
    banc_titre("la table : chaque cycle à la période près, aux couleurs de la prise");
    voix();
    verifier_cycles("64 cycles", 64, 2, 0, 1.0);
    const wave_table_t *t = wave_table();
    VERIFIER(t && t->de < prise_freq() / 10 && t->a > son()->prise_trames - prise_freq() / 10, "de %u à %u", t ? (unsigned)t->de : 0, t ? (unsigned)t->a : 0);
    static const int NB[4] = { 16, 32, 64, 128 };
    for (int v = 0; v < 4; v++)
    {
        son_regler(R_WAVE_CYCLES, v);
        // (Par moitiés, 128 cycles d'une machine forte sont à deux endroits voisins de ceux qu'on compte.)
        verifier_cycles("CYCLES", NB[v], 2, 0, 1.5);
    }

    banc_titre("la hauteur qui glisse de deux demi-tons, du silence autour, du souffle");
    demarrer();
    chanter(&(chant_t){ .note = NOTE - 1, .glisse = 2, .secondes = 2 });
    verifier_cycles("qui glisse", 64, 2, 0, 1.5);
    demarrer();
    chanter(&(chant_t){ .note = NOTE, .secondes = 1.5, .avant = 0.5, .apres = 0.5 });
    t = wave_table();
    VERIFIER(t && t->de >= prise_freq() / 2 && t->a <= 2 * prise_freq(), "le silence n'est pas sauté");
    verifier_cycles("dans du silence", 64, 1.5, 0.5, 1.5);
    demarrer();
    chanter(&(chant_t){ .note = NOTE, .secondes = 2, .bruit = 60 });
    verifier_cycles("dans du souffle", 64, 2, 0, 3);
    // Grave, aiguë : ce que tient une voix.
    for (int n = 36; n <= 81; n += 9)
    {
        char quoi[32];
        demarrer();
        chanter(&(chant_t){ .note = n + 0.3, .secondes = 1 });
        snprintf(quoi, sizeof(quoi), "la note %d", n);
        verifier_cycles(quoi, 64, 1, 0, 1.5);
    }
}

// ---------------------------------------------------------------------------
// Ce qui sort

#define TRAMES 32768
static float sortie[TRAMES];

static void ecouter_note(int note, int avant)
{
    static int16_t s[2 * BLOC];
    labo_silence();
    labo_note_on(note, 100);
    for (int b = 0; b < avant; b++)
        labo_bloc(s);
    for (int b = 0; b < TRAMES / BLOC; b++)
    {
        labo_bloc(s);
        for (int i = 0; i < BLOC; i++)
            sortie[b * BLOC + i] = s[2 * i];
    }
}

static double raie(double f, int n)
{
    double r = 0, m = 0;
    for (int i = 0; i < n; i++)
    {
        const double w = 0.5 - 0.5 * cos(2 * M_PI * i / n);
        r += w * sortie[i] * cos(2 * M_PI * f * i / FREQ_ECH);
        m += w * sortie[i] * sin(2 * M_PI * f * i / FREQ_ECH);
    }
    return hypot(r, m);
}

// De combien de centièmes la note qui sort s'écarte de celle-ci. (Le calcul compte en
// FREQ_ECH : la justesse du synthé n'y paraît pas.)
static double ecart_centiemes(double note)
{
    double mieux = 0, haut = 0;
    for (double c = -60; c <= 60; c += 0.5)
    {
        const double r = raie(440 * pow(2, (note + c / 100 - 69) / 12), TRAMES);
        if (r > haut)
        {
            haut = r;
            mieux = c;
        }
    }
    return mieux;
}

static void essai_juste(void)
{
    banc_titre("juste sur ses touches ; POSITION à 0 et à 100, le premier et le dernier cycle");
    voix();
    VERIFIER(S.pistes[PISTE_LABO].sample.cycle == WAVE_CYCLE, "le synthé n'a pas la table");
    static const int TOUCHES[] = { 45, 57, 64, 76 };
    for (int k = 0; k < 4; k++)
    {
        ecouter_note(TOUCHES[k], 4);
        VERIFIER(S.pistes[PISTE_LABO].grain[G_LECTURE] == LECTURE_TABLE, "la table ne se lit pas comme une table");
        const double c = ecart_centiemes(TOUCHES[k]);
        VERIFIER(fabs(c) <= 3, "la touche %d à %.1f centièmes", TOUCHES[k], c);
    }
    const wave_table_t *t = wave_table();
    for (int bout = 0; bout < 2; bout++)
    {
        son_regler(R_WAVE_POSITION, 100 * bout);
        ecouter_note(48, 200);
        VERIFIER(jeu_wave_place() == 65535 * bout && wave_repos(son()) == 65535 * bout, "POSITION %d : la place %d", 100 * bout, jeu_wave_place());
        int16_t c[WAVE_CYCLE];
        wave_cycle(t, 65535 * bout, c);
        const int16_t *y = t->ech + bout * (t->nb - 1) * WAVE_CYCLE;
        VERIFIER(!memcmp(c, y, sizeof(c)), "POSITION %d : un autre cycle", 100 * bout);
        // Ce qui sort a ses couleurs. (La touche 48 lit la table presque trame pour trame.)
        const double f = 440 * pow(2, (48 - 69) / 12.0), joue = raie(3 * f, TRAMES) / raie(f, TRAMES);
        const double voulu = harmonique(y, 3) / harmonique(y, 1), db = 20 * log10(joue / voulu);
        VERIFIER(fabs(db) < 1, "POSITION %d : la troisième harmonique à %.1f dB de celle du cycle", 100 * bout, db);
    }
    // POSITION sous une note tenue : la place y va, sans que rien ne claque.
    double pas = 0;
    for (int bout = 1; bout >= 0; bout--)
    {
        son_regler(R_WAVE_POSITION, 100 * bout);
        ecouter_note(48, 50);
        for (int i = 1; i < TRAMES; i++)
            pas = fabs(sortie[i] - sortie[i - 1]) > pas ? fabs(sortie[i] - sortie[i - 1]) : pas;
    }
    static int16_t s[2 * BLOC];
    int saut = 0, dernier = 0;
    for (int b = 0; b < 1024; b++)
    {
        if (b % 8 == 0 && b < 800)
            son_regler(R_WAVE_POSITION, b / 8);
        labo_bloc(s);
        for (int i = 0; i < BLOC; i++)
        {
            if (b || i)
                saut = abs(s[2 * i] - dernier) > saut ? abs(s[2 * i] - dernier) : saut;
            dernier = s[2 * i];
        }
    }
    printf("  POSITION tirée d'un bout à l'autre : le plus grand pas %d, %.0f sans bouger\n", saut, pas);
    VERIFIER(saut < 1.2 * pas, "POSITION tirée claque : %d pour %.0f", saut, pas);
    VERIFIER(jeu_wave_place() > 64000, "la place n'a pas suivi : %d", jeu_wave_place());
    labo_silence();
    static int16_t t0[2 * BLOC];
    labo_bloc(t0);
    VERIFIER(jeu_wave_place() == -1, "plus de note : la place %d", jeu_wave_place());
}

static const voix_t *la_voix(void)
{
    for (int i = 0; i < NB_VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE)
            return &S.voix[i];
    return NULL;
}

static void essai_scan(void)
{
    static int16_t s[2 * BLOC];
    const double seconde = (double)FREQ_ECH / BLOC;
    banc_titre("SCAN Env : la place suit l'enveloppe, sur DEPTH, en RATE");
    voix();
    son_regler(R_WAVE_POSITION, 20);
    son_regler(R_WAVE_DEPTH, 60);
    son_regler(R_WAVE_SCAN, WAVE_ENV);
    labo_silence();
    labo_note_on(60, 100);
    double pire = 0, ouverte = -1;
    for (int b = 0; b < (int)(1.5 * seconde); b++)
    {
        labo_bloc(s);
        const voix_t *v = la_voix();
        const double env = v->env_f / 16777216.0, place = jeu_wave_place() / 65535.0, ecart = fabs(place - (0.2 + 0.6 * env));
        pire = b > 8 && ecart > pire ? ecart : pire;
        if (ouverte < 0 && place > 0.795)
            ouverte = b / seconde;
    }
    printf("  Env : à %.3f de l'enveloppe ; ouverte en %.2f s\n", pire, ouverte);
    VERIFIER(pire < 0.02, "la place s'écarte de l'enveloppe de %.3f", pire);
    VERIFIER(fabs(ouverte - 0.8) < 0.05, "RATE 0.8 s : ouverte en %.2f s", ouverte);
    labo_note_off(60);

    banc_titre("DEPTH en entier : trop près d'un bout, le trajet se décale");
    son_regler(R_WAVE_POSITION, 100);
    VERIFIER(abs(wave_repos(son()) - 65535 * 40 / 100) < 600, "part de %d", wave_repos(son()));
    son_regler(R_WAVE_DEPTH, 100);
    VERIFIER(wave_repos(son()) == 0, "DEPTH 100 part du début : %d", wave_repos(son()));

    // LFO puis Loop : d'où à où, en combien, et dans quel sens.
    for (int scan = WAVE_LFO; scan <= WAVE_LOOP; scan++)
    {
        banc_titre(scan == WAVE_LFO ? "SCAN LFO : autour de POSITION, un tour en RATE" : "SCAN Loop : de POSITION en montant, puis de nouveau");
        voix();
        son_regler(R_WAVE_POSITION, scan == WAVE_LFO ? 50 : 20);
        son_regler(R_WAVE_DEPTH, 60);
        son_regler(R_WAVE_SCAN, scan);
        labo_silence();
        labo_note_on(60, 100);
        int bas = 65535, haut = 0, avant = -1, monte = 0, tours = 0, premier = 0, dernier = 0;
        for (int b = 0; b < (int)(6 * seconde); b++)
        {
            labo_bloc(s);
            const int place = jeu_wave_place();
            if (b < 100)
                continue;
            bas = place < bas ? place : bas;
            haut = place > haut ? place : haut;
            monte += avant >= 0 && place > avant;
            // Un passage au milieu en montant : un tour.
            if (avant >= 0 && avant < 32768 && place >= 32768)
            {
                premier = tours ? premier : b;
                dernier = b;
                tours++;
            }
            avant = place;
        }
        const double tour = (dernier - premier) / seconde / (tours - 1), part = monte / (6 * seconde - 100);
        printf("  de %.2f à %.2f, un tour en %.2f s, monte %.0f %% du temps\n", bas / 65535.0, haut / 65535.0, tour, 100 * part);
        VERIFIER(fabs(bas / 65535.0 - 0.2) < 0.03 && fabs(haut / 65535.0 - 0.8) < 0.03, "de %.2f à %.2f", bas / 65535.0, haut / 65535.0);
        VERIFIER(tours > 4 && fabs(tour - 0.8) < 0.04, "%d tours, %.2f s chacun", tours, tour);
        VERIFIER(scan == WAVE_LFO ? part > 0.4 && part < 0.6 : part > 0.9, "monte %.0f %% du temps", 100 * part);
        labo_silence();
    }
}

static void essai_emprunt(void)
{
    banc_titre("ce que SCAN emprunte au patch, et rend");
    voix();
    son_regler(P_FA, 11);
    son_regler(P_LFO_VITESSE, 33);
    son_regler(P_LFO_FORME, LFO_CARRE);
    const son_t depart = *son();
    son_regler(R_WAVE_SCAN, WAVE_ENV);
    VERIFIER(son_valeur(P_FA) == wave_attaque(30) && son_valeur(P_LFO_VITESSE) == 33, "Env : l'attaque à %d", son_valeur(P_FA));
    const patch_t *p = synthe_lire_patch(PISTE_LABO);
    VERIFIER(p->p[P_FA] == wave_attaque(30), "le synthé ne l'a pas : %d", p->p[P_FA]);
    son_regler(R_WAVE_RATE, 60);
    VERIFIER(son_valeur(P_FA) == wave_attaque(60), "RATE : %d", son_valeur(P_FA));
    historique_revenir(1);
    VERIFIER(son_valeur(P_FA) == wave_attaque(30) && son_valeur(R_WAVE_RATE) == 30, "défaire RATE : %d", son_valeur(P_FA));
    son_regler(R_WAVE_SCAN, WAVE_LFO);
    VERIFIER(son_valeur(P_FA) == 11 && son_valeur(P_LFO_VITESSE) == wave_vitesse(30) && son_valeur(P_LFO_FORME) == LFO_CARRE, "LFO : %d, %d, %d",
             son_valeur(P_FA), son_valeur(P_LFO_VITESSE), son_valeur(P_LFO_FORME));
    son_regler(R_WAVE_SCAN, WAVE_LOOP);
    VERIFIER(son_valeur(P_LFO_VITESSE) == wave_vitesse(30) && son_valeur(P_LFO_FORME) == LFO_SCIE, "Loop : la forme %d", son_valeur(P_LFO_FORME));
    son_regler(R_WAVE_SCAN, WAVE_LFO);
    VERIFIER(son_valeur(P_LFO_FORME) == LFO_CARRE, "de Loop à LFO : la forme %d", son_valeur(P_LFO_FORME));
    son_regler(R_WAVE_SCAN, WAVE_LOOP);
    son_regler(R_WAVE_SCAN, WAVE_OFF);
    VERIFIER(!memcmp(son(), &depart, sizeof(depart)), "Off : FLT A %d, le LFO à %d, forme %d, gardé %d", son_valeur(P_FA),
             son_valeur(P_LFO_VITESSE), son_valeur(P_LFO_FORME), son_valeur(R_WAVE_KEPT));
    // Retouchée ailleurs entre-temps : elle reste.
    son_regler(R_WAVE_SCAN, WAVE_ENV);
    son_regler(P_FA, 50);
    son_regler(R_WAVE_SCAN, WAVE_OFF);
    VERIFIER(son_valeur(P_FA) == 50 && !son_valeur(R_WAVE_KEPT), "retouchée : %d", son_valeur(P_FA));
    // Tout SCAN se défait d'un geste.
    const son_t avant = *son();
    son_regler(R_WAVE_SCAN, WAVE_LOOP);
    historique_revenir(1);
    VERIFIER(!memcmp(son(), &avant, sizeof(avant)), "défaire SCAN");
    // Les lois : la durée de RATE, à 5 % près.
    for (int r = 0; r <= 100; r++)
    {
        const double ms = loi_wave_ms(r), lfo = 1000 / (0.05 * pow(400, wave_vitesse(r) / 127.0));
        const double env = pow(10000, wave_attaque(r) / 127.0), voulu = ms > 10000 ? 10000 : ms;
        VERIFIER(fabs(lfo / ms - 1) < 0.05 && fabs(env / voulu - 1) < 0.05, "RATE %d : %.0f ms, le LFO %.0f, l'enveloppe %.0f", r, ms, lfo, env);
    }
}

static void essai_cases(void)
{
    banc_titre("POSITION, SCAN et RATE ne recuisent pas ; SMOOTH, REVERSE, ROOT");
    voix();
    const uint32_t cuit = empreinte(), serie = wave_table()->serie;
    son_regler(R_WAVE_POSITION, 40);
    son_regler(R_WAVE_DEPTH, 70);
    son_regler(R_WAVE_SCAN, WAVE_ENV);
    son_regler(R_WAVE_RATE, 70);
    VERIFIER(wave_table()->serie == serie && empreinte() == cuit, "la table a été recoupée");

    const wave_table_t *t = wave_table();
    int16_t *lisse = memcpy(malloc((size_t)t->nb * WAVE_CYCLE * 2), t->ech, (size_t)t->nb * WAVE_CYCLE * 2);
    son_regler(R_WAVE_SMOOTH, 0);
    t = wave_table();
    VERIFIER(t && t->cycles == 64 && t->nb == 256 && prise_cuite()->nb_cycles == 256, "SMOOTH Off : %d cycles", t ? t->nb : 0);
    int pareils = 0;
    for (int k = 0; t && k < t->nb; k++)
        pareils += !memcmp(t->ech + k * WAVE_CYCLE, lisse + k / 4 * WAVE_CYCLE, WAVE_CYCLE * 2);
    VERIFIER(pareils == 256, "chaque cycle quatre fois : %d", pareils);
    // Il tient, puis passe : la même place un peu plus loin est le même cycle, une fois sur deux au moins.
    int tenus = 0;
    for (int k = 0; t && k < 1000; k++)
    {
        int16_t a[WAVE_CYCLE], b[WAVE_CYCLE];
        wave_cycle(t, k * 65, a);
        wave_cycle(t, k * 65 + 30, b);
        tenus += !memcmp(a, b, sizeof(a));
    }
    VERIFIER(tenus > 650, "SMOOTH Off : tenu %d fois sur mille", tenus);
    son_regler(R_WAVE_SMOOTH, 1);
    VERIFIER(empreinte() == cuit, "SMOOTH On : une autre table");

    // REVERSE : les mêmes cycles, le dernier d'abord.
    son_regler(R_REC_REVERSE, 1);
    t = wave_table();
    pareils = 0;
    for (int k = 0; t && k < 64; k++)
        pareils += !memcmp(t->ech + k * WAVE_CYCLE, lisse + (63 - k) * WAVE_CYCLE, WAVE_CYCLE * 2);
    VERIFIER(pareils == 64 && t->envers && wave_trame(t, 0) == t->a - 1 && wave_place_de(t, t->de) == 65535, "REVERSE : %d cycles à leur place", pareils);
    son_regler(R_REC_REVERSE, 0);
    free(lisse);

    // ROOT : la touche où l'on entend la prise à sa hauteur. FINE n'y fait rien.
    for (int d = -24; d <= 24; d++)
    {
        son_regler(R_REC_ROOT, NOTE + d);
        const sample_t *c = prise_cuite();
        VERIFIER(c->cycle && c->zones[0].racine == 48 + d && c->zones[0].centiemes == -38, "ROOT %+d : la racine %d", d, c->zones[0].racine);
    }
    son_regler(R_REC_ROOT, NOTE);
    son_regler(R_REC_FINE, 30);
    VERIFIER(prise_cuite()->zones[0].racine == 48, "FINE : la racine %d", prise_cuite()->zones[0].racine);
    son_regler(R_REC_FINE, 0);
    VERIFIER(empreinte() == cuit, "ROOT et FINE revenues : une autre table");

    // START et END : une autre part de la prise.
    son_regler(R_REC_START, 100);
    t = wave_table();
    VERIFIER(t && t->de >= prise_freq() && empreinte() != cuit, "START n'a pas bougé la table");
    historique_revenir(1);
    VERIFIER(empreinte() == cuit, "défaire START : une autre table");

    // Des tranches allumées dans SLICE, ou un nuage : la table quand même.
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    uint32_t de, a;
    VERIFIER(empreinte() == cuit && prise_zone(&de, &a) == 0, "SLICE coupe la table");
    son_regler(R_SLICE_MODE, SLICE_OFF);
    son_regler(R_CLOUD_MODE, CLOUD_GRAINS);
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(son(), bloc);
    VERIFIER(bloc[G_LECTURE] == LECTURE_TABLE, "MODE Grains : la lecture %d", bloc[0]);
}

static void essai_impossible(void)
{
    banc_titre("du bruit, du silence, trop court : quelque chose joue");
    demarrer();
    chanter(&(chant_t){ .secondes = 1, .bruit = 5000 });
    VERIFIER(wave_table() && sample_valide(prise_cuite()) && prise_cuite()->nb_cycles == 64, "du bruit : pas de table");
    demarrer();
    chanter(&(chant_t){ .secondes = 1 });
    VERIFIER(prise_cuite() && sample_valide(prise_cuite()), "du silence");
    demarrer();
    chanter(&(chant_t){ .note = 36, .secondes = 0.021 });
    VERIFIER(prise_cuite() && sample_valide(prise_cuite()) && !wave_table() && !prise_cuite()->cycle, "deux centièmes : la prise d'un trait");
    ecouter_note(60, 0);
    // START et END partout : jamais hors de la prise (AddressSanitizer regarde).
    voix();
    srand(16);
    for (int k = 0; k < (forte ? 60 : 300); k++)
    {
        son_regler(R_REC_START, rand() % 200);
        son_regler(R_REC_END, rand() % 201);
        son_regler(R_REC_ROOT, rand() % 128);
        son_regler(R_WAVE_CYCLES, rand() % 4);
        son_regler(R_WAVE_SMOOTH, rand() % 2);
        VERIFIER(prise_cuite() && sample_valide(prise_cuite()), "%d à %d, ROOT %d", son_valeur(R_REC_START), son_valeur(R_REC_END),
                 son_valeur(R_REC_ROOT));
    }
}

// MODE à Table dans GRAIN, sans avoir choisi WAVE : le type se déduit, le son garde son sens.
static void essai_avant(void)
{
    banc_titre("un son d'avant les types, MODE à Table : d'un trait, tant qu'aucune case n'a bougé");
    voix();
    type_changer(TYPE_NOTE);
    const uint32_t note = empreinte();
    son_regler(R_CLOUD_MODE, CLOUD_TABLE);
    son_regler(R_CLOUD_POSITION, 90);
    prise_recuire();
    VERIFIER(son_valeur(R_TYPE) == TYPE_WAVE && !type_choisi(son()) && empreinte() == note && !wave_table(), "une table qu'on n'a pas demandée");
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(son(), bloc);
    VERIFIER(bloc[G_PLACE] == 90 && bloc[G_ENV_PLACE] == 64, "sa place : %d", bloc[G_PLACE]);
    son_regler(R_CLOUD_MODE, CLOUD_STRAIGHT);
    VERIFIER(son_valeur(R_TYPE) == TYPE_NOTE && empreinte() == note, "MODE revenu : un autre sample");
    son_regler(R_CLOUD_MODE, CLOUD_TABLE);
    son_regler(R_WAVE_CYCLES, 1);
    son_nuage(son(), bloc);
    VERIFIER(wave_table() && wave_table()->cycles == 32 && bloc[G_PLACE] == 90, "une case a bougé : la table, à la même place (%d)", bloc[G_PLACE]);
    son_regler(R_WAVE_POSITION, 100);
    son_nuage(son(), bloc);
    VERIFIER(bloc[G_PLACE] == 127, "POSITION : %d", bloc[G_PLACE]);
    son_regler(R_CLOUD_MODE, CLOUD_STRAIGHT);
    VERIFIER(son_valeur(R_TYPE) == TYPE_NOTE && !wave_table() && empreinte() == note, "MODE revenu à Straight : la table joue encore");
}

static uint8_t *contenu(const char *fichier, size_t *n)
{
    char ch[160];
    snprintf(ch, sizeof(ch), FAUX_CARTE_RACINE "/takotakt/sons/%s.son", fichier);
    FILE *f = fopen(ch, "rb");
    uint8_t *buf = malloc(1u << 21);
    *n = f ? fread(buf, 1, 1u << 21, f) : 0;
    if (f)
        fclose(f);
    return buf;
}

static void essai_fichier(void)
{
    banc_titre("rechargé, enregistré, rouvert : la même table, à l'octet, et le même fichier");
    voix();
    son_regler(R_WAVE_POSITION, 38);
    son_regler(R_WAVE_DEPTH, 60);
    son_regler(R_WAVE_SCAN, WAVE_LOOP);
    son_nommer("Wave");
    const uint32_t cuit = empreinte();
    const son_t copie = *son();
    son_charger(&copie, "Wave loaded");
    VERIFIER(empreinte() == cuit && !memcmp(son(), &copie, sizeof(copie)), "rechargé : une autre table");
    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistré");
    size_t n, m;
    uint8_t *avant = contenu(fichier, &n);
    VERIFIER(n && carte_poids(son(), NULL) == 64 * WAVE_CYCLE * 2, "le poids : %u", (unsigned)carte_poids(son(), NULL));
    chanter(&(chant_t){ .note = 50, .secondes = 1 });       // une autre prise entre-temps
    son_t r;
    VERIFIER(empreinte() != cuit && carte_charger(fichier, &r), "pas rouvert");
    son_charger(&r, "Wave loaded");
    VERIFIER(empreinte() == cuit && wave_table() && !son_modifie(), "rouvert : une autre table");
    VERIFIER(son_valeur(R_WAVE_SCAN) == WAVE_LOOP && son_valeur(R_WAVE_KEPT) && son_valeur(P_LFO_FORME) == LFO_SCIE, "rouvert : SCAN");
    VERIFIER(carte_enregistrer_dans(son(), fichier), "pas récrit");
    uint8_t *apres = contenu(fichier, &m);
    VERIFIER(n == m && !memcmp(avant, apres, n), "récrit : pas à l'octet (%u, %u)", (unsigned)n, (unsigned)m);
    son_regler(R_WAVE_SCAN, WAVE_OFF);
    VERIFIER(son_valeur(P_LFO_FORME) == LFO_TRIANGLE, "rouvert puis Off : le LFO rendu (%d)", son_valeur(P_LFO_FORME));
    free(avant);
    free(apres);
    faux_carte_vider();
}

int main(void)
{
    for (int f = 0; f < 2; f++)
    {
        forte = f;
        printf(f ? "\n== comme l'iPhone\n" : "== comme la DS\n");
        essai_table();
        essai_juste();
        essai_scan();
        essai_emprunt();
        essai_cases();
        essai_avant();
        essai_impossible();
        essai_fichier();
    }
    labo_puissance(false);
    return banc_bilan("wave");
}
