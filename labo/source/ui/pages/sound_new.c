// TakoTakt Lab : la page sound_new (fiche L14).
//
// Planche : Sound-New. D'où partir : INIT (un son neuf), RANDOM (un tirage,
// hasard_tirer : fiche L15), FROM A PROJECT (le son d'une piste de TakoTakt DS),
// RECORD (une prise au micro : la grille des types, puis la page « record »). La
// croix va d'une ligne à l'autre, A ou le stylet la prend.

#include <nds.h>

#include "modele/hasard.h"
#include "ui/pages.h"
#include "ui/pages/sound_commun.h"

enum { CHOIX_INIT, CHOIX_HASARD, CHOIX_PROJET, CHOIX_PRISE, NB_CHOIX };

#define LIGNE_Y 42
#define LIGNE_PAS 29
#define LIGNE_H 27

static const struct
{
    const char *nom, *quoi, *titre;
} CHOIX[NB_CHOIX] =
{
    { "INIT", "One saw, filter open. Nothing else.", "Init" },
    { "RANDOM", "A sound rolled inside musical bounds.", "Random" },
    { "FROM A PROJECT", "The sound of a track in a TakoTakt DS project.", "From a project" },
    { "RECORD", "A take from the DS microphone.", "Record" },
};

static int focus;
static uint32_t graine = 0x9E3779B9u;   // avance à chaque image : le tirage dépend de l'instant

static void dire(void)
{
    haut_dire("NEW", CHOIX[focus].titre, "", "Changes not saved?", "The Lab asks before", "it loads another.", -1);
}

static void agir(int choix)
{
    son_t s;
    switch (choix)
    {
        case CHOIX_INIT:
            son_init(&s);
            charger_demande(&s, "LOADING INIT", "Init loaded");
            break;
        case CHOIX_HASARD:
            s = *son();
            // Rien de tiré (tant que L15 n'est pas là) : rien ne change.
            if (hasard_tirer(&s, &graine))
                charger_demande(&s, "ROLLING A SOUND", "Random rolled");
            break;
        case CHOIX_PROJET:
            page_ouvrir("sound_projet");
            break;
        case CHOIX_PRISE:
            page_ouvrir("sound_type");      // d'abord, ce qu'on va enregistrer
            break;
    }
}

static void viser(int f)
{
    focus = f;
    dire();
}

static void tache(void)
{
    hasard_suivant(&graine);
    apercu_tache();
}

static void dessiner(void)
{
    if (k_zone(K_CLE(0), 1))
    {
        k_effacer(MARGE, 28, LARGE, 13);
        k_texte(MARGE, 31, F_CAP, K_SECOND, "START FROM");
    }
    for (int i = 0; i < NB_CHOIX; i++)
    {
        int y = LIGNE_Y + i * LIGNE_PAS;
        bool vise = i == focus;
        k_cible(CIBLE_LIGNE, i, MARGE, y, LARGE, LIGNE_H);
        if (!k_zone(K_CLE(1 + i), sig(sig(2, (uint32_t)i), (uint32_t)vise)))
            continue;
        k_effacer(MARGE, y, LARGE, LIGNE_H + 1);
        k_texte(MARGE + 8, y + 4, F_FORTE, vise ? K_BLANC : K_TEXTE, CHOIX[i].nom);
        k_texte(MARGE + 8, y + 17, F_PETITE, K_SECOND, CHOIX[i].quoi);
        if (vise)
            d_cadre(MARGE, y, LARGE, LIGNE_H, 2, K_BLANC);
        else
            k_filet(MARGE, y + LIGNE_H, LARGE);
    }
}

static void toucher(const stylet_t *s)
{
    if (s->genre != CIBLE_LIGNE)
        return;
    if (s->phase == STYLET_POSE)
        viser(s->id);
    if (k_appui(s, CIBLE_LIGNE, s->id))
        agir(s->id);
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)tenues;
    (void)lachees;
    if ((appuyees & KEY_UP) && focus > 0)
        viser(focus - 1);
    else if ((appuyees & KEY_DOWN) && focus + 1 < NB_CHOIX)
        viser(focus + 1);
    if (appuyees & KEY_A)
        agir(focus);
    return KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN | KEY_A;
}

static const page_t PAGE_ =
{
    .nom = "sound_new",
    .lieu = LIEU_SOUND,
    .rang = 3,
    .rail = "NEW",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "portrait",
    .quoi = { "Start from a blank,", "a random roll, a project", "or the microphone." },
    .ouvrir = dire,
    .fermer = apercu_fin,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
