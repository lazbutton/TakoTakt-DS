// L'essai des moments : chacun au début, au milieu et à la fin, puis les états `moment-…` de maquette/reference/, contre la maquette ;
// et n'importe quel temps, n'importe quels mots, sous l'œil des vérificateurs du compilateur.  ./moments [tours] [graine]
#include <stdlib.h>
#include "../source/moments/films.h"
#include "../source/moments/moments.h"
#include "essai.h"
extern const film_t REPOS_[];
#define N(P) ((int)(sizeof(P) / sizeof((P)[0])))

static const motif_t BASSE[] = { { 0, 42, 2 }, { 3, 42, 1 }, { 6, 45, 2 }, { 8, 42, 2 }, { 11, 49, 1 }, { 14, 40, 2 } }, PEU[] = { { 0, 60, 4 }, { 9, 60, 1 } };       // la Basse de musique.js
static const struct { const char *nom; moment_t e; } M[NB_MOMENTS - 2] = {
    { "annonce-coffre", { "Night bus" } }, { "annonce-carillon", { "Minor", "F#" } }, { "annonce-balai", { "Bass" } }, { "annonce-etire", { .valeur = 2, .notes = BASSE, .nb = N(BASSE) } }, { "annonce-copie", { "Bmaj7" } }, { "annonce-oups", { "No Wi-Fi" } },
    { "annonce-oeuf", { "Untitled" } }, { "annonce-casque", { "Carillon grave" } }, { "annonce-loupe", { "Vox loop 2" } }, { "pieuvre-enregistre", { .valeur = 4 } }, { "pieuvre-attend", { "Sodium" } }, { "pieuvre-chut", { "Melody" } }, { "pieuvre-tape", { .valeur = 124 } },
    { "bocal", { "Chorus", "Kept" } }, { "carton-intro", { "Intro" } }, { "carton-verse", { "Verse" } }, { "carton-break", { "Bridge" } }, { "carton-drop", { "Chorus" } }, { "carton-outro", { "Outro" } } };

static vue_t V;
static void un(const char *fichier, int quel, int p, moment_t e) { char n[64]; snprintf(n, sizeof n, "moment-%s", fichier); effacer(); moment(&V, quel, PAS(1) * p, &e); planche(n, MOYEN_DESSIN); }
static void etats(void)
{
    char t[64]; for (int q = 0; q < N(M); q++) { const int d = moment_dure(q) / PAS(1), P[3] = { 0, d >> 1, d - 1 }; for (int i = 0; i < 3; i++) { snprintf(t, sizeof t, "%s-%d", M[q].nom, P[i]); un(t, q, P[i], M[q].e); } }
    #define E(...) (moment_t){ __VA_ARGS__ }
    un("etire-peu", ETIRE, 5, E(.valeur = 16, .notes = PEU, .nb = N(PEU))); un("apprend-1", ENREGISTRE, 5, E(.valeur = 1)); un("tape-98", TAPE, 1, E(.valeur = 98)); un("garde-long", BOCAL, 3, E("2 bars", "captured"));
    un("drop-4", DROP, 4, E("Drop")); un("drop-6", DROP, 6, E("BIG CHORU")); un("drop-9", DROP, 9, E("A")); un("drop-13", DROP, 13, E("Waves II")); un("break-1", BREAK, 1, E("Moonlight")); un("intro-long", INTRO, 12, E("Moonlight")); un("outro-long", OUTRO, 15, E("Last one")); un("verse-long", VERSE, 9, E("Second"));
    static const uint8_t B[][2] = { { 0, 0 }, { 7, 5 }, { 30, 11 }, { 62, 20 }, { 85, 33 }, { 99, 50 }, { 100, 4 } }; for (int i = 0; i < N(B); i++) { snprintf(t, sizeof t, "bouteille-%d", B[i][0]); un(t, BOUTEILLE, B[i][1], E("Night bus", .valeur = B[i][0])); }
    for (int p = 0; p < 10; p += 3) { snprintf(t, sizeof t, "defait-%d", p); un(t, YOYO, p, E("Scene", .valeur = -1)); snprintf(t, sizeof t, "refait-%d", p); un(t, YOYO, p, E("Step 5", .valeur = 1)); }
}

// Les états de la maquette : chaque dessin à son image de repos, qui n'est pas forcément sur un pas (films_repos.c).
static void repos(void)
{
    static const struct { const char *etat; int quel; moment_t e; } R[] = {
        { "moment-efface", BALAI, { "BASS" } }, { "moment-page", ETIRE, { .valeur = 2, .notes = BASSE, .nb = N(BASSE) } }, { "moment-coupe", CHUT, { "BASS" } }, { "moment-apprend", ENREGISTRE, { .valeur = 4 } }, { "moment-copie", COPIE, { "BMAJ7" } }, { "moment-ouvre", ATTEND, { "DEMO" } },
        { "moment-oups", OUPS, { "NO WI-FI" } }, { "moment-garde", BOCAL, { "CHORUS", "KEPT" } }, { "moment-tap", TAPE, { .valeur = 124 } }, { "moment-scene", DROP, { "CHORUS" } }, { "moment-enregistre", COFFRE, { "DEMO" } }, { "accords-ton", CARILLON, { "MAJOR", "B" } }, { "reglages-casque", CASQUE, { "STEREO" } }, { "moment-mac", BOUTEILLE, { "DEMO", .valeur = 62 } }, { "moment-revient", YOYO, { "SCENE", .valeur = -1 } } };
    for (int i = 0; i < N(R); i++)
    {
        char f[96]; snprintf(f, sizeof f, "../maquette/reference/%s-haut.png", R[i].etat); effacer(); const moment_t *e = &R[i].e;
        if (R[i].quel == BOUTEILLE || R[i].quel == YOYO) { const musique_t T = { .horloge = R[i].quel == YOYO ? PAS(0.34 * 140 / 15) : PAS(6.6) }; const etat_t Q = { .v = { e->valeur }, .nom = e->mot, .actif = -1, .piste = -1 }; (R[i].quel == YOYO ? dessin_yoyo : dessin_bouteille)(&V, &Q, &T); }
        else if (R[i].quel == CARILLON || R[i].quel == CASQUE) moment(&V, R[i].quel, REPOS, e); else moment_du_film(&V, &REPOS_[R[i].quel], R[i].quel, 0, e);
        juger(R[i].etat, f, 4, 18, 248, 124, MOYEN_DESSIN);
    }
}

// N'importe quel temps, n'importe quels mots : rien ne sort de la place, rien ne déborde ; la même image pour le même instant.
static void hasards(int tours)
{
    static const char *const MOTS[] = { "", "A", "un nom bien trop long pour tenir où que ce soit sur cet écran", "Rëd Blue", "×∞·×∞·×∞·×", "\xC3", "\xF0\x9F\x90\x99\x80\x80", "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW", "   ", "a b c d e f g h i j k l m n o p", "(entre parenthèses)", "F#m7" }; static const int32_t TEMPS[] = { REPOS, INT32_MIN + 1, -1, 0, 255, 256, INT32_MAX };
    static uint8_t G[ECRAN_H][ECRAN_L]; int dehors = 0, vides = 0, autres = 0, mauvais = 0;
    for (int i = 0; i < tours; i++)
    {
        motif_t n[40]; for (int k = 0; k < 40; k++) n[k] = (motif_t){ (uint8_t)au(0, 255), (uint8_t)au(0, 255), (uint8_t)au(0, 255) };
        const moment_t e = { au(0, 5) ? MOTS[au(0, N(MOTS) - 1)] : 0, au(0, 5) ? MOTS[au(0, N(MOTS) - 1)] : 0, (int16_t)(au(0, 2) ? au(0, 100) : au(-32768, 32767)), n, (uint8_t)au(0, 40) }; const int q = au(0, 30) ? au(0, NB_MOMENTS - 1) : au(-3, 40); const int32_t t = au(0, 3) ? au(-300, 9000) : TEMPS[au(0, N(TEMPS) - 1)];
        effacer(); moment(&V, q, t, &e); bool rien = true; mauvais += moment_dure(q) < 0 || moment_image(q, t) < 0;
        for (int j = 0; j < ECRAN_H; j++) for (int k = 0; k < ECRAN_L; k++) if (ecran_image[HAUT][j][k]) { rien = false; if (j < 18 || j >= 142 || k < 4 || k >= 252) dehors++; }
        if (q >= 0 && q < NB_MOMENTS) vides += rien;
        if (t >= 0 && t < 9000 && i % 8 == 0) { memcpy(G, ecran_image[HAUT], sizeof G); effacer(); moment(&V, q, t / 256 * 256, &e); autres += memcmp(G, ecran_image[HAUT], sizeof G) != 0; }
    }
    verifier(!dehors, "au hasard : rien ne sort de la place du dessin"); verifier(!vides, "au hasard : il y a toujours une image"); verifier(!autres, "au hasard : une image par pas"); verifier(!mauvais, "au hasard : une durée, une image");
    verifier(moment_dure(BOUTEILLE) == 0 && moment_dure(COFFRE) == PAS(12) && moment_image(CASQUE, REPOS) == 16 && moment_image(COFFRE, INT32_MAX) == 11, "les durées");
}
int main(int n, char **v) { if (n > 2) GRAINE = (uint32_t)atoi(v[2]); V = vue_dessin(HAUT, 4, 18); etats(); repos(); hasards(n > 1 ? atoi(v[1]) : 4000); return bilan(); }
