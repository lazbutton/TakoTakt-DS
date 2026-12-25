// TakoTakt Lab : les mots d'un TALK, et la note qu'on leur donne (fiche T18). Planche :
// Talk-Page.
//
// La prise et ses syllabes ; en tirets l'intonation qu'elle avait, en blanc la note qu'on
// lui donne (FLATTEN). Toucher une syllabe la fait entendre tant que le stylet est posé, et
// la prochaine note dira celle d'après.
//
// CUTS à Hand : un carré par coupe. Le tirer la déplace ; toucher l'onde ailleurs en pose
// une ; tirée hors du graphe, elle s'en va. Les coupes sont des réglages, que l'historique
// défait (modele/parole.h).
//
// Sur la DS, la page dit une fois ce qu'elle joue : la prise, comme une note.

#include <string.h>

#include <nds.h>

#include "modele/historique.h"
#include "modele/parole.h"
#include "modele/prise_cuite.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/vues/parole.h"

// Les cases de la planche, dans leur ordre.
static const int16_t CASES[] =
{
    R_TYPE, R_TALK_FLATTEN, R_TALK_FORMANT, R_TALK_ADVANCE,
    R_TALK_SPEED, R_TALK_GLIDE, R_TALK_BREATH, R_TALK_CUTS,
};
enum { CASE_FLATTEN = 1, CASE_FORMANT, CASE_ADVANCE, CASE_SPEED, CASE_GLIDE, CASE_BREATH, CASE_CUTS };

enum { SURFACE_ONDE };
#define ZONE_H (CASES_Y - 2 - PAGE_Y)
#define NUMEROS_Y 89
#define CARRES_Y (GRAPHE_Y + 64)
#define CADENCE 4                   // une image sur quatre
#define PATIENCE 20                 // les images avant de caler ROOT : la case TYPE ne fait peut-être que passer

static struct
{
    parole_dessin_t d;
    int images;
    bool main;                      // CUTS à Hand : les carrés
    uint8_t places[PAROLE_MAX];     // les coupes qui jouent
    int nb;
    bool faite;                     // sur la DS : la phrase à plat d'un iPhone
    int attente;
    uint32_t calee;                 // la prise dont ROOT a été calé, une fois
    bool dit;
    int note;                       // celle que le stylet fait entendre, −1
    // La coupe qu'on tire : les autres, et si elle est encore là.
    uint8_t autres[PAROLE_MAX];
    int nb_autres;
    int rang;                       // la sienne parmi elles
    bool tire;
    int depart;                     // la place qu'elle avait
} U = { .note = -1 };

// ---------------------------------------------------------------------------
// Relever

static void relever(void)
{
    parole_relever(&U.d, false);
    U.main = son_valeur(R_TALK_CUTS) == PAROLE_HAND;
    U.nb = parole_places(U.places);
    int type;
    U.faite = prise_faite(NULL, &type) && type == TYPE_TALK;
}

// ROOT sur la voix quand le Lab ne l'avait pas entendue, une seule fois par prise : revenir
// en arrière dans l'historique ne le recale pas.
static void caler(void)
{
    if (!parole_jouee() || historique_ecoute_depart() || son_geste_en_cours() || k_stylet())
        return;
    uint32_t nb, h = 1;
    prise_gardee(&nb);
    h = sig(h, nb);
    for (int i = 0; i < PRISE_TRAITS; i++)
        h = sig(h, prise_traits()[i]);
    if (h == U.calee || ++U.attente < PATIENCE)
        return;
    U.calee = h;
    parole_caler();
}

// La colonne d'une place, et l'inverse.
static int colonne_de(int place)
{
    const parole_t *p = parole_lire();
    const uint32_t nb = son()->prise_trames;
    if (!nb)
        return 0;
    const uint64_t trame = p->debut + (uint64_t)(p->fin - p->debut) * (unsigned)place / PAROLE_PLACES;
    return borner((int)((trame * GRAPHE_L + nb / 2) / nb), 0, GRAPHE_L - 1);
}

static int place_sous(int x)
{
    const parole_t *p = parole_lire();
    const int64_t trame = (int64_t)(x - GRAPHE_X) * son()->prise_trames / GRAPHE_L - p->debut, l = p->fin - p->debut;
    return l > 0 ? borner((int)((trame * PAROLE_PLACES + l / 2) / l), 0, PAROLE_PLACES - 1) : 0;
}

// ---------------------------------------------------------------------------
// Le dessin

static void dessiner(void)
{
    const bool forte = labo_est_forte(), main_ = U.main && U.d.nb;
    uint32_t g = sig(sig(sig(1, U.d.signature), (uint32_t)main_), (uint32_t)(forte * 2 + U.faite));
    for (int k = 0; main_ && k < U.nb; k++)
        g = sig(g, (uint32_t)(U.places[k] * 2 + k_tenu(CIBLE_POIGNEE, k)));
    g = sig(g, page_focus() == CASE_CUTS);
    if (k_zone(K_CLE(1), g))
    {
        // (La planche : l'onde de 24 à 58, l'intonation de 3 à 21. Sans intonation, une
        // ligne pour dire ce que joue la DS.)
        const parole_place_t place = { GRAPHE_X, GRAPHE_Y, forte ? 0 : 14, 60, 41, 17, 3, 18 };
        const decoupe_t d = d_clip_lire();
        d_clip_et(0, PAGE_Y, LARGEUR, ZONE_H);
        k_effacer(0, PAGE_Y, LARGEUR, ZONE_H);
        for (int x = 0; x < GRAPHE_L; x += 48)
        {
            parole_tracer(&U.d, &place, x, x + 48);
            k_souffler();
        }
        if (!forte && U.d.nb)
            k_texte_centre(GRAPHE_X, GRAPHE_Y + 1, GRAPHE_L, F_CAP, K_SECOND,
                           U.faite ? "THE DS PLAYS IT FLAT, AS ONE NOTE" : "THE DS PLAYS THE TAKE AS ONE NOTE");
        parole_numeros(&U.d, GRAPHE_X, NUMEROS_Y, main_ ? 6 : 3);
        for (int k = 0; main_ && k < U.nb; k++)
            k_poignee(k, GRAPHE_X + colonne_de(U.places[k]), CARRES_Y, page_focus() == CASE_CUTS);
        d_clip_remettre(d);
    }
    if (!U.d.nb)
        return;
    k_cible(CIBLE_SURFACE, SURFACE_ONDE, GRAPHE_X, GRAPHE_Y, GRAPHE_L, ZONE_H - (GRAPHE_Y - PAGE_Y));
    for (int k = 0; main_ && k < U.nb; k++)
        k_poignee_cible(k, GRAPHE_X + colonne_de(U.places[k]), CARRES_Y);
}

// ---------------------------------------------------------------------------
// L'écran du haut

static void dire_case(int id, const char *un, const char *deux, const char *trois)
{
    char v[TEXTE_VALEUR], u[TEXTE_UNITE];
    reglage_texte(id, son_valeur(id), v, u);
    haut_dire(reglage_titre(id), v, u, un, deux, trois, -1);
}

static void dire(void)
{
    const int focus = page_focus(), avance = son_valeur(R_TALK_ADVANCE);
    const bool repos = !k_stylet() && !(keysHeld() & KEY_A), forte = labo_est_forte();
    bool dit = true;
    if (!repos)
        dit = false;
    else if (!forte && focus >= CASE_FLATTEN && focus <= CASE_BREATH && focus != CASE_GLIDE)
        dire_case(CASES[focus], "Only on the iPhone. The", "DS plays the words as", "one note, faster higher.");
    else if (focus == CASE_ADVANCE && avance == PAROLE_STEP)
        dire_case(R_TALK_ADVANCE, "Each note you play says", "the next syllable. Run:", "the phrase keeps going.");
    else if (focus == CASE_ADVANCE && avance == PAROLE_RUN)
        dire_case(R_TALK_ADVANCE, "The phrase keeps going", "while you play, whatever", "the notes.");
    else if (focus == CASE_ADVANCE && avance == PAROLE_HOLD)
        dire_case(R_TALK_ADVANCE, "Each note says the next", "syllable, and holds its", "vowel with the key.");
    else if (focus == CASE_CUTS && U.main)
        dire_case(R_TALK_CUTS, "Drag a square. Touch the", "take: one more cut. Off", "the graph: one less.");
    else
        dit = false;
    if (!dit && U.dit)
        haut_taire();
    U.dit = dit;
}

// ---------------------------------------------------------------------------
// Les gestes

static void taire(void)
{
    if (U.note >= 0)
        labo_note_off(U.note);
    U.note = -1;
}

static void faire_entendre(int x)
{
    const parole_t *p = parole_lire();
    const uint32_t trame = (uint32_t)((uint64_t)borner(x - GRAPHE_X, 0, GRAPHE_L - 1) * son()->prise_trames / GRAPHE_L);
    int ou = 0;
    for (int k = 0; k < p->nb; k++)
        if (trame >= p->s[k].debut && trame < p->s[k].fin)
            ou = k;
    taire();
    jeu_talk_choisir(ou);
    U.note = p->note;
    labo_note_on(U.note, son_valeur(R_PLAY_VELOCITY));
}

// Les coupes, avec celle qu'on tient à cette place (entre ses voisines), ou sans (−1).
static void poser(int place)
{
    uint8_t v[PAROLE_MAX];
    const int bas = U.rang ? U.autres[U.rang - 1] + 1 : 0;
    const int haut = U.rang < U.nb_autres ? U.autres[U.rang] - 1 : PAROLE_PLACES - 1;
    int n = 0;
    for (int k = 0; k <= U.nb_autres; k++)
    {
        if (k == U.rang && place >= 0)
            v[n++] = (uint8_t)borner(place, bas, haut);
        if (k < U.nb_autres)
            v[n++] = U.autres[k];
    }
    parole_poser(v, n);
    relever();
}

static void prendre(int k)
{
    U.nb_autres = 0;
    for (int i = 0; i < U.nb; i++)
        if (i != k)
            U.autres[U.nb_autres++] = U.places[i];
    U.rang = k;
    U.depart = U.places[k];
    U.tire = true;
    page_focus_poser(CASE_CUTS);
}

// Une de plus ; faux : plus de place, là ou en tout.
static bool ajouter(int place)
{
    int k = 0;
    while (k < U.nb && U.places[k] < place)
        k++;
    if (U.nb == PAROLE_MAX || (k < U.nb && U.places[k] == place))
        return false;
    memcpy(U.autres, U.places, sizeof(U.autres));
    U.nb_autres = U.nb;
    U.rang = k;
    U.depart = place;
    U.tire = true;
    page_focus_poser(CASE_CUTS);
    poser(place);
    return true;
}

static void toucher(const stylet_t *s)
{
    const bool carre = s->genre == CIBLE_POIGNEE, onde = s->genre == CIBLE_SURFACE;
    if (s->phase == STYLET_LEVE)
    {
        taire();
        U.tire = false;
        return;
    }
    if (s->phase == STYLET_POSE)
    {
        if (carre && s->id < U.nb)
            prendre(s->id);
        else if (onde && U.main)
            ajouter(place_sous(s->x));
        else if (onde)
            faire_entendre(s->x);
        return;
    }
    if (!U.tire)
        return;
    // Hors du graphe, elle s'en va ; elle revient si le stylet y revient. (La dernière reste.)
    if ((s->y < PAGE_Y || s->y > CASES_Y + 8) && U.nb_autres)
        poser(-1);
    else
        poser(borner(U.depart + place_sous(s->x) - place_sous(s->x0), 0, PAROLE_PLACES - 1));
}

static void tache(void)
{
    caler();
    if (++U.images % CADENCE == 0 || k_stylet())
        relever();
    if (!feuille_ouverte())
        dire();
}

static void ouvrir(void)
{
    U.images = U.attente = 0;
    U.dit = U.tire = false;
    U.note = -1;
    relever();
}

static void fermer(void)
{
    taire();
    // On la quitte parce que le son n'est plus un TALK (la case TYPE).
    if (son()->source != SOURCE_PRISE || son_valeur(R_TYPE) != TYPE_TALK)
    {
        jeu_talk_quitter();
        parole_liberer();
    }
}

static const page_t PAGE_ =
{
    .nom = "synth_talk",
    .lieu = LIEU_SYNTH,
    .rang = 0,
    .rail = "TALK",
    .source = POUR(TYPE_TALK),
    .module = MODULE_OSC,
    .vue = "parole",
    .quoi = { "The words of a take, the", "note you give them, how", "they move on." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
};
PAGE(PAGE_)
