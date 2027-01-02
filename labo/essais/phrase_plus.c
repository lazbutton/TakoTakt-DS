// TakoTakt Lab, essais : YOURS, TRACK et DRONE, sans écran (fiche T03).
//
// TRACK se compare au séquenceur de TakoTakt DS lui-même, qui joue le même projet.

#include <math.h>
#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/sequenceur.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "modele/phrase_plus.h"

typedef struct
{
    int trame, quoi, note, vel;
} trace_t;
#define TRACE_MAX 20000
static trace_t trace[TRACE_MAX], ds[TRACE_MAX];
static int nb_trace, nb_ds, ici;
static int tenues[128];
static a_jouer_t ev[A_JOUER_MAX];

static void garder(int n)
{
    int avant = 0;
    for (int i = 0; i < n; i++)
    {
        VERIFIER(ev[i].trame < BLOC && ev[i].trame >= avant, "bloc %d : la trame %d après %d", ici, ev[i].trame, avant);
        avant = ev[i].trame;
        if (ev[i].quoi == JOUER_ON || ev[i].quoi == JOUER_OFF)
        {
            bool on = ev[i].quoi == JOUER_ON;
            VERIFIER(tenues[ev[i].note] == !on, "bloc %d : la note %d %s", ici, ev[i].note, on ? "repart tenue" : "lâchée pour rien");
            tenues[ev[i].note] = on;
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
    nb_trace = ici = 0;
    memset(tenues, 0, sizeof(tenues));
}

static int trame_a(double s)
{
    return (int)ceil(s * HORLOGE_BUS / TOPS_PAR_TRAME - 1e-6);
}

static double pas_s(double pas, int tempo)
{
    return pas * 15.0 / tempo;
}

// ---------------------------------------------------------------------------
// YOURS

static void yours_jusqu(const yours_t *r, phrase_yours_t *y, int bloc)
{
    for (; ici < bloc; ici++)
        garder(yours_bloc(r, y, ev));
}

typedef struct
{
    double de, a;       // en pas
    int note, vel;
} jouee_t;

// Jouer ces notes (les départs dans l'ordre) à partir du pas « zero » du clic,
// chacune à « ecart » ms de sa place, une fois à gauche, une fois à droite.
static void jouer(const yours_t *r, phrase_yours_t *y, const jouee_t *n, int nb, double zero, double ecart, int retard)
{
    bool pose[32] = { false }, leve[32] = { false };
    for (int reste = 2 * nb; reste; )
    {
        for (int i = 0; i < nb; i++)
        {
            double e = (i & 1 ? ecart : -ecart) / 1000;
            if (!pose[i] && ici * BLOC >= trame_a(pas_s(zero + n[i].de, r->tempo) + e) + retard)
            {
                pose[i] = true;
                reste--;
                VERIFIER(yours_poser(r, y, n[i].note, n[i].vel, retard), "la note %d n'est pas notée", i);
            }
            if (pose[i] && !leve[i] && ici * BLOC >= trame_a(pas_s(zero + n[i].a, r->tempo) + e) + retard)
            {
                leve[i] = true;
                reste--;
                yours_lever(r, y, n[i].note, retard);
            }
        }
        yours_jusqu(r, y, ici + 1);
    }
}

// Le début de la phrase de la planche.
static const jouee_t PHRASE[] =
{
    { 0, 3, 54, 100 }, { 3, 4, 57, 80 }, { 4, 6, 61, 90 }, { 6, 8, 59, 70 }, { 8, 12, 57, 100 }, { 12, 14, 54, 60 },
    { 14, 16, 52, 90 }, { 16, 19, 54, 100 }, { 19, 20, 57, 100 }, { 20, 22, 61, 100 }, { 22, 24, 64, 110 }, { 24, 30, 61, 100 },
    { 30, 31.5, 59, 100 },
};
#define NB_PHRASE ((int)(sizeof(PHRASE) / sizeof(PHRASE[0])))

static void essai_yours(void)
{
    static const int RETARDS[2] = { 0, 1024 };
    for (int e = 0; e < 2; e++)
    {
        int retard = RETARDS[e];
        banc_titre(e ? "YOURS, tapée à 30 ms près, 31 ms de retard : rejouée calée" : "YOURS, tapée à 30 ms près : rejouée calée");
        vider();
        phrase_yours_t y;
        yours_effacer(&y);
        y.nb = 1;
        y.mesures = 4;
        y.notes[0] = (yours_note_t){ 0, 10, 99, 100 };
        yours_t r = { 124, GRILLE_16, 2, 100, true };
        yours_armer();
        // Le clic part ; la prise attend, et la phrase d'avant est encore là.
        yours_jusqu(&r, &y, trame_a(pas_s(20, 124) - 0.1) / BLOC);
        VERIFIER(yours_etat() == YOURS_ARMEE && y.nb == 1 && yours_place() == -1, "armée");
        int clics = 0;
        for (int i = 0; i < nb_trace; i++)
        {
            VERIFIER(trace[i].quoi == (clics % 4 ? JOUER_CLIC : JOUER_CLIC_FORT) && trace[i].trame == trame_a(pas_s(4 * clics, 124)),
                     "le clic %d à la trame %d", clics, trace[i].trame);
            clics++;
        }
        VERIFIER(clics == 5, "%d clics", clics);
        nb_trace = 0;
        jouer(&r, &y, PHRASE, NB_PHRASE, 20, 30, retard);
        VERIFIER(y.nb == NB_PHRASE && y.mesures == 2, "%d notes, %d mesures", y.nb, y.mesures);
        yours_jusqu(&r, &y, trame_a(pas_s(20 + 32, 124) - 0.01) / BLOC);
        int fort = 0;
        for (int i = 0; i < nb_trace; i++)
        {
            VERIFIER(trace[i].quoi == JOUER_CLIC || trace[i].quoi == JOUER_CLIC_FORT, "une note redite pendant la prise");
            if (trace[i].quoi == JOUER_CLIC_FORT)
            {
                // Le tout premier a pu sonner avant qu'on sache que la prise partait de lui.
                fort = trace[i].trame;
                VERIFIER(fort == trame_a(pas_s(20, 124)) || fort == trame_a(pas_s(36, 124)), "le temps fort à %d", fort);
            }
        }
        VERIFIER(fort == trame_a(pas_s(36, 124)), "le temps fort de la seconde mesure");
        VERIFIER(yours_etat() == YOURS_PRISE, "encore en prise à la fin de la seconde mesure");
        nb_trace = 0;
        yours_jusqu(&r, &y, trame_a(pas_s(20 + 3 * 32, 124) - 0.01) / BLOC);
        VERIFIER(yours_etat() == YOURS_JOUE, "elle tourne");
        int k = 0;
        for (int i = 0; i < nb_trace; i++)
        {
            VERIFIER(trace[i].quoi < JOUER_CLIC, "un clic après la prise");
            if (trace[i].quoi != JOUER_ON)
                continue;
            const jouee_t *n = &PHRASE[k % NB_PHRASE];
            int t = trame_a(pas_s(20 + 32 + 32 * (k / NB_PHRASE) + n->de, 124));
            VERIFIER(trace[i].note == n->note && trace[i].vel == n->vel && trace[i].trame == t, "note %d : %d à %d, attendu %d à %d", k,
                     trace[i].note, trace[i].trame, n->note, t);
            k++;
        }
        VERIFIER(k == 2 * NB_PHRASE, "%d notes en deux tours", k);
        phrase_note_t d[YOURS_NOTES];
        VERIFIER(yours_notes(&r, &y, d, YOURS_NOTES) == NB_PHRASE && yours_longueur(&r, &y) == 2 * PHRASE_MESURE, "le dessin");
        for (int i = 0; i < NB_PHRASE; i++)
            VERIFIER(d[i].debut == PHRASE[i].de * 24 && abs(d[i].fin - (int)(PHRASE[i].a * 24)) <= 13 && d[i].note == PHRASE[i].note,
                     "note %d : de %d à %d", i, d[i].debut, d[i].fin);
        garder(yours_arreter(&y, ev));
        VERIFIER(!nb_tenues() && !yours_joue() && yours_etat() == YOURS_ARRET, "%d notes tenues après l'arrêt", nb_tenues());

        banc_titre("rouverte : les mêmes octets, les mêmes notes ; GRID, BARS et LENGTH changés après coup");
        phrase_yours_t lue;
        memcpy(&lue, &y, sizeof(y));
        yours_valider(&lue);
        VERIFIER(!memcmp(&lue, &y, sizeof(y)), "la phrase relue a changé");
        r.grille = GRILLE_8;
        yours_notes(&r, &lue, d, YOURS_NOTES);
        VERIFIER(d[2].debut == 96 && d[3].debut == 144 && d[1].debut % 48 == 0, "à la croche : %d %d %d", d[1].debut, d[2].debut, d[3].debut);
        r.grille = GRILLE_16;
        r.mesures = 1;
        VERIFIER(yours_longueur(&r, &lue) == PHRASE_MESURE && yours_notes(&r, &lue, d, YOURS_NOTES) == 7, "une mesure : sept notes");
        r.mesures = 4;
        VERIFIER(yours_longueur(&r, &lue) == 2 * PHRASE_MESURE, "quatre mesures : les deux se répètent");
        r.longueur = 50;
        vider();
        yours_lancer();
        yours_jusqu(&r, &lue, trame_a(pas_s(3.5, 124)) / BLOC);
        double tenue = -1;
        for (int i = 0; i < nb_trace; i++)
            if (trace[i].quoi == JOUER_OFF && trace[i].note == 54)
                tenue = (double)trace[i].trame / trame_a(pas_s(1, 124));
        VERIFIER(fabs(tenue - 1.5) < 0.3, "LENGTH 50 : une note de trois pas en dure %.2f", tenue);
        garder(yours_arreter(&lue, ev));
        VERIFIER(!nb_tenues(), "tout est lâché");
    }

    banc_titre("la grille : à la double croche et à la croche la plus proche, partout");
    for (int d = 0; d < 4 * PHRASE_MESURE; d++)
    {
        phrase_yours_t y = { 1, 4, { 0, 0 }, { { (uint16_t)d, 10, 60, 100 } } };
        phrase_note_t n;
        yours_t r = { 120, GRILLE_16, 4, 100, false };
        yours_notes(&r, &y, &n, 1);
        int v16 = (d + 12) / 24 * 24 % (4 * PHRASE_MESURE), v8 = (d + 24) / 48 * 48 % (4 * PHRASE_MESURE);
        r.grille = GRILLE_8;
        int d16 = n.debut;
        yours_notes(&r, &y, &n, 1);
        if (d16 != v16 || n.debut != v8)
            VERIFIER(false, "%d : %d et %d", d, d16, n.debut);
        r.grille = GRILLE_LIBRE;
        yours_notes(&r, &y, &n, 1);
        if (n.debut != d)
            VERIFIER(false, "%d, libre : %d", d, n.debut);
    }

    banc_titre("le premier temps joué un peu avant la fin : calé sur lui, il garde sa durée");
    vider();
    phrase_yours_t y;
    yours_effacer(&y);
    yours_t r = { 120, GRILLE_16, 1, 100, false };
    yours_armer();
    yours_jusqu(&r, &y, 777);           // sans clic : la prise part de la note
    static const jouee_t AVANCE[] = { { 0, 2, 60, 100 }, { 8, 10, 62, 100 }, { 15.8, 18, 64, 100 }, { 15.9, 16.5, 65, 100 } };
    for (int i = 0; i < 4; i++)
    {
        // Les deux dernières se recouvrent : posées, puis levées après la fin.
        yours_jusqu(&r, &y, 777 + trame_a(pas_s(AVANCE[i].de, 120)) / BLOC);
        VERIFIER(yours_poser(&r, &y, AVANCE[i].note, 100, 0), "note %d", i);
        if (i < 2)
        {
            yours_jusqu(&r, &y, 777 + trame_a(pas_s(AVANCE[i].a, 120)) / BLOC);
            yours_lever(&r, &y, AVANCE[i].note, 0);
        }
    }
    yours_jusqu(&r, &y, 777 + trame_a(pas_s(16.5, 120)) / BLOC);
    VERIFIER(yours_etat() == YOURS_JOUE, "la prise est finie");
    yours_lever(&r, &y, 65, 0);
    yours_jusqu(&r, &y, 777 + trame_a(pas_s(18, 120)) / BLOC);
    yours_lever(&r, &y, 64, 0);
    phrase_note_t n[8];
    VERIFIER(yours_notes(&r, &y, n, 8) == 4 && n[2].debut == 0 && abs(n[2].fin - 53) <= 2 && n[3].debut == 0 && abs(n[3].fin - 14) <= 2,
             "calées de %d à %d, de %d à %d", n[2].debut, n[2].fin, n[3].debut, n[3].fin);
    VERIFIER(!yours_poser(&r, &y, 70, 100, 0) && y.nb == 4, "la prise finie, plus rien ne s'ajoute");
    nb_trace = 0;
    yours_jusqu(&r, &y, 777 + trame_a(pas_s(32.5, 120)) / BLOC);
    int accord = 0;
    for (int i = 0; i < nb_trace; i++)
        accord += trace[i].quoi == JOUER_ON && abs(trace[i].trame - 777 * BLOC - trame_a(pas_s(32, 120))) <= 1;
    VERIFIER(accord == 3, "au tour suivant, %d notes sur le premier temps", accord);

    banc_titre("arrêtée en pleine prise, elle garde ce qui a été joué ; pleine, elle refuse ; une phrase abîmée");
    garder(yours_arreter(&y, ev));
    vider();
    yours_armer();
    yours_jusqu(&r, &y, 10);
    yours_poser(&r, &y, 60, 100, 0);
    yours_jusqu(&r, &y, 10 + trame_a(pas_s(4, 120)) / BLOC);
    yours_arreter(&y, ev);
    VERIFIER(y.nb == 1 && abs(y.notes[0].duree - 96) <= 1, "%d notes, %d impulsions", y.nb, y.notes[0].duree);
    yours_armer();
    int gardees = 0;
    for (int i = 0; i < 80; i++)
        gardees += yours_poser(&r, &y, 30 + i, 100, 0);
    VERIFIER(gardees == YOURS_NOTES && y.nb == YOURS_NOTES, "%d gardées", gardees);
    for (int i = 0; i < 80; i++)
        yours_lever(&r, &y, 30 + i, 0);
    vider();
    yours_jusqu(&r, &y, 3000);          // soixante-quatre notes d'un coup : rien ne reste, rien ne déborde
    garder(yours_arreter(&y, ev));
    VERIFIER(nb_tenues() == 0, "%d tenues", nb_tenues());
    memset(&y, 0xFF, sizeof(y));
    yours_valider(&y);
    VERIFIER(y.nb == 64 && y.mesures == 4 && y.notes[63].note == 127 && y.notes[63].debut < 4 * PHRASE_MESURE, "remise dans ses bornes");
    y.nb = 0;
    yours_valider(&y);
    phrase_yours_t zero;
    yours_effacer(&zero);
    VERIFIER(!memcmp(&zero, &y, sizeof(y)), "sans note : vide");
    vider();
    yours_lancer();
    yours_jusqu(&r, &y, 1000);
    VERIFIER(nb_trace == 0, "vide, elle ne joue rien");
    yours_arreter(&y, ev);
}

// ---------------------------------------------------------------------------
// TRACK

static int piste_suivie, blocs_ds;
static void espion(int quoi, int piste, int note, int velocite)
{
    if ((quoi == ESPION_ON || quoi == ESPION_OFF) && piste == piste_suivie && nb_ds < TRACE_MAX)
        ds[nb_ds++] = (trace_t){ blocs_ds, quoi == ESPION_ON ? JOUER_ON : JOUER_OFF, note, velocite };
}

static int par_date(const void *a, const void *b)
{
    const trace_t *x = a, *y = b;
    return x->trame != y->trame ? x->trame - y->trame : x->note - y->note;
}

// Ne garder que les départs, dans l'ordre du bloc puis de la note.
static int departs(trace_t *t, int n)
{
    int k = 0;
    for (int i = 0; i < n; i++)
        if (t[i].quoi == JOUER_ON)
            t[k++] = t[i];
    return k;
}

// La même piste, par le séquenceur de TakoTakt DS puis par TRACK.
static void comparer(projet_t *p, const track_t *t, int piste, int pas)
{
    int blocs = trame_a(pas_s(pas - 0.1, p->tempo)) / BLOC;
    int16_t s[BLOC * 2];
    piste_suivie = piste;
    nb_ds = blocs_ds = 0;
    synthe_init();
    seq_init(p);
    synthe_espion = espion;
    seq_lecture();
    for (; blocs_ds < blocs; blocs_ds++)
        moteur_rendre(s, BLOC);
    synthe_espion = NULL;
    seq_arret();

    vider();
    track_lancer();
    for (; ici < blocs; ici++)
        garder(track_bloc(t, p->tempo, 0, ev));
    int fins_t = 0, fins_ds = 0;
    for (int i = 0; i < nb_trace; i++)
        fins_t += trace[i].quoi == JOUER_OFF;
    for (int i = 0; i < nb_ds; i++)
        fins_ds += ds[i].quoi == JOUER_OFF;
    VERIFIER(abs(fins_t - fins_ds) <= 6, "piste %d : %d fins, %d sur la DS", piste, fins_t, fins_ds);
    // La durée d'ensemble : à une impulsion du séquenceur près par note.
    long somme = 0, somme_ds = 0;
    for (int i = 0; i < nb_trace; i++)
        somme += (trace[i].quoi == JOUER_OFF ? 1 : -1) * (long)(trace[i].trame / BLOC);
    for (int i = 0; i < nb_ds; i++)
        somme_ds += (ds[i].quoi == JOUER_OFF ? 1 : -1) * (long)ds[i].trame;
    if (fins_t == fins_ds)
        VERIFIER(labs(somme - somme_ds) <= (long)fins_t + 1, "piste %d : %ld blocs tenus, %ld sur la DS", piste, somme, somme_ds);
    garder(track_arreter(ev));
    VERIFIER(!nb_tenues() && track_place() == -1, "piste %d : %d notes tenues après l'arrêt", piste, nb_tenues());

    for (int i = 0; i < nb_trace; i++)
        trace[i].trame /= BLOC;
    int a = nb_trace = departs(trace, nb_trace), b = departs(ds, nb_ds);
    // Le séquenceur compte en 1/65536 de trame : un bloc d'écart au plus. Un accord
    // à cheval sur deux blocs : ses dates sont ramenées à celles de TRACK.
    // Et une note égrenée y part parfois une impulsion plus tard : dans evts_traiter,
    // couper la même note encore tenue déplace celle qui attendait.
    int tardives = 0, impulsion = trame_a(pas_s(1, p->tempo)) / BLOC / TICKS_PAS + 1;
    for (int i = 0; i < a && i < b; i++)
    {
        int d = ds[i].trame - trace[i].trame;
        bool tardive = t->piste == PISTE_ACCORDS && t->mode && d > 1 && d <= impulsion + 1 && ds[i].note == trace[i].note;
        tardives += tardive;
        if (abs(d) <= 1 || tardive)
            ds[i].trame = trace[i].trame;
    }
    VERIFIER(tardives * 100 <= a, "piste %d : %d notes une impulsion plus tard sur la DS, de %d", piste, tardives, a);
    qsort(trace, (size_t)a, sizeof(trace[0]), par_date);
    qsort(ds, (size_t)b, sizeof(ds[0]), par_date);
    VERIFIER(a == b && a > 0, "piste %d : %d notes, %d sur la DS", piste, a, b);
    int faux = 0;
    for (int i = 0; i < a && i < b && faux < 3; i++)
    {
        bool pareil = trace[i].trame == ds[i].trame && trace[i].note == ds[i].note && trace[i].vel == ds[i].vel;
        faux += !pareil;
        VERIFIER(pareil, "piste %d, note %d : %d (%d) au bloc %d, sur la DS %d (%d) au bloc %d", piste, i, trace[i].note, trace[i].vel,
                 trace[i].trame, ds[i].note, ds[i].vel, ds[i].trame);
    }
}

// Le dessin d'un tour dit les notes que la lecture a jouées (dans « trace », en blocs).
static void comparer_dessin(const track_t *t, int tempo, int pas)
{
    static phrase_note_t n[PAS_MAX * NOTES_ACCORD_MAX];
    int a = nb_trace, k = 0;
    static uint8_t vues[TRACE_MAX];
    memset(vues, 0, sizeof(vues));
    for (int de = 0; de < pas; de += 16)
    {
        int nb = track_notes(t, 0, de, 16, n, PAS_MAX * NOTES_ACCORD_MAX);
        for (int i = 0; i < nb; i++, k++)
        {
            // En trames, au swing et au bloc près.
            double s = pas_s(de + n[i].debut / 24.0, tempo);
            bool trouve = false;
            for (int j = 0; j < a && !trouve; j++)
                if (!vues[j] && trace[j].note == n[i].note
                    && fabs(trace[j].trame * BLOC / (double)trame_a(1) - s) < pas_s(0.5, tempo))
                    trouve = vues[j] = 1;
            VERIFIER(trouve, "la note %d du dessin, pas %d, n'est pas jouée", n[i].note, de + n[i].debut / 24);
        }
    }
    VERIFIER(k == a, "%d notes au dessin, %d jouées", k, a);
}

static long contenu(const char *chemin, uint8_t *b, long max, struct stat *st)
{
    FILE *f = fopen(chemin, "rb");
    if (!f)
        return -1;
    long n = (long)fread(b, 1, (size_t)max, f);
    fclose(f);
    stat(chemin, st);
    return n;
}

static void essai_track(void)
{
    static projet_t p;
    static track_t t;
    banc_titre("TRACK : les quatre pistes de la démo, relues de la carte, note pour note comme TakoTakt DS ; le fichier intact");
    faux_carte(true);
    faux_carte_vider();
    mkdir("build", 0777);
    mkdir(FAUX_CARTE_RACINE, 0777);
    VERIFIER(carte_init(), "la carte");
    mkdir(FAUX_CARTE_RACINE "/takotakt", 0777);
    mkdir(FAUX_CARTE_RACINE "/takotakt/projets", 0777);
    const char *chemin = FAUX_CARTE_RACINE "/takotakt/projets/demo.sds";
    projet_defaut(&p);
    FILE *f = fopen(chemin, "wb");
    VERIFIER(f && fwrite(&p, sizeof(p), 1, f) == 1, "la démo écrite");
    if (f)
        fclose(f);
    static uint8_t avant[8192], apres[8192];
    struct stat s1, s2;
    long n1 = contenu(chemin, avant, sizeof(avant), &s1);
    for (int piste = 0; piste < NB_PISTES; piste++)
    {
        track_source_t s = { "demo", (uint8_t)piste };
        VERIFIER(track_ouvrir(&t, &s) && !strcmp(t.projet, "Démo") && t.tempo == 124 && !track_vide(&t), "la piste %d relue", piste);
        comparer(&p, &t, piste, 128);
        comparer_dessin(&t, 124, 128);
    }
    long n2 = contenu(chemin, apres, sizeof(apres), &s2);
    VERIFIER(n1 == (long)sizeof(p) && n1 == n2 && !memcmp(avant, apres, (size_t)n1), "le fichier du projet a changé");
    VERIFIER(s1.st_mtimespec.tv_sec == s2.st_mtimespec.tv_sec && s1.st_mtimespec.tv_nsec == s2.st_mtimespec.tv_nsec,
             "le projet a été récrit");

    banc_titre("un projet qui n'est pas là, une piste qui n'existe pas, un nom sans fin : TRACK vide, et rien ne joue");
    track_source_t s = { "absent", 0 };
    VERIFIER(!track_ouvrir(&t, &s) && track_vide(&t), "absent");
    s = (track_source_t){ "demo", PISTE_BATTERIE };
    VERIFIER(!track_ouvrir(&t, &s), "la batterie n'a pas de notes");
    memset(&s, 'x', sizeof(s));
    s.piste = 1;
    VERIFIER(!track_ouvrir(&t, &s), "un nom sans fin");
    memset(&s, 0, sizeof(s));
    VERIFIER(!track_ouvrir(&t, &s), "aucun projet");
    vider();
    track_lancer();
    for (; ici < 1000; ici++)
        garder(track_bloc(&t, 120, 0, ev));
    VERIFIER(nb_trace == 0 && track_notes(&t, 0, 0, 16, NULL, 0) == 0, "%d notes d'une piste vide", nb_trace);
    track_arreter(ev);

    banc_titre("le swing, l'égrenage, chaque sens de l'arpège, des longueurs impaires : comme TakoTakt DS");
    for (int essai = 0; essai < 9; essai++)
    {
        projet_defaut(&p);
        p.swing = (uint8_t)(50 + 3 * essai);
        p.tempo = (uint16_t)(70 + 21 * essai);
        for (int i = 0; i < NB_PISTES; i++)
        {
            piste_t *pi = &p.pistes[i];
            pi->longueur = (uint8_t)(7 + 5 * i + essai);
            pi->octave = (int8_t)(essai % 3 - 1);
            for (int k = 0; k < pi->longueur; k++)
                pi->pas[k] = (pas_t){ (uint8_t)((k * 7 + essai) % 5 < 3), (uint8_t)(i == PISTE_BASSE ? k % NB_CHOIX_BASSE : 50 + k),
                                      (uint8_t)(60 + k), (uint8_t)(1 + (k + essai) % 4), 100 };
        }
        p.pistes[PISTE_ACCORDS].mode = (uint8_t)(essai % 4);
        // Une note égrenée après la fin de son pas : la DS la laisse sonner (sa durée,
        // négative, devient très longue) ; TRACK ne le reprend pas, l'essai l'évite.
        for (int k = 0; k < p.pistes[PISTE_ACCORDS].longueur; k++)
            p.pistes[PISTE_ACCORDS].pas[k].duree = (uint8_t)(3 + k % 3);
        p.pistes[PISTE_ARPEGE].mode = (uint8_t)(essai % 3);
        p.pistes[PISTE_ARPEGE].etendue = (uint8_t)(1 + essai % 3);
        p.accords[1].duree = 3;
        p.accords[2].voicing = (uint8_t)(essai % NB_VOICINGS);
        p.accords[0].renv = (uint8_t)(essai % 4);
        if (essai % 2)
        {
            // La première scène a ses accords à elle : c'est elle qu'on entend au départ de la lecture.
            VERIFIER(projet_detacher(&p, 0) && projet_progression(&p, 0) == 1, "la progression %d", projet_progression(&p, 0));
            projet_accords(&p, 1)[0].fond = (uint8_t)(essai + 2);
            projet_accords(&p, 1)[2].duree = 5;
        }
        VERIFIER(projet_valider(&p), "le projet %d", essai);
        for (int piste = 0; piste < NB_PISTES; piste++)
        {
            track_prendre(&t, &p, piste);
            comparer(&p, &t, piste, 160);
        }
    }

    banc_titre("le cycle ; OCTAVE ; la chance ; l'arpège au hasard reste dans l'accord");
    projet_defaut(&p);
    track_prendre(&t, &p, PISTE_ARPEGE);
    VERIFIER(track_cycle(&t) == 64, "seize pas sur quatre mesures d'accords : %d", track_cycle(&t));
    t.longueur = 12;
    VERIFIER(track_cycle(&t) == 192, "douze pas : %d", track_cycle(&t));
    track_prendre(&t, &p, PISTE_MELODIE);
    t.longueur = 24;
    VERIFIER(track_cycle(&t) == 24, "la mélodie ne suit pas les accords : %d", track_cycle(&t));
    track_prendre(&t, &p, PISTE_MELODIE);
    phrase_note_t n[8];
    VERIFIER(track_notes(&t, -2, 0, 16, n, 8) == 1 && n[0].note == 70 && n[0].debut == 0 && n[0].fin == 24, "deux octaves plus bas : %d", n[0].note);
    track_prendre(&t, &p, PISTE_ARPEGE);
    t.mode = ARP_HASARD;
    for (int i = 0; i < t.longueur; i++)
        t.pas[i].prob = 50;
    vider();
    track_lancer();
    int blocs = trame_a(pas_s(1024, 240)) / BLOC;
    for (; ici < blocs; ici++)
        garder(track_bloc(&t, 240, 0, ev));
    int ons = 0, differentes = 0;
    static uint8_t vue[128];
    for (int i = 0; i < nb_trace; i++)
        if (trace[i].quoi == JOUER_ON)
        {
            ons++;
            differentes += !vue[trace[i].note]++;
        }
    VERIFIER(ons > 440 && ons < 584, "une chance sur deux : %d notes sur 1024", ons);
    VERIFIER(differentes > 8, "%d notes différentes", differentes);
    track_arreter(ev);
    faux_carte_vider();
}

// ---------------------------------------------------------------------------
// DRONE

static void essai_drone(void)
{
    banc_titre("DRONE : l'accord de la planche et sa neuvième, tenu, en fondu de deux secondes");
    vider();
    drone_t r = { 6, 2, ACCORD_MINEUR_9, 80, 20, 90, true };
    uint8_t n[DRONE_NOTES];
    static const uint8_t PLANCHE[5] = { 42, 49, 54, 57, 68 };       // F#1 C#2 F#2 A2, et G#3
    VERIFIER(drone_accord(&r, n) == 5 && !memcmp(n, PLANCHE, 5), "%d %d %d %d %d", n[0], n[1], n[2], n[3], n[4]);
    drone_lancer();
    int seconde = trame_a(1) / BLOC, avant = 0;
    for (; ici < seconde; ici++)
    {
        garder(drone_bloc(&r, ev));
        VERIFIER(drone_gain() >= avant && drone_gain() - avant < 16, "le gain saute de %d à %d", avant, drone_gain());
        avant = drone_gain();
    }
    VERIFIER(nb_trace == 5 && trace[0].trame == 0 && trace[0].vel == 80, "%d notes", nb_trace);
    VERIFIER(abs(drone_gain() - 1024) < 20, "à mi-fondu : %d", drone_gain());
    for (; ici < 2 * seconde + 5; ici++)
        garder(drone_bloc(&r, ev));
    VERIFIER(drone_gain() == 4096, "le fondu fini : %d", drone_gain());
    for (; ici < 30 * seconde; ici++)
        garder(drone_bloc(&r, ev));
    VERIFIER(nb_trace == 5 && nb_tenues() == 5, "tenu : il ne repart pas (%d notes)", nb_trace);
    VERIFIER(drone_place() >= 0 && drone_place() < 4 * PHRASE_MESURE, "la tête à %d", drone_place());

    banc_titre("CHORD et KEY changés en jouant : les notes communes restent, la neuve avant la fin de l'autre");
    nb_trace = 0;
    r.accord = ACCORD_MAJEUR_9;
    garder(drone_bloc(&r, ev));
    VERIFIER(nb_trace == 2 && trace[0].quoi == JOUER_ON && trace[0].note == 58 && trace[1].quoi == JOUER_OFF && trace[1].note == 57,
             "%d notes changent", nb_trace);
    VERIFIER(drone_gain() == 4096, "sans fondu");
    r.tonique = 0;
    garder(drone_bloc(&r, ev));
    drone_accord(&r, n);
    for (int i = 0; i < 5; i++)
        VERIFIER(tenues[n[i]], "la note %d", n[i]);
    VERIFIER(nb_tenues() == 5, "%d tenues", nb_tenues());

    banc_titre("arrêté en plein fondu : tout est lâché, le gain continue de monter sans saut");
    garder(drone_arreter(ev));
    VERIFIER(!nb_tenues() && drone_place() == -1, "%d tenues", nb_tenues());
    vider();
    drone_lancer();
    for (int i = 0; i < 300; i++, ici++)
        garder(drone_bloc(&r, ev));
    garder(drone_arreter(ev));
    avant = drone_gain();
    VERIFIER(avant > 0 && avant < 200, "le gain à l'arrêt : %d", avant);
    for (int i = 0; i < 2 * seconde; i++)
    {
        VERIFIER(drone_bloc(&r, ev) == 0 && drone_gain() - avant < 16, "le gain saute");
        avant = drone_gain();
    }
    VERIFIER(avant == 4096, "revenu à %d", avant);

    banc_titre("sans HOLD : trois mesures, une de silence, et il rentre en fondu ; HOLD rallumé pendant le silence");
    vider();
    r = (drone_t){ 6, 2, ACCORD_MINEUR, 80, 5, 120, false };
    drone_lancer();
    int tour = trame_a(pas_s(64, 120));
    for (; ici * BLOC < tour + 100; ici++)
        garder(drone_bloc(&r, ev));
    VERIFIER(nb_trace == 12, "%d notes", nb_trace);
    if (nb_trace == 12)
        VERIFIER(trace[4].quoi == JOUER_OFF && trace[4].trame == trame_a(pas_s(48, 120)) && trace[8].quoi == JOUER_ON
                 && trace[8].trame == tour, "lâché à %d, rentré à %d", trace[4].trame, trace[8].trame);
    VERIFIER(drone_gain() < 10, "le fondu repart : %d", drone_gain());
    for (; ici * BLOC < tour + trame_a(pas_s(50, 120)); ici++)
        garder(drone_bloc(&r, ev));
    VERIFIER(nb_tenues() == 0, "le silence");
    r.tenu = true;
    garder(drone_bloc(&r, ev));
    VERIFIER(nb_tenues() == 4, "HOLD : il rentre tout de suite");
    r.fondu = 0;
    drone_arreter(ev);
    vider();
    drone_lancer();
    garder(drone_bloc(&r, ev));
    VERIFIER(drone_gain() == 4096, "FADE IN 0 : plein tout de suite");
    drone_arreter(ev);
    for (int a = 0; a < NB_ACCORDS_DRONE; a++)
        for (int o = 1; o <= 5; o++)
        {
            r = (drone_t){ 11, o, a, 80, 0, 120, true };
            int nb = drone_accord(&r, n);
            for (int i = 1; i < nb; i++)
                VERIFIER(n[i] > n[i - 1] && n[i] < 120, "accord %d, octave %d", a, o);
        }
}

int main(void)
{
    labo_init();
    son_demarrer();
    essai_yours();
    essai_track();
    essai_drone();
    return banc_bilan("phrase_plus");
}
