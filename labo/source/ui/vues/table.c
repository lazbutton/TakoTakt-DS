// TakoTakt Lab : la vue « table » de l'écran du haut : la table d'ondes d'une WAVE, ses
// cycles l'un derrière l'autre, celui qui joue en blanc (fiche T16). Planches : Wave-Scan,
// Export-Wave.
//
// Quatorze cycles pris d'un bout à l'autre, quel que soit leur nombre : le premier devant.
// Ils ne se recalculent que si la table change ; une note qui voyage ne redessine que
// quand le blanc passe à un autre, quinze fois par seconde au plus.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "moteur/jeu.h"
#include "ui/pages.h"
#include "ui/vues/mesure.h"
#include "ui/vues/table.h"

#define CYCLES 14
#define LONG 150                // un cycle, en colonnes
#define DEMI 10
#define AXE 69                  // celui du premier
#define PRES 3                  // les voisins du blanc, plus clairs
// Le décalage du k-ième : 6,2 colonnes, 3,9 lignes.
#define DECALE_X(k) (8 + ((k) * 62 + 5) / 10)
#define DECALE_Y(k) (((k) * 39 + 5) / 10)

static struct
{
    uint8_t y[CYCLES][LONG + 1];
    uint32_t serie;             // la table dessinée ; 0 : aucune
    int cycles;
    int ici;                    // celui qui joue
    int images;
} V;

int table_place(void)
{
    const int place = jeu_wave_place();
    return place >= 0 ? place : wave_repos(son());
}

void table_note(char texte[24])
{
    char note[8];
    const int racine = son_valeur(R_REC_ROOT);
    texte_note(racine, note);
    snprintf(texte, 24, "%s · %d HZ", note, note_hertz(racine) % 100000);
}

static void relever(void)
{
    const wave_table_t *t = wave_table();
    if (!t)
    {
        V.serie = 0;
        return;
    }
    V.ici = (table_place() * (CYCLES - 1) + 32767) / 65535;
    if (V.serie == t->serie)
        return;
    V.serie = t->serie;
    V.cycles = t->cycles;
    for (int k = 0; k < CYCLES; k++)
    {
        // Chacun à sa hauteur entière : c'est sa forme qu'on regarde.
        int16_t c[WAVE_CYCLE];
        int crete = 1;
        wave_cycle(t, k * 65535 / (CYCLES - 1), c);
        for (int i = 0; i < WAVE_CYCLE; i++)
            crete = abs(c[i]) > crete ? abs(c[i]) : crete;
        for (int x = 0; x <= LONG; x++)
            V.y[k][x] = (uint8_t)(AXE - DECALE_Y(k) - c[(x * WAVE_CYCLE / LONG) & (WAVE_CYCLE - 1)] * DEMI / crete);
    }
}

static void ouvrir(void)
{
    V.images = 0;
    V.serie = 0;
    relever();
}

static void tache(void)
{
    if (++V.images % VUE_CADENCE == 0)
        relever();
}

static void dessiner(void)
{
    static const char *const SCANS[] = { "SCAN: OFF", "SCAN: ENV", "SCAN: LFO", "SCAN: LOOP" };
    char titre[32], droite[24];
    if (V.serie)
        snprintf(titre, sizeof(titre), "THE TABLE · %d CYCLES", V.cycles % 1000);
    else
        strcpy(titre, "THE TABLE");
    if (page() && !strcmp(page()->nom, "synth_wave"))
        strcpy(droite, SCANS[borner(son_valeur(R_WAVE_SCAN), WAVE_OFF, WAVE_LOOP)]);
    else
        table_note(droite);
    vue_titre(titre, droite);
    const uint32_t g = sig(sig(1, V.serie), V.serie ? (uint32_t)V.ici : 0);
    for (int b = 0; b < VUE_COLONNES / VUE_BANDE; b++)
    {
        const int x0 = b * VUE_BANDE, x1 = x0 + VUE_BANDE;
        if (!vue_bande(b, g, x0, x1, NULL))
            continue;
        for (int k = CYCLES - 1; V.serie && k >= 0; k--)
        {
            const int d = DECALE_X(k), loin = k > V.ici ? k - V.ici : V.ici - k;
            const int de = x0 > d ? x0 - d : 0, a = x1 - d < LONG ? x1 - d : LONG;
            const couleur_t c = !loin ? K_BLANC : loin < PRES ? K_SECOND : K_MARQUE;
            for (int x = de; x < a; x++)
            {
                const int y = V.y[k][x], z = V.y[k][x + 1];
                vue_rect(x + d, z < y ? z + 1 : y, 1, y == z ? 1 : y < z ? z - y : y - z, c);
            }
        }
        vue_bande_fin();
    }
}

static const vue_t VUE_ =
{
    .nom = "table",
    .ouvrir = ouvrir,
    .tache = tache,
    .dessiner = dessiner,
};
VUE(VUE_)
