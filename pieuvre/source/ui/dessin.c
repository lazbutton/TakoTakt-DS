// Les zones, les signatures, la palette et l'envoi : voir dessin.h.

#include <nds.h>

#include "../../../source/coeur/commun.h"
#include "../outils/outils.h"
#include "dessin.h"

static int ecran;

#define NB_ZONES 192
static struct
{
    uint32_t cle, sig;
} zones[2][NB_ZONES];
static int nb_zones[2];
static uint32_t empreinte[2], empreinte_prec[2];   // les clés vues pendant un passage
static bool frais[2];

const palette_t PAL =
{
    .eteint = OCTET(10, ENCRE), .accent = OCTET(31, ACCENT), .ok = OCTET(31, ENCRE), .attente = OCTET(31, AMBRE), .alerte = OCTET(31, AMBRE),
    .piste = { OCTET(31, ROSE), OCTET(31, BLEU), OCTET(31, MENTHE), OCTET(31, LILAS), OCTET(31, AQUA) },
};
static int palette_n;

void palette_choisir(int n)
{
    palette_n = n < 0 || n >= NB_PALETTES ? PALETTE_ROSE : n;
    ecrans_accent(palette_n);
}

int palette_choisie(void)
{
    return palette_n;
}

couleur_t palette_accent(int n)
{
    static const uint8_t T[NB_PALETTES] = { ROSE, LILAS, MENTHE, AMBRE };
    return OCTET(31, T[n < 0 || n >= NB_PALETTES ? 0 : n]);
}

void dessin_init(void)
{
    ecrans_init();
    lcdMainOnTop();
    dessin_ecran(HAUT);
}

void dessin_envoyer(void)
{
    ecrans_envoyer();
}

void dessin_ecran(int e)
{
    ecran = e;
}

// Zones

void zones_debut(void)
{
    empreinte[ecran] = 0x811C9DC5u;
    frais[ecran] = nb_zones[ecran] == 0;
}

bool zones_changees(void)
{
    bool change = empreinte[ecran] != empreinte_prec[ecran] && !frais[ecran];
    empreinte_prec[ecran] = empreinte[ecran];
    return change;
}


static bool a_redessiner(uint32_t cle, uint32_t signature)
{
    for (int i = 0; i < nb_zones[ecran]; i++)
    {
        if (zones[ecran][i].cle == cle)
        {
            if (zones[ecran][i].sig == signature)
                return false;
            zones[ecran][i].sig = signature;
            return true;
        }
    }
    if (nb_zones[ecran] < NB_ZONES)
    {
        zones[ecran][nb_zones[ecran]].cle = cle;
        zones[ecran][nb_zones[ecran]].sig = signature;
        nb_zones[ecran]++;
    }
    return true;
}

bool zone(uint32_t cle, uint32_t signature)
{
    empreinte[ecran] = sig(empreinte[ecran], cle);
    if (!a_redessiner(cle, signature))
        return false;
    // Avant chaque zone à redessiner : un écran entier à refaire ne doit pas
    // laisser le tampon du son se vider.
    if (dessin_pause)
        dessin_pause();
    return true;
}

void zones_oublier(int e)
{
    nb_zones[e] = 0;
    croix_cadres[e] = 0;
    const vue_t V = vue_interface(e);
    vider_vue(&V);
}

uint32_t sig_texte(uint32_t h, const char *t)
{
    while (*t)
        h = sig(h, (unsigned char)*t++);
    return h;
}
