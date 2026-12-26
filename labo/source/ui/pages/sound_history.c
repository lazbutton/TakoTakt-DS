// TakoTakt Lab : la page sound_history (fiche L15), et la question avant de
// perdre des changements.
//
// Planches : Sound-History, Sound-Unsaved. Une ligne par geste, du plus récent
// au plus ancien ; la toucher remet le son d'avant ce geste (modele/historique.h).
// Le point plein dit où l'on est. Cinq lignes à la fois : le stylet qui glisse
// fait défiler, la croix aussi.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "modele/historique.h"
#include "ui/pages.h"

#define LISTE_Y 42
#define LIGNE_PAS 23
#define LIGNE_H 22
#define RANGEES 5
#define LISTE_H (RANGEES * LIGNE_PAS - 1)
#define GLISSE_MIN 6            // en deçà, le stylet a touché la ligne

static struct
{
    int haut;                   // la première ligne à l'écran
    int focus;                  // celle que tient la croix
    int haut_pose;              // au posé du stylet
    bool glisse;
    // Les textes des lignes à l'écran, refaits quand l'historique ou le haut change.
    uint32_t version;
    int haut_ecrit;
    char quoi[RANGEES][HISTORIQUE_TEXTE];
    const char *ou[RANGEES];
} L;

static void cadrer(void)
{
    int n = historique_nb_lignes(), dernier = n > RANGEES ? n - RANGEES : 0;
    L.focus = borner(L.focus, 0, n - 1);
    L.haut = borner(L.haut, 0, dernier);
}

static void suivre_focus(void)
{
    L.haut = borner(L.haut, L.focus - RANGEES + 1, L.focus);
    cadrer();
}

static void ecrire(void)
{
    if (L.version == historique_version() && L.haut_ecrit == L.haut)
        return;
    L.version = historique_version();
    L.haut_ecrit = L.haut;
    for (int r = 0; r < RANGEES; r++)
        historique_ligne(L.haut + r, L.quoi[r], &L.ou[r]);
}

// En haut : où mène la ligne que tient la croix ; sur celle où l'on est, ce qui
// sépare du départ.
static void dire(void)
{
    char texte[HISTORIQUE_TEXTE];
    bool la = L.focus == historique_ici() && L.focus == 0;
    if (la)
    {
        int n = historique_changements();
        if (n)
            snprintf(texte, sizeof(texte), "%d change%s", n, n > 1 ? "s" : "");
        else
            strcpy(texte, "As loaded");
    }
    else
    {
        historique_vers(L.focus, texte);
    }
    haut_dire(la ? "NOW" : "GO BACK TO", texte, "", "Touch a line: the sound", "goes back to that", "moment.", -1);
}

static void ouvrir(void)
{
    L.focus = historique_ici();
    suivre_focus();
    L.haut_ecrit = -1;
    ecrire();
    dire();
}

static void tache(void)
{
    cadrer();
    ecrire();
    dire();
}

static void dessiner(void)
{
    if (k_zone(K_CLE(1), 1))
    {
        k_effacer(MARGE, PAGE_Y, LARGE, LISTE_Y - PAGE_Y);
        k_texte(MARGE, 31, F_CAP, K_SECOND, "NEWEST FIRST");
        k_texte_droite(MARGE + LARGE, 31, F_CAP, K_SECOND, "X HELD: THE START");
    }
    int n = historique_nb_lignes(), ici = historique_ici();
    for (int r = 0; r < RANGEES && L.haut + r < n; r++)
        k_ligne(r, MARGE, LISTE_Y + r * LIGNE_PAS, LARGE, LIGNE_H, L.quoi[r], NULL, L.ou[r],
                L.haut + r == ici ? MARQUE_PLEINE : MARQUE_AUCUNE, L.haut + r == L.focus);
    // Où l'on est dans la liste, quand elle ne tient pas.
    if (n > RANGEES)
    {
        int h = LISTE_H * RANGEES / n, y = (LISTE_H - h) * L.haut / (n - RANGEES);
        if (k_zone(K_CLE(2), sig(sig(1, (uint32_t)h), (uint32_t)y)))
        {
            k_effacer(251, LISTE_Y, 2, LISTE_H);
            d_rect(251, LISTE_Y, 2, LISTE_H, K_FILET);
            d_rect(251, LISTE_Y + y, 2, h, K_SECOND);
        }
    }
}

static void revenir(void)
{
    if (L.focus != historique_ici())
        historique_revenir(L.focus);
}

static void toucher(const stylet_t *s)
{
    if (s->phase == STYLET_POSE)
    {
        L.haut_pose = L.haut;
        L.glisse = false;
        if (s->genre == CIBLE_LIGNE)
            L.focus = L.haut + s->id;
        cadrer();
        return;
    }
    int d = s->y0 - s->y;
    if (d >= GLISSE_MIN || d <= -GLISSE_MIN)
        L.glisse = true;
    if (L.glisse)
    {
        // Vers le haut : les plus anciennes montent.
        L.haut = L.haut_pose + (d + (d < 0 ? -LIGNE_PAS / 2 : LIGNE_PAS / 2)) / LIGNE_PAS;
        cadrer();
        return;
    }
    if (s->genre == CIBLE_LIGNE && k_appui(s, CIBLE_LIGNE, s->id))
        revenir();
}

static uint32_t touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)tenues;
    (void)lachees;
    int pas = appuyees & KEY_DOWN ? 1 : appuyees & KEY_UP ? -1 : appuyees & KEY_RIGHT ? RANGEES : appuyees & KEY_LEFT ? -RANGEES : 0;
    if (pas)
    {
        L.focus += pas;
        cadrer();
        suivre_focus();
    }
    if (appuyees & KEY_A)
        revenir();
    return KEY_A | KEY_UP | KEY_DOWN | KEY_LEFT | KEY_RIGHT;
}

// La question avant de perdre des changements

static void (*suite_attendue)(void);
static char quoi_attendu[40];

// SAVE FIRST : ce qui reste à faire une fois le son enregistré.
static struct
{
    void (*suite)(void);
    char quoi[40];
    const page_t *page;     // celle qui le demandait
} attente;

const char *sound_attente(void)
{
    return attente.suite ? attente.quoi : NULL;
}

void sound_abandonner(void)
{
    attente.suite = NULL;
}

void sound_reprendre(void)
{
    if (!attente.suite)
        return;
    const page_t *ici = page(), *de = attente.page;
    char quoi[40];
    memcpy(quoi, attente.quoi, sizeof(quoi));
    // Par la question, encore : enregistré, il n'y a plus rien à perdre ; sinon elle se repose.
    sound_perdre(quoi, attente.suite);
    if (!feuille_ouverte() && page() == ici && de)
        page_ouvrir(de->nom);
}

static void repondre(bool oui)
{
    void (*suite)(void) = suite_attendue;
    suite_attendue = NULL;
    haut_rendre();
    if (oui)
    {
        attente.suite = suite;
        attente.page = page();
        memcpy(attente.quoi, quoi_attendu, sizeof(attente.quoi));
        export_enregistrer();
        return;
    }
    // La feuille prend B pour « non ». Mais B revient en arrière, partout dans le
    // Lab : il ne doit rien perdre. Seul DROP laisse tomber.
    if (keysDown() & KEY_B)
        return;
    if (suite)
        suite();
}

void sound_perdre(const char *quoi, void (*suite)(void))
{
    char noms[40];
    sound_abandonner();
    // La colonne de droite, à côté de « NOT SAVED ».
    int n = historique_a_perdre(noms, sizeof(noms), 33);
    if (n == 0)
    {
        if (suite)
            suite();
        return;
    }
    suite_attendue = suite;
    snprintf(quoi_attendu, sizeof(quoi_attendu), "%s", quoi ? quoi : "");
    char sur[48], titre[48], combien[24];
    snprintf(sur, sizeof(sur), "BEFORE %s", quoi ? quoi : "THIS");
    snprintf(titre, sizeof(titre), "%s has changes.", son()->nom);
    if (k_largeur(F_TITRE, titre) > LARGE)
        strcpy(titre, "This sound has changes.");       // un nom trop long : il est écrit en haut
    snprintf(combien, sizeof(combien), "%d change%s", n, n > 1 ? "s" : "");
    haut_garder();
    haut_vue("spectre");
    haut_dire("NOT SAVED", combien, "", noms, "See HISTORY.", "", -1);
    feuille_ouvrir(&(feuille_t){
        .sur = sur,
        .titre = titre,
        .lignes = { "Save them first?", "Dropped changes do not come back:", "HISTORY starts again with the new sound." },
        .non = "DROP",
        .oui = "SAVE FIRST",
        .reponse = repondre,
    });
}

static const page_t PAGE_ =
{
    .nom = "sound_history",
    .lieu = LIEU_SOUND,
    .rang = 2,
    .rail = "HISTORY",
    .source = POUR_TOUTES,
    .module = MODULE_AUCUN,
    .vue = "spectre",
    .quoi = { "Every change you made.", "Touch one: back", "to before it." },
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
    .toucher = toucher,
    .touches = touches,
};
PAGE(PAGE_)
