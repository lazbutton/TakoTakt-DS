// Essai de l'app de l'iPad mini sans sa coque : la disposition et les doigts
// (ipad/source/disposition.c). Les deux planches, couchée et debout : les
// écrans agrandis d'un nombre entier, rien qui se chevauche, chaque touche
// sous son dessin ; puis les doigts, en parcours écrits et au hasard : le
// stylet, les touches, l'écran du haut glissé d'un jeu à l'autre, le
// pincement du Lab.
//
//   make -C essais ipad && (cd essais && ./ipad)

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../ios/TakoTaktDS/Pont.h"
#include "../ipad/source/disposition.h"

static int echecs, verifies;

#define VERIFIER(c, ...) \
    do \
    { \
        verifies++; \
        if (!(c)) \
        { \
            echecs++; \
            printf("ECHEC %s:%d : ", __FILE__, __LINE__); \
            printf(__VA_ARGS__); \
            printf("\n"); \
        } \
    } while (0)

static const char *const NOMS[NB_TOUCHES] = { "L", "R", "SELECT", "START", "haut", "bas", "gauche", "droite", "X", "Y", "A", "B" };

static bool se_chevauchent(cadre_t a, cadre_t b)
{
    return a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;
}

static bool contient(cadre_t a, cadre_t b)
{
    return b.x >= a.x && b.y >= a.y && b.x + b.l <= a.x + a.l && b.y + b.h <= a.y + a.h;
}

// Une planche : ce qu'on y voit et ce qu'on y touche.
static void essai_planche(int largeur, int hauteur, bool couchee)
{
    disposition_t d;
    disposition_faire(&d, largeur, hauteur);
    const char *nom = couchee ? "couchée" : "debout";
    VERIFIER(d.couche == couchee, "%d × %d : la planche %s", largeur, hauteur, nom);
    VERIFIER(d.planche.x == 0 && d.planche.y == 0 && d.planche.l == largeur && d.planche.h == hauteur,
             "%s : la planche remplit l'écran de l'iPad mini", nom);

    // Les écrans : un nombre entier de fois celui de la DS, l'un sur l'autre, dans la planche.
    for (int e = 0; e < 2; e++)
    {
        VERIFIER(d.echelle[e] >= 2, "%s : l'écran %d est agrandi au moins deux fois", nom, e);
        VERIFIER(d.ecran[e].l == DS_LARGEUR * d.echelle[e] && d.ecran[e].h == DS_HAUTEUR * d.echelle[e],
                 "%s : l'écran %d fait %d fois celui de la DS", nom, e, d.echelle[e]);
        VERIFIER(contient(d.planche, d.ecran[e]), "%s : l'écran %d est dans la planche", nom, e);
    }
    VERIFIER(d.ecran[0].y + d.ecran[0].h == d.ecran[1].y, "%s : l'écran du bas suit celui du haut, sans charnière", nom);
    VERIFIER(2 * d.ecran[0].x + d.ecran[0].l == 2 * d.ecran[1].x + d.ecran[1].l, "%s : les deux écrans ont le même milieu", nom);
    VERIFIER(d.echelle[1] >= d.echelle[0], "%s : l'écran qu'on touche est le plus grand", nom);

    // Les touches : dans la planche, hors des écrans, assez grandes pour le doigt (6 mm : 40 points),
    // sans se chevaucher (un rond tient dans son cadre : deux ronds voisins se comparent à leurs centres).
    for (int t = 0; t < NB_TOUCHES; t++)
    {
        cadre_t c = d.touche[t];
        VERIFIER(contient(d.planche, c), "%s : %s est dans la planche", nom, NOMS[t]);
        VERIFIER(c.l >= 40 && c.h >= 40, "%s : %s fait au moins 40 points (%d × %d)", nom, NOMS[t], c.l, c.h);
        for (int e = 0; e < 2; e++)
            VERIFIER(!se_chevauchent(c, d.ecran[e]), "%s : %s ne couvre pas l'écran %d", nom, NOMS[t], e);
        for (int u = t + 1; u < NB_TOUCHES; u++)
        {
            bool ronds = t >= T_X && u >= T_X;
            if (ronds)
            {
                cadre_t o = d.touche[u];
                int dx = (2 * c.x + c.l) - (2 * o.x + o.l), dy = (2 * c.y + c.h) - (2 * o.y + o.h);
                VERIFIER(dx * dx + dy * dy >= 4 * c.l * c.l, "%s : %s et %s ne se touchent pas", nom, NOMS[t], NOMS[u]);
            }
            else
                VERIFIER(!se_chevauchent(c, d.touche[u]), "%s : %s et %s ne se chevauchent pas", nom, NOMS[t], NOMS[u]);
        }
        // Sous son dessin, c'est elle : son milieu, et ses quatre bords (un rond : ses quatre pôles).
        int mx = c.x + c.l / 2, my = c.y + c.h / 2;
        const int points[5][2] = { { mx, my }, { c.x + 2, my }, { c.x + c.l - 3, my }, { mx, c.y + 2 }, { mx, c.y + c.h - 3 } };
        for (int i = 0; i < 5; i++)
        {
            int vue = disposition_touche(&d, points[i][0], points[i][1]);
            VERIFIER(vue == t, "%s : sous %s (%d, %d) on trouve %s", nom, NOMS[t], points[i][0], points[i][1],
                     vue < 0 ? "rien" : NOMS[vue]);
        }
    }
    for (int t = T_HAUT; t <= T_DROITE; t++)
        VERIFIER(contient(d.croix, d.touche[t]), "%s : le bras %s est dans la croix", nom, NOMS[t]);
    // Les gâchettes et les boutons ronds sont de part et d'autre : la croix et L à gauche, comme sur la console.
    int milieu = d.planche.x + d.planche.l / 2;
    VERIFIER(d.touche[T_L].x + d.touche[T_L].l <= milieu && d.croix.x + d.croix.l <= milieu &&
             d.touche[T_SELECT].x + d.touche[T_SELECT].l <= milieu, "%s : L, la croix et SELECT à gauche", nom);
    VERIFIER(d.touche[T_R].x >= milieu && d.touche[T_X].x >= milieu && d.touche[T_Y].x >= milieu &&
             d.touche[T_START].x >= milieu, "%s : R, X Y A B et START à droite", nom);
    VERIFIER(d.touche[T_X].y < d.touche[T_B].y && d.touche[T_Y].x < d.touche[T_A].x, "%s : X en haut, B en bas, Y à gauche, A à droite", nom);

    // Le creux de la croix ne tient rien ; un écran non plus, nulle part.
    VERIFIER(disposition_touche(&d, d.croix.x + d.croix.l / 2, d.croix.y + d.croix.h / 2) == T_AUCUNE, "%s : le creux de la croix", nom);
    int sur_ecran = 0, par_touche[NB_TOUCHES] = { 0 };
    for (int y = d.planche.y; y < d.planche.y + d.planche.h; y++)
        for (int x = d.planche.x; x < d.planche.x + d.planche.l; x++)
        {
            int t = disposition_touche(&d, x, y);
            bool ecran = false;
            for (int e = 0; e < 2; e++)
                ecran |= x >= d.ecran[e].x && x < d.ecran[e].x + d.ecran[e].l && y >= d.ecran[e].y && y < d.ecran[e].y + d.ecran[e].h;
            if (ecran && t != T_AUCUNE)
                sur_ecran++;
            if (t >= 0)
            {
                par_touche[t]++;
                // Jamais loin de son dessin : sa marge, ou la portée de la croix.
                cadre_t c = t >= T_HAUT && t <= T_DROITE ? d.croix : d.touche[t];
                int m = t >= T_HAUT && t <= T_DROITE ? d.portee - d.croix.l / 2 : d.marge;
                if (x < c.x - m || x >= c.x + c.l + m || y < c.y - m || y >= c.y + c.h + m)
                {
                    VERIFIER(false, "%s : %s se prend en (%d, %d), loin d'elle", nom, NOMS[t], x, y);
                    return;
                }
            }
        }
    VERIFIER(sur_ecran == 0, "%s : %d points des écrans tiennent une touche", nom, sur_ecran);
    for (int t = 0; t < NB_TOUCHES; t++)
        VERIFIER(par_touche[t] >= d.touche[t].l * d.touche[t].h, "%s : %s prend au moins son dessin (%d points)", nom, NOMS[t], par_touche[t]);
    for (int t = T_HAUT; t <= T_DROITE; t++)
        VERIFIER(par_touche[t] == par_touche[T_HAUT] || abs(par_touche[t] - par_touche[T_HAUT]) < 2 * d.portee,
                 "%s : les quatre bras de la croix prennent autant (%s : %d, haut : %d)", nom, NOMS[t], par_touche[t], par_touche[T_HAUT]);

    // Le stylet : chaque pixel de la DS sous son carré.
    doigts_t g;
    doigts_init(&g);
    int e = d.echelle[1], x, y;
    for (int py = 0; py < DS_HAUTEUR; py += 191)
        for (int px = 0; px < DS_LARGEUR; px += 51)
            for (int coin = 0; coin < 2; coin++)
            {
                int vx = d.ecran[1].x + px * e + coin * (e - 1), vy = d.ecran[1].y + py * e + coin * (e - 1);
                doigts_poser(&g, &d, 0, vx, vy);
                bool pose = doigts_stylet(&g, &x, &y);
                VERIFIER(pose && x == px && y == py, "%s : le doigt en (%d, %d) est le stylet en (%d, %d), pas (%d, %d)", nom, vx, vy, px, py, x, y);
                doigts_lever(&g, 0);
            }
}

// Ce que la coque fait de chaque geste.
static void essai_doigts(bool couchee)
{
    disposition_t d;
    disposition_faire(&d, couchee ? 1024 : 768, couchee ? 768 : 1024);
    doigts_t g;
    doigts_init(&g);
    int x, y;
    #define MILIEU(c) (c).x + (c).l / 2, (c).y + (c).h / 2

    VERIFIER(doigts_tenues(&g) == 0 && !doigts_stylet(&g, &x, &y), "au départ, rien n'est tenu");

    // Tenir L en touchant l'écran.
    doigts_poser(&g, &d, 0, MILIEU(d.touche[T_L]));
    VERIFIER(doigts_tenues(&g) == TAKO_L, "un doigt sur L tient L");
    doigts_poser(&g, &d, 1, MILIEU(d.ecran[1]));
    VERIFIER(doigts_tenues(&g) == TAKO_L && doigts_stylet(&g, &x, &y) && x == DS_LARGEUR / 2 && y == DS_HAUTEUR / 2,
             "L tenu, un doigt au milieu de l'écran du bas est le stylet (%d, %d)", x, y);

    // Un second doigt sur l'écran ne déplace pas le stylet.
    doigts_poser(&g, &d, 2, d.ecran[1].x + 5, d.ecran[1].y + 5);
    doigts_stylet(&g, &x, &y);
    VERIFIER(x == DS_LARGEUR / 2 && y == DS_HAUTEUR / 2, "un second doigt sur l'écran ne déplace pas le stylet");
    doigts_bouger(&g, &d, 2, d.ecran[1].x + 50, d.ecran[1].y + 50);
    doigts_stylet(&g, &x, &y);
    VERIFIER(x == DS_LARGEUR / 2 && y == DS_HAUTEUR / 2, "ni en glissant");
    doigts_lever(&g, 2);

    // Le stylet glisse, sort de l'écran : il reste le stylet, à son bord.
    doigts_bouger(&g, &d, 1, d.ecran[1].x + 10 * d.echelle[1], d.ecran[1].y + 20 * d.echelle[1]);
    VERIFIER(doigts_stylet(&g, &x, &y) && x == 10 && y == 20, "le stylet glisse en (10, 20) : (%d, %d)", x, y);
    doigts_bouger(&g, &d, 1, d.ecran[1].x + d.ecran[1].l + 40, d.ecran[1].y - 60);
    VERIFIER(doigts_stylet(&g, &x, &y) && x == DS_LARGEUR - 1 && y == 0, "sorti de l'écran, il reste à son bord : (%d, %d)", x, y);
    doigts_bouger(&g, &d, 1, MILIEU(d.touche[T_A]));
    VERIFIER(doigts_stylet(&g, &x, &y) && doigts_tenues(&g) == TAKO_L, "passé sur A, le stylet n'appuie pas sur A");
    doigts_lever(&g, 1);
    VERIFIER(!doigts_stylet(&g, &x, &y) && doigts_tenues(&g) == TAKO_L, "le stylet levé, L est encore tenu");
    doigts_lever(&g, 0);
    VERIFIER(doigts_tenues(&g) == 0, "L lâché");

    // Le pouce glisse sur la croix, d'un bras à l'autre, par le creux.
    doigts_poser(&g, &d, 0, MILIEU(d.touche[T_GAUCHE]));
    VERIFIER(doigts_tenues(&g) == TAKO_GAUCHE, "le pouce sur le bras gauche");
    doigts_bouger(&g, &d, 0, MILIEU(d.croix));
    VERIFIER(doigts_tenues(&g) == 0, "au creux de la croix, plus rien");
    doigts_bouger(&g, &d, 0, MILIEU(d.touche[T_HAUT]));
    VERIFIER(doigts_tenues(&g) == TAKO_HAUT, "puis le bras du haut");
    // Tenir A en appuyant sur la croix.
    doigts_poser(&g, &d, 1, MILIEU(d.touche[T_A]));
    VERIFIER(doigts_tenues(&g) == (TAKO_HAUT | TAKO_A), "A et le haut ensemble");
    // Deux doigts sur la même touche : elle tient tant qu'il en reste un.
    doigts_poser(&g, &d, 2, MILIEU(d.touche[T_A]));
    doigts_lever(&g, 1);
    VERIFIER(doigts_tenues(&g) == (TAKO_HAUT | TAKO_A), "A tient tant qu'un doigt y reste");
    doigts_lever(&g, 2);
    VERIFIER(doigts_tenues(&g) == TAKO_HAUT, "A lâché");

    // Un doigt parti d'une touche ne devient pas le stylet en passant sur l'écran.
    doigts_bouger(&g, &d, 0, MILIEU(d.ecran[1]));
    VERIFIER(doigts_tenues(&g) == 0 && !doigts_stylet(&g, &x, &y), "un doigt parti de la croix n'est pas le stylet sur l'écran");
    doigts_bouger(&g, &d, 0, MILIEU(d.touche[T_START]));
    VERIFIER(doigts_tenues(&g) == TAKO_START, "et reprend une touche en y arrivant");
    doigts_lever(&g, 0);

    // L'écran du haut ne tient rien : un doigt le glisse, d'un jeu à l'autre.
    int dx, dy;
    VERIFIER(doigts_glisse(&g, &dx, &dy) == -1, "personne ne glisse l'écran du haut");
    doigts_poser(&g, &d, 3, MILIEU(d.ecran[0]));
    VERIFIER(doigts_tenues(&g) == 0 && !doigts_stylet(&g, &x, &y), "l'écran du haut ne tient ni touche ni stylet");
    VERIFIER(doigts_glisse(&g, &dx, &dy) == 3 && dx == 0 && dy == 0, "un doigt posé sur l'écran du haut le glisse");
    doigts_bouger(&g, &d, 3, d.ecran[0].x + d.ecran[0].l / 2 - 90, d.ecran[0].y + d.ecran[0].h / 2 + 7);
    VERIFIER(doigts_glisse(&g, &dx, &dy) == 3 && dx == -90 && dy == 7, "il a glissé de (−90, 7) : (%d, %d)", dx, dy);
    // Pendant ce temps, l'écran du bas ne prend pas de stylet, ni l'écran du haut un second glissé.
    doigts_poser(&g, &d, 4, MILIEU(d.ecran[1]));
    doigts_poser(&g, &d, 5, d.ecran[0].x + 3, d.ecran[0].y + 3);
    VERIFIER(!doigts_stylet(&g, &x, &y) && doigts_glisse(&g, &dx, &dy) == 3, "un glissé en cours : ni stylet, ni second glissé");
    doigts_lever(&g, 4);
    doigts_lever(&g, 5);
    // Les touches, elles, se tiennent toujours.
    doigts_poser(&g, &d, 4, MILIEU(d.touche[T_R]));
    VERIFIER(doigts_tenues(&g) == TAKO_R, "R se tient pendant un glissé");
    doigts_lever(&g, 4);
    doigts_lever(&g, 3);
    VERIFIER(doigts_glisse(&g, &dx, &dy) == -1, "le doigt levé, plus de glissé");
    // Le stylet posé, l'écran du haut ne glisse pas.
    doigts_poser(&g, &d, 0, MILIEU(d.ecran[1]));
    doigts_poser(&g, &d, 1, MILIEU(d.ecran[0]));
    VERIFIER(doigts_glisse(&g, &dx, &dy) == -1 && doigts_stylet(&g, &x, &y), "le stylet posé, l'écran du haut ne glisse pas");
    doigts_lever(&g, 0);
    doigts_lever(&g, 1);

    // Deux doigts sur l'écran du bas : dans TakoTakt DS, le second ne fait rien ; dans le Lab, ils pincent.
    int e = d.echelle[1], px, py, pe;
    int cx = d.ecran[1].x + 100 * e, cy = d.ecran[1].y + 80 * e;
    doigts_poser(&g, &d, 0, cx - 30 * e, cy);
    doigts_poser(&g, &d, 1, cx + 30 * e, cy);
    VERIFIER(!doigts_pince(&g, &px, &py, &pe) && doigts_stylet(&g, &x, &y), "dans TakoTakt DS, deux doigts ne pincent pas");
    doigts_lever(&g, 0);
    doigts_lever(&g, 1);
    doigts_lab(&g, true);
    doigts_poser(&g, &d, 0, cx - 30 * e, cy);
    VERIFIER(doigts_stylet(&g, &x, &y) && x == 70 && y == 80 && !doigts_pince(&g, &px, &py, &pe), "dans le Lab, le premier doigt est le stylet");
    doigts_poser(&g, &d, 1, cx + 30 * e, cy);
    VERIFIER(doigts_pince(&g, &px, &py, &pe) && px == 100 && py == 80 && pe == 256, "le second : un pincement au milieu des deux (%d, %d), écart %d", px, py, pe);
    VERIFIER(!doigts_stylet(&g, &x, &y) && x == 70 && y == 80, "le premier n'est plus le stylet, levé là où il était");
    doigts_bouger(&g, &d, 1, cx + 90 * e, cy);
    VERIFIER(doigts_pince(&g, &px, &py, &pe) && pe == 512 && px == 130 && py == 80, "deux fois plus écartés : %d, milieu (%d, %d)", pe, px, py);
    doigts_bouger(&g, &d, 0, cx + 90 * e - 2, cy);
    VERIFIER(doigts_pince(&g, &px, &py, &pe) && pe == 256 * 16 / 60, "presque joints, l'écart a un plancher : %d", pe);
    // Un troisième doigt ne change rien ; un des deux levé, c'est fini, et celui qui reste ne fait plus rien.
    doigts_poser(&g, &d, 2, cx, cy + 20 * e);
    VERIFIER(doigts_pince(&g, &px, &py, &pe) && !doigts_stylet(&g, &x, &y), "un troisième doigt ne change rien au pincement");
    doigts_lever(&g, 2);
    doigts_lever(&g, 0);
    VERIFIER(!doigts_pince(&g, &px, &py, &pe) && !doigts_stylet(&g, &x, &y) && doigts_tenues(&g) == 0, "un doigt levé, le pincement est fini");
    doigts_bouger(&g, &d, 1, cx, cy);
    VERIFIER(!doigts_pince(&g, &px, &py, &pe) && !doigts_stylet(&g, &x, &y), "celui qui reste ne fait plus rien sur l'écran");
    doigts_lever(&g, 1);
    // Le jeu change pendant un pincement : il finit.
    doigts_poser(&g, &d, 0, cx - 30 * e, cy);
    doigts_poser(&g, &d, 1, cx + 30 * e, cy);
    doigts_lab(&g, false);
    VERIFIER(!doigts_pince(&g, &px, &py, &pe), "le Lab quitté, le pincement finit");
    doigts_lever(&g, 0);
    doigts_lever(&g, 1);

    // L'iPad tourne sous les doigts : tout se lâche, et un doigt resté posé ne fait plus rien.
    doigts_poser(&g, &d, 0, MILIEU(d.touche[T_B]));
    doigts_poser(&g, &d, 1, MILIEU(d.ecran[1]));
    VERIFIER(doigts_tenues(&g) == TAKO_B && doigts_stylet(&g, &x, &y), "B et le stylet avant de tourner");
    disposition_t tournee;
    disposition_faire(&tournee, couchee ? 768 : 1024, couchee ? 1024 : 768);
    doigts_tous_lever(&g);
    VERIFIER(doigts_tenues(&g) == 0 && !doigts_stylet(&g, &x, &y), "l'iPad tourné, tout est lâché");
    doigts_bouger(&g, &tournee, 0, MILIEU(tournee.touche[T_X]));
    doigts_bouger(&g, &tournee, 1, MILIEU(tournee.ecran[1]));
    VERIFIER(doigts_tenues(&g) == 0 && !doigts_stylet(&g, &x, &y), "un doigt resté posé ne fait plus rien");
    doigts_lever(&g, 0);
    doigts_lever(&g, 1);
    doigts_poser(&g, &tournee, 0, MILIEU(tournee.touche[T_X]));
    VERIFIER(doigts_tenues(&g) == TAKO_X, "reposé, il tient X sur la nouvelle planche");
    doigts_lever(&g, 0);

    // Un doigt de trop (la coque n'a plus de place) : rien, sans rien casser.
    doigts_poser(&g, &d, -1, MILIEU(d.touche[T_A]));
    doigts_poser(&g, &d, DOIGTS_MAX, MILIEU(d.touche[T_A]));
    doigts_bouger(&g, &d, DOIGTS_MAX + 3, MILIEU(d.touche[T_A]));
    doigts_lever(&g, -5);
    VERIFIER(doigts_tenues(&g) == 0, "un doigt sans place ne tient rien");
    #undef MILIEU
}

// D'un jeu à l'autre : où sont les écrans pendant le glissé, où ils se posent.
static void essai_glisse(void)
{
    const int L = 512;
    VERIFIER(glisse_position(0, 0, L) == 0 && glisse_position(1, 0, L) == 1024, "sans glisser, chaque jeu est à sa place");
    VERIFIER(glisse_position(0, -L / 2, L) == 512 && glisse_position(1, L / 2, L) == 512, "à mi-chemin, les écrans sont entre les deux jeux");
    VERIFIER(glisse_position(0, -L, L) == 1024 && glisse_position(1, L, L) == 0, "une largeur plus loin, l'autre jeu");
    VERIFIER(glisse_position(0, L / 2, L) == -128 && glisse_position(1, -L / 2, L) == 1024 + 128, "au-delà du dernier jeu, les écrans résistent");
    for (int dx = -2 * L; dx < 2 * L; dx++)
        for (int jeu = 0; jeu < 2; jeu++)
            if (glisse_position(jeu, dx + 1, L) > glisse_position(jeu, dx, L))
            {
                VERIFIER(false, "les écrans suivent le doigt, jamais à rebours (jeu %d, %d)", jeu, dx);
                return;
            }
    // Lâché au-delà du quart de la largeur, ou lancé d'un geste vif : l'autre jeu.
    VERIFIER(glisse_cible(0, -L / 4 - 1, 0, 2000, L) == 1 && glisse_cible(1, L / 4 + 1, 0, 2000, L) == 0, "assez loin : l'autre jeu");
    VERIFIER(glisse_cible(0, -L / 4 + 1, 0, 2000, L) == 0 && glisse_cible(1, L / 4 - 1, 0, 2000, L) == 1, "pas assez loin : on revient");
    VERIFIER(glisse_cible(0, -L / 10 - 1, 0, 200, L) == 1 && glisse_cible(1, L / 10 + 1, 0, 200, L) == 0, "un geste vif suffit");
    VERIFIER(glisse_cible(0, -L / 10 - 1, 0, 400, L) == 0, "un geste lent et court : on revient");
    VERIFIER(glisse_cible(0, -L / 2, L, 100, L) == 0, "un geste vers le bas ne change pas de jeu");
    VERIFIER(glisse_cible(0, L / 2, 0, 100, L) == 0 && glisse_cible(1, -L / 2, 0, 100, L) == 1, "au-delà du dernier jeu : on y reste");
    VERIFIER(glisse_cible(1, -L / 20, 0, 100, L) == 1 && glisse_cible(0, 0, 0, 50, L) == 0, "un toucher sans glisser ne change rien");
}

// Des gestes au hasard, contre un modèle écrit à part : jamais deux stylets,
// les touches tenues sont celles des doigts qui en tiennent, le stylet reste
// dans l'écran, un seul glissé, un pincement à deux doigts dans le Lab.
static void essai_hasard(unsigned graine)
{
    enum { M_LIBRE, M_STYLET, M_TOUCHE, M_GLISSE, M_PINCE, M_INERTE };
    srand(graine);
    disposition_t d;
    disposition_faire(&d, 1024, 768);
    doigts_t g;
    doigts_init(&g);
    int role[DOIGTS_MAX] = { 0 }, ou[DOIGTS_MAX][2];
    uint32_t tient[DOIGTS_MAX] = { 0 };
    bool lab = false;
    #define NB(r) ({ int n_ = 0; for (int k_ = 0; k_ < DOIGTS_MAX; k_++) n_ += role[k_] == (r); n_; })
    #define QUI(r) ({ int q_ = -1; for (int k_ = DOIGTS_MAX - 1; k_ >= 0; k_--) if (role[k_] == (r)) q_ = k_; q_; })
    for (int pas = 0; pas < 200000 && !echecs; pas++)
    {
        int i = rand() % DOIGTS_MAX, x = rand() % d.planche.l + d.planche.x, y = rand() % d.planche.h + d.planche.y;
        bool sur_bas = x >= d.ecran[1].x && x < d.ecran[1].x + d.ecran[1].l && y >= d.ecran[1].y && y < d.ecran[1].y + d.ecran[1].h;
        bool sur_haut = x >= d.ecran[0].x && x < d.ecran[0].x + d.ecran[0].l && y >= d.ecran[0].y && y < d.ecran[0].y + d.ecran[0].h;
        int hasard = rand() % 16;
        if (hasard < 4)
        {
            if (role[i] != M_LIBRE)
                continue;
            doigts_poser(&g, &d, i, x, y);
            ou[i][0] = x;
            ou[i][1] = y;
            tient[i] = 0;
            bool special = NB(M_STYLET) || NB(M_PINCE) || NB(M_GLISSE);
            if (sur_bas && !special)
                role[i] = M_STYLET;
            else if (sur_bas && NB(M_STYLET) && !NB(M_PINCE) && lab)
            {
                role[QUI(M_STYLET)] = M_PINCE;
                role[i] = M_PINCE;
            }
            else if (sur_haut && !special)
                role[i] = M_GLISSE;
            else
            {
                role[i] = M_TOUCHE;
                tient[i] = disposition_masque(disposition_touche(&d, x, y));
            }
        }
        else if (hasard < 6)
        {
            if (role[i] == M_LIBRE)
                continue;
            doigts_lever(&g, i);
            if (role[i] == M_PINCE)
                for (int k = 0; k < DOIGTS_MAX; k++)
                    if (role[k] == M_PINCE)
                        role[k] = M_TOUCHE;     // celui qui reste : rien avant de bouger
            role[i] = M_LIBRE;
            tient[i] = 0;
        }
        else if (hasard == 6 && rand() % 200 == 0)
        {
            // L'iPad tourne.
            disposition_faire(&d, d.couche ? 768 : 1024, d.couche ? 1024 : 768);
            doigts_tous_lever(&g);
            for (int k = 0; k < DOIGTS_MAX; k++)
                if (role[k] != M_LIBRE)
                {
                    role[k] = M_INERTE;
                    tient[k] = 0;
                }
        }
        else if (hasard == 7 && rand() % 20 == 0)
        {
            // On passe d'un jeu à l'autre.
            lab = !lab;
            doigts_lab(&g, lab);
            for (int k = 0; k < DOIGTS_MAX; k++)
                if (role[k] == M_PINCE)
                    role[k] = M_TOUCHE;
        }
        else
        {
            if (role[i] == M_LIBRE)
                continue;
            doigts_bouger(&g, &d, i, x, y);
            ou[i][0] = x;
            ou[i][1] = y;
            if (role[i] == M_TOUCHE)
                tient[i] = disposition_masque(disposition_touche(&d, x, y));
        }
        uint32_t attendues = 0;
        for (int k = 0; k < DOIGTS_MAX; k++)
            attendues |= tient[k];
        int sx, sy, dx, dy, px, py, pe, stylet = QUI(M_STYLET);
        bool s = doigts_stylet(&g, &sx, &sy);
        VERIFIER(NB(M_STYLET) <= 1 && NB(M_GLISSE) <= 1 && (NB(M_PINCE) == 0 || NB(M_PINCE) == 2), "graine %u, pas %d : le modèle", graine, pas);
        VERIFIER(doigts_tenues(&g) == attendues, "graine %u, pas %d : tenues %x, attendues %x", graine, pas, doigts_tenues(&g), attendues);
        VERIFIER(s == (stylet >= 0), "graine %u, pas %d : le stylet est %s", graine, pas, s ? "posé" : "levé");
        VERIFIER(sx >= 0 && sx < DS_LARGEUR && sy >= 0 && sy < DS_HAUTEUR, "graine %u, pas %d : le stylet en (%d, %d)", graine, pas, sx, sy);
        VERIFIER(doigts_glisse(&g, &dx, &dy) == QUI(M_GLISSE), "graine %u, pas %d : le doigt qui glisse", graine, pas);
        bool pince = doigts_pince(&g, &px, &py, &pe);
        VERIFIER(pince == (NB(M_PINCE) == 2), "graine %u, pas %d : le pincement", graine, pas);
        VERIFIER(!pince || (lab && px >= 0 && px < DS_LARGEUR && py >= 0 && py < DS_HAUTEUR && pe > 0), "graine %u, pas %d : un pincement en (%d, %d), écart %d", graine, pas, px, py, pe);
        if (s && !echecs)
        {
            int e = d.echelle[1], vx = (ou[stylet][0] - d.ecran[1].x) / e, vy = (ou[stylet][1] - d.ecran[1].y) / e;
            vx = ou[stylet][0] < d.ecran[1].x ? 0 : (vx > DS_LARGEUR - 1 ? DS_LARGEUR - 1 : vx);
            vy = ou[stylet][1] < d.ecran[1].y ? 0 : (vy > DS_HAUTEUR - 1 ? DS_HAUTEUR - 1 : vy);
            VERIFIER(sx == vx && sy == vy, "graine %u, pas %d : le stylet en (%d, %d), son doigt en (%d, %d)", graine, pas, sx, sy, vx, vy);
        }
    }
    #undef NB
    #undef QUI
}

int main(int argc, char **argv)
{
    essai_planche(1024, 768, true);
    essai_planche(768, 1024, false);
    essai_doigts(true);
    essai_doigts(false);
    essai_glisse();
    unsigned graine = argc > 1 ? (unsigned)strtoul(argv[1], NULL, 10) : 1;
    for (unsigned k = 0; k < 4; k++)
        essai_hasard(graine + k);

    // Les touches sont celles de la DS, une fois chacune.
    uint32_t toutes = 0;
    for (int t = 0; t < NB_TOUCHES; t++)
    {
        VERIFIER(disposition_masque(t) && !(toutes & disposition_masque(t)), "%s a son bit à elle", NOMS[t]);
        toutes |= disposition_masque(t);
    }
    VERIFIER(toutes == 0xFFF && disposition_masque(T_AUCUNE) == 0 && disposition_masque(NB_TOUCHES) == 0, "les douze touches de la DS");

    printf("ipad : %d vérifications, %d échec%s\n", verifies, echecs, echecs > 1 ? "s" : "");
    return echecs ? 1 : 0;
}
