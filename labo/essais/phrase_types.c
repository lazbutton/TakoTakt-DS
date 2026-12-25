// TakoTakt Lab, essais : ce que START joue, d'après le type du son et PHRASE (fiche T22).
//
//   make phrase_types && ./phrase_types
//
// Tout passe par le moteur (labo_bloc) et le chemin des pages : le clavier, les
// réglages, la carte. Les notes sont celles que le synthé reçoit (synthe_espion), datées
// en blocs. Les modules eux-mêmes (motif.h, phrase_plus.h) ont leurs essais, à la trame.

#include <math.h>
#include <stdlib.h>
#include <sys/stat.h>

#include "banc.h"
#include "coeur/synthe.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "modele/historique.h"
#include "modele/phrase_plus.h"
#include "modele/type.h"
#include "prise_essai.h"

typedef struct
{
    int bloc, quoi, note, vel;
} trace_t;
#define TRACE_MAX 8192
static trace_t trace[TRACE_MAX];
static int nb_trace, ici;           // ici : le bloc à calculer
static int tenues[128];
static int clics, clic_dernier;     // les tics entendus quand rien d'autre ne sonne
static int crete;                   // du dernier bloc

static void espion(int quoi, int piste, int note, int velocite)
{
    (void)piste;
    if (quoi != ESPION_ON && quoi != ESPION_OFF)
        return;
    tenues[note] = quoi == ESPION_ON;
    if (nb_trace < TRACE_MAX)
        trace[nb_trace++] = (trace_t){ ici, quoi, note, velocite };
}

static int nb_tenues(void)
{
    int n = 0;
    for (int i = 0; i < 128; i++)
        n += tenues[i];
    return n;
}

static void blocs(int n)
{
    int16_t b[BLOC * 2];
    for (; n > 0; n--, ici++)
    {
        labo_bloc(b);
        crete = 0;
        for (int i = 0; i < 2 * BLOC; i++)
            crete = abs(b[i]) > crete ? abs(b[i]) : crete;
        // Un tic dure seize blocs.
        if (!labo_voix() && crete > 4000 && ici - clic_dernier > 16)
        {
            clics++;
            clic_dernier = ici;
        }
    }
}

static void vider(void)
{
    nb_trace = ici = clics = 0;
    clic_dernier = -100;
    memset(tenues, 0, sizeof(tenues));
}

// Le bloc où tombe un pas (une double croche), compté du départ.
static int bloc_du_pas(double pas, int tempo)
{
    return (int)((ceil(pas * 15.0 / tempo * HORLOGE_BUS / TOPS_PAR_TRAME - 1e-6)) / BLOC);
}

// Les notes parties, dans l'ordre : la ie, −1 s'il n'y en a pas tant.
static const trace_t *partie(int i)
{
    static const trace_t RIEN = { -1, 0, -1, 0 };
    for (int k = 0; k < nb_trace; k++)
        if (trace[k].quoi == ESPION_ON && i-- == 0)
            return &trace[k];
    return &RIEN;
}

static int nb_parties(void)
{
    int n = 0;
    for (int k = 0; k < nb_trace; k++)
        n += trace[k].quoi == ESPION_ON;
    return n;
}

// Des prises de synthèse

static const faux_fond_t FOND = { .souffle = 60, .zero = 0 };
static uint32_t ms(double t) { return (uint32_t)(t * prise_freq() / 1000.0); }

static void demarrer(void)
{
    banc_demarrer();
    faux_carte_vider();
    carte_init();
    type_detail_poser(NULL);
    vider();
}

static void garder(double *x, uint32_t nb, int note)
{
    int16_t *pcm = malloc(nb * sizeof(int16_t));
    faux_convertir(x, nb, &FOND, pcm);
    prise_t p = { .pcm = pcm, .nb = nb, .fin = nb, .note = note };
    VERIFIER(essai_garder(&p), "pas gardée");
    free(pcm);
    free(x);
}

// Quatre coups d'une demi-seconde.
static void garder_coups(void)
{
    const uint32_t nb = ms(2000);
    double *x = calloc(nb, sizeof(double));
    faux_graine(3);
    for (int k = 0; k < 4; k++)
        faux_frappe(x, nb, ms(500 * k), 17000, 60, k % 2 ? 190 : 62);
    garder(x, nb, PRISE_SANS_NOTE);
}

static void garder_note(void)
{
    const uint32_t nb = ms(1500);
    double *x = calloc(nb, sizeof(double));
    faux_voix_t v = { .note = 57, .fin = nb, .attaque = 0.02, .relache = 0.05, .force = 12000 };
    faux_voix(x, nb, &v);
    garder(x, nb, 57);
}

// ---------------------------------------------------------------------------

static void essai_kit(void)
{
    banc_titre("KIT : START joue le motif de ses coups, quelle que soit PHRASE");
    demarrer();
    garder_coups();
    type_changer(TYPE_KIT);
    const sample_t *c = prise_cuite();
    VERIFIER(c && c->nb_zones == 4, "%d coups", c ? c->nb_zones : 0);
    const int bas = c->zones[0].derniere;
    VERIFIER(bas == prise_tranche_note(0), "le premier coup est à %d, sa touche à %d", bas, prise_tranche_note(0));
    son_regler(R_PLAY_TEMPO, 150);
    son_regler(R_PLAY_BEAT, BEAT_TEK);
    son_regler(R_PLAY_VELOCITY, 100);
    vider();
    phrase_lancer();
    VERIFIER(phrase_joue() && beat_joue(), "le motif ne part pas");
    blocs(bloc_du_pas(16, 150));
    int k = 0;
    for (int pas = 0; pas < 16; pas++)
        for (int coup = 0; coup < 4; coup++)
            if (beat_force(BEAT_TEK, NULL, coup, pas))
            {
                const trace_t *t = partie(k++);
                VERIFIER(t->note == bas + coup && abs(t->bloc - bloc_du_pas(pas, 150)) <= 1, "pas %d, coup %d : la note %d au bloc %d",
                         pas, coup, t->note, t->bloc);
            }
    VERIFIER(nb_parties() == k && k > 8, "%d notes, %d attendues", nb_parties(), k);
    VERIFIER(phrase_place() == -1, "la page Phrase n'a pas de tête");
    phrase_arreter();
    VERIFIER(!phrase_joue() && !beat_joue() && nb_tenues() == 0, "arrêtée : %d notes tenues", nb_tenues());

    banc_titre("KIT : YOURS de BEAT vient du son ; un pad qui lance le motif, START l'arrête");
    beat_poser((beat_yours_t *)type_detail_ecrire()->motif, 2, 4, FORCE_FORT);
    son_regler(R_PLAY_BEAT, BEAT_YOURS);
    vider();
    phrase_lancer();
    blocs(bloc_du_pas(15, 150));
    VERIFIER(nb_parties() == 1 && partie(0)->note == bas + 2 && abs(partie(0)->bloc - bloc_du_pas(4, 150)) <= 1, "%d notes", nb_parties());
    phrase_arreter();
    beat_t b = { .motif = BEAT_YOURS, .pas = 16, .tempo = 150, .velocite = 100, .coups = 4, .note = bas };
    beat_taper(&b, (beat_yours_t *)type_detail_ecrire()->motif, 1, 100, 1024);
    vider();
    VERIFIER(phrase_joue(), "le motif lancé d'un pad");
    blocs(bloc_du_pas(6, 150));
    VERIFIER(nb_parties() == 1 && partie(0)->note == bas + 2, "il avance avec le son : %d notes", nb_parties());
    phrase_arreter();
    VERIFIER(!phrase_joue() && !beat_joue() && nb_tenues() == 0, "START l'arrête");

    banc_titre("KIT devenu NOTE en jouant : le motif se tait, la phrase part");
    phrase_lancer();
    blocs(20);
    type_changer(TYPE_NOTE);
    vider();
    blocs(3);
    VERIFIER(phrase_joue() && !beat_joue() && phrase_place() == 0 && nb_tenues() == 4, "%d notes tenues, place %d", nb_tenues(), phrase_place());
    phrase_arreter();
}

static void essai_boucle(void)
{
    banc_titre("LOOP : START joue ses tranches dans l'ordre, au tempo de PLAY");
    demarrer();
    garder_coups();
    son_regler(R_SLICE_COUNT, 8);
    type_changer(TYPE_LOOP);
    const int n = prise_cuite()->nb_zones, bas = prise_cuite()->zones[0].derniere;
    VERIFIER(n == 8 && loi_mesures(son_valeur(R_LOOP_BARS)) == 2, "%d tranches, %d mesures", n, loi_mesures(son_valeur(R_LOOP_BARS)));
    son_regler(R_PLAY_TEMPO, 150);
    static const int ORDRES[] = { ORDRE_DROIT, ORDRE_ENVERS, ORDRE_YOURS };
    ordre_yours_t *y = (ordre_yours_t *)type_detail_ecrire()->ordre;
    boucle_copier(y, ORDRE_DROIT, n);
    y->tranches[3] = 1;
    for (int o = 0; o < 3; o++)
    {
        son_regler(R_PLAY_ORDER, ORDRES[o]);
        vider();
        phrase_lancer();
        blocs(bloc_du_pas(32, 150));
        VERIFIER(nb_parties() == n, "ordre %d : %d notes", ORDRES[o], nb_parties());
        for (int i = 0; i < n; i++)
        {
            int tranche = ORDRES[o] == ORDRE_ENVERS ? n - 1 - i : ORDRES[o] == ORDRE_YOURS && i == 3 ? 0 : i;
            VERIFIER(partie(i)->note == bas + tranche && abs(partie(i)->bloc - bloc_du_pas(4 * i, 150)) <= 1,
                     "ordre %d, case %d : la note %d au bloc %d, pas %d au bloc %d", ORDRES[o], i, partie(i)->note, partie(i)->bloc,
                     bas + tranche, bloc_du_pas(4 * i, 150));
        }
        phrase_arreter();
        VERIFIER(!phrase_joue() && !boucle_joue() && nb_tenues() == 0, "arrêtée");
    }

    banc_titre("LOOP : BARS changé en jouant ; RECORD écrit ce qu'on touche");
    son_regler(R_PLAY_ORDER, ORDRE_YOURS);
    phrase_lancer();
    blocs(50);
    son_regler(R_LOOP_BARS, 0);
    blocs(5);
    vider();
    blocs(bloc_du_pas(16, 150));
    VERIFIER(nb_parties() == n, "une mesure, le tour deux fois plus vite : %d notes", nb_parties());
    phrase_boucle_prise(true);
    VERIFIER(boucle_toucher(5), "la boucle joue");
    blocs(bloc_du_pas(2.5, 150));
    boucle_lever();
    phrase_boucle_prise(false);
    int six = 0;
    for (int i = 0; i < n; i++)
        six += y->tranches[i] == 6;
    VERIFIER(six == 2, "la tranche 6 écrite %d fois (la sienne comptée)", six);
    phrase_arreter();

    banc_titre("une boucle d'avant les types : les temps de son tempo, pas BARS");
    demarrer();
    garder_coups();
    prise_tempo_poser(120000, 4);
    son_regler(R_SLICE_COUNT, 8);
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    VERIFIER(son_valeur(R_TYPE) == TYPE_LOOP && !type_choisi(son()), "déduite");
    son_regler(R_PLAY_TEMPO, 150);
    vider();
    phrase_lancer();
    blocs(bloc_du_pas(16, 150));
    VERIFIER(nb_parties() == 8, "une mesure : %d tranches", nb_parties());
    phrase_arreter();
}

// Deux mesures jouées au clavier, à 20 ms près, après cinq temps de clic : { le pas, la durée, la note }.
static const int JOUEES[][3] =
{
    { 0, 3, 54 }, { 3, 1, 57 }, { 4, 2, 61 }, { 6, 2, 59 }, { 8, 4, 57 }, { 12, 2, 54 }, { 14, 2, 52 }, { 16, 3, 54 },
    { 19, 1, 57 }, { 20, 2, 61 }, { 22, 2, 64 }, { 24, 6, 61 }, { 30, 2, 59 },
};
#define NB_JOUEES ((int)(sizeof(JOUEES) / sizeof(JOUEES[0])))

static void jusqu(int bloc)
{
    if (bloc > ici)
        blocs(bloc - ici);
}

// Ce qu'on entend a le tampon du son de retard : le doigt aussi.
#define RETARD_BLOCS (1024 / BLOC)

static void enregistrer_phrase(int depart)
{
    for (int i = 0; i < NB_JOUEES; i++)
    {
        const int ecart = i & 1 ? 20 : -20;         // en blocs, une milliseconde ou presque
        jusqu(depart + bloc_du_pas(JOUEES[i][0], 124) + RETARD_BLOCS + ecart);
        clavier_poser(JOUEES[i][2], 60 + i);
        jusqu(depart + bloc_du_pas(JOUEES[i][0] + JOUEES[i][1] - 0.5, 124) + RETARD_BLOCS);
        clavier_lever();
    }
}

// La phrase telle qu'elle se rejoue : calée, à la force du doigt. « de » : le bloc de son premier temps.
static void verifier_phrase(int de)
{
    VERIFIER(nb_parties() == NB_JOUEES, "%d notes, %d jouées", nb_parties(), NB_JOUEES);
    for (int i = 0; i < NB_JOUEES; i++)
        VERIFIER(partie(i)->note == JOUEES[i][2] && partie(i)->vel == 60 + i && abs(partie(i)->bloc - de - bloc_du_pas(JOUEES[i][0], 124)) <= 2,
                 "la note %d : %d à %d au bloc %d, pas %d au bloc %d", i, partie(i)->note, partie(i)->vel, partie(i)->bloc, JOUEES[i][2],
                 de + bloc_du_pas(JOUEES[i][0], 124));
    // Et tenue comme elle l'a été : la première, deux pas et demi (LENGTH n'y fait rien).
    int fin = 0;
    for (int k = 0; k < nb_trace && !fin; k++)
        if (trace[k].quoi == ESPION_OFF && trace[k].note == JOUEES[0][2] && trace[k].bloc > partie(0)->bloc)
            fin = trace[k].bloc;
    VERIFIER(fin - partie(0)->bloc > bloc_du_pas(2.2, 124) && fin - partie(0)->bloc < bloc_du_pas(3, 124), "la première dure %d blocs",
             fin - partie(0)->bloc);
}

static void essai_yours(void)
{
    banc_titre("YOURS : RECORD, le clic, deux mesures au clavier ; elle tourne, calée");
    demarrer();
    garder_note();
    son_marquer(false);
    son_regler(R_PLAY_TEMPO, 124);
    son_regler(R_PLAY_LENGTH, 40);          // d'une autre phrase : sans effet ici
    VERIFIER(phrase_enregistrer() && son_valeur(R_PLAY_PHRASE) == PHRASE_YOURS && phrase_joue() && yours_etat() == YOURS_ARMEE, "armée");
    VERIFIER(!son_modifie() && phrase_yours_vide() && phrase_place() == -1, "rien n'est encore pris");
    vider();
    blocs(bloc_du_pas(20, 124) - 30);
    VERIFIER(clics == 5 && nb_trace == 0, "%d clics avant la première note", clics);
    const int depart = bloc_du_pas(20, 124);
    enregistrer_phrase(depart);
    VERIFIER(yours_etat() == YOURS_PRISE || yours_etat() == YOURS_JOUE, "en prise");
    VERIFIER(son_modifie() && !phrase_yours_vide(), "elle est au son : EDITED");
    jusqu(depart + bloc_du_pas(32, 124) - 2);
    nb_trace = 0;
    jusqu(depart + bloc_du_pas(64, 124) - 2);
    VERIFIER(yours_etat() == YOURS_JOUE, "elle ne tourne pas");
    verifier_phrase(depart + bloc_du_pas(32, 124));
    VERIFIER(phrase_longueur() == 2 * PHRASE_MESURE && phrase_place() >= 0 && phrase_place() < 2 * PHRASE_MESURE, "la tête à %d", phrase_place());
    phrase_arreter();
    VERIFIER(!phrase_joue() && nb_tenues() == 0, "arrêtée : %d notes", nb_tenues());

    banc_titre("YOURS : enregistrée avec le son, rouverte, la même");
    char fichier[FICHIER_MAX];
    static detail_types_t avant;
    avant = *type_detail();
    VERIFIER(carte_enregistrer(son(), fichier), "pas enregistrée");
    phrase_effacer();
    VERIFIER(phrase_yours_vide(), "CLEAR");
    vider();
    phrase_lancer();
    blocs(200);
    VERIFIER(nb_trace == 0, "effacée, rien ne joue");
    phrase_arreter();
    son_t s;
    VERIFIER(carte_charger(fichier, &s), "pas rouverte");
    son_charger(&s, "Take 1 loaded");
    VERIFIER(!memcmp(type_detail()->phrase, avant.phrase, sizeof(avant.phrase)) && son_valeur(R_PLAY_PHRASE) == PHRASE_YOURS, "pas la même");
    vider();
    phrase_lancer();
    blocs(bloc_du_pas(32, 124) - 2);
    verifier_phrase(0);
    // GRID se change après coup : à Off, comme jouée (à l'impulsion près : cinq blocs).
    phrase_arreter();
    son_regler(R_PLAY_GRID, GRILLE_LIBRE);
    vider();
    phrase_lancer();
    blocs(bloc_du_pas(32, 124) - 2);
    VERIFIER(abs(partie(1)->bloc - bloc_du_pas(3, 124) - 20) <= 7, "sans GRID, la note 1 au bloc %d", partie(1)->bloc);
    phrase_arreter();

    banc_titre("YOURS : une touche tenue pendant que la phrase joue la même note ; arrêtée en pleine prise ; refusée");
    son_regler(R_PLAY_GRID, GRILLE_16);
    phrase_lancer();
    blocs(5);
    clavier_poser(54, 90);
    phrase_arreter();
    VERIFIER(tenues[54] && nb_tenues() == 1, "la touche tient encore la sienne");
    clavier_lever();
    VERIFIER(nb_tenues() == 0, "et la lâche");
    phrase_enregistrer();
    blocs(40);
    clavier_poser(60, 90);
    blocs(300);
    phrase_arreter();
    clavier_lever();
    blocs(2);
    VERIFIER(!phrase_yours_vide() && yours_etat() == YOURS_ARRET && nb_tenues() == 0, "ce qui a été joué reste");
    labo_muet(true);
    VERIFIER(!phrase_enregistrer() && !phrase_joue(), "RECORD pendant que le Lab se tait");
    labo_muet(false);
    blocs(2);
    // Un fichier abîmé : la phrase se borne.
    memset(type_detail_ecrire()->phrase, 0xFF, DETAIL_PHRASE);
    phrase_note_t n[PHRASE_NOTES_MAX];
    int nb = phrase_notes(n, PHRASE_NOTES_MAX);
    phrase_lancer();
    blocs(3000);
    VERIFIER(nb <= PHRASE_NOTES_MAX && nb_tenues() <= 1, "abîmée : %d notes", nb);
    phrase_arreter();
}

static void ecrire_projet(const char *nom, const projet_t *p)
{
    char chemin[128];
    mkdir(FAUX_CARTE_RACINE "/takotakt", 0777);
    mkdir(FAUX_CARTE_RACINE "/takotakt/projets", 0777);
    snprintf(chemin, sizeof(chemin), FAUX_CARTE_RACINE "/takotakt/projets/%s.sds", nom);
    FILE *f = fopen(chemin, "wb");
    VERIFIER(f != NULL, "le projet ne s'écrit pas");
    if (!f)
        return;
    fwrite(p, 1, sizeof(*p), f);
    fclose(f);
}

static void essai_track(void)
{
    banc_titre("TRACK : START relit la piste du projet et la joue ; le fichier n'a pas changé");
    demarrer();
    garder_note();
    static projet_t p, apres;
    projet_defaut(&p);
    ecrire_projet("demo", &p);
    son_regler(R_PLAY_PHRASE, PHRASE_TRACK);
    vider();
    phrase_lancer();
    blocs(500);
    VERIFIER(nb_trace == 0 && !phrase_piste_projet()[0], "sans projet, rien");
    phrase_arreter();
    snprintf(type_detail_ecrire()->projet, DETAIL_PROJET, "demo");
    son_regler(R_PLAY_TEMPO, 150);
    for (int piste = 0; piste < NB_PISTES; piste++)
    {
        son_regler(R_PLAY_TRACK, piste);
        track_t t;
        track_prendre(&t, &p, piste);
        vider();
        phrase_lancer();
        VERIFIER(!strcmp(phrase_piste_projet(), p.nom) && phrase_piste_tempo() == p.tempo, "« %s »", phrase_piste_projet());
        phrase_note_t vues[PHRASE_NOTES_MAX];
        const int nb = phrase_notes(vues, PHRASE_NOTES_MAX);
        blocs(bloc_du_pas(8.2, 150));
        // Celles des huit premiers pas, contre ce que rend track_notes (sans swing ni chance).
        int voulues = 0;
        for (int i = 0; i < nb; i++)
            if (vues[i].debut < 8 * PHRASE_NOIRE / 4)
            {
                voulues++;
                bool la = false;
                for (int k = 0; k < nb_trace && !la; k++)
                    la = trace[k].quoi == ESPION_ON && trace[k].note == vues[i].note
                         && abs(trace[k].bloc - bloc_du_pas(vues[i].debut / 24.0, 150)) <= bloc_du_pas(0.6, 150);
                VERIFIER(la || p.pistes[piste].pas[vues[i].debut / 24 % p.pistes[piste].longueur].prob < 100, "piste %d : la note %d à %d manque",
                         piste, vues[i].note, vues[i].debut);
            }
        VERIFIER(nb_parties() <= voulues + 6, "piste %d : %d notes, %d au dessin", piste, nb_parties(), voulues);
        VERIFIER(phrase_place() >= 0 && abs(phrase_place() - (int)(8.2 * 24)) <= 14, "piste %d : la tête à %d", piste, phrase_place());
        phrase_arreter();
        VERIFIER(nb_tenues() == 0, "arrêtée : %d notes", nb_tenues());
    }
    VERIFIER(carte_projet("demo", &apres) && !memcmp(&apres, &p, sizeof(p)), "le projet a changé");
    // Récrit entre-temps par TakoTakt DS : START joue le neuf.
    p.tempo = 77;
    ecrire_projet("demo", &p);
    phrase_lancer();
    VERIFIER(phrase_piste_tempo() == 77, "récrit : %d", phrase_piste_tempo());
    phrase_arreter();

    banc_titre("TRACK : une autre piste choisie en jouant se lit sans perdre la place");
    son_regler(R_PLAY_TRACK, PISTE_BASSE);
    phrase_lancer();
    blocs(bloc_du_pas(20, 150));
    const int place = phrase_place();
    son_regler(R_PLAY_TRACK, PISTE_ARPEGE);
    phrase_piste_ouvrir();
    blocs(1);
    VERIFIER(abs(phrase_place() - place) <= 1, "de %d à %d", place, phrase_place());
    son_regler(R_PLAY_TRACK, PISTE_BASSE);
    son_regler(R_PLAY_OCTAVE, 3);
    phrase_piste_ouvrir();
    phrase_note_t a[PHRASE_NOTES_MAX], b[PHRASE_NOTES_MAX];
    int na = phrase_notes(a, PHRASE_NOTES_MAX);
    son_regler(R_PLAY_OCTAVE, 4);
    int nb = phrase_notes(b, PHRASE_NOTES_MAX);
    VERIFIER(na > 0 && na == nb && b[0].note == a[0].note + 12, "OCTAVE 4 : une octave de plus que la piste");
    phrase_arreter();
}

// La crête de « n » blocs.
static int crete_de(int n)
{
    int c = 0;
    for (; n > 0; n--)
    {
        blocs(1);
        c = crete > c ? crete : c;
    }
    return c;
}

static void essai_drone(void)
{
    banc_titre("DRONE : l'accord entre en fondu, reste tenu, et le reste du Lab garde son niveau");
    demarrer();
    son_t s;
    son_init(&s);
    son_ecrire(&s, P_AA, 0);
    son_ecrire(&s, P_AR, 90);           // une longue relâche
    son_charger(&s, "INIT");
    son_regler(R_PLAY_PHRASE, PHRASE_DRONE);
    son_regler(R_PLAY_OCTAVE, 2);
    son_regler(R_PLAY_HOLD, 1);
    son_regler(R_PLAY_FADE, 0);
    vider();
    phrase_lancer();
    blocs(50);
    // Fa dièse mineur 9, de Fa#1 : la planche et sa neuvième.
    VERIFIER(nb_tenues() == 5 && tenues[42] && tenues[49] && tenues[54] && tenues[57] && tenues[68], "%d notes", nb_tenues());
    const int plein = crete_de(400);
    phrase_arreter();
    labo_silence();
    blocs(50);
    son_regler(R_PLAY_FADE, 20);
    phrase_lancer();
    const int debut = crete_de(30), quart = crete_de(500), moitie = crete_de(500);
    blocs(1200);
    const int fin = crete_de(400);
    VERIFIER(debut < plein / 50 && quart < plein / 5 && moitie > quart && moitie < plein * 2 / 3 && fin > plein * 3 / 4 && fin < plein * 5 / 4,
             "crêtes : %d, %d, %d, %d ; sans fondu %d", debut, quart, moitie, fin, plein);
    VERIFIER(nb_tenues() == 5 && phrase_place() > 0, "tenu : %d notes", nb_tenues());
    int de, a;
    phrase_gain(&de, &a);
    VERIFIER(de == PHRASE_GAIN_UN && a == PHRASE_GAIN_UN, "le fondu fini : %d, %d", de, a);

    banc_titre("DRONE : arrêté en plein fondu, sa relâche ne remonte pas ; une touche a tout son niveau");
    phrase_arreter();
    labo_silence();
    blocs(50);
    phrase_lancer();
    blocs(700);
    const int avant = crete_de(60);
    phrase_arreter();
    VERIFIER(nb_tenues() == 0, "arrêté : %d notes", nb_tenues());
    const int queue = crete_de(600);
    VERIFIER(queue > 0 && queue <= avant * 5 / 4, "la relâche monte de %d à %d", avant, queue);
    son_regler(R_PLAY_HOLD, 0);
    clavier_poser(60, 100);
    blocs(40);
    phrase_gain(&de, &a);
    VERIFIER(a == PHRASE_GAIN_UN, "une touche : le gain est à %d", a);
    clavier_lever();
    labo_silence();

    banc_titre("DRONE : relancé sur sa relâche, le gain ne saute pas ; HOLD éteint, l'accord respire");
    son_regler(R_PLAY_HOLD, 1);
    son_regler(R_PLAY_FADE, 5);
    phrase_lancer();
    blocs(1200);
    phrase_arreter();
    blocs(10);
    phrase_lancer();
    int bout = PHRASE_GAIN_UN;
    for (int i = 0; i < 800; i++)
    {
        blocs(1);
        phrase_gain(&de, &a);
        VERIFIER(de == bout, "bloc %d : le gain saute de %d à %d", i, bout, de);
        bout = a;
    }
    son_regler(R_PLAY_HOLD, 0);
    son_regler(R_PLAY_TEMPO, 240);
    phrase_note_t n[PHRASE_NOTES_MAX];
    int nb = phrase_notes(n, PHRASE_NOTES_MAX);
    VERIFIER(nb == 5 && n[0].fin == 3 * PHRASE_MESURE, "au dessin, trois mesures");
    bool tu = false, rentre = false;
    for (int i = 0; i < 8000; i++)
    {
        blocs(1);
        tu = tu || !nb_tenues();
        rentre = rentre || (tu && nb_tenues() == 5);
    }
    VERIFIER(tu && rentre, "il se tait (%d) et rentre (%d)", tu, rentre);
    phrase_arreter();
}

static void essai_passage(void)
{
    banc_titre("d'une phrase à l'autre en jouant : les notes de l'une ne restent pas sous l'autre");
    demarrer();
    garder_note();
    beat_poser((beat_yours_t *)type_detail_ecrire()->motif, 0, 0, FORCE_FORT);
    phrase_lancer();
    for (int tour = 0; tour < 60; tour++)
    {
        son_regler(R_PLAY_PHRASE, tour * 7 % NB_PHRASES_TYPES);
        if (tour % 9 == 4)
            type_changer(tour % 2 ? TYPE_KIT : TYPE_LOOP);
        if (tour % 9 == 7)
            type_changer(TYPE_NOTE);
        blocs(37 + tour);
        VERIFIER(phrase_joue(), "tour %d : arrêtée", tour);
        phrase_note_t n[PHRASE_NOTES_MAX];
        VERIFIER(phrase_notes(n, PHRASE_NOTES_MAX) <= PHRASE_NOTES_MAX && phrase_place() < phrase_longueur(), "tour %d : la page", tour);
    }
    phrase_arreter();
    VERIFIER(nb_tenues() == 0 && !beat_joue() && !boucle_joue() && !yours_joue() && !track_joue() && !drone_joue(), "tout est arrêté");
    vider();
    blocs(2000);
    VERIFIER(nb_trace == 0, "%d notes après l'arrêt", nb_trace);
}

int main(void)
{
    synthe_espion = espion;
    essai_kit();
    essai_boucle();
    essai_yours();
    essai_track();
    essai_drone();
    essai_passage();
    synthe_espion = NULL;
    return banc_bilan("phrase_types");
}
