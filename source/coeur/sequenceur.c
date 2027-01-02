// TakoTakt DS : le séquenceur, l'horloge et le MIDI.

#include <stdio.h>
#include <string.h>

#include "sequenceur.h"
#include "synthe_interne.h"     // les boucles qui suivent le tempo (boucles_repartir)

#define NB_EVTS   128
#define NB_SUITES (NB_FUTS * (FRAPPES_MAX - 1))     // les frappes d'un pas qui attendent leur trame
#define HIST_CHEF 16        // repères du chef gardés par un membre (320 ms)
#define TAILLE_FILE 256     // file MIDI sortante, en messages (puissance de 2)

enum { EVT_OFF, EVT_ON };

typedef struct
{
    uint32_t tick;
    uint8_t type, piste, note, vel, canal, sortie;
    uint8_t place;          // celle de son pas (Q.place)
    uint16_t duree;
} evt_t;

static struct
{
    projet_t *p;
    uint8_t joue;
    uint32_t tick;          // prochaine impulsion à traiter
    uint32_t acc;           // horloge interne : trames × 65536
    uint32_t spt;           // trames × 65536 par impulsion
    uint32_t trames;        // trames calculées depuis le départ
    int accord;
    uint32_t accord_debut;  // impulsion où l'accord en cours a commencé
    uint8_t progression;    // la sienne
    uint32_t coupures;      // coupures en attente de la mesure suivante (bits : seq_couper)
    // Le set (Live) : la scène qui joue et l'impulsion où elle a commencé ;
    // celle qui attend, et l'impulsion (le premier temps d'une mesure) où
    // elle partira ; le silence d'après la fin du set ; le solo et le
    // roulement, tenus.
    int scene;              // gardée aussi dans le projet (prendre_scene)
    uint32_t scene_debut;
    bool scene_choisie;     // à l'arrêt, depuis la dernière lecture
    int attente;
    uint32_t attente_tick;
    bool silence;
    int solo;
    bool roulement;
    int roulement_n;
    uint8_t nuage_dit[NB_PISTES][3];    // la place, la taille, le gel dits au synthé, + 1 (0 : lâché)
    uint8_t nuage_redit[NB_PISTES];
    bool begaie;                // le bégaiement tenu
    int32_t begaie_dit;         // les trames dites au synthé, 0 : arrêté
    uint32_t begaie_trame;      // où il est parti
    uint32_t begaie_temps;      // les temps passés depuis, quand elles ont été dites
    uint8_t arp_pos[NB_PISTES];
    uint8_t place;              // la place du pas dont on joue les notes (projet_t.places ; 0 : celle de la piste)
    // Ce qu'on entend, pour l'écran : le séquenceur décide en avance (voir
    // moteur_rendre), le pas, l'impulsion et l'accord qu'on entend le suivent.
    int pas_courant[NB_PISTES + 1];     // batterie comprise
    uint32_t vu_tick, vu_accord_debut;
    int vu_accord;
    uint8_t vu_progression;
    int vu_scene, vu_attente;
    uint32_t vu_scene_debut;
    bool vu_fini;
    uint32_t hasard;
    evt_t evts[NB_EVTS];
    int nb_evts;

    // Un pas impair que le swing place entre deux impulsions : joué à sa
    // trame, avant l'impulsion qui suit.
    bool differe;
    uint32_t differe_k;         // le pas
    uint32_t differe_trame;     // sa trame dans le flux du son
    uint8_t differe_arrondi;    // plus d'une demi-impulsion après la sienne
    uint8_t fin_moins;          // ses fins de notes : comptées d'une impulsion plus tôt

    // Les frappes d'un pas de batterie après la première (pas_t.duree) : elles
    // attendent leur trame, entre deux impulsions s'il le faut.
    struct
    {
        uint32_t trame;
        uint8_t fut, vel, tenue;    // tenue : sa note MIDI, en impulsions
    } suites[NB_SUITES];
    uint8_t nb_suites;

    // Horloge externe
    uint32_t ext_attente;   // impulsions reçues, pas encore jouées
    uint32_t ext_derniere;  // trame de la dernière impulsion reçue
    uint32_t ext_lachee;    // trame de la dernière impulsion jouée
    uint32_t ext_periode;   // période lissée, trames × 256
    uint32_t ext_vue;
    uint32_t ext_ecart;     // écart moyen des impulsions à la période, trames × 256
    // Horloge externe datée (le Mac date ses paquets) : les messages temps réel
    // reçus attendent leur trame, celle du Mac plus une marge.
    struct
    {
        uint32_t trame;
        uint8_t st;
    } prog[64];
    uint32_t prog_ecrit, prog_lu;
    uint32_t marge;         // trames entre l'heure du Mac et celle où la DS joue
    uint32_t marge_calme;   // impulsions en avance depuis la dernière baisse
    uint32_t prog_derniere; // la trame du dernier message programmé
    uint32_t prog_f8;       // celle de la dernière impulsion programmée
    bool prog_connue, f8_connue;
    // En lecture, la marge ne bouge plus pour une impulsion en retard : elle
    // grandit quand des retards reviennent (RETARDS_GRANDIR en RETARDS_FENETRE).
    // Un retard : des impulsions en retard qui se suivent (une hésitation du
    // Wi-Fi, quel que soit le nombre de paquets qu'elle retient).
    uint32_t retards_debut; // la trame du premier des retards comptés
    uint32_t retard_pire;   // le plus grand de leurs retards, en trames
    uint8_t retards;        // retards comptés depuis retards_debut
    bool en_hesitation;     // la dernière impulsion programmée était en retard
    uint32_t en_retard;     // impulsions jouées en retard depuis la mise en route
    uint32_t ext_datee;     // trame (idéale) de la dernière impulsion datée, | 1
    uint32_t ext_vue_datee; // Q.trames de la dernière impulsion datée, | 1
    int32_t echo_trames;

    // Jouer à plusieurs DS (seq_ensemble)
    uint8_t role;
    uint8_t departs;        // le chef : ses départs, comptés
    bool rep_connu;         // le chef : une impulsion décidée depuis le départ
    uint32_t rep_tick, rep_trame;
    bool rep_change;        // le chef : son tempo a changé depuis le départ…
    uint32_t chg_tick, chg_trame;   // … après cette impulsion
    uint32_t spt_decide;    // le chef : le tempo de ses impulsions décidées
    // Le membre : les derniers repères du chef d'un même départ, par
    // impulsions croissantes (le plus récent au bout).
    seq_repere_t hist[HIST_CHEF];
    int nb_hist;
    bool chef_joue;
    uint8_t departs_suivis; // le départ du chef qu'il joue
    int32_t ecart_chef;
    // Les accords qu'il joue sont ceux du chef (seq_accords_du_chef ; nb nul : il n'en a pas encore dit), et ceux d'une scène
    // du chef qui n'a pas encore commencé.
    struct accords_chef
    {
        uint8_t g, nb;
        uint32_t des;       // l'impulsion où commence la scène du chef
        accord_t a[NB_ACCORDS];
    } chef, chef_suit;
    bool chef_attend;

    // Écoute (accord ou note joués une demi-seconde)
    uint8_t ecoute_notes[NOTES_ACCORD_MAX];
    uint8_t ecoute_n, ecoute_piste, ecoute_canal, ecoute_sortie;
    int32_t ecoute_reste;

    // Notes jouées à la main (piano, Y) : relâchées comme elles ont été jouées
    struct
    {
        uint8_t piste, note, canal, sortie;
    } directes[16];
    int nb_directes;

    // Clavier MIDI
    uint8_t piste_clavier;
    uint8_t tenues[128];    // piste + 1 qui joue la note tenue, 0 sinon

    // File MIDI sortante
    midi_horodate_t file[TAILLE_FILE];
    uint32_t ecrit, lu;
} Q;

// Le flux du son : les trames rendues depuis le démarrage (pas remis à zéro
// par seq_init), et la trame où tombent les messages en cours.
static uint32_t trames_sorties, trame_evt, trame_bloc;

// Le séquenceur décide en avance quand ses messages partent vers un Mac
// (horloge interne, session ouverte) : AVANCE_MIDI trames plus tôt que le son.
// Ses messages MIDI, datés de l'heure où ils sonnent, ont ainsi 62 ms de plus
// pour traverser le Wi-Fi ; ce qu'il décide pour le synthé attend son bloc
// dans la file des décisions. trame_seq : le prochain bloc qu'il décide.
#define AVANCE_MIDI (64 * BLOC)
static uint32_t trame_seq;
static bool en_avance;      // dans seq_bloc, appelé par moteur_rendre
static bool midi_ouvert;    // seq_midi_ouvert

// Les mêmes que celles du miroir (sequenceur.h).
enum
{
    D_ON = SEQ_M_ON, D_OFF = SEQ_M_OFF, D_FRAPPE = SEQ_M_FRAPPE, D_CLIC = SEQ_M_CLIC, D_PAS = SEQ_M_PAS,
    D_POSITION = SEQ_M_POSITION, D_SCENE = SEQ_M_SCENE, D_NUAGE = SEQ_M_NUAGE, D_BEGAYER = SEQ_M_BEGAYER
};

typedef struct
{
    uint32_t bloc;          // le bloc du son où elle se fait
    uint32_t v1, v2;
    uint8_t type, a, b, c;
} decision_t;

#define TAILLE_DECISIONS 512    // puissance de 2
static decision_t decisions[TAILLE_DECISIONS];
static uint32_t dec_ecrit, dec_lu;

// Le miroir : ce que le chef fait jouer, gardé pour l'ensemble (qui le lit
// à chaque tour de boucle, et pendant le dessin).
static seq_miroir_t miroir_file[SEQ_MIROIR_FILE];
static uint32_t mir_ecrit, mir_lu, mir_perdues;
static bool mir_capte;

static void capter(int type, int a, int b, int c, bool date, uint32_t trame, uint32_t v1, uint32_t v2)
{
    if (!mir_capte)
        return;
    if (mir_ecrit - mir_lu >= SEQ_MIROIR_FILE)
    {
        mir_perdues++;
        return;
    }
    seq_miroir_t *m = &miroir_file[(mir_ecrit++) & (SEQ_MIROIR_FILE - 1)];
    m->type = (uint8_t)type;
    m->a = (uint8_t)a;
    m->b = (uint8_t)b;
    m->c = (uint8_t)c;
    m->date = date;
    m->trame = trame;
    m->v1 = v1;
    m->v2 = v2;
}

static void transport_recu(uint8_t st);
static void appliquer_coupures(void);
static void scene_entendue(int scene, uint32_t debut);
static void lancer_scene(uint32_t t);

#define IMPULSIONS_MESURE (PPQN * 4)    // impulsions d'une mesure (4 temps)

// L'horloge externe du projet : seulement hors d'un ensemble (le chef donne
// le tempo, un membre suit le chef).
static bool externe(void)
{
    return Q.p->horloge && Q.role == ENS_SEUL;
}

// Ce qu'on entend, pour l'écran.
static void entendre_position(uint32_t tick, int accord, int progression, uint32_t debut)
{
    Q.vu_tick = tick;
    Q.vu_accord = accord;
    Q.vu_progression = (uint8_t)progression;
    Q.vu_accord_debut = debut;
}

// Le grain dans le séquenceur. Rien de neuf ne voyage : la place d'un pas va avec
// sa note (D_ON, v1 : la place + 1, 0 pour celle de la piste), le temps du projet
// avec le pas de la première piste (D_PAS, v1 : les trames que dure ce pas, swing
// compris ; v2 : son rang depuis le départ ; c : sa trame dans le bloc). Un miroir
// d'avant n'en lit rien, la box non plus.

// Une boucle qui suit le tempo (G_SUIVRE) repart au premier temps de son tour, compté
// depuis le départ de la lecture : la tête revient là où la met la place de la piste.
// Les grains qui sonnent finissent, ceux d'après naissent du début : sans clic. (Un
// nuage gelé reste où il est.)
#if AVEC_GRAINS
// La fenêtre d'un nuage dans une zone, en trames.
static double fenetre_de(const uint8_t *b, const sample_t *s, int zone)
{
    const double l = (double)grain_source_zone(s, zone).trames * (b[G_FENETRE_A] - b[G_FENETRE_DE]) / 127;
    return l < 0 ? -l : l;
}

static void boucles_repartir(uint32_t k)
{
    for (int i = 0; i < VOIX_MAX; i++)
    {
        const voix_t *v = &S.voix[i];
        if (v->etat == VOIX_LIBRE || !en_nuage(v))
            continue;
        const piste_synthe_t *son = son_de(v->piste);
        piste_synthe_t *sienne = &S.pistes[v->piste];
        const uint8_t *b = son->grain;
        if (!b[G_SUIVRE] || son->boucle_pas <= 0 || k % (uint32_t)son->boucle_pas
            || (sienne->geste_gel >= 0 ? sienne->geste_gel : b[G_GEL]))
            continue;
        grain_tete_t *tete = b[G_NUAGE] ? &sienne->tete : &nuage_de(v)->tete;
        const int place = b[G_NUAGE] ? sienne->tete_place : v->nuage_place;
        tete->avance[0] = tete->avance[1] = 0;
        if (place < 0 || place == b[G_PLACE])
            continue;
        // La note avait sa place : la boucle, elle, repart de celle de la piste. (Une
        // demi-trame de plus : l'arrondi ne la renvoie pas à la fin de la fenêtre.)
        const double ecart = (b[G_PLACE] - place) / 127.0;
        tete->avance[0] = ecart * fenetre_de(b, &son->sample, v->zone - 1) + 0.5;
        if (son->sample2.nb_zones)
            tete->avance[1] = ecart * fenetre_de(b, &son->sample2, sample_zone_de(&son->sample2, v->note)) + 0.5;
    }
}
#else
static inline void boucles_repartir(uint32_t k)
{
    (void)k;
}
#endif

// Un pas commence, à cette trame du bloc : les divisions de G_TEMPO et les LFO calés
// tombent dessus.
static void pas_commence(uint32_t trames, uint32_t k, int trame)
{
    if (trames < BLOC || trames > FREQ_ECH * 4)
        return;                 // venu du réseau, il peut être n'importe quoi
    synthe_grain_tempo((int)trames);
    synthe_grain_pas((int)(k & 15), trame);
    synthe_lfo_pas(k, trame);
    boucles_repartir(k);
}

static void decision_faire(const decision_t *d)
{
    switch (d->type)
    {
        case D_ON:
            if (d->v1 && d->v1 <= PLACE_PAS_MAX)
            {
                synthe_grain_place(d->a, (int)d->v1 - 1);
                synthe_note_on(d->a, d->b, d->c);
                synthe_grain_place(d->a, -1);       // elle ne vaut que pour cette note
                break;
            }
            synthe_note_on(d->a, d->b, d->c);
            break;
        case D_OFF: synthe_note_off(d->a, d->b); break;
        case D_FRAPPE: synthe_frappe(d->a, d->b, d->c); break;
        case D_CLIC: synthe_clic(d->a, (int)d->v1); break;
        case D_PAS:
            Q.pas_courant[d->a] = (int8_t)d->b;
            if (d->v1)
                pas_commence(d->v1, d->v2, d->c);
            break;
        case D_POSITION: entendre_position(d->v1, d->a, d->b, d->v2); break;
        case D_SCENE: scene_entendue(d->a, d->v1); break;
        case D_NUAGE: synthe_grain_geste(d->a, (int8_t)d->b, (int8_t)d->c, (int)(d->v1 - 1)); break;
        case D_BEGAYER: synthe_begayer((int)d->v1); break;
        default: break;
    }
}

// Une décision du séquenceur : dans seq_bloc, elle attend son bloc ; sinon
// (ou la file pleine), elle se fait tout de suite.
static void decider(int type, int a, int b, int c, uint32_t v1, uint32_t v2)
{
    decision_t d = { trame_bloc, v1, v2, (uint8_t)type, (uint8_t)a, (uint8_t)b, (uint8_t)c };
    // Pour un miroir : la trame exacte (une frappe, un clic, un pas qui dit le
    // temps : leur décalage dans le bloc compris).
    if (mir_capte)
        capter(type, a, b, c, en_avance,
               trame_bloc + (uint32_t)(type == D_FRAPPE || type == D_PAS ? c : (type == D_CLIC ? a : 0)), v1, v2);
    if (en_avance && dec_ecrit - dec_lu < TAILLE_DECISIONS)
        decisions[(dec_ecrit++) & (TAILLE_DECISIONS - 1)] = d;
    else
        decision_faire(&d);
}

// Celles du bloc du son qui commence (et d'avant), dans l'ordre.
static void decisions_jouer(uint32_t bloc)
{
    while (dec_lu != dec_ecrit)
    {
        const decision_t *d = &decisions[dec_lu & (TAILLE_DECISIONS - 1)];
        if ((int32_t)(d->bloc - bloc) > 0)
            break;
        dec_lu++;
        decision_faire(d);
    }
}

// Celles des gestes du nuage et du bégaiement ne s'oublient jamais : ce qui se lâche ne
// se redirait pas.
static bool decision_de_geste(const decision_t *d)
{
    return d->type == D_NUAGE || d->type == D_BEGAYER;
}

// Toutes oubliées (tout est relâché) ; l'écran montre où en est le séquenceur.
static void decisions_oublier(void)
{
    capter(SEQ_M_OUBLIER, 0, 0, 0, false, 0, 0, 0);
    while (dec_lu != dec_ecrit)
    {
        const decision_t *d = &decisions[(dec_lu++) & (TAILLE_DECISIONS - 1)];
        if (d->type == D_PAS)
            Q.pas_courant[d->a] = (int8_t)d->b;
        else if (d->type == D_SCENE)
            scene_entendue(d->a, d->v1);
        else if (decision_de_geste(d))
            decision_faire(d);
    }
    entendre_position(Q.tick, Q.accord, Q.progression, Q.accord_debut);
}

// La position du séquenceur : entendue tout de suite, sauf en lecture où elle
// attend le son.
static void montrer_position(void)
{
    if (en_avance && Q.joue)
        decider(D_POSITION, Q.accord, Q.progression, 0, Q.tick, Q.accord_debut);
    else
        entendre_position(Q.tick, Q.accord, Q.progression, Q.accord_debut);
}

// Journal : les derniers messages vus (sauf l'horloge, seulement comptée)

#define JOURNAL 8

static struct
{
    midi_vu_t t[JOURNAL];
    uint32_t n;
    uint32_t messages[2], horloges[2];
} J;

static void journal(int envoye, const uint8_t *m, int n)
{
    if (n < 1)
        return;
    if (m[0] == 0xF8)
    {
        J.horloges[envoye]++;
        return;
    }
    J.messages[envoye]++;
    midi_vu_t *v = &J.t[(J.n++) % JOURNAL];
    v->envoye = (uint8_t)envoye;
    v->len = (uint8_t)(n > 3 ? 3 : n);
    for (int i = 0; i < v->len; i++)
        v->msg[i] = m[i];
}

int seq_journal(midi_vu_t *dest, int max)
{
    int k = 0;
    for (uint32_t i = 0; i < JOURNAL && i < J.n && k < max; i++)
        dest[k++] = J.t[(J.n - 1 - i) % JOURNAL];
    return k;
}

void seq_compteurs(uint32_t *recus, uint32_t *envoyes, uint32_t *horloges_recues, uint32_t *horloges_envoyees)
{
    *recus = J.messages[0];
    *envoyes = J.messages[1];
    *horloges_recues = J.horloges[0];
    *horloges_envoyees = J.horloges[1];
}

void texte_midi(const midi_vu_t *v, char *buf)
{
    uint8_t st = v->msg[0];
    int c = (st & 15) + 1;
    char n[8];
    switch (st >= 0xF0 ? st : (st & 0xF0))
    {
        case 0x90:
            texte_note(v->msg[1], n);
            if (v->len >= 3 && v->msg[2])
            {
                sprintf(buf, "%s · %d · can %d", n, v->msg[2], c);
                break;
            }
            // fall through
        case 0x80:
            texte_note(v->msg[1], n);
            sprintf(buf, "Fin %s · can %d", n, c);
            break;
        case 0xB0: sprintf(buf, "CC%d %d · can %d", v->msg[1], v->msg[2], c); break;
        case 0xC0: sprintf(buf, "Prog %d · can %d", v->msg[1], c); break;
        case 0xE0: sprintf(buf, "Bend · can %d", c); break;
        case 0xF2: sprintf(buf, "Position %d", v->msg[1] | (v->msg[2] << 7)); break;
        case 0xFA: strcpy(buf, "Départ"); break;
        case 0xFB: strcpy(buf, "Reprise"); break;
        case 0xFC: strcpy(buf, "Arrêt"); break;
        default: sprintf(buf, "Message %02X", st); break;
    }
}

// File MIDI sortante

static int longueur_message(uint8_t st)
{
    return st >= 0xF8 ? 1 : ((st & 0xF0) == 0xC0 || (st & 0xF0) == 0xD0 ? 2 : 3);
}

static void midi_en_file(const uint8_t *m, int n)
{
    for (int i = 0; i < n;)
    {
        int l = longueur_message(m[i]);
        if (i + l > n)
            break;
        if (Q.ecrit - Q.lu >= TAILLE_FILE)
            return;     // pleine : le réseau ne suit pas, on perd ce message
        midi_horodate_t *e = &Q.file[(Q.ecrit++) & (TAILLE_FILE - 1)];
        e->trame = trame_evt;
        e->n = (uint8_t)l;
        memcpy(e->m, m + i, (size_t)l);
        i += l;
    }
}

static void midi_envoyer(const uint8_t *m, int n)
{
    journal(1, m, n);
    midi_en_file(m, n);
}

static void midi_octet(uint8_t o)
{
    midi_envoyer(&o, 1);
}

int seq_midi_horodate(midi_horodate_t *e)
{
    if (Q.lu == Q.ecrit)
        return 0;
    *e = Q.file[(Q.lu++) & (TAILLE_FILE - 1)];
    return 1;
}

int seq_midi_a_envoyer(uint8_t *buf, int max)
{
    // Des messages entiers : on s'arrête avant celui qui ne tiendrait pas.
    int n = 0;
    while (Q.lu != Q.ecrit)
    {
        const midi_horodate_t *e = &Q.file[Q.lu & (TAILLE_FILE - 1)];
        if (n + e->n > max)
            break;
        memcpy(buf + n, e->m, e->n);
        n += e->n;
        Q.lu++;
    }
    return n;
}

// Notes

static void note_on(int piste, int canal, int sortie, int note, int vel)
{
    note = borner(note, 0, 127);
    // La batterie frappe le fût de la note, à la trame du message dans le bloc.
    if ((sortie & SORTIE_SYNTHE) && piste == PISTE_BATTERIE)
        decider(D_FRAPPE, fut_de_note(note), vel, borner((int)(trame_evt - trame_bloc), 0, 255), 0, 0);
    else if (sortie & SORTIE_SYNTHE)
        decider(D_ON, piste, note, vel, Q.place, 0);
    if (sortie & SORTIE_MIDI)
    {
        uint8_t m[3] = { (uint8_t)(0x90 | canal), (uint8_t)note, (uint8_t)vel };
        midi_envoyer(m, 3);
    }
}

static void note_off(int piste, int canal, int sortie, int note)
{
    note = borner(note, 0, 127);
    if ((sortie & SORTIE_SYNTHE) && piste != PISTE_BATTERIE)     // une frappe va à son terme
        decider(D_OFF, piste, note, 0, 0, 0);
    if (sortie & SORTIE_MIDI)
    {
        uint8_t m[3] = { (uint8_t)(0x80 | canal), (uint8_t)note, 0 };
        midi_envoyer(m, 3);
    }
}

// Les suivants avancent d'une place : ceux d'une même impulsion restent dans
// l'ordre où ils ont été décidés.
static void evt_retirer(int i)
{
    Q.nb_evts--;
    memmove(&Q.evts[i], &Q.evts[i + 1], (size_t)(Q.nb_evts - i) * sizeof(Q.evts[0]));
}

static void evt_ajouter(uint32_t tick, int type, int piste, int note, int vel,
                        int canal, int sortie, int duree)
{
    if (Q.nb_evts == NB_EVTS)
    {
        if (type == EVT_OFF)
            note_off(piste, canal, sortie, note);   // ne jamais laisser une note tenue
        return;
    }
    evt_t *e = &Q.evts[Q.nb_evts++];
    e->tick = tick;
    e->type = (uint8_t)type;
    e->piste = (uint8_t)piste;
    e->note = (uint8_t)borner(note, 0, 127);
    e->vel = (uint8_t)vel;
    e->canal = (uint8_t)canal;
    e->sortie = (uint8_t)sortie;
    e->place = Q.place;
    e->duree = (uint16_t)duree;
}

// Une note commence maintenant et s'arrête dans « duree » impulsions.
static void demarrer_note(int piste, int note, int vel, int canal, int sortie, int duree)
{
    note = borner(note, 0, 127);
    // La même note encore tenue sur cette piste : on la coupe avant.
    for (int i = 0; i < Q.nb_evts; i++)
    {
        evt_t *e = &Q.evts[i];
        if (e->type == EVT_OFF && e->piste == piste && e->note == note)
        {
            note_off(e->piste, e->canal, e->sortie, e->note);
            evt_retirer(i);
            break;
        }
    }
    note_on(piste, canal, sortie, note, vel);
    evt_ajouter(Q.tick + (uint32_t)duree - Q.fin_moins, EVT_OFF, piste, note, 0, canal, sortie, 0);
}

// La note d'un pas, tout de suite ou « delai » impulsions plus tard. Une
// impulsion au moins : l'égrenage peut la faire partir après la fin de son
// pas (« duree » négative, que evt_t ne sait pas garder).
static void jouer(int piste, int note, int vel, int duree, int delai)
{
    const piste_t *pi = &Q.p->pistes[piste];
    if (duree < 1)
        duree = 1;
    if (delai > 0)
        evt_ajouter(Q.tick + (uint32_t)delai, EVT_ON, piste, note, vel, pi->canal, pi->sortie, duree);
    else
        demarrer_note(piste, note, vel, pi->canal, pi->sortie, duree);
}

static void evts_traiter(uint32_t t)
{
    // Les fins de notes d'abord, pour qu'une note relancée sur le même pas
    // reparte.
    for (int i = 0; i < Q.nb_evts;)
    {
        evt_t *e = &Q.evts[i];
        if (e->type == EVT_OFF && (int32_t)(t - e->tick) >= 0)
        {
            note_off(e->piste, e->canal, e->sortie, e->note);
            evt_retirer(i);
        }
        else
        {
            i++;
        }
    }
    // Puis les départs. Une note qui part retire la fin de la même encore
    // tenue, peut-être avant « i » : on reprend du début, sinon une autre
    // due passerait derrière et partirait une impulsion trop tard.
    for (int i = 0; i < Q.nb_evts;)
    {
        evt_t *e = &Q.evts[i];
        if (e->type == EVT_ON && (int32_t)(t - e->tick) >= 0)
        {
            evt_t c = *e;
            evt_retirer(i);
            Q.place = c.place;
            demarrer_note(c.piste, c.note, c.vel, c.canal, c.sortie, c.duree);
            Q.place = 0;
            i = 0;
        }
        else
        {
            i++;
        }
    }
}

static void ecoute_fin(void);

// Les messages qui suivent partent après tout ce que le séquenceur a déjà
// envoyé : il décide en avance, des débuts de notes sont peut-être partis
// pour plus tard (une fin de note datée d'avant laisserait la note tenue sur
// le Mac).
static uint32_t apres_les_decisions(void)
{
    uint32_t garde = trame_evt;
    if ((int32_t)(trame_seq - trame_evt) > 0)
        trame_evt = trame_seq;
    return garde;
}

static void tout_lacher(void)
{
    if (Q.ecoute_n)
        ecoute_fin();
    seq_lacher_directes();
    uint32_t garde = apres_les_decisions();
    for (int i = 0; i < Q.nb_evts; i++)
    {
        evt_t *e = &Q.evts[i];
        if (e->type == EVT_OFF)
            note_off(e->piste, e->canal, e->sortie, e->note);
    }
    trame_evt = garde;
    Q.nb_evts = 0;
    decisions_oublier();
    capter(SEQ_M_RELACHER, 0, 0, 0, false, 0, 0, 0);
    synthe_relacher_tout();
    memset(Q.tenues, 0, sizeof(Q.tenues));
}

// Accords

static void prendre_accords_du_chef(void)
{
    Q.chef = Q.chef_suit;
    Q.chef_attend = false;
    if (Q.chef.g)
        return;
    memcpy(Q.p->accords, Q.chef.a, sizeof(Q.p->accords));
    Q.p->nb_accords = Q.chef.nb;
}

static bool du_chef(void)
{
    return Q.role == ENS_MEMBRE && Q.chef.nb;
}

// La progression d'une scène partie à l'impulsion « depart », et d'où elle se compte. Un membre : celle de son chef.
static int progression_de(int scene, uint32_t depart, uint32_t *depuis)
{
    const bool chef = du_chef();
    const int g = chef ? Q.chef.g : Q.role == ENS_MEMBRE ? 0 : projet_progression(Q.p, scene);
    *depuis = projet_progression_depuis(g, chef ? Q.chef.des : depart);
    return g;
}

// Ses accords, et combien.
static const accord_t *accords_de(int g, int *nb)
{
    *nb = du_chef() ? Q.chef.nb : *projet_nb_accords(Q.p, g);
    return du_chef() ? Q.chef.a : projet_accords(Q.p, g);
}

// L'accord que joue l'impulsion t, dans la scène qui joue à ce moment-là : elle vient de partir, si c'est sa mesure. Rend
// vrai s'il commence (un accord seul recommence à chaque tour).
static bool situer_accord(uint32_t t)
{
    if (Q.chef_attend && t >= Q.chef_suit.des)
        prendre_accords_du_chef();
    uint32_t depuis, debut;
    int nb;
    const int g = progression_de(Q.scene, Q.scene_debut, &depuis);
    const accord_t *accords = accords_de(g, &nb);
    // (Un membre arrivé juste avant la scène du chef : il en a déjà les accords, elle commence par le premier.)
    const int a = accords_accord_a(accords, nb, depuis, depuis > t ? depuis : t, &debut);
    const bool commence = a != Q.accord || debut != Q.accord_debut;
    Q.accord = a;
    Q.accord_debut = debut;
    Q.progression = (uint8_t)g;
    return commence;
}

// Les pas

static void trier_int(int *t, int n)
{
    for (int i = 1; i < n; i++)
    {
        int x = t[i], j = i - 1;
        while (j >= 0 && t[j] > x)
        {
            t[j + 1] = t[j];
            j--;
        }
        t[j + 1] = x;
    }
}

int seq_note_basse(const accord_t *a, int choix, int octave)
{
    const qualite_t *q = &QUALITES[a->qualite];
    int racine = 36 + a->fond + octave * 12;    // Do1 = 36
    int quinte = q->n > 2 ? q->iv[2] : 7;
    int iv = 0;
    switch (choix)
    {
        case BASSE_TIERCE: iv = q->n > 1 ? q->iv[1] : 0; break;
        case BASSE_QUINTE: iv = quinte; break;
        case BASSE_SEPTIEME: iv = q->n > 3 ? q->iv[3] : 12; break;
        case BASSE_OCTAVE: iv = 12; break;
        case BASSE_QUINTE_GRAVE: iv = quinte - 12; break;
        default: break;
    }
    return borner(racine + iv, 0, 127);
}

// L'arpège : les notes de l'accord sur « etendue » octaves, de la plus grave
// à la plus aiguë ; puis la note du rang « pos » selon le sens.
static int liste_arpege(const piste_t *pi, const accord_t *a, int *liste)
{
    uint8_t notes[NOTES_ACCORD_MAX];
    int n = accord_notes(a, notes), m = 0;
    for (int e = 0; e < pi->etendue; e++)
        for (int j = 0; j < n; j++)
            liste[m++] = notes[j] + 12 * e + pi->octave * 12;
    trier_int(liste, m);
    return m;
}

static int indice_arpege(int mode, int pos, int m)
{
    switch (mode)
    {
        case ARP_BAS:
            return m - 1 - pos % m;
        case ARP_HAUT_BAS:
        {
            if (m < 2)
                return 0;
            int q = pos % (2 * m - 2);
            return q < m ? q : 2 * m - 2 - q;
        }
        default:            // Haut, et Hasard pour un aperçu
            return pos % m;
    }
}

int seq_notes_du_pas(int piste, int i, const accord_t *a, int rang, uint8_t *notes)
{
    const piste_t *pi = &Q.p->pistes[borner(piste, 0, NB_PISTES - 1)];
    const pas_t *s = &pi->pas[borner(i, 0, PAS_MAX - 1)];
    int oct = pi->octave * 12;
    switch (piste)
    {
        case PISTE_ACCORDS:
        {
            int n = accord_notes(a, notes);
            for (int j = 0; j < n; j++)
                notes[j] = (uint8_t)borner(notes[j] + oct, 0, 127);
            return n;
        }
        case PISTE_BASSE:
            notes[0] = (uint8_t)seq_note_basse(a, s->val, pi->octave);
            return 1;
        case PISTE_ARPEGE:
        {
            int liste[NOTES_ACCORD_MAX * 3];
            int m = liste_arpege(pi, a, liste);
            notes[0] = (uint8_t)borner(liste[indice_arpege(pi->mode, rang, m)], 0, 127);
            return 1;
        }
        default:
            notes[0] = (uint8_t)borner(s->val + oct, 0, 127);
            return 1;
    }
}

void seq_rangs_arpege(int piste, int debut, int rangs[NB_PAS])
{
    piste = borner(piste, 0, NB_PISTES - 1);
    const piste_t *pi = &Q.p->pistes[piste];
    int l = borner(pi->longueur, 1, PAS_MAX);
    // En pas depuis le départ : le début de la passe en cours (k0) et celui
    // de l'accord en cours (kc). À l'arrêt, l'accord commence avec la passe.
    uint32_t k0 = 0, kc = 0;
    int courant = Q.joue ? Q.pas_courant[piste] : -1;
    if (courant >= 0 && courant < l)
    {
        // Le pas en cours : le dernier joué (le swing retarde un pas impair
        // de quelques impulsions), donc au plus celui de la dernière impulsion.
        uint32_t k = (Q.vu_tick ? Q.vu_tick - 1 : 0) / TICKS_PAS;
        uint32_t recul = (uint32_t)(((int)(k % (uint32_t)l) - courant + l) % l);
        if (recul <= k)
        {
            k0 = k - recul - (uint32_t)courant;
            kc = Q.vu_accord_debut / TICKS_PAS;
        }
    }
    // Les pas allumés avant chaque pas d'une passe ; ceux d'avant le pas k
    // (compté depuis le départ) : ALLUMES(k).
    uint8_t avant[PAS_MAX + 1];
    avant[0] = 0;
    for (int i = 0; i < l; i++)
        avant[i + 1] = (uint8_t)(avant[i] + (pi->pas[i].on ? 1 : 0));
    #define ALLUMES(k) ((k) / (uint32_t)l * avant[l] + avant[(k) % (uint32_t)l])
    for (int j = 0; j < NB_PAS; j++)
    {
        int i = debut + j;
        if (i < 0 || i >= l)
        {
            rangs[j] = 0;
            continue;
        }
        // Un pas d'avant le début de l'accord dans cette passe : compté
        // depuis le début de la passe.
        uint32_t k = k0 + (uint32_t)i, depuis = kc <= k ? kc : k0;
        rangs[j] = (int)(ALLUMES(k) - ALLUMES(depuis));
    }
    #undef ALLUMES
}

// Une piste (ou la batterie) joue-t-elle ? Pas après la fin du set ; en
// solo, seulement la cible du solo (même coupée), ou la batterie quand c'est
// un de ses fûts ; sinon, si elle n'est pas coupée. Un fût : de même.
static bool piste_joue(int piste)
{
    if (Q.silence)
        return false;
    if (Q.solo >= 0)
        return Q.solo == piste || (piste == PISTE_BATTERIE && Q.solo >= COUPURE_FUT);
    return piste < NB_PISTES ? !Q.p->pistes[piste].muet : !Q.p->batterie.muet;
}

static bool fut_joue(int f)
{
    if (Q.solo >= COUPURE_FUT)
        return Q.solo == COUPURE_FUT + f;
    return !(Q.p->batterie.muets >> f & 1);
}

static uint32_t trames_fraction(int n);

// Ce que dure le pas k, en vingt-cinquièmes d'impulsion : avec du swing, un pas
// pair dure plus qu'un pas impair.
static int duree_du_pas(uint32_t k)
{
    int decal = (Q.p->swing - SWING_DROIT) * 3;
    return TICKS_PAS * 25 + ((k & 1) ? -decal : decal);
}

static void jouer_pas(int piste, uint32_t k)
{
    projet_t *p = Q.p;
    piste_t *pi = &p->pistes[piste];
    int i = (int)(k % pi->longueur);
    if (piste)
        decider(D_PAS, piste, i, 0, 0, 0);
    else                        // la première dit aussi le temps, pour les nuages (pas_commence)
        decider(D_PAS, 0, i, borner((int)(trame_evt - trame_bloc), 0, BLOC - 1), trames_fraction(duree_du_pas(k)), k);
    if (!piste_joue(piste))
        return;
    const pas_t *s = &pi->pas[i];
    if (!s->on)
        return;
    if (s->prob < 100 && (int)(hasard_suivant(&Q.hasard) % 100) >= s->prob)
        return;

    int duree = s->duree * TICKS_PAS;
    int nb;
    const accord_t *a = &accords_de(Q.progression, &nb)[Q.accord];
    uint8_t notes[NOTES_ACCORD_MAX];
    Q.place = p->places[piste][i];

    switch (piste)
    {
        case PISTE_ACCORDS:
        {
            // Égrenage : chaque note part « mode » impulsions après la précédente.
            int n = seq_notes_du_pas(piste, i, a, 0, notes);
            for (int j = 0; j < n; j++)
            {
                int retard = j * pi->mode;
                jouer(piste, notes[j], s->vel, duree - retard, retard);
            }
            break;
        }

        case PISTE_ARPEGE:
        {
            int pos = Q.arp_pos[piste]++;
            if (pi->mode == ARP_HASARD)
            {
                int liste[NOTES_ACCORD_MAX * 3];
                int m = liste_arpege(pi, a, liste);
                jouer(piste, liste[hasard_suivant(&Q.hasard) % (uint32_t)m], s->vel, duree, 0);
            }
            else
            {
                seq_notes_du_pas(piste, i, a, pos, notes);
                jouer(piste, notes[0], s->vel, duree, 0);
            }
            break;
        }

        default:    // Basse, Mélodie
            seq_notes_du_pas(piste, i, a, 0, notes);
            jouer(piste, notes[0], s->vel, duree, 0);
            break;
    }
    Q.place = 0;
}

// Les frappes d'un pas de batterie qui en a plusieurs (pas_t.duree, 2 ou 3) :
// la première tout de suite, les autres à parts égales du pas, jusqu'au pas
// suivant, chacune à sa trame (Q.suites). Avec du swing un pas pair dure plus
// qu'un pas impair : ses frappes s'écartent d'autant. Chaque note MIDI dure à
// peu près jusqu'à la frappe suivante (demarrer_note coupe celle d'avant).
static void frapper(int f, const pas_t *s, uint32_t k, int n)
{
    const batterie_t *b = &Q.p->batterie;
    int duree = duree_du_pas(k);
    uint32_t trames = trames_fraction(duree);
    int tenue = (duree / n + 12) / 25;
    if (tenue < 1)
        tenue = 1;
    demarrer_note(PISTE_BATTERIE, NOTES_FUTS[f], s->vel, b->canal, b->sortie, tenue);
    for (int j = 1; j < n && Q.nb_suites < NB_SUITES; j++)
    {
        Q.suites[Q.nb_suites].trame = trame_evt + trames * (uint32_t)j / (uint32_t)n;
        Q.suites[Q.nb_suites].fut = (uint8_t)f;
        Q.suites[Q.nb_suites].vel = s->vel;
        Q.suites[Q.nb_suites++].tenue = (uint8_t)tenue;
    }
}

// Les frappes en attente dont la trame vient avant « avant », dans l'ordre,
// chacune à sa trame (pas avant le bloc en cours, pas après « au_plus_tard »).
// Un fût coupé depuis le début de son pas se tait.
static void frappes_dues(uint32_t avant, uint32_t au_plus_tard)
{
    const batterie_t *b = &Q.p->batterie;
    for (;;)
    {
        int m = -1;
        for (int i = 0; i < Q.nb_suites; i++)
            if ((int32_t)(Q.suites[i].trame - avant) < 0
                && (m < 0 || (int32_t)(Q.suites[i].trame - Q.suites[m].trame) < 0))
                m = i;
        if (m < 0)
            return;
        uint32_t tr = Q.suites[m].trame;
        int f = Q.suites[m].fut, vel = Q.suites[m].vel, tenue = Q.suites[m].tenue;
        Q.suites[m] = Q.suites[--Q.nb_suites];
        if (!piste_joue(PISTE_BATTERIE) || !fut_joue(f))
            continue;
        uint32_t garde = trame_evt;
        if ((int32_t)(tr - trame_bloc) < 0)
            tr = trame_bloc;
        if ((int32_t)(tr - au_plus_tard) > 0)
            tr = au_plus_tard;
        trame_evt = tr;
        demarrer_note(PISTE_BATTERIE, NOTES_FUTS[f], vel, b->canal, b->sortie, tenue);
        trame_evt = garde;
    }
}

// La batterie : chaque fût allumé à ce pas, et pas coupé, est frappé (sa
// note MIDI tenue un pas, sur le canal de la batterie), une fois ou plusieurs
// (frapper). Le roulement tenu frappe la caisse à chaque pas, de plus en plus
// fort, même coupée.
static void jouer_batterie(uint32_t k)
{
    const batterie_t *b = &Q.p->batterie;
    int i = (int)(k % (uint32_t)(b->longueur ? b->longueur : PAS_MAX));
    decider(D_PAS, PISTE_BATTERIE, i, 0, 0, 0);
    bool roule = Q.roulement && !Q.silence;
    if (roule)
    {
        int vel = 50 + 6 * Q.roulement_n;
        if (Q.roulement_n < 20)
            Q.roulement_n++;
        demarrer_note(PISTE_BATTERIE, NOTES_FUTS[FUT_CAISSE], vel < 127 ? vel : 127, b->canal, b->sortie,
                      TICKS_PAS);
    }
    if (!piste_joue(PISTE_BATTERIE))
        return;
    for (int f = 0; f < NB_FUTS; f++)
    {
        const pas_t *s = &b->pas[f][i];
        if (!s->on || !fut_joue(f) || (roule && f == FUT_CAISSE))
            continue;
        if (s->prob < 100 && (int)(hasard_suivant(&Q.hasard) % 100) >= s->prob)
            continue;
        if (s->duree > 1)
            frapper(f, s, k, s->duree < FRAPPES_MAX ? s->duree : FRAPPES_MAX);
        else
            demarrer_note(PISTE_BATTERIE, NOTES_FUTS[f], s->vel, b->canal, b->sortie, TICKS_PAS);
    }
}

// Le pas k de toutes les pistes, batterie comprise.
static void jouer_tous(uint32_t k)
{
    for (int piste = 0; piste < NB_PISTES; piste++)
        jouer_pas(piste, k);
    jouer_batterie(k);
}

// Trames que durent « n » vingt-cinquièmes d'impulsion, selon l'horloge suivie.
static uint32_t trames_fraction(int n)
{
    uint64_t q16 = externe() ? (uint64_t)Q.ext_periode << 8 : Q.spt;
    return (uint32_t)((q16 * (uint32_t)n / 25) >> 16);
}

// Le pas différé, à sa trame (pas avant le bloc en cours, pas après
// « au_plus_tard »). Il a commencé entre l'impulsion d'avant et celle-ci
// (Q.tick) : ses fins de notes se comptent de la plus proche des deux.
static void jouer_differe(uint32_t au_plus_tard)
{
    if (!Q.differe)
        return;
    Q.differe = false;
    uint32_t garde = trame_evt, tr = Q.differe_trame;
    if ((int32_t)(tr - trame_bloc) < 0)
        tr = trame_bloc;
    if ((int32_t)(tr - au_plus_tard) > 0)
        tr = au_plus_tard;
    trame_evt = tr;
    Q.fin_moins = !Q.differe_arrondi;
    jouer_tous(Q.differe_k);
    Q.fin_moins = 0;
    trame_evt = garde;
}

// À la fin d'un bloc (ses trames viennent avant « fin ») : le pas différé
// s'il y tombe, et les frappes en attente qui y tombent, dans l'ordre (celles
// d'avant le pas différé sont du pas d'avant).
static void entre_impulsions(uint32_t fin)
{
    if (Q.differe && (int32_t)(Q.differe_trame - fin) < 0)
    {
        frappes_dues(Q.differe_trame, Q.differe_trame);
        jouer_differe(Q.differe_trame);
    }
    frappes_dues(fin, fin - 1);
}

// Le nuage au doigt et le bégaiement (Live › Gestes). Ils passent par « decider » : un
// miroir les fait aussi.

void seq_nuage(int piste, int place, int taille, int gel)
{
    if (piste < 0 || piste >= NB_PISTES || Q.role == ENS_MIROIR)
        return;
    const uint8_t d[3] = { (uint8_t)(borner(place, -1, 127) + 1), (uint8_t)(borner(taille, -1, 127) + 1),
                           (uint8_t)(borner(gel, -1, 1) + 1) };
    // Tenu sans bouger, il se redit deux fois par seconde aux miroirs : l'un d'eux a pu
    // reprendre le flot du chef ailleurs, ses gestes oubliés.
    if (!memcmp(d, Q.nuage_dit[piste], sizeof(d))
        && (!mir_capte || !(d[0] | d[1] | d[2]) || ++Q.nuage_redit[piste] < 30))
        return;
    memcpy(Q.nuage_dit[piste], d, sizeof(d));
    Q.nuage_redit[piste] = 0;
    decider(D_NUAGE, piste, d[0] - 1, d[1] - 1, d[2], 0);
}

void seq_begayer(bool tenu)
{
    Q.begaie = tenu && Q.role != ENS_MIROIR;
}

// Le bégaiement tenu, à cette trame : il part, se resserre, et se redit à chaque temps
// (le tempo a pu changer, un miroir le perdre).
static void begayer_ici(void)
{
    const uint32_t noire = trames_fraction(25 * PPQN);
    if (!noire)
        return;
    if (!Q.begaie_dit)
        Q.begaie_trame = trame_evt;
    const uint32_t temps = (trame_evt - Q.begaie_trame + noire / (2 * PPQN)) / noire;
    if (Q.begaie_dit && temps == Q.begaie_temps)
        return;
    Q.begaie_temps = temps;
    Q.begaie_dit = (int32_t)trames_fraction(25 * (temps == 0 ? TICKS_PAS : (temps == 1 ? PPQN / 6 : PPQN / 8)));
    decider(D_BEGAYER, 0, 0, 0, (uint32_t)Q.begaie_dit, 0);
}

// À chaque bloc : lâché, il s'arrête ; à l'arrêt, sans impulsions, il compte les trames.
static void begayer_bloc(void)
{
    if (Q.begaie && !Q.joue)
        begayer_ici();
    if (Q.begaie || !Q.begaie_dit)
        return;
    Q.begaie_dit = 0;
    decider(D_BEGAYER, 0, 0, 0, 0, 0);
}

// Tous lâchés, sans attendre (un autre projet).
static void gestes_lacher(void)
{
    for (int t = 0; t < NB_PISTES; t++)
        seq_nuage(t, -1, -1, -1);
    Q.begaie = false;
    begayer_bloc();
}

static void traiter_impulsion(void)
{
    projet_t *p = Q.p;
    uint32_t t = Q.tick;

    // Ce qui attendait une trame d'avant cette impulsion.
    frappes_dues(trame_evt + 1, trame_evt);
    jouer_differe(trame_evt);
    frappes_dues(trame_evt + 1, trame_evt);

    // Le repère que le chef d'un ensemble donne aux membres.
    Q.rep_tick = t;
    Q.rep_trame = trame_evt;
    Q.rep_connu = true;

    if (!externe() && p->envoi_horloge)
        midi_octet(0xF8);

    // Le clic : une impulsion par double croche, à sa trame exacte du bloc,
    // pleine au premier temps de la mesure.
    if (t % 6 == 0)
        decider(D_CLIC, borner((int)(trame_evt - trame_bloc), 0, 255), 0, 0,
                t % (PPQN * 4) == 0 ? CLIC_FORT : CLIC_FAIBLE, 0);

    if (Q.begaie && (Q.begaie_dit || t % TICKS_PAS == 0))
        begayer_ici();

    evts_traiter(t);

    // Au premier temps d'une mesure, avant ses notes : les coupures en
    // attente, toutes ensemble, puis la scène qui attend, si c'est sa mesure
    // (ce qu'elle joue remplace les coupures).
    if (t % IMPULSIONS_MESURE == 0)
    {
        if (Q.coupures)
            appliquer_coupures();
        if (Q.attente != SCENE_AUCUNE && t >= Q.attente_tick)
            lancer_scene(t);
    }

    // L'accord, après la scène : elle a peut-être les siens. L'arpège repart au début de chacun, même quand c'est le même
    // qui recommence (un seul accord dans la progression).
    if (situer_accord(t))
        memset(Q.arp_pos, 0, sizeof(Q.arp_pos));

    // Le pas k commence à l'impulsion 6k ; un pas impair, plus tard de
    // swing − 50 % de la paire (12 impulsions) : 0,12 impulsion par %, en
    // vingt-cinquièmes. La part entière se compte en impulsions, le reste
    // en trames.
    int decal = (p->swing - SWING_DROIT) * 3;
    int entier = decal / 25, reste = decal % 25;
    if (t % 12 == 0)
    {
        jouer_tous(t / 6);
    }
    else if (t % 12 == (uint32_t)(6 + entier))
    {
        uint32_t k = (t - (uint32_t)entier) / 6;
        if (reste)
        {
            Q.differe = true;
            Q.differe_k = k;
            Q.differe_trame = trame_evt + trames_fraction(reste);
            Q.differe_arrondi = reste >= 13;
        }
        else
        {
            jouer_tous(k);
        }
    }

    Q.tick++;
    montrer_position();
}

// Transport

// La scène où l'on est va avec ses coupures : au projet, comme elles.
static void prendre_scene(int scene)
{
    Q.scene = scene;
    Q.p->scene = (uint8_t)scene;
}

// Elle commence avec la mesure où l'on est.
static void scene_ici(void)
{
    Q.scene_debut = Q.tick - Q.tick % IMPULSIONS_MESURE;
    Q.scene_choisie = false;
}

static void demarrer_transport(uint32_t tick)
{
    Q.differe = false;
    Q.nb_suites = 0;
    Q.joue = 1;
    Q.tick = tick;
    // La scène choisie commence avec la mesure du départ.
    scene_ici();
    situer_accord(tick);
    memset(Q.arp_pos, 0, sizeof(Q.arp_pos));
    entendre_position(Q.tick, Q.accord, Q.progression, Q.accord_debut);
    Q.attente = Q.vu_attente = SCENE_AUCUNE;
    Q.silence = Q.vu_fini = false;
    scene_entendue(Q.scene, Q.scene_debut);
}

// Couper ou rétablir une piste, la batterie ou un fût.
static void basculer(int cible)
{
    projet_t *p = Q.p;
    if (cible < NB_PISTES)
        p->pistes[cible].muet ^= 1;
    else if (cible == PISTE_BATTERIE)
        p->batterie.muet ^= 1;
    else
        p->batterie.muets ^= (uint8_t)(1 << (cible - COUPURE_FUT));
}

static void appliquer_coupures(void)
{
    for (int c = 0; c < NB_COUPURES; c++)
        if (Q.coupures >> c & 1)
            basculer(c);
    Q.coupures = 0;
}

void seq_couper(int cible, bool a_la_mesure)
{
    if (cible < 0 || cible >= NB_COUPURES)
        return;
    if (a_la_mesure && Q.joue)
        Q.coupures ^= 1u << cible;
    else
        basculer(cible);
}

uint32_t seq_coupures_en_attente(void)
{
    return Q.coupures;
}

// Le set

static void scene_entendue(int scene, uint32_t debut)
{
    if (scene == SCENE_FIN)
    {
        Q.vu_fini = true;
    }
    else
    {
        Q.vu_scene = scene;
        Q.vu_scene_debut = debut;
    }
    if (Q.vu_attente == scene)
        Q.vu_attente = SCENE_AUCUNE;
}

// Au premier temps de la mesure t, avant ses notes.
static void lancer_scene(uint32_t t)
{
    int s = Q.attente;
    Q.attente = SCENE_AUCUNE;
    if (s == SCENE_FIN)
    {
        Q.silence = true;
    }
    else if (s < Q.p->nb_scenes)
    {
        projet_faire_jouer(Q.p, Q.p->scenes[s].jouent);
        prendre_scene(s);
        Q.scene_debut = t;
    }
    decider(D_SCENE, s, 0, 0, t, 0);
}

void seq_scene(int scene, int mesures)
{
    if (scene < 0 || scene > SCENE_FIN || (scene < SCENE_FIN && scene >= Q.p->nb_scenes))
        return;
    if (!Q.joue)
    {
        // À l'arrêt, tout de suite (la fin du set n'a rien à finir).
        if (scene == SCENE_FIN)
            return;
        projet_faire_jouer(Q.p, Q.p->scenes[scene].jouent);
        prendre_scene(scene);
        // L'horloge du Mac peut faire reprendre la lecture au milieu du morceau : elle commencera là.
        scene_ici();
        Q.scene_choisie = true;
        Q.attente = Q.vu_attente = SCENE_AUCUNE;
        scene_entendue(scene, Q.scene_debut);
        return;
    }
    if (Q.vu_attente == scene)
    {
        seq_scene_annuler();
        return;
    }
    // Le premier temps de la première mesure pas encore décidée dont le rang
    // dans la scène est un multiple de « mesures ».
    if (Q.scene_debut > Q.tick)
        Q.scene_debut = Q.tick - Q.tick % IMPULSIONS_MESURE;
    uint32_t m = (uint32_t)(mesures < 1 ? 1 : mesures);
    uint32_t n = ((Q.tick + IMPULSIONS_MESURE - 1) / IMPULSIONS_MESURE * IMPULSIONS_MESURE - Q.scene_debut) / IMPULSIONS_MESURE;
    Q.attente = Q.vu_attente = scene;
    Q.attente_tick = Q.scene_debut + (n + m - 1) / m * m * IMPULSIONS_MESURE;
}

void seq_scene_annuler(void)
{
    Q.attente = Q.vu_attente = SCENE_AUCUNE;
}

int seq_scene_jouee(void)
{
    return Q.vu_scene;
}

int seq_scene_en_attente(void)
{
    return Q.vu_attente;
}

uint32_t seq_scene_impulsions(void)
{
    return Q.joue && Q.vu_tick > Q.vu_scene_debut ? Q.vu_tick - Q.vu_scene_debut : 0;
}

uint32_t seq_scene_depart(void)
{
    return Q.joue ? Q.vu_scene_debut : 0;
}

uint32_t seq_scene_reste(void)
{
    if (!Q.joue || Q.vu_attente == SCENE_AUCUNE)
        return 0;
    return Q.attente_tick > Q.vu_tick ? Q.attente_tick - Q.vu_tick : 0;
}

bool seq_fini(void)
{
    return Q.joue && Q.vu_fini;
}

void seq_solo(int cible)
{
    Q.solo = cible >= 0 && cible < NB_COUPURES ? cible : -1;
}

int seq_solo_cible(void)
{
    return Q.solo;
}

void seq_roulement(bool tenu)
{
    if (tenu && !Q.roulement)
        Q.roulement_n = 0;
    Q.roulement = tenu;
}

// Hors de la lecture, aucun pas ne le dit : les nuages d'une note tenue à la main, et
// les LFO calés, vont au tempo, sans swing.
static void tempo_des_nuages(void)
{
    synthe_grain_tempo((int)trames_fraction(25 * TICKS_PAS));
}

static void arreter_transport(void)
{
    // Les coupures demandées pour la mesure suivante se font à l'arrêt ; la
    // scène qui attendait ne part pas.
    appliquer_coupures();
    Q.attente = Q.vu_attente = SCENE_AUCUNE;
    Q.silence = Q.vu_fini = false;
    Q.joue = 0;
    Q.differe = false;
    Q.nb_suites = 0;
    tout_lacher();
    tempo_des_nuages();
    for (int i = 0; i <= NB_PISTES; i++)
        Q.pas_courant[i] = -1;
}

void seq_lecture(void)
{
    // Horloge externe : c'est l'horloge reçue qui lance ; un membre d'un
    // ensemble (un miroir aussi) : le chef.
    if (externe() || Q.role == ENS_MEMBRE || Q.role == ENS_MIROIR)
        return;
    uint32_t garde = apres_les_decisions();
    if (Q.joue)
        arreter_transport();
    demarrer_transport(0);
    Q.acc = Q.spt;  // la première impulsion tombe au prochain bloc décidé
    Q.departs++;
    Q.rep_connu = false;
    Q.rep_change = false;
    if (Q.p->envoi_horloge)
        midi_octet(0xFA);
    trame_evt = garde;
}

void seq_arret(void)
{
    if (!Q.joue)
        return;
    // Le son s'arrête tout de suite ; l'arrêt part en MIDI après les
    // impulsions déjà envoyées.
    uint32_t garde = apres_les_decisions();
    arreter_transport();
    if (!externe() && Q.p->envoi_horloge)
        midi_octet(0xFC);
    trame_evt = garde;
}

bool seq_joue(void)
{
    return Q.joue;
}

// Écoute

static void ecoute_fin(void)
{
    for (int i = 0; i < Q.ecoute_n; i++)
        note_off(Q.ecoute_piste, Q.ecoute_canal, Q.ecoute_sortie, Q.ecoute_notes[i]);
    Q.ecoute_n = 0;
    Q.ecoute_reste = 0;
}

static void ecouter(int piste, const uint8_t *notes, int n, int vel)
{
    if (Q.ecoute_n)
        ecoute_fin();
    const batterie_t *b = &Q.p->batterie;
    const piste_t *pi = piste < NB_PISTES ? &Q.p->pistes[piste] : NULL;
    Q.ecoute_piste = (uint8_t)piste;
    Q.ecoute_canal = pi ? pi->canal : b->canal;
    Q.ecoute_sortie = (uint8_t)((pi ? pi->sortie : b->sortie) | SORTIE_SYNTHE);
    for (int i = 0; i < n; i++)
    {
        Q.ecoute_notes[i] = (uint8_t)borner(notes[i] + (pi ? pi->octave * 12 : 0), 0, 127);
        note_on(piste, Q.ecoute_canal, Q.ecoute_sortie, Q.ecoute_notes[i], vel);
    }
    Q.ecoute_n = (uint8_t)n;
    Q.ecoute_reste = FREQ_ECH / 2;
}

void seq_ecouter_accord(const accord_t *a)
{
    uint8_t notes[NOTES_ACCORD_MAX];
    int n = accord_notes(a, notes);
    ecouter(PISTE_ACCORDS, notes, n, 100);
}

void seq_frapper(int fut, int vel)
{
    uint8_t n = NOTES_FUTS[borner(fut, 0, NB_FUTS - 1)];
    ecouter(PISTE_BATTERIE, &n, 1, vel);
}

void seq_ecouter_note(int piste, int note, int vel)
{
    uint8_t n = (uint8_t)borner(note - Q.p->pistes[piste].octave * 12, 0, 127);
    ecouter(piste, &n, 1, vel);
}

static void directe_off(int i)
{
    note_off(Q.directes[i].piste, Q.directes[i].canal, Q.directes[i].sortie, Q.directes[i].note);
    Q.directes[i] = Q.directes[--Q.nb_directes];
}

void seq_note_directe(int piste, int note, int vel)
{
    piste = borner(piste, 0, NB_PISTES - 1);
    note = borner(note, 0, 127);
    for (int i = 0; i < Q.nb_directes; i++)
    {
        if (Q.directes[i].piste == piste && Q.directes[i].note == note)
        {
            directe_off(i);
            break;
        }
    }
    if (vel <= 0)
        return;
    if (Q.nb_directes == (int)(sizeof(Q.directes) / sizeof(Q.directes[0])))
        directe_off(0);
    const piste_t *pi = &Q.p->pistes[piste];
    int i = Q.nb_directes++;
    Q.directes[i].piste = (uint8_t)piste;
    Q.directes[i].note = (uint8_t)note;
    Q.directes[i].canal = pi->canal;
    Q.directes[i].sortie = (uint8_t)(pi->sortie | SORTIE_SYNTHE);
    note_on(piste, Q.directes[i].canal, Q.directes[i].sortie, note, vel);
}

void seq_lacher_directes(void)
{
    while (Q.nb_directes > 0)
        directe_off(Q.nb_directes - 1);
}

// Bloc

void seq_appliquer(void)
{
    projet_t *p = Q.p;
    // Trames × 65536 par impulsion, en vraies trames du son (commun.h).
    Q.spt = (uint32_t)(((uint64_t)HORLOGE_BUS * 60 * (65536 / TOPS_PAR_TRAME)) / ((uint32_t)p->tempo * PPQN));
    // Le chef d'un ensemble : le tempo vaut depuis la dernière impulsion
    // décidée.
    if (Q.role == ENS_CHEF && Q.rep_connu && Q.spt != Q.spt_decide)
    {
        Q.rep_change = true;
        Q.chg_tick = Q.rep_tick;
        Q.chg_trame = Q.rep_trame;
    }
    Q.spt_decide = Q.spt;
    // Trames par double croche, selon l'horloge suivie.
    uint32_t par_pas = externe() ? (Q.ext_periode * TICKS_PAS) >> 8
                                  : (uint32_t)(((uint64_t)Q.spt * TICKS_PAS) >> 16);
    Q.echo_trames = (int32_t)(par_pas * p->echo_temps);
    synthe_echo(Q.echo_trames, p->echo_retour, p->echo_niveau);
    synthe_echo_grain(p->echo_grain);
    if (!Q.joue)
        tempo_des_nuages();     // (en lecture, le pas suivant le dira)
    synthe_volume(p->volume);
    synthe_solo(p->solo != 0);
    // Le nuage de chaque piste, et le sens où elle lit son sample. (Son second
    // sample vient de la carte : l'interface le donne, lot_grain.h.)
    for (int i = 0; i < NB_PISTES; i++)
    {
        synthe_grain(i, p->grains[i]);
        synthe_envers(i, p->envers[i]);
    }
    // Les sons de la batterie : recalculés seulement s'ils ont changé.
    for (int f = 0; f < NB_FUTS; f++)
    {
        synthe_batterie(f, p->batterie.modele[f], p->batterie.son[f]);
        synthe_batterie_echo(f, p->batterie.echo[f]);
        synthe_etouffe(f, p->etouffe[f]);
    }
    synthe_batterie_kit(p->batterie.volume, p->batterie.envoi);
}

// Un membre d'un ensemble, au début d'un bloc : son impulsion suivante est
// ramenée vers la place que lui donnent les repères du chef, d'un huitième de
// l'écart par bloc (au plus BLOC / 4 trames). Au départ du chef, ou à plus de
// 20 ms de sa place, il prend la première impulsion du chef qui tombe à
// partir de ce bloc, à sa trame exacte (un départ plus loin attend son bloc).
//
// La place d'une impulsion se compte depuis le dernier repère qui la précède,
// au tempo de ce repère : le chef décide en avance, son repère le plus récent
// est souvent plus loin que ce que joue le membre ; un changement de tempo ne
// vaut ainsi qu'à partir de l'impulsion où le chef l'a fait. Le membre avance
// vers l'impulsion n au tempo qui la sépare de la précédente.
#define SAUT_CHEF ((int64_t)TRAMES_MS(20) << 16)

static int64_t spt_de(int tempo)
{
    return (int64_t)(((uint64_t)HORLOGE_BUS * 60 * (65536 / TOPS_PAR_TRAME)) / ((uint32_t)tempo * PPQN));
}

// Le repère qui règle l'impulsion n : le dernier qui la précède (ou le plus
// ancien).
static const seq_repere_t *repere_de(int64_t n)
{
    for (int i = Q.nb_hist - 1; i > 0; i--)
        if ((int64_t)Q.hist[i].tick <= n)
            return &Q.hist[i];
    return &Q.hist[0];
}

// La trame de l'impulsion n du chef, depuis « debut », × 65536.
static int64_t place_de(int64_t n, uint32_t debut)
{
    const seq_repere_t *r = repere_de(n);
    return (int64_t)(int32_t)(r->trame - debut) * 65536 + (n - (int64_t)r->tick) * spt_de(r->tempo);
}

// Le tempo du chef entre l'impulsion n − 1 et n devient celui du projet.
static void tempo_vers(int64_t n)
{
    int tempo = repere_de(n - 1)->tempo;
    if (tempo != Q.p->tempo)
    {
        Q.p->tempo = (uint16_t)tempo;
        seq_appliquer();
    }
}

static void suivre_bloc(uint32_t debut)
{
    if (Q.role != ENS_MEMBRE || !Q.nb_hist || !Q.chef_joue)
        return;
    bool depart = !Q.joue || Q.hist[0].departs != Q.departs_suivis;
    if (!depart)
    {
        tempo_vers(Q.tick);
        int64_t spt = Q.spt;
        int64_t ecart = (spt - (int64_t)Q.acc) - place_de(Q.tick, debut);
        Q.ecart_chef = (int32_t)(ecart > INT32_MAX ? INT32_MAX : (ecart < INT32_MIN ? INT32_MIN : ecart));
        if (ecart < SAUT_CHEF && ecart > -SAUT_CHEF)
        {
            int64_t c = ecart / 8, lim = (int64_t)BLOC << 14;
            c = c > lim ? lim : (c < -lim ? -lim : c);
            int64_t acc = (int64_t)Q.acc + c;
            // Jamais une impulsion avant le début du bloc.
            Q.acc = (uint32_t)(acc < 0 ? 0 : (acc > spt ? spt : acc));
            return;
        }
    }
    // La première impulsion du chef à partir du début du bloc (jamais avant
    // la première) : d'après le dernier repère, puis précisée.
    const seq_repere_t *der = &Q.hist[Q.nb_hist - 1];
    int64_t rel = (int64_t)(int32_t)(der->trame - debut) * 65536, s = spt_de(der->tempo);
    int64_t n = der->tick + (rel < 0 ? (-rel + s - 1) / s : -(rel / s));
    for (int k = 0; k < 64 && n > 0 && place_de(n - 1, debut) >= 0; k++)
        n--;
    for (int k = 0; k < 64 && place_de(n, debut) < 0; k++)
        n++;
    if (n < 0)
        n = 0;
    int64_t e = place_de(n, debut);
    tempo_vers(n);
    if (e < 0 || e >= (int64_t)Q.spt)
        return;
    if (depart)
    {
        demarrer_transport((uint32_t)n);
        Q.departs_suivis = Q.hist[0].departs;
    }
    else
    {
        Q.differe = false;
        Q.nb_suites = 0;
        Q.tick = (uint32_t)n;
        situer_accord(Q.tick);
        memset(Q.arp_pos, 0, sizeof(Q.arp_pos));
    }
    Q.acc = (uint32_t)((int64_t)Q.spt - e);
    Q.ecart_chef = 0;
}

void seq_bloc(void)
{
    projet_t *p = Q.p;

    // Le miroir ne décide rien : ce qu'il joue vient du chef.
    if (Q.role == ENS_MIROIR)
    {
        Q.trames += BLOC;
        return;
    }

    begayer_bloc();
    if (Q.ecoute_reste > 0)
    {
        Q.ecoute_reste -= BLOC;
        if (Q.ecoute_reste <= 0)
            ecoute_fin();
    }

    if (!externe())
    {
        suivre_bloc(trame_evt);
        if (Q.joue)
        {
            Q.acc += BLOC << 16;
            // Une impulsion qui tombe pile à la fin du bloc est pour le suivant.
            uint32_t debut = trame_evt;
            while (Q.acc > Q.spt)
            {
                Q.acc -= Q.spt;
                // Ses messages MIDI portent sa trame exacte dans le bloc : ce
                // qui reste de l'accumulateur est le temps écoulé depuis.
                trame_evt = debut + BLOC - (Q.acc >> 16);
                traiter_impulsion();
            }
            entre_impulsions(debut + BLOC);
            trame_evt = debut;
        }
    }
    else
    {
        // Datées : chacune à sa trame.
        uint32_t debut = trame_evt, fin = debut + BLOC;
        while (Q.prog_lu != Q.prog_ecrit)
        {
            uint32_t tr = Q.prog[Q.prog_lu & 63].trame;
            uint8_t st = Q.prog[Q.prog_lu & 63].st;
            if ((int32_t)(tr - fin) >= 0)
                break;
            Q.prog_lu++;
            trame_evt = (int32_t)(tr - debut) > 0 ? tr : debut;
            if (st == 0xF8)
            {
                Q.ext_lachee = Q.trames;
                if (Q.joue)
                    traiter_impulsion();
            }
            else
            {
                transport_recu(st);
            }
        }
        trame_evt = debut;

        // Sans date : jouées espacées d'au moins 3/4 de la période mesurée :
        // un paquet réseau qui en apporte plusieurs d'un coup ne fait pas un
        // fla. Avec trois en retard, on rattrape.
        while (Q.ext_attente > 0)
        {
            uint32_t ecart = Q.trames - Q.ext_lachee;
            if (ecart > FREQ_ECH)
                ecart = FREQ_ECH;
            if (Q.ext_attente < 3 && (ecart << 8) < Q.ext_periode * 3 / 4)
                break;
            Q.ext_attente--;
            Q.ext_lachee = Q.trames;
            if (Q.joue)
                traiter_impulsion();
        }
        entre_impulsions(debut + BLOC);
        // Suivre le tempo reçu pour l'écho, sans le toucher pour un écart
        // de moins de 2 %.
        if ((Q.trames & 0x3FFF) == 0)
        {
            int32_t voulu = (int32_t)(((Q.ext_periode * TICKS_PAS) >> 8) * p->echo_temps);
            int32_t d = voulu - Q.echo_trames;
            if (d * 50 > Q.echo_trames || d * 50 < -Q.echo_trames)
                seq_appliquer();
        }
    }

    Q.trames += BLOC;
}

// MIDI reçu

// Les réglages que mènent des contrôles MIDI, chacun dans ses valeurs à lui. Le Pupitre a la même liste (SONS,
// pupitre/v1/logiciel/pupitre/src/coeur/son.c).
enum { R_ECHO_TEMPS = NB_PARAMS, R_ECHO_RETOUR, R_ECHO_NIVEAU, R_TIMBRE };
static const struct { uint8_t cc, id; } CONTROLES[] =
{
    // De n'importe qui : un clavier, un séquenceur
    { 1, P_LFO_HAUTEUR }, { 7, P_VOLUME }, { 10, P_PAN }, { 71, P_RESO }, { 72, P_AR }, { 73, P_AA }, { 74, P_COUPURE },
    { 75, P_AD }, { 91, P_ECHO },
#define NB_POUR_TOUS 9
    // Du Pupitre seul. R_TIMBRE se dit et ne se règle pas : ce que mène P_LFO_LARGEUR dans ce son (patch_timbre)
    { 70, P_SATURATION }, { 94, P_BRUIT }, { 79, P_AS }, { 93, P_STEREO }, { 80, P_LFO_FORME }, { 76, P_LFO_VITESSE }, { 81, P_LFO_TEMPO },
    { 77, P_LFO_FILTRE }, { 92, P_TREMOLO }, { 95, P_LFO_LARGEUR }, { 83, R_TIMBRE },
    // Ceux du morceau entier : pour la batterie aussi
    { 12, R_ECHO_TEMPS }, { 13, R_ECHO_RETOUR }, { 14, R_ECHO_NIVEAU },
#define NB_DU_MORCEAU 3
};
#define NB_CONTROLES (int)(sizeof(CONTROLES) / sizeof(CONTROLES[0]))

// Ce que le Pupitre sait de nous (seq_dire_son) : le bras montré, ses valeurs, la trame où on les lui a dites.
static struct
{
    bool la;
    uint8_t piste, v[NB_CONTROLES];
    uint32_t trame;
} dit;

static int piste_du_son(int piste) { return Q.p->solo || piste == PISTE_BATTERIE ? 0 : piste; }     // un seul instrument : le son de la première

static int reglage(int piste, int id)
{
    const patch_t *p = &Q.p->pistes[piste_du_son(piste)].patch;
    switch (id)
    {
        case R_ECHO_TEMPS: return Q.p->echo_temps;
        case R_ECHO_RETOUR: return Q.p->echo_retour;
        case R_ECHO_NIVEAU: return Q.p->echo_niveau;
        case R_TIMBRE: return patch_timbre(p, Q.p->samples[piste_du_son(piste)][0] != 0);
        default: return p->p[id];
    }
}

static void controle(int piste, int cc, int v)
{
    if (cc == 120 || cc == 123)
    {
        tout_lacher();
        return;
    }
    for (int k = 0; k < (dit.la ? NB_CONTROLES : NB_POUR_TOUS); k++)
    {
        const int id = CONTROLES[k].id, son = piste_du_son(piste);
        if (CONTROLES[k].cc != cc)
            continue;
        if (id < NB_PARAMS)
        {
            if (piste == PISTE_BATTERIE)
                return;
            v = borner(v, 0, PARAMS[id].max);
            Q.p->pistes[son].patch.p[id] = (uint8_t)v;
            synthe_param(son, id, v);
        }
        else if (id == R_TIMBRE)
            return;
        else
        {
            if (id == R_ECHO_TEMPS)
                Q.p->echo_temps = (uint8_t)borner(v, 1, 16);
            else
                *(id == R_ECHO_RETOUR ? &Q.p->echo_retour : &Q.p->echo_niveau) = (uint8_t)v;
            seq_appliquer();
        }
        if (id >= NB_PARAMS || son == piste_du_son(dit.piste))
            dit.v[k] = (uint8_t)reglage(piste, id);     // il le sait, c'est lui qui le dit : pas de réponse
    }
}

// Départ, reprise, arrêt reçus du Mac.
static void transport_recu(uint8_t st)
{
    switch (st)
    {
        case 0xFA:
            if (Q.joue)
                arreter_transport();
            demarrer_transport(0);
            Q.ext_attente = 0;
            Q.retards = 0;
            Q.en_retard = 0;
            break;
        case 0xFB:
            Q.joue = 1;
            Q.scene_choisie = false;
            break;
        case 0xFC:
            if (Q.joue)
                arreter_transport();
            break;
        default:
            break;
    }
}

#define MARGE_DEPART TRAMES_MS(60)
#define MARGE_MIN TRAMES_MS(10)
#define MARGE_MAX TRAMES_MS(200)
#define MARGE_EN_PLUS TRAMES_MS(5)
#define RETARDS_GRANDIR 3
#define RETARDS_FENETRE TRAMES_MS(2000)

// Un message temps réel daté : il sera joué à sa trame plus la marge, la même
// pour tous, pour que la DS reste calée sur le Mac (et sur ce qui le suit).
// À l'arrêt, la marge s'apprend : une impulsion arrivée trop tard la fait
// grandir de son retard (et de 5 ms) ; quand tout arrive avec plus de 10 ms
// d'avance, elle baisse d'une trame toutes les 8 impulsions. En lecture, elle
// ne bouge plus pour une hésitation du Wi-Fi : les impulsions en retard sont
// jouées au plus tôt, et la DS retrouve sa place dès qu'elles arrivent à
// temps. Elle grandit (du pire de ces retards, et de 5 ms) quand les
// hésitations reviennent : trois en deux secondes. Jamais deux impulsions à
// moins d'une demi-période l'une de l'autre : un rattrapage ne fait pas de fla.
static void programmer(uint8_t st, uint32_t ideale)
{
    if (st == 0xF8)
    {
        // Le tempo, d'après les heures du Mac : sans les à-coups du Wi-Fi.
        uint32_t dt = ideale - Q.ext_datee;
        if (Q.ext_datee && dt > 0 && dt < FREQ_ECH)
        {
            int32_t ecart = (int32_t)(dt << 8) - (int32_t)Q.ext_periode;
            Q.ext_periode = (uint32_t)((int32_t)Q.ext_periode + ecart / 8);
            if (ecart < 0)
                ecart = -ecart;
            Q.ext_ecart = (uint32_t)((int32_t)Q.ext_ecart + (ecart - (int32_t)Q.ext_ecart) / 16);
        }
        Q.ext_datee = ideale | 1;
    }
    // Le plus tôt possible : le prochain bloc que le séquenceur décidera.
    uint32_t maintenant = trame_seq;
    uint32_t cible = ideale + Q.marge;
    int32_t avance = (int32_t)(cible - maintenant);
    if (avance < 0)
    {
        uint32_t retard = (uint32_t)(-avance);
        if (!Q.joue)
        {
            Q.marge = (uint32_t)borner((int)(Q.marge + retard + MARGE_EN_PLUS), MARGE_MIN, MARGE_MAX);
            Q.marge_calme = 0;
        }
        else
        {
            if (st == 0xF8)
                Q.en_retard++;
            // Une hésitation compte une fois, quel que soit le nombre de ses
            // impulsions en retard.
            if (!Q.en_hesitation)
            {
                if (!Q.retards || (int32_t)(maintenant - Q.retards_debut) > (int32_t)RETARDS_FENETRE)
                {
                    Q.retards = 0;
                    Q.retard_pire = 0;
                    Q.retards_debut = maintenant;
                }
                Q.retards++;
                Q.en_hesitation = true;
            }
            if (retard > Q.retard_pire)
                Q.retard_pire = retard;
            if (Q.retards >= RETARDS_GRANDIR)
            {
                Q.marge = (uint32_t)borner((int)(Q.marge + Q.retard_pire + MARGE_EN_PLUS), MARGE_MIN, MARGE_MAX);
                Q.retards = 0;
                Q.retard_pire = 0;
            }
        }
        cible = maintenant;
    }
    else if (st == 0xF8)
    {
        Q.en_hesitation = false;
    }
    if (avance >= 0 && st == 0xF8 && !Q.joue && avance > (int32_t)TRAMES_MS(10) && ++Q.marge_calme >= 8)
    {
        Q.marge_calme = 0;
        if (Q.marge > MARGE_MIN)
            Q.marge--;
    }
    // Dans l'ordre, et les impulsions à une demi-période au moins l'une de l'autre.
    if (Q.prog_connue && (int32_t)(cible - Q.prog_derniere) < 0)
        cible = Q.prog_derniere;
    if (st == 0xF8 && Q.f8_connue && (int32_t)(cible - (Q.prog_f8 + (Q.ext_periode >> 9))) < 0)
        cible = Q.prog_f8 + (Q.ext_periode >> 9);
    if (Q.prog_ecrit - Q.prog_lu < 64)
    {
        Q.prog[Q.prog_ecrit & 63].trame = cible;
        Q.prog[Q.prog_ecrit & 63].st = st;
        Q.prog_ecrit++;
        Q.prog_derniere = cible;
        Q.prog_connue = true;
        if (st == 0xF8)
        {
            Q.prog_f8 = cible;
            Q.f8_connue = true;
        }
    }
}

void seq_midi_recu_a(const uint8_t *msg, int len, bool date, uint32_t trame)
{
    uint8_t st = len >= 1 ? msg[0] : 0;
    if (date && (st == 0xF8 || st == 0xFA || st == 0xFB || st == 0xFC) && externe())
    {
        journal(0, msg, len);
        Q.ext_vue = Q.trames | 1;
        Q.ext_vue_datee = Q.trames | 1;
        programmer(st, trame);
        return;
    }
    seq_midi_recu(msg, len);
}

int seq_horloge_marge_ms(void)
{
    if (!externe() || !Q.ext_vue_datee || (int32_t)(Q.trames - Q.ext_vue_datee) >= FREQ_ECH / 2)
        return -1;
    return (int)MS_TRAMES(Q.marge);
}

uint32_t seq_horloge_en_retard(void)
{
    return Q.en_retard;
}

void seq_midi_recu(const uint8_t *msg, int len)
{
    if (len < 1)
        return;
    journal(0, msg, len);
    uint8_t st = msg[0];

    if (st >= 0xF8)
    {
        Q.ext_vue = Q.trames | 1;
        if (!externe())
            return;
        switch (st)
        {
            case 0xF8:
            {
                uint32_t dt = Q.trames - Q.ext_derniere;
                if (Q.ext_derniere && dt > 0 && dt < FREQ_ECH)
                {
                    int32_t ecart = (int32_t)(dt << 8) - (int32_t)Q.ext_periode;
                    Q.ext_periode = (uint32_t)((int32_t)Q.ext_periode + ecart / 8);
                    if (ecart < 0)
                        ecart = -ecart;
                    Q.ext_ecart = (uint32_t)((int32_t)Q.ext_ecart + (ecart - (int32_t)Q.ext_ecart) / 16);
                }
                Q.ext_derniere = Q.trames | 1;
                if (Q.ext_attente < 48)
                    Q.ext_attente++;
                break;
            }
            default:
                transport_recu(st);
                break;
        }
        return;
    }

    if (st == 0xF2 && len >= 3)
    {
        // Position dans le morceau, en doubles croches
        if (externe() && !Q.joue)
        {
            Q.tick = (uint32_t)(msg[1] | (msg[2] << 7)) * TICKS_PAS;
            // La scène continue d'où elle était, sauf choisie à l'arrêt, ou si l'on revient avant son début.
            if (Q.scene_choisie || Q.tick < Q.scene_debut)
            {
                scene_ici();
                Q.scene_choisie = true;     // (une autre position peut suivre)
            }
            Q.vu_scene_debut = Q.scene_debut;
            situer_accord(Q.tick);
            entendre_position(Q.tick, Q.accord, Q.progression, Q.accord_debut);
        }
        return;
    }
    // Le miroir ne joue que ce que joue son chef.
    if (st < 0x80 || st >= 0xF0 || len < 2 || Q.role == ENS_MIROIR)
        return;

    // Le clavier joue tout de suite (decider : un miroir l'entend aussi).
    int piste = Q.piste_clavier;
    switch (st & 0xF0)
    {
        case 0x90:
            if (len >= 3 && msg[2] && piste == PISTE_BATTERIE)
            {
                decider(D_FRAPPE, fut_de_note(msg[1]), msg[2], 0, 0, 0);
                break;
            }
            if (len >= 3 && msg[2])
            {
                decider(D_ON, piste, msg[1] & 127, msg[2], 0, 0);
                Q.tenues[msg[1] & 127] = (uint8_t)(piste + 1);
                break;
            }
            // vélocité 0 : une fin de note
            // fall through
        case 0x80:
        {
            int n = msg[1] & 127;
            if (Q.tenues[n] || piste != PISTE_BATTERIE)
                decider(D_OFF, Q.tenues[n] ? Q.tenues[n] - 1 : piste, n, 0, 0, 0);
            Q.tenues[n] = 0;
            break;
        }
        case 0xB0:
            // Le Pupitre dit de quel bras il parle (seq_dire_son) : un cran de trop pendant qu'on en change ne va pas au suivant.
            if (dit.la && (msg[0] & 15) >= 1 && (msg[0] & 15) <= PISTE_BATTERIE + 1)
                piste = (msg[0] & 15) - 1;
            if (len >= 3 && (piste != PISTE_BATTERIE || dit.la))
                controle(piste, msg[1], msg[2]);
            break;
        default:
            break;
    }
}

void seq_piste_clavier(int piste)
{
    Q.piste_clavier = (uint8_t)borner(piste, 0, PISTE_BATTERIE);
}

// Tout d'un coup, dans un seul paquet : le bras (programme 0 à 4), puis ses réglages, sur le canal du bras plus un. Un paquet perdu se
// rattrape donc à la seconde suivante. Le journal n'en dit rien : il noierait le reste.
void seq_dire_son(bool la)
{
    const int piste = Q.piste_clavier;
    const uint32_t depuis = Q.trames - dit.trame;
    bool change = !dit.la || dit.piste != piste;
    dit.la = la;
    if (!la)
        return;
    uint8_t m[2 + 3 * NB_CONTROLES] = { 0xC0, (uint8_t)piste };
    int n = 2;
    for (int k = piste == PISTE_BATTERIE ? NB_CONTROLES - NB_DU_MORCEAU : 0; k < NB_CONTROLES; k++)
    {
        m[n++] = (uint8_t)(0xB1 + piste);
        m[n++] = CONTROLES[k].cc;
        m[n++] = (uint8_t)reglage(piste, CONTROLES[k].id);
        change |= dit.v[k] != m[n - 1] && depuis > FREQ_ECH / 30;
    }
    if (!change && depuis < FREQ_ECH)
        return;
    for (int i = n, k = NB_CONTROLES; i > 2; i -= 3)
        dit.v[--k] = m[i - 1];
    dit.piste = (uint8_t)piste;
    dit.trame = Q.trames;
    midi_en_file(m, n);
}

int seq_notes_tenues(uint8_t *notes, int max)
{
    int n = 0;
    for (int i = 0; i < 128 && n < max; i++)
        if (Q.tenues[i])
            notes[n++] = (uint8_t)i;
    return n;
}

// État

int seq_pas(int piste)
{
    return Q.joue ? Q.pas_courant[borner(piste, 0, PISTE_BATTERIE)] : -1;
}

int seq_progression(void)
{
    uint32_t depuis;
    return progression_de(Q.vu_scene, 0, &depuis);
}

uint32_t seq_progression_impulsions(void)
{
    uint32_t depuis;
    progression_de(Q.vu_scene, Q.vu_scene_debut, &depuis);
    return Q.vu_tick > depuis ? Q.vu_tick - depuis : 0;
}

const accord_t *seq_accords(int *nb)
{
    return accords_de(seq_progression(), nb);
}

int seq_accord(void)
{
    // La scène a pu en changer, ou en perdre, depuis la dernière impulsion entendue : on cherche alors où elle en est.
    int nb;
    const accord_t *a = seq_accords(&nb);
    const int g = seq_progression();
    if (Q.vu_progression == g)
        return borner(Q.vu_accord, 0, nb - 1);
    uint32_t debut;
    const uint32_t depuis = projet_progression_depuis(g, seq_scene_depart());
    return Q.joue && Q.vu_tick >= depuis ? accords_accord_a(a, nb, depuis, Q.vu_tick, &debut) : 0;
}

const accord_t *seq_accord_entendu(void)
{
    int nb;
    return &seq_accords(&nb)[seq_accord()];
}

int seq_tempo_x10(void)
{
    if (!externe())
        return Q.p->tempo * 10;
    if (Q.ext_periode == 0)
        return 0;
    return (int)(((uint64_t)HORLOGE_BUS * 600 * 256) / ((uint64_t)TOPS_PAR_TRAME * Q.ext_periode * PPQN));
}

int seq_horloge_ecart_us(void)
{
    return (int)(((uint64_t)Q.ext_ecart * 1000000u * TOPS_PAR_TRAME) / (256u * (uint64_t)HORLOGE_BUS));
}

bool seq_horloge_recue(void)
{
    return Q.ext_vue && (int32_t)(Q.trames - Q.ext_vue) < FREQ_ECH / 2;
}

uint32_t seq_impulsion(void)
{
    return Q.vu_tick;
}

// Ensemble

void seq_ensemble(int role)
{
    role = borner(role, ENS_SEUL, ENS_MIROIR);
    if (role == Q.role)
        return;
    // Le membre qui s'en va garde la lecture, à son propre tempo (celui du
    // chef, devenu le sien). Le miroir n'avait pas de lecture à lui : il
    // devient un miroir à l'arrêt, et s'arrête en le quittant.
    if (role == ENS_MIROIR && Q.joue)
    {
        uint32_t garde = apres_les_decisions();
        arreter_transport();
        trame_evt = garde;
    }
    if (role == ENS_MIROIR || Q.role == ENS_MIROIR)
    {
        seq_miroir_oublier();
        Q.joue = 0;
        Q.attente = Q.vu_attente = SCENE_AUCUNE;
        Q.coupures = 0;
        Q.solo = -1;
        Q.roulement = false;
        memset(Q.nuage_dit, 0, sizeof(Q.nuage_dit));
        Q.begaie = false;
        Q.begaie_dit = 0;
        Q.silence = Q.vu_fini = false;
        for (int i = 0; i <= NB_PISTES; i++)
            Q.pas_courant[i] = -1;
    }
    Q.role = (uint8_t)role;
    Q.nb_hist = 0;
    Q.chef_joue = false;
    Q.rep_connu = false;
    Q.rep_change = false;
    Q.ecart_chef = 0;
    Q.chef_attend = false;
    Q.chef.nb = 0;
    seq_appliquer();
}

bool seq_accords_du_chef(const accord_t accords[NB_ACCORDS], int nb, int g, uint32_t des)
{
    if (Q.role != ENS_MEMBRE)
        return false;
    const bool attend = Q.joue && (int32_t)(des - Q.tick) >= 0;     // (l'impulsion Q.tick n'a pas encore joué)
    const struct accords_chef *la = attend && Q.chef_attend ? &Q.chef_suit : &Q.chef;
    const bool change = la->nb != nb || la->g != g || memcmp(la->a, accords, sizeof(la->a)) != 0
                        || (!la->g && memcmp(Q.p->accords, accords, sizeof(Q.p->accords)) != 0 && !attend);
    memcpy(Q.chef_suit.a, accords, sizeof(Q.chef_suit.a));
    Q.chef_suit.nb = (uint8_t)nb;
    Q.chef_suit.g = (uint8_t)g;
    Q.chef_suit.des = des;
    Q.chef_attend = attend;
    if (!attend)
        prendre_accords_du_chef();
    return change;
}

int seq_role(void)
{
    return Q.role;
}

void seq_repere(seq_repere_t *r)
{
    r->joue = Q.joue && Q.rep_connu;
    r->departs = Q.departs;
    r->tempo = Q.p->tempo;
    r->tick = Q.rep_tick;
    r->trame = Q.rep_trame;
    r->change = Q.rep_change;
    r->tick_change = Q.chg_tick;
    r->trame_change = Q.chg_trame;
    r->progression = (uint8_t)projet_progression(Q.p, Q.scene);
    r->scene_debut = Q.joue ? Q.scene_debut : 0;
}

// Un repère du chef rangé parmi ceux qu'on garde, par impulsions
// croissantes ; la même impulsion : sa trame d'après l'heure la plus récente.
// Plein, le plus ancien s'en va (ou celui-ci, s'il est plus ancien encore).
static void garder_repere(const seq_repere_t *r)
{
    int i = Q.nb_hist;
    while (i > 0 && Q.hist[i - 1].tick > r->tick)
        i--;
    if (i > 0 && Q.hist[i - 1].tick == r->tick)
    {
        Q.hist[i - 1] = *r;
        return;
    }
    if (Q.nb_hist == HIST_CHEF)
    {
        if (i == 0)
            return;
        memmove(Q.hist, Q.hist + 1, (size_t)(i - 1) * sizeof(Q.hist[0]));
        Q.hist[i - 1] = *r;
        return;
    }
    memmove(Q.hist + i + 1, Q.hist + i, (size_t)(Q.nb_hist - i) * sizeof(Q.hist[0]));
    Q.hist[i] = *r;
    Q.nb_hist++;
}

void seq_suivre(const seq_repere_t *r)
{
    if (Q.role != ENS_MEMBRE)
        return;
    Q.chef_joue = r->joue;
    // Le chef s'arrête, ou repart du début : comme lui, le membre se tait
    // tout de suite (le chef oublie ce qu'il avait décidé d'avance), puis
    // reprend à la première impulsion du nouveau départ.
    if (Q.joue && (!r->joue || r->departs != Q.departs_suivis))
    {
        uint32_t garde = apres_les_decisions();
        arreter_transport();
        trame_evt = garde;
    }
    if (!r->joue)
    {
        Q.nb_hist = 0;
        // Le tempo du chef, à l'arrêt aussi.
        if (r->tempo != Q.p->tempo && r->tempo >= 40 && r->tempo <= 240)
        {
            Q.p->tempo = r->tempo;
            seq_appliquer();
        }
        return;
    }
    if (r->tempo < 40 || r->tempo > 240)
        return;
    // Un autre départ : on repart de lui.
    if (Q.nb_hist && r->departs != Q.hist[0].departs)
        Q.nb_hist = 0;
    if (r->change && r->tick_change <= r->tick)
    {
        seq_repere_t c = *r;
        c.tick = r->tick_change;
        c.trame = r->trame_change;
        garder_repere(&c);
    }
    garder_repere(r);
}

int32_t seq_ecart_chef(void)
{
    return Q.role == ENS_MEMBRE && Q.joue ? Q.ecart_chef : 0;
}

// Le miroir

void seq_miroir_capter(bool oui)
{
    if (!oui)
        mir_lu = mir_ecrit;
    mir_capte = oui;
}

int seq_miroir_lire(seq_miroir_t *m)
{
    if (mir_lu == mir_ecrit)
        return 0;
    *m = miroir_file[(mir_lu++) & (SEQ_MIROIR_FILE - 1)];
    return 1;
}

uint32_t seq_miroir_perdues(void)
{
    return mir_perdues;
}

// Une décision venue du chef plus loin que cela (une heure fausse) ne
// bloque pas la file : elle se fait tout de suite. Une note, une frappe ou
// un clic arrivés plus en retard que MIROIR_TARD (le réseau s'est tu) ne se
// jouent plus ; une fin de note et ce que montre l'écran, si.
#define MIROIR_LOIN (4 * AVANCE_MIDI)
#define MIROIR_TARD TRAMES_MS(20)
// Une note qui attendait, et que l'heure du chef reculée (un émulateur
// arrêté) met en retard, se joue aussitôt jusqu'à MIROIR_RECULE ; au-delà
// (un long arrêt), elle s'oublie : ce qu'il a tu ne se rejoue pas d'un coup.
#define MIROIR_RECULE TRAMES_MS(50)

bool seq_miroir_jouer(const seq_miroir_t *m)
{
    if (Q.role != ENS_MIROIR || m->type >= SEQ_M_NB)
        return false;
    if (m->type == SEQ_M_OUBLIER)
    {
        // Comme le chef : ce qui attendait pour l'écran se montre, le reste
        // s'oublie.
        while (dec_lu != dec_ecrit)
        {
            const decision_t *d = &decisions[(dec_lu++) & (TAILLE_DECISIONS - 1)];
            if (d->type == D_PAS)
                Q.pas_courant[d->a] = (int8_t)d->b;     // le temps qu'il dit n'est pas venu
            else if (d->type == D_SCENE || decision_de_geste(d))
                decision_faire(d);
        }
        return false;
    }
    if (m->type == SEQ_M_RELACHER)
    {
        synthe_relacher_tout();
        tempo_des_nuages();
        return false;
    }
    // Dans leurs bornes : l'écran lit ces valeurs dans des tableaux.
    decision_t d = { 0, m->v1, m->v2, m->type, m->a, m->b, m->c };
    switch (m->type)
    {
        case D_PAS:
            if (m->a > PISTE_BATTERIE)
                return false;
            if (m->b >= PAS_MAX)
                d.b = 0xFF;     // −1 : aucun pas
            break;
        case D_POSITION:
            d.a = (uint8_t)borner(m->a, 0, NB_ACCORDS - 1);
            d.b = (uint8_t)borner(m->b, 0, NB_PROGRESSIONS - 1);
            break;
        case D_SCENE:
            if (m->a > SCENE_FIN)
                return false;
            break;
        case D_NUAGE:
            if (m->a >= NB_PISTES)
                return false;
            break;
        default:
            break;
    }
    bool decale = m->type == D_FRAPPE || m->type == D_CLIC, temps = m->type == D_PAS && m->v1;
    int32_t dans = (int32_t)(m->trame - trames_sorties);
    if (m->date && dans >= 0 && dans < (int32_t)MIROIR_LOIN && dec_ecrit - dec_lu < TAILLE_DECISIONS)
    {
        // Une frappe, un clic, un pas qui dit le temps : le bloc de sa trame, et sa place dedans.
        // Le reste se fait au début d'un bloc (comme chez le chef) : le plus
        // proche de sa trame.
        uint32_t k = m->trame % BLOC;
        if (decale || temps)
        {
            d.bloc = m->trame - k;
            if (m->type != D_CLIC)
                d.c = (uint8_t)k;
            else
                d.a = (uint8_t)k;
        }
        else
        {
            d.bloc = m->trame - k + (k >= BLOC / 2 ? BLOC : 0);
        }
        // Rangée à sa place : après celles d'un bloc pas plus loin.
        uint32_t i = dec_ecrit++;
        while (i != dec_lu && (int32_t)(decisions[(i - 1) & (TAILLE_DECISIONS - 1)].bloc - d.bloc) > 0)
        {
            decisions[i & (TAILLE_DECISIONS - 1)] = decisions[(i - 1) & (TAILLE_DECISIONS - 1)];
            i--;
        }
        decisions[i & (TAILLE_DECISIONS - 1)] = d;
        return true;
    }
    if (m->date && dans < -(int32_t)MIROIR_TARD && (m->type == D_ON || decale))
        return false;
    if (m->type == D_FRAPPE)
        d.c = 0;
    else if (m->type == D_CLIC)
        d.a = 0;
    else if (temps)
        d.v1 = 0;       // sans son heure, il ne dit que le pas : les divisions courent d'elles-mêmes
    decision_faire(&d);
    return false;
}

uint32_t seq_miroir_reculer(uint32_t trames)
{
    if (Q.role != ENS_MIROIR)
        return 0;
    // Au bloc près : une frappe ou un clic gardent leur place dans le leur.
    trames -= trames % BLOC;
    if (!trames)
        return 0;
    // Toutes du même recul : leur ordre ne change pas.
    uint32_t j = dec_lu, oubliees = 0;
    for (uint32_t i = dec_lu; i != dec_ecrit; i++)
    {
        decision_t d = decisions[i & (TAILLE_DECISIONS - 1)];
        d.bloc -= trames;
        if ((int32_t)(d.bloc - trames_sorties) < -(int32_t)MIROIR_RECULE
            && (d.type == D_ON || d.type == D_FRAPPE || d.type == D_CLIC))
        {
            oubliees++;
            continue;
        }
        decisions[(j++) & (TAILLE_DECISIONS - 1)] = d;
    }
    dec_ecrit = j;
    return oubliees;
}

void seq_miroir_oublier(void)
{
    dec_lu = dec_ecrit;
    synthe_relacher_tout();
    for (int t = 0; t < NB_PISTES; t++)
        synthe_grain_geste(t, -1, -1, -1);
    synthe_begayer(0);
}

void seq_miroir_etat(uint8_t b[SEQ_MIROIR_ETAT])
{
    memset(b, 0, SEQ_MIROIR_ETAT);
    b[0] = Q.joue ? 1 : 0;
    b[1] = (uint8_t)(int8_t)Q.vu_attente;
    b[2] = (uint8_t)(int8_t)Q.solo;
    b[3] = Q.vu_fini ? 1 : 0;
    b[4] = (uint8_t)Q.vu_scene;
    b[5] = (uint8_t)Q.coupures;
    b[6] = Q.roulement ? 1 : 0;
    for (int i = 0; i < 4; i++)
    {
        b[8 + i] = (uint8_t)(Q.attente_tick >> (8 * i));
        b[12 + i] = (uint8_t)(Q.vu_scene_debut >> (8 * i));
    }
}

void seq_miroir_appliquer(const uint8_t b[SEQ_MIROIR_ETAT])
{
    if (Q.role != ENS_MIROIR)
        return;
    Q.joue = b[0] ? 1 : 0;
    Q.vu_attente = borner((int8_t)b[1], SCENE_AUCUNE, SCENE_FIN);
    Q.solo = borner((int8_t)b[2], -1, NB_COUPURES - 1);
    Q.vu_fini = b[3] != 0;
    Q.vu_scene = borner(b[4], 0, NB_SCENES - 1);
    Q.coupures = b[5] & ((1u << NB_COUPURES) - 1);
    Q.roulement = b[6] != 0;
    Q.attente_tick = Q.vu_scene_debut = 0;
    for (int i = 0; i < 4; i++)
    {
        Q.attente_tick |= (uint32_t)b[8 + i] << (8 * i);
        Q.vu_scene_debut |= (uint32_t)b[12 + i] << (8 * i);
    }
    if (!Q.joue)
        for (int i = 0; i <= NB_PISTES; i++)
            Q.pas_courant[i] = -1;
}

// La scène où était le projet, s'il l'a encore.
static int scene_du_projet(void)
{
    return Q.p->scene < Q.p->nb_scenes && Q.p->scene < NB_SCENES ? Q.p->scene : 0;
}

void seq_init(projet_t *projet)
{
    // Les décisions en attente : les fins de notes se font, le reste s'oublie.
    while (dec_lu != dec_ecrit)
    {
        const decision_t *d = &decisions[(dec_lu++) & (TAILLE_DECISIONS - 1)];
        if (d->type == D_OFF || decision_de_geste(d))
            decision_faire(d);
    }
    gestes_lacher();
    memset(&Q, 0, sizeof(Q));
    memset(&J, 0, sizeof(J));
    Q.p = projet;
    Q.hasard = 0x5EED1234u;
    Q.scene = Q.vu_scene = scene_du_projet();
    Q.attente = Q.vu_attente = SCENE_AUCUNE;
    Q.solo = -1;
    Q.ext_periode = (uint32_t)(((uint64_t)HORLOGE_BUS * 60 * 256) / ((uint64_t)TOPS_PAR_TRAME * 120 * PPQN));
    Q.marge = MARGE_DEPART;
    for (int i = 0; i < NB_PISTES; i++)
    {
        Q.pas_courant[i] = -1;
        synthe_patch(i, &projet->pistes[i].patch);
    }
    Q.pas_courant[PISTE_BATTERIE] = -1;
    seq_appliquer();
}

void seq_projet_change(void)
{
    Q.scene = Q.vu_scene = scene_du_projet();
    Q.scene_choisie = false;
    Q.scene_debut = Q.vu_scene_debut = 0;
    Q.vu_accord = 0;
    Q.attente = Q.vu_attente = SCENE_AUCUNE;
}

// Moteur

static int16_t bloc_reste[BLOC * 2];
static int nb_reste, pos_reste;

void seq_midi_ouvert(bool ouvert)
{
    midi_ouvert = ouvert;
}

// L'avance du séquenceur : seulement quand ses messages partent vers un Mac et
// qu'il donne le tempo (en externe, c'est le Mac qui décide de l'heure), ou
// qu'il mène un ensemble (ses membres apprennent ainsi un départ à temps).
// Jamais pour un membre (par la box, il peut avoir une session avec le Mac) :
// il décide au moment de jouer, sinon le départ du chef lui arriverait trop
// tard.
static uint32_t avance_voulue(void)
{
    const projet_t *p = Q.p;
    if (p && Q.role == ENS_CHEF)
        return AVANCE_MIDI;
    if (Q.role == ENS_MEMBRE || Q.role == ENS_MIROIR)
        return 0;
    if (!midi_ouvert || !p || externe())
        return 0;
    bool envoie = p->envoi_horloge || (p->batterie.sortie & SORTIE_MIDI);
    for (int t = 0; t < NB_PISTES && !envoie; t++)
        envoie = (p->pistes[t].sortie & SORTIE_MIDI) != 0;
    return envoie ? AVANCE_MIDI : 0;
}

uint32_t seq_avance(void)
{
    return avance_voulue();
}

void moteur_rendre(int16_t *sortie, int trames)
{
    while (trames > 0)
    {
        if (nb_reste == 0)
        {
            // Le début du bloc dans le flux du son. Le séquenceur décide
            // jusqu'au bloc qui sonnera « avance » trames plus tard (un seul
            // bloc sans avance ; l'avance changée, il rattrape ou attend).
            uint32_t debut = trames_sorties, avance = avance_voulue();
            en_avance = true;
            while ((int32_t)(trame_seq - (debut + avance)) <= 0)
            {
                trame_evt = trame_bloc = trame_seq;
                seq_bloc();
                trame_seq += BLOC;
            }
            en_avance = false;
            trame_evt = trame_bloc = debut;
            decisions_jouer(debut);
            synthe_bloc(bloc_reste);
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

uint32_t moteur_trames(void)
{
    return Q.trames;
}

uint32_t moteur_trames_sorties(void)
{
    return trames_sorties;
}

#if MACHINE_FORTE && !LABO
// Le moteur mis de côté : tout ce que ce fichier garde d'un bloc à l'autre,
// sauf la file du miroir (celui qui rend n'en a pas : mir_capte y est faux).
static struct
{
    __typeof__(Q) q;
    __typeof__(J) j;
    uint32_t sorties, evt, bloc, seq;
    bool avance, midi, capte;
    decision_t dec[TAILLE_DECISIONS];
    uint32_t ecrit, lu;
    int16_t reste[BLOC * 2];
    int nb, pos;
} a_part;

static void echanger(void *a, void *b, size_t n)
{
    uint8_t *x = a, *y = b, t[1024];
    while (n)
    {
        size_t k = n < sizeof(t) ? n : sizeof(t);
        memcpy(t, x, k);
        memcpy(x, y, k);
        memcpy(y, t, k);
        x += k;
        y += k;
        n -= k;
    }
}

#define ECHANGER(a, b) do { _Static_assert(sizeof(a) == sizeof(b), "pas le même état"); echanger(&(a), &(b), sizeof(a)); } while (0)

void moteur_echanger(void)
{
    ECHANGER(Q, a_part.q);
    ECHANGER(J, a_part.j);
    ECHANGER(trames_sorties, a_part.sorties);
    ECHANGER(trame_evt, a_part.evt);
    ECHANGER(trame_bloc, a_part.bloc);
    ECHANGER(trame_seq, a_part.seq);
    ECHANGER(en_avance, a_part.avance);
    ECHANGER(midi_ouvert, a_part.midi);
    ECHANGER(mir_capte, a_part.capte);
    ECHANGER(decisions, a_part.dec);
    ECHANGER(dec_ecrit, a_part.ecrit);
    ECHANGER(dec_lu, a_part.lu);
    ECHANGER(bloc_reste, a_part.reste);
    ECHANGER(nb_reste, a_part.nb);
    ECHANGER(pos_reste, a_part.pos);
}

void moteur_neuf(projet_t *projet)
{
    trames_sorties = trame_evt = trame_bloc = trame_seq = 0;
    en_avance = midi_ouvert = mir_capte = false;
    dec_ecrit = dec_lu = 0;
    nb_reste = pos_reste = 0;
    seq_init(projet);
}

uint32_t moteur_trame_impulsion(uint32_t n)
{
    return (uint32_t)(((uint64_t)n * Q.spt + 0xFFFF) >> 16);
}
#endif
