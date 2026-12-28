// PROJET, LA CARTE : une étagère de disques vus par la tranche (`maquette/dessins-ds/disques.js`). Celui qu'on a choisi se montre de
// face, son disque sort de la pochette, le voisin s'appuie dessus ; un point au-dessus d'une tranche : le morceau ouvert.
// v : le rang du choisi ; nom : le sien ; plus : un disques_t.
//
// L'écart avec la maquette : la liste du jeu ne lit que les noms. Les tranches sont donc toutes de même taille, et le tempo, la
// tonalité et la rotation du disque ne se disent que du morceau ouvert. Elle n'a pas de cachette ici (la maquette non plus).
#include <string.h>
#include "dessins.h"
#include "disques.h"

#define BAS_ PT(48)
#define COTE 27
#define PENCHE PT(5)
#define HAUTE PT(21.5)
#define VUS 15              // les tranches montrées, autour du choisi

// La pochette : un dessin de quelques traits, toujours le même pour le même nom, tel que l'écran l'écrit (sans accent ni minuscule)
static void pochette(const vue_t *V, int x, int y, const char *nom, int gris)
{
    uint32_t somme = 0;
    for (const uint8_t *p = (const uint8_t *)nom; *p;)          // la somme des signes (et non des octets), comme la maquette
    {
        uint32_t u = *p++;
        if (u >= 0xC0)
        {
            u &= u >= 0xE0 ? 0x0F : 0x1F;
            while ((*p & 0xC0) == 0x80)
                u = u << 6 | (*p++ & 0x3F);
        }
        if (u >= 0xC0 && u <= 0xFF)
            u = (uint8_t)"AAAAAAACEEEEIIIIDNOOOOOxOUUUUYPSAAAAAAACEEEEIIIIDNOOOOO/OUUUUYPY"[u - 0xC0];
        else if (u >= 'a' && u <= 'z')
            u -= 32;
        somme += u;
    }
    const int cx = x + PT(13), cy = y + PT(13);
    pt_t *P = brouillon;
    switch (somme % 5)
    {
    case 0:
        rond(V, cx, cy, PT(7), gris);
        ligne(V, x + PT(3), y + PT(13), x + PT(23), y + PT(13), gris);
        break;
    case 1:
        for (int k = 0; k < 4; k++)
            ligne(V, x + PT(5), y + PT(7) + k * PT(4), x + PT(21) - k * PT(4), y + PT(7) + k * PT(4), gris);
        break;
    case 2:
        P[0] = pt(cx, y + PT(5)); P[1] = pt(x + PT(22), y + PT(21)); P[2] = pt(x + PT(4), y + PT(21)); P[3] = P[0];
        trait(V, P, 4, gris);
        break;
    case 3:
        for (int r = 3; r <= 9; r += 3)
            trait(V, P, arc(P, cx, y + PT(19), PT(r), PT(r), TOUR(-0.25), TOUR(0.25), 0), gris);
        break;
    default:
        rond(V, x + PT(10), cy, PT(6), gris);
        rond(V, x + PT(16), cy, PT(6), gris);
    }
}

void dessin_disques(const vue_t *V, const etat_t *E, const musique_t *M)
{
    const disques_t *D = E->plus;
    const char *nom = E->nom ? E->nom : "";
    const int i = borne(E->v[0], 0, maxi(0, D->nb - 1)), vus = mini(D->nb, VUS), premier = borne(i - VUS / 2, 0, maxi(0, D->nb - VUS));
    char t[24];

    // l'étagère, puis les tranches ; le choisi prend la place qui reste
    ligne(V, 0, BAS_ + PT(1), PT(127), BAS_ + PT(1), GRIS(7));
    const int trou = PT(128) - maxi(0, vus - 1) * PT(5);
    int x = 0, X = 0;
    pt_t *P = brouillon;
    for (int k = premier; k < premier + maxi(1, vus); k++)
    {
        if (k == i)
        {
            X = x + (k > premier ? PENCHE : 0);
            x += trou;
            continue;
        }
        const int d = k == i - 1 ? PENCHE : 0;      // le voisin s'appuie sur la pochette ; les autres sont droits
        P[0] = pt(x, BAS_); P[1] = pt(x + d, BAS_ - HAUTE); P[2] = pt(x + PT(2) + d, BAS_ - HAUTE); P[3] = pt(x + PT(2), BAS_);
        trait(V, P, 4, GRIS(8));
        if (k == D->ouvert)
            grain(V, x + PT(1) + d, BAS_ - HAUTE - PT(3), GRIS(15));
        x += PT(5);
    }
    souffler();

    // le choisi : sa pochette de face, le disque qui en sort
    const int py = BAS_ - PT(COTE), cx = X + PT(COTE + 3), cy = py + PT(13);
    P[0] = pt(X, py); P[1] = pt(X + PT(COTE - 1), py); P[2] = pt(X + PT(COTE - 1), BAS_ - PT(1)); P[3] = pt(X, BAS_ - PT(1)); P[4] = P[0];
    trait(V, P, 5, GRIS(15));
    pochette(V, X, py, nom, GRIS(10.5));
    const vue_t F = vue_fenetre(V, X / PT(1) + COTE, 0, 127, 63);
    rond(&F, cx, cy, PT(12), GRIS(12));
    rond(&F, cx, cy, PT(3), GRIS(12));
    grain(&F, cx, cy, GRIS(15));
    rond(&F, cx, cy, PT(8), GRIS(4.5));
    const int a = TOUR(0.62) + (i == D->ouvert ? (int)(M->position * 16u & 0xFFFF) : 0);      // un tour en quatre mesures, son tempo
    for (int k = 0; k < 2; k++)
        trait(&F, P, arc(P, cx, cy, PT(8), PT(8), a + k * TOUR(0.5), a + k * TOUR(0.5) + TOUR(0.14), 0), GRIS(12));

    // son nom, puis ses réglages
    court(t, sizeof(t), nom, 17);
    for (int n = 16; n > 1 && largeur_texte(2, t) > 124; n--)      // (des lettres larges : il tient dans l'écran)
        court(t, sizeof(t), nom, n);
    const int r = largeur_texte(3, t) <= 126 ? 3 : 2;
    texte(V, r, PT(1), r == 3 ? PT(1) : PT(3), t, GRIS(15));
    texte_au_centre(V, 0, PT(16), PT(52), "SONG", GRIS(7));
    char *q = nombre(t, i + 1, false);
    q += strlen(q);
    *q++ = '/';
    nombre(q, maxi(1, D->nb), false);
    texte_au_centre(V, 0, PT(16), PT(59), t, GRIS(15));
    texte_au_centre(V, 0, PT(48), PT(52), "SORT", GRIS(7));
    texte_au_centre(V, 0, PT(48), PT(59), "NAME", GRIS(15));
    if (i == D->ouvert)
    {
        nombre(t, D->tempo, false);
        texte_a_droite(V, 3, PT(126), PT(51), t, GRIS(15));
        texte(V, 0, PT(96 - largeur_texte(0, D->ton)), PT(57), D->ton, GRIS(7));
    }
}
