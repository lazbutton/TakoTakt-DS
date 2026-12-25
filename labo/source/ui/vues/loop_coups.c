// TakoTakt Lab : la vue « loop_coups » de l'écran du haut (fiche T15) : la prise
// d'une LOOP et ses coupes numérotées, la tranche qu'on tient ou qui joue en
// blanc. Planches : Loop-Play, Loop-Slices. Voir loop_coups.h.

#include <stdio.h>
#include <string.h>

#include "modele/prise_cuite.h"
#include "ui/vues/loop_coups.h"
#include "ui/vues/mesure.h"

#define TRAITS 120                  // de toute la prise, un tous les deux pixels
#define TRAITS_IMAGE 8
#define TRANCHES_IMAGE 2
#define MILIEU 51                   // dans le dessin
#define DEMI 35
#define NUMERO_Y 37
#define BANDE VUE_BANDE

static loop_coupes_t C;

static struct
{
    uint32_t cle;                   // d'après quoi les crêtes ont été mesurées
    int traits_lus, tranches_lues;
    uint8_t traits[TRAITS];
} M;

static struct
{
    char titre[32], droite[16];
    int choisie;
} D = { .titre = "THE LOOP", .choisie = -1 };

void loop_coups_dire(const char *titre, const char *droite, int choisie)
{
    snprintf(D.titre, sizeof(D.titre), "%s", titre);
    snprintf(D.droite, sizeof(D.droite), "%s", droite);
    D.choisie = choisie;
}

const loop_coupes_t *loop_coupes(void)
{
    return &C;
}

// Les tranches, d'après le sample cuit (les longueurs et la touche) et le socle
// (START et END).
static void relever(void)
{
    const sample_t *s = prise_cuite();
    C.n = 0;
    const int16_t *pcm = prise_gardee(&C.total);
    if (!s || !pcm || !C.total || s->nb_zones < 1)
        return;
    uint32_t socle[TRANCHES_MAX + 1];
    int ns = prise_tranches(socle);
    if (ns < 1 || ns > LOOP_TRANCHES)
        return;
    int n = s->nb_zones > LOOP_TRANCHES ? LOOP_TRANCHES : s->nb_zones;
    uint64_t somme = 0;
    for (int k = 0; k < n; k++)
        somme += s->zones[k].tete + s->zones[k].boucle;
    if (!somme)
        return;
    uint32_t de = socle[0] < C.total ? socle[0] : C.total, a = socle[ns] < C.total ? socle[ns] : C.total;
    uint64_t avant = 0;
    for (int k = 0; k <= n; k++)
    {
        C.bords[k] = de + (uint32_t)((uint64_t)(a - de) * avant / somme);
        if (k < n)
            avant += s->zones[k].tete + s->zones[k].boucle;
    }
    C.n = n;
    // La touche de la première : la zone s'arrête à sa touche, sauf seule.
    C.note = n > 1 ? s->zones[0].derniere : s->zones[0].racine;
}

void loop_coupes_tache(void)
{
    relever();
    uint32_t cle = sig(sig(1, prise_version()), (uint32_t)C.n);
    for (int k = 0; k <= C.n; k++)
        cle = sig(cle, C.bords[k]);
    cle = sig(cle, C.total);
    if (cle != M.cle)
    {
        M.cle = cle;
        M.traits_lus = M.tranches_lues = 0;
        memset(M.traits, 0, sizeof(M.traits));
        memset(C.petits, 0, sizeof(C.petits));
    }
    uint32_t nb;
    const int16_t *pcm = prise_gardee(&nb);
    if (!C.n || !pcm)
        return;
    for (int k = 0; k < TRAITS_IMAGE && M.traits_lus < TRAITS; k++, M.traits_lus++)
    {
        uint32_t de = (uint32_t)((uint64_t)nb * (unsigned)M.traits_lus / TRAITS);
        uint32_t a = (uint32_t)((uint64_t)nb * (unsigned)(M.traits_lus + 1) / TRAITS);
        if (a > de)
            prise_barres(pcm + de, a - de, &M.traits[M.traits_lus], 1);
    }
    for (int k = 0; k < TRANCHES_IMAGE && M.tranches_lues < C.n; k++, M.tranches_lues++)
    {
        uint32_t de = C.bords[M.tranches_lues], a = C.bords[M.tranches_lues + 1];
        if (a > de && a <= nb)
            prise_barres(pcm + de, a - de, C.petits[M.tranches_lues], LOOP_PETITS);
    }
}

uint32_t loop_coupes_sig(uint32_t g, int tranche)
{
    for (int i = 0; tranche >= 0 && tranche < LOOP_TRANCHES && i < LOOP_PETITS; i += 2)
        g = sig(g, (uint32_t)C.petits[tranche][i] << 8 | C.petits[tranche][i + 1]);
    return g;
}

void loop_coupes_place(int tranche, int mesures, int *mesure, int *temps, bool *plus)
{
    uint32_t l = C.n ? C.bords[C.n] - C.bords[0] : 0;
    uint32_t q = l && tranche >= 0 && tranche < C.n
                     ? (uint32_t)(((uint64_t)(C.bords[tranche] - C.bords[0]) * (unsigned)mesures * 16 + l / 2) / l)
                     : 0;
    *mesure = (int)(q / 16) + 1;
    *temps = (int)(q % 16 / 4) + 1;
    *plus = q % 4 != 0;
}

static int colonne(uint32_t trame)
{
    return C.total ? (int)((uint64_t)trame * VUE_COLONNES / C.total) : 0;
}

// La teinte d'un trait : hors de la boucle, éteint ; la tranche choisie en blanc.
static couleur_t teinte(int i)
{
    uint32_t ou = (uint32_t)((uint64_t)C.total * (unsigned)(2 * i + 1) / (2 * TRAITS));
    if (ou < C.bords[0] || ou >= C.bords[C.n])
        return K_MARQUE;
    if (D.choisie < 0 || D.choisie >= C.n)
        return K_TEXTE;
    return ou >= C.bords[D.choisie] && ou < C.bords[D.choisie + 1] ? K_BLANC : K_SECOND;
}

static void tache(void)
{
    loop_coupes_tache();
}

static void dessiner(void)
{
    vue_titre(D.titre, D.droite);
    // Les numéros qui ne se chevauchent pas, et celui qu'on tient.
    uint32_t numeros = 0;
    for (int k = 0, dernier = -100; k < C.n; k++)
    {
        int x = colonne(C.bords[k]);
        if (x - dernier >= 12 || k == D.choisie)
        {
            numeros |= 1u << k;
            dernier = x;
        }
    }
    for (int x0 = 0; x0 < VUE_COLONNES; x0 += BANDE)
    {
        uint32_t g = sig(sig(sig(0x4C4F4F50u, M.cle), (uint32_t)D.choisie + 1), (uint32_t)C.n);
        for (int i = x0 / 2; i < (x0 + BANDE) / 2; i++)
            g = sig(g, (uint32_t)M.traits[i] | (uint32_t)(C.n ? teinte(i) : 0) << 8);
        g = sig(g, numeros);
        if (!vue_bande(100 + x0 / BANDE, g, x0, x0 + BANDE, NULL))
            continue;
        vue_rect(x0, MILIEU, BANDE, 1, K_FILET);
        if (C.n)
        {
            for (int i = x0 / 2; i < (x0 + BANDE) / 2; i++)
            {
                int v = (M.traits[i] * DEMI + 127) / 255;
                if (v)
                    vue_rect(i * 2 + 1, MILIEU - v, 1, 2 * v + 1, teinte(i));
            }
            for (int k = 0; k < C.n; k++)
            {
                int x = colonne(C.bords[k]), t = x > 0 ? x - 1 : 0;
                couleur_t c = D.choisie < 0 || D.choisie == k ? K_BLANC : K_MARQUE;
                if (t >= x0 && t < x0 + BANDE)
                    vue_tirets(t, 2, 4, c);
                if (!(numeros >> k & 1) || x + 14 < x0 || x >= x0 + BANDE)
                    continue;
                char n[4];
                snprintf(n, sizeof(n), "%d", k + 1);
                int ou = VUE_X + x + 2, largeur = k_largeur(F_CAP, n);
                if (ou + largeur > VUE_X + VUE_L)
                    ou = VUE_X + VUE_L - largeur;
                k_texte(ou, NUMERO_Y, F_CAP, D.choisie < 0 || D.choisie == k ? K_BLANC : K_SECOND, n);
            }
        }
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "loop_coups",
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
