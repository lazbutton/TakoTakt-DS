// Le banc du crayon : il écrit ses chiffres au journal de melonDS (outils/mesurer.sh). Rien ne joue : ce sont les coûts seuls.
#include <string.h>
#include "banc.h"
#include "../../source/dessins/dessins.h"
#include "../../source/trait/ecrans.h"
#include "../../source/trait/tables.h"
#include "../../source/trait/tampon.h"
#include "../../essais/ecran_type.h"
#include "donnees.h"
#include "../../source/ui/profil.h"

// Une page du banc d'avant : ses traits, en 1/16 de pixel, avec leur clarté.
static void page(const vue_t *V, const int16_t *d)
{
    static pt_t P[400]; static uint8_t gris[32]; if (!gris[31]) for (int i = 0, g = 0; i < 32; i++) { while (g < 240 && T_CLARTE[g] < i * 8) g++; gris[i] = (uint8_t)g; }
    for (int n; (n = *d++) != 0; ) { int g = gris[*d]; d += 2; for (int i = 0; i < n; i++, d += 2) P[i] = pt(d[0] * 4, d[1] * 4); trait(V, P, n, g); }
}

static void bulle(const vue_t *V, int x, int y, int gris, int quoi) { (void)quoi; rond(V, x, y, PT(1.55), gris); }

int main(void)
{
    consoleDebugInit(DebugDevice_NOCASH); ecrans_init(); for (int i = 0; i < 30; i++) swiWaitForVBlank();
    vue_t H = vue_interface(HAUT), B = vue_interface(BAS), D = vue_dessin(HAUT, 4, 18); musique_t M = { 0 };

#ifdef MESURE_PROFIL
    profil_debut(); profil_vu = true;
#endif
#if defined(SEUL)
    SEUL();
#elif !defined(CRAYON_SEUL)
    banc_accords(); banc_lecture(); banc_midi(); banc_projet(); banc_jouer(); banc_tenir(); banc_son(); banc_env(); banc_sons(); banc_futs();
    banc_pas();
#endif
#ifdef MESURE_PROFIL
    profil_fin();
#endif
#ifndef CRAYON_SEUL
    fprintf(stderr, "Fini.\n"); banc_poulpe(); banc_moments();
#endif

    // l'iris qui vit : une mesure, dix images par seconde, la coupure qui tourne, une note toutes les trois doubles croches
    unsigned somme = 0, pire = 0, lent = 0; enum { IMAGES = 20 };
    for (int i = 0; i < IMAGES; i++)
    {
        etat_t E = { .v = { (int16_t)(20 + i * 4), (int16_t)(i * 10 % 100), (int16_t)(i * 14 % 100), 40 }, .actif = i & 1 ? 0 : -1, .piste = 1 };
        M.position = (uint32_t)PAS(i * 0.8); M.note[1] = (note_jouee_t){ .age = (int32_t)(M.position % PAS(3)), .force = 110 };
        debut(); vider_vue(&D); dessin_iris(&D, &E, &M); unsigned u = us(1); if (i) { somme += u; if (u > pire) pire = u; } else lent = u;
        swiWaitForVBlank(); ecrans_envoyer();
    }
    fprintf(stderr, "l'iris anime, lettres comprises : %u us en moyenne, %u au pire, %u la premiere fois\n", somme / (IMAGES - 1), pire, lent);
    etat_t E = { .v = { 66, 0, 0, 14 }, .dits = { "3.2K", "0", "0", "18" }, .actif = 0, .piste = -1 };
    debut(); for (int i = 0; i < TOURS; i++) { vider_vue(&D); dessin_iris(&D, &E, &M); } fprintf(stderr, "l'iris de la page Son : %u us\n", us(TOURS));
    etat_t P = { .v = { 100, 100, 100, 100 }, .actif = -1, .piste = -1 };
    debut(); for (int i = 0; i < TOURS; i++) { vider_vue(&D); dessin_iris(&D, &P, &M); } fprintf(stderr, "l'iris au plus charge : %u us\n", us(TOURS));
    debut(); for (int i = 0; i < TOURS; i++) vider_vue(&D); fprintf(stderr, "  dont vider sa place : %u us\n", us(TOURS));
    debut(); for (int i = 0; i < TOURS; i++) { texte(&D, 0, 0, 0, "CUTOFFRESODRIVENOISE", BLANC); texte(&D, 3, 0, PT(10), "3.2K 0 0 18", BLANC); } fprintf(stderr, "  dont ses lettres : %u us\n", us(TOURS));

    debut(); for (int i = 0; i < TOURS; i++) { vider_vue(&B); ecran_type_bas(); } fprintf(stderr, "un ecran du bas entier (Son, Filtre), lettres comprises : %u us\n", us(TOURS));
    debut(); for (int i = 0; i < TOURS; i++) ecran_type_case(1); fprintf(stderr, "une case de reglage, son cadre compris : %u us\n", us(TOURS));
    static const char DIX[] = "SOUNDSTEPS";
    static const struct { uint8_t taille; const char *nom; } T[4] = { { MOT_7, "MOT_7" }, { MOT_10, "MOT_10" }, { FIN_9, "FIN_9" }, { FIN_18, "FIN_18" } };
    for (int k = 0; k < 4; k++) { debut(); for (int i = 0; i < TOURS * 10; i++) mot(&B, T[k].taille, PX(4), PX(4 + i % 10 * 17), DIX, GRIS_MOT, GAUCHE); fprintf(stderr, "cent lettres, %s : %u us\n", T[k].nom, us(TOURS)); }
    debut(); for (int i = 0; i < TOURS * 10; i++) texte(&D, 0, 0, PT(i % 10 * 6), DIX, GRIS(7)); fprintf(stderr, "cent lettres de dessin, petites : %u us\n", us(TOURS));
    debut(); for (int i = 0; i < TOURS; i++) texte(&D, 8, 0, 0, "128", GRIS(15)); fprintf(stderr, "trois chiffres traces, r = 8 : %u us\n", us(TOURS));

    debut(); for (int i = 0; i < TOURS; i++) { ecran_salir(BAS, 0, 191); ecrans_envoyer(); } fprintf(stderr, "envoyer un ecran : %u us\n", us(TOURS));
    debut(); for (int i = 0; i < TOURS; i++) { ecran_salir(HAUT, 18, 141); ecrans_envoyer(); } fprintf(stderr, "envoyer un dessin : %u us\n", us(TOURS));
    debut(); for (int i = 0; i < TOURS; i++) { ecran_salir(BAS, 79, 119); ecrans_envoyer(); } fprintf(stderr, "envoyer une rangee de cases : %u us\n", us(TOURS));

    debut(); for (int i = 0; i < TOURS; i++) { ecran_salir_de(HAUT, 179, 190, 90, 146); ecrans_envoyer(); } fprintf(stderr, "envoyer les niveaux du pied : %u us\n", us(TOURS));

    static volatile int s; debut(); for (int i = 0; i < 1000; i++) s = s + sinus(i * 67); fprintf(stderr, "mille sinus : %u us\n", us(1));
    debut(); for (int i = 0; i < 100; i++) s = s + hasard(i, 3); fprintf(stderr, "cent hasards : %u us\n", us(1));
    static pt_t A[ARC_POINTS]; debut(); for (int i = 0; i < 100; i++) arc(A, PT(64), PT(25), PT(25), PT(25), 0, TOUR(1), 0); fprintf(stderr, "un cercle de 25 points, calcule : %u us\n", us(100));
    debut(); for (int i = 0; i < 100; i++) rond(&D, PT(64), PT(25), PT(25), BLANC); fprintf(stderr, "le meme, calcule et trace : %u us\n", us(100));
    debut(); for (int i = 0; i < 100; i++) cacher(&D, A, arc(A, PT(64), PT(32), PT(25), PT(25), 0, TOUR(1), 0)); fprintf(stderr, "le meme, cache : %u us\n", us(100));

    // le trait lui-même
    debut(); for (int i = 0; i < 100; i++) ligne(&B, PX(4), PX(10), PX(204), PX(10), BLANC); unsigned plat = us(100); debut(); for (int i = 0; i < 100; i++) ligne(&B, PX(10), PX(4), PX(10), PX(154), BLANC); unsigned debout = us(100);
    debut(); for (int i = 0; i < 100; i++) ligne(&B, PX(4), PX(10), PX(204), PX(90), BLANC); unsigned couche = us(100); debut(); for (int i = 0; i < 100; i++) ligne(&B, PX(10), PX(4), PX(70), PX(154), BLANC); unsigned raide = us(100);
    fprintf(stderr, "une droite : a plat, 200 pixels %u us ; debout, 150 pixels %u us ; penchee, 200 colonnes %u us ; raide, 150 rangees %u us\n", plat, debout, couche, raide);
    debut(); for (int i = 0; i < 1000; i++) ligne(&B, PX(4), PX(10), PX(9), PX(12), BLANC); fprintf(stderr, "un segment de 5 pixels et ses deux bouts : %u ns\n", us(1)); debut(); for (int i = 0; i < 1000; i++) grain(&B, PX(40), PX(10), BLANC); fprintf(stderr, "un grain : %u ns\n", us(1));

    debut(); for (int i = 0; i < 100; i++) trait_tirets(&D, (pt_t[2]){ pt(PT(4), PT(10)), pt(PT(104), PT(50)) }, 2, BLANC, (tirets_t){ PT(1), PT(1), 0 }); fprintf(stderr, "une droite penchee en tirets, 194 colonnes : %u us\n", us(100));
    debut(); for (int i = 0; i < 100; i++) rond(&D, PT(40), PT(20), PT(1.55), BLANC); fprintf(stderr, "un rond de six pixels : %u us\n", us(100));
    debut(); for (int i = 0; i < 100; i++) tampon(&D, bulle, 0, PT(40), PT(20), i & 1 ? GRIS(15) : GRIS(9), (boite_t){ PT(-2.2), PT(-2.2), PT(2.2), PT(2.2) }); fprintf(stderr, "le meme en tampon : %u us\n", us(100));

    // les six pages du banc d'avant, les memes traits
    for (int i = 0; i < NB_LOTS; i++) { memset(ecran_image[HAUT], 0, sizeof ecran_image[HAUT]); debut(); for (int k = 0; k < 2; k++) page(&H, LOTS[i].d); unsigned u = us(2); fprintf(stderr, "avant : %s %s, %d segments : %u us\n", LOTS[i].page, LOTS[i].quoi, LOTS[i].seg, u); }

    // et l'image, pour qui la regarde
    vider_vue(&H); vider_vue(&B); dessin_iris(&D, &E, &M); ecran_type_bas(); swiWaitForVBlank(); ecrans_envoyer();
    // ce que la puce a reçu : les deux images et la palette, relues dans la mémoire vidéo
    const uint16_t *v[2] = { (const uint16_t *)bgGetGfxPtr(3), (const uint16_t *)bgGetGfxPtr(7) }; int faux = 0;
    for (int e = 0; e < 2; e++) for (int i = 0; i < ECRAN_L * ECRAN_H / 2; i++) faux += v[e][i] != ((const uint16_t *)ecran_image[e])[i];
    for (int i = 0; i < 256; i++) faux += (BG_PALETTE[i] != couleur(i, ACCENT_ROSE)) + (BG_PALETTE_SUB[i] != couleur(i, ACCENT_ROSE));
    fprintf(stderr, "a l'ecran : %d valeurs fausses ; modes %08x et %08x, fonds %04x et %04x\n", faux, (unsigned)REG_DISPCNT, (unsigned)REG_DISPCNT_SUB, REG_BG3CNT, REG_BG3CNT_SUB);
    fprintf(stderr, "Fini.\n"); while (1) swiWaitForVBlank();
}
