// TakoTakt Lab : la vue « zones » de l'écran du haut (fiche L13).
//
// Les zones d'un sample sur le clavier, de C0 à C5 : une boîte par zone, sur
// les notes qu'elle joue, le nom de la note rendue au-dessus, un trait jusqu'à
// sa touche. Dans la boîte, une onde qui s'éteint ; une fois le sample rendu,
// deux périodes de la sienne. Rien ne bouge : tout tient dans deux zones de
// dessin, refaites quand un réglage change.

#include <stdio.h>
#include <string.h>

#include "moteur/rendu_sample.h"
#include "ui/vues/mesure.h"

#define NOTE_BAS 24             // C0
#define NOTE_HAUT 84            // C5
#define NB_BLANCHES 36
#define CLAVIER_Y 56
#define CLAVIER_H 30
#define BOITE_Y 14
#define BOITE_H 30
#define ZONES_MAX 8

static int blanche(int note)    // son rang parmi les blanches ; une noire : celle d'avant elle
{
    static const uint8_t RANG[12] = { 0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6 };
    note = borner(note, NOTE_BAS, NOTE_HAUT) - NOTE_BAS;
    return note / 12 * 7 + RANG[note % 12];
}

static bool noire(int note)
{
    return 0x54A >> (note % 12) & 1;
}

// Le bord gauche d'une touche, en 16es de pixel (une blanche : 240 / 36).
static int touche_x(int note)
{
    return (blanche(note) * VUE_COLONNES * 16 + (noire(note) ? VUE_COLONNES * 11 : 0)) / NB_BLANCHES;
}

static int milieu_x(int note)
{
    return (touche_x(note) + VUE_COLONNES * (noire(note) ? 5 : 8) / NB_BLANCHES) / 16;
}

static void dessiner_clavier(void)
{
    if (!k_zone(K_CLE(0), 21))
        return;
    int y = VUE_DESSIN_Y + CLAVIER_Y;
    k_effacer(VUE_X, y, VUE_L, CLAVIER_H);
    d_cadre(VUE_X, y, VUE_L, CLAVIER_H, 0, K_FILET);
    for (int n = NOTE_BAS + 1; n <= NOTE_HAUT; n++)
        if (!noire(n))
            vue_rect(touche_x(n) / 16, CLAVIER_Y, 1, CLAVIER_H, K_FILET);
    for (int n = NOTE_BAS; n <= NOTE_HAUT; n++)
        if (noire(n))
            vue_rect((touche_x(n) + 8) / 16, CLAVIER_Y, 4, 17, K_MARQUE);
}

// L'onde d'une boîte : v de −64 à 64, i de 0 à 63.
static int onde_de(const sample_t *smp, int zone, int i)
{
    if (smp && zone < smp->nb_zones)
    {
        const sample_zone_t *z = &smp->zones[zone];
        uint32_t n = z->tete + z->boucle, periode = note_periode(z->racine) >> 16;
        if (smp->frequence < FREQ_ECH / 2 + 1000)
            periode /= 2;
        // Au début de la boucle : le son est posé.
        uint32_t debut = z->boucle ? z->tete : n / 4;
        uint32_t k = debut + 2 * periode * (unsigned)i / 64;
        return k < n ? z->ech[k * smp->canaux] / 256 : 0;
    }
    // La planche : un sinus de quatre tours et demi qui s'éteint.
    static const int8_t S16[16] = { 0, 24, 45, 59, 64, 59, 45, 24, 0, -24, -45, -59, -64, -59, -45, -24 };
    return S16[(i * 9 / 8 + zone * 3) & 15] * (96 - i) / 96;
}

static void dessiner_boites(void)
{
    const son_t *s = son();
    const sample_t *smp = rendu_sample();
    int n = loi_zones(son_lire(s, R_EXPORT_ZONES));
    int bas = son_lire(s, R_EXPORT_LOW), haut = son_lire(s, R_EXPORT_HIGH);
    // La gauche de la première note à la droite de la dernière.
    int x0 = blanche(bas) * VUE_COLONNES / NB_BLANCHES, x1 = (blanche(haut) + 1) * VUE_COLONNES / NB_BLANCHES;
    uint32_t g = sig(sig(sig(22, (uint32_t)n), (uint32_t)bas), (uint32_t)haut);
    if (!k_zone(K_CLE(1), sig(g, smp ? 1 + rendu()->octets : 0)))
        return;
    k_effacer(VUE_X, VUE_DESSIN_Y, VUE_L, CLAVIER_Y);
    for (int i = 0; i < n && i < ZONES_MAX; i++)
    {
        int note = rendu_note_zone(s, i);
        int a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n, l = b - a - 1;
        if (n > 1 && l < 4)
            l = 4;
        d_cadre(VUE_X + a, VUE_DESSIN_Y + BOITE_Y, l, BOITE_H, 0, K_BLANC);
        vue_rect(milieu_x(note), BOITE_Y + BOITE_H, 1, CLAVIER_Y - BOITE_Y - BOITE_H, K_BLANC);
        // Trop étroite, elle reste vide et sans nom : la page dit les notes.
        char nom[8];
        texte_note(note, nom);
        if (k_largeur(F_CAP, nom) + 3 <= b - a)
            k_texte(VUE_X + a + 3, 37, F_CAP, K_TEXTE, nom);
        int places = l - 8;
        if (places < 6)
            continue;
        int crete = 1, v[65];
        for (int k = 0; k <= 64; k++)
        {
            v[k] = onde_de(smp, i, k < 64 ? k : 63);
            int c = v[k] < 0 ? -v[k] : v[k];
            crete = c > crete ? c : crete;
        }
        int avant = 0;
        for (int k = 0; k <= places; k++)
        {
            int y = BOITE_Y + BOITE_H / 2 - v[k * 64 / places] * 9 / crete;
            if (k)
                d_ligne(VUE_X + a + 3 + k, VUE_DESSIN_Y + avant, VUE_X + a + 4 + k, VUE_DESSIN_Y + y, K_SECOND);
            avant = y;
        }
    }
}

static void dessiner(void)
{
    int n = loi_zones(son_valeur(R_EXPORT_ZONES));
    char droite[12];
    snprintf(droite, sizeof(droite), n > 1 ? "%d ZONES" : "%d ZONE", n);
    vue_titre("ZONES", droite);
    dessiner_clavier();
    dessiner_boites();
}

static const vue_t VUE_ =
{
    .nom = "zones",
    .dessiner = dessiner,
};
VUE(VUE_)
