// TakoTakt Lab : la vue « cloud » (fiche T19), planches Cloud-Page, Cloud-Touch
// et Cloud-Phrase. Voir cloud.h.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "coeur/grain.h"
#include "coeur/synthe.h"
#include "modele/phrase.h"
#include "modele/prise_cuite.h"
#include "modele/son.h"
#include "moteur/jeu.h"
#include "moteur/moteur.h"
#include "ui/vues/cloud.h"
#include "ui/vues/mesure.h"

#define VUE_AXE_DEPUIS 16           // l'onde, dans les 88 lignes de la vue
#define VUE_ONDE 70
#define BANDE 48

static struct
{
    uint8_t traits[CLOUD_TRAITS];
    uint32_t serie;                 // d'après quoi ils ont été mesurés (0 : jamais)
    uint32_t trames;                // ce que lit le nuage
    int centre;                     // la tête du nuage qui sonne, −1 : la place
    cloud_forme_t forme;
    int images;
} V;

int cloud_colonne(int x, int l, int v)
{
    return x + (v * (l - 1) + 63) / 127;
}

cloud_forme_t cloud_forme(void)
{
    cloud_forme_t f = { 0 };
    const jeu_cloud_t j = jeu_cloud_etat();
    son_t s = *son();
    if (j.tenu)
    {
        son_ecrire(&s, R_CLOUD_POSITION, j.place);
        son_ecrire(&s, R_CLOUD_SIZE, j.taille);
    }
    uint8_t b[GRAIN_OCTETS];
    son_nuage(&s, b);
    const int de = b[G_FENETRE_DE], a = b[G_FENETRE_A];
    f.de = de < a ? de : a;
    f.a = de < a ? a : de;
    f.place = f.de + ((f.a - f.de) * b[G_PLACE] + 63) / 127;
    f.taille = b[G_TAILLE];
    f.ecart = b[G_D_PLACE];
    f.par_seconde = (grain_densite_c(b[G_DENSITE]) * grain_couches(b[G_EPAIS]) + 50) / 100;
    return f;
}

int cloud_centre(void)
{
    return labo_est_forte() ? synthe_grain_tete(PISTE_LABO, NULL) : -1;
}

// La part de la prise que WIN FROM et WIN TO laissent au nuage.
static int part(int *haut)
{
    const int de = son_valeur(R_CLOUD_WINDOW_FROM), a = son_valeur(R_CLOUD_WINDOW_TO);
    *haut = de < a ? a : de;
    return de < a ? de : a;
}

int cloud_place_absolue(int reglee)
{
    int haut;
    const int bas = part(&haut);
    return bas + ((haut - bas) * reglee + 63) / 127;
}

int cloud_place_reglee(int absolue)
{
    int haut;
    const int bas = part(&haut), l = haut - bas;
    return l ? borner(((absolue - bas) * 127 + l / 2) / l, 0, 127) : 0;
}

void cloud_mesurer(void)
{
    const sample_t *s = prise_de(son()) ? prise_cuite() : NULL;
    uint32_t de = 0, a = 0;
    const int z = s ? prise_zone(&de, &a) : -1;
    const uint32_t nb = z < 0 ? 0 : s->zones[z].tete + s->zones[z].boucle;
    uint32_t g = 1;
    if (nb)
    {
        g = sig(sig(sig(g, prise_version()), nb), de);
        for (int id = R_REC_START; id <= R_REC_XFADE; id++)
            g = sig(g, (uint32_t)son_valeur(id));
    }
    if (g == V.serie)
        return;
    V.serie = g;
    V.trames = nb;
    memset(V.traits, 0, sizeof(V.traits));
    for (uint32_t i = 0; nb && i < CLOUD_TRAITS; i++)
    {
        const uint32_t x0 = (uint32_t)((uint64_t)nb * i / CLOUD_TRAITS);
        const uint32_t x1 = (uint32_t)((uint64_t)nb * (i + 1) / CLOUD_TRAITS);
        if (x1 > x0)
            prise_barres(s->zones[z].ech + x0, x1 - x0, &V.traits[i], 1);
        if (i % 16 == 15)
            k_souffler();
    }
}

const uint8_t *cloud_traits(void)
{
    return V.traits;
}

uint32_t cloud_serie(void)
{
    return V.serie;
}

static uint32_t suivant(uint32_t *g)
{
    *g = *g * 1103515245u + 12345u;
    return *g >> 16;
}

void cloud_dessin(int x, int y, int l, int h, int onde_y, int onde_h, const cloud_forme_t *f, int n, int centre,
                  int x0, int x1)
{
    const int gauche = cloud_colonne(x, l, f->de), droite = cloud_colonne(x, l, f->a);
    const int demi = onde_h / 2, axe = onde_y + demi;
    d_rect(x0, axe, x1 - x0, 1, K_FILET);
    for (int i = 0; i < CLOUD_TRAITS; i++)
    {
        const int cx = x + i * l / CLOUD_TRAITS;
        if (cx < x0 || cx >= x1)
            continue;
        const int v = (V.traits[i] * demi + 127) / 255;
        if (v)
            d_rect(cx, axe - v, 1, 2 * v + 1, cx >= gauche && cx <= droite ? K_SECOND : K_MARQUE);
    }
    // Les bords de la fenêtre et la place.
    const int bords[2] = { gauche, droite };
    for (int k = 0; k < 2; k++)
        if (bords[k] >= x0 && bords[k] < x1)
            k_tirets(bords[k], y, bords[k], y + h - 1, 2, 4, K_BLANC);
    const int place = cloud_colonne(x, l, f->place);
    // Les grains : autour de la tête (ou de la place), dans la fenêtre.
    const int serre = 6 + f->ecart * 60 / 127;
    const int milieu = centre < 0 ? place : gauche + (int)(((uint64_t)(droite - gauche) * (uint32_t)centre) / 65535u);
    uint32_t g = 5u + (uint32_t)(milieu / 2) * 7919u;
    for (int k = 0; k < n; k++)
    {
        const int long_ = 2 + f->taille * 7 / 127 + (int)(suivant(&g) % 3u);
        const int u = (int)(suivant(&g) % (uint32_t)(2 * serre + 1)) - serre;
        const int v = (int)(suivant(&g) % (uint32_t)(2 * serre + 1)) - serre;
        int gx = milieu + (u + v) / 2;
        const int gy = onde_y + 3 + (int)(suivant(&g) % (uint32_t)(onde_h - 6));
        if (gx > droite - long_)
            gx = droite - long_;
        if (gx < gauche + 1)
            gx = gauche + 1;
        if (gx + long_ <= x0 || gx >= x1)
            continue;
        d_rect(gx, gy, long_, 2, K_BLANC);
    }
    if (place >= x0 && place < x1)
        d_rect(place, y, 1, h, K_BLANC);
}

static void ouvrir(void)
{
    V.images = 0;
    V.serie = 0;
    V.centre = -1;
    cloud_mesurer();
    V.forme = cloud_forme();
}

static void tache(void)
{
    // (Quinze fois par seconde, comme ce qui bouge dans les vues.)
    if (++V.images % VUE_CADENCE != 0)
        return;
    cloud_mesurer();
    V.forme = cloud_forme();
    V.centre = cloud_centre();
}

static bool sur_touch(void)
{
    return page() && !strcmp(page()->nom, "play_touch");
}

// Dans PLAY › PHRASE : l'accord que tient DRONE, de la plus grave (« F#1 C#2 F#2 A2 »).
static void dire_accord(char droite[24])
{
    phrase_note_t notes[8];
    const int nb = son_valeur(R_PLAY_PHRASE) == PHRASE_DRONE ? phrase_notes(notes, 8) : 0;
    for (int i = 0, n = 0; i < nb; i++)
    {
        char nom[8];
        texte_note(notes[i].note, nom);
        if (n + strlen(nom) + 2 > 24)
            break;
        n += snprintf(droite + n, (size_t)(24 - n), "%s%s", i ? " " : "", nom);
    }
}

static void dessiner(void)
{
    const jeu_cloud_t j = jeu_cloud_etat();
    char titre[40], droite[24] = "";
    if (sur_touch())
    {
        strcpy(titre, "THE CLOUD · UNDER THE STYLUS");
        if (j.gele)
            strcpy(droite, "FROZEN");
    }
    else if (page() && !strcmp(page()->nom, "play_phrase"))
    {
        strcpy(titre, son_valeur(R_CLOUD_DRIFT) ? "THE CLOUD · DRIFTING" : "THE CLOUD");
        dire_accord(droite);
    }
    else
    {
        snprintf(titre, sizeof(titre), "THE CLOUD · %d GRAINS / S", V.forme.par_seconde % 10000);
        if (V.trames)
        {
            const uint32_t dix = (uint32_t)(((uint64_t)V.trames * 10 + prise_freq() / 2) / prise_freq());
            snprintf(droite, sizeof(droite), "%u.%u S · %d K", (unsigned)(dix / 10 % 1000), (unsigned)(dix % 10),
                     prise_freq() > 24000 ? 32 : 16);
        }
    }
    vue_titre(titre, droite[0] ? droite : NULL);
    const int n = borner(V.forme.par_seconde * 7 / 5, 8, 64);
    uint32_t g = sig(sig(sig(1, V.serie), (uint32_t)V.forme.de * 65536u + (uint32_t)V.forme.a),
                     (uint32_t)V.forme.place * 65536u + (uint32_t)n);
    g = sig(sig(g, (uint32_t)V.forme.taille * 256u + (uint32_t)V.forme.ecart), (uint32_t)(V.centre < 0 ? 0 : V.centre / 273 + 1));
    for (int b = 0; b < VUE_COLONNES / BANDE; b++)
    {
        const int x0 = b * BANDE, x1 = x0 + BANDE;
        if (!vue_bande(b, g, x0, x1, NULL))
            continue;
        cloud_dessin(VUE_X, VUE_DESSIN_Y, VUE_L, VUE_DESSIN_H, VUE_DESSIN_Y + VUE_AXE_DEPUIS, VUE_ONDE, &V.forme, n,
                     V.centre, VUE_X + x0, VUE_X + x1);
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "cloud",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
