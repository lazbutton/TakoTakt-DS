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
#include "modele/phrase.h"
#include "modele/son.h"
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
    uint32_t ms;                // l'heure de son début
    uint32_t tops[NB_PARTS], fois[NB_PARTS];
    uint32_t decrochages;       // à son début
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

// En microsecondes, en moyenne.
static unsigned part_us(int part)
{
    return M.fois[part] ? (unsigned)((uint64_t)M.tops[part] * 1000000u / horloge_frequence() / M.fois[part]) : 0;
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

// La page d'une étape, NULL : pas pour cette mesure (le micro fait taire le Lab ;
// REC attend une prise).
static const page_t *page_de(int etape)
{
    const page_t *p = pages_n(etape - NB_SONS);
    return p && (!strcmp(p->nom, "record") || p->source == POUR_PRISE) ? NULL : p;
}

static const char *nom_de(int etape)
{
    return etape < NB_SONS ? SONS[etape].nom : page_de(etape)->nom;
}

static void entrer(void)
{
    while (M.etape >= NB_SONS && M.etape < NB_SONS + pages_nb() && !page_de(M.etape))
        M.etape++;
    M.image = 0;
    M.total = M.son = M.ecran = 0;
    M.voix = NB_VOIX_MAX;
    memset(M.tops, 0, sizeof(M.tops));
    memset(M.fois, 0, sizeof(M.fois));
    M.ms = horloge_ms();
    M.decrochages = audio_decrochages();
    if (M.etape < NB_SONS)
        regler_le_son(M.etape);
    else if (M.etape < NB_SONS + pages_nb())
        page_ouvrir(page_de(M.etape)->nom);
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
    M.debut = audio_decrochages();
    page_ouvrir("synth_amp");   // une vue simple, rien à redessiner en bas
    phrase_lancer();
    entrer();
}

static void sortir(void)
{
    unsigned d = (unsigned)(audio_decrochages() - M.decrochages);
    uint32_t ms = horloge_ms() - M.ms;
    fprintf(stderr, "%-28s total %3d, son %3d, ecran %3d, %u decrochages, %d voix sur %d, %u images/s ; us : envoi %u, taches %u, haut %u, bas %u\n", nom_de(M.etape), M.total,
            M.son, M.ecran, d, M.voix, labo_voix_direct(son()), (unsigned)(ms ? IMAGES * 1000u / ms : 0),
            part_us(PART_ENVOI), part_us(PART_TACHES), part_us(PART_HAUT), part_us(PART_BAS));
    if (M.total > M.pire)
    {
        M.pire = M.total;
        snprintf(M.pire_ou, sizeof(M.pire_ou), "%s", nom_de(M.etape));
    }
}

void deroule_tache(void)
{
    if (M.fini)
        return;
    if (!phrase_joue())
        phrase_lancer();
    // Sur une page, la case de la croix va et vient d'un pas par image, comme sous le stylet.
    if (M.etape >= NB_SONS && page()->cases && page_focus() >= 0)
    {
        int id = page()->cases[page_focus()];
        if (!son_regler(id, son_valeur(id) + M.sens))
            M.sens = -M.sens;
    }
    if (++M.image > IMAGES_AVANT)
    {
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
    if (!M.fini)
        return;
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

#endif
