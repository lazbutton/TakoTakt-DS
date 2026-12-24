// TakoTakt Lab : la vue « champ » de l'écran du haut (fiche L13).
//
// La gauche contre la droite, un point toutes les quatre trames : en hauteur
// ce qu'elles ont de commun, en travers ce qui les sépare. Un son mono est un
// trait droit, debout ; à gauche seulement, la diagonale qui finit à L ; à
// droite seulement, celle qui finit à R. « WIDTH » mesure le nuage : son
// petit axe sur son grand (0 % : un trait, où qu'il penche ; 100 % : rond, ou
// plus large que haut).

#include <stdio.h>
#include <string.h>

#include "moteur/moteur.h"
#include "ui/vues/mesure.h"

#define POINTS (ECOUTE_TRAMES / 4)
#define MILIEU_X 120
#define MILIEU_Y 44
#define DEMI 42
#define BANDE VUE_BANDE
#define BANDES (VUE_COLONNES / BANDE)
#define ENTENDU 32

static struct
{
    // Les points, rangés par bande : ceux de la bande b, de debut[b] à debut[b + 1].
    uint8_t x[POINTS], y[POINTS];
    int16_t debut[BANDES + 1];
    vue_bornes_t bornes;
    uint32_t signature[BANDES];
    int crete;
    int largeur;                // en %, −1 : rien à dire
    uint64_t ecc, emm;          // l'énergie des deux axes, lissée, et leur produit
    int64_t ecm;
    int images, attente;
} C;

static void ouvrir(void)
{
    memset(&C, 0, sizeof(C));
    C.largeur = -1;
    C.images = VUE_CADENCE - 1;
}

static int mesurer_largeur(void)
{
    // Les deux axes du nuage : les racines de l'équation de ses énergies.
    int64_t somme = (int64_t)(C.ecc + C.emm), ecart = (int64_t)C.emm - (int64_t)C.ecc;
    if (somme < 1)
        return -1;
    if (ecart < -(somme >> 5))
        return 100;             // plus large que haut : la gauche et la droite s'opposent
    int zeros = 0;
    while (somme >> zeros >= 1 << 28)
        zeros++;
    int64_t e = ecart >> zeros, m = 2 * (C.ecm >> zeros), s = somme >> zeros;
    int64_t r = (int64_t)racine((uint64_t)(e * e + m * m));
    int64_t petit = s > r ? s - r : 0, grand = s + r;
    return (int)racine((uint64_t)(petit * 10000 / (grand ? grand : 1)));
}

static int bande_de(int x)
{
    return (x * 2731) >> 16;    // x / 24, jusqu'à 239
}

// Ce que chaque bande contient.
static void borner_bandes(void)
{
    vue_bornes_debut(&C.bornes);
    for (int b = 0; b < BANDES; b++)
    {
        uint32_t g = 12;
        for (int i = C.debut[b]; i < C.debut[b + 1]; i++)
        {
            g = sig(g, (uint32_t)C.x[i] << 8 | C.y[i]);
            vue_bornes(&C.bornes, b, C.y[i], C.y[i]);
        }
        C.signature[b] = g;
    }
}

int champ_largeur(void)         // pour l'essai (essais/vues.c)
{
    return C.largeur;
}

static void tache(void)
{
    if (++C.images < VUE_CADENCE)
        return;
    C.images = 0;
    int fin;
    const int16_t *e = labo_ecoute(&fin);
    uint32_t ecc = 0, emm = 0;
    int32_t ecm = 0;
    int crete = 0;
    static int16_t cote[POINTS], milieu[POINTS];
    for (int i = 0; i < POINTS; i++)
    {
        int g = e[8 * i], d = e[8 * i + 1];
        int m = (g + d) >> 1, c = (g - d) >> 1;
        cote[i] = (int16_t)c;
        milieu[i] = (int16_t)m;
        ecc += (uint32_t)(c * c) >> 9;
        emm += (uint32_t)(m * m) >> 9;
        ecm += (c * m) / 512;
        m = m < 0 ? -m : m;
        c = c < 0 ? -c : c;
        m = c > m ? c : m;
        crete = m > crete ? m : crete;
    }
    if (crete < ENTENDU)
    {
        memset(C.debut, 0, sizeof(C.debut));
        borner_bandes();
        C.crete = 0;
        C.largeur = -1;
        C.ecc = C.emm = 0;
        C.ecm = 0;
        C.attente = 0;
        return;
    }
    C.crete = crete > C.crete ? crete : C.crete - (C.crete - crete) / 8;
    int echelle = (DEMI << 16) / C.crete;
    int16_t place[BANDES + 1] = { 0 };
    for (int i = 0; i < POINTS; i++)
    {
        cote[i] = (int16_t)(MILIEU_X + ((cote[i] * echelle + 32768) >> 16));
        milieu[i] = (int16_t)(MILIEU_Y - ((milieu[i] * echelle + 32768) >> 16));
        place[bande_de(cote[i]) + 1]++;
    }
    for (int b = 0; b < BANDES; b++)
        place[b + 1] = (int16_t)(place[b + 1] + place[b]);
    memcpy(C.debut, place, sizeof(place));
    for (int i = 0; i < POINTS; i++)
    {
        int k = place[bande_de(cote[i])]++;
        C.x[k] = (uint8_t)cote[i];
        C.y[k] = (uint8_t)milieu[i];
    }
    borner_bandes();
    // La largeur, sur une demi-seconde, écrite quatre fois par seconde.
    C.ecc += ((uint64_t)ecc << 8) - (C.ecc >> 3);
    C.emm += ((uint64_t)emm << 8) - (C.emm >> 3);
    C.ecm += (int64_t)ecm * 256 - (C.ecm >> 3);
    if (--C.attente <= 0)
    {
        C.attente = 4;
        C.largeur = mesurer_largeur();
    }
}

static void decor(int x0, int x1)
{
    for (int x = x0 > MILIEU_X - 44 ? x0 : MILIEU_X - 44; x < x1 && x < MILIEU_X + 44; x++)
    {
        vue_rect(x, MILIEU_Y - 1 - (x - MILIEU_X), 1, 1, K_FILET);
        vue_rect(x, MILIEU_Y + (x - MILIEU_X), 1, 1, K_FILET);
    }
    if (x0 < 60 && x1 > 52)
        k_texte(60, 112, F_CAP, K_SECOND, "L");
    if (x0 < 190 && x1 > 182)
        k_texte(190, 112, F_CAP, K_SECOND, "R");
}

static void dessiner(void)
{
    char droite[24] = "";
    if (C.largeur >= 0)
        snprintf(droite, sizeof(droite), "WIDTH %d %%", C.largeur);
    vue_titre("FIELD", droite);
    // Le décor une fois ; puis chaque bande en refait ce que ses points ont couvert.
    if (k_zone(K_CLE(20), 12))
        decor(0, VUE_COLONNES);
    for (int b = 0; b < BANDES; b++)
    {
        int x0 = b * BANDE;
        if (!vue_bande(b, C.signature[b], x0, x0 + BANDE, &C.bornes))
            continue;
        decor(x0, x0 + BANDE);
        for (int i = C.debut[b]; i < C.debut[b + 1]; i++)
            vue_rect(C.x[i], C.y[i], 1, 1, K_BLANC);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "champ",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
