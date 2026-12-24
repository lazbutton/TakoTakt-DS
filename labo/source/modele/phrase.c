// TakoTakt Lab : la phrase, l'accord d'essai et le clavier (voir phrase.h).

#include <stdio.h>
#include <string.h>

#include "modele/phrase.h"
#include "modele/son.h"
#include "moteur/moteur.h"

// Qui tient une note : un bit par tenant.
enum { PAR_PHRASE = 1, PAR_ESSAI = 2, PAR_STYLET = 4, PAR_HOLD = 8 };
static uint8_t tenants[128];

static void tenir(int note, int qui, int velocite)
{
    if (note < 0 || note > 127)
        return;
    tenants[note] |= (uint8_t)qui;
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

int phrase_notes(phrase_note_t *notes, int max)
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
    bool joue, debut;       // debut : la première impulsion reste à jouer
    int place;              // l'impulsion en cours
    uint32_t reste;         // le temps passé depuis, en 1/BASE d'impulsion
    uint32_t bloc;          // le bloc du moteur à la dernière phrase_bloc
    bool essai;
    bool garde;             // HOLD tient peut-être des notes
    uint32_t tient[4];      // les notes que tient la phrase, un bit chacune
    int8_t stylet;          // la note que tient le stylet (sans HOLD), −1
} P = { .stylet = -1 };

bool phrase_joue(void)
{
    return P.joue && !labo_est_muet();
}

int phrase_place(void)
{
    return phrase_joue() ? P.place : -1;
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

void phrase_lancer(void)
{
    if (P.joue || labo_est_muet())
        return;
    P.joue = true;
    P.debut = true;
    P.place = 0;
    P.reste = 0;
    P.bloc = labo_blocs();
}

void phrase_arreter(void)
{
    P.joue = false;
    lacher_tout(PAR_PHRASE);
    memset(P.tient, 0, sizeof(P.tient));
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
    if (!P.joue)
        return;
    if (P.debut)
    {
        P.debut = false;
        jouer_impulsion(0);
        return;
    }
    int tempo = borner(son_valeur(R_PLAY_TEMPO), 40, 240);
    P.reste += BLOC * TOPS_PAR_TRAME * (uint32_t)tempo * PHRASE_NOIRE;
    while (P.reste >= BASE)
    {
        P.reste -= BASE;
        P.place = P.place + 1 == PHRASE_LONGUEUR ? 0 : P.place + 1;
        jouer_impulsion(P.place);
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
        lacher(P.stylet, PAR_STYLET);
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
            lacher(note, PAR_HOLD);
        else
            tenir(note, PAR_HOLD, velocite);
        P.garde = true;
        return;
    }
    P.stylet = (int8_t)note;
    tenir(note, PAR_STYLET, velocite);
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
