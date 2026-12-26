// TakoTakt Lab : le déroulé qui mesure la charge (deroule.h).

#ifdef LABO_CHARGE

#ifdef ARM9
#include <malloc.h>
#endif
#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "ds/deroule.h"
#include "ds/plateforme.h"
#include "modele/cuire_loop.h"
#include "modele/motif.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "modele/type.h"
#include "moteur/moteur.h"
#include "ui/pages.h"

// Une étape : deux secondes et demie, dont la première demi-seconde ne compte pas
// (la charge se lit sur une demi-seconde ; les décrochages, eux, comptent tous).
#define IMAGES 150
#define IMAGES_AVANT 32

// Les sons : les voix de STACK (0 : éteint), puis MOTION, CHORUS, SPACE, TONE.
static const struct
{
    const char *nom;
    uint8_t stack, modules;     // un bit par module, MOTION d'abord
} SONS[] =
{
    { "rien d'allume", 0, 0 },     { "STACK 3", 3, 0 },     { "STACK 5", 5, 0 },     { "STACK 7", 7, 0 },
    { "STACK 7, MOTION", 7, 1 },   { "STACK 7, CHORUS", 7, 2 }, { "STACK 7, SPACE", 7, 4 }, { "STACK 7, TONE", 7, 8 },
    { "STACK 7, CHORUS SPACE TONE", 7, 14 },                { "tout", 7, 15 },
};
#define NB_SONS ((int)(sizeof(SONS) / sizeof(SONS[0])))

static struct
{
    int etape, image, sens;
    int total, son, ecran;      // au pire de l'étape
    int voix;                   // les voix permises, au plus bas
    uint32_t jouent, sons;      // celles qui jouent, et la part du son, additionnées image par image
    uint32_t ms;                // l'heure de son début
    uint32_t tops[NB_PARTS], fois[NB_PARTS];
    uint32_t decrochages;       // à son début
    uint32_t dits;              // tous ceux qu'une ligne a déjà dits
    uint32_t trou;              // le plus long temps sans remplir le son, en tops
    const void *trou_de, *trou_a;       // d'où à où
    uint32_t arret, arret_son;  // une cuisson : l'écran arrêté, et le son rempli pendant ce temps
    int pire;                   // de tout le déroulé, et où
    char pire_ou[24];
    uint32_t debut;
    bool fini;
} M;

static uint32_t vu;             // les tops à la fin de la part d'avant, sans ceux du son

void deroule_part(int part)
{
    uint32_t t = horloge_tops() - audio_tops_son();
    if (part >= 0 && part < NB_PARTS)
    {
        M.tops[part] += t - vu;
        M.fois[part]++;
    }
    vu = horloge_tops() - audio_tops_son();
}

void deroule_trou(const void *ici)
{
    static uint32_t depuis;
    static const void *de;
    const uint32_t t = horloge_tops();
    if (ici && depuis && t - depuis > M.trou)
    {
        M.trou = t - depuis;
        M.trou_de = de;
        M.trou_a = ici;
    }
    de = ici ? ici : de;
    depuis = t;
}

// En microsecondes, en moyenne.
static unsigned part_us(int part)
{
    return M.fois[part] ? (unsigned)((uint64_t)M.tops[part] * 1000000u / horloge_frequence() / M.fois[part]) : 0;
}

// Une mesure commence ici ; ce qui a décroché depuis la dernière se dit à part : ce que
// demande de passer à l'étape « nom » (le son, le type, la page, une cuisson d'un trait).
static void compter_d_ici(const char *nom)
{
    const uint32_t d = audio_decrochages();
    if (d != M.dits)
        fprintf(stderr, "(avant %s : %u decrochages)\n", nom, (unsigned)(d - M.dits));
    M.decrochages = M.dits = d;
    M.trou = 0;
}

static void regler_le_son(int i)
{
    static const int16_t INTER[] = { R_MOTION_ON, R_CHORUS_ON, R_SPACE_ON, R_TONE_ON };
    son_regler(R_STACK_ON, SONS[i].stack != 0);
    if (SONS[i].stack)
        son_regler(R_STACK_VOICES, SONS[i].stack);
    for (int k = 0; k < 4; k++)
        son_regler(INTER[k], SONS[i].modules >> k & 1);
}

// Les pages passent deux fois : d'abord celles de tous les sons, puis, une prise
// posée, celles d'une prise (REC et son tour, puis la page et le PLAY de chaque type).
#define NB_ETAPES (NB_SONS + 2 * pages_nb())

static bool d_une_prise(const page_t *p) { return p->source != POUR_TOUTES && !(p->source & POUR_OSC); }

// La page d'une étape, NULL : pas pour cette mesure (le micro fait taire le Lab ; une
// page sans dessin n'est nulle part).
static const page_t *page_de(int etape)
{
    const int i = etape - NB_SONS;
    const page_t *p = pages_n(i % pages_nb());
    return p && (!p->dessiner || !strcmp(p->nom, "record") || d_une_prise(p) != (i >= pages_nb())) ? NULL : p;
}

// Un réglage, puis le son se remplit : à la main, ils viennent un par image au plus.
static void poser(int id, int valeur)
{
    son_regler(id, valeur);
    k_souffler();
}

// La prise du type de cette page : le premier de ceux pour qui elle est là. Un KIT
// joue son motif (TEK), une LOOP ses seize tranches, sur sa page de PLAY par la bande
// (FOLLOW Speed : le lecteur qui coûte).
static void regler_le_type(const page_t *p)
{
    int type = 0;
    while (type < NB_TYPES - 1 && !(p->source >> type & 1))
        type++;
    poser(R_TYPE, type);
    poser(R_PLAY_BEAT, BEAT_TEK);
    poser(R_LOOP_FOLLOW, !strcmp(p->nom, "play_loop") ? LOOP_SPEED : LOOP_SLICES);
    poser(R_PLAY_TEMPO, type == TYPE_LOOP ? 150 : 120);
    if (type == TYPE_LOOP)
    {
        poser(R_LOOP_BARS, 0);
        poser(R_LOOP_CUTS, 2);         // 16
    }
}

// Deux secondes : huit coups, chacun une note en dents de scie qui s'éteint. Le son
// garde ses modules, et prend sa source là ; coupé en tranches, le plus qu'on puisse.
static void poser_une_prise(void)
{
    const uint32_t nb = 2 * prise_freq(), coup = nb / 8;
    int16_t *x = prise_neuve(nb);
    if (!x)
        return;
    compter_d_ici("la prise");
    const unsigned avant = (unsigned)audio_decrochages();
    for (uint32_t i = 0; i < nb; i++)
    {
        if (i % 512 == 0)
            k_souffler();       // fabriquée en jouant : le son se remplit en route
        x[i] = (int16_t)(((int32_t)(i * 440 % 65536) - 32768) / 2 * (int32_t)(coup - i % coup) / (int32_t)coup);
    }
    prise_posee(nb);
    son_t s = *son();
    s.source = SOURCE_PRISE;
    s.prise_trames = nb;
    son_ecrire(&s, R_REC_START, 0);
    son_ecrire(&s, R_REC_END, 200);
    son_ecrire(&s, R_REC_LOOP, REC_LOOP_ON);
    son_borner(&s);
    son_charger(&s, "Take for the load");
    phrase_lancer();
    fprintf(stderr, "(la prise posee : %u decrochages)\n", (unsigned)audio_decrochages() - avant);
    M.dits = audio_decrochages();
}

// Ce que coûte un type quand on n'y touche pas : la phrase, sur une vue simple, sans PUSH
// puis avec tout.
static const struct
{
    const char *nom;
    uint8_t type, son;          // dans SONS
} JEUX[] =
{
    { "NOTE", TYPE_NOTE, 0 },   { "NOTE, tout PUSH", TYPE_NOTE, NB_SONS - 1 },
    { "WAVE", TYPE_WAVE, 0 },   { "WAVE, tout PUSH", TYPE_WAVE, NB_SONS - 1 },
    { "PLUCK", TYPE_PLUCK, 0 }, { "PLUCK, tout PUSH", TYPE_PLUCK, NB_SONS - 1 },
    { "TAPE", TYPE_TAPE, 0 },   { "TAPE, tout PUSH", TYPE_TAPE, NB_SONS - 1 },
    { "TALK", TYPE_TALK, 0 },   { "TALK, tout PUSH", TYPE_TALK, NB_SONS - 1 },
    { "CLOUD", TYPE_CLOUD, 0 }, { "CLOUD, tout PUSH", TYPE_CLOUD, NB_SONS - 1 },
    { "PAD", TYPE_PAD, 0 },     { "PAD, tout PUSH", TYPE_PAD, NB_SONS - 1 },
};
#define NB_JEUX ((int)(sizeof(JEUX) / sizeof(JEUX[0])))

static void entrer_jeu(int i)
{
    page_ouvrir("synth_amp");
    regler_le_son(JEUX[i].son);
    poser(R_SLICE_MODE, SLICE_OFF);
    poser(R_TYPE, JEUX[i].type);
    type_finir();
}

// ---------------------------------------------------------------------------
// Les cuissons : ce que durent une corde et une table

// D'une corde, du réglage changé jusqu'à ce qu'elle joue : seule, puis sous la phrase
// avec tout PUSH. D'une table, le temps où l'écran ne bouge plus.
static const struct
{
    const char *nom;
    uint8_t type, son;          // dans SONS
    bool joue;
    uint8_t decay, feed;        // PLUCK
    uint8_t cycles;             // WAVE
} CUISSONS[] =
{
    { "corde de 2,4 s, au silence", TYPE_PLUCK, 0, false, 60, 0, 0 },
    { "corde de 2,4 s, tout PUSH", TYPE_PLUCK, NB_SONS - 1, true, 60, 0, 0 },
    { "corde la plus longue", TYPE_PLUCK, 0, false, 100, 0, 0 },
    { "corde nourrie, au silence", TYPE_PLUCK, 0, false, 60, 1, 0 },
    { "corde nourrie, tout PUSH", TYPE_PLUCK, NB_SONS - 1, true, 60, 1, 0 },
    { "table de 64, au silence", TYPE_WAVE, 0, false, 0, 0, 2 },
    { "table de 64, tout PUSH", TYPE_WAVE, NB_SONS - 1, true, 0, 0, 2 },
    { "table de 128, tout PUSH", TYPE_WAVE, NB_SONS - 1, true, 0, 0, 3 },
};
#define NB_CUISSONS ((int)(sizeof(CUISSONS) / sizeof(CUISSONS[0])))

static void entrer_cuisson(int i)
{
    page_ouvrir("synth_amp");
    regler_le_son(CUISSONS[i].son);
    if (!CUISSONS[i].joue)
        phrase_arreter();
    poser(R_SLICE_MODE, SLICE_OFF);
    poser(R_TYPE, CUISSONS[i].type);
    poser(R_PLUCK_FEED, CUISSONS[i].feed);
    poser(R_PLUCK_DECAY, CUISSONS[i].decay);
    poser(R_REC_START, i);          // (une table que personne n'a encore coupée)
    poser(R_WAVE_CYCLES, 0);
}

// Vrai : mesurée, et dite.
static bool cuisson_tache(int i)
{
    // Ce que les réglages d'arrivée ont demandé d'abord ; puis une demi-seconde : les notes
    // d'avant s'éteignent, ou celles de la phrase partent.
    if (!M.image && type_avance() >= 0)
        return false;
    if (++M.image < IMAGES_AVANT)
        return false;
    if (M.image == IMAGES_AVANT)
    {
        compter_d_ici(CUISSONS[i].nom);
        M.ms = horloge_ms();
        const uint32_t t = horloge_tops(), s = audio_tops_son();
        // (DAMP : une corde que personne n'a encore cuite.)
        son_regler(CUISSONS[i].type == TYPE_PLUCK ? R_PLUCK_DAMP : R_WAVE_CYCLES,
                   CUISSONS[i].type == TYPE_PLUCK ? 40 + i : CUISSONS[i].cycles);
        // L'écran arrêté : le réglage, et le son rempli pendant ce temps.
        M.arret = horloge_tops() - t;
        M.arret_son = audio_tops_son() - s;
    }
    if (type_avance() >= 0 && M.image < 3600)
        return false;
    const uint32_t ms = horloge_frequence() / 1000;
    fprintf(stderr, "%-28s prete en %u ms ; l'ecran arrete %u ms, dont %u de son ; %u decrochages, %d voix au bout\n", CUISSONS[i].nom,
            (unsigned)(horloge_ms() - M.ms), (unsigned)(M.arret / ms), (unsigned)(M.arret_son / ms),
            (unsigned)(audio_decrochages() - M.decrochages), synthe_voix_permises());
    M.dits = audio_decrochages();
    return true;
}

static const char *nom_de(int etape)
{
    return etape < NB_SONS ? SONS[etape].nom : etape < NB_ETAPES ? page_de(etape)->nom : JEUX[etape - NB_ETAPES].nom;
}

static void entrer(void)
{
    while (M.etape >= NB_SONS && M.etape < NB_ETAPES && !page_de(M.etape))
        M.etape++;
    if (M.etape >= NB_SONS + pages_nb() && M.etape < NB_ETAPES && son()->source != SOURCE_PRISE)
        poser_une_prise();
    M.image = 0;
    M.total = M.son = M.ecran = 0;
    M.voix = NB_VOIX_MAX;
    M.jouent = M.sons = 0;
    memset(M.tops, 0, sizeof(M.tops));
    memset(M.fois, 0, sizeof(M.fois));
    M.ms = horloge_ms();
    if (M.etape < NB_ETAPES + NB_JEUX)
        compter_d_ici(nom_de(M.etape));
    if (M.etape < NB_SONS)
        regler_le_son(M.etape);
    else if (M.etape < NB_ETAPES)
    {
        const page_t *p = page_de(M.etape);
        const bool coupee = !strcmp(p->nom, "synth_rec_tranches");
        poser(R_SLICE_MODE, coupee ? SLICE_HITS : SLICE_OFF);
        poser(R_SLICE_COUNT, 16);
        if (d_une_prise(p))
            regler_le_type(p);
        page_ouvrir(p->nom);
        // La case qui va et vient : pas TYPE, qui changerait de page.
        if (p->cases && p->cases[0] == R_TYPE)
            page_focus_poser(1);
    }
    else if (M.etape < NB_ETAPES + NB_JEUX)
    {
        entrer_jeu(M.etape - NB_ETAPES);
        compter_d_ici(nom_de(M.etape));             // (la corde finie d'un trait ne compte pas)
    }
    else if (M.etape < NB_ETAPES + NB_JEUX + NB_CUISSONS)
        entrer_cuisson(M.etape - NB_ETAPES - NB_JEUX);
    else
        M.fini = true;
}

void deroule_debut(void)
{
#ifdef ARM9
    consoleDebugInit(DebugDevice_NOCASH);
#endif
    memset(&M, 0, sizeof(M));
    M.sens = 1;
    M.debut = M.dits = audio_decrochages();
    page_ouvrir("synth_amp");   // une vue simple, rien à redessiner en bas
    phrase_lancer();
#if LABO_CHARGE >= 2
    // 2 : les pages d'une prise, tout PUSH allumé, et la suite ; 3 : la suite seule.
    regler_le_son(NB_SONS - 1);
    if (LABO_CHARGE == 3)
        poser_une_prise();
    M.etape = LABO_CHARGE == 3 ? NB_ETAPES : NB_SONS + pages_nb();
#endif
    entrer();
}

static void sortir(void)
{
    unsigned d = (unsigned)(audio_decrochages() - M.decrochages);
    M.dits = M.decrochages + d;
    uint32_t ms = horloge_ms() - M.ms;
    fprintf(stderr, "%-28s total %3d, son %3d (%u en moyenne), ecran %3d, %u decrochages, %d voix sur %d (%u.%u jouent), %u images/s ; us : envoi %u, taches %u, haut %u, bas %u ; sans son %u (%lx > %lx)\n", nom_de(M.etape), M.total,
            M.son, (unsigned)(M.sons / (IMAGES - IMAGES_AVANT)), M.ecran, d, M.voix, labo_voix_direct(son()), (unsigned)(M.jouent / (IMAGES - IMAGES_AVANT)),
            (unsigned)(M.jouent * 10 / (IMAGES - IMAGES_AVANT) % 10), (unsigned)(ms ? IMAGES * 1000u / ms : 0),
            part_us(PART_ENVOI), part_us(PART_TACHES), part_us(PART_HAUT), part_us(PART_BAS),
            (unsigned)((uint64_t)M.trou * 1000000u / horloge_frequence()), (unsigned long)(uintptr_t)M.trou_de, (unsigned long)(uintptr_t)M.trou_a);
    if (M.total > M.pire)
    {
        M.pire = M.total;
        snprintf(M.pire_ou, sizeof(M.pire_ou), "%s", nom_de(M.etape));
    }
}

// La fin : le bilan, au journal et à l'écran.
static void finir(void)
{
    unsigned d = (unsigned)(audio_decrochages() - M.debut);
    unsigned pris = 0;
#ifdef ARM9
    pris = (unsigned)mallinfo().uordblks;
#endif
    fprintf(stderr, "Au pire : %d (%s) ; %u decrochages en tout ; memoire : %u octets pris\nFini.\n", M.pire, M.pire_ou, d,
            pris);
    char valeur[8], notes[24];
    snprintf(valeur, sizeof(valeur), "%d", M.pire);
    snprintf(notes, sizeof(notes), "%u dropouts in all.", d);
    page_ouvrir("synth_amp");
    haut_dire("WORST LOAD", valeur, "%", M.pire_ou, notes, "The phrase plays on.", M.pire * 10);
}

void deroule_tache(void)
{
    if (M.fini)
        return;
    const int cuisson = M.etape - NB_ETAPES - NB_JEUX;
    if (!phrase_joue() && (cuisson < 0 || CUISSONS[cuisson].joue))
        phrase_lancer();
    if (cuisson >= 0)
    {
        if (!cuisson_tache(cuisson))
            return;
        M.etape++;
        entrer();
        if (M.fini)
            finir();
        return;
    }
    // Sur une page, la case de la croix va et vient d'un pas par image, comme sous le stylet.
    if (M.etape >= NB_SONS && M.etape < NB_ETAPES && page()->cases && page_focus() >= 0)
    {
        int id = page()->cases[page_focus()];
        if (!son_regler(id, son_valeur(id) + M.sens))
            M.sens = -M.sens;
    }
    if (++M.image > IMAGES_AVANT)
    {
        M.jouent += (uint32_t)labo_voix();
        M.sons += (uint32_t)charge(CHARGE_SON);
        M.total = charge_totale() > M.total ? charge_totale() : M.total;
        M.son = charge(CHARGE_SON) > M.son ? charge(CHARGE_SON) : M.son;
        M.voix = synthe_voix_permises() < M.voix ? synthe_voix_permises() : M.voix;
        M.ecran = charge(CHARGE_ECRAN) > M.ecran ? charge(CHARGE_ECRAN) : M.ecran;
    }
    if (M.image < IMAGES)
        return;
    sortir();
    M.etape++;
    entrer();
}

#endif
