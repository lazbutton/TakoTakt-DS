// Les zones, les signatures, la palette et l'envoi : voir dessin.h.

#include <nds.h>

#include "../../../source/coeur/commun.h"
#include "../outils/outils.h"
#include "dessin.h"

static int ecran;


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
//
// Une page demande toujours les mêmes zones dans le même ordre : la place d'une zone est son rang, rien à chercher. Une clé qui n'est pas
// celle attendue, une zone de plus ou de moins : l'étage a changé de contenu. Le reste de son passage ne dessine plus rien (il serait
// effacé), puis l'étage se vide et tout son contenu se redessine, une seule fois.
#define NB_ZONES 192
#define MILIEU_ZONES 144                // celles de l'étage du milieu ; vingt-quatre pour chacun des deux autres
static struct
{
    uint32_t cle, sig;
} zones[2][NB_ZONES];
static struct
{
    int16_t nb, rang;                   // ses zones, et celles déjà demandées dans ce passage
    uint8_t y0, y1, y0_vu, y1_vu;       // ses rangées : au dernier passage, dans celui-ci (y1 = 0 : pas demandé)
    bool frais, perdu;
} etages[2][3];
static int etage_ici;
static bool a_perdre[2], neuf;

void zones_debut(void)
{
    for (int k = 0; k < 3; k++)
    {
        etages[ecran][k].rang = 0;
        etages[ecran][k].y1_vu = 0;
        etages[ecran][k].frais = etages[ecran][k].nb == 0;
        etages[ecran][k].perdu = false;
    }
    etages[ecran][1].perdu = a_perdre[ecran] && etages[ecran][1].nb;
    a_perdre[ecran] = false;
    etage_ici = 1;
}

void etage(int k, int y0, int y1)
{
    etage_ici = k;
    etages[ecran][k].y0_vu = (uint8_t)y0;
    etages[ecran][k].y1_vu = (uint8_t)y1;
}

void zones_perdre(int e)
{
    a_perdre[e] = true;
}

// Vide un étage : ses rangées en noir, ses zones oubliées.
static void etage_oublier(int k)
{
    const int y0 = etages[ecran][k].y0, y1 = etages[ecran][k].y1;
    etages[ecran][k].nb = 0;
    neuf = true;
    if (y1 <= y0)
        return;
    if (k == 1)
        croix_cadres[ecran] = 0;
    memset(&ecran_image[ecran][y0][0], d_fond(), (size_t)(y1 - y0) * LARGEUR);
    salir(y0, y1 - 1);
}

void zones_oublier_milieu(int e)
{
    const int ancien = ecran;
    dessin_ecran(e);
    etage_oublier(1);
    dessin_ecran(ancien);
}

bool zones_changees(void)
{
    if (!etages[ecran][1].y1_vu && etages[ecran][1].rang)       // aucun étage : l'écran entier
        etages[ecran][1].y1_vu = HAUTEUR;
    bool change = false, places = false;
    for (int k = 0; k < 3; k++)
    {
        const bool vide = etages[ecran][k].nb == 0 && etages[ecran][k].frais;
        places |= !vide && !etages[ecran][k].frais && (etages[ecran][k].y0 != etages[ecran][k].y0_vu || etages[ecran][k].y1 != etages[ecran][k].y1_vu);
    }
    if (places)
    {   // les étages ne se partagent plus l'écran de la même façon : tout est à refaire
        zones_oublier(ecran);
        change = true;
    }
    for (int k = 0; k < 3; k++)
    {
        if (!places && (etages[ecran][k].perdu || etages[ecran][k].rang < etages[ecran][k].nb))
        {
            etage_oublier(k);
            change = true;
        }
        etages[ecran][k].y0 = etages[ecran][k].y0_vu;
        etages[ecran][k].y1 = etages[ecran][k].y1_vu;
    }
    return change;
}

bool zone(uint32_t cle, uint32_t signature)
{
    static const uint8_t DEBUT[3] = { 0, 24, 24 + MILIEU_ZONES }, PLACE[3] = { 24, MILIEU_ZONES, 24 };
    const int k = etage_ici, i = etages[ecran][k].rang++;
    if (etages[ecran][k].perdu)
        return false;
    if (i < PLACE[k])
    {
        const int z = DEBUT[k] + i;
        if (i < etages[ecran][k].nb)
        {
            if (zones[ecran][z].cle != cle)
            {
                etages[ecran][k].perdu = true;
                return false;
            }
            if (zones[ecran][z].sig == signature)
                return false;
        }
        else if (!etages[ecran][k].frais)
        {
            etages[ecran][k].perdu = true;
            return false;
        }
        else
            etages[ecran][k].nb++;
        zones[ecran][z].cle = cle;
        zones[ecran][z].sig = signature;
    }
    // Avant chaque zone à redessiner : un écran entier à refaire ne doit pas
    // laisser le tampon du son se vider.
    if (dessin_pause)
        dessin_pause();
    return true;
}

bool zones_neuves(void)
{
    const bool oui = neuf;
    neuf = false;
    return oui;
}

void zones_oublier(int e)
{
    for (int k = 0; k < 3; k++)
        etages[e][k].nb = 0;
    neuf = true;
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
