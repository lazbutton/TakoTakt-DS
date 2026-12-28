// Un écran du bas type : voir ecran_type.h.
#include "../source/trait/lettres.h"
#include "ecran_type.h"

static const uint8_t PISTES[5] = { ROSE, BLEU, MENTHE, LILAS, AQUA };
static vue_t V, FIN8, FIN6;                                         // le crayon, et ses traits à 0,8 et 0,6 d'épaisseur
static void crayons(void) { V = vue_interface(BAS); FIN8 = vue_gras(&V, PART(0.8)); FIN6 = vue_gras(&V, PART(0.6)); }

// Un mot choisi parmi ses voisins : blanc, souligné de sa teinte.
static void choix(int x, int y, const char *s, bool choisi, int teinte)
{
    int w = mot(&V, MOT_7, x, y, s, choisi ? BLANC : GRIS_MOT, MILIEU);
    vue_t T = vue_teinte(&V, teinte); if (choisi) ligne(&T, x - w / 2, y + PX(11.5), x + w / 2, y + PX(11.5), BLANC);
}

static void reglage(int x, int y, const char *nom, const char *valeur, int part, int depuis, bool choisi, int nb_choix)
{   // part, depuis : de 0 à 256, la jauge et son origine ; nb_choix : autant de cases que de choix
    const int l = 62, h = 39, cx = x + l / 2, a = PX(x + 9), b = PX(x + l - 9), yj = PX(y + h - 3); vue_t T = vue_teinte(&FIN8, ROSE);
    if (choisi) cadre(&V, PX(x + 1), PX(y - 1), PX(l - 2), PX(h + 1), PX(5), BLANC);
    mot(&V, MOT_7, PX(cx), PX(y + 3), nom, choisi ? BLANC : GRIS_MOT, MILIEU);
    mot(&V, FIN_18, PX(cx), PX(y + h - 27), valeur, BLANC, MILIEU);
    if (nb_choix) { for (int i = 0; i < nb_choix; i++) ligne(i ? &FIN6 : &T, a + (b - a) * i / nb_choix + PX(1), yj, a + (b - a) * (i + 1) / nb_choix - PX(1), yj, i ? ETEINT : BLANC); return; }
    int m = mel(a, b, depuis), v = mel(a, b, part);
    ligne(&FIN6, a, yj, b, yj, ETEINT); if (absolu(v - m) > PX(1)) ligne(&T, m, yj, v, yj, BLANC);
    ligne(&FIN8, v, yj - PX(2), v, yj + PX(1), BLANC);
}
static const struct { const char *nom, *valeur; int16_t part, depuis; uint8_t choix; } CASES[8] = {
    { "TYPE", "LP", 0, 0, 5 }, { "CUTOFF", "3.2K", PART(0.66), 0, 0 }, { "RESO", "0", 0, 0, 0 }, { "ENV", "+6", PART(0.551), 128, 0 },
    { "KEY", "64", PART(0.504), 0, 0 }, { "VEL", "20", PART(0.157), 0, 0 }, { "DRIVE", "0", 0, 0, 0 }, { "NOISE", "18", PART(0.142), 0, 0 } };
static void une_case(int i) { reglage(4 + (i % 4) * 62, i < 4 ? 80 : 120, CASES[i].nom, CASES[i].valeur, CASES[i].part, CASES[i].depuis, i == 1, CASES[i].choix); }
void ecran_type_case(int i) { crayons(); vider(&V, 4 + (i % 4) * 62, i < 4 ? 79 : 120, 62, i < 4 ? 41 : 39); une_case(i); }

void ecran_type_bas(void)
{
    crayons();
    // le rail
    static const char *const NOMS[5] = { "CHORDS", "BASS", "ARP", "MELODY", "DRUMS" }; static const uint8_t L5[5] = { 50, 49, 50, 49, 50 };
    for (int t = 0, x = 4; t < 5; x += L5[t++])
    {
        vue_t T = vue_teinte(&V, PISTES[t]); choix(PX(x) + PX(L5[t]) / 2, PX(7), NOMS[t], t == 0, PISTES[t]);
        if (t) grain_gros(&T, PX(x) + PX(L5[t]) / 2, PX(18.5), CLAIR, PART(0.8));
    }
    // le son
    for (int s = -1; s <= 1; s += 2) { int x = s < 0 ? 12 : 244; trait(&V, (pt_t[3]){ pt(PX(x - s * 3), PX(33)), pt(PX(x + s * 3), PX(39)), pt(PX(x - s * 3), PX(45)) }, 3, CLAIR); }
    int w = mot(&V, MOT_10, PX(128), PX(34), "Flûte", BLANC, MILIEU) / 2;
    trait(&V, (pt_t[3]){ pt(w + PX(135), PX(37)), pt(w + PX(139), PX(41.5)), pt(w + PX(143), PX(37)) }, 3, CLAIR);
    static const char *const GROUPES[5] = { "OSC", "FILTER", "ENV", "LFO", "MORE" }; static const uint8_t XG[6] = { 4, 45, 86, 128, 169, 210 };
    for (int g = 0; g < 5; g++) choix(PX(XG[g] + XG[g + 1]) / 2, PX(59), GROUPES[g], g == 1, ROSE);
    rond(&V, PX(228.5), PX(66), PX(2.6), GRIS_MOT); trait(&V, (pt_t[4]){ pt(PX(231), PX(66)), pt(PX(231), PX(56)), pt(PX(236), PX(58.5)), pt(PX(236), PX(61)) }, 4, GRIS_MOT);
    for (int i = 0; i < 8; i++) une_case(i);
    // les onglets
    static const char *const ONGLETS[4] = { "STEPS", "CHORD", "SOUND", "SETUP" }; const int y = 164;
    for (int i = 0; i < 4; i++) mot(&V, MOT_7, PX(24 + i * 44), PX(y + 16), ONGLETS[i], i == 2 ? BLANC : GRIS_MOT, MILIEU);
    for (int j = 0; j < 3; j++) for (int i = 0; i < 4; i++) grain_gros(&V, PX(18 + i * 4), PX(y + 2 + j * 4), GRIS_MOT, PART(0.85));
    static const uint8_t LARGES[3] = { 15, 10, 13 }; for (int j = 0; j < 3; j++) ligne(&V, PX(61), PX(y + 2 + 4 * j), PX(60 + LARGES[j]), PX(y + 2 + 4 * j), GRIS_MOT);
    static pt_t P[33]; for (int i = 0; i < 33; i++) P[i] = pt(PX(104) + PX(i) / 2, PX(y + 6) - ((PX(4.5) * sinus(i * 2048)) >> 14)); trait(&V, P, 33, BLANC);
    static const uint8_t CURSEURS[3][2] = { { 2, 10 }, { 6, 5 }, { 10, 12 } };
    for (int j = 0; j < 3; j++)
    {
        int d = CURSEURS[j][0], k = CURSEURS[j][1]; ligne(&V, PX(149), PX(y + d), PX(163), PX(y + d), GRIS_MOT);
        vider(&V, 148 + k - 2, y + d - 2, 4, 4); rond(&V, PX(148 + k), PX(y + d), PX(2), GRIS_MOT);
    }
    mot(&V, MOT_7, PX(188), PX(y + 7), "R", GRIS_MOT, GAUCHE);
    for (int s = -1; s <= 1; s += 2)
    {
        int x = s < 0 ? 200 : 206, b = y + (s < 0 ? 4 : 16); ligne(&V, PX(x), PX(y + 4), PX(x), PX(y + 16), CLAIR);
        trait(&V, (pt_t[3]){ pt(PX(x - 3), PX(b - s * 3)), pt(PX(x), PX(b)), pt(PX(x + 3), PX(b - s * 3)) }, 3, CLAIR);
    }
    trait(&V, (pt_t[4]){ pt(PX(231), PX(y + 4)), pt(PX(241), PX(y + 10)), pt(PX(231), PX(y + 16)), pt(PX(231), PX(y + 4)) }, 4, CLAIR);
}
