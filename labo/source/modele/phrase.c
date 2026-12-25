// TakoTakt Lab : la phrase, l'accord d'essai et le clavier (voir phrase.h).

#include <stddef.h>
#include <stdio.h>
#include <string.h>

#include "modele/historique.h"
#include "modele/phrase.h"
#include "modele/phrase_plus.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/moteur.h"

// YOURS, TRACK et DRONE sont là : PHRASE les offre.
static void __attribute__((constructor)) offrir(void)
{
    reglage_phrases_poser(NB_PHRASES_TYPES);
}

// Qui tient une note : un bit par tenant.
enum { PAR_PHRASE = 1, PAR_ESSAI = 2, PAR_STYLET = 4, PAR_HOLD = 8 };
static uint8_t tenants[128];
static bool frappe;         // une note est partie (phrase_gain)

static void tenir(int note, int qui, int velocite)
{
    if (note < 0 || note > 127)
        return;
    tenants[note] |= (uint8_t)qui;
    frappe = true;
    labo_note_on(note, velocite);       // une note déjà tenue repart
}

static void lacher(int note, int qui)
{
    if (note < 0 || note > 127 || !(tenants[note] & qui))
        return;
    tenants[note] &= (uint8_t)~qui;
    if (!tenants[note])
        labo_note_off(note);
}

static void lacher_tout(int qui)
{
    for (int n = 0; n < 128; n++)
        lacher(n, qui);
}

// La note la plus grave d'une octave, C<o> (C3 = 60).
static int octave_bas(int o)
{
    return 12 * (o + 2);
}

// ---------------------------------------------------------------------------
// Les phrases : des événements sur quatre mesures, à la double croche.

// Les accords d'une tonalité mineure, mesure par mesure, en demi-tons au-dessus
// de la tonique : VImaj7, v7, l'accord majeur du sixième degré haussé posé sur
// la tonique, VImaj7. En Fa dièse mineur : Dmaj7, C#m7, D#/F#, Dmaj7. Le
// troisième sort de la gamme (La dièse, Sol) : sur sa basse, c'est une
// dominante de la tonique, treizième et neuvième mineure, qui retombe sur le
// VImaj7 au lieu du iv attendu.
typedef struct
{
    uint8_t basse;          // sa note la plus grave, en demi-tons au-dessus de la tonique
    uint8_t notes[4];       // ses quatre notes, en demi-tons au-dessus de cette basse
    uint8_t nom;            // la note qui le nomme, en demi-tons au-dessus de la tonique
    const char *suite;      // ce qui suit ce nom (« maj7 », « m7 »)
    bool sur_basse;         // nommé « accord/basse »
} accord_phrase_t;
static const accord_phrase_t ACCORDS[PHRASE_MESURES] =
{
    { 8, { 0, 4, 7, 11 }, 8, "maj7", false },       // Dmaj7 : D F# A C#
    { 7, { 0, 3, 7, 10 }, 7, "m7", false },         // C#m7 : C# E G# B
    { 0, { 0, 4, 9, 13 }, 9, "", true },            // D#/F# : F#, puis A# D# G (la neuvième mineure loin de la basse)
    { 8, { 0, 4, 7, 11 }, 8, "maj7", false },       // Dmaj7
};
// L'accord de la tonique (F#m), pour « Chord » et pour Y : trois notes.
static const uint8_t TONIQUE[3] = { 0, 3, 7 };

// Une note d'une mesure : sa place et sa durée en doubles croches, sa note.
typedef struct
{
    uint8_t pas, duree;
    int8_t note;        // selon la phrase : une note de l'accord, ou des demi-tons
} evenement_t;

#define PAS_IMPULSIONS (PHRASE_NOIRE / 4)       // une double croche

// Une note de l'accord : ses quatre notes, de 0 (la basse) à 3 (la plus haute).
static const evenement_t ARP[] =
{
    { 0, 1, 0 }, { 1, 1, 1 }, { 2, 1, 2 }, { 3, 1, 3 }, { 4, 1, 2 }, { 5, 1, 1 }, { 6, 1, 2 }, { 7, 1, 1 },
    { 8, 1, 0 }, { 9, 1, 1 }, { 10, 1, 2 }, { 11, 1, 3 }, { 12, 1, 2 }, { 13, 1, 1 }, { 14, 1, 2 }, { 15, 1, 1 },
};
// La basse : des demi-tons au-dessus de la fondamentale de l'accord.
static const evenement_t BASSE[] =
{
    { 0, 3, 0 }, { 3, 3, 0 }, { 6, 2, 12 }, { 8, 4, 0 }, { 12, 2, 7 }, { 14, 2, 12 },
};
// La mélodie, mesure par mesure : des demi-tons au-dessus de la tonique, à une
// octave au-dessus des accords, sur des notes de chaque accord. En Fa dièse
// mineur : C# A B C#, E C# B, D# C# A# C#, A G# F#.
static const evenement_t CHANT0[] = { { 0, 6, 7 }, { 6, 2, 3 }, { 8, 4, 5 }, { 12, 4, 7 } };
static const evenement_t CHANT1[] = { { 0, 6, 10 }, { 6, 2, 7 }, { 8, 8, 5 } };
static const evenement_t CHANT2[] = { { 0, 6, 9 }, { 6, 2, 7 }, { 8, 4, 4 }, { 12, 4, 7 } };
static const evenement_t CHANT3[] = { { 0, 6, 3 }, { 6, 2, 2 }, { 8, 8, 0 } };
static const struct
{
    const evenement_t *e;
    int n;
} CHANT[PHRASE_MESURES] = { { CHANT0, 4 }, { CHANT1, 3 }, { CHANT2, 4 }, { CHANT3, 3 } };

// L'accord de la mesure m, sa basse dans l'octave sous C<OCTAVE> (en Fa dièse
// mineur, octave 3 : D2, C#2, F#2, D2).
static int fondamentale(int tonique, int octave, int m)
{
    return octave_bas(octave - 1) + (tonique + ACCORDS[m].basse) % 12;
}

static int note_accord(int fond, int m, int rang)
{
    return fond + ACCORDS[m].notes[rang];
}

// L'accord de la tonique, sa fondamentale dans la même octave.
static int note_tonique(int tonique, int octave, int rang)
{
    return octave_bas(octave - 1) + tonique % 12 + TONIQUE[rang];
}

// Une note d'une mesure, avant LENGTH : sa place dans les quatre mesures.
typedef struct
{
    int debut, duree;
    uint8_t note;
} brute_t;
#define BRUTES_MAX 16        // les notes d'une mesure, au plus (l'arpège)

// Les notes de la mesure m (triées par début) ; rend leur nombre.
static int mesure_notes(int phrase, int tonique, int octave, int m, brute_t *b)
{
    int n = 0, t = m * PHRASE_MESURE;
    switch (phrase)
    {
        case PHRASE_CHORD:          // l'accord de la tonique, tenu
            for (int k = 0; k < 3; k++)
                b[n++] = (brute_t){ t, PHRASE_MESURE, (uint8_t)note_tonique(tonique, octave, k) };
            break;
        case PHRASE_CHORDS:         // un accord par mesure, ses quatre notes
        {
            int f = fondamentale(tonique, octave, m);
            for (int k = 0; k < 4; k++)
                b[n++] = (brute_t){ t, PHRASE_MESURE, (uint8_t)note_accord(f, m, k) };
            break;
        }
        case PHRASE_ARP:
        {
            int f = fondamentale(tonique, octave, m);
            for (int k = 0; k < (int)(sizeof(ARP) / sizeof(ARP[0])); k++)
                b[n++] = (brute_t){ t + ARP[k].pas * PAS_IMPULSIONS, ARP[k].duree * PAS_IMPULSIONS,
                                    (uint8_t)note_accord(f, m, ARP[k].note) };
            break;
        }
        case PHRASE_BASS:
        {
            int f = fondamentale(tonique, octave - 1, m);
            if (f < 24)
                f += 12;            // sous C0, on ne l'entend plus
            for (int k = 0; k < (int)(sizeof(BASSE) / sizeof(BASSE[0])); k++)
                b[n++] = (brute_t){ t + BASSE[k].pas * PAS_IMPULSIONS, BASSE[k].duree * PAS_IMPULSIONS,
                                    (uint8_t)(f + BASSE[k].note) };
            break;
        }
        default:                    // PHRASE_LEAD
        {
            int base = octave_bas(octave) + tonique;
            for (int k = 0; k < CHANT[m].n; k++)
            {
                const evenement_t *e = &CHANT[m].e[k];
                b[n++] = (brute_t){ t + e->pas * PAS_IMPULSIONS, e->duree * PAS_IMPULSIONS, (uint8_t)(base + e->note) };
            }
            break;
        }
    }
    return n;
}

// La durée que LENGTH laisse à une note.
static int duree_jouee(int duree, int longueur)
{
    int d = duree * longueur / 100;
    return d < 1 ? 1 : d;
}

// Les réglages qui font la phrase.
typedef struct
{
    int phrase, tonique, octave, longueur;
} reglages_t;

static reglages_t reglages(void)
{
    return (reglages_t){ son_valeur(R_PLAY_PHRASE), son_valeur(R_PLAY_KEY), son_valeur(R_PLAY_OCTAVE),
                         son_valeur(R_PLAY_LENGTH) };
}

// « Chord », l'accord tenu : à LENGTH 100, ses notes ne repartent pas d'une
// mesure à l'autre. Les autres phrases rejouent chaque note.
static bool accord_phrase_tenu(const reglages_t *r)
{
    return r->longueur >= 100 && r->phrase == PHRASE_CHORD;
}

static int notes_ici(phrase_note_t *notes, int max)
{
    reglages_t r = reglages();
    bool lies = accord_phrase_tenu(&r);
    int n = 0;
    for (int m = 0; m < PHRASE_MESURES; m++)
    {
        brute_t b[BRUTES_MAX];
        int nb = mesure_notes(r.phrase, r.tonique, r.octave, m, b);
        for (int k = 0; k < nb; k++)
        {
            int fin = b[k].debut + duree_jouee(b[k].duree, r.longueur);
            if (lies)
            {
                bool liee = false;
                for (int i = n - 1; i >= 0 && !liee; i--)
                    if (notes[i].note == b[k].note && notes[i].fin == b[k].debut)
                    {
                        notes[i].fin = (int16_t)fin;
                        liee = true;
                    }
                if (liee)
                    continue;
            }
            if (n < max)
                notes[n++] = (phrase_note_t){ (int16_t)b[k].debut, (int16_t)fin, b[k].note };
        }
    }
    return n;
}

void phrase_accords(char buf[PHRASE_TEXTE])
{
    static const char *const NOMS[12] = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };
    reglages_t r = reglages();
    if (r.phrase == PHRASE_CHORD)
    {
        snprintf(buf, PHRASE_TEXTE, "%sm, held.", NOMS[r.tonique % 12]);
        return;
    }
    // « Dmaj7 C#m7 D#/F# Dmaj7 » : 23 caractères au plus, quelle que soit la
    // tonalité (une ligne de l'écran du haut en tient 24).
    int n = 0;
    for (int m = 0; m < PHRASE_MESURES; m++)
    {
        const accord_phrase_t *a = &ACCORDS[m];
        n += snprintf(buf + n, (size_t)(PHRASE_TEXTE - n), "%s%s%s", m ? " " : "", NOMS[(r.tonique + a->nom) % 12], a->suite);
        if (a->sur_basse)
            n += snprintf(buf + n, (size_t)(PHRASE_TEXTE - n), "/%s", NOMS[(r.tonique + a->basse) % 12]);
    }
}

// ---------------------------------------------------------------------------
// Le temps

// Une impulsion dure BASE / (BLOC × TOPS_PAR_TRAME × TEMPO × PHRASE_NOIRE)
// blocs : le compte reste en entiers, exact, sans division.
#define BASE (60u * HORLOGE_BUS)
_Static_assert((uint64_t)BASE + (uint64_t)BLOC * TOPS_PAR_TRAME * 240u * PHRASE_NOIRE < 0xFFFFFFFFu,
               "le compte du temps tient sur 32 bits");

static struct
{
    bool joue, debut;       // debut : la première impulsion reste à jouer (DRONE : son fondu à préparer)
    uint8_t quoi;           // ce qui joue : JOUE_…
    int place;              // l'impulsion en cours
    uint32_t reste;         // le temps passé depuis, en 1/BASE d'impulsion
    uint32_t bloc;          // le bloc du moteur à la dernière phrase_bloc
    bool essai;
    bool garde;             // HOLD tient peut-être des notes
    uint32_t tient[4];      // les notes que tient la phrase, un bit chacune
    int8_t stylet;          // la note que tient le stylet (sans HOLD), −1
    int gain_de, gain;      // le fondu, au début et à la fin du bloc (phrase_gain)
} P = { .stylet = -1, .gain_de = PHRASE_GAIN_UN, .gain = PHRASE_GAIN_UN };

bool phrase_joue(void)
{
    // (Un pad de PADS a pu lancer le motif lui-même : beat_taper.)
    return (P.joue || beat_joue()) && !labo_est_muet();
}

// Ce que la phrase doit tenir à cette impulsion : les notes en cours, et celles
// qui commencent là.
static void jouer_impulsion(int place)
{
    reglages_t r = reglages();
    brute_t b[BRUTES_MAX];
    int m = place / PHRASE_MESURE;
    int nb = mesure_notes(r.phrase, r.tonique, r.octave, m, b);
    uint32_t voulues[4] = { 0 }, neuves[4] = { 0 };
    for (int k = 0; k < nb; k++)
    {
        if (place < b[k].debut || place >= b[k].debut + duree_jouee(b[k].duree, r.longueur))
            continue;
        voulues[b[k].note >> 5] |= 1u << (b[k].note & 31);
        if (place == b[k].debut)
            neuves[b[k].note >> 5] |= 1u << (b[k].note & 31);
    }
    // La plupart des impulsions ne changent rien : on s'arrête là (ce code
    // passe dans le calcul du son).
    uint32_t change = 0;
    for (int i = 0; i < 4; i++)
        change |= (voulues[i] ^ P.tient[i]) | neuves[i];
    if (!change)
        return;
    bool lies = accord_phrase_tenu(&r);
    if (lies && !memcmp(voulues, P.tient, sizeof(voulues)))
        return;
    memcpy(P.tient, voulues, sizeof(voulues));
    int velocite = son_valeur(R_PLAY_VELOCITY);
    // Les nouvelles d'abord, puis celles qui s'en vont : en mono lié (LEGATO),
    // la voix passe d'une note à l'autre sans relancer les enveloppes.
    for (int n = 0; n < 128; n++)
    {
        uint32_t bit = 1u << (n & 31);
        if (!(voulues[n >> 5] & bit))
            continue;
        if (!(tenants[n] & PAR_PHRASE))
        {
            tenir(n, PAR_PHRASE, velocite);
        }
        else if ((neuves[n >> 5] & bit) && !lies)
        {
            // La même note, rejouée : la lâcher d'abord pour qu'elle reparte.
            lacher(n, PAR_PHRASE);
            tenir(n, PAR_PHRASE, velocite);
        }
    }
    for (int n = 0; n < 128; n++)
        if ((tenants[n] & PAR_PHRASE) && !(voulues[n >> 5] & (1u << (n & 31))))
            lacher(n, PAR_PHRASE);
}

// ---------------------------------------------------------------------------
// Ce que START joue : les phrases d'ici, ou l'un des modules de motif.h et de
// phrase_plus.h. Eux comptent leur temps et rendent leurs notes ; elles se jouent ici,
// au nom de la phrase, pour partager une hauteur avec Y et le clavier.

enum { JOUE_PHRASE, JOUE_YOURS, JOUE_TRACK, JOUE_DRONE, JOUE_BEAT, JOUE_BOUCLE };

// Ce que choisit PHRASE, le type mis à part (ce que montre la page).
static int phrase_choisie(void)
{
    switch (son_valeur(R_PLAY_PHRASE))
    {
        case PHRASE_YOURS: return JOUE_YOURS;
        case PHRASE_TRACK: return JOUE_TRACK;
        case PHRASE_DRONE: return JOUE_DRONE;
        default: return JOUE_PHRASE;
    }
}

// Ce qui doit jouer, d'après le son qu'on entend. (Une prise qui n'est pas là joue les
// oscillateurs : pas de coups.)
static int quoi_jouer(void)
{
    const son_t *s = historique_entendu();
    if (s->source == SOURCE_PRISE && prise_cuite())
    {
        int type = son_lire(s, R_TYPE);
        if (type == TYPE_KIT)
            return JOUE_BEAT;
        if (type == TYPE_LOOP)
            return JOUE_BOUCLE;
    }
    return phrase_choisie();
}

static int tempo_joue(void)
{
    return borner(son_valeur(R_PLAY_TEMPO), 40, 240);
}

// Les trames calculées et pas encore entendues : le tampon du flux (ds/audio.c). (Sur
// l'iPhone, son anneau est aussi long ; le retard de sa sortie n'y est pas.)
#define RETARD 1024

// KIT et LOOP : ce qui est cuit dit les coups et leurs touches, de quelque façon que
// le type ait coupé. La touche du premier est la dernière de sa zone (son accord, lui,
// peut avoir changé sa racine).
static int premiere_touche(const sample_t *c)
{
    return c->nb_zones > 1 ? c->zones[0].derniere : c->zones[0].racine;
}

static int beat_un_bloc(a_jouer_t *notes)
{
    const sample_t *c = prise_cuite();
    beat_t b =
    {
        .motif = son_valeur(R_PLAY_BEAT), .pas = beat_pas(son_valeur(R_PLAY_STEPS)), .swing = son_valeur(R_PLAY_SWING),
        .tempo = tempo_joue(), .velocite = son_valeur(R_PLAY_VELOCITY), .coups = c->nb_zones, .note = premiere_touche(c),
    };
    return beat_bloc(&b, (const beat_yours_t *)type_detail()->motif, notes);
}

// La coupe d'une boucle, redite quand ce qui est cuit a changé : ses tranches et les
// mesures qu'elle dure.
static struct
{
    int n, mesures;
    uint32_t longueurs[BOUCLE_TRANCHES];
} coupe;
static bool boucle_prise;

static int mesures_boucle(const son_t *s)
{
    // Une boucle d'avant les types a son tempo, et le nombre de ses temps ; choisie, ses BARS.
    uint16_t temps = 0;
    if (!type_choisi(s) && prise_tempo(NULL, &temps) && temps)
        return borner((temps + 2) / 4, 1, 16);
    return loi_mesures(son_lire(s, R_LOOP_BARS));
}

static void couper_boucle(void)
{
    const sample_t *c = prise_cuite();
    int n = borner(c->nb_zones, 1, BOUCLE_TRANCHES), mesures = mesures_boucle(historique_entendu());
    bool pareil = n == coupe.n && mesures == coupe.mesures;
    for (int i = 0; i < n; i++)
    {
        uint32_t l = c->zones[i].tete + c->zones[i].boucle;
        pareil = pareil && l == coupe.longueurs[i];
        coupe.longueurs[i] = l;
    }
    if (pareil && boucle_cases() == n)
        return;
    coupe.n = n;
    coupe.mesures = mesures;
    // Ses bords dans la prise si ce sont eux, sinon mis bout à bout : seules leurs parts comptent.
    uint32_t bords[TRANCHES_MAX + 1], bout[BOUCLE_TRANCHES + 1] = { 0 };
    bool prise = prise_tranches(bords) == n;
    for (int i = 0; i < n; i++)
    {
        bout[i + 1] = bout[i] + coupe.longueurs[i];
        prise = prise && bords[i + 1] - bords[i] == coupe.longueurs[i];
    }
    boucle_couper(prise ? bords : bout, n, mesures);
}

static int boucle_un_bloc(a_jouer_t *notes)
{
    couper_boucle();
    boucle_t b =
    {
        .ordre = son_valeur(R_PLAY_ORDER), .gate = son_valeur(R_PLAY_GATE), .swing = son_valeur(R_PLAY_SWING),
        .tempo = tempo_joue(), .velocite = son_valeur(R_PLAY_VELOCITY), .note = premiere_touche(prise_cuite()),
        .prise = boucle_prise,
    };
    return boucle_bloc(&b, (ordre_yours_t *)type_detail_ecrire()->ordre, notes);
}

void phrase_boucle_prise(bool prise)
{
    boucle_prise = prise;
}

// YOURS : la phrase est au son, dans le détail de ses types, et s'y lit sur place.
_Static_assert(sizeof(phrase_yours_t) == DETAIL_PHRASE && sizeof(beat_yours_t) == DETAIL_MOTIF
               && sizeof(ordre_yours_t) == DETAIL_ORDRE && offsetof(detail_types_t, phrase) % 4 == 0, "le détail des types");
static phrase_yours_t *yours(void)
{
    phrase_yours_t *y = (phrase_yours_t *)(void *)type_detail_ecrire()->phrase;
    if (y->nb > YOURS_NOTES)
        yours_valider(y);           // un fichier abîmé
    return y;
}

// Elle se rejoue comme on l'a jouée : LENGTH, qui n'est pas parmi ses cases, n'y fait rien.
static yours_t yours_reglages(void)
{
    return (yours_t){ .tempo = tempo_joue(), .grille = son_valeur(R_PLAY_GRID), .mesures = yours_mesures(son_valeur(R_PLAY_BARS)),
                      .longueur = 100, .clic = son_valeur(R_PLAY_CLICK) != 0 };
}

bool phrase_yours_vide(void)
{
    return yours()->nb == 0;
}

// Le clavier, pendant RECORD.
static void noter(int note, int velocite)
{
    yours_t r = yours_reglages();
    if (yours_poser(&r, yours(), note, velocite, RETARD))
        son_alterer();              // elle est au son : à enregistrer avec lui
}

static void noter_fin(int note)
{
    yours_t r = yours_reglages();
    yours_lever(&r, yours(), note, RETARD);
}

// TRACK : la piste lue, et ce qu'elle est.
_Static_assert(sizeof(((track_source_t *)0)->fichier) == DETAIL_PROJET, "le projet de TRACK");
static track_t piste;
static track_source_t piste_de;
static bool piste_lue;
static struct { int pas; uint32_t reste; int impulsions; } piste_tete;     // où l'on en est dans le pas

bool phrase_piste_ouvrir(void)
{
    track_source_t s = { .piste = (uint8_t)son_valeur(R_PLAY_TRACK) };
    memcpy(s.fichier, type_detail()->projet, sizeof(s.fichier));
    s.fichier[sizeof(s.fichier) - 1] = 0;
    if (!piste_lue || memcmp(&s, &piste_de, sizeof(s)))
    {
        // À part : le son se remplit pendant qu'on lit, et la piste d'avant joue encore.
        static track_t neuve;
        piste_lue = track_ouvrir(&neuve, &s);
        piste = neuve;
        piste_de = s;
    }
    return piste_lue && !track_vide(&piste);
}

void phrase_piste_oublier(void)
{
    piste_lue = false;
}

const char *phrase_piste_projet(void)
{
    return piste_lue ? piste.projet : "";
}

int phrase_piste_tempo(void)
{
    return piste_lue ? piste.tempo : 0;
}

static int piste_octaves(void)
{
    return son_valeur(R_PLAY_OCTAVE) - 3;
}

static int track_un_bloc(a_jouer_t *notes)
{
    int tempo = tempo_joue(), n = track_bloc(&piste, tempo, piste_octaves(), notes);
    if (track_place() != piste_tete.pas)
    {
        piste_tete.pas = track_place();
        piste_tete.reste = 0;
        piste_tete.impulsions = 0;
        return n;
    }
    for (piste_tete.reste += BLOC * TOPS_PAR_TRAME * (uint32_t)tempo * PHRASE_NOIRE; piste_tete.reste >= BASE; piste_tete.reste -= BASE)
        if (piste_tete.impulsions < PAS_IMPULSIONS - 1)
            piste_tete.impulsions++;
    return n;
}

static drone_t drone_reglages(void)
{
    return (drone_t){ .tonique = son_valeur(R_PLAY_KEY), .octave = son_valeur(R_PLAY_OCTAVE), .accord = son_valeur(R_PLAY_CHORD),
                      .velocite = son_valeur(R_PLAY_VELOCITY), .fondu = son_valeur(R_PLAY_FADE), .tempo = tempo_joue(),
                      .tenu = son_valeur(R_PLAY_HOLD) != 0 };
}

// Partir, se taire.

static void partir(int quoi)
{
    P.joue = true;
    P.quoi = (uint8_t)quoi;
    P.debut = true;
    P.place = 0;
    P.reste = 0;
    switch (quoi)
    {
        case JOUE_YOURS: yours_lancer(); break;
        case JOUE_TRACK: track_lancer(); piste_tete.pas = -1; break;
        case JOUE_DRONE: drone_lancer(); break;
        case JOUE_BEAT: beat_lancer(); break;
        case JOUE_BOUCLE:
            couper_boucle();
            boucle_lancer();
            break;
        default: break;
    }
}

static void taire(void)
{
    // Chacun rend les fins de ce qu'il tient ; elles sont toutes au nom de la phrase.
    static a_jouer_t fins[A_JOUER_MAX];
    beat_arreter(fins);
    boucle_arreter(fins);
    yours_arreter(yours(), fins);
    track_arreter(fins);
    drone_arreter(fins);
    lacher_tout(PAR_PHRASE);
    memset(P.tient, 0, sizeof(P.tient));
}

void phrase_lancer(void)
{
    if (phrase_joue() || labo_est_muet())
        return;
    int quoi = quoi_jouer();
    if (quoi == JOUE_TRACK)
    {
        phrase_piste_oublier();     // TakoTakt DS a pu récrire le projet depuis (l'app iPhone)
        phrase_piste_ouvrir();
    }
    if (quoi == JOUE_YOURS)
        yours_valider(yours());
    partir(quoi);
    P.bloc = labo_blocs();
}

void phrase_arreter(void)
{
    P.joue = false;
    taire();
}

bool phrase_enregistrer(void)
{
    int quoi = quoi_jouer();
    if (labo_est_muet() || quoi == JOUE_BEAT || quoi == JOUE_BOUCLE)
        return false;
    son_regler(R_PLAY_PHRASE, PHRASE_YOURS);
    phrase_arreter();
    P.joue = true;
    P.quoi = JOUE_YOURS;
    P.bloc = labo_blocs();
    yours_armer();
    return true;
}

void phrase_effacer(void)
{
    if (yours_etat() == YOURS_ARMEE || yours_etat() == YOURS_PRISE)
        phrase_arreter();
    if (phrase_yours_vide())
        return;
    yours_effacer(yours());
    son_alterer();
}

static void jouer(const a_jouer_t *notes, int n)
{
    for (int i = 0; i < n; i++)
        switch (notes[i].quoi)
        {
            case JOUER_ON: tenir(notes[i].note, PAR_PHRASE, notes[i].velocite); break;
            case JOUER_OFF: lacher(notes[i].note, PAR_PHRASE); break;
            default: labo_clic(notes[i].quoi == JOUER_CLIC_FORT); break;
        }
}

// Les phrases d'ici : l'impulsion en cours, et celles que ce bloc passe.
static void avancer_ici(void)
{
    if (P.debut)
    {
        P.debut = false;
        jouer_impulsion(0);
        return;
    }
    P.reste += BLOC * TOPS_PAR_TRAME * (uint32_t)tempo_joue() * PHRASE_NOIRE;
    while (P.reste >= BASE)
    {
        P.reste -= BASE;
        P.place = P.place + 1 == PHRASE_LONGUEUR ? 0 : P.place + 1;
        jouer_impulsion(P.place);
    }
}

static void avancer(void)
{
    static a_jouer_t notes[A_JOUER_MAX];
    int n = 0;
    switch (P.quoi)
    {
        case JOUE_YOURS:
        {
            yours_t r = yours_reglages();
            n = yours_bloc(&r, yours(), notes);
            break;
        }
        case JOUE_TRACK: n = track_un_bloc(notes); break;
        case JOUE_BEAT: n = beat_un_bloc(notes); break;
        case JOUE_BOUCLE: n = boucle_un_bloc(notes); break;
        case JOUE_DRONE:
        {
            drone_t r = drone_reglages();
            if (P.debut)
                return;             // un bloc avant l'accord : fondre
            n = drone_bloc(&r, notes);
            break;
        }
        default:
            avancer_ici();
            return;
    }
    jouer(notes, n);
}

// Le fondu, une fois les notes de ce bloc posées.
#define GAIN_REMONTE 128        // par bloc : 32 ms du silence au plein
static void fondre(void)
{
    P.gain_de = P.gain;
    if (P.joue && P.quoi == JOUE_DRONE)
    {
        frappe = false;
        if (P.debut)
        {
            // Un bloc avant l'accord : ce qui sonnait encore y descend au silence où il entre.
            P.debut = false;
            if (son_valeur(R_PLAY_FADE))
                P.gain = 0;
            return;
        }
        P.gain = drone_gain();
        if (P.gain < P.gain_de)
            P.gain_de = P.gain;     // il rentre (sans HOLD) : son attaque ne passe pas devant
    }
    else if (P.gain < PHRASE_GAIN_UN && (frappe || !labo_voix()))
    {
        P.gain = P.gain + GAIN_REMONTE < PHRASE_GAIN_UN ? P.gain + GAIN_REMONTE : PHRASE_GAIN_UN;
    }
}

void phrase_gain(int *de, int *a)
{
    *de = P.gain_de;
    *a = P.gain;
}

void phrase_bloc(void)
{
    // Des blocs sans nous : le Lab s'est tu (rendu, micro) et le synthé a tout
    // lâché. La phrase s'arrête, le clavier aussi.
    uint32_t bloc = labo_blocs();
    if (bloc != P.bloc + 1)
    {
        phrase_arreter();
        clavier_tout_lacher();
    }
    P.bloc = bloc;
    // HOLD éteint : ce qui était gardé s'en va.
    if (P.garde && !son_valeur(R_PLAY_HOLD))
    {
        lacher_tout(PAR_HOLD);
        P.garde = false;
    }
    // Un pad de PADS a lancé le motif lui-même (beat_taper).
    if (!P.joue && beat_joue())
    {
        P.joue = true;
        P.quoi = JOUE_BEAT;
    }
    if (P.joue)
    {
        int quoi = quoi_jouer();
        if (quoi != P.quoi)
        {
            taire();
            partir(quoi);
        }
        avancer();
    }
    fondre();
}

// ---------------------------------------------------------------------------
// Pour la page

int phrase_place(void)
{
    if (!phrase_joue() || P.quoi != phrase_choisie())
        return -1;
    switch (P.quoi)
    {
        case JOUE_YOURS: return yours_etat() == YOURS_JOUE ? yours_place() % phrase_longueur() : yours_place();
        case JOUE_TRACK: return track_place() < 0 ? -1 : track_place() % 16 * PAS_IMPULSIONS + piste_tete.impulsions;
        case JOUE_DRONE: return drone_place() % PHRASE_LONGUEUR;
        default: return P.place;
    }
}

int phrase_longueur(void)
{
    switch (phrase_choisie())
    {
        case JOUE_YOURS:
        {
            yours_t r = yours_reglages();
            return yours_longueur(&r, yours());
        }
        case JOUE_TRACK: return PHRASE_MESURE;
        default: return PHRASE_LONGUEUR;
    }
}

int phrase_notes(phrase_note_t *notes, int max)
{
    switch (phrase_choisie())
    {
        case JOUE_YOURS:
        {
            yours_t r = yours_reglages();
            return yours_notes(&r, yours(), notes, max);
        }
        case JOUE_TRACK:
            return track_notes(&piste, piste_octaves(), P.quoi == JOUE_TRACK && track_place() > 0 ? track_place() / 16 * 16 : 0, 16,
                               notes, max);
        case JOUE_DRONE:
        {
            drone_t r = drone_reglages();
            uint8_t accord[DRONE_NOTES];
            int n = drone_accord(&r, accord);
            for (int i = 0; i < n && i < max; i++)
                notes[i] = (phrase_note_t){ 0, (int16_t)(r.tenu ? PHRASE_LONGUEUR : (DRONE_MESURES - 1) * PHRASE_MESURE), accord[i] };
            return n < max ? n : max;
        }
        default: return notes_ici(notes, max);
    }
}

// ---------------------------------------------------------------------------
// L'accord d'essai

void phrase_essai(bool tenu)
{
    bool veut = tenu && !labo_est_muet();
    if (veut == P.essai)
        return;
    P.essai = veut;
    if (veut)
    {
        reglages_t r = reglages();
        for (int k = 0; k < 3; k++)
            tenir(note_tonique(r.tonique, r.octave, k), PAR_ESSAI, son_valeur(R_PLAY_VELOCITY));
    }
    else
    {
        // Les notes qu'on a posées, même si KEY ou OCTAVE ont changé depuis.
        lacher_tout(PAR_ESSAI);
    }
}

bool phrase_essai_tenu(void)
{
    return P.essai;
}

// ---------------------------------------------------------------------------
// Le clavier de PLAY

static void lacher_stylet(void)
{
    if (P.stylet >= 0)
    {
        lacher(P.stylet, PAR_STYLET);
        noter_fin(P.stylet);
    }
    P.stylet = -1;
}

void clavier_poser(int note, int velocite)
{
    lacher_stylet();
    if (labo_est_muet() || note < 0 || note > 127)
        return;
    if (son_valeur(R_PLAY_HOLD))
    {
        if (tenants[note] & PAR_HOLD)
        {
            lacher(note, PAR_HOLD);
            noter_fin(note);
        }
        else
        {
            tenir(note, PAR_HOLD, velocite);
            noter(note, velocite);
        }
        P.garde = true;
        return;
    }
    P.stylet = (int8_t)note;
    tenir(note, PAR_STYLET, velocite);
    noter(note, velocite);
}

void clavier_glisser(int note, int velocite)
{
    // Avec HOLD, un glissé ne pose rien de plus : on ne garde que ce qu'on touche.
    if (P.stylet < 0 || note == P.stylet || son_valeur(R_PLAY_HOLD))
        return;
    clavier_poser(note, velocite);
}

void clavier_lever(void)
{
    lacher_stylet();
}

void clavier_tout_lacher(void)
{
    lacher_stylet();
    lacher_tout(PAR_HOLD);
}

bool clavier_tenue(int note)
{
    return note >= 0 && note <= 127 && (tenants[note] & (PAR_STYLET | PAR_HOLD)) && !labo_est_muet();
}

int clavier_notes(int *notes, int max)
{
    int n = 0;
    for (int i = 0; i < 128; i++)
    {
        if (!clavier_tenue(i))
            continue;
        if (n < max)
            notes[n] = i;
        n++;
    }
    return n;
}
