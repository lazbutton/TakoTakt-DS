// TakoTakt Lab : l'essai de la page synth_env (fiche L11), sur la fausse DS.
//
// Planche : Synth-Env. Les deux tracés, les trois carrés au stylet (chacun sur
// l'enveloppe choisie), AMP | FILTER au stylet et à la croix.

#include <stdlib.h>

#include "banc.h"

enum { ATTAQUE, CHUTE, RELACHE };
enum { O_AMP, O_FILTRE };

static couleur_t point(int x, int y)
{
    return dessin_image(BAS)[y * LARGEUR + x] | 0x8000;
}

static bool centre(int carre, int *x, int *y)
{
    bool la = kit_centre(CIBLE_POIGNEE, carre, x, y);
    VERIFIER(la, "le carré %d n'est pas là", carre);
    return la;
}

// Les carrés aux places attendues (depuis le coin du graphe), à un pixel près.
static void carres_en(const char *ou, int xa, int xc, int yc, int xr)
{
    int x, y;
    if (centre(ATTAQUE, &x, &y))
        VERIFIER(abs(x - GRAPHE_X - xa) <= 1 && abs(y - GRAPHE_Y - 6) <= 1, "%s : attaque en (%d, %d)", ou, x, y);
    if (centre(CHUTE, &x, &y))
        VERIFIER(abs(x - GRAPHE_X - xc) <= 1 && abs(y - GRAPHE_Y - yc) <= 1, "%s : chute en (%d, %d)", ou, x, y);
    if (centre(RELACHE, &x, &y))
        VERIFIER(abs(x - GRAPHE_X - xr) <= 1 && abs(y - GRAPHE_Y - 62) <= 1, "%s : relâche en (%d, %d)", ou, x, y);
}

// Le carré tiré de (dx, dy) : un réglage, deux pour la chute.
static void tirer(int carre, int dx, int dy)
{
    int x, y;
    if (!centre(carre, &x, &y))
        return;
    banc_glisser(x, y, x + dx, y + dy);
}

static bool plein(int carre)
{
    int x, y;
    return centre(carre, &x, &y) && point(x, y) == (K_BLANC | 0x8000);
}

static void essai(void)
{
    banc_titre("synth_env : la planche");
    banc_demarrer();
    VERIFIER(banc_ouvrir("synth_env"), "la page ne s'ouvre pas");
    banc_capture("Synth-Env");
    // Pad chaud : A 331 ms, D 683 ms, S 100, R 982 ms ; filtre 475, 982, 60, 982.
    carres_en("ampli", 33, 74, 18, 217);
    VERIFIER(page_focus() == 0 && plein(ATTAQUE) && !plein(CHUTE) && !plein(RELACHE), "l'attaque pleine, les autres creux");
    // Les deux tracés : le trait plein de l'ampli à la tenue, l'aire dessous ; le
    // filtre en pointillé.
    VERIFIER(point(GRAPHE_X + 120, GRAPHE_Y + 18) == (K_BLANC | 0x8000), "la tenue de l'ampli en trait plein");
    VERIFIER(point(GRAPHE_X + 120, GRAPHE_Y + 40) == (K_NUIT | 0x8000), "son aire");
    int tirets = 0, trous = 0;
    for (int x = 100; x < 150; x++)
    {
        couleur_t c = point(GRAPHE_X + x, GRAPHE_Y + 36);
        tirets += c == (K_SECOND | 0x8000);
        trous += c == (K_NUIT | 0x8000);
    }
    VERIFIER(tirets >= 15 && trous >= 15, "le filtre en pointillé à sa tenue : %d points, %d trous", tirets, trous);

    banc_titre("synth_env : les trois carrés au stylet");
    int a = son_valeur(P_AA), d = son_valeur(P_AD), s = son_valeur(P_AS), r = son_valeur(P_AR), fa = son_valeur(P_FA);
    int x, y;
    centre(ATTAQUE, &x, &y);
    // Le toucher à côté de son centre ne le déplace pas.
    banc_poser(x + 4, y + 3);
    banc_poser(x + 4, y + 3);
    VERIFIER(son_valeur(P_AA) == a && page_focus() == 0 && k_tenu(CIBLE_POIGNEE, ATTAQUE), "touché : AMP A %d", son_valeur(P_AA));
    for (int k = 1; k <= 8; k++)
        banc_poser(x + 4 + 10 * k / 8, y + 3);
    VERIFIER(son_valeur(P_AA) == a + 10, "dix colonnes : AMP A %d, était %d", son_valeur(P_AA), a);
    VERIFIER(!strcmp(ui_essai_lecture(3), "Was 331 ms."), "en haut, « %s »", ui_essai_lecture(3));
    banc_lever();
    banc_attendre(1);
    VERIFIER(son_valeur(P_AD) == d && son_valeur(P_AS) == s && son_valeur(P_FA) == fa, "les autres ne bougent pas");
    page_focus_poser(1);
    tirer(CHUTE, -8, 10);
    VERIFIER(son_valeur(P_AD) == d - 8 && son_valeur(P_AS) == s - 23, "chute : D %d (%d), S %d (%d)", son_valeur(P_AD), d - 8,
             son_valeur(P_AS), s - 23);
    VERIFIER(page_focus() == 1 && plein(CHUTE) && !plein(ATTAQUE), "la croix sur AMP D : %d", page_focus());
    int yc = 6 + (56 * (127 - son_valeur(P_AS)) + 63) / 127, xc_, yc_;
    centre(CHUTE, &xc_, &yc_);
    VERIFIER(abs(yc_ - GRAPHE_Y - yc) <= 1, "la tenue suit : %d, attendu %d", yc_ - GRAPHE_Y, yc);
    // Sur AMP S, le carré de la chute garde la croix.
    page_focus_poser(2);
    tirer(CHUTE, 0, -5);
    VERIFIER(page_focus() == 2 && son_valeur(P_AS) == s - 23 + 11, "la croix reste sur AMP S : %d, S %d", page_focus(),
             son_valeur(P_AS));
    tirer(RELACHE, -12, 0);
    VERIFIER(son_valeur(P_AR) == r - 12 && page_focus() == 3, "relâche : R %d (%d), croix %d", son_valeur(P_AR), r - 12,
             page_focus());
    VERIFIER(son_valeur(P_AA) == a + 10, "l'attaque n'a pas bougé");

    banc_titre("synth_env : AMP | FILTER");
    banc_demarrer();
    banc_ouvrir("synth_env");
    VERIFIER(banc_presente(CIBLE_ONGLET, O_AMP) && banc_presente(CIBLE_ONGLET, O_FILTRE), "les deux mots se touchent");
    banc_toucher(CIBLE_ONGLET, O_FILTRE);
    VERIFIER(page_focus() == 4, "FILTER : la croix sur FLT A (%d)", page_focus());
    banc_attendre(2);
    carres_en("filtre", 39, 92, 36, 217);
    VERIFIER(plein(ATTAQUE), "l'attaque du filtre pleine");
    banc_capture("Synth-Env-Filter");
    tirer(ATTAQUE, -6, 0);
    VERIFIER(son_valeur(P_FA) == fa - 6 && son_valeur(P_AA) == a, "FLT A %d (%d), AMP A %d", son_valeur(P_FA), fa - 6,
             son_valeur(P_AA));
    int fd = son_valeur(P_FD), fs = son_valeur(P_FS);
    page_focus_poser(5);
    tirer(CHUTE, 6, -4);
    VERIFIER(son_valeur(P_FD) == fd + 6 && son_valeur(P_FS) == fs + 9 && son_valeur(P_AD) == d, "filtre : D %d, S %d",
             son_valeur(P_FD), son_valeur(P_FS));
    int fr = son_valeur(P_FR);
    tirer(RELACHE, 4, 0);
    VERIFIER(son_valeur(P_FR) == fr + 4 && son_valeur(P_AR) == r && page_focus() == 7, "filtre : R %d, croix %d",
             son_valeur(P_FR), page_focus());
    // AMP ramène la même case de l'ampli.
    banc_toucher(CIBLE_ONGLET, O_AMP);
    VERIFIER(page_focus() == 3, "AMP : la croix sur AMP R (%d)", page_focus());
    VERIFIER(plein(RELACHE), "la relâche de l'ampli pleine");
    // Un appui qui finit hors du mot ne fait rien.
    int xm, ym;
    kit_centre(CIBLE_ONGLET, O_FILTRE, &xm, &ym);
    banc_glisser(xm, ym, xm, ym + 40);
    VERIFIER(page_focus() == 3, "glissé hors de FILTER : %d", page_focus());

    banc_titre("synth_env : à la croix");
    page_focus_poser(0);
    banc_attendre(1);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 4, "en bas : FLT A (%d)", page_focus());
    banc_attendre(2);
    int xa, ya;
    centre(ATTAQUE, &xa, &ya);
    // FLT A (moins 6 crans) : l'attaque du filtre, pas celle de l'ampli.
    VERIFIER(xa > GRAPHE_X + 30 && plein(ATTAQUE), "les carrés au filtre : %d", xa);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_RIGHT);
    VERIFIER(page_focus() == 6 && plein(CHUTE), "sur FLT S, le carré de la chute");
    banc_tenir(KEY_A, 2);
    banc_image(KEY_A | KEY_DOWN, false, 0, 0);
    banc_attendre(2);
    int s2 = son_valeur(P_FS), x2, y2;
    centre(CHUTE, &x2, &y2);
    VERIFIER(y2 - GRAPHE_Y == 6 + (56 * (127 - s2) + 63) / 127, "A tenu : la tenue descend, le carré suit (%d)", y2);
    banc_touche(KEY_UP);
    VERIFIER(page_focus() == 2, "en haut : AMP S (%d)", page_focus());

    banc_titre("synth_env : les extrêmes tiennent dans le graphe");
    static const int16_t IDS[] = { P_AA, P_AD, P_AS, P_AR, P_FA, P_FD, P_FS, P_FR };
    for (int v = 0; v <= 127; v += 127)
    {
        for (int i = 0; i < 8; i++)
            son_regler(IDS[i], v);
        banc_attendre(2);
        for (int k = 0; k < 3; k++)
        {
            int xk, yk;
            centre(k, &xk, &yk);
            VERIFIER(xk >= GRAPHE_X + 6 && xk <= GRAPHE_X + 234 && yk >= GRAPHE_Y + 6 && yk <= GRAPHE_Y + 62,
                     "tout à %d : le carré %d en (%d, %d)", v, k, xk, yk);
        }
        banc_capture(v ? "Synth-Env-Long" : "Synth-Env-Court");
    }
    VERIFIER(centre(RELACHE, &x2, &y2) && x2 > GRAPHE_X + 225, "R à 10 s : presque au bout (%d)", x2);
}
ESSAI_PAGE("synth_env", essai)
