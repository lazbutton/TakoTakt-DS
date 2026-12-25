// TakoTakt Lab : la vue « note » de l'écran du haut (fiche T11) : les zones des
// prises d'une NOTE. Planche : Note-Page.
//
// Comme la vue « zones » (les zones d'un rendu, réglées par EXPORT), le clavier
// de C0 à C5 et une boîte par zone ; mais celles-ci sont les prises du son : une
// boîte par prise qui joue, sa note au-dessus, deux périodes d'elle dedans, un
// trait jusqu'à sa touche. Les boîtes se partagent, à parts égales, les octaves
// de la prise la plus grave à la plus aiguë.
//
// Ce qui se lit du sample se calcule dans la tâche, pas plus souvent qu'il ne
// faut ; le dessin n'en lit que cela.

#include <stdio.h>
#include <string.h>

#include "modele/prise_cuite.h"
#include "ui/vues/mesure.h"

#define NOTE_BAS 24             // C0
#define NOTE_HAUT 84            // C5
#define NB_BLANCHES 36
#define CLAVIER_Y 56
#define CLAVIER_H 30
#define BOITE_Y 14
#define BOITE_H 30
#define POINTS 64               // d'une onde

static struct
{
    int nb;                                     // les zones ; 0 : aucune
    uint8_t racine[SAMPLE_ZONES_MAX];
    int8_t onde[SAMPLE_ZONES_MAX][POINTS + 1];  // ±9 pixels
    int images;
} V;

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

// Deux périodes d'une zone au début de sa boucle (le son y est posé), ramenées à
// ±9 pixels.
static void mesurer(const sample_t *s, int zone, int8_t onde[POINTS + 1])
{
    const sample_zone_t *z = &s->zones[zone];
    const uint32_t n = z->tete + z->boucle;
    uint32_t periode = note_periode(z->racine) >> 16;
    if (s->frequence < FREQ_ECH / 2 + 1000)
        periode /= 2;
    const uint32_t debut = z->boucle ? z->tete : n / 4;
    int v[POINTS + 1], crete = 1;
    for (int i = 0; i <= POINTS; i++)
    {
        uint32_t k = debut + 2 * periode * (unsigned)(i < POINTS ? i : POINTS - 1) / POINTS;
        v[i] = k < n ? z->ech[k * s->canaux] / 256 : 0;
        int c = v[i] < 0 ? -v[i] : v[i];
        crete = c > crete ? c : crete;
    }
    for (int i = 0; i <= POINTS; i++)
        onde[i] = (int8_t)(v[i] * 9 / crete);
}

static void relever(void)
{
    const sample_t *s = prise_cuite();
    V.nb = s ? s->nb_zones : 0;
    for (int k = 0; k < V.nb; k++)
    {
        V.racine[k] = s->zones[k].racine;
        mesurer(s, k, V.onde[k]);
    }
}

static void ouvrir(void)
{
    V.images = 0;
    relever();
}

static void tache(void)
{
    if (++V.images < VUE_CADENCE)
        return;
    V.images = 0;
    relever();
}

static void dessiner_clavier(void)
{
    if (!k_zone(K_CLE(30), 31))
        return;
    const int y = VUE_DESSIN_Y + CLAVIER_Y;
    k_effacer(VUE_X, y, VUE_L, CLAVIER_H);
    d_cadre(VUE_X, y, VUE_L, CLAVIER_H, 0, K_FILET);
    for (int n = NOTE_BAS + 1; n <= NOTE_HAUT; n++)
        if (!noire(n))
            vue_rect(touche_x(n) / 16, CLAVIER_Y, 1, CLAVIER_H, K_FILET);
    for (int n = NOTE_BAS; n <= NOTE_HAUT; n++)
        if (noire(n))
            vue_rect((touche_x(n) + 8) / 16, CLAVIER_Y, 4, 17, K_MARQUE);
}

static void dessiner_boites(void)
{
    uint32_t g = sig(32, (uint32_t)V.nb);
    int bas = 127, haut = 0;
    for (int k = 0; k < V.nb; k++)
    {
        bas = V.racine[k] < bas ? V.racine[k] : bas;
        haut = V.racine[k] > haut ? V.racine[k] : haut;
        g = sig(g, V.racine[k]);
        for (int i = 0; i <= POINTS; i += 4)
            g = sig(g, (uint32_t)(uint8_t)V.onde[k][i] | (uint32_t)(uint8_t)V.onde[k][(i + 1) % (POINTS + 1)] << 8
                       | (uint32_t)(uint8_t)V.onde[k][(i + 2) % (POINTS + 1)] << 16
                       | (uint32_t)(uint8_t)V.onde[k][(i + 3) % (POINTS + 1)] << 24);
    }
    if (!k_zone(K_CLE(31), g))
        return;
    k_effacer(VUE_X, VUE_DESSIN_Y, VUE_L, CLAVIER_Y);
    if (!V.nb)
        return;
    // De l'octave de la plus grave à celle de la plus aiguë, à parts égales.
    bas = borner(bas / 12 * 12, NOTE_BAS, NOTE_HAUT - 12);
    haut = borner(haut / 12 * 12 + 11, bas + 11, NOTE_HAUT - 1);
    const int x0 = blanche(bas) * VUE_COLONNES / NB_BLANCHES, x1 = (blanche(haut) + 1) * VUE_COLONNES / NB_BLANCHES;
    for (int i = 0; i < V.nb; i++)
    {
        const int note = V.racine[i], a = x0 + (x1 - x0) * i / V.nb, b = x0 + (x1 - x0) * (i + 1) / V.nb;
        const int l = V.nb > 1 && b - a - 1 < 4 ? 4 : b - a - 1;
        d_cadre(VUE_X + a, VUE_DESSIN_Y + BOITE_Y, l, BOITE_H, 0, K_BLANC);
        vue_rect(milieu_x(note), BOITE_Y + BOITE_H, 1, CLAVIER_Y - BOITE_Y - BOITE_H, K_BLANC);
        // Trop étroite, elle reste vide et sans nom.
        char nom[8];
        texte_note(note, nom);
        if (k_largeur(F_CAP, nom) + 3 <= b - a)
            k_texte(VUE_X + a + 3, 37, F_CAP, K_TEXTE, nom);
        const int places = l - 8;
        if (places < 6)
            continue;
        int avant = 0;
        for (int k = 0; k <= places; k++)
        {
            const int y = BOITE_Y + BOITE_H / 2 - V.onde[i][k * POINTS / places];
            if (k)
                d_ligne(VUE_X + a + 3 + k, VUE_DESSIN_Y + avant, VUE_X + a + 4 + k, VUE_DESSIN_Y + y, K_SECOND);
            avant = y;
        }
    }
}

static void dessiner(void)
{
    static const char *const EN_LETTRES[] =
    {
        "NO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT",
        "NINE", "TEN", "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN",
    };
    const int n = V.nb > SAMPLE_ZONES_MAX ? SAMPLE_ZONES_MAX : V.nb;
    char titre[48], droite[20];
    snprintf(titre, sizeof(titre), "%s TAKE%s · ONE INSTRUMENT", EN_LETTRES[n], n > 1 ? "S" : "");
    snprintf(droite, sizeof(droite), "%d ZONE%s", n, n > 1 ? "S" : "");
    vue_titre(titre, droite);
    dessiner_clavier();
    dessiner_boites();
}

static const vue_t VUE_ =
{
    .nom = "note",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
