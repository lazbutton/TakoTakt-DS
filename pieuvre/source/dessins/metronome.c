// RÉGLAGES, LECTURE : TEMPO, SWING : un métronome (`maquette/dessins/metronome.js`). Le poids descend sur le bras quand le tempo
// monte ; le bras bat la mesure et laisse ses dernières places derrière lui ; le swing allonge sa course d'un côté, en place et en
// temps. Au bout, les douze notes : celles de la gamme brillent, la tonique est la plus haute.
// v : TEMPO, SWING, la tonique (0 à 11), le mode (0 à 6) ; dits : TEMPO, SWING, la tonalité, le mode ; plus : un lecture_t.
//
// Sans la cachette de la maquette : la page n'en demande pas. Les nombres grandissent sans que rien n'avance par sauts (la HD de la
// maquette). À l'arrêt, le bras est là où la maquette le montre.
#include "lecture.h"

#define CX PT(32)
#define CY PT(48)
#define BRAS PT(39)
#define NOTES PT(45)

// Les notes de chaque mode, un bit chacune, la tonique d'abord (l'ordre du jeu : majeur, mineur, dorien, phrygien, lydien, mixolydien,
// mineur harmonique)
static const uint16_t GAMMES[7] = { 0xAB5, 0x5AD, 0x6AD, 0x5AB, 0xAD5, 0x6B5, 0x9AD };
// ln(tempo / 40) / ln 6, en 1/256, de dix en dix : 40 à 240
static const uint16_t LOG_TEMPO[21] = { 0, 32, 58, 80, 99, 116, 131, 145, 157, 168, 179, 189, 198, 207, 215, 223, 230, 237, 244, 250, 256 };

static int lg_tempo(int tempo)
{
    const int t = borne(tempo, 40, 240) - 40, i = t / 10, r = t % 10;
    return i >= 20 ? 256 : LOG_TEMPO[i] + (LOG_TEMPO[i + 1] - LOG_TEMPO[i]) * r / 10;
}

// L'angle du bras à la place `p` (1/256 de pas) : une période de huit pas, l'aller d'une part `us` sur 2048, adouci aux deux bouts.
static int angle(int32_t p, int g, int d, int us)
{
    const int u = (int)(((p % 2048) + 2048) % 2048), k = u < us ? u * 32768 / us : 32768 - (u - us) * 32768 / (2048 - us);
    return -g + (((g + d) * (16384 - cosinus(k))) >> 15);
}

void dessin_metronome(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const lecture_t *L = E->plus;
    const int tempo = maxi(E->v[0], 1), swing = borne(E->v[1], 50, 75), ton = E->v[2], actif = E->actif;
    const bool libre = actif < 0;
    // la course : à 50, la même des deux côtés ; au-delà, plus longue à droite, et plus lente (0,098 tour, ± le swing)
    const int g = TOUR(0.098) - (swing - 50) * 105, d = TOUR(0.098) + (swing - 50) * 92, us = 2048 * swing / 100;
    const int32_t p = L && L->joue ? (int32_t)M->position : (tempo * 25549 + 70) / 140;     // à l'arrêt : secondes(99,8) de la maquette
    const int a = angle(p, g, d, us), c = actif == 0 ? PART(0.42) : 256;
    pt_t *P = brouillon;

    // les douze notes, d'un bout à l'autre de la course
    const int haute = libre ? 256 : actif == 1 ? PART(0.8) : PART(0.5);
    const uint16_t gamme = GAMMES[borne(E->v[3], 0, 6)];
    for (int k = 0; k < 12; k++)
    {
        const int q = -g + (g + d) * k / 11;
        if (k == ton)
        {
            P[0] = sur(CX, CY, NOTES - PT(1), q);
            P[1] = sur(CX, CY, NOTES + PT(2), q);
            trait(V, P, 2, GRIS(15) * haute >> 8);
        }
        else
        {
            const pt_t n = sur(CX, CY, NOTES, q);
            grain(V, n.x, n.y, (gamme >> ((k - ton + 12) % 12) & 1 ? GRIS(12) : GRIS(4)) * c >> 8);
        }
    }
    // la caisse
    static const pt_t CAISSE[5] = { { PT(25), PT(38) }, { PT(39), PT(38) }, { PT(45), PT(54) }, { PT(19), PT(54) }, { PT(25), PT(38) } };
    trait(V, CAISSE, 5, libre ? GRIS(8) : GRIS(4));

    // le bras : ses dernières places, puis lui
    static const uint8_t TRAINE[4] = { GRIS(9), GRIS(7), GRIS(5), GRIS(3) };
    const int part = actif < 0 || actif == 1 ? 256 : PART(0.6);
    int vu = a;
    for (int k = 1, n = 0; k < 60 && n < 4; k++)
    {
        const int q = angle(p - k * 64 / 5, g, d, us);
        if (absolu(q - vu) < 1177) continue;               // 4,4 points au bout du bras
        vu = q;
        P[0] = sur(CX, CY, PT(20), q);
        P[1] = sur(CX, CY, BRAS, q);
        trait(V, P, 2, TRAINE[n++] * part >> 8);
    }
    P[0] = pt(CX, CY);
    P[1] = sur(CX, CY, BRAS, a);
    trait(V, P, 2, maxi(GRIS(15) * (actif < 0 || actif == 1 ? 256 : PART(0.42)) >> 8, GRIS(9)));
    const pt_t poids = sur(CX, CY, mel(BRAS - PT(5), PT(13), lg_tempo(tempo)), a);
    int n = arc(P, poids.x, poids.y, PT(3), PT(3), 0, TOUR(1), 0);
    cacher(V, P, n);
    rond(V, poids.x, poids.y, PT(3), GRIS(15) * (actif < 0 || actif == 0 ? 256 : PART(0.6)) >> 8);
    n = arc(P, CX, CY, PT(1), PT(1), 0, TOUR(1), 0);
    cacher(V, P, n);
    rond(V, CX, CY, PT(1), libre ? GRIS(11) : GRIS(6));
    souffler();

    // le nombre en très grand, puis la tonalité et le mode
    char t[8], t2[8], t3[8];
    texte_a_droite(V, 7, PT(126), PT(1), dit(E, actif == 1 ? 1 : 0, t), GRIS(15));
    const char *K = dit(E, 2, t2), *G = dit(E, 3, t3);
    const int l = largeur_texte(0, G), x = mini(127 - l, 112 - (l >> 1)), k = largeur_ecart(3, K, 2);
    texte_ecart(V, 3, PT(mini(79 - (k >> 1), x - 3 - k)), PT(38), K, gris_nombre(actif, 2), 2);
    texte(V, 0, PT(x), PT(46), G, gris_nombre(actif, 3));
    static const char *const NOMS[4] = { "TEMPO", "SWING", "KEY", "SCALE" };
    for (int i = 0; i < 4; i++)
        texte_au_centre(V, 0, PT(16 + i * 32 - (i == 2 ? 1 : 0)), PT(58), NOMS[i], gris_mot(actif, i));
}
