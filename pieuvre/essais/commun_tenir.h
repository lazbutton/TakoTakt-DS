// Live › Tenir, Mixage, contre la maquette. Fiche P15. Inclus par commun.c, dont il prend les outils (et ceux de commun_jouer.h) ; seul : ./commun tenir
//
// À côté : la ligne d'état et le pied ; ce que le filtre écrit (la maquette compte de -50 à 50 et de -77 à 77, le jeu ce qu'il ajoute vraiment
// au son : -46 à 46 et -68 à 68) ; en haut, les temps jusqu'au 1 dans la coupure, que la maquette n'a pas.
#include <math.h>
#include "../../source/coeur/fichier_son.h"
#define grain_lire grain_lire_du_moteur         // (hote/nds.h a la sienne)
#include "../../source/coeur/grain.h"
#undef grain_lire
#include "../source/dessins/kaleidoscope.h"

// La musique de la maquette au pas p (musique.js), à la place de la nôtre : le ruban ondule avec sa batterie, la rosace respire avec sa mélodie.
static void musique_maquette(int pas, int niveau, double age_kick)
{
    musique_t *M = (musique_t *)(uintptr_t)ui_essai_musique(); M->position = (uint32_t)PAS(pas); M->niveau[4] = (uint8_t)niveau; M->coup[0].age = (int32_t)(age_kick * 256);
    M->note[0] = (note_jouee_t){ .age = 0, .force = 102, .longueur = 3, .tenue = true }; zones_oublier(HAUT); ui_dessiner(HAUT);
}
static void tenir_a(uint32_t touches, int x, int y, int n) { while (n--) image(touches, x >= 0, x, y); }
static void lacher(void) { image(0, false, 0, 0); }

// Une table d'ondes sur la carte, celle que dessine la maquette (SHAPES) : 128 cycles, du sinus au triangle.
static uint8_t son_table[128 * 512 * 2 + 4096]; static uint32_t son_table_n;
static bool table_ecrire(void *ctx, const void *o, uint32_t n) { (void)ctx; if (son_table_n + n > sizeof son_table) return false; memcpy(son_table + son_table_n, o, n); son_table_n += n; return true; }
static void poser_table(int piste, int lecture)
{
    enum { CYCLE = 512, NB = 128 }; static int16_t ech[CYCLE * NB];
    for (int c = 0; c < NB; c++) for (int i = 0; i < CYCLE; i++)
    {
        const double u = i / (double)CYCLE, S[4] = { cos(M_PI * u), 1 - 2 * u, fmax(-1, fmin(1, (0.5 - u) * 12)), 1 - 4 * fabs(u - 0.5) }, k = fmin(2.999, c * 3 / 127.0); const int s = (int)k; ech[c * CYCLE + i] = (int16_t)(12000 * (S[s] + (S[s + 1] - S[s]) * (k - s)));
    }
    const patch_t p = *usine("Flûte"); const fson_table_t T = { .cycle = CYCLE, .nb_cycles = NB }; const fson_sample_t s = { .frequence = FSON_FREQ_HAUTE, .canaux = 1, .nb_zones = 1, .zones = { { .racine = 60, .derniere = 127, .tete = CYCLE * NB } } };
    const fson_son_t f = { .nom = "Formes", .patch = &p, .sample = &s, .zones = { ech }, .table = &T };
    son_table_n = 0; verifier(fson_ecrire(&f, table_ecrire, NULL) == FSON_OK, "la table ne s'écrit pas"); faux_son("formes", son_table, son_table_n);
    strcpy(P.samples[piste], "formes"); grain_defaut(P.grains[piste]); P.grains[piste][G_LECTURE] = (uint8_t)lecture; seq_appliquer(); attendre(4);
}

static void essai_tenir(void)
{
    int x, y;
    // --- Les états de la maquette
    live_demo(2, 2); P.scenes[2].nom[0] = 'S'; touche(KEY_START); jusqu_au_pas(23); tenir_a(KEY_Y | KEY_X, 126, 30, 3); strcpy(P.scenes[2].nom, "Refrain");
    compare("live-gestes-filtre", "live-gestes", BAS, 0, 17, 158, 106, MOYEN_INTERFACE); compare("live-gestes-gestes", "live-gestes", BAS, 158, 0, 98, 123, MOYEN_INTERFACE); compare("live-gestes-pied", "live-gestes", BAS, 0, 123, 256, 69, MOYEN_INTERFACE);
    musique_maquette(87, 118, 3); compare("live-gestes-haut", "live-gestes", HAUT, 0, 17, 84, 110, MOYEN_DESSIN); compare("live-gestes-haut-2", "live-gestes", HAUT, 110, 17, 146, 158, MOYEN_DESSIN); compare("live-gestes-mots", "live-gestes", HAUT, 0, 120, 256, 55, MOYEN_DESSIN); lacher();
    live_demo(2, 2); P.scenes[2].nom[0] = 'S'; poser_table(0, LECTURE_TABLE); touche(KEY_START); jusqu_au_pas(23); verifier(ui_essai_centre(W_XY2, 0, &x, &y), "une table amène le carré");
    ui_essai_centre(W_GESTE, GESTE_GEL, &x, &y); tenir_a(0, x, y, 3); compare("live-table-gestes", "live-table", BAS, 0, 84, 256, 108, MOYEN_INTERFACE); lacher(); attendre(2);
    tenir_a(0, 222, 44, 3); compare("live-table-bas", "live-table", BAS, 0, 0, 256, 84, MOYEN_INTERFACE); musique_maquette(87, 118, 3); compare("live-table-haut", "live-table", HAUT, 0, 17, 256, 158, MOYEN_DESSIN); lacher();
    live_demo(2, 3); for (int i = 0; i < 4; i++) { P.pistes[i].patch.p[P_VOLUME] = (uint8_t[]){ 52, 99, 58, 90 }[i]; P.pistes[i].patch.p[P_ECHO] = (uint8_t[]){ 40, 40, 0, 62 }[i]; } P.batterie.volume = 63; touche(KEY_START); jusqu_au_pas(17); toucher(W_BOUTON, B_MIX_COUPER); touche(KEY_L); touche(KEY_L); touche(KEY_L); touche(KEY_L); compare("live-mixage-bas", "live-mixage", BAS, 0, 0, 240, 162, MOYEN_INTERFACE); compare("live-mixage-onglets", "live-mixage", BAS, 0, 162, 256, 30, MOYEN_INTERFACE); planche_live("mixage-attend");

    // --- Chaque geste seul, à l'arrêt puis en lecture ; tous ; ce qui attend : captures/live-tenir-….png
    static const struct { const char *nom; uint32_t k; int x, y; } G[] = { { "filtre", 0, 40, 100 }, { "coupure", KEY_Y, -1, 0 }, { "roulement", KEY_X, -1, 0 }, { "echo", KEY_B, -1, 0 }, { "tout", KEY_Y | KEY_X | KEY_B, 20, 110 } };
    for (int joue = 0; joue < 2; joue++)
    {
        live_demo(1, 2); if (joue) { touche(KEY_START); jusqu_au_pas(18); } char t[48]; snprintf(t, sizeof t, "tenir-%s", joue ? "joue" : "arret"); planche_live(t);
        for (int i = 0; i < 5; i++) { tenir_a(G[i].k, G[i].x, G[i].y, 4); snprintf(t, sizeof t, "tenir-%s-%s", G[i].nom, joue ? "joue" : "arret"); planche_live(t); lacher(); attendre(12); }
    }
    live_demo(1, 2); touche(KEY_START); jusqu_au_pas(2); verifier(ui_essai_moment() == VERSE, "le couplet part : son carton"); tenir_a(KEY_X, -1, 0, 2); verifier(ui_essai_moment() < 0, "un geste tenu efface le carton"); lacher();
    jusqu_au_pas(20); tenir_a(KEY_Y, -1, 0, 3); lacher(); touche(KEY_RIGHT); attendre(2); planche_live("tenir-attend"); jusqu_au_pas(29); planche_live("tenir-dernier"); jusqu_au_pas(33); planche_live("tenir-revenu");
    P.depart = DEPART_MESURE; touche(KEY_RIGHT); attendre(2); verifier(ui_essai_moment() < 0, "une scène demandée efface le carton"); toucher(W_CIBLE, 0); toucher(W_CIBLE, 2); tenir_a(0, 120, 40, 3); planche_live("tenir-aucune"); lacher();
    // une table au repos ; un seul instrument
    live_demo(2, 2); poser_table(1, LECTURE_TABLE); toucher(W_CIBLE, 1); planche_live("table-repos"); touche(KEY_START); jusqu_au_pas(20); tenir_a(KEY_Y, 150, 44, 3); planche_live("table-tenue"); lacher(); attendre(2); planche_live("table-attend");
    // Mixage : coupée, hors de la scène, la croix sur un volume et sur un écho, tout au plus haut
    live_demo(1, 3); touche(KEY_START); jusqu_au_pas(20); P.pistes[0].muet = 1; toucher(W_BOUTON, B_MIX_COUPER + 1); attendre(2); planche_live("mixage-coupee"); P.volume = 127; P.pistes[2].patch.p[P_VOLUME] = 0;
    ui_essai_centre(W_CHAMP, F_MIX_VOLUME + 4, &x, &y); tenir_a(0, x, 66, 3); lacher(); attendre(30); verifier(P.batterie.volume >= 124, "le volume suit le stylet"); planche_live("mixage-volume"); ui_essai_centre(W_CHAMP, F_MIX_ECHO + 1, &x, &y); tenir_a(0, x + 15, y, 3); lacher(); planche_live("mixage-echo");
}
