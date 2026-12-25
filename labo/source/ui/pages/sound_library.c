// TakoTakt Lab : la page sound_library (fiche L14).
//
// Planche : Main. Les 65 sons d'usine en sept familles, sur deux colonnes :
// en toucher un le charge (après la question s'il y a des changements) et le
// fait sonner ; Y le rejoue (au socle). La croix va d'un son à l'autre, et
// d'une famille à l'autre au bout d'une rangée ; A charge. La liste se fait
// glisser du stylet.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "ui/pages.h"
#include "ui/pages/sound_commun.h"

#define VISIBLES 4              // les rangées à l'écran
#define LIGNE_Y 52
#define LIGNE_PAS 26
#define LIGNE_L 118
#define LIGNE_H 24
#define SEUIL 8                 // le stylet a glissé : ce n'est plus un appui
#define CRAN 20                 // une rangée tous les tant de pixels

static struct
{
    int famille, focus, haut;       // le son que tient la croix (dans sa famille), la première rangée
    int haut_pose;
    bool glisse;
    char vu[NOM_MAX];               // le nom que dit l'écran du haut
} U;

static int rangees(void)
{
    return (usine_nb(U.famille) + 1) / 2;
}

static int haut_max(void)
{
    return rangees() > VISIBLES ? rangees() - VISIBLES : 0;
}

// La rangée de la croix reste à l'écran.
static void montrer_focus(void)
{
    int r = U.focus / 2;
    if (r < U.haut)
        U.haut = r;
    else if (r >= U.haut + VISIBLES)
        U.haut = r - VISIBLES + 1;
    U.haut = U.haut > haut_max() ? haut_max() : U.haut;
}

// Le stylet a fait défiler : la croix suit, dans ce qu'on voit.
static void focus_suivre(void)
{
    int r = U.focus / 2, colonne = U.focus % 2;
    r = r < U.haut ? U.haut : r >= U.haut + VISIBLES ? U.haut + VISIBLES - 1 : r;
    U.focus = r * 2 + colonne;
    if (U.focus >= usine_nb(U.famille))
        U.focus = usine_nb(U.famille) - 1;
}

static void dire(void)
{
    strcpy(U.vu, son()->nom);
    haut_dire("LOADED", son()->nom, "", "Touch a sound: it loads", "and plays. Y: once more.", "", -1);
}

static void famille_choisir(int f, int focus)
{
    U.famille = (f + NB_FAMILLES_USINE) % NB_FAMILLES_USINE;
    int n = usine_nb(U.famille);
    U.focus = focus < 0 ? 0 : focus >= n ? n - 1 : focus;
    U.haut = 0;
    montrer_focus();
}

static void charger(int prereglage)
{
    son_t s;
    char nom[NOM_MAX], quoi[NOM_MAX + 12], ligne[NOM_MAX + 8];
    son_usine(&s, prereglage);
    en_capitales(nom, sizeof(nom), s.nom);
    snprintf(quoi, sizeof(quoi), "LOADING %s", nom);
    snprintf(ligne, sizeof(ligne), "%s loaded", s.nom);
    charger_demande(&s, quoi, ligne);
}

static void ouvrir(void)
{
    // Sur le son chargé, s'il est d'usine.
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        if (!strcmp(PREREGLAGES[i].nom, son()->nom))
        {
            int f = usine_famille(i);
            famille_choisir(f, i - usine_debut(f));
            break;
        }
    }
    dire();
}

static void tache(void)
{
    apercu_tache();
    if (!feuille_ouverte() && strcmp(U.vu, son()->nom))
        dire();
}

static void dessiner(void)
{
    static const uint8_t LARGEURS[NB_FAMILLES_USINE] = { 32, 32, 32, 40, 38, 36, 30 };
    for (int f = 0, x = MARGE; f < NB_FAMILLES_USINE; x += LARGEURS[f], f++)
        k_onglet(f, x, 26, LARGEURS[f], 22, FAMILLES_USINE[f], f == U.famille);

    // La surface sous la liste : on la fait glisser, même entre les rangées.
    k_cible(CIBLE_SURFACE, 0, MARGE, LIGNE_Y, LARGE, VISIBLES * LIGNE_PAS);
    int debut = usine_debut(U.famille), n = usine_nb(U.famille);
    for (int k = 0; k < VISIBLES * 2; k++)
    {
        int i = U.haut * 2 + k;
        if (i >= n)
            break;
        const char *nom = PREREGLAGES[debut + i].nom;
        k_ligne(k, k % 2 ? 130 : 8, LIGNE_Y + k / 2 * LIGNE_PAS, LIGNE_L, LIGNE_H, nom, NULL, NULL,
                !strcmp(nom, son()->nom) ? MARQUE_PLEINE : MARQUE_AUCUNE, i == U.focus);
    }

    // La barre de défilement, quand il y a plus de rangées qu'à l'écran.
    int r = rangees(), hauteur = VISIBLES * LIGNE_PAS;
    if (k_zone(K_CLE(1), sig(sig(1, (uint32_t)r), (uint32_t)U.haut)))
    {
        k_effacer(250, LIGNE_Y, 2, hauteur);
        if (r > VISIBLES)
        {
            d_rect(250, LIGNE_Y, 2, hauteur, K_FILET);
            d_rect(250, LIGNE_Y + hauteur * U.haut / r, 2, hauteur * VISIBLES / r, K_SECOND);
        }
    }
}

static void toucher(const stylet_t *s)
{
    if (s->genre == CIBLE_ONGLET)
    {
        if (k_appui(s, CIBLE_ONGLET, s->id))
            famille_choisir(s->id, 0);
        return;
    }
    if (s->genre != CIBLE_LIGNE && s->genre != CIBLE_SURFACE)
        return;
    if (s->phase == STYLET_POSE)
    {
        U.haut_pose = U.haut;
        U.glisse = false;
        if (s->genre == CIBLE_LIGNE)
            U.focus = U.haut * 2 + s->id;
    }
    int d = s->y - s->y0;
    if (d >= SEUIL || d <= -SEUIL)
        U.glisse = true;
    if (U.glisse)
    {
        int haut = U.haut_pose - d / CRAN;
        U.haut = haut < 0 ? 0 : haut > haut_max() ? haut_max() : haut;
        focus_suivre();
    }
    else if (s->genre == CIBLE_LIGNE && k_appui(s, CIBLE_LIGNE, s->id))
    {
        charger(usine_debut(U.famille) + U.haut * 2 + s->id);
    }
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)tenues;
    (void)lachees;
    int n = usine_nb(U.famille), i = U.focus, colonne = i % 2;
    if (appuyees & KEY_RIGHT)
    {
        // Au bout d'une rangée : la famille d'après, à la même hauteur.
        if (!colonne && i + 1 < n)
            U.focus = i + 1;
        else
            famille_choisir(U.famille + 1, i / 2 * 2);
    }
    else if (appuyees & KEY_LEFT)
    {
        if (colonne)
            U.focus = i - 1;
        else
            famille_choisir(U.famille - 1, i / 2 * 2 + 1);
    }
    else if (appuyees & KEY_UP)
    {
        U.focus = i >= 2 ? i - 2 : i;
    }
    else if (appuyees & KEY_DOWN)
    {
        if (i + 2 < n)
            U.focus = i + 2;
        else if (i / 2 < rangees() - 1)
            U.focus = n - 1;        // la dernière rangée n'a qu'un son
    }
    montrer_focus();
    if (appuyees & KEY_A)
        charger(usine_debut(U.famille) + U.focus);
    return KEY_LEFT | KEY_RIGHT | KEY_UP | KEY_DOWN | KEY_A;
}

static const page_t PAGE_ =
{
    .nom = "sound_library",
    .lieu = LIEU_SOUND,
    .rang = 0,
    .rail = "LIBRARY",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "portrait",
    .quoi = { "The factory sounds,", "in seven families.", "Touch: it plays." },
    .ouvrir = ouvrir,
    .fermer = apercu_fin,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
