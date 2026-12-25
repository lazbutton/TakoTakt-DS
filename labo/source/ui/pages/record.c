// TakoTakt Lab : la page record (fiches L19 et T10), le micro à l'écran.
//
// Planches : les neuf …-Record (Note, Kit, Loop, Wave, Pluck, Talk, Cloud, Pad,
// Tape), Types-Heard, Record-Recording, Record-Take, Record-Too-Loud. Sous NEW,
// dans SOUND ; la grille des types (sound_type.c) l'ouvre par record_pour, et ce
// qu'on enregistre (R_MICRO_TYPE) règle la consigne, les cases, ce que dit l'écran
// du haut. Ses états :
//
//   prêt      le micro est ouvert, le Lab se tait. Les cases du type, le bouton
//             qu'on tient au stylet ou par A, BACK (la grille). ← → vont d'une
//             case à l'autre, ↑ ↓ la changent : A enregistre. NOTE et WAVE : la
//             note entendue, et Y tenu joue le GUIDE.
//   décompte  LOOP seulement : COUNT IN mesures au clic (labo_clic). Toucher de
//             nouveau annule.
//   en cours  la barre du temps ; lâcher arrête, la prise pleine aussi. START
//             Sound : la prise part au premier son ; lâcher avant l'annule. KIT :
//             les coups se comptent. LOOP : BARS mesures, où le clic ne fait que
//             se voir ; elle s'arrête seule, à la trame.
//   traite    la prise est coupée et remontée (prise.h), puis le Lab l'écoute
//             (ecoute.h).
//   prise     Y la joue, AGAIN recommence, KEEP la garde (après la question de
//             sound_perdre) et ouvre la page de son type.
//   entendu   la même, quand le Lab entend un autre type livré : il le dit et
//             propose les deux (KEEP AS NOTE, KEEP AS KIT). Il ne décide pas.
//   trop fort la même, qui écrête : AGAIN, le bouton plein, baisse GAIN d'un
//             cran ; KEEP ANYWAY la garde.
//
// Une prise vide (rien que du souffle) ne propose qu'AGAIN.
//
// La prise qui n'est pas gardée est perdue quand on quitte la page. Le micro
// se ferme dès qu'elle est finie, et quand on sort.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "ds/micro.h"
#include "modele/ecoute.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/pages/sound_type.h"
#include "ui/vues/coupes.h"
#include "ui/vues/prise.h"

enum { ETAT_PRET, ETAT_COMPTE, ETAT_PREND, ETAT_TRAITE, ETAT_PRISE, ETAT_SANS_MICRO };
enum { B_MICRO, B_RETOUR, B_ENCORE, B_GARDER, B_GARDER_AUTRE };

// La prise la plus courte qu'on traite : en dessous, c'était un toucher.
#define COURTE (prise_freq() / 10)
// Le bouton d'enregistrement, et le graphe de la prise (planche Record-Take).
#define BOUTON_MIC_X 96
#define BOUTON_MIC_Y 44
#define BOUTON_MIC_L 64
#define BOUTON_MIC_H 44
#define ONDE_Y 42
#define ONDE_H 48
#define ONDE_AXE (ONDE_Y + 24)
#define ONDE_DEMI 22
// Le temps (en images) où le réglage qu'on vient de toucher remplace LEVEL.
#define MONTRE_CASE 90
// Une image sur tant pour ce qui bouge dans la vue « coupes », comme les vues.
#define CADENCE_VUE 4

// Les temps de la prise d'une LOOP, au bas de la page.
#define TEMPS_Y 138
#define TEMPS_H 16

// La liste change avec l'état et le type : les cases ne sont là que prêt (et hors
// de la page, celles d'une NOTE : c'est là que vivent les réglages du micro).
#define NB_CASES 4
static int16_t CASES[NB_CASES] = { R_MICRO_LENGTH, R_MICRO_START, R_MICRO_GAIN, R_MICRO_GUIDE };

// ---------------------------------------------------------------------------
// Ce que chaque type demande au micro

// La consigne sous le bouton, les trois lignes du haut, et les valeurs de départ :
// celles des planches (LENGTH : 0, 2 s ; 1, 4 s ; 2, 8 s. GAIN : 0, Low ; 1, Mid ;
// 2, High). « tient » : la case que tient la croix à l'arrivée. Celles d'une LOOP
// sont BARS, TEMPO (celui de PLAY), COUNT IN et GAIN.
static const struct
{
    const char *consigne, *notes[3];
    uint8_t longueur, depart, gain;
    int16_t tient;
} TYPES[NB_TYPES] =
{
    [TYPE_NOTE] = { "ONE NOTE · SING IT, PLAY IT, HOLD IT",
                    { "The Lab listens for one", "steady note. Y plays", "the guide: sing on it." }, 1, MICRO_HOLD, 1, R_MICRO_GUIDE },
    [TYPE_KIT] = { "HITS, ONE BY ONE · LEAVE A GAP",
                   { "Clap, tap, click: up to", "sixteen hits. The Lab", "counts them as you go." }, 2, MICRO_HOLD, 1, R_MICRO_LENGTH },
    [TYPE_LOOP] = { "", { "The tempo of PLAY. The", "", "" }, 1, MICRO_HOLD, 1, R_PLAY_TEMPO },
    [TYPE_WAVE] = { "ONE NOTE · LET IT CHANGE: A, O, I",
                    { "One steady note, and a", "sound that changes: the", "oscillator will travel." }, 1, MICRO_HOLD, 1, R_MICRO_GUIDE },
    [TYPE_PLUCK] = { "ONE SHORT HIT · A SNAP, A SPOON, A KNOCK",
                     { "Only the first instant", "is used: it strikes a", "string the keys tune." }, 0, MICRO_SOUND, 0, R_MICRO_START },
    [TYPE_TALK] = { "A FEW WORDS · SPEAK THEM OR SING THEM",
                    { "Say it plainly. The Lab", "finds each syllable and", "the note of your voice." }, 1, MICRO_SOUND, 1, R_MICRO_START },
    [TYPE_CLOUD] = { "ANYTHING · A ROOM, A VOICE, THE RAIN",
                     { "Quiet is fine: a cloud", "is made of hundreds of", "small pieces of it." }, 2, MICRO_HOLD, 2, R_MICRO_LENGTH },
    [TYPE_PAD] = { "A COLOUR · A VOWEL, A GLASS, A CHORD",
                   { "One second is enough:", "the Lab stretches it", "into an endless pad." }, 1, MICRO_HOLD, 1, R_MICRO_LENGTH },
    [TYPE_TAPE] = { "ANYTHING · SPEECH, A RECORD, THE STREET",
                    { "It stays as recorded:", "you play it like a tape,", "by hand and by ear." }, 2, MICRO_HOLD, 1, R_MICRO_LENGTH },
};

void record_pour(int type)
{
    if (son_valeur(R_MICRO_TYPE) != type)
    {
        son_regler(R_MICRO_TYPE, type);
        son_regler(R_MICRO_LENGTH, TYPES[type].longueur);
        son_regler(R_MICRO_START, TYPES[type].depart);
        son_regler(R_MICRO_GAIN, TYPES[type].gain);
    }
    page_ouvrir("record");
}

// Celui qu'on enregistre : pas livré (il ne l'est plus sur cette machine), une NOTE.
static int type_ici(void)
{
    int type = son_valeur(R_MICRO_TYPE);
    return type_livre(type) ? type : TYPE_NOTE;
}

static bool chante(int type)
{
    return type == TYPE_NOTE || type == TYPE_WAVE;
}

// La prise, avant KEEP. Sur la DS, un tampon fixe (270 Ko) ; sur une machine
// forte, réservé à la longueur demandée quand le bouton s'enfonce (60 s : 3,9 Mo),
// rendu quand la prise est gardée, abandonnée, ou à la suivante.
static int16_t tampon_ds[PRISE_TRAMES_MAX];
static int16_t *tampon = tampon_ds;
static prise_t prise;
static bool prise_prete;                    // « prise » est celle de tampon
static uint8_t onde[CAPTURE_BARRES];        // son onde en traits, pour l'écran du bas

static ecoute_t E;                          // ce que le Lab entend, en direct puis sur la prise finie

static struct
{
    uint8_t etat;
    uint8_t type;           // ce qu'on enregistre (TYPE_…)
    int8_t propose;         // ce que le Lab entend d'autre ; −1 : rien à en dire
    uint8_t garde;          // le type sous lequel KEEP la garde
    bool par_a;             // le bouton est tenu par A, pas par le stylet
    depart_t depart;
    int numero;             // « Take 1 », puis 2…
    int essai;              // une prise de plus traitée (la signature de l'onde)
    // Prêt : LEVEL ou la note entendue, ou le réglage qu'on vient de toucher.
    int images, db;
    int montre_case, focus;
    uint32_t valeurs;
    // Y tenu : le guide sonne, et le Lab n'écoute pas ; « sourd » : les images où
    // il n'écoute pas encore.
    bool guide;
    int sourd;
    bool sans_memoire;      // LENGTH ne tient pas dans la mémoire : la page le dit
    bool ecoutee;           // la prise est traitée, le Lab l'écoute ou l'a écoutée
    // Y : la prise qu'on écoute
    bool ecoute;
    uint32_t ecoute_blocs;
    int32_t tete;           // où elle en est, en trames de la prise ; −1 : rien
    sample_t sample;
} R = { .numero = 1, .propose = -1, .tete = -1 };

static void rendre_tampon(void)
{
    if (tampon != tampon_ds)
        free(tampon);
    tampon = tampon_ds;
}

// De la place pour tant de trames et le quart de seconde d'avant ; faux : la
// mémoire manque.
static bool reserver_tampon(uint32_t trames)
{
    rendre_tampon();
    if (!labo_est_forte())
        return true;
    int16_t *p = malloc((trames + prise_avant()) * sizeof(int16_t));
    if (p)
        tampon = p;
    return p != NULL;
}

// Celles d'un type, l'une derrière l'autre ; aucune, le temps d'une prise. Un gain
// qui ne se règle pas n'a pas de case.
static void poser_cases(int type)
{
    int n = 0;
    if (type == TYPE_LOOP)
    {
        CASES[n++] = R_MICRO_BARS;
        CASES[n++] = R_PLAY_TEMPO;
        CASES[n++] = R_MICRO_COUNT;
    }
    else if (type >= 0)
    {
        CASES[n++] = R_MICRO_LENGTH;
        CASES[n++] = R_MICRO_START;
    }
    if (type >= 0 && micro_gain_reglable())
        CASES[n++] = R_MICRO_GAIN;
    if (type >= 0 && chante(type))
        CASES[n++] = R_MICRO_GUIDE;
    while (n < NB_CASES)
        CASES[n++] = R_AUCUN;
}

static uint32_t valeurs_des_cases(void)
{
    uint32_t v = 1;
    for (int k = 0; k < NB_CASES; k++)
        if (CASES[k] != R_AUCUN)
            v = sig(v, (uint32_t)son_valeur(CASES[k]));
    return v;
}

// ---------------------------------------------------------------------------
// LOOP : le clic, et une prise coupée à la trame
//
// Le temps se compte en trames du son (labo_trames_sorties), que l'horloge du bus
// mène comme le micro : la place d'un temps est exacte. Le clic, lui, part au bloc
// qui suit une image : à une demi-image près. On joue sur ce qu'on entend, et le
// micro ne l'entend qu'après : la prise commence RETARD plus tard que le premier
// temps calculé. Pour qu'elle commence à la trame, le micro prend un peu avant, et
// ce qui est de trop s'enlève à la fin (« avance »).

// L'avance du flux du son (1 024 trames), et la moitié de ce que le micro de la DS
// rend d'un coup. À confirmer avec un vrai micro, sur la DS comme sur l'iPhone.
#define RETARD 1280
#define RETARD_MAX 3273                 // le micro prend un dixième de seconde avant le premier temps
#define DEMI_IMAGE 273
#define TEMPS_PAR_MESURE 4

static struct
{
    uint32_t debut;         // la trame du son du premier clic
    int tempo, decompte;    // battements par minute ; les temps du décompte
    int mesures;            // BARS, tel qu'il était au départ (KEEP peut attendre SAVE FIRST)
    int battus;             // les clics déjà donnés
    uint32_t avance;        // les trames prises avant le premier temps
    uint32_t trames;        // celles de la boucle, à prise_freq()
} L;

// Les trames que durent « temps » temps à « tempo » : du son, ou de la prise (à sa
// fréquence exacte, le bus divisé par 1024 ou 2048).
static uint32_t trames_du_son(int temps, int tempo)
{
    return (uint32_t)(((uint64_t)temps * 60u * HORLOGE_BUS / TOPS_PAR_TRAME + (uint32_t)tempo / 2) / (uint32_t)tempo);
}

static uint32_t trames_de_la_prise(int temps, int tempo)
{
    const uint64_t tops = (prise_freq() > SAMPLE_FREQ_DEMI ? 1u : 2u) * TOPS_PAR_TRAME * (uint64_t)tempo;
    return (uint32_t)(((uint64_t)temps * 60u * HORLOGE_BUS + tops / 2) / tops);
}

static int mesures_ici(void)
{
    return loi_mesures(son_valeur(R_MICRO_BARS));
}

static int decompte_ici(void)
{
    return son_valeur(R_MICRO_COUNT) * TEMPS_PAR_MESURE;
}

// La boucle demandée ; 0 : plus longue que ce que la machine enregistre. (Huit
// secondes justes, deux mesures à 60, en font deux trames de plus : elles partent.)
static uint32_t boucle_ici(void)
{
    const uint32_t nb = trames_de_la_prise(TEMPS_PAR_MESURE * mesures_ici(), son_valeur(R_PLAY_TEMPO));
    const uint32_t max = prise_gardee_max();
    return nb <= max ? nb : nb <= max + 8 ? max : 0;
}

// Le temps qu'on entend, depuis le premier clic ; −1 : pas encore.
static int temps_entendu(void)
{
    const int32_t t = (int32_t)(labo_trames_sorties() - L.debut) - RETARD;
    return t < 0 ? -1 : (int)((uint64_t)t * (uint32_t)L.tempo * TOPS_PAR_TRAME / (60u * (uint64_t)HORLOGE_BUS));
}

// Ce que dure la prise, et où elle en est, en trames : LENGTH, ou les mesures.
static uint32_t longueur_ici(void)
{
    if (R.type == TYPE_LOOP)
        return trames_de_la_prise(TEMPS_PAR_MESURE * mesures_ici(), son_valeur(R_PLAY_TEMPO));
    return (uint32_t)loi_micro_s(son_valeur(R_MICRO_LENGTH)) * prise_freq();
}

static uint32_t prises_ici(void)
{
    const capture_t *c = micro_capture();
    const uint32_t max = longueur_ici(), avance = R.type == TYPE_LOOP ? L.avance : 0;
    if (c->etat != CAPTURE_PREND && c->etat != CAPTURE_FINIE)
        return 0;
    const uint32_t nb = c->nb > avance ? c->nb - avance : 0;
    return nb < max ? nb : max;
}

// ---------------------------------------------------------------------------
// Y : la prise, jouée telle quelle, à sa fréquence

static void finir_ecoute(void)
{
    if (!R.ecoute)
        return;
    R.ecoute = false;
    phrase_arreter();
    labo_silence();
    labo_sample(NULL);
    labo_son(son());            // le son en cours reprend sa source
    vue_prise_tete(-1);
    R.tete = -1;
}

static void ecouter(void)
{
    finir_ecoute();
    phrase_arreter();
    labo_silence();
    son_t s;
    son_init(&s);
    labo_son(&s);
    R.sample = (sample_t){ .frequence = prise_freq() > SAMPLE_FREQ_DEMI ? SAMPLE_FREQ_PLEINE : SAMPLE_FREQ_DEMI,
                           .canaux = 1, .nb_zones = 1 };
    R.sample.zones[0] = (sample_zone_t){ .ech = tampon + prise.debut, .tete = prise.fin - prise.debut, .racine = 60,
                                         .derniere = 127 };
    if (!labo_sample(&R.sample))
    {
        labo_son(son());
        return;
    }
    labo_note_on(60, 127);
    R.ecoute = true;
    R.ecoute_blocs = labo_blocs();
}

// ---------------------------------------------------------------------------
// Y tenu, prêt : la note de GUIDE, pour chanter dessus. Le Lab n'écoute pas
// pendant : il entendrait le haut-parleur.

#define SOURD 8                 // les images où le guide résonne encore
#define GUIDE_FORME 2           // un triangle (Tri, dans la table) : une note franche, sans éclat

static void guide_commencer(void)
{
    son_t s;
    son_init(&s);
    son_ecrire(&s, P_FORME1, GUIDE_FORME);
    son_ecrire(&s, P_FORME2, GUIDE_FORME);
    labo_muet(false);
    labo_silence();
    labo_son(&s);
    labo_note_on(son_valeur(R_MICRO_GUIDE), 100);
    R.guide = true;
}

static void guide_finir(void)
{
    if (!R.guide)
        return;
    R.guide = false;
    R.sourd = SOURD;
    labo_silence();
    labo_son(son());
    labo_muet(true);
}

// À la place de micro_avancer. L'écoute reprend où elle en était, sans repartir de
// zéro : elle prendrait pour du souffle la voix qui chante déjà sur le guide.
static void entendre(void)
{
    if (R.guide || R.sourd > 0)
    {
        micro_avancer();
        E.note = PRISE_SANS_NOTE;
        R.sourd -= !R.guide;
        return;
    }
    ecoute_micro(&E);
}

// ---------------------------------------------------------------------------
// Les états

static void montrer_la_vue(void);

// Prêt : le micro s'ouvre, le Lab se tait, la phrase s'arrête.
static void pret(void)
{
    finir_ecoute();
    guide_finir();
    R.sourd = 0;
    R.type = (uint8_t)type_ici();
    R.propose = -1;
    phrase_arreter();
    labo_muet(true);
    micro_fermer();             // tout repart de zéro, s'il était ouvert
    R.etat = micro_ouvrir() ? ETAT_PRET : ETAT_SANS_MICRO;
    if (R.etat == ETAT_PRET)
        micro_regler_gain(son_valeur(R_MICRO_GAIN));
    else
        labo_muet(false);
    ecoute_ouvrir(&E);
    poser_cases(R.etat == ETAT_PRET ? R.type : -1);
    page_focus_lever();
    for (int k = 0; k < NB_CASES; k++)
        if (CASES[k] == TYPES[R.type].tient)
            page_focus_poser(k);
    haut_nommer(NULL, 0, 0);
    vue_prise_montrer(NULL, 0, NULL);
    R.images = 0;
    R.db = prise_db(0);
    R.sans_memoire = false;
    R.montre_case = 0;
    R.focus = page_focus();
    R.valeurs = valeurs_des_cases();
    montrer_la_vue();
}

// LOOP : le micro prend, un peu avant le premier temps.
static void prendre_la_boucle(uint32_t avance)
{
    R.etat = ETAT_PREND;
    L.avance = avance;
    micro_prendre(tampon, L.trames, DEPART_TENU);
    // La capture s'arrête seule sur la dernière trame de la boucle, ce qui est de trop
    // au début compris : au-delà de la longueur que micro_prendre borne, le tampon a
    // la place (prise_avant). Comme ecoute_micro, on écrit dans la capture de micro.c.
    capture_t *c = (capture_t *)micro_capture();
    c->trames = c->max = avance + L.trames;
}

static void commencer_la_boucle(void)
{
    L.tempo = son_valeur(R_PLAY_TEMPO);
    L.decompte = decompte_ici();
    L.mesures = son_valeur(R_MICRO_BARS);
    L.trames = boucle_ici();
    L.battus = 0;
    L.avance = 0;
    L.debut = labo_trames_sorties();
    poser_cases(-1);
    R.etat = ETAT_COMPTE;
    if (L.decompte == 0)
    {
        L.debut -= RETARD;      // rien à attendre : le premier temps est là
        prendre_la_boucle(0);
    }
}

// À chaque image du décompte : les clics, puis la prise.
static void compter_la_boucle(void)
{
    const uint32_t ici = labo_trames_sorties() - L.debut;
    if (L.battus < L.decompte && ici + DEMI_IMAGE >= trames_du_son(L.battus, L.tempo))
    {
        labo_clic(L.battus % TEMPS_PAR_MESURE == 0);
        L.battus++;
    }
    const uint32_t premier = trames_du_son(L.decompte, L.tempo) + RETARD;
    if (ici + RETARD_MAX < premier)
        return;
    const uint32_t reste = premier > ici ? premier - ici : 0;
    prendre_la_boucle(prise_freq() > SAMPLE_FREQ_DEMI ? reste : reste / 2);
}

static void commencer(bool par_a)
{
    guide_finir();
    R.sourd = 0;
    prise_prete = false;
    if (R.type == TYPE_LOOP && !boucle_ici())
        return;                 // plus long que la machine : la page le dit
    const uint32_t trames = R.type == TYPE_LOOP ? boucle_ici() : longueur_ici();
    R.sans_memoire = !reserver_tampon(trames);
    if (R.sans_memoire)
        return;                 // on reste prêt, et la page le dit
    if (R.type == TYPE_LOOP)
    {
        commencer_la_boucle();
        return;
    }
    R.par_a = par_a;
    R.depart = son_valeur(R_MICRO_START) == MICRO_SOUND ? DEPART_SON : DEPART_TENU;
    R.etat = ETAT_PREND;
    poser_cases(-1);
    micro_prendre(tampon, trames, R.depart);
}

// La capture est arrêtée ou pleine : la traiter, ou revenir à prêt.
static void finir(void)
{
    const capture_t *c = micro_capture();
    if (c->etat != CAPTURE_FINIE || c->nb < COURTE)
    {
        // Lâché avant le premier son, ou un simple toucher : pas de prise.
        pret();
        return;
    }
    uint32_t nb = c->nb;
    micro_fermer();
    R.etat = ETAT_TRAITE;
    R.ecoutee = false;
    if (R.type == TYPE_LOOP)
    {
        nb = L.trames;
        memmove(tampon, tampon + L.avance, nb * sizeof(*tampon));
        R.depart = DEPART_TENU;
    }
    prise_commencer(&prise, tampon, nb, R.depart);
    vue_prise_montrer(tampon, nb, NULL);
    montrer_la_vue();
}

static void arreter(void)
{
    micro_arreter();
    if (!R.guide)
        ecoute_micro(&E);       // ce que le micro avait encore à rendre
    finir();
}

// Une étape par image, comme le traitement : la prise se coupe et se remonte, puis
// le Lab l'écoute. Sur une machine forte, où une prise peut durer une minute,
// plusieurs. Faux : c'est fini.
static bool traiter(void)
{
    for (int k = labo_est_forte() ? 6 : 1; k > 0; k--)
    {
        if (!R.ecoutee)
        {
            if (prise_avancer(&prise))
                continue;
            // Une LOOP garde tout ce qu'elle a pris : ses mesures, le silence compris.
            if (R.type == TYPE_LOOP)
            {
                prise.debut = 0;
                prise.fin = prise.nb;
            }
            // Une LOOP, un CLOUD, une TAPE peuvent être n'importe quoi : rien à en dire.
            if (R.type == TYPE_LOOP || R.type == TYPE_CLOUD || R.type == TYPE_TAPE)
                return false;
            R.ecoutee = true;
            ecoute_commencer(&E, &prise);
        }
        else if (!ecoute_avancer(&E))
        {
            return false;
        }
    }
    return true;
}

static bool trop_forte(void)
{
    return prise.trop_forte && !prise.vide;
}

static void traitee(void)
{
    prise_prete = true;
    R.essai++;
    R.etat = ETAT_PRISE;
    // Le Lab entend autre chose : à dire si ce type-là est livré. (Trop forte, c'est
    // cela d'abord qu'il faut dire.)
    R.propose = -1;
    if (R.ecoutee && !prise.vide && !trop_forte())
    {
        const int entendu = ecoute_proposer(&E, (ecoute_type_t)R.type);
        if (entendu != R.type && type_livre(entendu))
            R.propose = (int8_t)entendu;
    }
    prise_barres(tampon, prise.nb, onde, CAPTURE_BARRES);
    vue_prise_montrer(tampon, prise.nb, &prise);
    // En haut, la prise telle que KEEP la garderait : mono, 16 bits.
    if (!prise.vide)
    {
        char nom[NOM_MAX];
        snprintf(nom, sizeof(nom), "Take %d", R.numero);
        haut_nommer(nom, FORME_SAMPLE, (prise.fin - prise.debut) * 2);
    }
    labo_silence();             // ce qu'on a demandé pendant qu'il se taisait
    labo_muet(false);
    montrer_la_vue();
}

// AGAIN : une prise trop forte recommence un cran de GAIN plus bas.
static void encore(void)
{
    if (trop_forte() && micro_gain_reglable() && son_valeur(R_MICRO_GAIN) > 0)
        son_regler(R_MICRO_GAIN, son_valeur(R_MICRO_GAIN) - 1);
    pret();
}

// Ce que le type change à ce que KEEP propose. Une NOTE part avec sa boucle ; les
// autres prennent toute la prise, la boucle proposée restant à portée de LOOP.
static void donner_le_type(son_t *s, int type)
{
    if (type == TYPE_NOTE)
        return;                 // une prise neuve en est une
    son_ecrire(s, R_TYPE, type);
    if (son_lire(s, R_REC_LOOP) != REC_LOOP_OFF)
    {
        // END, comme prise_garder le met à une prise sans boucle : le centième d'après.
        const uint32_t max = prise_gardee_max(), trop = prise.nb > max ? prise.nb - max : 0;
        const uint32_t fin = prise.fin - (trop < prise.debut ? trop : prise.debut);
        son_ecrire(s, R_REC_LOOP, REC_LOOP_OFF);
        son_ecrire(s, R_REC_END, (int)((fin * 100 + prise_freq() - 1) / prise_freq()));
    }
    // Autant de tranches que de coups comptés.
    if (type == TYPE_KIT && R.ecoutee)
        son_ecrire(s, R_SLICE_COUNT, borner(E.nb_coups, 2, 16));
    if (type == TYPE_LOOP && R.type == TYPE_LOOP)
    {
        const int temps = TEMPS_PAR_MESURE * loi_mesures(L.mesures);
        son_ecrire(s, R_REC_START, 0);
        son_ecrire(s, R_REC_END, son_max(s, R_REC_END));
        son_ecrire(s, R_LOOP_TEMPO, 10 * L.tempo);
        son_ecrire(s, R_LOOP_BARS, L.mesures);
        prise_tempo_poser(1000u * (uint32_t)L.tempo, (uint16_t)temps);
    }
    // Une boucle qu'on n'a pas prise au clic, et que le Lab a reconnue : son tempo, et
    // les mesures qui y tiennent, du premier temps entendu.
    else if (type == TYPE_LOOP && E.milli_bpm && E.temps >= TEMPS_PAR_MESURE)
    {
        int bars = 0;
        while (bars < 3 && TEMPS_PAR_MESURE * loi_mesures(bars + 1) <= E.temps)
            bars++;
        const int temps = TEMPS_PAR_MESURE * loi_mesures(bars);
        const uint32_t fin = E.debut + (uint32_t)((uint64_t)(E.fin - E.debut) * (uint32_t)temps / (uint32_t)E.temps);
        son_ecrire(s, R_REC_END, (int)(((uint64_t)fin * 100 + prise_freq() / 2) / prise_freq()));
        son_ecrire(s, R_REC_START, (int)((uint64_t)E.debut * 100 / prise_freq()));
        son_ecrire(s, R_LOOP_TEMPO, (int)((E.milli_bpm + 50) / 100));
        son_ecrire(s, R_LOOP_BARS, bars);
        prise_tempo_poser(E.milli_bpm, (uint16_t)temps);
    }
}

// KEEP, une fois la question des changements répondue : la prise devient la
// source d'un son neuf, du type choisi, et la page de ce type s'ouvre.
static void garder(void)
{
    if (!prise_prete)
        return;
    finir_ecoute();
    son_t s;
    son_init(&s);
    snprintf(s.nom, NOM_MAX, "Take %d", R.numero);
    if (!prise_garder(&prise, &s))
        return;
    donner_le_type(&s, R.garde);
    prise_prete = false;
    rendre_tampon();            // la prise gardée est une copie
    char quoi[32];
    snprintf(quoi, sizeof(quoi), "%s kept", s.nom);
    R.numero++;
    son_garder_play(&s);
    son_charger(&s, quoi);
    page_rail(LIEU_SYNTH, 0);
}

// ---------------------------------------------------------------------------
// La page

static void ouvrir(void)
{
    R.ecoute = R.guide = false;
    pret();
}

static void fermer(void)
{
    finir_ecoute();
    guide_finir();
    micro_fermer();
    if (labo_est_muet())
    {
        labo_silence();
        labo_muet(false);
    }
    // La vue retrouve la prise gardée, pas celle qu'on abandonne.
    uint32_t nb = 0;
    const int16_t *pcm = prise_de(son()) ? prise_gardee(&nb) : NULL;
    vue_prise_montrer(pcm, nb, NULL);
    // Plus rien ne le lit : ni le micro, ni le synthé, ni la vue. Mais une prise
    // qu'on allait garder attend peut-être que le son d'avant soit enregistré
    // (SAVE FIRST) : elle reste jusqu'à la suivante.
    if (!prise_prete)
        rendre_tampon();
    poser_cases(TYPE_NOTE);     // hors de la page, les réglages du micro
}

// Des dixièmes de seconde.
static int dixiemes(uint32_t trames)
{
    // (Borné : la fréquence n'est plus une constante, le compilateur ne sait plus que les textes tiennent.)
    uint32_t d = (trames * 10u + prise_freq() / 2) / prise_freq();
    return d > 9999 ? 9999 : (int)d;
}

static void dire_prise(void)
{
    char t[12], n1[32];
    if (prise.vide)
    {
        haut_dire("TAKE", "–", "", "Only noise came in.", micro_gain_reglable() ? "Get closer, or raise" : "Get closer to the",
                  micro_gain_reglable() ? "GAIN." : "microphone.", -1);
        return;
    }
    if (trop_forte())
    {
        haut_dire("PEAK", "Clipped", "", "The top of the wave is", "cut flat where marked:", "it will sound harsh.", -1);
        return;
    }
    if (R.propose >= 0)
    {
        haut_dire("THE LAB HEARS", type_un_grand(R.propose), "", "It only proposes. A take", "can change type later:",
                  "TYPE, in SYNTH.", -1);
        return;
    }
    int d = dixiemes(prise.fin - prise.debut), db = prise_db(prise.crete);
    snprintf(t, sizeof(t), "%d.%d", d / 10, d % 10);
    snprintf(n1, sizeof(n1), "Peak %s%d dB before,", db < 0 ? "–" : "", db < 0 ? -db : db);
    haut_dire("TAKE", t, "s", n1, "full level now.", "KEEP: shape it.", -1);
}

// Prêt : la note entendue (NOTE, WAVE), le tempo (LOOP), sinon le niveau.
static void dire_pret(void)
{
    const char *const *n = TYPES[R.type].notes;
    char v[24], u[16], n2[32], n3[32];
    if (R.type == TYPE_LOOP)
    {
        const int tempo = son_valeur(R_PLAY_TEMPO), min = son_min(son(), R_PLAY_TEMPO), max = son_max(son(), R_PLAY_TEMPO);
        static const char *const BARS[] = { "one bar", "two bars", "four bars", "eight bars" };
        snprintf(v, sizeof(v), "%d", tempo);
        snprintf(n2, sizeof(n2), "take is cut to exactly");
        snprintf(n3, sizeof(n3), "%s: no trimming.", BARS[borner(son_valeur(R_MICRO_BARS), 0, 3)]);
        haut_dire("TEMPO", v, "BPM", n[0], n2, n3, (tempo - min) * 1000 / (max - min));
        return;
    }
    if (chante(R.type))
    {
        const bool la = E.note != PRISE_SANS_NOTE && !R.guide && R.sourd == 0;
        strcpy(v, "–");
        u[0] = 0;
        if (R.guide)
            reglage_texte(R_MICRO_GUIDE, son_valeur(R_MICRO_GUIDE), v, u);
        else if (la)
        {
            texte_note(E.note, v);
            snprintf(u, sizeof(u), "%s%d c", E.centiemes < 0 ? "–" : E.centiemes > 0 ? "+" : "", abs(E.centiemes));
        }
        haut_dire(R.guide ? "THE GUIDE" : "NOTE HEARD", v, u, n[0], n[1], n[2], -1);
        return;
    }
    snprintf(v, sizeof(v), "%s%d", R.db < 0 ? "–" : "", abs(R.db));
    haut_dire("LEVEL", v, "dB", n[0], n[1], n[2], borner((R.db + 40) * 25, 0, 1000));
}

// Une LOOP qui se compte, puis se prend.
static void dire_boucle(int pour_mille)
{
    char v[16], u[16];
    const int temps = temps_entendu() - L.decompte;
    if (temps < 0)
    {
        const int k = temps + L.decompte;
        snprintf(v, sizeof(v), "%d", (k < 0 ? 0 : k) + 1);
        snprintf(u, sizeof(u), "of %d", L.decompte);
        haut_dire("COUNT IN", v, u, "The click goes silent", "when the take begins:", "then watch the beats.", 0);
        return;
    }
    const int mesures = mesures_ici(), m = temps / TEMPS_PAR_MESURE;
    snprintf(v, sizeof(v), "%d", (m < mesures ? m : mesures - 1) + 1);
    snprintf(u, sizeof(u), "of %d", mesures);
    haut_dire("BAR", v, u, "Follow the beats below:", "a click you hear would", "be in the take.", pour_mille);
}

// Ce que l'écran du haut écrit en grand, selon l'état.
static void dire(void)
{
    char v[24], n1[32];
    const capture_t *c = micro_capture();
    switch (R.etat)
    {
        case ETAT_PRET:
        {
            if (R.montre_case > 0)
            {
                haut_taire();   // le réglage qu'on vient de toucher
                return;
            }
            dire_pret();
            return;
        }
        case ETAT_COMPTE:
        case ETAT_PREND:
        {
            uint32_t max = longueur_ici(), nb = prises_ici();
            int pour_mille = (int)((uint64_t)nb * 1000u / max);
            if (R.type == TYPE_LOOP)
            {
                dire_boucle(pour_mille);
                return;
            }
            int d = dixiemes(nb), m = dixiemes(max);
            snprintf(v, sizeof(v), "%d.%d", d / 10, d % 10);
            snprintf(n1, sizeof(n1), "of %d.%d s", m / 10, m % 10);
            if (c->etat == CAPTURE_ATTEND)
            {
                haut_dire("RECORDING", v, "s", "Waiting for the first", "sound. Release to", "cancel.", 0);
                return;
            }
            if (R.type == TYPE_KIT)
            {
                snprintf(v, sizeof(v), "%d", E.nb_coups);
                haut_dire("HITS", v, "so far", "Each hit becomes a key.", "A gap between two hits", "helps the Lab cut them.",
                          pour_mille);
                return;
            }
            haut_dire("RECORDING", v, "s", n1, "The phrase stops", "while the mic is open.", pour_mille);
            return;
        }
        case ETAT_TRAITE:
            haut_dire("TAKE", "...", "", "Reading the take.", "", "", -1);
            return;
        case ETAT_PRISE:
            dire_prise();
            return;
        default:
            haut_dire("RECORD", "–", "", "The microphone does", "not answer.", "", -1);
            return;
    }
}

static void tache(void)
{
    if (R.etat == ETAT_PRET || R.etat == ETAT_COMPTE || R.etat == ETAT_PREND)
    {
        // Le bouton de lecture : la phrase ne s'entendrait pas, et elle
        // reprendrait toute seule au retour du son.
        if (phrase_joue())
        {
            phrase_arreter();
            labo_silence();
        }
        entendre();
        if (R.etat == ETAT_COMPTE)
            compter_la_boucle();
    }
    if (R.guide && !(keysHeld() & KEY_Y))
        guide_finir();
    if (R.etat == ETAT_PRET)
    {
        if (micro_gain_reglable() && micro_gain() != son_valeur(R_MICRO_GAIN))
            micro_regler_gain(son_valeur(R_MICRO_GAIN));
        if (R.images++ % 6 == 0)
            R.db = prise_db(micro_capture()->crete);
        // Un réglage touché : il s'écrit en grand, le temps de le lire.
        const stylet_t *s = k_stylet();
        int focus = page_focus();
        uint32_t valeurs = valeurs_des_cases();
        if (R.montre_case > 0)
            R.montre_case--;
        if ((focus >= 0 && focus != R.focus) || valeurs != R.valeurs || (s && s->genre == CIBLE_CASE))
            R.montre_case = MONTRE_CASE;
        R.focus = focus;
        R.valeurs = valeurs;
    }
    if (R.etat == ETAT_PREND && micro_capture()->etat == CAPTURE_FINIE)
        finir();                // pleine
    else if (R.etat == ETAT_TRAITE && !traiter())
        traitee();
    if (R.ecoute)
    {
        // Deux trames de son pour une de la prise, à 16 kHz ; une, à 32.
        uint32_t t = prise.debut + (labo_blocs() - R.ecoute_blocs) * BLOC / (prise_freq() > SAMPLE_FREQ_DEMI ? 1 : 2);
        vue_prise_tete(t < prise.fin ? (int32_t)t : -1);
        R.tete = t < prise.fin ? (int32_t)t : -1;
        if (t >= prise.fin + prise_freq() / 10)
            finir_ecoute();
    }
    // La vue des coupes : ce qui y bouge se relit quinze fois par seconde.
    static int images;
    if (++images >= CADENCE_VUE)
    {
        images = 0;
        if (!feuille_ouverte())
            montrer_la_vue();
    }
    if (!feuille_ouverte())     // la question de KEEP a le sien
        dire();
}

// ---------------------------------------------------------------------------
// L'écran du haut : la vue « prise » du micro et de la prise, ou la vue « coupes »
// quand il y a de quoi compter (les coups d'un KIT, les syllabes d'une TALK, les
// mesures d'une LOOP)

// « 2 BARS · 3.9 S »
static void texte_boucle(char *t, size_t n)
{
    const int m = mesures_ici(), d = dixiemes(longueur_ici());
    snprintf(t, n, "%d BAR%s · %d.%d S", m, m == 1 ? "" : "S", d / 10, d % 10);
}

static void vue_de_la_boucle(void)
{
    const capture_t *c = micro_capture();
    char droite[24];
    texte_boucle(droite, sizeof(droite));
    const bool prend = R.etat == ETAT_PREND && c->etat == CAPTURE_PREND;
    vue_coupes_t *v = vue_coupes_neuve(R.etat == ETAT_PRISE || R.etat == ETAT_TRAITE ? "THE TAKE"
                                   : prend ? "MICROPHONE · RECORDING" : "MICROPHONE · LISTENING", droite);
    vue_coupes_mesures(mesures_ici());
    for (int i = 0; i < COUPES_BARRES; i++)
    {
        if (R.etat == ETAT_PRISE)
            v->v[i] = onde[i];
        else if (prend)
        {
            // La capture commence un peu avant le premier temps.
            const uint32_t t = L.avance + (uint32_t)((uint64_t)L.trames * (unsigned)(2 * i + 1) / (2 * COUPES_BARRES));
            v->v[i] = c->barres[(uint64_t)t * CAPTURE_BARRES / c->max];
        }
        else if (R.etat != ETAT_TRAITE)
            v->v[i] = c->ecoute[(c->ecoute_tete + i) % CAPTURE_BARRES];
    }
    if (prend)
        v->tete = (int16_t)((uint64_t)prises_ici() * (VUE_L - 1) / L.trames);
    else if (R.tete >= 0)
        v->tete = (int16_t)((uint64_t)(uint32_t)R.tete * (VUE_L - 1) / prise.nb);
}

// Les coups pendant qu'ils se comptent.
static void vue_des_coups(void)
{
    const capture_t *c = micro_capture();
    char droite[16];
    snprintf(droite, sizeof(droite), "UP TO %d S", loi_micro_s(son_valeur(R_MICRO_LENGTH)));
    vue_coupes_t *v = vue_coupes_neuve("MICROPHONE · RECORDING", droite);
    memcpy(v->v, c->barres, COUPES_BARRES);
    v->axe = 44;
    v->demi = 40;
    v->tete = (int16_t)((uint64_t)c->nb * (VUE_L - 1) / c->max);
    for (int i = 0; i < E.nb_coups; i++)
        vue_coupes_place(E.coups[i].ou, c->max, 0);
}

// Ce que compte la prise finie : ses coups, ses syllabes ; 0 : rien.
static int comptees(const ecoute_attaque_t **places)
{
    const int type = R.propose >= 0 ? R.propose : R.type;
    if (R.etat != ETAT_PRISE || !R.ecoutee || prise.vide || trop_forte())
        return 0;
    *places = type == TYPE_TALK ? E.syllabes : E.coups;
    return type == TYPE_TALK ? E.nb_syllabes : type == TYPE_KIT ? E.nb_coups : 0;
}

static bool gardee(int trait)
{
    const uint32_t milieu = (uint32_t)((uint64_t)prise.nb * (unsigned)(2 * trait + 1) / (2 * CAPTURE_BARRES));
    return !prise.vide && milieu >= prise.debut && milieu < prise.fin;
}

static void vue_de_la_prise(const ecoute_attaque_t *places, int n)
{
    char titre[40], droite[20];
    const int d = dixiemes(prise.fin - prise.debut);
    snprintf(titre, sizeof(titre), "THE TAKE · %d %s%s FOUND", n, places == E.syllabes ? "SYLLABLE" : "HIT", n == 1 ? "" : "S");
    snprintf(droite, sizeof(droite), "%d.%d S · %s K", d / 10, d % 10, prise_freq() > SAMPLE_FREQ_DEMI ? "32" : "16");
    vue_coupes_t *v = vue_coupes_neuve(titre, droite);
    memcpy(v->v, onde, COUPES_BARRES);
    for (int i = 0; i < COUPES_BARRES; i++)
        v->gris[i] = !gardee(i);
    for (int i = 0; i < n; i++)
        vue_coupes_place(places[i].ou, prise.nb, i + 1);
    if (R.tete >= 0)
        v->tete = (int16_t)((uint64_t)(uint32_t)R.tete * (VUE_L - 1) / prise.nb);
}

static void montrer_la_vue(void)
{
    const ecoute_attaque_t *places = NULL;
    const int n = comptees(&places);
    const char *vue = "coupes";
    if (R.etat == ETAT_SANS_MICRO || (R.etat == ETAT_PRISE && prise.vide))
        vue = "prise";
    else if (R.type == TYPE_LOOP && !(R.etat == ETAT_PRISE && trop_forte()))
        vue_de_la_boucle();
    else if (R.type == TYPE_KIT && R.etat == ETAT_PREND && micro_capture()->etat == CAPTURE_PREND)
        vue_des_coups();
    else if (n > 0)
        vue_de_la_prise(places, n);
    else
        vue = "prise";
    if (strcmp(haut_vue_nom(), vue))
        haut_vue(vue);
}

// ---------------------------------------------------------------------------
// Le dessin

static void dessiner_titre(const char *gauche, const char *droite)
{
    if (!k_zone(K_CLE(1), sig_texte(sig_texte(sig(1, R.etat), gauche), droite)))
        return;
    k_effacer(MARGE, 29, LARGE, 12);
    k_texte(MARGE, 31, F_CAP, K_SECOND, gauche);
    k_texte_droite(MARGE + LARGE, 31, F_CAP, K_SECOND, droite);
}

// Le bouton qu'on tient : un rond qu'on enfonce en carré.
static void dessiner_micro(bool en_cours)
{
    k_cible(CIBLE_BOUTON, B_MICRO, BOUTON_MIC_X, BOUTON_MIC_Y, BOUTON_MIC_L, BOUTON_MIC_H);
    if (!k_zone(K_CLE(2), sig(2, en_cours)))
        return;
    k_effacer(BOUTON_MIC_X, BOUTON_MIC_Y, BOUTON_MIC_L, BOUTON_MIC_H);
    if (en_cours)
    {
        d_arrondi(BOUTON_MIC_X, BOUTON_MIC_Y, BOUTON_MIC_L, BOUTON_MIC_H, 8, K_BLANC);
        d_arrondi(BOUTON_MIC_X + 25, BOUTON_MIC_Y + 15, 14, 14, 2, K_NOIR);
    }
    else
    {
        d_cadre(BOUTON_MIC_X, BOUTON_MIC_Y, BOUTON_MIC_L, BOUTON_MIC_H, 8, K_BLANC);
        d_arrondi(BOUTON_MIC_X + 25, BOUTON_MIC_Y + 15, 14, 14, 7, K_BLANC);
    }
}

static void dessiner_consigne(const char *texte, couleur_t c)
{
    if (!k_zone(K_CLE(3), sig_texte(sig(3, c), texte)))
        return;
    k_effacer(MARGE, 91, LARGE, 12);
    k_texte_centre(MARGE, 93, LARGE, F_CAP, c, texte);
}

static void dessiner_barre_du_temps(void)
{
    const uint32_t max = longueur_ici();
    const int fin = dixiemes(max), w = (int)((uint64_t)prises_ici() * LARGE / max);
    if (k_zone(K_CLE(4), sig(4, (uint32_t)w)))
    {
        k_effacer(MARGE, 115, LARGE, 3);
        k_filet(MARGE, 116, LARGE);
        d_rect(MARGE, 115, w, 3, K_BLANC);
    }
    if (k_zone(K_CLE(5), sig(5, (uint32_t)fin)))
    {
        char t[12];
        snprintf(t, sizeof(t), "%d.%d S", fin / 10, fin % 10);
        k_effacer(MARGE, 120, LARGE, 11);
        k_texte(MARGE, 122, F_CAP, K_SECOND, "0");
        k_texte_droite(MARGE + LARGE, 122, F_CAP, K_SECOND, t);
    }
}

// Le clic qui se voit : les quatre temps de la mesure, celui d'ici en blanc (le
// premier plus haut). Au décompte comme pendant la prise.
static void dessiner_les_temps(void)
{
    const int temps = temps_entendu();
    for (int k = 0; k < TEMPS_PAR_MESURE; k++)
    {
        const bool ici = temps >= 0 && temps % TEMPS_PAR_MESURE == k;
        const int x = MARGE + k * CASE_PAS_X, haut = k ? 3 : 0;
        if (!k_zone(K_CLE(8 + k), sig(8, (uint32_t)ici)))
            continue;
        k_effacer(x, TEMPS_Y, CASE_L, TEMPS_H);
        if (ici)
            d_arrondi(x, TEMPS_Y + haut, CASE_L, TEMPS_H - 2 * haut, 2, K_BLANC);
        else
            d_cadre(x, TEMPS_Y + haut, CASE_L, TEMPS_H - 2 * haut, 2, K_MARQUE);
    }
}

// La prise entière : claire ce qu'on garde, grise ce qu'on coupe ; ses deux bords,
// ou les coups (les syllabes) que le Lab y a comptés.
static void dessiner_onde(bool bords)
{
    if (!k_zone(K_CLE(6), sig(sig(6, (uint32_t)R.essai), (uint32_t)bords)))
        return;
    k_effacer(MARGE, ONDE_Y, LARGE, ONDE_H);
    d_rect(MARGE, ONDE_AXE, LARGE, 1, K_FILET);
    for (int i = 0; i < CAPTURE_BARRES; i++)
    {
        const bool garde = gardee(i);
        int h = (onde[i] * ONDE_DEMI + 127) / 255;
        d_rect(MARGE + i * LARGE / CAPTURE_BARRES, ONDE_AXE - h, 1, 2 * h + 1, garde ? K_TEXTE : K_MARQUE);
    }
    const ecoute_attaque_t *places = NULL;
    const int n = bords ? comptees(&places) : 0;
    for (int i = 0; i < n; i++)
    {
        const int x = MARGE + (int)((uint64_t)places[i].ou * LARGE / prise.nb) - 1;
        k_tirets(x < MARGE ? MARGE : x, ONDE_Y, x < MARGE ? MARGE : x, ONDE_Y + ONDE_H - 1, 2, 4, K_BLANC);
    }
    if (bords && n == 0 && R.type != TYPE_LOOP)
    {
        int debut = (int)((uint64_t)prise.debut * LARGE / prise.nb), fin = (int)((uint64_t)prise.fin * LARGE / prise.nb);
        fin = fin > LARGE - 1 ? LARGE - 1 : fin;
        k_tirets(MARGE + debut, ONDE_Y, MARGE + debut, ONDE_Y + ONDE_H - 1, 2, 4, K_BLANC);
        k_tirets(MARGE + fin, ONDE_Y, MARGE + fin, ONDE_Y + ONDE_H - 1, 2, 4, K_BLANC);
    }
}

static void dessiner_phrases(const char *une, couleur_t c, const char *deux)
{
    if (!k_zone(K_CLE(7), sig_texte(sig_texte(sig(7, c), une), deux)))
        return;
    k_effacer(MARGE, 97, LARGE, 30);
    k_texte_l(MARGE, 100, LARGE, F_TEXTE, c, une);
    k_texte_l(MARGE, 113, LARGE, F_TEXTE, K_SECOND, deux);
}

static void dessiner_la_prise(void)
{
    if (prise.vide)
    {
        dessiner_titre("THE TAKE", "");
        dessiner_onde(false);
        dessiner_phrases("Nothing heard.", K_BLANC, "Only noise came in: try again.");
        k_bouton(B_ENCORE, 188, 140, 60, 18, "AGAIN", BOUTON_PLEIN);
        return;
    }
    dessiner_titre("THE TAKE", "Y PLAYS IT");
    if (trop_forte())
    {
        bool baisse = micro_gain_reglable() && son_valeur(R_MICRO_GAIN) > 0;
        dessiner_onde(false);
        dessiner_phrases("Too loud: the take clips.", K_BLANC,
                         baisse ? "AGAIN records with GAIN one step lower." : "AGAIN, further from the microphone.");
        k_bouton(B_GARDER, 8, 140, 84, 18, "KEEP ANYWAY", BOUTON_CONTOUR);
        k_bouton(B_ENCORE, 188, 140, 60, 18, "AGAIN", BOUTON_PLEIN);
        return;
    }
    char une[64];
    dessiner_onde(true);
    if (R.propose >= 0)
    {
        char deux[64], note[24], autre[24];
        snprintf(deux, sizeof(deux), "Recorded as %s. It sounds like %s.", type_un(R.type), type_un(R.propose));
        dessiner_phrases(E.pourquoi, K_BLANC, deux);
        snprintf(note, sizeof(note), "KEEP AS %s", type_mot(R.type));
        snprintf(autre, sizeof(autre), "KEEP AS %s", type_mot(R.propose));
        k_bouton(B_ENCORE, 8, 140, 52, 18, "AGAIN", BOUTON_CONTOUR);
        k_bouton(B_GARDER, 66, 140, 84, 18, note, BOUTON_CONTOUR);
        k_bouton(B_GARDER_AUTRE, 164, 140, 84, 18, autre, BOUTON_PLEIN);
        return;
    }
    int garde = dixiemes(prise.fin - prise.debut), de = dixiemes(prise.nb);
    if (R.type == TYPE_LOOP)
    {
        const int m = mesures_ici();
        snprintf(une, sizeof(une), "%d bar%s at %d BPM: %d.%d s.", m, m == 1 ? "" : "s", L.tempo, de / 10, de % 10);
        dessiner_phrases(une, K_TEXTE, "Cut on the click, level brought up.");
    }
    else
    {
        snprintf(une, sizeof(une), "%d.%d s kept of %d.%d s.", garde / 10, garde % 10, de / 10, de % 10);
        dessiner_phrases(une, K_TEXTE, "Silence cut at both ends, level brought up.");
    }
    k_bouton(B_ENCORE, 8, 140, 60, 18, "AGAIN", BOUTON_CONTOUR);
    k_bouton(B_GARDER, 188, 140, 60, 18, "KEEP", BOUTON_PLEIN);
}

// La consigne du type ; celle d'une LOOP compte ses clics. Ce qui empêche
// d'enregistrer passe devant, en blanc.
static void dessiner_la_consigne(void)
{
    char t[64];
    if (R.sans_memoire)
    {
        dessiner_consigne("NO MEMORY FOR THAT: A SHORTER LENGTH", K_BLANC);
        return;
    }
    if (R.type != TYPE_LOOP)
    {
        dessiner_consigne(TYPES[R.type].consigne, K_TEXTE);
        return;
    }
    const int m = mesures_ici(), clics = decompte_ici(), d = dixiemes(longueur_ici());
    const char *s = m == 1 ? "" : "S";
    const bool trop = !boucle_ici();
    if (trop)
        snprintf(t, sizeof(t), "%d BAR%s: %d.%d S · %d S AT MOST", m, s, d / 10, d % 10, (int)prise_secondes_max());
    else if (clics)
        snprintf(t, sizeof(t), "%d CLICKS, THEN %d BAR%s · IT STOPS ALONE", clics, m, s);
    else
        snprintf(t, sizeof(t), "%d BAR%s AT ONCE · IT STOPS ALONE", m, s);
    dessiner_consigne(t, trop ? K_BLANC : K_TEXTE);
}

static void dessiner(void)
{
    const char *MICRO = labo_est_forte() ? "THE MICROPHONE" : "THE DS MICROPHONE";
    char titre[24];
    snprintf(titre, sizeof(titre), "RECORD · A %s", type_mot(R.type));
    switch (R.etat)
    {
        case ETAT_PRET:
            dessiner_titre(titre, MICRO);
            dessiner_micro(false);
            dessiner_la_consigne();
            k_bouton(B_RETOUR, 188, 140, 60, 18, "BACK", BOUTON_CONTOUR);
            return;
        case ETAT_COMPTE:
        case ETAT_PREND:
            dessiner_titre(titre, MICRO);
            dessiner_micro(true);
            if (R.type == TYPE_LOOP)
            {
                dessiner_consigne(temps_entendu() < L.decompte ? "COUNT IN · TOUCH AGAIN TO CANCEL" : "RECORDING · IT STOPS ALONE",
                                  K_BLANC);
                dessiner_les_temps();
            }
            else
                dessiner_consigne(micro_capture()->etat == CAPTURE_ATTEND ? "WAITING FOR SOUND · RELEASE TO CANCEL"
                                                                         : "RECORDING · RELEASE TO STOP",
                                  K_BLANC);
            dessiner_barre_du_temps();
            return;
        case ETAT_TRAITE:
            dessiner_titre("THE TAKE", "");
            dessiner_phrases(R.ecoutee ? "Listening to the take..." : "Reading the take...", K_TEXTE, "");
            return;
        case ETAT_PRISE:
            dessiner_la_prise();
            return;
        default:
            dessiner_titre(titre, MICRO);
            dessiner_phrases("The microphone does not answer.", K_BLANC, "");
            k_bouton(B_RETOUR, 188, 140, 60, 18, "BACK", BOUTON_CONTOUR);
            return;
    }
}

// ---------------------------------------------------------------------------
// Le stylet et les touches

static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_BOUTON)
        return;
    if (s->id == B_MICRO)
    {
        // Tenu : il enregistre dès le posé, jusqu'au levé, où qu'il soit.
        // Une LOOP s'arrête seule : la toucher de nouveau l'annule.
        if (s->phase == STYLET_POSE && R.etat == ETAT_PRET)
            commencer(false);
        else if (R.type == TYPE_LOOP && (R.etat == ETAT_COMPTE || R.etat == ETAT_PREND))
        {
            if (s->phase == STYLET_POSE)
                pret();
        }
        else if (s->phase == STYLET_LEVE && R.etat == ETAT_PREND && !R.par_a)
            arreter();
        return;
    }
    if (k_appui(s, CIBLE_BOUTON, B_RETOUR))
    {
        page_ouvrir("sound_type");      // la grille d'où l'on vient
    }
    else if (R.etat == ETAT_PRISE && k_appui(s, CIBLE_BOUTON, B_ENCORE))
    {
        encore();
    }
    else if (R.etat == ETAT_PRISE && !prise.vide
             && (k_appui(s, CIBLE_BOUTON, B_GARDER) || (R.propose >= 0 && k_appui(s, CIBLE_BOUTON, B_GARDER_AUTRE))))
    {
        R.garde = s->id == B_GARDER ? R.type : (uint8_t)R.propose;
        char quoi[32];
        snprintf(quoi, sizeof(quoi), "KEEPING TAKE %d", R.numero);
        sound_perdre(quoi, garder);
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    switch (R.etat)
    {
        case ETAT_PRET:
            if (appuyees & KEY_A)
            {
                commencer(true);
            }
            else if ((appuyees & KEY_Y) && chante(R.type) && !R.guide)
            {
                guide_commencer();
            }
            // A enregistre : ce sont ↑ ↓ qui règlent la case. Sans case, la
            // croix pose le cadre (le socle).
            else if (page_focus() < 0)
            {
                return KEY_A | KEY_Y | KEY_START;
            }
            else if (appuyees & (KEY_UP | KEY_DOWN))
            {
                int place = page_focus();
                son_regler(CASES[place], son_valeur(CASES[place]) + (appuyees & KEY_UP ? 1 : -1));
            }
            return KEY_A | KEY_UP | KEY_DOWN | KEY_Y | KEY_START;
        case ETAT_COMPTE:
        case ETAT_PREND:
            if (R.type == TYPE_LOOP)
            {
                if (appuyees & KEY_A)
                    pret();
            }
            else if (R.par_a && ((lachees & KEY_A) || !(tenues & KEY_A)))
                arreter();
            return KEY_A | KEY_Y | KEY_START;
        case ETAT_TRAITE:
            return KEY_A | KEY_Y | KEY_START;
        case ETAT_PRISE:
            if ((appuyees & KEY_Y) && !prise.vide)
                ecouter();
            return KEY_Y | (R.ecoute ? KEY_START : 0);
        default:
            return KEY_A | KEY_Y | KEY_START;
    }
}

static const page_t PAGE_ =
{
    .nom = "record",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .rail = NULL,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "prise",
    .quoi = { "The microphone: hold", "to record, release,", "keep the take." },
    .cases = CASES,
    .nb_cases = sizeof(CASES) / sizeof(CASES[0]),
    .cases_y = 107,
    .ouvrir = ouvrir,
    .fermer = fermer,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
