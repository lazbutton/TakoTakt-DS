// TakoTakt Lab : la vue « mouvement » de l'écran du haut (fiche L13).
//
// Ce qui bouge tout seul dans le son. Sur PUSH › MOTION, ses deux mouvements
// sur une boucle, le premier en trait plein, le second en tirets, et le point
// où en est la boucle. Partout ailleurs (SYNTH › LFO), le LFO sur les quatre
// secondes en cours (sur une seule au-delà de 4 Hz), et le point où il en est :
// la courbe ne défile pas, c'est le point qui avance.
//
// La hauteur d'une courbe suit la racine de sa profondeur : une petite se voit.

#include <stdio.h>
#include <string.h>

#include "moteur/mouvement.h"
#include "moteur/moteur.h"
#include "ui/vues/mesure.h"

#define MILIEU 44
#define DEMI 42
#define BANDE 24
#define LFO_ETEINT 14           // la hauteur d'un LFO qui ne mène nulle part

static struct
{
    uint8_t y[NB_MOUVEMENTS][VUE_COLONNES + 1];
    couleur_t couleur[NB_MOUVEMENTS];
    bool la[NB_MOUVEMENTS];     // cette courbe est à l'écran
    int point;                  // la colonne du point, −1 : aucun
    int courbe;                 // celle qu'il suit
    char titre[32], droite[24];
    // Ce d'après quoi les courbes sont tracées
    bool boucle;                // MOTION, sinon le LFO
    uint32_t signature;
    uint32_t debut;             // le LFO : le bloc de la colonne 0
    int blocs;                  // ce que montre la largeur
    lfo_t depart;               // le LFO à la colonne 0
    int images;
} V;

static int hauteur(int profondeur, int max)
{
    return (int)racine((uint64_t)(DEMI * DEMI) * (unsigned)profondeur / (unsigned)max);
}

static uint8_t ligne(int32_t v, int demi)
{
    return (uint8_t)borner(MILIEU - (v * demi + (v < 0 ? -16384 : 16384)) / 32768, 0, VUE_DESSIN_H - 1);
}

// MOTION

static void tracer_boucle(void)
{
    const son_t *s = son();
    int ms = loi_boucle_ms(son_lire(s, R_EXPORT_LOOP));
    uint32_t g = sig(sig(1, (uint32_t)ms), (uint32_t)son_lire(s, R_MOTION_ON));
    for (int r = R_MOTION_1_TO; r <= R_MOTION_2_DEPTH; r++)
        g = sig(g, (uint32_t)son_lire(s, r));
    V.blocs = (int)(TRAMES_MS(ms) / BLOC);
    if (V.boucle && g == V.signature)
        return;
    V.boucle = true;
    V.signature = g;
    bool marche = son_lire(s, R_MOTION_ON);
    V.courbe = -1;
    for (int k = 0; k < NB_MOUVEMENTS; k++)
    {
        int r = k ? R_MOTION_2_TO : R_MOTION_1_TO;
        mouvement_t m = { .vers = (uint8_t)son_lire(s, r), .allure = (uint8_t)son_lire(s, r + 1),
                          .tours = (uint8_t)son_lire(s, r + 2), .profondeur = (uint8_t)son_lire(s, r + 3) };
        V.la[k] = m.profondeur > 0;
        V.couleur[k] = !marche ? K_MARQUE : (k ? K_SECOND : K_BLANC);
        if (V.la[k] && V.courbe < 0)
            V.courbe = k;
        int demi = hauteur(m.profondeur, 100);
        for (int x = 0; x <= VUE_COLONNES; x++)
        {
            // Le bord droit est le dernier bloc : la valeur juste avant de reprendre.
            int bloc = x * V.blocs / VUE_COLONNES;
            V.y[k][x] = ligne(mouvement_valeur(&m, bloc < V.blocs ? bloc : V.blocs - 1, V.blocs), demi);
        }
    }
    strcpy(V.titre, "MOTION");
    snprintf(V.droite, sizeof(V.droite), "ONE LOOP · %d S", ms / 1000);
}

// Le LFO

static void tracer_lfo(void)
{
    static const struct
    {
        int16_t id;
        const char *titre;
    } VERS[4] =
    {
        { P_LFO_FILTRE, "FILTER, MOVED BY THE LFO" }, { P_LFO_HAUTEUR, "PITCH, MOVED BY THE LFO" },
        { P_LFO_LARGEUR, "WIDTH, MOVED BY THE LFO" }, { P_TREMOLO, "LEVEL, MOVED BY THE LFO" },
    };
    // Ce qu'il mène le plus fort donne le titre et la hauteur.
    const son_t *s = son();
    int fort = 0, vers = -1;
    for (int k = 0; k < 4; k++)
    {
        int v = son_sans_objet(s, VERS[k].id) ? 0 : son_lire(s, VERS[k].id);
        if (v > fort)
        {
            fort = v;
            vers = k;
        }
    }
    lfo_t l = mesure_lfo();
    // Au-delà de 4 Hz, quatre secondes ne se liraient plus.
    uint32_t quatre = 4u * BLOC * (uint32_t)(((uint64_t)1 << 32) / FREQ_ECH);
    bool vite = l.pas > quatre + quatre / 64;
    int blocs = (int)(TRAMES_MS(vite ? 1000 : 4000) / BLOC);
    uint32_t g = sig(sig(sig(sig(2, l.forme), l.pas), (uint32_t)fort), (uint32_t)(vers + 1));
    uint32_t passe = labo_blocs() - V.debut;
    bool change = V.boucle || g != V.signature || blocs != V.blocs;
    if (!change && passe < (uint32_t)blocs)
        return;
    if (!change && passe < 2u * (uint32_t)blocs)
    {
        // Les quatre secondes suivantes : le LFO reprend où il en sera.
        for (int b = 0; b < blocs; b++)
            lfo_avancer(&V.depart);
        V.debut += (uint32_t)blocs;
    }
    else
    {
        // Un réglage a changé : on repart de maintenant, à gauche.
        V.depart = l;
        V.debut = labo_blocs();
    }
    V.boucle = false;
    V.signature = g;
    V.blocs = blocs;
    lfo_t marche = V.depart;
    int demi = vers < 0 ? LFO_ETEINT : hauteur(fort, 127);
    int32_t v = 0;
    for (int x = 0, bloc = -1; x <= VUE_COLONNES; x++)
    {
        for (; bloc < x * blocs / VUE_COLONNES; bloc++)
            v = lfo_avancer(&marche);
        V.y[0][x] = ligne(v, demi);
    }
    V.la[0] = true;
    V.la[1] = false;
    V.courbe = 0;
    V.couleur[0] = vers < 0 ? K_MARQUE : K_BLANC;
    strcpy(V.titre, vers < 0 ? "THE LFO MOVES NOTHING" : VERS[vers].titre);
    strcpy(V.droite, vite ? "ONE SECOND" : "FOUR SECONDS");
}

static void ouvrir(void)
{
    memset(&V, 0, sizeof(V));
    V.boucle = true;            // la signature 0 ne sert à personne : tout se trace
    V.point = -1;
    V.images = VUE_CADENCE - 1;
}

static void tache(void)
{
    if (++V.images < VUE_CADENCE)
        return;
    V.images = 0;
    const page_t *p = page();
    if (p && p->module == MODULE_MOTION)
    {
        tracer_boucle();
        V.point = son_valeur(R_MOTION_ON) && V.courbe >= 0 ? mouvement_place() * VUE_COLONNES / V.blocs : -1;
    }
    else
    {
        tracer_lfo();
        V.point = (int)((labo_blocs() - V.debut) * VUE_COLONNES / (uint32_t)V.blocs);
    }
    if (V.point >= VUE_COLONNES)
        V.point = VUE_COLONNES - 1;
}

static void dessiner(void)
{
    vue_titre(V.titre, V.droite);
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        int x1 = x0 + BANDE;
        bool point = V.point + 2 >= x0 && V.point - 2 < x1 && V.point >= 0 && V.courbe >= 0;
        uint32_t g = sig(sig(14, V.la[0] ? V.couleur[0] : 0), V.la[1] ? V.couleur[1] : 0);
        for (int x = x0; x <= x1; x++)
            g = sig(g, (uint32_t)V.y[0][x] | (uint32_t)V.y[1][x] << 8);
        g = sig(g, point ? (uint32_t)(V.point + 1) << 1 | (uint32_t)V.courbe : 0);
        if (!vue_bande(x0 / BANDE, g, x0, x1, NULL))
            continue;
        vue_rect(x0, MILIEU, BANDE, 1, K_FILET);
        vue_rect(0, 0, 1, VUE_DESSIN_H, K_FILET);
        vue_rect(VUE_COLONNES - 1, 0, 1, VUE_DESSIN_H, K_FILET);
        if (V.la[1])
            for (int x = x0; x < x1; x += 6)
                vue_trace(V.y[1], x, x + 3, V.couleur[1]);
        if (V.la[0])
            vue_trace(V.y[0], x0, x1, V.couleur[0]);
        if (point)
            d_arrondi(VUE_X + V.point - 2, VUE_DESSIN_Y + V.y[V.courbe][V.point] - 2, 5, 5, 2, K_BLANC);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "mouvement",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
