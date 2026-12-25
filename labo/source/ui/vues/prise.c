// TakoTakt Lab : la vue « prise » de l'écran du haut (fiche L13).
//
// La prise au micro en 120 traits, un tous les deux pixels. Selon ce qui se
// passe : le micro qui écoute (les deux dernières secondes, qui défilent), la
// prise qui s'enregistre (sur toute sa longueur possible), la prise finie (ce
// qui est coupé en gris, une marque en haut et en bas où elle écrête), la
// prise devenue la source du son (START, END, le crochet de la boucle, la tête
// de lecture, et sous l'onde la part que REC montre de près).

#include <stdio.h>
#include <string.h>

#include "ds/micro.h"
#include "ui/vues/mesure.h"
#include "ui/vues/prise.h"

#define MILIEU 44
#define DEMI 40
#define PAS 2                   // colonnes par trait
#define BANDE 24                // 12 traits
#define TRAITS_IMAGE 6          // lus à chaque image : toute la prise en un tiers de seconde

_Static_assert(CAPTURE_BARRES * PAS == VUE_COLONNES, "un trait tous les deux pixels");

// La prise que les pages ont donnée.
static struct
{
    const int16_t *pcm;
    uint32_t nb;
    const prise_t *p;
    int32_t tete;
    uint32_t de_pres, a_pres;   // le zoom de REC ; a_pres 0 : aucun
    int lus;                    // les traits déjà mesurés
    uint8_t traits[PRISE_TRAITS];
    uint8_t ecretes[PRISE_TRAITS];
} P = { .tete = -1 };

void vue_prise_montrer(const int16_t *pcm, uint32_t nb, const prise_t *p)
{
    P.pcm = nb ? pcm : NULL;
    P.nb = nb;
    P.p = p;
    P.tete = -1;
    P.de_pres = P.a_pres = 0;
    P.lus = 0;
    memset(P.traits, 0, sizeof(P.traits));
    memset(P.ecretes, 0, sizeof(P.ecretes));
}

void vue_prise_tete(int32_t trame)
{
    P.tete = trame;
}

void vue_prise_fenetre(uint32_t de, uint32_t a)
{
    P.de_pres = de;
    P.a_pres = a;
}

bool vue_prise_mesurer(void)
{
    if (!P.pcm)
        return false;
    for (int k = 0; k < TRAITS_IMAGE && P.lus < PRISE_TRAITS; k++, P.lus++)
    {
        uint32_t de = (uint32_t)((uint64_t)P.nb * (unsigned)P.lus / PRISE_TRAITS);
        uint32_t a = (uint32_t)((uint64_t)P.nb * (unsigned)(P.lus + 1) / PRISE_TRAITS);
        if (a > de)
            prise_barres(P.pcm + de, a - de, &P.traits[P.lus], 1);
        P.ecretes[P.lus] = P.p && prise_ecretees(P.p, de, a) > 0;
    }
    return P.lus < PRISE_TRAITS;
}

const uint8_t *vue_prise_traits(void)
{
    return P.pcm ? P.traits : NULL;
}

// Ce qui se dessine
static struct
{
    uint8_t v[PRISE_TRAITS];    // la demi-hauteur de chaque trait
    uint8_t coupe[PRISE_TRAITS];
    uint8_t marque[PRISE_TRAITS];
    int tete, boucle, fin;      // des colonnes, −1 : rien
    int pres_de, pres_a;        // les colonnes du zoom de REC, −1 : aucun
    char titre[28], droite[20];
    int images;
} V;

static void ouvrir(void)
{
    memset(&V, 0, sizeof(V));
    V.tete = V.boucle = V.fin = V.pres_de = V.pres_a = -1;
    V.images = VUE_CADENCE - 1;
}

static int demi(int v)
{
    return (v * DEMI + 127) / 255;
}

static int colonne(uint32_t trame, uint32_t nb)
{
    return trame >= nb ? VUE_COLONNES - 1 : (int)((uint64_t)trame * VUE_COLONNES / nb);
}

static void duree(uint32_t trames)
{
    // (Borné : la fréquence n'est plus une constante, le compilateur ne sait plus que le texte tient.)
    uint32_t dix = (trames * 10u + prise_freq() / 2) / prise_freq();
    int d = dix > 9999 ? 9999 : (int)dix;
    snprintf(V.droite, sizeof(V.droite), "%d.%d S · %s K", d / 10, d % 10, prise_freq() > 24000 ? "32" : "16");
}

static void montrer_capture(const capture_t *c, bool ouvert)
{
    if (c->etat == CAPTURE_PREND || c->etat == CAPTURE_FINIE)
    {
        for (int i = 0; i < PRISE_TRAITS; i++)
            V.v[i] = (uint8_t)demi(c->barres[i]);
        if (c->etat == CAPTURE_PREND && c->max)
            V.tete = colonne(c->nb, c->max);
        strcpy(V.titre, ouvert ? "MICROPHONE · RECORDING" : "THE TAKE");
    }
    else
    {
        // Un anneau : son trait le plus ancien à gauche.
        for (int i = 0; i < PRISE_TRAITS; i++)
            V.v[i] = (uint8_t)demi(c->ecoute[(c->ecoute_tete + i) % CAPTURE_BARRES]);
        strcpy(V.titre, c->etat == CAPTURE_ATTEND ? "MICROPHONE · WAITING" : "MICROPHONE · LISTENING");
    }
    snprintf(V.droite, sizeof(V.droite), "UP TO %d S", loi_micro_s(son_valeur(R_MICRO_LENGTH)));
}

static void montrer_prise(void)
{
    // La page Record montre la prise telle qu'elle vient d'être coupée ;
    // ailleurs, c'est la source du son, découpée par REC.
    const page_t *pg = page();
    bool record = pg && !strcmp(pg->nom, "record");
    uint32_t de = 0, a = P.nb;
    if (record && P.p)
    {
        de = P.p->debut;
        a = P.p->fin;
    }
    else if (!record)
    {
        de = (uint32_t)son_valeur(R_REC_START) * prise_freq() / 100;
        // END au bout : la prise entière, jusqu'à sa dernière trame.
        a = (uint32_t)son_valeur(R_REC_END) * prise_freq() / 100;
        if (son_valeur(R_REC_END) == son_max(son(), R_REC_END))
            a = P.nb;
        if (son_valeur(R_REC_LOOP) != REC_LOOP_OFF)
        {
            V.boucle = colonne((uint32_t)son_valeur(R_REC_LOOP_AT) * prise_freq() / 100, P.nb);
            // À l'envers, elle se lit de LOOP AT à START.
            V.fin = colonne(son_valeur(R_REC_REVERSE) ? de : a, P.nb);
        }
    }
    a = a > P.nb ? P.nb : a;
    for (int i = 0; i < PRISE_TRAITS; i++)
    {
        uint32_t milieu = (uint32_t)((uint64_t)P.nb * (unsigned)(2 * i + 1) / (2 * PRISE_TRAITS));
        V.v[i] = (uint8_t)demi(P.traits[i]);
        V.coupe[i] = milieu < de || milieu >= a;
        V.marque[i] = record && P.ecretes[i];
    }
    if (P.tete >= 0)
        V.tete = colonne((uint32_t)P.tete, P.nb);
    if (!record && P.a_pres > P.de_pres)
    {
        V.pres_de = colonne(P.de_pres, P.nb);
        V.pres_a = colonne(P.a_pres, P.nb);
    }
    strcpy(V.titre, record ? "THE TAKE" : "THE RECORDING");
    duree(a > de ? a - de : 0);
}

static void tache(void)
{
    vue_prise_mesurer();
    if (++V.images < VUE_CADENCE)
        return;
    int images = V.images = 0;
    memset(&V, 0, sizeof(V));
    V.images = images;
    V.tete = V.boucle = V.fin = V.pres_de = V.pres_a = -1;
    const capture_t *c = micro_capture();
    if (micro_ouvert())
    {
        montrer_capture(c, true);
    }
    else if (P.pcm)
    {
        montrer_prise();
    }
    else if (son()->source == SOURCE_PRISE)
    {
        strcpy(V.titre, "THE RECORDING");
        duree((uint32_t)(son_valeur(R_REC_END) - son_valeur(R_REC_START)) * prise_freq() / 100);
    }
    else if (c->etat == CAPTURE_FINIE)
    {
        montrer_capture(c, false);      // arrêtée, pas encore traitée
    }
    else
    {
        strcpy(V.titre, "MICROPHONE");
        snprintf(V.droite, sizeof(V.droite), "UP TO %d S", loi_micro_s(son_valeur(R_MICRO_LENGTH)));
    }
}

static bool dans(int x, int x0)
{
    return x >= x0 && x < x0 + BANDE;
}

static void dessiner(void)
{
    vue_titre(V.titre, V.droite);
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        uint32_t g = 15;
        for (int i = x0 / PAS; i < (x0 + BANDE) / PAS; i++)
            g = sig(g, (uint32_t)V.v[i] | (uint32_t)V.coupe[i] << 8 | (uint32_t)V.marque[i] << 9);
        g = sig(g, dans(V.tete, x0) ? (uint32_t)V.tete + 1 : 0);
        g = sig(g, dans(V.boucle, x0) ? (uint32_t)V.boucle + 1 : 0);
        g = sig(g, dans(V.fin, x0) ? (uint32_t)V.fin + 1 : 0);
        // Ce que le zoom couvre de cette bande.
        int de = V.pres_de > x0 ? V.pres_de : x0;
        int a = V.pres_a < x0 + BANDE - 1 ? V.pres_a : x0 + BANDE - 1;
        bool pres = V.pres_de >= 0 && de <= a;
        g = sig(g, pres ? (uint32_t)(de << 8 | a) + 1 : 0);
        if (!vue_bande(x0 / BANDE, g, x0, x0 + BANDE, NULL))
            continue;
        vue_rect(x0, MILIEU, BANDE, 1, K_FILET);
        for (int i = x0 / PAS; i < (x0 + BANDE) / PAS; i++)
        {
            if (V.v[i])
                vue_rect(i * PAS, MILIEU - V.v[i], 1, 2 * V.v[i] + 1, V.coupe[i] ? K_MARQUE : K_TEXTE);
            if (V.marque[i])
            {
                vue_rect(i * PAS, 0, 2, 2, K_BLANC);
                vue_rect(i * PAS, 86, 2, 2, K_BLANC);
            }
        }
        if (dans(V.boucle, x0))
            vue_tirets(V.boucle, 2, 4, K_BLANC);
        if (dans(V.fin, x0))
            vue_tirets(V.fin, 2, 4, K_BLANC);
        if (pres)
            vue_rect(de, VUE_DESSIN_H - 2, a - de + 1, 2, K_BLANC);
        if (dans(V.tete, x0))
            vue_rect(V.tete, 0, 1, VUE_DESSIN_H, K_BLANC);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "prise",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
