// L'essai du crayon, sur le Mac : les planches de `references.mjs` redessinées en C et comparées à celles de la maquette, l'iris,
// un écran du bas entier, la réduction des textes ; puis des gestes au hasard, sous l'œil des vérificateurs du compilateur.
//   ./trait            tout ; les planches côte à côte sont dans captures/
//   ./trait 20000 7    20000 tours de hasard, la graine 7
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../source/dessins/dessins.h"
#include "../source/dessins/poulpe.h"
#include "../source/trait/couleurs.h"
#include "comparer.h"
#include "ecran_type.h"

static int echecs, controles;
static void verifier(bool ok, const char *quoi) { controles++; if (!ok) { echecs++; printf("ÉCHEC  %s\n", quoi); } }
static void effacer(void) { memset(ecran_image, 0, sizeof ecran_image); ecran_sale[0] = ecran_sale[1] = 0; }
static void juger(const char *nom, int e, const char *fichier, int x, int y, int l, int h, double moyen) { controles++; if (!conforme(nom, &ecran_image[e][0][0], 0, fichier, x, y, l, h, moyen)) echecs++; }
static void planche(const char *nom, double moyen) { char f[128]; snprintf(f, sizeof f, "reference/%s.png", nom); juger(nom, HAUT, f, 0, 0, 256, 192, moyen); }
#define V2(...) (pt_t[]){ __VA_ARGS__ }
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))
static int q6(double x) { return (int)lround(x * 64); }

static const char *const TOUTES[4] = { "ABCDEFGHIJKLM", "NOPQRSTUVWXYZ", "0123456789+-.,:", "/%#&?!'()><×·∞" };
static const int GRISES[4] = { BLANC, CLAIR, GRIS_MOT, FAIBLE };

static void lettres_interface(void)
{
    effacer(); vue_t V = vue_interface(HAUT), T = vue_teinte(&V, ROSE), A = vue_teinte(&V, AMBRE);
    for (int i = 0; i < 4; i++) { mot(&V, MOT_7, PX(2), PX(2 + i * 11), TOUTES[i], GRISES[i], GAUCHE); mot(&V, MOT_10, PX(2), PX(48 + i * 13), TOUTES[i], GRISES[i], GAUCHE); mot(&V, FIN_9, PX(2 + (i % 2) * 128), PX(102 + (i >> 1) * 12), TOUTES[i], i % 2 ? GRIS_MOT : BLANC, GAUCHE); }
    static const char *const G[4] = { "ABCDEFG", "JKLMNOP", "STUVWXY", "0123456" };
    for (int i = 0; i < 4; i++) mot(&V, FIN_18, PX(2 + (i % 2) * 128), PX(128 + (i >> 1) * 21), G[i], i % 2 ? GRIS_MOT : BLANC, GAUCHE);
    mot(&T, MOT_7, PX(200), PX(4), "MILIEU", BLANC, MILIEU); mot(&A, MOT_10, PX(252), PX(16), "À DROITE", GRIS_MOT, DROITE);
    mot_barre(&V, MOT_7, PX(200), PX(32), "BARRÉ", FAIBLE, MILIEU); mot_barre(&V, MOT_10, PX(200), PX(72), "Rëd", GRIS_MOT, MILIEU); mot(&V, MOT_7, PX(150), PX(172), "Piano élec. « Œuf » – ½", GRIS_MOT, GAUCHE);
    planche("lettres-interface", MOYEN_INTERFACE);
}
static void lettres_dessin(void)
{
    effacer(); vue_t V = vue_dessin(HAUT, 4, 2); static const int g[4] = { GRIS(15), GRIS(7), GRIS(11), GRIS(5) }; char b[32];
    for (int i = 0; i < 4; i++) texte(&V, 0, 0, PT(6) * i, TOUTES[i], g[i]);
    texte(&V, 2, 0, PT(25), "F#m7", GRIS(15)); texte(&V, 2, PT(30), PT(25), "ABCDEFGHIJ", GRIS(6)); texte(&V, 2, 0, PT(36), "KLMNOPQRSTUVW", GRIS(15)); texte(&V, 3, 0, PT(48), "0123456789", GRIS(15)); texte_a_droite(&V, 0, PT(126), PT(1), "DROITE", GRIS(7));
    V = vue_dessin(HAUT, 4, 128); texte(&V, 4, 0, 0, "REC4", GRIS(15)); texte_au_centre(&V, 3, PT(76), PT(2), "MILIEU", GRIS(6)); texte_au_plus_grand(&V, 0, PT(20), "Orgue de barbarie", 40, GRIS(15), 2);
    bref(b, sizeof b, "Orgue de barbarie", 40); texte(&V, 0, PT(50), PT(24), b, GRIS(7));
    planche("lettres-dessin", MOYEN_DESSIN);
}
static void lettres_tracees(void)
{
    effacer(); vue_t V = vue_dessin(HAUT, 4, 2); texte(&V, 5, 0, 0, "ABCDGQS", GRIS(15)); texte(&V, 5, 0, PT(23), "0123456", GRIS(15)); texte(&V, 5, PT(94), PT(23), "789", GRIS(7));
    V = vue_dessin(HAUT, 4, 98); texte(&V, 6, 0, 0, "F#", GRIS(15)); texte(&V, 7, PT(34), 0, "142", GRIS(15)); texte(&V, 8, PT(80), 0, "68", GRIS(15)); texte_ecart(&V, 2, 0, PT(34), "EHJKMNPRTUVWX", GRIS(15), 1);
    V = vue_zoom(HAUT, 4, 170, 16); texte(&V, 2, 0, 0, "BPM", GRIS(15)); texte(&V, 0, PT(30), 0, "TOUT PETIT", GRIS(15)); V = vue_zoom(HAUT, 100, 168, 24); texte(&V, 0, 0, 0, "A UN ET DEMI", GRIS(15)); texte(&V, 2, PT(60), 0, "YZ?", GRIS(9));
    planche("lettres-tracees", MOYEN_INTERFACE);
}
static void traits_eventail(void)
{
    effacer(); vue_t V = vue_dessin(HAUT, 4, 2);
    for (int i = 0; i < 24; i++)
    {
        double a = i / 24.0 * 2 * M_PI, c = cos(a), s = sin(a); pt_t P[2] = { pt(q6(31 + 6 * c), q6(31 + 6 * s)), pt(q6(31 + 30 * c), q6(31 + 30 * s)) }; trait(&V, P, 2, GRIS(15) - GRIS(1) * (i % 12));
        P[0].x += PT(64); P[1].x += PT(64); trait_tirets(&V, P, 2, GRIS(15), i % 2 ? (tirets_t){ PT(1), PT(1), 0 } : (tirets_t){ PT(3), PT(2), (int16_t)(PT(1) * i / 4) });
    }
    V = vue_dessin(HAUT, 4, 130);
    for (int i = 0; i < 8; i++)
    {
        int x = q6(2 + i * 5.3), y = q6(1 + i * 3.4); ligne(&V, x, PT(1), x, PT(26), GRIS(15) - 16 * i); ligne(&V, PT(46), y, PT(70), y, GRIS(15) - 16 * i);
        trait_epais(&V, V2(pt(PT(76), y), pt(PT(124), y)), 2, GRIS(15), 128 + i * 64);
    }
    planche("traits-eventail", MOYEN_INTERFACE);
}
static void traits_courbes(void)
{
    static pt_t P[ARC_POINTS]; effacer(); vue_t V = vue_dessin(HAUT, 4, 2);
    rond(&V, PT(20), PT(20), PT(18), GRIS(15)); rond(&V, PT(20), PT(20), PT(9), GRIS(7)); rond(&V, PT(20), PT(20), PT(3), GRIS(15));
    trait(&V, P, arc(P, PT(62), PT(20), PT(20), PT(10), 0, TOUR(1), TOUR(0.1)), GRIS(11)); trait(&V, P, arc(P, PT(62), PT(20), PT(8), PT(8), TOUR(0.1), TOUR(0.8), 0), GRIS(15));
    trait(&V, P, bezier(P, pt(PT(90), PT(2)), pt(PT(130), PT(10)), pt(PT(80), PT(30)), pt(PT(124), PT(38)), 24), GRIS(15));
    trait(&V, V2(pt(PT(88), PT(36)), pt(PT(94), PT(6)), pt(PT(100), PT(36)), pt(PT(106), PT(6)), pt(PT(112), PT(36))), 5, GRIS(15)); trait(&V, V2(pt(PT(2), PT(44)), pt(PT(30), PT(60)), pt(PT(4), PT(58))), 3, GRIS(15));
    for (int i = 0; i < 90; i++) P[i] = pt(PT(36 + i), PT(52) - ((PT(8) * sinus(i * 65536 / 30)) >> 14)); trait(&V, P, 90, GRIS(9));
    for (int i = 0; i < 90; i++) P[i] = pt(PT(36 + i), PT(52) + ((PT(8) * sinus(i * 65536 / 30)) >> 14)); trait_degrade(&V, P, 90, GRIS(15), GRIS(1));
    V = vue_dessin(HAUT, 4, 128);
    for (int i = 0; i < 16; i++) grain(&V, q6(3 + i * 4.3), q6(3 + (i % 3) * 2.2), GRIS(15) - (int)lround(12.8 * i));
    carre(&V, PT(80), PT(5), PT(2), PT(2), GRIS(15)); carre(&V, PT(86.3), PT(5.4), PT(3), PT(3), GRIS(15)); carre(&V, PT(94), PT(5), PT(6), PT(3), GRIS(9));
    trait(&V, V2(pt(PT(2), PT(14)), pt(PT(60), PT(14)), pt(PT(60), PT(30)), pt(PT(2), PT(30)), pt(PT(2), PT(14))), 5, GRIS(7)); ligne(&V, PT(4), PT(28), PT(58), PT(16), GRIS(15));
    cacher(&V, P, arc(P, PT(30), PT(22), PT(6), PT(6), 0, TOUR(1), 0)); rond(&V, PT(30), PT(22), PT(6), GRIS(15));
    vue_t F = vue_fenetre(&V, 70, 14, 100, 28); rond(&F, PT(85), PT(14), PT(13), GRIS(15)); ligne(&F, PT(60), PT(28), PT(110), PT(12), GRIS(11)); rond(&V, PT(118), PT(22), PT(7), GRIS(5));
    planche("traits-courbes", MOYEN_INTERFACE);
}
static void traits_interface(void)
{
    static const int8_t TEINTES[7] = { ROSE, LILAS, BLEU, AQUA, MENTHE, AMBRE, ENCRE }; static pt_t P[33];
    effacer(); vue_t V = vue_interface(HAUT), A = vue_teinte(&V, AMBRE), G;
    cadre(&V, PX(4), PX(4), PX(60), PX(40), PX(5), BLANC); cadre(&V, PX(70), PX(4), PX(20), PX(20), PX(4), FOND); cadre(&V, PX(96), PX(4), PX(11), PX(11), PX(1), BLANC); cadre(&A, PX(112), PX(4), PX(40), PX(12), PX(6), CLAIR);
    for (int i = 0; i < 7; i++) { vue_t T = vue_teinte(&V, TEINTES[i]); ligne(&T, PX(160), PX(6 + i * 6), PX(250), PX(6 + i * 6), GRIS(15) - 16 * i); grain(&T, PX(156), PX(6 + i * 6), BLANC); }
    for (int i = 0; i < 6; i++) { G = vue_gras(&V, (int)lround(256 * (0.5 + i * 0.2))); int y = q6(60.5 + i * 6.2); ligne(&G, PX(4), y, PX(120), y, BLANC); }
    G = vue_gras(&A, PART(0.8)); trait_tirets(&G, V2(pt(PX(130), PX(60)), pt(PX(250), PX(60))), 2, BLANC, (tirets_t){ PX(3), PX(3), 0 }); G = vue_gras(&V, PART(0.6)); trait_tirets(&G, V2(pt(PX(130), PX(66)), pt(PX(250), PX(66))), 2, ETEINT, (tirets_t){ PX(1), PX(2), 0 });
    trait_tirets(&V, V2(pt(PX(130), PX(72)), pt(PX(250), PX(90))), 2, BLANC, (tirets_t){ PX(5), PX(3), PX(2) });
    rond(&V, PX(20), PX(120), PX(12), BLANC); rond(&V, PX(50), PX(120), PX(5.5), GRIS_MOT); rond(&V, PX(66), PX(120), PX(2.6), BLANC);
    trait(&V, V2(pt(PX(80), PX(108)), pt(PX(90), PX(114)), pt(PX(80), PX(120)), pt(PX(80), PX(108))), 4, CLAIR); trait(&V, V2(pt(PX(108), PX(108)), pt(PX(102), PX(114)), pt(PX(108), PX(120))), 3, CLAIR);
    for (int i = 0; i < 33; i++) P[i] = pt(PX(120) + PX(i) / 2, PX(114) - ((PX(4.5) * sinus(i * 2048)) >> 14)); trait(&V, P, 33, BLANC);
    ligne(&V, 0, PX(140), PX(256), PX(140), FAIBLE); ligne(&V, PX(-20), PX(150), PX(300), PX(186), CLAIR); ligne(&V, PX(200), PX(100), PX(220), PX(230), CLAIR);
    vider(&V, 100, 145, 40, 40); G = vue_coupe(&V, 110, 150, 20, 30); G.teinte = MENTHE; ligne(&G, PX(100), PX(145), PX(140), PX(185), BLANC);
    planche("traits-interface", MOYEN_INTERFACE);
}

// Un cadre est le même vu dans une glace : aucun coin ne perd un pixel, à toutes les tailles et de tous les rayons.
static void cadres(void)
{
    int pire = 0; vue_t V = vue_interface(HAUT);
    for (int r = 0; r <= 14; r++) for (int l = 12; l < 40; l += 3)
    {
        effacer(); cadre(&V, PX(10), PX(10), PX(l), PX(l + 2), PX(r), BLANC);
        for (int j = 8; j < l + 14; j++) for (int i = 8; i < l + 12; i++)
        {
            int a = ecran_image[HAUT][j][i] >> 3, b = ecran_image[HAUT][j][19 + l - i] >> 3, c = ecran_image[HAUT][21 + l - j][i] >> 3;
            pire = maxi(pire, maxi(absolu(a - b), absolu(a - c)));
        }
    }
    printf("       un cadre et son reflet : %d clartés d'écart au plus\n", pire); verifier(pire <= 7, "les coins d'un cadre se ressemblent");
}

// Un trait est le même que sa table soit déjà en mémoire ou non : on le trace, on remplit les tables d'autres encres, on recommence.
static int au(int a, int b);
static void deux_fois(void)
{
    static uint8_t G[2][ECRAN_H][ECRAN_L]; int autres = 0; vue_t V = vue_interface(HAUT);
    for (int i = 0; i < 1500; i++)
    {
        int gris = au(9, 240), x = au(20, 60) * 64 + au(0, 63), y = au(20, 60) * 64 + au(0, 63); pt_t P[2] = { pt(x, y), pt(x + au(-600, 600), y + au(-600, 600)) }; bool point = i % 5 == 0;
        effacer(); if (point) grain(&V, x, y, gris); else trait(&V, P, 2, gris);
        memcpy(G, ecran_image, sizeof G); ligne(&V, 0, PX(150), PX(200), PX(160), i % 2 ? gris : au(9, 240)); for (int k = 0; k < 20 * (i % 3); k++) ligne(&V, 0, PX(150), PX(200), PX(160), au(9, 240));
        effacer(); if (point) grain(&V, x, y, gris); else trait(&V, P, 2, gris);
        autres += memcmp(G, ecran_image, sizeof G) != 0;
    }
    verifier(!autres, "le même trait, tables pleines ou vides");
}

// --- L'iris -----------------------------------------------------------------------------------------------------------------
static void iris(const char *nom, etat_t E, int age, int position)
{
    static musique_t M; memset(&M, 0, sizeof M); char t[64]; snprintf(t, sizeof t, "iris-%s", nom);
    for (int i = 0; i < 4; i++) M.note[i].age = JAMAIS;
    M.note[1] = (note_jouee_t){ .age = age, .force = 127 }; M.position = (uint32_t)position;
    effacer(); vue_t V = vue_dessin(HAUT, 4, 18); dessin_iris(&V, &E, &M); planche(t, MOYEN_DESSIN);
}
static void les_iris(void)
{
    #define ETAT(a, b, c, d, qui) (etat_t){ .v = { a, b, c, d }, .actif = qui, .piste = 1 }
    iris("repos", ETAT(58, 35, 60, 25, -1), JAMAIS, 0); iris("ouvert", ETAT(100, 100, 100, 100, -1), JAMAIS, 0); iris("ferme", ETAT(0, 0, 0, 0, -1), JAMAIS, 0); iris("resonance", ETAT(82, 78, 20, 0, 1), JAMAIS, 0);
    iris("mordant", ETAT(40, 10, 90, 5, 2), JAMAIS, 0); iris("bruit", ETAT(70, 0, 35, 88, 3), JAMAIS, 0);
    iris("note", ETAT(58, 35, 60, 25, 0), PAS(0.5), PAS(8.5)); iris("note-tardive", ETAT(30, 60, 0, 40, -1), PAS(2.2), PAS(13.2));       // la note de 11, de force 0,7
    // la page Son elle-même
    musique_t M = { .position = PAS(13.95) }; effacer();        // l'instant que montre la maquette à l'arrêt
    vue_t V = vue_dessin(HAUT, 4, 18); etat_t E = { .v = { 66, 0, 0, 14 }, .dits = { "3.2K", "0", "0", "18" }, .actif = 0, .piste = -1 }; dessin_iris(&V, &E, &M);
    juger("son-filtre-haut", HAUT, "../maquette/reference/son-filtre-haut.png", 4, 18, 248, 124, MOYEN_DESSIN);
    verifier(ecran_sale[HAUT] == 0x3fffc && !ecran_sale[BAS], "l'iris salit les bandes du dessin, et elles seules");
}

// --- La pieuvre ---------------------------------------------------------------------------------------------------------------
static const humeur_t HUMEURS[11] = { OUVERTS, CLOS, RIRE, EFFORT, ETOURDI, SURPRIS, MEFIANT, AMOUR, CLIN, LUNETTES, DE_DOS };
static void poulpe_lignes(void)
{
    static pt_t P[CORPS_POINTS], H[8][25]; effacer(); vue_t V = vue_dessin(HAUT, 4, 2);
    static const struct { int r; double rot; } T[5] = { { 2, 0 }, { 3, 0.1 }, { 5, -0.08 }, { 8, 0.04 }, { 11, 0 } };
    for (int i = 0, x = 0; i < 5; x += 2 * T[i++].r + 4)
    {
        poulpe_t C = poulpe(PT(x + T[i].r + 2), PT(32), PT(T[i].r)); C.rot = (int)lround(T[i].rot * 65536); C.ex = (int)lround(256 * (1 + T[i].rot)); C.ey = (int)lround(256 * (1 - T[i].rot));
        trait(&V, P, poulpe_tete(P, &C), GRIS(15)); poulpe_regard(&V, &C, OUVERTS, 0, 0); pt_t q = poulpe_place(&C, 0, PT(20)); grain(&V, q.x, q.y, GRIS(9));
    }
    #define L(...) (const pt_t[]){ __VA_ARGS__ }
    #define A(x, y) { PT(x), PT(y) }
    trait(&V, P, souple(P, L(A(80, 4), A(90, 20), A(104, 2), A(120, 16), A(110, 30)), 5, 8), GRIS(15)); trait(&V, P, onde(P, L(A(80, 40), A(88, 58), A(100, 42), A(112, 60), A(124, 40)), 5, 8), GRIS(15));
    trait(&V, P, adoucir(P, L(A(2, 60), A(12, 44), A(24, 60), A(36, 44), A(60, 58)), 5, PT(1.5)), GRIS(15)); trait(&V, P, adoucir(P, L(A(2, 50), A(12, 38), A(24, 50)), 3, PT(0.7)), GRIS(7));
    V = vue_dessin(HAUT, 4, 128); poulpe_t C = poulpe(PT(30), PT(27), PT(8)), D = poulpe(PT(90), PT(28), PT(11));
    poulpe_huit_bras(H, &C, L(A(2, 4), A(6, 12), A(4, 22), A(12, 30), A(48, 30), A(56, 22), A(54, 12), A(58, 4)), PT(7)); for (int i = 0; i < 8; i++) trait(&V, H[i], 25, GRIS(15 - i));
    trait(&V, P, poulpe_tete(P, &C), GRIS(15)); poulpe_yeux(&V, &D, true, false, PT(1), PT(-1), PT(3), GRIS(12), PT(5)); trait(&V, P, poulpe_tete(P, &D), GRIS(12));
    planche("poulpe-lignes", MOYEN_INTERFACE);
}
static void poulpe_les_corps(void)
{
    effacer(); vue_t V = vue_dessin(HAUT, 4, 2); poulpe_t C = poulpe(PT(22), PT(34), PT(11)); bras_t g = bras_pose(&C), d = g; poulpe_debout(&V, &C, &g, &d, OUVERTS, 0, 0, GRIS(15), false);
    C = poulpe(PT(64), PT(34), PT(11)); C.rot = TOUR(0.02); g = bras_vers(bras_pose(&C).sol, pt(PT(44), PT(20)), PT(5)); d = bras_vers(PT(52), pt(PT(90), PT(50)), PT(8)); poulpe_debout(&V, &C, &g, &d, RIRE, 0, 0, GRIS(15), false);
    C = poulpe(PT(108), PT(34), PT(8)); C.ex = PART(1.1); g = bras_pose(&C); g.pied = PT(2); g.hanche = PT(3); d = bras_vers(bras_pose(&C).sol, pt(PT(124), PT(12)), PT(-4)); poulpe_debout(&V, &C, &g, &d, CLIN, PT(1.5), PT(1), GRIS(9), false);
    V = vue_dessin(HAUT, 4, 128); ligne(&V, 0, PT(12), PT(127), PT(12), GRIS(7)); C = poulpe(PT(20), PT(18), PT(7)); poulpe_nageuse(&V, &C, PART(0.8), TOUR(0.2), PT(24), OUVERTS, 0, 0, GRIS(15), true);
    C = poulpe(PT(60), PT(16), PT(5)); C.rot = TOUR(0.22); poulpe_nageuse(&V, &C, 0, TOUR(0.6), PT(26), EFFORT, 0, 0, GRIS(15), false);
    C = poulpe(PT(104), PT(20), PT(9)); g = d = bras_au_sol(PT(29)); poulpe_debout(&V, &C, &g, &d, SURPRIS, 0, 0, GRIS(15), true);
    planche("poulpe-corps", MOYEN_INTERFACE);
}
static void poulpe_humeurs(void)
{
    static pt_t P[TETE_POINTS]; effacer(); vue_t V = vue_dessin(HAUT, 4, 2), W = vue_dessin(HAUT, 4, 128);
    for (int i = 0; i < 11; i++)
    {
        poulpe_t C = poulpe(PT(10 + (i % 6) * 21), PT(26 + i / 6 * 32), PT(9)); C.rot = (i % 3) * TOUR(0.02); trait(&V, P, poulpe_tete(P, &C), GRIS(7)); poulpe_regard(&V, &C, HUMEURS[i], PT(0.5), PT(-0.5));
        C = poulpe(PT(6 + i * 11), PT(14), PT(4.5)); trait(&W, P, poulpe_tete(P, &C), GRIS(11)); poulpe_regard(&W, &C, HUMEURS[i], 0, 0); C = poulpe(PT(6 + i * 11), PT(28), PT(2.5)); poulpe_regard_ecart(&W, &C, HUMEURS[i], 0, 0, GRIS(9), ECART_YEUX);
    }
    planche("poulpe-humeurs", MOYEN_INTERFACE);
}
static void poulpe_minis(void)
{
    static const int RAYONS[7] = { PT(1.2), PT(1.8), PT(2.4), PT(2.9), PT(3.2), PT(3.4), PT(3.8) }; effacer(); vue_t V = vue_dessin(HAUT, 4, 2);
    ligne(&V, 0, PT(20), PT(127), PT(20), GRIS(5)); ligne(&V, 0, PT(50), PT(127), PT(50), GRIS(5));
    for (int i = 0; i < 8; i++)
    {
        mini_t M = mini_pose((pose_t)i); int y = i == PEND ? 4 : 20; poulpe_mini(&V, PT(8 + i * 16), PT(y), &M);
        M.temps = 128; M.c = -1; M.r = PT(4.2); M.du = PT(0.4); M.dv = PT(-0.3); M.humeur = i & 1 ? CLOS : OUVERTS; M.cache = i != GUETTE; poulpe_mini(&V, PT(8 + i * 16), PT(y + 30), &M);
    }
    V = vue_dessin(HAUT, 4, 128);
    for (int i = 0; i < 7; i++)
    {
        mini_t M = mini_pose(i & 1 ? MARCHE : DEBOUT); M.r = RAYONS[i]; M.rot = i * TOUR(0.01); M.temps = i * 95; poulpe_mini(&V, PT(6 + i * 11), PT(14), &M);
        M = mini_pose(i & 1 ? DORT : ASSISE); M.r = RAYONS[i]; M.temps = i * 179; M.gris = GRIS(9); poulpe_mini(&V, PT(6 + i * 11), PT(29), &M);
    }
    planche("poulpe-minis", MOYEN_INTERFACE);
}

// --- Les calculs, contre la virgule flottante du Mac -----------------------------------------------------------------------------
static void calculs(void)
{
    double pire = 0; for (int i = -70000; i < 140000; i += 7) pire = fmax(pire, fabs(sinus(i) - 16384 * sin(i / 65536.0 * 2 * M_PI))); verifier(pire < 1.5, "sinus");
    pire = 0; for (int i = 0; i < 4000; i++) pire = fmax(pire, fabs(decroit(i) - 256 * exp(-i / 256.0))); verifier(pire < 1, "decroit");
    for (int i = 0; i < 100000; i += 13) { uint32_t n = (uint32_t)i * 42949u; verifier(racine(n) == (uint32_t)sqrt((double)n), "racine"); }
    pire = 0; for (int a = 0; a < 200; a++) for (int b = 0; b < 40; b++) { double q = sin(a * 127.1 + b * 311.7) * 43758.5453, f = (q - floor(q)) * 65536, d = fabs(f - hasard(a, b)); if (d > 32768) d = 65536 - d; pire = fmax(pire, d); } verifier(pire < 1.1, "hasard");
    printf("       hasard : à %.1f / 65536 près de celui de la maquette\n", pire);
}

static void couleurs(void)
{   // le blanc est à peine bleuté, le noir est noir de toutes les teintes, l'accent prend les quatre teintes des Réglages
    bool noir = true, accent = true; static const uint8_t A[NB_ACCENTS] = { ROSE, LILAS, MENTHE, AMBRE };
    for (int t = 0; t < 8; t++) noir &= !couleur(t, 0);
    for (int a = 0; a < NB_ACCENTS; a++) for (int c = 0; c < 32; c++) accent &= couleur(c << 3 | ACCENT, a) == couleur(c << 3 | A[a], 0);
    verifier(noir, "le noir"); verifier(accent, "les quatre accents"); verifier(couleur(31 << 3, 0) == (30 | 31 << 5 | 31 << 10) , "le blanc");
}

// --- Les textes -------------------------------------------------------------------------------------------------------------------
static bool pareil(const uint8_t *a) { return !memcmp(a, ecran_image, sizeof ecran_image); }
static void memes(const char *a, const char *b, int r)
{
    static uint8_t G[2][ECRAN_H][ECRAN_L]; char q[128]; vue_t V = vue_dessin(HAUT, 4, 4);
    effacer(); texte(&V, r, 0, PT(10), a, GRIS(15)); memcpy(G, ecran_image, sizeof G); effacer(); texte(&V, r, 0, PT(10), b, GRIS(15)); snprintf(q, sizeof q, "« %s » s'écrit « %s »", a, b); verifier(pareil(&G[0][0][0]), q);
}
static void textes(void)
{
    char b[32]; memes("Piano élec.", "PIANO ELEC.", 0); memes("Rëd Blue", "RED BLUE", 3); memes("ŒUF æ ß", "OEUF AE SS", 0); memes("« ça » – l’été…", "< CA > - L'ETE.", 0); memes("e\xCC\x81t\xC3\xA9", "ETE", 0); memes("[a]{b};*", "(A)(B),×", 0); memes("\xF0\x9F\x90\x99", "?", 0); memes("\xFF" "A", "?A", 0); memes("moon", "MOON", 2);
    verifier(largeur_texte(2, "F#m7") == 25 && largeur_texte(0, "I") == 1 && largeur_texte(0, "") == -1, "largeurs"); verifier(largeur_mot(MOT_10, "BPM") == PX(30) && largeur_mot(MOT_7, "BPM") == PX(22.5) && largeur_mot(MOT_7, "") == 0, "largeurs en pixels");
    static const struct { const char *nom; int n; const char *attendu; } C[] = { { "Basse tenue", 12, "BASSE TENUE" }, { "Moon And It Went Like", 12, "MOON AND IT" }, { "Accordéonistique", 12, "ACCORDEONIST" }, { "Orgue (vieux et rond)", 12, "ORGUE" }, { "Pad octave", 9, "PAD" } };
    for (int i = 0; i < N(C); i++) { court(b, sizeof b, C[i].nom, C[i].n); if (strcmp(b, C[i].attendu)) printf("       %s : %s\n", C[i].nom, b); verifier(!strcmp(b, C[i].attendu), "court"); }
    bref(b, sizeof b, "Orgue de barbarie", 40); verifier(!strcmp(b, "ORGUE DE"), "bref, au mot"); bref(b, sizeof b, "Accordéonistique", 20); verifier(!strcmp(b, "ACCO"), "bref, à la lettre");
    verifier(!strcmp(nombre(b, -2147483647 - 1, false), "-2147483648") && !strcmp(nombre(b, 12, true), "+12") && !strcmp(nombre(b, 0, true), "0"), "nombre");
}

// --- Au hasard : rien ne sort de sa découpe, tout ce qui change est dit sale, rien ne déborde ----------------------------------------
static uint32_t GRAINE = 1;
static int au(int a, int b) { GRAINE = GRAINE * 1664525u + 1013904223u; return a + (int)((GRAINE >> 8) % (uint32_t)(b - a + 1)); }
static void hasards(int tours)
{
    static uint8_t avant[2][ECRAN_H][ECRAN_L]; static pt_t P[ARC_POINTS]; static uint8_t g[ARC_POINTS]; int dehors = 0, oublies = 0, teintes = 0;
    static const char *const M[] = { "Rëd Blue", "F#m7", "×∞·%&", "0123456789", "", "une phrase bien trop longue pour tenir sur cet écran-là, vraiment", "\xC3", "ÿ?" };
    effacer();
    for (int i = 0; i < tours; i++)
    {
        static const uint8_t ZS[4] = { 16, 24, 31, 32 }; int e = au(0, 1), n = au(0, 3) ? au(0, 9) : au(0, ARC_POINTS - 1), loin = au(0, 5) ? 130 : 511;
        vue_t V = au(0, 2) ? vue_zoom(e, au(-40, 200), au(-40, 150), ZS[au(0, 3)]) : vue_interface(e); V = vue_teinte(&V, au(0, 7)); V = vue_gras(&V, au(60, 500));
        if (!au(0, 2)) V = vue_coupe(&V, au(-10, 250), au(-10, 190), au(0, 120), au(0, 90));
        if (!au(0, 4)) V = vue_fenetre(&V, au(0, 60), au(0, 30), au(20, 127), au(10, 63));
        for (int k = 0; k < n; k++) { P[k] = k && au(0, 1) ? pt(borne(P[k - 1].x + au(-90, 90), -32768, 32767), borne(P[k - 1].y + au(-90, 90), -32768, 32767)) : pt(au(-loin, loin) * 64 + au(0, 63), au(-loin, loin) * 64 + au(0, 63)); g[k] = (uint8_t)au(0, 240); }
        memcpy(avant, ecran_image, sizeof avant); ecran_sale[0] = ecran_sale[1] = 0; int gris = au(0, 240), x = au(-300, 300) * 16, y = au(-200, 300) * 16; bool noir = false;
        switch (au(0, 13))
        {
            case 0: case 1: trait(&V, P, n, gris); break;
            case 2: trait_tirets(&V, P, n, gris, (tirets_t){ (int16_t)au(1, 400), (int16_t)au(1, 400), (int16_t)au(-900, 900) }); break;
            case 3: trait_degrade(&V, P, n, gris, au(0, 240)); break;
            case 4: trait_gris(&V, P, n, g); break;
            case 5: trait_epais(&V, P, n, gris, au(20, 900)); break;
            case 6: trait(&V, P, arc(P, x, y, au(0, 60) * 64, au(0, 60) * 64, au(-65536, 65536), au(-65536, 65536), au(0, 1) * au(0, 65535)), gris); break;
            case 7: grain_gros(&V, x, y, gris, au(10, 1500)); break;
            case 8: carre(&V, x, y, au(0, 900), au(0, 900), gris); break;
            case 9: cadre(&V, x, y, au(1, 250) * 64, au(1, 190) * 64, au(0, 40) * 64, gris); break;
            case 10: cacher(&V, P, n); noir = true; break;
            case 11: vider(&V, au(-50, 260), au(-50, 200), au(-5, 260), au(-5, 200)); noir = true; break;
            case 12: { static const char C[] = { GAUCHE, MILIEU, DROITE }; mot_barre(&V, au(0, 3), au(-100, 300) * 32, au(-30, 220) * 64, M[au(0, N(M) - 1)], gris, C[au(0, 2)]); break; }
            default: texte(&V, (int[]){ 0, 2, 3, 4, 5, 8 }[au(0, 5)], x, y, M[au(0, N(M) - 1)], gris);
        }
        for (int s = 0; s < 2; s++) for (int j = 0; j < ECRAN_H; j++)
        {
            if (!memcmp(avant[s][j], ecran_image[s][j], ECRAN_L)) continue;
            if (!(ecran_sale[s] >> (j >> 3) & 1)) oublies++;
            for (int k = 0; k < ECRAN_L; k++)
            {
                int a = avant[s][j][k], b = ecran_image[s][j][k]; if (a == b) continue;
                if (s != V.ecran || j < V.y0 || j >= V.y1 || k < V.x0 || k >= V.x1) dehors++;
                if (noir ? b != 0 : b < a || (b & 7) != V.teinte) teintes++;
            }
        }
        if (!au(0, 60)) effacer();
    }
    verifier(!dehors, "au hasard : rien ne sort de la découpe"); verifier(!oublies, "au hasard : tout ce qui change est dit sale"); verifier(!teintes, "au hasard : le plus clair l'emporte, de la teinte du crayon");
}

// La pieuvre au hasard : toutes les tailles, toutes les poses, à moitié sortie de l'écran ; rien ne déborde, le trait n'a pas de trou.
static void pieuvres(int tours)
{
    static pt_t P[CORPS_POINTS], G[BRAS_POINTS], D[BRAS_POINTS]; int trous = 0; effacer();
    for (int i = 0; i < tours; i++)
    {
        vue_t V = vue_dessin(HAUT, 4, 18); poulpe_t C = poulpe(au(-40, 170) * 64, au(-40, 110) * 64, au(0, 3) ? au(64, 900) : au(64, 3840)); C.rot = au(-65536, 65536); C.ex = au(150, 350); C.ey = au(150, 350);
        bras_t g = au(0, 1) ? bras_pose(&C) : bras_vers(C.y + au(-20, 40) * 64, pt(au(-60, 190) * 64, au(-60, 120) * 64), au(-12, 12) * 64), d = au(0, 1) ? bras_pose(&C) : bras_vers(C.y + au(-20, 40) * 64, pt(au(-60, 190) * 64, au(-60, 120) * 64), au(-12, 12) * 64);
        const int ng = poulpe_bras(G, &C, -1, &g), nd = poulpe_bras(D, &C, 1, &d), n = poulpe_corps(P, &C, G, ng, D, nd); int loin = 0;
        for (int k = 1; k < n; k++) loin = maxi(loin, longueur(P[k].x - P[k - 1].x, P[k].y - P[k - 1].y));
        // d'un point au suivant, jamais plus que le plus long morceau de ses bras ou un douzième de sa tête, à la part près
        int l = 0; for (int k = 1; k < ng; k++) l = maxi(l, longueur(G[k].x - G[k - 1].x, G[k].y - G[k - 1].y)); for (int k = 1; k < nd; k++) l = maxi(l, longueur(D[k].x - D[k - 1].x, D[k].y - D[k - 1].y));
        if (n > CORPS_POINTS || loin > 2 * l + C.r + PT(2)) trous++;
        humeur_t h = HUMEURS[au(0, 10)];
        switch (au(0, 3))
        {
            case 0: poulpe_debout(&V, &C, &g, &d, h, au(-300, 300), au(-300, 300), au(0, 240), au(0, 1)); break;
            case 1: poulpe_nageuse(&V, &C, au(0, 256), au(-99999, 99999), au(0, 60) * 64, h, au(-300, 300), au(-300, 300), au(0, 240), au(0, 1)); break;
            case 2: { pt_t m[8]; static pt_t H[8][25]; for (int k = 0; k < 8; k++) m[k] = pt(au(-60, 190) * 64, au(-60, 120) * 64); poulpe_huit_bras(H, &C, m, au(-12, 12) * 64); trait(&V, H[i & 7], 25, 200); break; }
            default: { mini_t N = mini_pose((pose_t)au(0, 7)); N.humeur = h; N.r = au(38, 400); N.c = au(0, 1) ? 1 : -1; N.temps = au(0, 1 << 20); N.rot = au(-9000, 9000); N.du = au(-64, 64); N.dv = au(-64, 64); N.gris = au(0, 240); N.cache = au(0, 1); poulpe_mini(&V, C.x, C.y, &N); }
        }
        const int nb = au(0, 40); pt_t Q[40]; static pt_t R[ADOUCI_POINTS]; for (int k = 0; k < nb; k++) Q[k] = pt(au(-60, 190) * 64, au(-60, 120) * 64); if (adoucir(R, Q, nb, au(0, 600)) > ADOUCI_POINTS) trous++;
    }
    bool sorti = false; for (int j = 0; j < ECRAN_H; j++) for (int i = 0; i < ECRAN_L; i++) if ((j < 18 || j >= 142 || i < 4 || i >= 252) && ecran_image[HAUT][j][i]) sorti = true;
    verifier(!trous, "la pieuvre au hasard : son trait n'a pas de trou"); verifier(!sorti, "la pieuvre au hasard : elle reste dans sa vue");
}

int main(int n, char **v)
{
    if (n > 2) GRAINE = (uint32_t)atoi(v[2]);
    calculs(); couleurs(); textes(); lettres_interface(); lettres_dessin(); lettres_tracees(); traits_eventail(); traits_courbes(); traits_interface(); cadres(); deux_fois(); les_iris(); poulpe_lignes(); poulpe_les_corps(); poulpe_humeurs(); poulpe_minis();
    effacer(); ecran_type_bas(); juger("son-filtre-bas", BAS, "../maquette/reference/son-filtre-bas.png", 0, 0, 256, 192, MOYEN_INTERFACE);
    static uint8_t G[2][ECRAN_H][ECRAN_L]; memcpy(G, ecran_image, sizeof G); for (int i = 0; i < 8; i++) ecran_type_case(i); verifier(pareil(&G[0][0][0]), "une case redessinée seule redonne l'écran");
    hasards(n > 1 ? atoi(v[1]) : 6000); pieuvres(n > 1 ? atoi(v[1]) / 3 : 2000);
    printf("%d contrôles, %d échecs\n", controles, echecs); return echecs ? 1 : 0;
}
