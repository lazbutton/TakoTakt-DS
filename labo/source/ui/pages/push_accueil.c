// TakoTakt Lab : la page push_accueil (fiche L17).
//
// Planche : Push-Off. Rien n'est poussé : ce que PUSH fait, et les six modules
// éteints en bas (cinq sur la planche : GRAIN est venu avec le sampler). En toucher un l'allume et ouvre sa page ; aux touches, ← →
// choisit (un cadre paraît) et A allume. Un son déjà poussé ne passe pas par
// ici : la page laisse sa place à celle de son premier module allumé.

#include <nds.h>

#include "ui/pages.h"

static const char *const MODULES[NB_MODULES_PUSH] = { "STACK", "MOTION", "CHORUS", "SPACE", "TONE", "GRAIN" };

// Six boutons sur la largeur utile, chacun à la largeur de son mot plus une
// part égale du reste (à largeurs égales, MOTION et CHORUS se toucheraient).
#define BOUTON_Y 128
#define BOUTON_H 30
#define PASTILLE_L 28
static int bouton_x[NB_MODULES_PUSH], bouton_l[NB_MODULES_PUSH];

// Celui que tient la croix, −1 tant qu'elle n'a pas servi.
static int choisi;

static void placer(void)
{
    int mot[NB_MODULES_PUSH], somme = 0;
    for (int i = 0; i < NB_MODULES_PUSH; i++)
        somme += mot[i] = k_largeur(F_CAP, MODULES[i]);
    int reste = (LARGE - somme) / NB_MODULES_PUSH, x = MARGE + (LARGE - somme - reste * NB_MODULES_PUSH) / 2;
    for (int i = 0; i < NB_MODULES_PUSH; i++)
    {
        bouton_x[i] = x;
        bouton_l[i] = mot[i] + reste;
        x += bouton_l[i];
    }
}

static void allumer(int module)
{
    son_regler(reglage_inter(module), 1);
    module_ouvrir(MODULE_STACK + module);
}

static void ouvrir(void)
{
    choisi = -1;
    placer();
    for (int i = 0; i < NB_MODULES_PUSH; i++)
    {
        if (son_pousse(son(), i))
        {
            module_ouvrir(MODULE_STACK + i);
            return;
        }
    }
    // Une prise que rien ne pousse est déjà un sample : TakoTakt DS la lit.
    if (son()->source == SOURCE_PRISE)
        haut_dire("FORM", "Sample", "", "A take, as it is.", "Plays through the", "synth of TakoTakt DS.", -1);
    else
        haut_dire("FORM", "Patch", "", "40 settings, 64 bytes.", "Plays live in", "TakoTakt DS.", -1);
}

static void dessiner(void)
{
    bool prise = son()->source == SOURCE_PRISE;
    if (k_zone(K_CLE(1), sig(0x4F464621u, prise)))
    {
        k_effacer(0, PAGE_Y, LARGEUR, BOUTON_Y - PAGE_Y);
        k_texte(MARGE, 34, F_TITRE, K_BLANC, "Nothing is pushed.");
        k_texte(MARGE, 56, F_TEXTE, K_SECOND,
                prise ? "This sound is a take: TakoTakt DS plays" : "This sound is a patch: TakoTakt DS plays");
        k_texte(MARGE, 69, F_TEXTE, K_SECOND, prise ? "it as a sample, through the synth." : "it live, setting by setting.");
        k_texte(MARGE, 90, F_TEXTE, K_SECOND, "Turn a module on and the Lab renders the");
        k_texte(MARGE, 103, F_TEXTE, K_SECOND, prise ? "take again, pushed: a new sample." : "sound instead: it becomes a sample.");
    }
    for (int i = 0; i < NB_MODULES_PUSH; i++)
    {
        int x = bouton_x[i], l = bouton_l[i];
        const stylet_t *s = k_stylet();
        bool enfonce = k_tenu(CIBLE_INTER, i) && s->dedans, cadre = choisi == i;
        k_cible(CIBLE_INTER, i, x, BOUTON_Y, l, BOUTON_H);
        if (!k_zone(K_CLE(2 + i), sig(sig(0x424F5554u, (uint32_t)i), (uint32_t)(enfonce * 2 + cadre))))
            continue;
        k_effacer(x, BOUTON_Y, l, BOUTON_H);
        k_texte_centre(x, BOUTON_Y + 4, l, F_CAP, enfonce || cadre ? K_BLANC : K_SECOND, MODULES[i]);
        d_cadre(x + (l - PASTILLE_L) / 2, BOUTON_Y + 15, PASTILLE_L, 11, 5, enfonce ? K_BLANC : K_MARQUE);
        if (cadre)
            d_cadre(x, BOUTON_Y, l, BOUTON_H, 2, K_BLANC);
    }
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_INTER && s->id >= 0 && s->id < NB_MODULES_PUSH && k_appui(s, CIBLE_INTER, s->id))
        allumer(s->id);
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)tenues;
    (void)lachees;
    if (appuyees & KEY_RIGHT)
        choisi = choisi < 0 ? 0 : (choisi + 1) % NB_MODULES_PUSH;
    else if (appuyees & KEY_LEFT)
        choisi = choisi < 0 ? NB_MODULES_PUSH - 1 : (choisi + NB_MODULES_PUSH - 1) % NB_MODULES_PUSH;
    if (appuyees & KEY_A)
    {
        // Le premier A montre où l'on est ; le suivant allume.
        if (choisi < 0)
            choisi = 0;
        else
            allumer(choisi);
    }
    return KEY_LEFT | KEY_RIGHT | KEY_A;
}

static const page_t PAGE_ =
{
    .nom = "push_accueil",
    .lieu = LIEU_PUSH,
    .rang = RANG_AUCUN,
    .rail = NULL,
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "onde",
    .quoi = { "Six modules that push", "the sound further than", "TakoTakt DS can." },
    .ouvrir = ouvrir,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
