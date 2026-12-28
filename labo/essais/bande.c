// TakoTakt Lab, essais : la bande (../source/moteur/bande.c, et ce qu'elle demande au
// cœur : synthe_bande, lire_bande ; fiche T04).
//
//   make bande && ./bande            (./bande 5000 : autant de graines du hasard ;
//                                    ./bande spin doigt : ces parties-là)
//
// Ce qui se compare à l'échantillon l'est : à 100 % la bande est le lecteur d'un trait, à
// −100 % la prise retournée. La vitesse se lit à la place de la voix d'un bloc à l'autre,
// et à la fréquence de ce qui sort ; un clic, à la dérivée seconde d'un sinus, que l'on
// sait borner à toute vitesse. Les échantillons sont dans des blocs de mémoire à leur
// taille exacte : AddressSanitizer arrête l'essai à la première lecture au-dehors.

#include <math.h>
#include <stdlib.h>

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "modele/son.h"
#include "moteur/bande.h"
#include "moteur/moteur.h"

#define SECONDE 1023                    // en blocs
#define N_BLOCS (6 * SECONDE)
#define N_TRAMES (N_BLOCS * BLOC)
static int16_t G[N_TRAMES], D[N_TRAMES], G2[N_TRAMES], D2[N_TRAMES];

static uint32_t graine = 0xBA9DE;
static uint32_t au_hasard(uint32_t n) { return (hasard_suivant(&graine) >> 8) % n; }
static int entre(int a, int b) { return a + (int)au_hasard((uint32_t)(b - a + 1)); }

// Un patch neutre : le filtre ouvert, l'attaque et la relâche les plus courtes.
static patch_t neutre(void)
{
    patch_t p;
    memset(&p, 0, sizeof(p));
    p.p[P_DEMITONS] = 24;
    p.p[P_DESACCORD] = 50;
    p.p[P_COUPURE] = 127;
    p.p[P_ENV_FILTRE] = p.p[P_PAN] = p.p[P_ENV_MOD] = 64;
    p.p[P_FS] = p.p[P_AS] = 127;
    p.p[P_VOLUME] = 100;
    patch_depuis_v9(&p);        // les réglages d'après les 40 premiers : neutres
    return p;
}

static void preparer(int proc)
{
    const patch_t p = neutre();
    synthe_init();
    synthe_solo(true);
    synthe_processeur(proc);
    synthe_echo(FREQ_ECH / 4, 0, 0);
    synthe_volume(127);
    synthe_patch(PISTE_LABO, &p);
}

static void rendre(int n, int16_t *g, int16_t *d)
{
    int16_t s[2 * BLOC];
    for (int b = 0; b < n; b++)
    {
        synthe_bloc(s);
        for (int i = 0; i < BLOC; i++)
        {
            if (g)
                *g++ = s[2 * i];
            if (d)
                *d++ = s[2 * i + 1];
        }
    }
}

static sample_t une_zone(const int16_t *ech, uint32_t tete, uint32_t boucle, int canaux, int racine)
{
    sample_t s;
    memset(&s, 0, sizeof(s));
    s.frequence = SAMPLE_FREQ_PLEINE;
    s.canaux = (uint8_t)canaux;
    s.nb_zones = 1;
    s.zones[0] = (sample_zone_t){ ech, tete, boucle, (uint8_t)racine, 0, 127 };
    return s;
}

// Un sinus de cette période (en trames) : la « prise » des essais de vitesse.
#define CRETE 20000
static int16_t *sinus(uint32_t trames, double periode)
{
    int16_t *e = malloc(trames * sizeof(int16_t));
    for (uint32_t i = 0; i < trames; i++)
        e[i] = (int16_t)lround(CRETE * sin(2 * M_PI * i / periode));
    return e;
}

static void regler(int pourcent, int spin_ms, int age)
{
    bande_regler(&(bande_reglages_t){ .vitesse = bande_pourcent(pourcent), .spin_ms = spin_ms, .age = age });
}

static const voix_t *la_voix(void)
{
    const voix_t *d = NULL;
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE && (!d || S.voix[i].age > d->age))
            d = &S.voix[i];
    return d;
}

static double place(void)
{
    const voix_t *v = la_voix();
    return v ? v->pos + v->frac / 65536.0 : -1;
}

// La fréquence de ce qui sort, d'après ses montées par zéro, en trames par cycle.
static double periode_de(const int16_t *x, int n)
{
    double premiere = -1, derniere = -1;
    int tours = 0;
    for (int i = 1; i < n; i++)
        if (x[i - 1] < 0 && x[i] >= 0)
        {
            double t = i - (double)x[i] / (x[i] - x[i - 1]);
            if (premiere < 0)
                premiere = t;
            else
                tours++;
            derniere = t;
        }
    return tours ? (derniere - premiere) / tours : 0;
}

// Aucun clic dans ce qui est sorti d'un sinus de cette pulsation (radians par trame du
// sample) : sa dérivée seconde reste celle d'un sinus à la vitesse de chaque bloc (sous
// 100 %, celle de la droite d'une trame à l'autre, dont le coude tombe d'un coup).
// PAS : l'avance de la voix à la fin de chaque bloc. Les blocs d'avant « de » sont ceux de
// l'attaque. Rend le pire rapport à la borne.
static double PAS[N_BLOCS + 1];
static double pire_courbure(const int16_t *x, int de, int blocs, double w, double crete, int *ou)
{
    double pire = 0;
    for (int b = de; b < blocs - 1; b++)
    {
        double vite = 0, change = 0;
        for (int k = b - 1; k <= b + 1; k++)
        {
            vite = fmax(vite, fmax(fabs(PAS[k]), fabs(PAS[k + 1])));
            change = fmax(change, fabs(PAS[k + 1] - PAS[k]) / BLOC);
        }
        const double borne = 1.3 * crete * (w * w * vite * fmax(vite, 1) + w * change) + 6;
        for (int i = b * BLOC; i < (b + 1) * BLOC; i++)
        {
            const double c = abs(x[i - 1] - 2 * x[i] + x[i + 1]) / borne;
            if (c > pire)
            {
                pire = c;
                *ou = b;
            }
        }
    }
    return pire;
}

// Des blocs rendus un à un, l'avance de la voix relevée.
static int16_t *SORTIE;
static int rendus;
static void commencer(int16_t *x) { SORTIE = x; rendus = 0; PAS[0] = 0; }
static void avancer(int blocs)
{
    for (int b = 0; b < blocs; b++, rendus++)
    {
        rendre(1, SORTIE + rendus * BLOC, NULL);
        const voix_t *v = la_voix();
        PAS[rendus + 1] = v && v->zone && v->zone != ZONE_FINIE ? S.bande_voix[v - S.voix].pas / 65536.0 : 0;
    }
}

// ---------------------------------------------------------------------------

static void essai_cent(void)
{
    banc_titre("à 100 %, la bande est le lecteur d'un trait ; à −100 %, la prise retournée, à l'échantillon");
    enum { BLOCS = 70, GRAINES = 600 };
    int avant = 0, retournees = 0, transposees = 0, pire = 0, finies = 0, boucles = 0, fines = 0;
    for (int g = 0; g < GRAINES; g++)
    {
        const int canaux = entre(1, 2), racine = entre(30, 90);
        const bool a_la_racine = au_hasard(2), fine = au_hasard(3) == 0;
        const int note = a_la_racine ? racine : borner(racine + entre(-24, 30), 0, 127);
        const uint32_t boucle = au_hasard(2) ? 1 + (au_hasard(3) ? au_hasard(1500) : au_hasard(12)) : 0;
        const uint32_t tete = boucle ? au_hasard(400) : 1 + au_hasard(3000), n = tete + boucle;
        int16_t *ech = malloc(n * (uint32_t)canaux * sizeof(int16_t));
        for (uint32_t i = 0; i < n * (uint32_t)canaux; i++)
            ech[i] = (int16_t)entre(-20000, 20000);
        sample_t s = une_zone(ech, tete, boucle, canaux, racine), r = s;
        s.frequence = r.frequence = au_hasard(4) ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI;
        // Retournée par nous : la boucle seule (reculant, la tête ne s'entend pas).
        const uint32_t nr = boucle ? boucle : n;
        int16_t *envers = malloc(nr * (uint32_t)canaux * sizeof(int16_t));
        for (uint32_t i = 0; i < nr; i++)
            for (int c = 0; c < canaux; c++)
                envers[i * (uint32_t)canaux + (uint32_t)c] = ech[(n - 1 - i) * (uint32_t)canaux + (uint32_t)c];
        r.zones[0].ech = envers;
        r.zones[0].tete = nr - boucle;
        for (int sens = 0; sens < 2; sens++)
        {
            int voix[2];
            for (int b = 0; b < 2; b++)
            {
                preparer(fine ? PROC_MAX : PROC_NORMAL);
                if (b)
                    regler(sens ? -100 : 100, 0, 0);
                synthe_sample(PISTE_LABO, b || !sens ? &s : &r);
                synthe_note_on(PISTE_LABO, note, 110);
                rendre(BLOCS, b ? G2 : G, b ? D2 : D);
                voix[b] = synthe_voix_actives();
                synthe_sample(PISTE_LABO, NULL);
            }
            int e = 0;
            for (int i = 0; i < BLOCS * BLOC; i++)
            {
                e = abs(G[i] - G2[i]) > e ? abs(G[i] - G2[i]) : e;
                e = abs(D[i] - D2[i]) > e ? abs(D[i] - D2[i]) : e;
            }
            // Au bit près, sauf entre deux trames quand la prise est retournée (la même
            // droite, arrondie de l'autre côté) et par le noyau fin (en flottants). Près
            // du début d'une boucle sans tête, lui ne se compare pas : le lecteur d'un
            // trait y répète la première trame, la bande y lit la fin du tour.
            const bool juste = note == racine && s.frequence == SAMPLE_FREQ_PLEINE;
            const bool ailleurs = fine && !juste && boucle && (sens || !tete);
            const int permis = juste || (!sens && !fine) ? 0 : fine ? 40 : 3;
            if (ailleurs)
                e = 0;
            else if (sens)
            {
                retournees += e > permis && juste;
                transposees += e > permis && !juste;
            }
            else
                avant += e > permis;
            pire = e > pire && !(fine && !juste) ? e : pire;
            if (getenv("VOIR") && e > permis)
                printf("  graine %d sens %d : %d d'écart, fine %d, canaux %d, tête %u, boucle %u, racine %d, note %d, freq %d\n", g, sens, e,
                       fine, canaux, tete, boucle, racine, note, s.frequence);
            VERIFIER(voix[0] == voix[1], "graine %d, sens %d : %d voix au lieu de %d", g, sens, voix[1], voix[0]);
            finies += !voix[1];
        }
        boucles += boucle != 0;
        fines += fine;
        free(ech);
        free(envers);
    }
    VERIFIER(!avant, "%d prises sur %d ne sont pas celles du lecteur d'un trait", avant, GRAINES);
    VERIFIER(!retournees, "%d prises ne sont pas les mêmes retournées", retournees);
    VERIFIER(!transposees, "%d prises transposées s'écartent de la même retournée (%d au pire)", transposees, pire);
    VERIFIER(finies > 100 && boucles > 200 && fines > 100, "l'essai voit trop peu : %d fins, %d boucles, %d fines", finies, boucles, fines);
}

static void essai_vitesses(void)
{
    banc_titre("la vitesse : la hauteur qui sort, d'un trait et finement");
    static const int VITESSES[] = { 25, 50, 75, 100, 150, 200, -50, -100, -200 };
    const double periode = 100;
    int16_t *ech = sinus(200000, periode);
    const sample_t s = une_zone(ech, 200000, 0, 1, 60);
    for (int fine = 0; fine < 2; fine++)
        for (int note = 60; note <= 67; note += 7)
            for (unsigned k = 0; k < sizeof(VITESSES) / sizeof(*VITESSES); k++)
            {
                preparer(fine ? PROC_MAX : PROC_NORMAL);
                regler(VITESSES[k], 0, 0);
                synthe_sample(PISTE_LABO, &s);
                synthe_note_on(PISTE_LABO, note, 100);
                rendre(200, NULL, NULL);
                rendre(SECONDE, G, NULL);
                const double attendu = periode * 100 / abs(VITESSES[k]) / pow(2, (note - 60) / 12.0);
                const double cents = 1200 * log2(attendu / periode_de(G, SECONDE * BLOC));
                VERIFIER(fabs(cents) < 1, "%d %%, note %d, fine %d : %+.2f centièmes", VITESSES[k], note, fine, cents);
                VERIFIER(bande_vitesse() == VITESSES[k], "%d %% se lit %d %%", VITESSES[k], bande_vitesse());
            }
    // Le tempo d'une boucle : 2 mesures prises à 124, à 150.
    const uint32_t tour = (uint32_t)lround(8 * 60.0 / 124 * SAMPLE_FREQ_PLEINE);
    int16_t *b = sinus(tour, tour / 40.0);
    const sample_t boucle = une_zone(b, 0, tour, 1, 60);
    preparer(PROC_NORMAL);
    bande_regler(&(bande_reglages_t){ .vitesse = bande_tempo(150, 124) });
    synthe_sample(PISTE_LABO, &boucle);
    synthe_note_on(PISTE_LABO, 60, 100);
    const double mesures = 8 * 60.0 / 150 * SAMPLE_FREQ_PLEINE;     // en trames
    const int blocs = (int)(mesures * 2 / BLOC);
    rendre(blocs, NULL, NULL);
    const double ecart = blocs * BLOC * 150.0 / 124 - 2.0 * tour;
    double fait = place() > tour / 2.0 ? place() - tour : place();
    VERIFIER(fabs(fait - ecart) < 8, "deux tours à 150 : %.1f trames d'écart", fait - ecart);
    VERIFIER(bande_tempo(0, 124) == BANDE_UN && bande_tempo(120, 0) == BANDE_UN && bande_tempo(2000, 10) == BANDE_VITE,
             "un tempo absent, ou fou");
    free(b);
    free(ech);
}

static void essai_spin(void)
{
    banc_titre("SPIN : une note atteint sa hauteur en 0,6 s, et s'arrête en autant");
    const double periode = 40;
    int16_t *ech = sinus(400000, periode);
    const sample_t s = une_zone(ech, 400000, 0, 1, 60);
    const int spin = (int)lround(0.6 * HORLOGE_BUS / TOPS_PAR_TRAME / BLOC);        // 614 blocs
    for (int sens = 1; sens >= -1; sens -= 2)
    {
        preparer(PROC_NORMAL);
        regler(100 * sens, 600, 0);
        synthe_sample(PISTE_LABO, &s);
        synthe_note_on(PISTE_LABO, 60, 100);
        const double depart = sens > 0 ? 0 : 399999;
        VERIFIER(fabs(place() - depart) < 0.5, "la note part de %.0f", place());
        commencer(G);
        avancer(spin / 2);
        VERIFIER(fabs(PAS[rendus] * sens - 0.5) < 0.005, "à mi-course, la vitesse est à %.3f", PAS[rendus]);
        avancer(spin - spin / 2 - 6);
        VERIFIER(PAS[rendus] * sens < 0.995, "déjà lancée six blocs avant");
        avancer(6);
        VERIFIER(PAS[rendus] * sens == 1, "0,6 s : la vitesse est à %.4f", PAS[rendus]);
        // Une ligne droite : la moitié du chemin d'une bande lancée.
        VERIFIER(fabs((place() - depart) * sens - spin * BLOC / 2.0) < 40, "le chemin fait : %.0f trames", place() - depart);
        avancer(200);
        const double lancee = periode_de(G + (spin + 20) * BLOC, 180 * BLOC);
        VERIFIER(fabs(1200 * log2(lancee / periode)) < 1, "lancée, une période de %.3f trames", lancee);

        // Relâchée : la bande ralentit en 0,6 s et s'entend jusqu'au bout, la relâche la plus
        // courte ne coupe rien ; puis la note s'éteint.
        synthe_note_off(PISTE_LABO, 60);
        const double la = place();
        avancer(spin / 2);
        VERIFIER(fabs(PAS[rendus] * sens - 0.5) < 0.005, "relâchée, à mi-course : %.3f", PAS[rendus]);
        int fort = 0;
        for (int i = (rendus - 40) * BLOC; i < rendus * BLOC; i++)
            fort = abs(G[i]) > fort ? abs(G[i]) : fort;
        int plein = 0;
        for (int i = (spin + 20) * BLOC; i < (spin + 200) * BLOC; i++)
            plein = abs(G[i]) > plein ? abs(G[i]) : plein;
        VERIFIER(plein > 3000 && fort > plein * 0.95, "relâchée, elle s'éteint avant de s'arrêter : %d sur %d", fort, plein);
        avancer(spin - spin / 2 - 1);
        VERIFIER(synthe_voix_actives() == 1 && fabs((place() - la) * sens - spin * BLOC / 2.0) < 40, "l'arrêt : %.0f trames", place() - la);
        avancer(30);
        VERIFIER(!synthe_voix_actives(), "arrêtée, elle sonne encore");
        int ou = 0;
        const double c = pire_courbure(G, 8, rendus - 30, 2 * M_PI / periode, plein, &ou);
        VERIFIER(c < 1, "un clic au bloc %d (%.1f fois la borne)", ou, c);
    }
    // Relâchée pendant qu'elle se lance : elle retombe d'où elle en est.
    preparer(PROC_NORMAL);
    regler(100, 600, 0);
    synthe_sample(PISTE_LABO, &s);
    synthe_note_on(PISTE_LABO, 60, 100);
    commencer(G);
    avancer(spin / 3);
    synthe_note_off(PISTE_LABO, 60);
    avancer(spin / 3 - 4);
    VERIFIER(synthe_voix_actives() == 1, "elle s'arrête trop tôt");
    avancer(40);
    VERIFIER(!synthe_voix_actives(), "elle s'arrête trop tard");
    // Et sans SPIN, la relâche du patch, comme avant.
    regler(100, 0, 0);
    synthe_note_on(PISTE_LABO, 60, 100);
    rendre(50, NULL, NULL);
    synthe_note_off(PISTE_LABO, 60);
    rendre(20, NULL, NULL);
    VERIFIER(!synthe_voix_actives(), "sans SPIN, la note traîne");
    free(ech);
}

static void essai_retourner(void)
{
    banc_titre("sous une note tenue, la bande se retourne où elle est");
    const double periode = 64;
    int16_t *ech = sinus(60000, periode);
    for (int k = 0; k < 6; k++)
    {
        const int spin_ms = k % 3 == 0 ? 0 : k % 3 == 1 ? 60 : 400, spin = spin_ms ? spin_ms * 1023 / 1000 : 4;
        const bool boucle = k >= 3;
        const sample_t s = boucle ? une_zone(ech, 9600, 50400 - 50400 % 64, 1, 60) : une_zone(ech, 60000, 0, 1, 60);
        preparer(PROC_NORMAL);
        regler(100, 0, 0);
        synthe_sample(PISTE_LABO, &s);
        synthe_note_on(PISTE_LABO, 60, 100);
        commencer(G);
        avancer(500);
        regler(100, spin_ms, 0);
        const double la = place();
        if (k & 1)
            bande_renverser(true);
        else
            regler(-100, spin_ms, 0);
        avancer(spin + 1);
        VERIFIER(PAS[rendus] == -1, "cas %d : retournée, sa vitesse est %.3f", k, PAS[rendus]);
        VERIFIER(fabs(place() - la) < 60, "cas %d : elle a sauté de %.0f trames", k, place() - la);
        avancer(300);
        int crete = 0, ou = 0;
        for (int i = 100 * BLOC; i < 400 * BLOC; i++)
            crete = abs(G[i]) > crete ? abs(G[i]) : crete;
        const double c = pire_courbure(G, 8, rendus, 2 * M_PI / periode, crete, &ou);
        VERIFIER(crete > 3000 && c < 1, "cas %d : un clic au bloc %d (%.1f fois la borne)", k, ou, c);
        avancer(400);
        // Sans boucle, la note finit au début de la prise ; avec, elle tourne.
        VERIFIER(synthe_voix_actives() == (boucle ? 1 : 0), "cas %d : %d voix au début de la prise", k, synthe_voix_actives());
        if (boucle)
            VERIFIER(place() >= 9600, "cas %d : dans la tête, à %.0f", k, place());
    }
    free(ech);
}

// Le stylet va d'un trait régulier, vu par images et au pixel près.
#define PIXEL 213                       // les trames d'un pixel de la planche Tape-Play, à 32 kHz
static double doigt_reste;
static int doigt(double trames)
{
    doigt_reste += trames;
    const int pixels = (int)floor(doigt_reste / PIXEL + 0.5);
    doigt_reste -= pixels * PIXEL;
    return pixels * PIXEL;
}

static void essai_doigt(void)
{
    banc_titre("le stylet : la bande le suit, file quand on la lance, revient à sa vitesse en SPIN, sans clic");
    const double periode = 96;
    int16_t *ech = sinus(400000, periode);
    const sample_t s = une_zone(ech, 400000, 0, 1, 60);
    static const int TRAITS[] = { 100, -140, 40, 300, -400, 0 };
    for (int fine = 0; fine < 2; fine++)
        for (int note = 60; note <= 72; note += 12)
        {
            preparer(fine ? PROC_MAX : PROC_NORMAL);
            regler(100, 600, 0);
            synthe_sample(PISTE_LABO, &s);
            synthe_note_on(PISTE_LABO, note, 100);
            for (int i = 0; i < VOIX_MAX; i++)      // au milieu de la prise
                if (S.voix[i].etat != VOIX_LIBRE)
                    S.voix[i].pos = 200000;
            commencer(G);
            avancer(700);
            doigt_reste = 0;
            double la = place(), demande = 0;
            bande_poser();
            VERIFIER(bande_tenue(), "posé, elle n'est pas tenue");
            for (unsigned k = 0; k < sizeof(TRAITS) / sizeof(*TRAITS); k++)
            {
                double somme = 0, carres = 0;
                int comptes = 0;
                for (int image = 0; image < 30; image++)
                {
                    // Une image dure 17 blocs, et parfois un de plus ou de moins.
                    const int d = doigt(TRAITS[k] / 100.0 * 547);
                    bande_tirer(d);
                    demande += d;
                    for (int n = 16 + (int)au_hasard(3); n; n--)
                    {
                        avancer(1);
                        if (image >= 15)
                        {
                            somme += PAS[rendus];
                            carres += PAS[rendus] * PAS[rendus];
                            comptes++;
                        }
                    }
                }
                // La vitesse lue est celle du trait : en moyenne, et sans trembler de ses pixels.
                const double moyenne = somme / comptes * 100;
                const double tremble = sqrt(fmax(0, carres / comptes * 1e4 - moyenne * moyenne));
                VERIFIER(fabs(moyenne - TRAITS[k]) < 5 + abs(TRAITS[k]) * 0.02, "fine %d, note %d : un trait à %d %% donne %.1f %%", fine, note, TRAITS[k], moyenne);
                VERIFIER(tremble < 2 + abs(TRAITS[k]) * 0.07, "un trait à %d %% tremble de %.1f %%", TRAITS[k], tremble);
            }
            // Le stylet immobile : la bande est exactement sous lui.
            for (int image = 0; image < 30; image++)
            {
                bande_tirer(0);
                avancer(17);
            }
            VERIFIER(fabs(place() - la - demande) < 4, "note %d : tirée de %.0f, elle a fait %.0f", note, demande, place() - la);
            VERIFIER(bande_vitesse() == 0, "sous un stylet immobile, %d %%", bande_vitesse());

            // Lancée à −300 %, puis lâchée : elle file, et revient à sa vitesse en 0,6 s, en ligne droite.
            for (int image = 0; image < 20; image++)
            {
                bande_tirer(doigt(-3 * 547.0));
                avancer(17);
            }
            const double lancee = PAS[rendus];
            VERIFIER(fabs(lancee + 3) < 0.3, "lancée à %.2f", lancee);
            bande_lacher();
            const double normale = note == 60 ? 1 : 2;
            avancer(307);
            VERIFIER(fabs(PAS[rendus] - (lancee + normale) / 2) < 0.02, "à mi-chemin, %.3f", PAS[rendus]);
            avancer(300);
            VERIFIER(fabs(PAS[rendus] - normale) > 0.005, "déjà revenue");
            avancer(7);
            VERIFIER(PAS[rendus] == normale, "0,6 s après, %.4f", PAS[rendus]);
            int crete = 0, ou = 0;
            for (int i = 650 * BLOC; i < 700 * BLOC; i++)
                crete = abs(G[i]) > crete ? abs(G[i]) : crete;
            const double c = pire_courbure(G, 8, rendus, 2 * M_PI / periode, crete * 1.05, &ou);
            VERIFIER(crete > 3000 && c < 1, "fine %d, note %d : un clic au bloc %d (%.1f fois la borne)", fine, note, ou, c);
        }

    // Un accord : la dernière note suit le stylet, les autres gardent leur intervalle.
    preparer(PROC_NORMAL);
    regler(100, 0, 0);
    synthe_sample(PISTE_LABO, &s);
    synthe_note_on(PISTE_LABO, 72, 100);
    synthe_note_on(PISTE_LABO, 60, 100);
    rendre(100, NULL, NULL);
    double avant[2];
    for (int i = 0; i < 2; i++)
        avant[i] = S.voix[i].pos;
    bande_poser();
    for (int image = 0; image < 60; image++)
    {
        bande_tirer(image < 20 ? 500 : 0);
        rendre(17, NULL, NULL);
    }
    VERIFIER(fabs(S.voix[1].pos - avant[1] - 10000) < 4 && fabs(S.voix[0].pos - avant[0] - 20000) < 80,
             "sous le stylet : %.0f et %.0f trames", S.voix[1].pos - avant[1], S.voix[0].pos - avant[0]);
    // Sans SPIN, une bande lancée file encore un dixième de seconde.
    bande_tirer(4000);
    rendre(17, NULL, NULL);
    bande_lacher();
    rendre(50, NULL, NULL);
    VERIFIER(bande_vitesse() > 110, "sans SPIN, lancée puis lâchée : %d %%", bande_vitesse());
    rendre(53, NULL, NULL);
    VERIFIER(bande_vitesse() == 100, "un dixième de seconde après, %d %%", bande_vitesse());

    // Une note jouée sous le stylet : elle attend qu'il bouge.
    synthe_silence();
    regler(100, 600, 0);
    bande_poser();
    synthe_note_on(PISTE_LABO, 60, 100);
    rendre(50, NULL, NULL);
    VERIFIER(place() == 0 && bande_vitesse() == 0, "sous le stylet immobile, elle part à %.0f", place());
    for (int image = 0; image < 30; image++)
    {
        bande_tirer(547);
        rendre(17, NULL, NULL);
    }
    VERIFIER(abs(bande_vitesse() - 100) <= 3, "tirée à 100 %%, elle est à %d %%", bande_vitesse());
    free(ech);
}

static void essai_touches(void)
{
    banc_titre("BRAKE, REVERSE, HALF : en SPIN ; le silence lâche tout");
    int16_t *ech = sinus(300000, 80);
    const sample_t s = une_zone(ech, 0, 300000 - 300000 % 80, 1, 60);
    preparer(PROC_NORMAL);
    regler(100, 300, 0);
    synthe_sample(PISTE_LABO, &s);
    synthe_note_on(PISTE_LABO, 60, 100);
    const int spin = 307;
    rendre(spin + 2, NULL, NULL);
    VERIFIER(bande_vitesse() == 100, "lancée à %d %%", bande_vitesse());
    bande_freiner(true);
    rendre(spin / 2, NULL, NULL);
    VERIFIER(abs(bande_vitesse() - 50) <= 1 && bande_freinee(), "freinée, à mi-course : %d %%", bande_vitesse());
    rendre(spin / 2 + 2, NULL, NULL);
    const double la = place();
    rendre(200, NULL, NULL);
    VERIFIER(bande_vitesse() == 0 && place() == la && synthe_voix_actives() == 1, "le frein : %d %%", bande_vitesse());
    bande_freiner(false);
    rendre(spin + 2, NULL, NULL);
    VERIFIER(bande_vitesse() == 100 && !bande_freinee(), "le frein lâché : %d %%", bande_vitesse());
    bande_ralentir(true);
    rendre(spin + 2, NULL, NULL);
    VERIFIER(bande_vitesse() == 50 && bande_ralentie(), "HALF : %d %%", bande_vitesse());
    bande_renverser(true);
    rendre(spin + 2, NULL, NULL);
    VERIFIER(bande_vitesse() == -50 && bande_renversee() && bande_ralentie(), "HALF et REVERSE : %d %%", bande_vitesse());
    regler(200, 300, 0);
    rendre(spin + 2, NULL, NULL);
    VERIFIER(bande_vitesse() == -100, "SPEED 200 dessous : %d %%", bande_vitesse());
    // Redire les mêmes réglages au milieu d'un changement ne le fait pas repartir.
    bande_renverser(false);
    for (int k = 0; k < spin + 2; k++)
    {
        regler(200, 300, 0);
        rendre(1, NULL, NULL);
    }
    VERIFIER(bande_vitesse() == 100, "les mêmes réglages redits : %d %%", bande_vitesse());
    bande_freiner(true);
    bande_poser();
    synthe_silence();
    VERIFIER(!bande_freinee() && !bande_ralentie() && !bande_renversee() && !bande_tenue() && bande_allumee(), "après le silence");
    VERIFIER(bande_vitesse() == 0, "rien ne sonne : %d %%", bande_vitesse());
    synthe_note_on(PISTE_LABO, 60, 100);
    rendre(spin + 2, NULL, NULL);
    VERIFIER(bande_vitesse() == 200, "la note d'après : %d %%", bande_vitesse());
    // À 0 %, rien ne bouge, et la note tient.
    regler(0, 0, 0);
    rendre(10, NULL, NULL);
    const double ici = place();
    rendre(300, NULL, NULL);
    VERIFIER(place() == ici && synthe_voix_actives() == 1, "à 0 %% elle bouge");
    free(ech);
}

static void essai_bords(void)
{
    banc_titre("les bouts : tirée au-delà, elle bute ; menée par sa vitesse, elle finit ; la boucle tourne");
    const double periode = 50;
    int16_t *ech = sinus(20000, periode);
    const sample_t s = une_zone(ech, 20000, 0, 1, 60);
    for (int fine = 0; fine < 2; fine++)
    {
        preparer(fine ? PROC_MAX : PROC_NORMAL);
        regler(100, 200, 0);
        synthe_sample(PISTE_LABO, &s);
        synthe_note_on(PISTE_LABO, 60, 100);
        rendre(300, NULL, NULL);
        bande_poser();
        for (int image = 0; image < 40; image++)
        {
            bande_tirer(2000);
            rendre(17, NULL, NULL);
        }
        VERIFIER(synthe_voix_actives() == 1 && place() == 19999, "tirée au bout : %.0f, %d voix", place(), synthe_voix_actives());
        for (int image = 0; image < 40; image++)
        {
            bande_tirer(image < 10 ? -500 : 0);
            rendre(17, NULL, NULL);
        }
        VERIFIER(fabs(place() - 14999) < 40, "le geste inverse la reprend aussitôt : %.0f", place());
        // Lancée vers le début : elle y file, bute, attend, et repart.
        for (int image = 0; image < 4; image++)
        {
            bande_tirer(-2500);
            rendre(17, NULL, NULL);
        }
        bande_lacher();
        VERIFIER(place() > 1000, "déjà au début : %.0f", place());
        rendre(140, NULL, NULL);
        VERIFIER(synthe_voix_actives() == 1 && place() == 0 && bande_vitesse() < 0, "lancée vers le début : %.0f, %d %%", place(),
                 bande_vitesse());
        rendre(260, NULL, NULL);
        VERIFIER(synthe_voix_actives() == 1 && place() > 1000, "elle ne repart pas : %.0f", place());
        rendre(700, NULL, NULL);
        VERIFIER(!synthe_voix_actives(), "au bout, la note tient");
    }
    // La tête puis la boucle : tirée avant le début, elle passe à la fin de la boucle, qui
    // est ici au creux du sinus : sans raccord, un saut de toute sa hauteur.
    const sample_t t = une_zone(ech, 5000, 14988, 1, 60);
    preparer(PROC_NORMAL);
    regler(100, 0, 0);
    synthe_sample(PISTE_LABO, &t);
    synthe_note_on(PISTE_LABO, 60, 100);
    rendre(60, G, NULL);
    bande_poser();
    int pas = 0, normal = 0;
    for (int i = 20 * BLOC; i < 60 * BLOC; i++)
        normal = abs(G[i] - G[i - 1]) > normal ? abs(G[i] - G[i - 1]) : normal;
    bool passee = false;
    for (int image = 0; image < 30; image++)
    {
        bande_tirer(-300);
        rendre(17, G2 + image * 17 * BLOC, NULL);
        passee |= place() > 15000;
    }
    for (int i = 1; i < 30 * 17 * BLOC; i++)
        pas = abs(G2[i] - G2[i - 1]) > pas ? abs(G2[i] - G2[i - 1]) : pas;
    VERIFIER(passee && place() >= 5000 && synthe_voix_actives() == 1, "avant le début de la tête : %.0f", place());
    VERIFIER(normal > 200 && pas < normal * 1.2, "elle claque en passant à la fin de la boucle : %d contre %d", pas, normal);
    free(ech);
}

// Ce que vaut une bande de fréquences, au plus simple : la puissance d'un passe-haut.
static double aigus(const int16_t *x, int n)
{
    double s = 0;
    for (int i = 2; i < n; i++)
    {
        const double d = x[i] - 2.0 * x[i - 1] + x[i - 2];
        s += d * d;
    }
    return 10 * log10(s / n + 1e-9);
}

static void essai_age(void)
{
    banc_titre("AGE : les aigus s'en vont, un souffle vient, qui se tait avec la bande");
    // Un bruit blanc : l'éclat qui reste dit la coupure.
    enum { NB = 100000 };
    int16_t *bruit = malloc(NB * sizeof(int16_t)), *muet = calloc(NB, sizeof(int16_t));
    for (int i = 0; i < NB; i++)
        bruit[i] = (int16_t)entre(-12000, 12000);
    double eclat[6];
    for (int k = 0; k < 6; k++)
    {
        const sample_t s = une_zone(bruit, NB, 0, 1, 60);
        preparer(PROC_NORMAL);
        regler(100, 0, k * 20);
        synthe_sample(PISTE_LABO, &s);
        synthe_note_on(PISTE_LABO, 60, 100);
        rendre(1000, G, NULL);
        eclat[k] = aigus(G + 200 * BLOC, 800 * BLOC);
        VERIFIER(!k || eclat[k] < eclat[k - 1] - 1.5, "AGE %d : %.1f dB après %.1f", k * 20, eclat[k], eclat[k - 1]);
    }
    VERIFIER(eclat[5] < eclat[0] - 20, "AGE 100 n'ôte que %.1f dB", eclat[0] - eclat[5]);
    // Le grave passe : un sinus à 330 Hz ne perd presque rien.
    int16_t *grave = sinus(NB, 100);
    int fort[2];
    for (int k = 0; k < 2; k++)
    {
        const sample_t s = une_zone(grave, NB, 0, 1, 60);
        preparer(PROC_NORMAL);
        regler(100, 0, k * 100);
        synthe_sample(PISTE_LABO, &s);
        synthe_note_on(PISTE_LABO, 60, 100);
        rendre(1000, G, NULL);
        fort[k] = 0;
        for (int i = 200 * BLOC; i < 1000 * BLOC; i++)
            fort[k] = abs(G[i]) > fort[k] ? abs(G[i]) : fort[k];
    }
    VERIFIER(fort[1] > fort[0] * 0.9, "AGE 100 ôte du grave : %d sur %d", fort[1], fort[0]);
    // Le souffle, seul, à −35 dB de la pleine échelle au plus ; et rien quand elle s'arrête.
    const sample_t rien = une_zone(muet, NB, 0, 2 - 1, 60);
    preparer(PROC_NORMAL);
    regler(100, 200, 100);
    synthe_sample(PISTE_LABO, &rien);
    synthe_note_on(PISTE_LABO, 60, 127);
    rendre(400, NULL, NULL);
    rendre(400, G, NULL);
    double somme = 0;
    for (int i = 0; i < 400 * BLOC; i++)
        somme += (double)G[i] * G[i];
    const double souffle = sqrt(somme / (400 * BLOC));
    VERIFIER(souffle > 20 && souffle < 500, "le souffle : %.1f", souffle);
    bande_freiner(true);
    rendre(260, NULL, NULL);
    rendre(100, G, NULL);
    int reste = 0;      // d'une trame à l'autre : le passe-haut de sortie, lui, finit de se poser
    for (int i = 50 * BLOC; i < 100 * BLOC; i++)
        reste = abs(G[i] - G[i - 1]) > reste ? abs(G[i] - G[i - 1]) : reste;
    VERIFIER(reste <= 1, "arrêtée, elle souffle encore : %d", reste);
    // L'usure tournée en jouant : sans clic.
    const sample_t g = une_zone(grave, NB, 0, 1, 60);
    preparer(PROC_NORMAL);
    regler(100, 0, 0);
    synthe_sample(PISTE_LABO, &g);
    synthe_note_on(PISTE_LABO, 60, 100);
    rendre(200, NULL, NULL);
    int pas[2] = { 0, 0 };
    for (int k = 0; k < 2; k++)
    {
        if (k)
            regler(100, 0, 3);
        rendre(100, G + k * 100 * BLOC, NULL);
        for (int i = k * 100 * BLOC + 1; i < (k + 1) * 100 * BLOC; i++)
            pas[k] = abs(G[i] - G[i - 1]) > pas[k] ? abs(G[i] - G[i - 1]) : pas[k];
    }
    VERIFIER(pas[1] < pas[0] * 1.15, "l'usure claque en venant : %d contre %d", pas[1], pas[0]);
    free(bruit);
    free(muet);
    free(grave);
}

static void essai_allumer(void)
{
    banc_titre("la bande s'allume et s'éteint sous une note ; aucune ne reste pendue");
    int16_t *ech = sinus(100000, 64);
    const sample_t s = une_zone(ech, 100000, 0, 1, 60);
    preparer(PROC_NORMAL);
    synthe_sample(PISTE_LABO, &s);
    synthe_note_on(PISTE_LABO, 60, 100);
    rendre(300, G, NULL);
    const double la = place();
    regler(100, 600, 0);
    rendre(300, G + 300 * BLOC, NULL);
    VERIFIER(place() == la + 300 * BLOC && la_voix()->sens == SENS_BANDE, "allumée : de %.0f à %.0f", la, place());
    bande_regler(NULL);
    VERIFIER(!bande_allumee(), "éteinte, elle se dit allumée");
    rendre(300, G + 600 * BLOC, NULL);
    VERIFIER(place() == la + 600 * BLOC && la_voix()->sens == SENS_ENDROIT, "éteinte : à %.0f", place());
    preparer(PROC_NORMAL);
    synthe_sample(PISTE_LABO, &s);
    synthe_note_on(PISTE_LABO, 60, 100);
    rendre(900, G2, NULL);
    VERIFIER(!memcmp(G, G2, 900 * BLOC * sizeof(int16_t)), "à 100 %%, on entend la bande s'allumer ou s'éteindre");

    // Relâchée, elle attend que la bande s'arrête : si on la lui ôte, elle s'éteint.
    for (int cas = 0; cas < 5; cas++)
    {
        preparer(PROC_NORMAL);
        regler(100, 2000, 0);
        synthe_sample(PISTE_LABO, &s);
        synthe_note_on(PISTE_LABO, 60, 100);
        rendre(1000, NULL, NULL);
        synthe_note_off(PISTE_LABO, 60);
        rendre(20, NULL, NULL);
        VERIFIER(synthe_voix_actives() == 1, "cas %d : elle n'attend pas", cas);
        switch (cas)
        {
            case 0: bande_regler(NULL); break;
            case 1: synthe_sample(PISTE_LABO, NULL); break;
            case 2: regler(100, 0, 0); break;
            case 3:
            {
                uint8_t bloc[GRAIN_OCTETS];
                grain_defaut(bloc);
                bloc[G_LECTURE] = LECTURE_GRAINS;
                synthe_grain(PISTE_LABO, bloc);
                synthe_sample(PISTE_LABO, &s);
                break;
            }
            default: regler(0, 2000, 0); break;
        }
        rendre(cas == 4 ? 2100 : 60, NULL, NULL);
        VERIFIER(!synthe_voix_actives(), "cas %d : une note relâchée ne finit plus", cas);
        synthe_sample(PISTE_LABO, NULL);
    }
    // En mono, la note d'après reprend la voix qui s'arrêtait ; en legato, la bande continue.
    for (int jeu = JEU_MONO; jeu <= JEU_LEGATO; jeu++)
    {
        preparer(PROC_NORMAL);
        synthe_param(PISTE_LABO, P_JEU, jeu);
        regler(100, 300, 0);
        synthe_sample(PISTE_LABO, &s);
        synthe_note_on(PISTE_LABO, 60, 100);
        rendre(400, NULL, NULL);
        synthe_note_on(PISTE_LABO, 67, 100);
        rendre(10, NULL, NULL);
        VERIFIER(jeu == JEU_LEGATO ? place() > 6000 && bande_vitesse() == 100 : place() < 100 && bande_vitesse() < 10,
                 "jeu %d : à %.0f, %d %%", jeu, place(), bande_vitesse());
        synthe_note_off(PISTE_LABO, 67);
        synthe_note_off(PISTE_LABO, 60);
        rendre(400, NULL, NULL);
        VERIFIER(!synthe_voix_actives(), "jeu %d : une note reste", jeu);
    }
    free(ech);
}

// Le Lab change de son par un fondu calculé d'avance, puis remet le synthé où il en
// était (labo_son) : la bande et le geste en cours reviennent avec lui.
static sample_t du_lab;
static bool donne;          // une fois : un sample redonné se raccorde (synthe_sample), et ce n'est pas d'ici
static void donner(const son_t *s, int id)
{
    (void)s;
    (void)id;
    if (!donne)
        labo_sample(&du_lab);
    donne = true;
}

static void essai_labo(void)
{
    banc_titre("changer de son dans le Lab : la bande et le geste en cours y survivent");
    int16_t *ech = sinus(300000, 64);
    du_lab = une_zone(ech, 0, 300000 - 300000 % 64, 1, 60);
    const int blocs = 600;
    for (int avec = 0; avec < 2; avec++)
    {
        labo_init();
        son_t s;
        son_init(&s);
        s.patch = neutre();
        s.source = SOURCE_PRISE;
        donne = false;
        labo_cuire = donner;
        labo_son(&s);
        regler(100, 300, 30);
        labo_note_on(60, 100);
        int16_t bloc[2 * BLOC];
        for (int b = 0; b < blocs; b++)
        {
            if (b == 200)
                bande_poser();
            if (b > 200 && b < 400 && b % 17 == 0)
                bande_tirer(-900);
            if (b == 400)
                bande_lacher();
            // (Un geste qui tombe dans les huit blocs du fondu ne s'y entend qu'à moitié :
            // l'ancien son est calculé d'avance.)
            if (avec && (b == 60 || b == 256 || b == 307 || b == 450))
                labo_son(&s);
            labo_bloc(bloc);
            for (int i = 0; i < BLOC; i++)
                (avec ? G2 : G)[b * BLOC + i] = bloc[2 * i];
        }
        labo_cuire = NULL;
        labo_silence();
        VERIFIER(!bande_tenue(), "labo_silence ne lâche pas la bande");
        bande_regler(NULL);
        labo_sample(NULL);
    }
    int pire = 0, ou = 0, crete = 0;
    for (int i = 0; i < blocs * BLOC; i++)
    {
        crete = abs(G[i]) > crete ? abs(G[i]) : crete;
        if (abs(G[i] - G2[i]) > pire)
        {
            pire = abs(G[i] - G2[i]);
            ou = i / BLOC;
        }
    }
    VERIFIER(crete > 1000 && pire == 0, "le même son redit s'entend : %d au bloc %d (crête %d)", pire, ou, crete);
    free(ech);
}

static void essai_wow(void)
{
    banc_titre("WOW : le LFO du patch, de ±9 à ±75 centièmes, à 0,7 Hz");
    static const struct { int wow, cents; } CAS[] = { { 0, 0 }, { 1, 9 }, { 10, 9 }, { 50, 28 }, { 100, 75 } };
    int16_t *ech = sinus(300000, 64);
    const sample_t s = une_zone(ech, 300000, 0, 1, 60);
    for (unsigned k = 0; k < sizeof(CAS) / sizeof(*CAS); k++)
    {
        preparer(PROC_NORMAL);
        patch_t p = neutre();
        p.p[P_LFO_FORME] = LFO_CARRE;
        p.p[P_LFO_VITESSE] = 90;
        bande_wow(CAS[k].wow, &p);
        VERIFIER(CAS[k].wow ? p.p[P_LFO_FORME] == LFO_SINUS : p.p[P_LFO_FORME] == LFO_CARRE && p.p[P_LFO_VITESSE] == 90,
                 "WOW %d : le LFO du patch", CAS[k].wow);
        synthe_patch(PISTE_LABO, &p);
        regler(100, 0, 0);
        synthe_sample(PISTE_LABO, &s);
        synthe_note_on(PISTE_LABO, 60, 100);
        commencer(G);
        avancer(3 * SECONDE);
        double haut = 0;
        int passages = 0;
        for (int b = 2; b <= rendus; b++)
        {
            haut = fmax(haut, fabs(1200 * log2(PAS[b])));
            passages += PAS[b - 1] < 1 && PAS[b] >= 1;
        }
        VERIFIER(fabs(haut - CAS[k].cents) <= 10, "WOW %d : ±%.0f centièmes au lieu de %d", CAS[k].wow, haut, CAS[k].cents);
        VERIFIER(!CAS[k].wow || (passages >= 2 && passages <= 3), "WOW %d : %d tours en 3 s", CAS[k].wow, passages);
    }
    free(ech);
}

// Tout, au hasard : des zones minuscules, des notes et des vitesses folles, la main et le
// stylet n'importe quand, le sample et la bande ôtés et remis sous les notes.
static void essai_hasard(int graines)
{
    banc_titre("au hasard : aucune lecture au-dehors, aucune voix perdue, tout finit par se taire");
    int dehors = 0, pendues = 0, lues = 0, reculees = 0, butees = 0;
    for (int g = 0; g < graines; g++)
    {
        graine = 0x7A9E0000u + (uint32_t)g;
        preparer(au_hasard(4) ? PROC_NORMAL : PROC_MAX);
        const int canaux = entre(1, 2), nb = entre(1, 3);
        int16_t *ech[3] = { NULL, NULL, NULL };
        sample_t s;
        memset(&s, 0, sizeof(s));
        s.frequence = au_hasard(2) ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI;
        s.canaux = (uint8_t)canaux;
        s.nb_zones = (uint8_t)nb;
        for (int z = 0; z < nb; z++)
        {
            const uint32_t boucle = au_hasard(2) ? 1 + au_hasard(au_hasard(2) ? 10 : 4000) : 0;
            const uint32_t tete = boucle ? au_hasard(au_hasard(2) ? 4 : 2000) : 1 + au_hasard(au_hasard(2) ? 6 : 4000);
            ech[z] = malloc((tete + boucle) * (uint32_t)canaux * sizeof(int16_t));
            for (uint32_t i = 0; i < (tete + boucle) * (uint32_t)canaux; i++)
                ech[z][i] = (int16_t)entre(-32768, 32767);
            s.zones[z] = (sample_zone_t){ ech[z], tete, boucle, (uint8_t)entre(20, 100), (int8_t)entre(-100, 100),
                                          (uint8_t)(z == nb - 1 ? 127 : 40 + 30 * z) };
        }
        synthe_param(PISTE_LABO, P_JEU, (int)au_hasard(3));
        synthe_param(PISTE_LABO, P_UNISSON, (int)au_hasard(4));
        synthe_param(PISTE_LABO, P_GLISSE, au_hasard(2) ? (int)au_hasard(100) : 0);
        synthe_param(PISTE_LABO, P_LFO_HAUTEUR, au_hasard(2) ? (int)au_hasard(128) : 0);
        synthe_sample(PISTE_LABO, &s);
        for (int pas = 0; pas < 60; pas++)
        {
            switch (au_hasard(12))
            {
                case 0: case 1: synthe_note_on(PISTE_LABO, (int)au_hasard(128), 100); break;
                case 2: synthe_note_off(PISTE_LABO, (int)au_hasard(128)); break;
                case 3: synthe_relacher_tout(); break;
                case 4: case 5:
                    bande_regler(&(bande_reglages_t){ .vitesse = entre(-BANDE_VITE, BANDE_VITE),
                                                      .spin_ms = au_hasard(2) ? 0 : (int)au_hasard(300), .age = entre(0, 100) });
                    break;
                case 6: synthe_bande_main(PISTE_LABO, (int)au_hasard(8)); break;
                case 7: case 8: bande_tirer(au_hasard(4) ? entre(-3000, 3000) : entre(-(1 << 29), 1 << 29)); break;
                case 9: bande_lacher(); break;
                case 10:
                    if (au_hasard(3) == 0)
                        bande_regler(NULL);
                    else if (au_hasard(3) == 0)
                        synthe_silence();
                    break;
                default: synthe_sample(PISTE_LABO, au_hasard(4) ? &s : NULL); break;
            }
            rendre(entre(1, 12), NULL, NULL);
            for (int i = 0; i < VOIX_MAX; i++)
            {
                const voix_t *v = &S.voix[i];
                if (v->etat == VOIX_LIBRE || !en_bande(v))
                    continue;
                const sample_zone_t *z = &S.pistes[PISTE_LABO].sample.zones[v->zone - 1];
                lues++;
                reculees += S.bande_voix[i].pas < 0;
                butees += S.bande_voix[i].butee;
                dehors += v->pos >= z->tete + z->boucle || v->frac > 65535;
            }
        }
        bande_lacher();
        synthe_param(PISTE_LABO, P_AR, 10);
        synthe_relacher_tout();
        rendre(400, NULL, NULL);
        pendues += synthe_voix_actives() != 0;
        synthe_sample(PISTE_LABO, NULL);
        for (int z = 0; z < nb; z++)
            free(ech[z]);
    }
    VERIFIER(!dehors, "%d voix hors de leur zone", dehors);
    VERIFIER(!pendues, "%d graines sur %d gardent une voix", pendues, graines);
    VERIFIER(lues > graines * 40 && reculees > graines * 10 && butees > graines / 10, "l'essai voit trop peu : %d lues, %d reculées, %d butées",
             lues, reculees, butees);
    printf("  %d graines : %d voix regardées, %d à reculons, %d en butée\n", graines, lues, reculees, butees);
}

int main(int argc, char **argv)
{
    static const struct { const char *nom; void (*essai)(void); } PARTIES[] = {
        { "cent", essai_cent },     { "vitesses", essai_vitesses }, { "spin", essai_spin },       { "retourner", essai_retourner },
        { "doigt", essai_doigt },   { "touches", essai_touches },   { "bords", essai_bords },     { "age", essai_age },
        { "allumer", essai_allumer }, { "labo", essai_labo },       { "wow", essai_wow },
    };
    const int graines = argc > 1 ? atoi(argv[1]) : 0;
    for (unsigned k = 0; k < sizeof(PARTIES) / sizeof(*PARTIES); k++)
    {
        bool demandee = argc < 2 || graines;
        for (int a = 1; a < argc; a++)
            demandee |= !strcmp(argv[a], PARTIES[k].nom);
        if (demandee)
            PARTIES[k].essai();
    }
    if (argc < 2 || graines || !strcmp(argv[argc - 1], "hasard"))
        essai_hasard(graines ? graines : 1500);
    return banc_bilan("bande");
}
