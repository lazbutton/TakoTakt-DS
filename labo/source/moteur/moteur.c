// TakoTakt Lab : le moteur.

#include <stddef.h>
#include <string.h>

#include "coeur/synthe_interne.h"
#include "modele/cuire_loop.h"
#include "modele/historique.h"
#include "modele/phrase.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/bande.h"
#include "moteur/jeu.h"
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
//  - les effets (L03, CHORUS, SPACE, TONE) : moteur/effets.h ;
//  - le nuage (E15, GRAIN) : moteur/nuage.h, qui doit définir ceci, et rien de
//    moins (le socle se compile sans lui, et ne se compile plus avec un autre) :
//
//      typedef struct { uint8_t marche, taille, densite, dispersion, intervalle,
//                       largeur, gel, retour, melange; } nuage_reglages_t;
//      void nuage_init(void);                          une fois, au démarrage
//      void nuage_regler(const nuage_reglages_t *r);   à chaque réglage de GRAIN (les valeurs de la table,
//                                                      telles quelles) ; à lui de les faire glisser
//      void nuage_bloc(int16_t *bloc);                 BLOC trames stéréo, sur place, après le synthé et
//                                                      avant CHORUS, SPACE et TONE ; éteint et vide : rien
//      void nuage_vider(void);                         le Lab se tait, ou une note du rendu commence :
//                                                      l'anneau vide, le hasard reposé à sa graine
//      uint32_t nuage_memoire(const nuage_reglages_t *r);   les trames après lesquelles il a oublié
//                                                      ce qui précède (0 : éteint)
//
//    Le micro dans le nuage (micro_ecouter) n'est pas une prise : c'est la page
//    de GRAIN qui le donne à nuage.h, par une entrée à lui.
//  - les types de sampling (PLAN-TYPES.md, fiche T00) : moteur/jeu.h. Une note
//    qui part, qui finit, et chaque bloc passent d'abord par le jeu du type du
//    son (jeu_<type>_note, _fin, _bloc) ; leur nuage, par son_nuage.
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
#if __has_include("moteur/nuage.h")
#include "moteur/nuage.h"
#define AVEC_NUAGE 1
#endif
#endif

// Le rendu en sample a pris le synthé et les effets (labo_rendu_prendre), et la
// boucle qu'il leur donne, en blocs (0 : celle du son).
static bool en_rendu;
static int blocs_rendu;
// Le Lab se tait (labo_muet).
static bool muet;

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

#ifdef AVEC_NUAGE
// Les valeurs de la table, telles quelles : à nuage.h d'en faire des durées.
static void nuage_du_son(const son_t *s, nuage_reglages_t *r)
{
    *r = (nuage_reglages_t)
    {
        .marche = (uint8_t)son_lire(s, R_GRAIN_ON),
        .taille = (uint8_t)son_lire(s, R_GRAIN_SIZE),
        .densite = (uint8_t)son_lire(s, R_GRAIN_DENSITY),
        .dispersion = (uint8_t)son_lire(s, R_GRAIN_SPRAY),
        .intervalle = (uint8_t)son_lire(s, R_GRAIN_INTERVAL),
        .largeur = (uint8_t)son_lire(s, R_GRAIN_WIDTH),
        .gel = (uint8_t)son_lire(s, R_GRAIN_FREEZE),
        .retour = (uint8_t)son_lire(s, R_GRAIN_FEEDBACK),
        .melange = (uint8_t)son_lire(s, R_GRAIN_MIX),
    };
}

static void regler_nuage(const son_t *s)
{
    nuage_reglages_t r;
    nuage_du_son(s, &r);
    nuage_regler(&r);
}
#endif

// Le nuage de la prise (fiche E16) : la prise lue par grains, par les voix du
// synthé. Rien à voir avec GRAIN de PUSH, qui passe sur ce qu'elles jouent.
//
// Le moteur de grains ne calcule que sur une machine forte : ailleurs, la prise
// se lit d'un trait, et le synthé reçoit « sans nuage ». La graine et la phase
// des grains calés sur le tempo sont reposées à chaque note du rendu : deux
// rendus d'un même son sont les mêmes, à l'octet.
#define GRAINE_RENDU 0x6E7561u
static bool forte;              // une machine forte (labo_puissance)

static void regler_grain(const son_t *s)
{
    uint8_t bloc[GRAIN_OCTETS];
    son_nuage(s, bloc);
    // SYNC : les trames d'un pas (une double croche) au tempo de PLAY.
    int tempo = borner(son_lire(s, R_PLAY_TEMPO), 40, 240);
    synthe_grain_tempo((int)(15ull * HORLOGE_BUS / ((uint64_t)TOPS_PAR_TRAME * (uint32_t)tempo)));
    // Une table d'ondes se lit sur la DS aussi (T16) : sans cela, RENDER d'une WAVE poussée la lirait d'un trait.
    synthe_grain(PISTE_LABO, forte || bloc[G_LECTURE] == LECTURE_TABLE ? bloc : NULL);
}

// Les types de sampling : ce que chacun fait en jouant (moteur/jeu.h), dans
// l'ordre de TYPE_…
static const struct
{
    bool (*note)(const son_t *s, int note, int velocite);
    bool (*fin)(const son_t *s, int note);
    void (*bloc)(const son_t *s);
} JEUX[NB_TYPES] =
{
    [TYPE_NOTE] = { jeu_note_note, jeu_note_fin, jeu_note_bloc },
    [TYPE_KIT] = { jeu_kit_note, jeu_kit_fin, jeu_kit_bloc },
    [TYPE_LOOP] = { jeu_loop_note, jeu_loop_fin, jeu_loop_bloc },
    [TYPE_WAVE] = { jeu_wave_note, jeu_wave_fin, jeu_wave_bloc },
    [TYPE_PLUCK] = { jeu_pluck_note, jeu_pluck_fin, jeu_pluck_bloc },
    [TYPE_TALK] = { jeu_talk_note, jeu_talk_fin, jeu_talk_bloc },
    [TYPE_CLOUD] = { jeu_cloud_note, jeu_cloud_fin, jeu_cloud_bloc },
    [TYPE_PAD] = { jeu_pad_note, jeu_pad_fin, jeu_pad_bloc },
    [TYPE_TAPE] = { jeu_tape_note, jeu_tape_fin, jeu_tape_bloc },
};

// Le son qu'on entend, si c'est une prise : celui dont le type joue. NULL : des
// oscillateurs.
static const son_t *son_du_jeu(void)
{
    const son_t *s = historique_entendu();
    return s->source == SOURCE_PRISE ? s : NULL;
}

static bool jeu_note(int note, int velocite)
{
    const son_t *s = son_du_jeu();
    return s && JEUX[son_lire(s, R_TYPE)].note(s, note, velocite);
}

static bool jeu_fin(int note)
{
    const son_t *s = son_du_jeu();
    return s && JEUX[son_lire(s, R_TYPE)].fin(s, note);
}

static void jeu_bloc(void)
{
    const son_t *s = son_du_jeu();
    // La bande (moteur/bande.h) n'est qu'à TAPE et à LOOP, qui la règlent dans leur bloc : pour tout autre son,
    // plus de bande. Redit pareil, cela ne change rien.
    if (!s || (son_lire(s, R_TYPE) != TYPE_TAPE && son_lire(s, R_TYPE) != TYPE_LOOP))
        bande_regler(NULL);
    // De même, seule une LOOP dit au nuage ce que dure sa boucle (Stretch, T14) : sinon FOLLOW d'un autre son
    // suivrait la dernière boucle jouée.
    if (!s || son_lire(s, R_TYPE) != TYPE_LOOP)
        synthe_grain_boucle(PISTE_LABO, 0, 0);
    // Un TALK changé de type pendant une glisse : celle du patch revient.
    static bool parlait;
    const bool parle = s && son_lire(s, R_TYPE) == TYPE_TALK;
    if (parlait && !parle)
        jeu_talk_quitter();
    parlait = parle;
    if (s)
        JEUX[son_lire(s, R_TYPE)].bloc(s);
}

static void prises_init(void)
{
#ifdef AVEC_EFFETS
    effets_init(&E);
    gain_auto = TONE_GAIN_UN;
#endif
#ifdef AVEC_NUAGE
    nuage_init();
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
#ifdef AVEC_NUAGE
    regler_nuage(s);
#endif
    regler_grain(s);
}

static void prises_regler(const son_t *s, int id)
{
    int module = reglage_module(id);
    // Ce qui découpe la prise (REC, ses tranches, ses prises) la recuit ; son
    // nuage, non : il se donne au synthé (synthe_grain, fiche E16). Sauf MODE, dont le
    // type d'un son d'avant se déduit : une WAVE redevenue NOTE rend sa table.
    if (s->source == SOURCE_PRISE && labo_cuire && reglage_de_rec(id) && (!reglage_du_nuage(id) || id == R_CLOUD_MODE)
        && type_recuit(s, id))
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
#ifdef AVEC_NUAGE
    if (module == MODULE_GRAIN)
        regler_nuage(s);
#endif
    // (Le type et ses réglages : nuage_<type> en fait aussi son bloc.)
    if (reglage_du_nuage(id) || reglage_de_type(id) || id == R_PLAY_TEMPO)
        regler_grain(s);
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
    // Le nuage d'abord : CHORUS, SPACE et TONE passent sur ses grains.
#ifdef AVEC_NUAGE
    nuage_bloc(bloc);
#endif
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
#ifdef AVEC_NUAGE
    nuage_vider();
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
        regler_effets(historique_entendu());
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

// Les voix du direct (VOIX_DIRECT, moteur.h). Ce qu'un module de PUSH prend au
// calcul, en voix : une voix de pile coûte 4,7 points de processeur, MOTION 6,
// CHORUS 8, SPACE 14, TONE 7 (30 les quatre ensemble : six voix). GRAIN : rien
// tant que son calcul n'est pas mesuré sur la DS (une machine forte a toutes
// les voix de toute façon).
static int plafond = VOIX_DIRECT;

int labo_voix_direct(const son_t *s)
{
    // STACK, MOTION, CHORUS, SPACE, TONE, GRAIN
    static const uint8_t VOIX_PRISES[NB_MODULES_PUSH] = { 0, 1, 1, 3, 1, 0 };
    if (forte)
        return NB_VOIX_MAX;
    int n = VOIX_DIRECT;
    for (int k = 0; k < NB_MODULES_PUSH; k++)
        if (son_pousse(s, k))
            n -= VOIX_PRISES[k];
    // Une voix de bande coûte deux fois celle d'un sample lu d'un trait, une voix de table
    // une fois et demie (mesuré dans melonDS le 25 décembre : 8 et 6,5 % contre 4).
    if (s->source == SOURCE_PRISE)
    {
        const int type = son_lire(s, R_TYPE);
        if (type == TYPE_TAPE || (type == TYPE_LOOP && son_lire(s, R_LOOP_FOLLOW) == LOOP_SPEED))
            n = (n + 1) / 2;
        else if (type == TYPE_WAVE)
            n = n * 2 / 3;
    }
    return n;
}

static void plafonner(const son_t *s)
{
    int avant = plafond, permises = synthe_voix_permises();
    plafond = labo_voix_direct(s);
    // Le garde-fou en avait ôté : il les rendra lui-même, une à une.
    if (permises > plafond || permises == avant)
        synthe_limiter_voix(plafond);
}

void labo_garde_fou(int libre, int ecran, int son, bool decroche)
{
    if (en_rendu)
        return;
    synthe_garde_fou(libre + ecran, son, decroche);
    if (synthe_voix_permises() > plafond)
        synthe_limiter_voix(plafond);
}

void labo_init(void)
{
    synthe_init();
    synthe_solo(true);
    // Les oscillateurs de la DS, en direct comme au rendu (un sample est le son
    // qu'on a réglé, pas un autre calcul plus fin).
    forte = false;
    synthe_processeur(PROC_NORMAL);
    synthe_limiter_voix(VOIX_DIRECT);
    plafond = VOIX_DIRECT;
    synthe_volume(100);
    synthe_casque(CASQUE_STEREO);
    prises_init();
}

void labo_puissance(bool f)
{
    forte = f;
    // Le calcul fin, en direct comme au rendu : le même des deux côtés.
    synthe_processeur(f ? PROC_MAX : PROC_NORMAL);
    plafond = f ? NB_VOIX_MAX : VOIX_DIRECT;
    if (!en_rendu)
    {
        synthe_limiter_voix(plafond);
        regler_grain(historique_entendu());
    }
}

bool labo_est_forte(void)
{
    return forte;
}

// Changer de son sous des notes tenues : sans clic, et avec les voix qu'aurait
// le nouveau son. (X tenu, une ligne de l'historique, un son chargé en jouant.)
//
// Le clic : le synthé change de patch d'un bloc au suivant, son niveau, son onde
// et son filtre avec. Le Lab calcule donc d'avance ce que l'ancien son aurait
// donné pendant FONDU_BLOCS blocs, remet le synthé où il en était, change de
// son, et passe de l'un à l'autre pendant ces mêmes blocs : un vrai fondu, sans
// trou, où les deux sons partent de la même phase. Deux fois le même son : rien
// ne s'entend, à l'octet. Les effets viennent après : ils reçoivent le fondu, et
// leurs réglages glissent déjà tout seuls.
//
// Le prix : FONDU_BLOCS blocs du synthé d'un coup (au plus 8 ms, quand le flux
// en a 31 d'avance), et de quoi se souvenir de l'état du synthé.

#define FONDU_BLOCS 8                       // 7,8 ms
#define FONDU_TRAMES (FONDU_BLOCS * BLOC)
static int16_t ancien[FONDU_TRAMES * 2];    // ce que l'ancien son aurait donné
static uint32_t ancien_echo[FONDU_TRAMES];  // et ce qu'il aurait écrit dans l'écho
static int fondu_pos = FONDU_TRAMES;        // la trame où en est le fondu ; au bout : aucun

static inline int fondre(int avant, int apres, int part)
{
    return avant + (((apres - avant) * part) >> 8);
}

// Un bloc du synthé, avant les effets : MOTION, puis le fondu en cours. Le même
// sur ce que l'écho garde : sinon le clic reviendrait à la première répétition.
static void bloc_sec(int16_t *sortie)
{
    int pos = S.echo_pos;
    prises_avant();
    synthe_bloc(sortie);
    if (fondu_pos >= FONDU_TRAMES)
        return;
    const int16_t *a = ancien + 2 * fondu_pos;
    const uint32_t *e = ancien_echo + fondu_pos;
    bool ecrit = S.echo_pos != pos;
    for (int i = 0; i < BLOC; i++)
    {
        int part = ++fondu_pos;             // sur 256 : à la dernière trame, le nouveau seul
        sortie[2 * i] = (int16_t)fondre(a[2 * i], sortie[2 * i], part);
        sortie[2 * i + 1] = (int16_t)fondre(a[2 * i + 1], sortie[2 * i + 1], part);
        if (ecrit)
        {
            uint32_t *m = &S.echo[(pos + i) & (ECHO_MAX - 1)];
            int g = fondre((int16_t)e[i], (int16_t)*m, part), d = fondre((int16_t)(e[i] >> 16), (int16_t)(*m >> 16), part);
            *m = (uint16_t)g | (uint32_t)(uint16_t)d << 16;
        }
    }
}
_Static_assert(FONDU_TRAMES == 256, "la part du nouveau son, sur 256");

// L'état du synthé, sans ses deux grands tampons : ceux de la batterie ne
// changent pas en jouant ; de l'écho, un calcul n'écrit que les trames de ses
// blocs, gardées à part.
#define ETAT_1 offsetof(synthe_t, echo)
#define ETAT_2 (offsetof(synthe_t, bat_son) - offsetof(synthe_t, echo_pos))
#define APRES_BAT (offsetof(synthe_t, bat_son) + sizeof(((synthe_t *)0)->bat_son))
#define ETAT_3 (sizeof(synthe_t) - APRES_BAT)
static struct
{
    voix_t voix[VOIX_MAX];
    uint8_t avant_echo[ETAT_1], apres_echo[ETAT_2], fin[ETAT_3];
    uint32_t echo[FONDU_TRAMES];
#ifdef AVEC_MOUVEMENT
    int place;
#endif
} photo;

static void photographier(void)
{
    memcpy(photo.voix, S.voix, sizeof(photo.voix));
    memcpy(photo.avant_echo, &S, ETAT_1);
    memcpy(photo.apres_echo, &S.echo_pos, ETAT_2);
    memcpy(photo.fin, (const uint8_t *)&S + APRES_BAT, ETAT_3);
    for (int i = 0; i < FONDU_TRAMES; i++)
        photo.echo[i] = S.echo[(S.echo_pos + i) & (ECHO_MAX - 1)];
#ifdef AVEC_MOUVEMENT
    photo.place = mouvement_place();
#endif
}

static void revenir_a_la_photo(void)
{
    memcpy(S.voix, photo.voix, sizeof(photo.voix));
    memcpy(&S, photo.avant_echo, ETAT_1);
    memcpy(&S.echo_pos, photo.apres_echo, ETAT_2);
    memcpy((uint8_t *)&S + APRES_BAT, photo.fin, ETAT_3);
    for (int i = 0; i < FONDU_TRAMES; i++)
        S.echo[(S.echo_pos + i) & (ECHO_MAX - 1)] = photo.echo[i];
#ifdef AVEC_MOUVEMENT
    if (mouvement_place() != photo.place)
        mouvement_placer(photo.place);
#endif
}

static void garder_ancien(void)
{
    if (muet || synthe_au_repos())
    {
        fondu_pos = FONDU_TRAMES;           // rien ne s'entend
        return;
    }
    static int16_t avance[FONDU_TRAMES * 2];
    static uint32_t avance_echo[FONDU_TRAMES];
    photographier();
    int pos = S.echo_pos;
    for (int k = 0; k < FONDU_BLOCS; k++)
        bloc_sec(avance + k * 2 * BLOC);    // un fondu en cours y passe aussi
    for (int i = 0; i < FONDU_TRAMES; i++)
        avance_echo[i] = S.echo[(pos + i) & (ECHO_MAX - 1)];
    revenir_a_la_photo();
    memcpy(ancien, avance, sizeof(ancien));
    memcpy(ancien_echo, avance_echo, sizeof(ancien_echo));
    fondu_pos = 0;
}

// Les notes tenues, de la plus ancienne à celle qui sonne (en mono, celles qui
// attendent leur tour aussi).
#define TENUES_MAX 16
typedef struct
{
    int n, jeu;
    uint8_t note[TENUES_MAX];
    uint32_t rangs;         // les voix d'une note de ce son, un bit par rang
} tenues_t;

// Les voix que ce son donne à une note, par leur rang (voix_t.uni).
static uint32_t rangs_du_son(void)
{
    const cuit_t *c = &S.pistes[PISTE_LABO].c;
#ifdef PILE_MAX
    if (c->pile)
        return ((1u << c->pile) - 1) | (uint32_t)(c->pile_grave > 0) << RANG_GRAVE
               | (uint32_t)(c->pile_aigu > 0) << RANG_AIGU | 1u << 31;      // le dernier bit : une pile
#endif
    return (2u << c->unisson) - 1;
}

static bool est_tenue(const voix_t *v)
{
    return v->etat == VOIX_TENUE && v->piste == PISTE_LABO;
}

static void relever_tenues(tenues_t *t)
{
    const piste_synthe_t *ps = &S.pistes[PISTE_LABO];
    t->n = 0;
    t->jeu = ps->c.jeu;
    t->rangs = rangs_du_son();
    if (t->jeu != JEU_POLY)
        for (int i = 0; i < ps->nb_pile; i++)
            t->note[t->n++] = ps->pile[i];
    for (;;)
    {
        // La plus ancienne des notes qui sonnent et n'y sont pas encore.
        const voix_t *v = NULL;
        for (int i = 0; i < VOIX_MAX; i++)
        {
            const voix_t *w = &S.voix[i];
            if (est_tenue(w) && !memchr(t->note, w->note, (size_t)t->n) && (!v || (int32_t)(w->age - v->age) < 0))
                v = w;
        }
        if (!v || t->n == TENUES_MAX)
            return;
        t->note[t->n++] = v->note;
    }
}

static void liberer(voix_t *v)
{
    v->etat = VOIX_LIBRE;
    v->coupee = 0;
    v->etape_a = v->etape_f = v->etape_h = ETAPE_ARRET;
    v->env_a = v->env_f = v->env_h = 0;
    v->gain = 0;
#if SAMPLES
    v->zone = v->stereo = v->raccord = 0;
    v->fin_g = v->fin_d = v->ic1_d = v->ic2_d = 0;
#endif
}

// La même note, avec les voix du nouveau son, là où en étaient les siennes : ses
// enveloppes ne repartent pas.
static void reprendre_note(int note, const voix_t *temoin)
{
    const voix_t t = *temoin;
    synthe_note_on(PISTE_LABO, note, t.vel);
    for (int i = 0; i < VOIX_MAX; i++)
    {
        voix_t *v = &S.voix[i];
        if (!est_tenue(v) || v->note != note)
            continue;
        v->hauteur = t.note == note ? t.hauteur : note << 8;
        v->env_a = t.env_a;
        v->env_f = t.env_f;
        v->env_h = t.env_h;
        v->etape_a = t.etape_a;
        v->etape_f = t.etape_f;
        v->etape_h = t.etape_h;
        v->gain = t.gain;
        v->indice = t.indice;
#if SAMPLES
        if (t.zone && t.zone == v->zone)
        {
            v->pos = t.pos;
            v->frac = t.frac;
        }
#endif
    }
}

// Le nouveau son est là : le même nombre de voix par note et le même jeu, rien
// ne bouge. Sinon chaque note tenue prend les voix qu'elle aurait eues en naissant
// de lui ; en mono, la dernière sonne et les autres attendent, comme au clavier.
static void rendre_tenues(const tenues_t *t)
{
    piste_synthe_t *ps = &S.pistes[PISTE_LABO];
    int jeu = ps->c.jeu;
    uint32_t rangs = rangs_du_son();
    if (!t->n)
        return;
    bool pareil = jeu == t->jeu && rangs == t->rangs;
    if (!pareil)
    {
        int32_t derniere = ps->derniere;
        // Un témoin de chaque note, avant de rien libérer ; une note qui
        // attendait reprend de celle qui sonnait.
        static voix_t temoins[TENUES_MAX];
        const voix_t *sonne = NULL;
        for (int i = 0; i < VOIX_MAX; i++)
            if (est_tenue(&S.voix[i]) && (!sonne || (int32_t)(S.voix[i].age - sonne->age) > 0))
                sonne = &S.voix[i];
        if (!sonne)
            return;
        for (int k = 0; k < t->n; k++)
        {
            temoins[k] = *sonne;
            for (int i = VOIX_MAX - 1; i >= 0; i--)
                if (est_tenue(&S.voix[i]) && S.voix[i].note == t->note[k])
                    temoins[k] = S.voix[i];
        }
        int derniere_note = t->note[t->n - 1];
        for (int i = 0; i < VOIX_MAX; i++)
        {
            voix_t *v = &S.voix[i];
            if (est_tenue(v) && (!(rangs >> v->uni & 1) || (jeu != JEU_POLY && v->note != derniere_note)))
                liberer(v);
        }
        for (int k = jeu == JEU_POLY ? 0 : t->n - 1; k < t->n; k++)
            reprendre_note(t->note[k], &temoins[k]);
        ps->derniere = derniere;
    }
    // Le changement de patch a oublié celles qui attendent.
    if (jeu != JEU_POLY)
    {
        int n = t->n < (int)sizeof(ps->pile) ? t->n : (int)sizeof(ps->pile);
        memcpy(ps->pile, t->note + t->n - n, (size_t)n);
        ps->nb_pile = (uint8_t)n;
    }
}

// Pendant un rendu, rien de tout cela ne touche au synthé : il reprendra le son
// en cours à la fin (labo_rendu_rendre).
void labo_son(const son_t *s)
{
    if (en_rendu)
        return;
    tenues_t tenues;
    garder_ancien();
    relever_tenues(&tenues);
    plafonner(s);
    synthe_patch(PISTE_LABO, &s->patch);
    regler_echo(s);
    prises_son(s);
    rendre_tenues(&tenues);
}

void labo_regler(const son_t *s, int id)
{
    if (en_rendu)
        return;
    if (id < NB_PARAMS)
    {
        synthe_param(PISTE_LABO, id, s->patch.p[id]);
        const int avec = son_compagnon(id);
        if (avec >= 0)
            synthe_param(PISTE_LABO, avec, s->patch.p[avec]);
    }
    else if (id == R_PLAY_TEMPO)
        regler_echo(s);
    else
        plafonner(s);
    prises_regler(s, id);
}

void labo_note_on(int note, int velocite)
{
    if (en_rendu)
        return;
    note = borner(note, 0, 127);
    velocite = borner(velocite, 1, 127);
    if (!jeu_note(note, velocite))
        synthe_note_on(PISTE_LABO, note, velocite);
}

void labo_note_off(int note)
{
    if (en_rendu)
        return;
    note = borner(note, 0, 127);
    if (!jeu_fin(note))
        synthe_note_off(PISTE_LABO, note);
}

void labo_relacher(void)
{
    if (!en_rendu)
        synthe_relacher_tout();
}

void labo_silence(void)
{
    if (en_rendu)
        return;
    fondu_pos = FONDU_TRAMES;
    synthe_silence();
}

void labo_muet(bool m)
{
    if (m == muet)
        return;
    muet = m;
    fondu_pos = FONDU_TRAMES;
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

// Le clic du métronome (labo_clic) : un carré qui s'éteint en 16 ms, à 1 kHz, à 2 kHz
// pour le premier temps. Ajouté à la sortie après l'écoute et le niveau de l'écran,
// même quand le Lab se tait : le décompte d'une prise au clic se fait micro ouvert.
#define CLIC_TRAMES 512
static int clic_reste;          // les trames qui restent à sortir
static uint32_t clic_phase, clic_pas;

void labo_clic(bool fort)
{
    clic_reste = CLIC_TRAMES;
    clic_phase = 0;
    clic_pas = fort ? 4000 : 2000;      // l'avance par trame, sur 65 536
}

static void clic_ajouter(int16_t *sortie)
{
    for (int i = 0; i < BLOC && clic_reste > 0; i++, clic_reste--)
    {
        const int amp = clic_reste * 16;        // de 8 192 à 0
        const int v = (clic_phase & 0x8000) ? -amp : amp;
        clic_phase += clic_pas;
        for (int c = 0; c < 2; c++)
        {
            const int s = sortie[2 * i + c] + v;
            sortie[2 * i + c] = (int16_t)(s > 32767 ? 32767 : s < -32768 ? -32768 : s);
        }
    }
}

// Le fondu de la phrase (DRONE, fiche T22 ; phrase_gain, modele/phrase.h) : tout ce que
// joue le synthé, avant les effets, d'un gain à l'autre au long du bloc.
static void phrase_fondre(int16_t *sortie)
{
    int de, a;
    phrase_gain(&de, &a);
    if (de == PHRASE_GAIN_UN && a == PHRASE_GAIN_UN)
        return;
    int32_t g = de * 8;                         // sur 32 768
    const int32_t pas = (a - de) * 8 / BLOC;
    for (int i = 0; i < BLOC; i++)
    {
        g += pas;
        sortie[2 * i] = (int16_t)((sortie[2 * i] * g) >> 15);
        sortie[2 * i + 1] = (int16_t)((sortie[2 * i + 1] * g) >> 15);
    }
}
_Static_assert(PHRASE_GAIN_UN * 8 == 32768, "le gain de la phrase, sur 32 768");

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
        jeu_bloc();
        bloc_sec(sortie);
        phrase_fondre(sortie);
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
    // Le clic, que l'écran ne montre pas. Un rendu en sample l'oublie.
    if (en_rendu)
        clic_reste = 0;
    else if (clic_reste > 0)
        clic_ajouter(sortie);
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
    fondu_pos = FONDU_TRAMES;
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
    labo_son(historique_entendu());         // X peut être tenu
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
    static const uint32_t MILIEU[NB_LFO_FORMES] = { [LFO_TRIANGLE] = 0xC0000000u, [LFO_SCIE] = 0x80000000u,
                                                    [LFO_RAMPE] = 0x80000000u, [LFO_POMPE] = 0x80000000u };
    ps->lfo_phase = MILIEU[borner(s->patch.p[P_LFO_FORME], 0, NB_LFO_FORMES - 1)];
    ps->lfo2_phase = MILIEU[borner(s->patch.p[P_LFO2_FORME], 0, NB_LFO_FORMES - 1)];
    ps->lfo = ps->lfo_tenu = ps->lfo_quitte = ps->lfo2 = ps->lfo2_tenu = ps->lfo2_quitte = 0;
    ps->lfo_hasard = 0xC0FFEEu;
    ps->lfo2_hasard = 0xBADCAFEu;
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
#ifdef AVEC_NUAGE
    regler_nuage(s);
#endif
    prises_vider();
    synthe_limiter_voix(NB_VOIX_MAX);
    regler_grain(s);
    synthe_grain_graine(GRAINE_RENDU);
    synthe_grain_pas(0, 0);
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
    uint32_t trames = 0;
#ifdef AVEC_EFFETS
    effets_reglages_t r;
    effets_du_son(s, &r);
    trames = effets_memoire(&r);
#endif
#ifdef AVEC_NUAGE
    // Les grains passent ensuite par les effets : les deux mémoires se suivent.
    nuage_reglages_t n;
    nuage_du_son(s, &n);
    trames += nuage_memoire(&n);
#endif
    (void)s;
    return trames;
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
