// TakoTakt Lab, essais : LOOP (PLAN-TYPES.md, fiche T14), ce qu'il cuit et ce qu'il
// joue : TEMPO, BARS, START et END d'accord, les tranches à la trame, PITCH, et les
// trois façons de suivre le tempo de PLAY, comme la DS puis comme l'iPhone.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/grain.h"
#include "coeur/synthe_interne.h"
#include "faux_micro.h"
#include "modele/cuire_loop.h"
#include "modele/historique.h"
#include "modele/motif.h"
#include "modele/prise_cuite.h"
#include "moteur/bande.h"
#include "prise_essai.h"

#define FREQ_SORTIE ((double)HORLOGE_BUS / TOPS_PAR_TRAME)
#define DEBUT 0.16                  // la planche : deux mesures à 124, de 0,16 à 4,03 s
#define TEMPO 124.0
#define DUREE 4.2

// Deux mesures de croches jouées au clic, ou un son tenu (« hertz »), chargées en LOOP.
static void prendre(double hertz)
{
    const uint32_t nb = (uint32_t)(DUREE * prise_freq());
    double *x = calloc(nb, sizeof(double));
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_graine(5);
    for (int k = 0; k < 16 && !hertz; k++)
        faux_frappe(x, nb, (uint32_t)((DEBUT + k * 30.0 / TEMPO) * prise_freq()), k % 2 ? 9000 : 18000, 30, k % 2 ? 0 : 90);
    for (uint32_t i = 0; i < nb && hertz; i++)
        x[i] = 9000 * sin(2 * M_PI * hertz * i / prise_freq());
    faux_convertir(x, nb, &(faux_fond_t){ .souffle = 0 }, pcm);
    prise_t p = { .pcm = pcm, .nb = nb, .debut = (uint32_t)(DEBUT * prise_freq()), .fin = nb, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(x);
    free(pcm);
    type_changer(TYPE_LOOP);
}

static void prendre_calee(double hertz)
{
    prendre(hertz);
    VERIFIER(loop_caler(124000, (uint32_t)(DEBUT * prise_freq()) + 2, 2), "la boucle ne se cale pas");
}

static uint32_t empreinte(void)
{
    const sample_t *c = prise_cuite();
    uint32_t h = 2166136261u;
    for (int z = 0; c && z < c->nb_zones; z++)
    {
        const sample_zone_t *zo = &c->zones[z];
        h = (h ^ zo->tete) * 16777619u;
        h = (h ^ zo->racine) * 16777619u;
        h = (h ^ zo->derniere) * 16777619u;
        for (uint32_t i = 0; i < zo->tete; i++)
            h = (h ^ (uint16_t)zo->ech[i]) * 16777619u;
    }
    return h;
}

// Ce qui doit rester vrai quoi qu'on règle.
static void verifier_accord(const char *quoi)
{
    loop_t l;
    uint32_t b[TRANCHES_MAX + 1], milli, somme = 0;
    uint16_t temps;
    loop_lire(son(), &l);
    VERIFIER(l.juste, "%s : TEMPO %d, BARS %d, START %d, END %d ne disent pas la même boucle", quoi, son_valeur(R_LOOP_TEMPO),
             son_valeur(R_LOOP_BARS), son_valeur(R_REC_START), son_valeur(R_REC_END));
    VERIFIER(l.fin <= son()->prise_trames && l.debut < l.fin, "%s : hors de la prise", quoi);
    prise_tempo(&milli, &temps);
    VERIFIER(milli == l.milli_bpm && temps == 4 * l.mesures, "%s : le fichier dirait %u et %d temps", quoi, (unsigned)milli, temps);
    const sample_t *c = prise_cuite();
    const int n = loop_tranches(son(), b);
    VERIFIER(c && sample_valide(c) && c->nb_zones == n, "%s : %d tranches, %d zones", quoi, n, c ? c->nb_zones : -1);
    for (int z = 0; c && z < c->nb_zones; z++)
        somme += c->zones[z].tete;
    VERIFIER(somme == l.fin - l.debut, "%s : les tranches font %u trames sur %u", quoi, (unsigned)somme, (unsigned)(l.fin - l.debut));
    son_t s = *son();
    son_borner(&s);
    VERIFIER(!memcmp(&s, son(), sizeof(s)), "%s : un réglage est hors de ses bornes", quoi);
}

static void essai_accord(void)
{
    loop_t l;
    uint32_t b[TRANCHES_MAX + 1], autres[TRANCHES_MAX + 1];
    banc_titre("la planche : deux mesures à 124, huit tranches à la trame");
    banc_demarrer();
    prendre_calee(0);
    VERIFIER(son_valeur(R_LOOP_TEMPO) == 1240 && son_valeur(R_LOOP_BARS) == 1 && son_valeur(R_REC_START) == 16
             && son_valeur(R_REC_END) == 403, "TEMPO %d, START %d, END %d", son_valeur(R_LOOP_TEMPO), son_valeur(R_REC_START),
             son_valeur(R_REC_END));
    verifier_accord("calée");
    loop_lire(son(), &l);
    const sample_t *c = prise_cuite();
    const int16_t *pcm = prise_gardee(NULL);
    int n = loop_tranches(son(), b);
    VERIFIER(n == 8, "%d tranches", n);
    for (int k = 0; k < n; k++)
    {
        const double ou = l.debut + k * 60.0 / TEMPO * prise_freq();
        VERIFIER(fabs(b[k] - ou) <= 1 && !memcmp(c->zones[k].ech, pcm + b[k], c->zones[k].tete * sizeof(int16_t)),
                 "la tranche %d part à %u au lieu de %.1f", k + 1, (unsigned)b[k], ou);
        VERIFIER(c->zones[k].racine == son_valeur(R_REC_ROOT) + k && prise_tranche_note(k) == c->zones[k].racine, "sa touche : %d",
                 c->zones[k].racine);
    }
    VERIFIER(prise_tranches(autres) == n && abs((int)(autres[4] - b[4])) <= (int)prise_freq() / 100, "SLICE en montre d'autres");
    const uint32_t cuit = empreinte();
    const son_t depart = *son();

    banc_titre("chaque réglage entraîne les autres, dans son geste");
    son_regler(R_LOOP_TEMPO, 1500);
    verifier_accord("TEMPO à 150");
    VERIFIER(son_valeur(R_REC_START) == 16 && son_valeur(R_REC_END) == 16 + 320, "TEMPO : END à %d", son_valeur(R_REC_END));
    historique_revenir(1);
    VERIFIER(!memcmp(son(), &depart, sizeof(depart)) && empreinte() == cuit, "revenir d'une ligne : la même boucle");
    verifier_accord("revenue");
    son_regler(R_LOOP_BARS, 0);
    VERIFIER(son_valeur(R_REC_END) == 16 + 194, "une mesure : END à %d", son_valeur(R_REC_END));
    son_regler(R_LOOP_BARS, 1);
    VERIFIER(son_valeur(R_REC_END) == 403, "deux : END à %d", son_valeur(R_REC_END));
    son_regler(R_LOOP_BARS, 2);
    VERIFIER(son_valeur(R_LOOP_BARS) == 0, "quatre ne tiennent pas, la case revient à une : %d", son_valeur(R_LOOP_BARS));
    son_regler(R_LOOP_BARS, 2);
    VERIFIER(son_valeur(R_LOOP_BARS) == 1, "poussée à quatre depuis une : ce qui tient (%d)", son_valeur(R_LOOP_BARS));
    son_regler(R_REC_START, 0);
    VERIFIER(son_valeur(R_REC_END) == 387 && son_valeur(R_LOOP_TEMPO) == 1240, "START : la boucle glisse, END à %d", son_valeur(R_REC_END));
    son_regler(R_REC_START, 300);
    const int tout = son_max(son(), R_REC_END);
    VERIFIER(tout >= 419 && son_valeur(R_REC_START) == tout - 387 && son_valeur(R_REC_END) == tout, "au bout de la prise : %d à %d",
             son_valeur(R_REC_START), son_valeur(R_REC_END));
    son_regler(R_REC_END, tout - 387 + 320);
    VERIFIER(son_valeur(R_REC_START) == tout - 387 && son_valeur(R_LOOP_TEMPO) == 1500 && son_valeur(R_LOOP_BARS) == 1, "END : le tempo suit (%d)",
             son_valeur(R_LOOP_TEMPO));
    son_regler(R_LOOP_TEMPO, 400);
    VERIFIER(son_valeur(R_LOOP_BARS) == 0 && son_valeur(R_LOOP_TEMPO) == (240000 + tout - 1) / tout, "trop lent pour la prise : %d mesure(s) à %d",
             loi_mesures(son_valeur(R_LOOP_BARS)), son_valeur(R_LOOP_TEMPO));
    verifier_accord("au plus lent");

    banc_titre("au hasard : quoi qu'on règle, la boucle reste juste");
    static const int16_t IDS[] = { R_LOOP_TEMPO, R_LOOP_BARS, R_LOOP_CUTS, R_REC_START, R_REC_END, R_REC_REVERSE, R_SLICE_COUNT, R_PLAY_PITCH };
    srand(14);
    for (int k = 0; k < 3000; k++)
    {
        const int id = IDS[rand() % 8], de = son_min(son(), id), a = son_max(son(), id);
        char quoi[64];
        const int v = de + rand() % (a - de + 1);
        snprintf(quoi, sizeof(quoi), "geste %d, %s à %d", k, REGLAGES[id].nom, v);
        son_regler(id, v);
        verifier_accord(quoi);
        if (banc_echecs > 20)
            break;
    }

    banc_titre("les coupes : COUNT suit CUTS, les attaques, celles de la main, à l'envers");
    banc_demarrer();
    prendre_calee(0);
    son_regler(R_LOOP_CUTS, 2);
    VERIFIER(son_valeur(R_SLICE_COUNT) == 16 && prise_cuite()->nb_zones == 16 && prise_tranches(b) == 16, "seize : %d", prise_cuite()->nb_zones);
    son_regler(R_SLICE_COUNT, 15);
    VERIFIER(son_valeur(R_SLICE_COUNT) == 8 && son_valeur(R_LOOP_CUTS) == 1, "COUNT descend à huit : %d", son_valeur(R_SLICE_COUNT));
    son_regler(R_LOOP_CUTS, LOOP_COUPES_HITS);
    n = loop_tranches(son(), b);
    loop_lire(son(), &l);
    VERIFIER(n >= 12 && n == prise_cuite()->nb_zones, "aux attaques : %d tranches", n);
    for (int k = 1; k < n; k++)
    {
        const double croches = (b[k] - l.debut) / (30.0 / TEMPO * prise_freq());
        VERIFIER(fabs(croches - round(croches)) < 0.05, "l'attaque %d tombe à %.2f croches", k, croches);
    }
    son_regler(R_LOOP_CUTS, 0);
    VERIFIER(prise_coupe_poser(1, b[0] + prise_freq() / 4) && loop_tranches(son(), autres) == 4 && autres[1] == b[0] + prise_freq() / 4
             && prise_cuite()->zones[0].tete == prise_freq() / 4, "une coupe posée à la main ne joue pas");
    prise_coupes_oublier();
    son_regler(R_REC_REVERSE, 1);
    n = loop_tranches(son(), b);
    c = prise_cuite();
    pcm = prise_gardee(NULL);
    VERIFIER(c->nb_zones == 4 && c->zones[1].ech[0] == pcm[b[2] - 1] && c->zones[1].ech[c->zones[1].tete - 1] == pcm[b[1]],
             "à l'envers, chaque tranche à rebours");
    verifier_accord("à l'envers");

    banc_titre("sans tempo su : TEMPO et BARS d'après START et END, qui ne bougent pas");
    banc_demarrer();
    prendre(0);
    son_marquer(false);
    const int de = son_valeur(R_REC_START), a = son_valeur(R_REC_END);
    VERIFIER(!loop_tempo_su(son()), "un tempo su : %u", (unsigned)loop_tempo_su(son()));
    loop_compter();
    loop_lire(son(), &l);
    VERIFIER(l.juste && son_valeur(R_REC_START) == de && son_valeur(R_REC_END) == a && !son_modifie()
             && abs(son_valeur(R_LOOP_TEMPO) - 480000 / (a - de)) <= 6, "compté : %d (de %d à %d)", son_valeur(R_LOOP_TEMPO), de, a);

    banc_titre("rechargé : les mêmes échantillons, aux mêmes touches ; une prise trop courte joue");
    const uint32_t avant = empreinte();
    const son_t copie = *son();
    son_charger(&copie, "Take 1 loaded");
    VERIFIER(empreinte() == avant && !memcmp(son(), &copie, sizeof(copie)) && !son_modifie(), "rechargé : un autre sample");
    const uint32_t court = prise_freq() / 2;
    int16_t *x = calloc(court, sizeof(int16_t));
    x[court / 2] = 9000;
    prise_t p = { .pcm = x, .nb = court, .fin = court, .note = PRISE_SANS_NOTE };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(x);
    type_changer(TYPE_LOOP);
    for (int id = R_LOOP_TEMPO; id <= R_LOOP_FOLLOW; id++)
        for (int v = REGLAGES[id].min; v <= REGLAGES[id].max; v += id == R_LOOP_TEMPO ? 97 : 1)
        {
            son_regler(id, v);
            VERIFIER(prise_cuite() && sample_valide(prise_cuite()), "une demi-seconde, %s à %d", REGLAGES[id].nom, v);
        }
}

static void essai_pitch(void)
{
    banc_titre("PITCH de PLAY : dans la racine des tranches, sans rien rééchantillonner");
    banc_demarrer();
    prendre_calee(0);
    static int16_t s[2 * BLOC];
    labo_bloc(s);
    const sample_t avant = *prise_cuite();
    son_marquer(false);
    son_regler(R_PLAY_PITCH, 5);
    labo_bloc(s);
    const sample_t *c = prise_cuite();
    for (int k = 0; k < 8; k++)
        VERIFIER(c->zones[k].racine == avant.zones[k].racine - 5 && c->zones[k].derniere == avant.zones[k].derniere
                 && c->zones[k].ech == avant.zones[k].ech && c->zones[k].tete == avant.zones[k].tete, "la tranche %d : racine %d", k + 1,
                 c->zones[k].racine);
    VERIFIER(!son_modifie(), "PITCH est à PLAY : le son n'a pas changé");
    son_regler(R_PLAY_PITCH, 0);
    labo_bloc(s);
    VERIFIER(!memcmp(prise_cuite(), &avant, sizeof(avant)), "et revient");
}

// ---------------------------------------------------------------------------
// Ce qui sort

#define SORTIE_MAX (8 * 32768)
static float sortie[SORTIE_MAX];

// La boucle entière au tempo de PLAY, par modele/motif.h : les trames où part chaque
// tranche, et le son.
static int jouer_boucle(double departs[TRANCHES_MAX], int n, int trames)
{
    uint32_t b[TRANCHES_MAX + 1];
    static ordre_yours_t y;
    static a_jouer_t notes[A_JOUER_MAX];
    static int16_t s[2 * BLOC];
    const int m = prise_tranches(b);
    boucle_couper(b, m, loi_mesures(son_valeur(R_LOOP_BARS)));
    const boucle_t r = { .ordre = ORDRE_DROIT, .gate = 100, .tempo = son_valeur(R_PLAY_TEMPO), .velocite = 100,
                         .note = prise_tranche_note(0) };
    int partis = 0;
    boucle_lancer();
    for (int t = 0; t < trames && t < SORTIE_MAX; t += BLOC)
    {
        const int k = boucle_bloc(&r, &y, notes);
        for (int i = 0; i < k; i++)
            if (notes[i].quoi == JOUER_ON && partis < n)
            {
                VERIFIER(notes[i].note == r.note + partis, "la case %d joue la note %d", partis + 1, notes[i].note);
                departs[partis++] = t + notes[i].trame;
            }
        a_jouer_faire(notes, k);
        labo_bloc(s);
        for (int i = 0; i < BLOC; i++)
            sortie[t + i] = s[2 * i];
    }
    a_jouer_faire(notes, boucle_arreter(notes));
    labo_silence();
    return partis;
}

// Une seule tranche, tenue ; rend les trames jusqu'à ce qu'elle se taise ; par grains,
// jusqu'à ce que le nuage arrive au bout (il reprendrait : c'est PLAY qui le coupe).
static int jouer_tranche(int k, int max)
{
    static int16_t s[2 * BLOC];
    labo_silence();
    labo_bloc(s);
    labo_note_on(prise_tranche_note(k), 100);
    int fin = 0, tour = 0, avant = -1;
    for (int t = 0; t < max && t < SORTIE_MAX; t += BLOC)
    {
        labo_bloc(s);
        for (int i = 0; i < BLOC; i++)
        {
            sortie[t + i] = s[2 * i];
            if (abs(s[2 * i]) > 100)
                fin = t + i + 1;
        }
        const int tete = synthe_grain_tete(PISTE_LABO, NULL);
        if (!tour && tete >= 0 && tete < avant)
            tour = t + BLOC;
        avant = tete;
    }
    labo_silence();
    return tour ? tour : fin;
}

// La fréquence de ce qui sort, entre deux trames, par les passages à zéro.
static double hertz(int de, int a)
{
    double premier = -1, dernier = 0;
    int n = 0;
    for (int i = de + 1; i < a; i++)
        if (sortie[i - 1] < 0 && sortie[i] >= 0)
        {
            const double ou = i - sortie[i] / (sortie[i] - sortie[i - 1]);
            if (premier < 0)
                premier = ou;
            else
                n++;
            dernier = ou;
        }
    return n ? n * FREQ_SORTIE / (dernier - premier) : 0;
}

static double cents(double a, double b) { return a > 0 ? 1200 * log2(a / b) : -9999; }

// L'instant d'une attaque près de « vers » : la montée la plus forte de l'énergie sur 2 ms.
static double attaque(double vers, double autour)
{
    const int l = 64;
    double mieux = 0, ou = -1;
    for (int i = (int)(vers - autour); i < vers + autour; i++)
    {
        if (i < l)
            continue;
        double avant = 1000, apres = 0;
        for (int j = 0; j < l; j++)
        {
            avant += (double)sortie[i - 1 - j] * sortie[i - 1 - j];
            apres += (double)sortie[i + j] * sortie[i + j];
        }
        if (apres / sqrt(avant) > mieux)
        {
            mieux = apres / sqrt(avant);
            ou = i;
        }
    }
    return ou;
}

static void essai_suivre(bool forte)
{
    char titre[96];
    snprintf(titre, sizeof(titre), "à 150, une boucle prise à 124, comme %s : chaque tranche part sur son temps", forte ? "l'iPhone" : "la DS");
    banc_titre(titre);
    banc_demarrer();
    labo_puissance(forte);
    prendre_calee(0);
    son_regler(R_PLAY_TEMPO, 150);
    double departs[TRANCHES_MAX];
    const double temps = 60.0 / 150 * FREQ_SORTIE, naturel = 60.0 / TEMPO * FREQ_SORTIE;
    for (int suivi = LOOP_SLICES; suivi <= LOOP_SPEED; suivi++)
    {
        son_regler(R_LOOP_FOLLOW, suivi);
        const int n = jouer_boucle(departs, 8, (int)(8 * temps));
        VERIFIER(n == 8, "FOLLOW %d : %d tranches parties", suivi, n);
        for (int k = 0; k < n; k++)
        {
            // (Deux trames : boucle_couper place les tranches d'après leurs bords, à la trame de la prise.)
            VERIFIER(fabs(departs[k] - k * temps) <= 2, "FOLLOW %d, la tranche %d part à %.0f au lieu de %.1f", suivi, k + 1, departs[k], k * temps);
            // Et s'entend dans le bloc où elle part (quelques trames de plus par grains).
            const double ou = k ? attaque(k * temps, 0.02 * FREQ_SORTIE) : 0;
            VERIFIER(!k || fabs(ou - k * temps) <= 0.006 * FREQ_SORTIE, "FOLLOW %d, la tranche %d s'entend à %.0f au lieu de %.1f", suivi, k + 1,
                     ou, k * temps);
        }
    }

    // Un son tenu : combien dure une tranche, et sa hauteur.
    banc_titre(forte ? "Stretch garde la hauteur et suit la durée ; Speed les change toutes les deux ; Slices, rien"
                     : "la DS : Stretch y joue Slices ; Speed change la hauteur et la durée");
    for (int suivi = LOOP_SLICES; suivi <= LOOP_SPEED; suivi++)
        for (int lent = 0; lent < 2; lent++)
        {
            banc_demarrer();
            labo_puissance(forte);
            prendre_calee(440);
            son_regler(R_LOOP_CUTS, 0);                 // quatre tranches de deux temps
            const int tempo = lent ? 96 : 150;
            son_regler(R_PLAY_TEMPO, tempo);
            son_regler(R_LOOP_FOLLOW, suivi);
            uint8_t bloc[GRAIN_OCTETS];
            son_nuage(son(), bloc);
            const bool grains = suivi == LOOP_STRETCH && forte;
            VERIFIER((bloc[G_LECTURE] == LECTURE_GRAINS) == grains && loop_suivi(son()) == (suivi == LOOP_STRETCH && !forte ? LOOP_SLICES : suivi),
                     "FOLLOW %d : le nuage %d", suivi, bloc[G_LECTURE]);
            const bool suit = grains || suivi == LOOP_SPEED;
            const double attendue = 2 * naturel * (suit ? TEMPO / tempo : 1);
            const int duree = jouer_tranche(1, (int)(attendue * 1.5));
            VERIFIER(fabs(duree - attendue) <= 0.01 * attendue, "FOLLOW %d à %d : la tranche dure %d trames au lieu de %.0f", suivi, tempo,
                     duree, attendue);
            const double h = hertz((int)(0.2 * attendue), (int)(0.8 * attendue));
            const double voulue = suivi == LOOP_SPEED ? 440 * tempo / TEMPO : 440;
            VERIFIER(fabs(cents(h, voulue)) < 6, "FOLLOW %d à %d : %.1f Hz au lieu de %.1f", suivi, tempo, h, voulue);
        }

    banc_titre("un autre type : plus de bande");
    son_regler(R_LOOP_FOLLOW, LOOP_SPEED);
    static int16_t s[2 * BLOC];
    labo_bloc(s);
    VERIFIER(bande_allumee(), "Speed : pas de bande");
    son_regler(R_LOOP_FOLLOW, LOOP_SLICES);
    labo_bloc(s);
    VERIFIER(!bande_allumee(), "Slices : la bande reste");
    son_regler(R_LOOP_FOLLOW, LOOP_SPEED);
    labo_bloc(s);
    type_changer(TYPE_NOTE);
    labo_bloc(s);
    VERIFIER(!bande_allumee(), "NOTE : la bande reste");
}

int main(void)
{
    essai_accord();
    essai_pitch();
    essai_suivre(false);
    essai_suivre(true);
    labo_puissance(false);
    return banc_bilan("loop");
}
