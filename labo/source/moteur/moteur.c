// TakoTakt Lab : le moteur.

#include <string.h>

#include "coeur/synthe_interne.h"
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
//
// La table des réglages parle déjà leur langue : mêmes choix dans le même
// ordre, mêmes unités (les lois de modele/son.h). Un réglage ou un choix
// ajouté d'un côté s'ajoute de l'autre.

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

// Le rendu en sample a pris le synthé et les effets (labo_rendu_prendre), et la
// boucle qu'il leur donne, en blocs (0 : celle du son).
static bool en_rendu;
static int blocs_rendu;

// La boucle du sample à venir (EXPORT › LOOP), en blocs : ce qui tourne
// (MOTION, CHORUS) y fait des tours entiers, en direct comme au rendu.
#if defined(AVEC_MOUVEMENT) || defined(AVEC_EFFETS)
static int blocs_boucle(const son_t *s)
{
    if (blocs_rendu)
        return blocs_rendu;
    return (int)(TRAMES_MS(loi_boucle_ms(son_lire(s, R_EXPORT_LOOP))) / BLOC);
}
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

#ifdef AVEC_MOUVEMENT
// Les choix de la table sont dans l'ordre de mouvement.h (VERS_…, ALLURE_…,
// MOUVEMENT_TOURS).
static void regler_mouvement(const son_t *s)
{
    if (!son_lire(s, R_MOTION_ON))
    {
        mouvement_regler(NULL, blocs_boucle(s));
        return;
    }
    mouvement_t m[NB_MOUVEMENTS];
    for (int k = 0; k < NB_MOUVEMENTS; k++)
    {
        int r = k ? R_MOTION_2_TO : R_MOTION_1_TO;
        m[k].vers = (uint8_t)son_lire(s, r);
        m[k].allure = (uint8_t)son_lire(s, r + 1);
        m[k].tours = (uint8_t)son_lire(s, r + 2);
        m[k].profondeur = (uint8_t)son_lire(s, r + 3);
    }
    mouvement_regler(m, blocs_boucle(s));
}
#endif

#ifdef AVEC_EFFETS
// 91 Ko : en statique, jamais sur la pile.
static effets_t E;
static uint16_t gain_auto = TONE_GAIN_UN;

// Les choix de la table sont dans l'ordre d'effets.h (CHORUS_…, SPACE_…,
// TONE_…) ; ses unités sont celles des lois de modele/son.h.
static void effets_du_son(const son_t *s, effets_reglages_t *r)
{
    *r = (effets_reglages_t)
    {
        .chorus =
        {
            .marche = (uint8_t)son_lire(s, R_CHORUS_ON),
            .type = (uint8_t)son_lire(s, R_CHORUS_TYPE),
            .profondeur = (uint8_t)son_lire(s, R_CHORUS_DEPTH),
            .largeur = (uint8_t)son_lire(s, R_CHORUS_WIDTH),
            .mix = (uint8_t)son_lire(s, R_CHORUS_MIX),
            .vitesse = (uint16_t)loi_chorus_chz(son_lire(s, R_CHORUS_RATE)),
        },
        .space =
        {
            .marche = (uint8_t)son_lire(s, R_SPACE_ON),
            .type = (uint8_t)son_lire(s, R_SPACE_TYPE),
            .taille = (uint8_t)son_lire(s, R_SPACE_SIZE),
            .amorti = (uint8_t)son_lire(s, R_SPACE_DAMP),
            .avance = (uint8_t)son_lire(s, R_SPACE_PRE),
            .mix = (uint8_t)son_lire(s, R_SPACE_MIX),
            .duree = (uint16_t)loi_decay_ms(son_lire(s, R_SPACE_DECAY)),
        },
        .tone =
        {
            .marche = (uint8_t)son_lire(s, R_TONE_ON),
            .grave = (int8_t)son_lire(s, R_TONE_LOW),
            .milieu = (int8_t)son_lire(s, R_TONE_MID),
            .aigu = (int8_t)son_lire(s, R_TONE_HIGH),
            .grain = (uint8_t)son_lire(s, R_TONE_DRIVE),
            .niveau = (uint8_t)son_lire(s, R_TONE_LEVEL),
            .milieu_hz = (uint16_t)loi_milieu_hz(son_lire(s, R_TONE_MID_AT)),
            .gain_auto = gain_auto,
        },
    };
}

static void regler_effets(const son_t *s)
{
    effets_reglages_t r;
    effets_du_son(s, &r);
    effets_regler(&E, &r);
}
#endif

static void prises_init(void)
{
#ifdef AVEC_EFFETS
    effets_init(&E);
    gain_auto = TONE_GAIN_UN;
#endif
}

static void prises_son(const son_t *s)
{
#ifdef SAMPLE_ZONES_MAX
    // Des oscillateurs : plus de sample. Une prise : à qui la cuit de le donner.
    if (s->source == SOURCE_OSC)
        synthe_sample(PISTE_LABO, NULL);
#endif
    if (s->source == SOURCE_PRISE && labo_cuire)
        labo_cuire(s, R_AUCUN);
#ifdef PILE_MAX
    regler_pile(s);
#endif
#ifdef AVEC_MOUVEMENT
    regler_mouvement(s);
#endif
#ifdef AVEC_EFFETS
    regler_effets(s);
    effets_boucle(&E, (uint32_t)blocs_boucle(s) * BLOC);
#endif
    (void)s;
}

static void prises_regler(const son_t *s, int id)
{
    int module = reglage_module(id);
    if (s->source == SOURCE_PRISE && labo_cuire && id >= R_REC_START && id <= R_REC_XFADE)
        labo_cuire(s, id);
#ifdef PILE_MAX
    if (module == MODULE_STACK)
        regler_pile(s);
#endif
#ifdef AVEC_MOUVEMENT
    if (module == MODULE_MOTION || id == R_EXPORT_LOOP)
        regler_mouvement(s);
#endif
#ifdef AVEC_EFFETS
    if (module >= MODULE_CHORUS && module <= MODULE_TONE)
        regler_effets(s);
    if (id == R_EXPORT_LOOP)
        effets_boucle(&E, (uint32_t)blocs_boucle(s) * BLOC);
#endif
    (void)module;
}

// Avant synthe_bloc : ce qui écarte le son pour ce bloc.
static void prises_avant(void)
{
#ifdef AVEC_MOUVEMENT
    mouvement_bloc(PISTE_LABO);
#endif
}

// Après : ce qui passe sur le bloc, même en silence (la queue d'un écho).
static void prises_apres(int16_t *bloc)
{
#ifdef AVEC_EFFETS
    effets_bloc(&E, bloc);
#endif
    (void)bloc;
}

// Le Lab se tait : ce qui garde du son en mémoire le vide.
static void prises_vider(void)
{
#ifdef AVEC_EFFETS
    effets_vider(&E);
#endif
}

void (*labo_cuire)(const son_t *s, int id);

#ifdef SAMPLE_ZONES_MAX
bool labo_sample(const sample_t *sample)
{
    return synthe_sample(PISTE_LABO, sample);
}
#endif

void labo_gain_auto(int gain)
{
#ifdef AVEC_EFFETS
    gain_auto = (uint16_t)borner(gain, 0, 8 * TONE_GAIN_UN - 1);
    if (!en_rendu)
        regler_effets(son());
#endif
    (void)gain;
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
    // Les oscillateurs de la DS, en direct comme au rendu (un sample est le son
    // qu'on a réglé, pas un autre calcul plus fin), et pas plus de voix au départ que TakoTakt DS : le garde-fou en donne
    // ensuite ce qui tient.
    synthe_processeur(PROC_NORMAL);
    synthe_limiter_voix(VOIX_DIRECT);
    synthe_volume(100);
    synthe_casque(CASQUE_STEREO);
    prises_init();
}

// Pendant un rendu, rien de tout cela ne touche au synthé : il reprendra le son
// en cours à la fin (labo_rendu_rendre).
void labo_son(const son_t *s)
{
    if (en_rendu)
        return;
    synthe_patch(PISTE_LABO, &s->patch);
    regler_echo(s);
    prises_son(s);
}

void labo_regler(const son_t *s, int id)
{
    if (en_rendu)
        return;
    if (id < NB_PARAMS)
        synthe_param(PISTE_LABO, id, s->patch.p[id]);
    else if (id == R_PLAY_TEMPO)
        regler_echo(s);
    prises_regler(s, id);
}

void labo_note_on(int note, int velocite)
{
    if (!en_rendu)
        synthe_note_on(PISTE_LABO, borner(note, 0, 127), borner(velocite, 1, 127));
}

void labo_note_off(int note)
{
    if (!en_rendu)
        synthe_note_off(PISTE_LABO, borner(note, 0, 127));
}

void labo_relacher(void)
{
    if (!en_rendu)
        synthe_relacher_tout();
}

void labo_silence(void)
{
    if (!en_rendu)
        synthe_silence();
}

static bool muet;

void labo_muet(bool m)
{
    if (m == muet)
        return;
    muet = m;
    if (m && !en_rendu)
    {
        synthe_silence();
        prises_vider();
    }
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
    if (muet || en_rendu)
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

// Le rendu en sample (rendu_sample.c)

static int voix_du_direct;

void labo_rendu_prendre(const son_t *s)
{
    if (!en_rendu)
        voix_du_direct = synthe_voix_permises();
    en_rendu = true;
    synthe_silence();
    synthe_patch(PISTE_LABO, &s->patch);
    prises_son(s);
}

void labo_rendu_rendre(void)
{
    if (!en_rendu)
        return;
    synthe_boucle(0, NULL);
    synthe_silence();
    en_rendu = false;
    blocs_rendu = 0;
    synthe_limiter_voix(voix_du_direct);
    labo_son(son());
    prises_vider();
}

void labo_rendu_note(const son_t *s, int blocs, int note, int velocite)
{
    synthe_boucle(0, NULL);
    synthe_silence();
    blocs_rendu = blocs;

    // Le hasard et le LFO repartent d'où ils partaient : un son se rend deux
    // fois pareil, à l'octet. Le LFO part de son milieu, en montant.
    piste_synthe_t *ps = &S.pistes[PISTE_LABO];
    static const uint32_t MILIEU[] = { [LFO_TRIANGLE] = 0xC0000000u, [LFO_SCIE] = 0x80000000u, [LFO_SINUS] = 0 };
    ps->lfo_phase = MILIEU[borner(s->patch.p[P_LFO_FORME], 0, LFO_SINUS)];
    ps->lfo = ps->lfo_tenu = 0;
    ps->lfo_hasard = 0xC0FFEEu;
    ps->derniere = -1;
    S.horloge = 0;
    for (int i = 0; i < VOIX_MAX; i++)
        S.voix[i].bruit = 0x12345u + (uint32_t)i * 7919u;

    // Tout est arrivé à la première trame : ce que MOTION écarte du premier
    // bloc est là quand le patch et la pile se posent, d'un coup.
#ifdef AVEC_MOUVEMENT
    regler_mouvement(s);
    mouvement_placer(0);
    mouvement_bloc(PISTE_LABO);
    mouvement_placer(0);
#endif
    synthe_patch(PISTE_LABO, &s->patch);
#ifdef PILE_MAX
    synthe_pile(PISTE_LABO, NULL);
    regler_pile(s);
#endif
#ifdef AVEC_EFFETS
    regler_effets(s);
    effets_boucle(&E, (uint32_t)blocs_boucle(s) * BLOC);
#endif
    prises_vider();
    synthe_limiter_voix(NB_VOIX_MAX);
    synthe_note_on(PISTE_LABO, borner(note, 0, 127), borner(velocite, 1, 127));
}

void labo_rendu_fermer(int blocs)
{
#ifdef AVEC_MOUVEMENT
    synthe_boucle(blocs, mouvement_hauteur);
#else
    synthe_boucle(blocs, NULL);
#endif
}

void labo_rendu_bloc(int16_t *bloc)
{
    // Toutes les voix : le garde-fou du processeur, que le flux appelle encore,
    // n'a rien à garder ici.
    synthe_limiter_voix(NB_VOIX_MAX);
    prises_avant();
    synthe_bloc(bloc);
    prises_apres(bloc);
}

uint32_t labo_rendu_memoire(const son_t *s)
{
#ifdef AVEC_EFFETS
    effets_reglages_t r;
    effets_du_son(s, &r);
    return effets_memoire(&r);
#else
    (void)s;
    return 0;
#endif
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
