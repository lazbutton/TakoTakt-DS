// TakoTakt Lab : la page export_form (fiche L21 ; les types : fiche T23).
//
// Planches : Export-Patch, Export-Sample, Export-Note … Export-Tape. Ce que le son
// devient sur la carte, et pourquoi : des réglages (un patch), un son rendu (un
// module de PUSH allumé), ou une prise, que son type a cuite : le mot de ce qu'elle
// devient, ce que TakoTakt DS en fera, ce que cela pèse. Ou le rendu que CLOUD ou
// SAMPLE vient d'en faire. La forme se calcule (son_forme) ; la page ne fait que la
// dire, d'après ce que la carte écrira (carte_sample, carte_poids, carte_tempo).
//
// Tout ce qu'elle dit d'une prise est dans E.dit, récrit par la tâche quand quelque
// chose en a changé (empreinte) : dessiner ne fait que l'écrire. Sous le poids, une
// ligne pour ce qui ne va pas de soi : trop lourd pour une DS, ce qui reste au Lab.
//
// Au stylet, les interrupteurs des modules allumés et le bouton. Aux touches :
// ← → d'un interrupteur à l'autre puis au bouton (là au départ), A bascule
// l'interrupteur tenu, ou appuie sur le bouton (socle).

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <nds.h>

#include "coeur/grain.h"
#include "coeur/sample.h"
#include "ds/carte.h"
#include "modele/cuire_pluck.h"
#include "modele/cuire_wave.h"
#include "modele/ecoute.h"
#include "modele/prise_cuite.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "moteur/rendu_sample.h"
#include "ui/pages.h"
#include "ui/vues/decoupe.h"
#include "ui/vues/tape.h"

enum { BOUTON_ENREGISTRER = 1, BOUTON_SUIVANT, BOUTON_MODULE };     // BOUTON_MODULE + j : un interrupteur
// Ce que la page montre. PRISE : une prise que rien ne pousse, d'après son type ;
// RENDU : la même, dont le rendu part à sa place (une table d'ondes est une PRISE : ce
// que TakoTakt DS en joue est ce que dit WAVE).
enum { PATCH, SAMPLE, PRISE, RENDU };

// Ce que la page dit d'une prise.
#define LIGNE 48
typedef struct
{
    const char *mot;            // en grand, en haut et en bas
    char quoi[LIGNE];           // ce qu'elle est devenue
    char fera[2][LIGNE];        // ce que TakoTakt DS en fera
    char poids[2 * LIGNE];
    char reste[LIGNE];          // la ligne d'à côté du bouton ; "" : rien à ajouter
    char haut[3][32];           // l'écran du haut
} dit_t;

static const char *const MODULES[NB_MODULES_PUSH] = { "STACK", "MOTION", "CHORUS", "SPACE", "TONE", "GRAIN" };
static const char *const NOMBRES[NB_MODULES_PUSH] = { "one", "two", "three", "four", "five", "six" };

static struct
{
    // Les modules montrés : allumés depuis que la page est là (un interrupteur
    // éteint reste à l'écran tant qu'un autre est allumé).
    uint32_t vus;
    int focus;          // l'interrupteur que tient la croix, −1 : le bouton
    // Une prise : ce qu'on en dit, et de quoi c'était fait.
    dit_t dit;
    uint32_t empreinte;
    const char *vue;    // celle de la page de son type
    int syllabes;       // celles de la prise, comptées pour cette empreinte (0 : pas comptées)
} E = { .focus = -1 };

static uint32_t allumes(void)
{
    uint32_t m = 0;
    for (int j = 0; j < NB_MODULES_PUSH; j++)
        m |= (uint32_t)son_pousse(son(), j) << j;
    return m;
}

static int forme(void)
{
    if (son_forme(son()) == FORME_PATCH)
        return PATCH;
    if (son_nb_pousses(son()))
        return SAMPLE;
    return carte_ecriture(son()) == ECRIRE_SAMPLE && !rendu_sample()->cycle ? RENDU : PRISE;
}

// Les modules montrés, dans l'ordre de la chaîne ; rend leur nombre.
static int montres(int j[NB_MODULES_PUSH])
{
    int n = 0;
    for (int k = 0; k < NB_MODULES_PUSH; k++)
        if (E.vus >> k & 1)
            j[n++] = k;
    return n;
}

// ---------------------------------------------------------------------------
// Ce que la page dit d'une prise, type par type

// Un nombre en toutes lettres, jusqu'à seize : « Six », « six ». Au-delà, en chiffres.
static const char *en_lettres(int n, bool majuscule)
{
    static const char *const MOTS[] = { "no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
                                        "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen" };
    static char mot[12];
    if (n >= 0 && n < (int)(sizeof(MOTS) / sizeof(MOTS[0])))
        snprintf(mot, sizeof(mot), "%s", MOTS[n]);
    else
        snprintf(mot, sizeof(mot), "%d", n);
    if (majuscule && mot[0] >= 'a')
        mot[0] = (char)(mot[0] - 'a' + 'A');
    return mot;
}

static void ligne(char l[LIGNE], const char *texte)
{
    snprintf(l, LIGNE, "%s", texte);
}

static void fera(dit_t *d, const char *l1, const char *l2)
{
    ligne(d->fera[0], l1);
    ligne(d->fera[1], l2);
}

static void en_haut(dit_t *d, const char *h1, const char *h2, const char *h3)
{
    snprintf(d->haut[0], sizeof(d->haut[0]), "%s", h1);
    snprintf(d->haut[1], sizeof(d->haut[1]), "%s", h2);
    snprintf(d->haut[2], sizeof(d->haut[2]), "%s", h3);
}

// Ce que la carte écrira, lu une fois.
typedef struct
{
    const son_t *s;
    int type;
    const sample_t *smp;        // NULL : la prise n'est pas là
    int zones;
    bool tranches;              // une zone par tranche ; sinon une par prise
    bool grains;                // TakoTakt DS le lira en nuage, sur l'iPhone
    uint32_t poids, nappe;      // en octets
    int khz;
    bool en_route;              // sa corde, sa table se calculent encore
} sortie_t;

static void lire_sortie(sortie_t *o)
{
    uint8_t bloc[GRAIN_OCTETS];
    o->s = son();
    o->type = son_valeur(R_TYPE);
    o->smp = carte_sample(o->s);
    o->zones = o->smp ? o->smp->nb_zones : 1;
    o->tranches = type_tranches(o->s) != SLICE_OFF;
    son_nuage(o->s, bloc);
    o->grains = bloc[G_LECTURE] == LECTURE_GRAINS;
    o->poids = carte_poids(o->s, &o->nappe);
    if (!o->poids)
        o->poids = son_poids(o->s);
    o->en_route = type_avance() >= 0;
    o->khz = (o->smp ? o->smp->frequence : prise_freq()) > 24000 ? 32 : 16;
}

// « 1.7 S » : ce qu'on garde de la prise, de START à END.
static void en_secondes(int dixiemes, char buf[24])
{
    snprintf(buf, 24, "%d.%d S", dixiemes / 10, dixiemes % 10);
}

static void duree(const son_t *s, char buf[24])
{
    en_secondes((son_lire(s, R_REC_END) - son_lire(s, R_REC_START) + 5) / 10, buf);
}

static void duree_de(uint32_t trames, uint32_t frequence, char buf[24])
{
    en_secondes((int)(((uint64_t)trames * 10 + frequence / 2) / frequence), buf);
}

// « 1.7 S · 16 K · 56 K ON THE CARD », ou « 3 TAKES · … » quand le son en a plusieurs.
static void dire_poids(dit_t *d, const sortie_t *o, const char *de_quoi)
{
    char poids[12];
    son_texte_poids(o->poids, poids);
    snprintf(d->poids, sizeof(d->poids), "%s · %d K · %s ON THE CARD", de_quoi, o->khz, poids);
}

static void compter(char buf[24], int n, const char *mot)
{
    snprintf(buf, 24, "%d %s%s", n, mot, n > 1 ? "S" : "");
}

// Le nuage d'un type qui n'en vit pas (REC › GRAIN) : l'iPhone le joue, une DS non.
static void fera_en_grains(dit_t *d, const sortie_t *o)
{
    if (o->zones > 1)
        fera(d, "The iPhone plays them as clouds of", "grains, a DS plays them straight.");
    else
        fera(d, "The iPhone plays it as a cloud of", "grains, a DS plays it straight.");
}

static void dire_note(dit_t *d, const sortie_t *o)
{
    char n[24];
    const bool kit = son_lire(o->s, R_TAKES_LAYOUT) == TAKES_KIT;
    d->mot = "Sample";
    if (o->zones < 2)
    {
        ligne(d->quoi, "One note, on every key.");
        duree(o->s, n);
        en_haut(d, "Nothing in PUSH is on:", "the take goes out as it",
                o->smp && o->smp->zones[0].boucle ? "is, with its loop." : "is. It has no loop.");
    }
    else
    {
        snprintf(d->quoi, LIGNE, o->tranches ? "The take in %s parts, each on its key."
                                 : kit       ? "%s takes, each on its key."
                                             : "%s takes, each around its note.",
                 en_lettres(o->zones, !o->tranches));
        compter(n, o->zones, o->tranches ? "PART" : "TAKE");
        en_haut(d, "Nothing in PUSH is on:", o->tranches ? "each part goes out as it" : "each take goes out as it", "is, in its own zone.");
    }
    if (o->grains)
        fera_en_grains(d, o);
    else if (o->zones > 1 && (o->tranches || kit))
        fera(d, o->tranches ? "In TakoTakt DS: one note, one part." : "In TakoTakt DS: one note, one take.", "On a drum, it plays the first one.");
    else
        fera(d, "TakoTakt DS: a synth track plays it", "through its filter and envelopes.");
    dire_poids(d, o, n);
}

// (La planche promet trois coups pour les trois fûts : un fût de TakoTakt DS joue la
// première zone d'un fichier, et aucune autre.)
static void dire_kit(dit_t *d, const sortie_t *o)
{
    char n[24], zones[32];
    const bool un = o->zones < 2;
    d->mot = "Kit";
    snprintf(d->quoi, LIGNE, un ? "%s hit, on its key." : "%s hits, each on its key.", en_lettres(o->zones, true));
    fera(d, "In TakoTakt DS: one note, one hit.", "On a drum, it plays the first hit.");
    if (o->grains)
        fera_en_grains(d, o);
    snprintf(zones, sizeof(zones), "One file, %s zone%s.", en_lettres(o->zones, false), un ? "" : "s");
    en_haut(d, zones, "Each zone is a hit: no", "transposing, no loop.");
    compter(n, o->zones, "HIT");
    dire_poids(d, o, n);
    const detail_types_t *t = type_detail();
    for (int i = 0; i < DETAIL_COUPS; i++)
        if (t->coups[i].groupe)
            ligne(d->reste, "CHOKE stays in the Lab.");
}

#define SUIVRE_STRETCH 1        // FOLLOW : Slices, Stretch, Speed
static void dire_loop(dit_t *d, const sortie_t *o)
{
    uint32_t milli = 0;
    uint16_t temps = 0;
    char tempo[24] = "", longue[24] = "", poids[12], h1[32], h3[32];
    d->mot = "Loop";
    carte_tempo(o->s, &milli, &temps);
    const bool mesures = temps && temps % 4 == 0;
    const int n = mesures ? temps / 4 : temps;
    // « 124 », « 98.5 ».
    const unsigned dixiemes = (unsigned)((milli + 50) / 100);
    snprintf(tempo, sizeof(tempo), dixiemes % 10 ? "%u.%u" : "%u", dixiemes / 10, dixiemes % 10);
    snprintf(longue, sizeof(longue), "%s %s%s", en_lettres(n, true), mesures ? "bar" : "beat", n > 1 ? "s" : "");
    if (o->zones > 1)
        snprintf(d->quoi, LIGNE, "%s, cut in %s.", n ? longue : "The take", en_lettres(o->zones, false));
    else
        snprintf(d->quoi, LIGNE, "%s, in one piece.", n ? longue : "The take");
    if (o->grains && son_lire(o->s, R_LOOP_FOLLOW) == SUIVRE_STRETCH)
        fera(d, "The iPhone stretches it to the tempo.", o->zones > 1 ? "A DS plays its slices, one a step." : "A DS plays it straight.");
    else if (o->grains)
        fera_en_grains(d, o);
    else if (o->zones > 1)
        fera(d, "TakoTakt DS plays it at its own tempo,", "one slice a step, where you choose.");
    else
        fera(d, "In TakoTakt DS a note sets its speed:", "its own key keeps this tempo.");
    snprintf(h1, sizeof(h1), "One file, %s zone%s%s", en_lettres(o->zones, false), o->zones > 1 ? "s" : "", n ? "," : ".");
    snprintf(h3, sizeof(h3), "%.12s. It keeps time.", tempo);
    en_haut(d, h1, n ? "and the tempo found:" : "", n ? h3 : "");
    son_texte_poids(o->poids, poids);
    if (n)
        snprintf(d->poids, sizeof(d->poids), "%d %s%s AT %s BPM · %s ON THE CARD", n, mesures ? "BAR" : "BEAT", n > 1 ? "S" : "",
                 tempo, poids);
    else
        snprintf(d->poids, sizeof(d->poids), "%d ZONE%s · %d K · %s ON THE CARD", o->zones, o->zones > 1 ? "S" : "", o->khz, poids);
}

static void dire_wave(dit_t *d, const sortie_t *o)
{
    char n[24], poids[12];
    d->mot = "Wave";
    if (o->en_route)
    {
        ligne(d->quoi, "Cycles cut from your take.");
        fera(d, "TakoTakt DS plays it as an oscillator:", "in tune on every key, on the DS itself.");
        en_haut(d, "No sample to transpose:", "a table of cycles that", "the synth reads itself.");
        ligne(d->poids, "CUTTING THE CYCLES");
        return;
    }
    if (!o->smp || !o->smp->cycle)
    {
        ligne(d->quoi, "The take: no cycles cut from it.");
        fera(d, "TakoTakt DS: a synth track plays it", "through its filter and envelopes.");
        en_haut(d, "There is no table: the", "take goes out as it is.", "");
        duree(o->s, n);
        dire_poids(d, o, n);
        return;
    }
    // (Sans SMOOTH, la table répète chaque cycle : on dit ceux qu'on a tirés de la prise.)
    const wave_table_t *t = wave_table();
    const int cycles = t && t->ech == o->smp->zones[0].ech ? t->cycles : o->smp->nb_cycles;
    const char *mot = cycles == 32 ? "Thirty-two" : cycles == 64 ? "Sixty-four" : en_lettres(cycles, true);
    snprintf(d->quoi, LIGNE, "%s cycle%s of your take.", mot, cycles > 1 ? "s" : "");
    fera(d, "TakoTakt DS plays it as an oscillator:", "in tune on every key, on the DS itself.");
    en_haut(d, "No sample to transpose:", "a table of cycles that", "the synth reads itself.");
    son_texte_poids(o->poids, poids);
    snprintf(d->poids, sizeof(d->poids), "%d CYCLE%s · %s ON THE CARD", cycles, cycles > 1 ? "S" : "", poids);
}

static void dire_pluck(dit_t *d, const sortie_t *o)
{
    char temps[24], poids[12];
    uint32_t longue = 0;
    d->mot = "Sample";
    ligne(d->quoi, "A string, struck by your hit.");
    fera(d, "The Lab renders it note by note.", "TakoTakt DS plays the result.");
    en_haut(d, "The DS cannot ring the", "string while it plays:", "it gets it rendered.");
    if (o->en_route)
    {
        // Ce qui joue est la corde d'avant : ni ses zones, ni son poids. (SAVE la finit.)
        ligne(d->poids, "THE STRING IS TUNING");
        return;
    }
    for (int z = 0; o->smp && z < o->zones; z++)
        if (o->smp->zones[z].tete + o->smp->zones[z].boucle > longue)
            longue = o->smp->zones[z].tete + o->smp->zones[z].boucle;
    // Ce que DECAY règle : la durée de la note que montre l'écran du haut. (Les zones graves
    // sonnent plus longtemps ; coupées par le poids d'un sample, moins.) Nourrie, elle tourne.
    if (o->smp && !son_lire(o->s, R_PLUCK_FEED))
    {
        const uint32_t dite = (uint32_t)((uint64_t)pluck_duree_ms(o->s) * o->smp->frequence / 1000);
        longue = dite < longue ? dite : longue;
    }
    duree_de(longue, o->smp ? o->smp->frequence : prise_freq(), temps);
    son_texte_poids(o->poids, poids);
    snprintf(d->poids, sizeof(d->poids), "%d ZONE%s OF %s · %s ON THE CARD", o->zones, o->zones > 1 ? "S" : "", temps, poids);
}

static bool faite_pour(int type)
{
    int pour;
    return prise_faite(NULL, &pour) && pour == type;
}

static void dire_talk(dit_t *d, const sortie_t *o)
{
    char temps[24], poids[12], note[8], syllabes[32] = "";
    d->mot = "Talk";
    ligne(d->quoi, "Your words, on any key.");
    texte_note(o->smp ? o->smp->zones[0].racine : son_lire(o->s, R_REC_ROOT), note);
    if (o->grains)
    {
        ligne(d->fera[0], "The iPhone sings them as you play.");
        snprintf(d->fera[1], LIGNE, faite_pour(TYPE_TALK) ? "The DS gets them flat on %s, as a note." : "The DS gets them on %s, as a note.",
                 note);
        en_haut(d, "Keeping the words while", "the note changes takes", "an iPhone to compute.");
    }
    else
    {
        fera(d, "TakoTakt DS plays them as one note:", "higher keys say them faster.");
        en_haut(d, "The take goes out as one", "note: the key sets how", "fast the words go.");
    }
    if (E.syllabes)
        snprintf(syllabes, sizeof(syllabes), "%d SYLLABLE%s · ", E.syllabes, E.syllabes > 1 ? "S" : "");
    duree(o->s, temps);
    son_texte_poids(o->poids, poids);
    snprintf(d->poids, sizeof(d->poids), "%s%s · %s ON THE CARD", syllabes, temps, poids);
}

// (La planche dit que la DS joue la nappe : elle joue d'abord la prise, une fois. C'est la
// tête du même sample, celle où l'iPhone prend ses grains ; carte_sons.c, « La nappe ».)
static void dire_cloud(dit_t *d, const sortie_t *o)
{
    char n[24], prise[12], nappe[12];
    d->mot = "Cloud";
    if (o->zones < 2)
        ligne(d->quoi, "The take, and its grains.");
    else
        snprintf(d->quoi, LIGNE, o->tranches ? "The take in %s parts, and its grains." : "%s takes, and their grains.",
                 en_lettres(o->zones, !o->tranches));
    duree(o->s, n);
    if (o->zones > 1)
        compter(n, o->zones, o->tranches ? "PART" : "TAKE");
    if (o->nappe)
    {
        fera(d, "The iPhone plays the cloud as it is.", "The DS plays it once, then holds a pad.");
        en_haut(d, "The DS cannot make the", "grains while it plays:", "it gets the pad.");
        son_texte_poids(o->poids - o->nappe, prise);
        son_texte_poids(o->nappe, nappe);
        snprintf(d->poids, sizeof(d->poids), "%s · %s · A %s PAD FOR THE DS", n, prise, nappe);
        return;
    }
    fera(d, "The iPhone plays the cloud as it is.", o->zones > 1 ? "The DS plays them straight." : "The DS plays the take straight.");
    en_haut(d, "The DS cannot make the", "grains while it plays:", "it gets the take alone.");
    dire_poids(d, o, n);
    ligne(d->reste, labo_est_forte() ? "For a DS, render it first." : "The iPhone can add a pad for the DS.");
}

static void dire_pad(dit_t *d, const sortie_t *o)
{
    char n[32], temps[24];
    const sample_zone_t *z = o->smp ? &o->smp->zones[0] : NULL;
    d->mot = "Sample";
    duree(o->s, n);
    if (!faite_pour(TYPE_PAD))
    {
        ligne(d->quoi, "The pad is not made yet.");
        fera(d, "The take goes out as it is. To make the", labo_est_forte() ? "pad: SYNTH, PAD, then MAKE." : "pad, open this sound on an iPhone.");
        en_haut(d, "No pad yet: the take", "goes out as it is.", "");
        dire_poids(d, o, n);
        return;
    }
    ligne(d->quoi, "An endless pad, with no seam.");
    fera(d, "TakoTakt DS plays it like any sample,", "through its filter and envelopes.");
    en_haut(d, "Made once, here. What", "goes out is plain sound:", "the DS plays it.");
    if (z && z->boucle)
    {
        duree_de(z->boucle, o->smp->frequence, temps);
        snprintf(n, sizeof(n), "%s LOOP", temps);
    }
    dire_poids(d, o, n);
}

static void dire_tape(dit_t *d, const sortie_t *o)
{
    char n[24];
    const int spin = son_lire(o->s, R_TAPE_SPIN), age = son_lire(o->s, R_TAPE_AGE);
    d->mot = "Tape";
    if (o->zones < 2)
        ligne(d->quoi, "The take, as it is.");
    else
        snprintf(d->quoi, LIGNE, "%s takes, as they are.", en_lettres(o->zones, true));
    fera(d, "In TakoTakt DS a note sets its speed:", "low keys slow it, high keys rush it.");
    if (o->grains)
        fera_en_grains(d, o);
    en_haut(d, "Nothing to compute: the", "DS plays a tape as well", "as the iPhone does.");
    if (o->zones > 1)
        compter(n, o->zones, "TAKE");
    else
        duree(o->s, n);
    dire_poids(d, o, n);
    if (spin || age)
        ligne(d->reste, spin && age ? "SPIN and AGE stay in the Lab." : spin ? "SPIN stays in the Lab." : "AGE stays in the Lab.");
}

// Les syllabes d'une phrase : celles qu'entend le Lab de START à END. Sur l'iPhone
// seulement, où elles avancent avec les notes ; sur la DS, les compter ferait décrocher le
// son (25 ms par seconde de prise).
static int compter_syllabes(void)
{
    uint32_t nb;
    const int16_t *p = prise_gardee(&nb);
    ecoute_t *e = labo_est_forte() && p && prise_de(son()) ? malloc(sizeof(ecoute_t)) : NULL;
    if (!e)
        return 0;
    memset(e, 0, sizeof(*e));
    const uint32_t de = (uint32_t)son_valeur(R_REC_START) * prise_freq() / 100, a = (uint32_t)son_valeur(R_REC_END) * prise_freq() / 100;
    ecoute_attaques(e, p, nb, de, a < nb ? a : nb);
    const int n = e->nb_syllabes;
    free(e);
    return n;
}

// Avant d'écrire : une DS n'a pas la place d'un tel son, l'iPhone si. "" : elle l'a.
static void dire_lourd(uint32_t poids, char reste[LIGNE])
{
    char place[12];
    son_texte_poids(SAMPLES_OCTETS_DS, place);
    reste[0] = 0;
    if (poids > SAMPLES_OCTETS_DS)
        snprintf(reste, LIGNE, "Too big for a DS: it holds %s.", place);
}

static void dire_prise(dit_t *d)
{
    sortie_t o;
    lire_sortie(&o);
    memset(d, 0, sizeof(*d));
    switch (o.type)
    {
        case TYPE_KIT: dire_kit(d, &o); break;
        case TYPE_LOOP: dire_loop(d, &o); break;
        case TYPE_WAVE: dire_wave(d, &o); break;
        case TYPE_PLUCK: dire_pluck(d, &o); break;
        case TYPE_TALK: dire_talk(d, &o); break;
        case TYPE_CLOUD: dire_cloud(d, &o); break;
        case TYPE_PAD: dire_pad(d, &o); break;
        case TYPE_TAPE: dire_tape(d, &o); break;
        default: dire_note(d, &o); break;
    }
    if (o.poids > SAMPLES_OCTETS_DS)
        dire_lourd(o.poids, d->reste);
}

// De quoi est fait ce que la page dit d'une prise : quand il ne change pas, rien n'est à
// récrire. Les réglages de la prise et des types, ses échantillons, ce qui en est cuit, son
// tempo, le rendu, et ce qui n'est pas un réglage (le détail des types : prise_recuire).
static uint32_t empreinte(void)
{
    const son_t *s = son();
    const sample_t *c = carte_sample(s);
    uint32_t h = sig(sig(1, prise_version()), (uint32_t)carte_ecriture(s) * 2 + labo_est_forte()), milli;
    h = sig(h, type_avance() >= 0);
    uint16_t temps;
    int pour = -1;
    prise_faite(NULL, &pour);
    carte_tempo(s, &milli, &temps);
    h = sig(sig(sig(sig(h, milli), temps), (uint32_t)pour), (uint32_t)son_valeur(R_EXPORT_LOOP));
    for (int id = R_REC_START; id <= R_REC_XFADE; id++)
        h = sig(h, (uint32_t)son_valeur(id));
    for (int id = R_CLOUD_MODE; id < R_JEU; id++)
        h = sig(h, (uint32_t)son_valeur(id));
    if (c)
        h = sig(sig(sig(sig(h, c->nb_zones), sample_octets(c)), c->nb_cycles), c->zones[0].boucle);
    for (int i = 0; i < DETAIL_COUPS; i++)
        h = sig(h, type_detail()->coups[i].groupe);
    return h ? h : 1;
}

#ifdef ESSAI_HOTE
// Pour l'essai : ce que la page dit d'une prise. 0 le mot, 1 ce qu'elle est, 2 et 3 ce
// qu'en fera TakoTakt DS, 4 le poids, 5 la ligne du bas.
const char *export_form_essai(int quoi)
{
    const dit_t *d = &E.dit;
    const char *const l[] = { d->mot ? d->mot : "", d->quoi, d->fera[0], d->fera[1], d->poids, d->reste };
    return l[borner(quoi, 0, 5)];
}
#endif

// ---------------------------------------------------------------------------
// La page

// L'écran du haut : « FORM », la forme, et ce qui l'a décidée.
static void dire(int f)
{
    char deux[40];
    switch (f)
    {
        case PATCH:
            haut_dire("FORM", "Patch", "", "The Lab decides:", "nothing in PUSH is on.", NULL, -1);
            break;
        case PRISE:
            haut_dire("FORM", E.dit.mot, "", E.dit.haut[0], E.dit.haut[1], E.dit.haut[2], -1);
            break;
        case RENDU:
            haut_dire("FORM", "Sample", "", "The recording has been", "rendered: the render", "goes out.", -1);
            break;
        default:
        {
            int n = son_nb_pousses(son());
            snprintf(deux, sizeof(deux), "%s PUSH module%s", NOMBRES[n - 1], n > 1 ? "s" : "");
            haut_dire("FORM", "Sample", "", "The Lab decides:", deux, n > 1 ? "are on." : "is on.", -1);
            break;
        }
    }
}

// La vue d'une prise : celle de la page de son type, dès qu'elle est là ; d'un KIT,
// tous ses coups (sa page n'en montre qu'un).
static const char *vue_de_la_prise(void)
{
    const int type = son_valeur(R_TYPE);
    const page_t *p = page_nommee(type_page(type));
    if (type == TYPE_KIT)
    {
        vue_decoupe_choisir(-1);
        return "decoupe";
    }
    if (type == TYPE_TAPE)
        vue_tape_dire("THE TAPE", true);        // PLAY l'a peut-être laissée « sous le stylet »
    return type != TYPE_NOTE && p && p->dessiner && p->vue ? p->vue : "prise";
}

// Récrire ce qu'on dit d'une prise, si quelque chose en a changé.
static void relire(void)
{
    const uint32_t e = forme() == PRISE ? empreinte() : E.empreinte;
    if (e == E.empreinte)
        return;
    E.empreinte = e;
    E.syllabes = son_valeur(R_TYPE) == TYPE_TALK ? compter_syllabes() : 0;
    dire_prise(&E.dit);
    E.vue = vue_de_la_prise();
}

static void ouvrir(void)
{
    E.vus = allumes();
    E.focus = -1;
    E.empreinte = 0;
    relire();           // ouverte par la tâche d'une autre page, elle se dessine avant la sienne
}

static void tache(void)
{
    uint32_t m = allumes();
    E.vus = m ? E.vus | m : 0;
    int j[NB_MODULES_PUSH];
    if (E.focus >= montres(j))
        E.focus = -1;
    int f = forme();
    relire();
    haut_vue(f == PATCH ? "onde" : f == SAMPLE ? "champ" : f == RENDU ? "rendu" : E.vue);
    dire(f);
}

// Le titre et les trois phrases.
static void dessiner_texte(int f)
{
    int n = son_nb_pousses(son());
    uint32_t g = sig(sig(1, (uint32_t)f), (uint32_t)n);
    if (!k_zone(K_CLE(1), f == PRISE ? sig(g, E.empreinte) : g))
        return;
    // Jusqu'à la ligne 115 : les jambages de la troisième phrase (y 104) descendent
    // à 114, et les interrupteurs commencent à 116.
    k_effacer(0, 28, LARGEUR, 88);
    k_texte(MARGE, 32, F_CAP, K_SECOND, "THIS SOUND GOES OUT AS");
    k_texte(MARGE, 46, F_GRANDE, K_BLANC, f == PATCH ? "Patch" : f == PRISE ? E.dit.mot : "Sample");
    if (f == PATCH)
    {
        k_texte(MARGE, 76, F_TEXTE, K_TEXTE, "Nothing in PUSH is on.");
        k_texte(MARGE, 91, F_TEXTE, K_SECOND, "TakoTakt DS plays it live and can still");
        k_texte(MARGE, 104, F_TEXTE, K_SECOND, "change every setting.");
    }
    else if (f == PRISE)
    {
        k_texte(MARGE, 76, F_TEXTE, K_TEXTE, E.dit.quoi);
        k_texte(MARGE, 91, F_TEXTE, K_SECOND, E.dit.fera[0]);
        k_texte(MARGE, 104, F_TEXTE, K_SECOND, E.dit.fera[1]);
    }
    else if (f == RENDU)
    {
        k_texte(MARGE, 76, F_TEXTE, K_TEXTE, "Your recording, rendered.");
        k_texte(MARGE, 91, F_TEXTE, K_SECOND, "The iPhone and the DS both play it. The");
        k_texte(MARGE, 104, F_TEXTE, K_SECOND, "take itself stays in the file, unchanged.");
    }
    else
    {
        char ligne[40];
        static const char *const COMBIEN[NB_MODULES_PUSH] = { "One", "Two", "Three", "Four", "Five", "Six" };
        snprintf(ligne, sizeof(ligne), "%s PUSH module%s on.", COMBIEN[n - 1], n > 1 ? "s are" : " is");
        k_texte(MARGE, 76, F_TEXTE, K_TEXTE, ligne);
        snprintf(ligne, sizeof(ligne), "TakoTakt DS cannot compute %s live:", n > 1 ? "them" : "it");
        k_texte(MARGE, 89, F_TEXTE, K_SECOND, ligne);
        k_texte(MARGE, 102, F_TEXTE, K_SECOND, "the Lab renders the sound.");
    }
}

// La ligne du poids : un patch, une prise d'après son type, ou son rendu. Dessous, à
// gauche du bouton, ce qui ne va pas de soi (une prise trop lourde pour une DS…).
static void dessiner_poids(int f)
{
    char ligne[2 * LIGNE], poids[12], lourd[LIGNE] = "";
    if (f == PATCH)
    {
        snprintf(ligne, sizeof(ligne), "%d SETTINGS · %d BYTES ON THE CARD", NB_PARAMS, POIDS_PATCH);
    }
    else if (f == RENDU)
    {
        const sample_t *a = rendu_sample();
        son_texte_poids(sample_octets(a), poids);
        snprintf(ligne, sizeof(ligne), "%d ZONE%s · %d K · %s ON THE CARD", a->nb_zones, a->nb_zones > 1 ? "S" : "",
                 a->frequence > 24000 ? 32 : 16, poids);
        dire_lourd(sample_octets(a), lourd);
    }
    const char *dite = f == PRISE ? E.dit.poids : ligne, *reste = f == PRISE ? E.dit.reste : lourd;
    if (k_zone(K_CLE(2), sig_texte(2, dite)))
    {
        k_effacer(0, 120, LARGEUR, 16);
        k_texte(MARGE, 124, F_CAP, K_SECOND, dite);
    }
    if (k_zone(K_CLE(4), sig_texte(5, reste)))
    {
        k_effacer(0, 142, 186, 18);
        k_texte(MARGE, 146, F_PETITE, K_SECOND, reste);
    }
}

// Un interrupteur : le nom, la pastille ON ou OFF (celle de k_inter), et le
// cadre de la croix. Des cibles de boutons, pas d'interrupteur : A seul, sur
// cette page, appuie sur le bouton plein.
static void dessiner_module(int j, int place, int x, int l, bool serre, int marge)
{
    bool allume = son_pousse(son(), j), focus = E.focus == place;
    bool enfonce = k_tenu(CIBLE_BOUTON, BOUTON_MODULE + j) && k_stylet()->dedans;
    k_cible(CIBLE_BOUTON, BOUTON_MODULE + j, x, 116, l, 22);
    if (!k_zone(K_CLE(10 + j), sig(sig(sig(3, (uint32_t)(x * 8 + l * 2048 + serre)), (uint32_t)allume),
                                   (uint32_t)(focus * 2 + enfonce))))
        return;
    k_effacer(x, 116, l, 22);
    int px = x + marge, pl = l - 2 * marge;
    if (!serre)
    {
        k_texte(x + 3, 124, F_CAP, K_TEXTE, MODULES[j]);
        pl = 28;
        px = x + l - 3 - pl;
    }
    const char *mot = serre ? MODULES[j] : allume ? "ON" : "OFF";
    if (allume)
    {
        d_arrondi(px, 120, pl, 13, 6, enfonce ? K_TEXTE : K_BLANC);
        k_texte_centre(px, 123, pl, F_CAP, K_NOIR, mot);
    }
    else
    {
        d_cadre(px, 120, pl, 13, 6, enfonce ? K_BLANC : K_MARQUE);
        k_texte_centre(px, 123, pl, F_CAP, K_SECOND, mot);
    }
    if (focus)
        d_cadre(x, 116, l, 22, 2, K_BLANC);
}

static void dessiner_modules(void)
{
    int j[NB_MODULES_PUSH], n = montres(j);
    // Jusqu'à trois, comme la planche : le nom et la pastille, tous les 84.
    // Au-delà, ils ne tiennent plus : le nom dans la pastille, tous les 48. Les
    // six ne tiennent pas à largeurs égales : chaque pastille à la largeur de
    // son nom, deux pixels de marge dedans, deux entre elles.
    for (int i = 0, x6 = MARGE + 2; i < n; i++)
    {
        int w = k_largeur(F_CAP, MODULES[j[i]]);
        if (n <= 3)
        {
            int pas = w + 5 > 40 ? w + 5 : 40;
            dessiner_module(j[i], i, MARGE - 3 + i * 84, pas + 28 + 6, false, 2);
        }
        else if (n <= 5)
        {
            dessiner_module(j[i], i, MARGE - 1 + i * 48, 48, true, 2);
        }
        else
        {
            dessiner_module(j[i], i, x6, w + 6, true, 1);
            x6 += w + 6;
        }
    }
}

static void dessiner(void)
{
    int f = forme();
    dessiner_texte(f);
    if (f == SAMPLE)
    {
        dessiner_modules();
        int n = son_nb_pousses(son());
        const char *mot = son()->source == SOURCE_PRISE
                              ? (n > 1 ? "Turn them off to send the take as it is." : "Turn it off to send the take as it is.")
                          : n == 1 ? "Turn it off to stay a patch."
                          : n == 2 ? "Turn both off to stay a patch."
                                   : "Turn them all off to stay a patch.";
        if (k_zone(K_CLE(3), sig_texte(4, mot)))
        {
            k_effacer(0, 142, 186, 18);
            k_texte(MARGE, 146, F_PETITE, K_SECOND, mot);
        }
        k_bouton(BOUTON_SUIVANT, 188, 140, 60, 20, "NEXT", BOUTON_PLEIN);
    }
    else
    {
        dessiner_poids(f);
        k_bouton(BOUTON_ENREGISTRER, 188, 140, 60, 20, "SAVE", BOUTON_PLEIN);
    }
}

static void basculer(int j)
{
    son_regler(reglage_inter(j), !son_valeur(reglage_inter(j)));
}

static void toucher(const stylet_t *s)
{
    if (k_appui(s, CIBLE_BOUTON, BOUTON_ENREGISTRER))
        export_enregistrer();
    else if (k_appui(s, CIBLE_BOUTON, BOUTON_SUIVANT))
        page_ouvrir("export_sample");
    else
        for (int j = 0; j < NB_MODULES_PUSH; j++)
            if (k_appui(s, CIBLE_BOUTON, BOUTON_MODULE + j))
                basculer(j);
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    int j[NB_MODULES_PUSH], n = forme() == SAMPLE ? montres(j) : 0;
    if (!n)
        return 0;
    // ← → : un interrupteur après l'autre, puis le bouton (−1), en rond.
    if (appuyees & (KEY_LEFT | KEY_RIGHT))
    {
        int i = E.focus < 0 ? n : E.focus;
        i = (i + (appuyees & KEY_RIGHT ? 1 : n)) % (n + 1);
        E.focus = i == n ? -1 : i;
    }
    // A sur un interrupteur : il bascule, et le socle n'en voit rien.
    if (E.focus >= 0 && ((appuyees | tenues | lachees) & KEY_A))
    {
        if (appuyees & KEY_A)
            basculer(j[E.focus]);
        return KEY_A;
    }
    return 0;
}

static const page_t PAGE_ =
{
    .nom = "export_form",
    .lieu = LIEU_EXPORT,
    .rang = 0,
    .rail = "FORM",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "onde",
    .quoi = { "What the sound becomes", "on the card: settings,", "or a sample." },
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
