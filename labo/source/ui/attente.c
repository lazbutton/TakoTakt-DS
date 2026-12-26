// TakoTakt Lab : un mot à l'écran avant ce qui le fige (attente.h).

#include <stddef.h>

#include "ui/attente.h"
#include "ui/pages.h"

#define IMAGES_AVANT 3
#define CLE(z) (0x41540000u + (z))

static const char *le_mot = "";
static void (*a_faire)(void);
static int images;

void attente_demander(const char *mot, void (*faire)(void))
{
    le_mot = mot;
    a_faire = faire;
    images = 0;
}

bool attente_en_cours(void)
{
    return a_faire != NULL;
}

void attente_oublier(void)
{
    a_faire = NULL;
}

void attente_tache(void)
{
    if (!a_faire || ++images < IMAGES_AVANT)
        return;
    void (*faire)(void) = a_faire;
    a_faire = NULL;
    faire();
}

void attente_dessiner(const char *titre)
{
    if (!k_zone(CLE(1), sig_texte(sig_texte(1, le_mot), titre)))
        return;
    k_effacer(0, PAGE_Y, LARGEUR, BARRE_Y - PAGE_Y);
    k_texte(MARGE, 31, F_CAP, K_SECOND, titre);
    k_texte(MARGE, 62, F_TITRE, K_BLANC, le_mot);
    k_texte(MARGE, 84, F_TEXTE, K_SECOND, "The screen stops while the card is read.");
}
