// TakoTakt Lab : le moteur.

#include <string.h>

#include "modele/phrase.h"
#include "modele/son.h"
#include "moteur/moteur.h"

// Les prises
//
// Ce que les autres fiches ajoutent au calcul se branche ici, et nulle part
// ailleurs. Chaque prise se reconnaît à ce que son fichier définit : le socle
// se compile sans lui, et le prend dès qu'il est là.
//
//  - la pile (L05, STACK) : synthe_pile du cœur, sous #if LABO (PILE_MAX) ;
//  - le lecteur de sample (L01) : synthe_sample du cœur, sous #if SAMPLES
//    (SAMPLE_ZONES_MAX) ; c'est L20 (la prise cuite) puis L23 (l'écoute du
//    sample rendu) qui lui donnent un sample, par labo_sample ;
//  - le mouvement (L05, MOTION) : moteur/mouvement.h ;
//  - les effets (L03, CHORUS, SPACE, TONE) : moteur/effets.h.
//
// Deux temps : prises_son (tout un son arrive) et prises_regler (un réglage
// change) règlent ; prises_avant et prises_apres entourent synthe_bloc.

#if defined(__has_include)
#if __has_include("moteur/mouvement.h")
#include "moteur/mouvement.h"
#define AVEC_MOUVEMENT 1
#endif
#if __has_include("moteur/effets.h")
#include "moteur/effets.h"
#define AVEC_EFFETS 1
#endif
#endif

#ifdef PILE_MAX
static void regler_pile(const son_t *s)
{
    if (!son_lire(s, R_STACK_ON))
    {
        synthe_pile(PISTE_LABO, NULL);
        return;
    }
    pile_t p =
    {
        .voix = (uint8_t)son_lire(s, R_STACK_VOICES),
        .ecart = (uint8_t)son_lire(s, R_STACK_DETUNE),
        .largeur = (uint8_t)son_lire(s, R_STACK_WIDTH),
        .derive = (uint8_t)son_lire(s, R_STACK_DRIFT),
        .grave = (uint8_t)son_lire(s, R_STACK_LOW_OCT),
        .aigu = (uint8_t)son_lire(s, R_STACK_HIGH_OCT),
        .phase = (uint8_t)son_lire(s, R_STACK_PHASE),
    };
    synthe_pile(PISTE_LABO, &p);
}
#endif

// PRISES_ICI : le mouvement (AVEC_MOUVEMENT) et les effets (AVEC_EFFETS) se
// branchent dans les quatre fonctions qui suivent.

static void prises_son(const son_t *s)
{
#ifdef PILE_MAX
    regler_pile(s);
#endif
    (void)s;
}

static void prises_regler(const son_t *s, int id)
{
#ifdef PILE_MAX
    if (reglage_module(id) == MODULE_STACK)
        regler_pile(s);
#endif
    (void)s;
    (void)id;
}

static void prises_avant(void)
{
}

static void prises_apres(int16_t *bloc)
{
    (void)bloc;
}

// L'écho du synthé : trois doubles croches au tempo de PLAY, comme un projet
// neuf de TakoTakt DS (son retour et son niveau aussi).
static void regler_echo(const son_t *s)
{
    int tempo = borner(son_lire(s, R_PLAY_TEMPO), 40, 240);
    // Une double croche : 15 / tempo secondes.
    synthe_echo((int)(3u * 15u * FREQ_ECH / (unsigned)tempo), 50, 70);
}

void labo_init(void)
{
    synthe_init();
    synthe_solo(true);
    synthe_processeur(PROC_NORMAL);
    synthe_volume(100);
    synthe_casque(CASQUE_STEREO);
}

void labo_son(const son_t *s)
{
    synthe_patch(PISTE_LABO, &s->patch);
    regler_echo(s);
    prises_son(s);
}

void labo_regler(const son_t *s, int id)
{
    if (id < NB_PARAMS)
        synthe_param(PISTE_LABO, id, s->patch.p[id]);
    else if (id == R_PLAY_TEMPO)
        regler_echo(s);
    prises_regler(s, id);
}

void labo_note_on(int note, int velocite)
{
    synthe_note_on(PISTE_LABO, borner(note, 0, 127), borner(velocite, 1, 127));
}

void labo_note_off(int note)
{
    synthe_note_off(PISTE_LABO, borner(note, 0, 127));
}

void labo_relacher(void)
{
    synthe_relacher_tout();
}

void labo_silence(void)
{
    synthe_silence();
}

static bool muet;

void labo_muet(bool m)
{
    if (m == muet)
        return;
    muet = m;
    if (m)
        synthe_silence();
}

bool labo_est_muet(void)
{
    return muet;
}

static int16_t ecoute[ECOUTE_TRAMES * 2];
static int ecoute_fin;
static int crete;
static uint32_t blocs;

void labo_bloc(int16_t *sortie)
{
    blocs++;
    if (muet)
    {
        memset(sortie, 0, BLOC * 2 * sizeof(int16_t));
    }
    else
    {
        phrase_bloc();
        prises_avant();
        synthe_bloc(sortie);
        prises_apres(sortie);
    }
    // L'écoute et le niveau, pour l'écran. (BLOC divise ECOUTE_TRAMES.)
    memcpy(ecoute + ecoute_fin * 2, sortie, BLOC * 2 * sizeof(int16_t));
    ecoute_fin = (ecoute_fin + BLOC) & (ECOUTE_TRAMES - 1);
    int c = crete;
    for (int i = 0; i < BLOC * 2; i++)
    {
        int v = sortie[i] < 0 ? -sortie[i] : sortie[i];
        if (v > c)
            c = v;
    }
    crete = c > 32767 ? 32767 : c;
}

_Static_assert(ECOUTE_TRAMES % BLOC == 0 && (ECOUTE_TRAMES & (ECOUTE_TRAMES - 1)) == 0, "l'anneau de l'écoute");

static int16_t bloc_reste[BLOC * 2];
static int nb_reste, pos_reste;
static uint32_t trames_sorties;

void labo_rendre(int16_t *sortie, int trames)
{
    while (trames > 0)
    {
        if (nb_reste == 0)
        {
            labo_bloc(bloc_reste);
            nb_reste = BLOC;
            pos_reste = 0;
        }
        int k = trames < nb_reste ? trames : nb_reste;
        memcpy(sortie, bloc_reste + pos_reste * 2, (size_t)k * 4);
        sortie += 2 * k;
        trames -= k;
        nb_reste -= k;
        pos_reste += k;
        trames_sorties += (uint32_t)k;
    }
}

uint32_t labo_trames_sorties(void)
{
    return trames_sorties;
}

uint32_t labo_blocs(void)
{
    return blocs;
}

int labo_niveau(void)
{
    int c = crete;
    crete = 0;
    return c;
}

const int16_t *labo_ecoute(int *fin)
{
    if (fin)
        *fin = ecoute_fin;
    return ecoute;
}

int labo_voix(void)
{
    return synthe_voix_actives();
}
