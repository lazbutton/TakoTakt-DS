// TakoTakt Lab : le clavier (voir clavier.h).
//
// Géométrie de la planche Export-Name : CANCEL, le titre et le bouton plein
// (27 à 47), le nom (51 à 73), quatre rangées de touches de 23 × 20 tous les 24.
// Les rangées sont tous les 22 et non 21 comme sur la planche : des cibles de
// 22 de haut ne doivent pas se recouvrir.

#include <stdio.h>
#include <string.h>

#include <nds.h>

#include "ui/clavier.h"

#define TOUCHE_PAS_X 24
#define TOUCHE_PAS_Y 22
#define TOUCHE_L 23
#define TOUCHE_H 20
#define CLAVIER_Y 75
#define RANGEES 4
#define PAR_RANGEE 10

#define T_EFF "\x02"
#define T_COUCHE "\x03"
#define T_MAJ "\x01"

typedef struct
{
    const char *t;
    int16_t x, l;       // sa place en pixels
} touche_t;

#define UNE(t, k) { t, (int16_t)(8 + (k) * TOUCHE_PAS_X), TOUCHE_L }
#define RANGEE_DE(a, b, c, d, e, f, g, h, i, j) \
    { UNE(a, 0), UNE(b, 1), UNE(c, 2), UNE(d, 3), UNE(e, 4), UNE(f, 5), UNE(g, 6), UNE(h, 7), UNE(i, 8), UNE(j, 9) }
// La dernière rangée : « 123 » sur deux touches, l'espace sur quatre.
#define DERNIERE(a, b, c, d, e) \
    { { T_COUCHE, 8, 47 }, { a, 56, TOUCHE_L }, { b, 80, TOUCHE_L }, { c, 104, 95 }, { d, 200, TOUCHE_L }, { e, 224, 24 } }

static const touche_t TOUCHES[2][RANGEES][PAR_RANGEE] =
{
    {
        RANGEE_DE("a", "z", "e", "r", "t", "y", "u", "i", "o", "p"),
        RANGEE_DE("q", "s", "d", "f", "g", "h", "j", "k", "l", "m"),
        RANGEE_DE(T_MAJ, "w", "x", "c", "v", "b", "n", "é", "è", T_EFF),
        DERNIERE("à", "ç", " ", "-", "'"),
    },
    {
        RANGEE_DE("1", "2", "3", "4", "5", "6", "7", "8", "9", "0"),
        RANGEE_DE("ê", "ô", "î", "û", "ù", "ë", "ï", "ü", "(", ")"),
        RANGEE_DE(T_MAJ, "#", "&", "+", "=", "!", "?", ",", ".", T_EFF),
        DERNIERE("/", ":", " ", "_", "@"),
    },
};

enum { Z_HAUT = 1, Z_NOM, Z_TOUCHE = 8 };
#define CLE(z) K_CLE(0x300 + (z))

static struct
{
    bool ouvert, maj, chiffres;
    char nom[NOM_MAX];
    demande_t d;
    int r, k;           // la touche que tient la croix (rangée −1 : les boutons, k 0 ou 1)
} C;

// La majuscule d'un caractère (UTF-8), s'il en a une.
static void majuscule(const char *c, char *d)
{
    static const char *const PAIRES[][2] =
    {
        { "é", "É" }, { "è", "È" }, { "ê", "Ê" }, { "à", "À" }, { "ç", "Ç" }, { "ô", "Ô" }, { "î", "Î" },
        { "û", "Û" }, { "ù", "Ù" }, { "ë", "Ë" }, { "ï", "Ï" }, { "ü", "Ü" },
    };
    if (c[0] >= 'a' && c[0] <= 'z' && !c[1])
    {
        d[0] = (char)(c[0] - 'a' + 'A');
        d[1] = 0;
        return;
    }
    for (unsigned i = 0; i < sizeof(PAIRES) / sizeof(PAIRES[0]); i++)
    {
        if (!strcmp(c, PAIRES[i][0]))
        {
            strcpy(d, PAIRES[i][1]);
            return;
        }
    }
    strcpy(d, c);
}

void clavier_majuscules(const char *nom, char *dest, int n)
{
    int w = 0;
    for (int i = 0; nom[i]; )
    {
        int l = 1;
        while (((unsigned char)nom[i + l] & 0xC0) == 0x80)
            l++;
        char c[8] = { 0 }, m[8];
        memcpy(c, nom + i, l < 5 ? (size_t)l : 4);
        majuscule(c, m);
        int lm = (int)strlen(m);
        if (w + lm >= n)
            break;
        memcpy(dest + w, m, (size_t)lm);
        w += lm;
        i += l;
    }
    dest[w] = 0;
}

static void prevenir(void)
{
    if (C.d.change)
        C.d.change(C.nom);
}

void clavier_ouvrir(const char *nom, const demande_t *d)
{
    memset(&C, 0, sizeof(C));
    C.ouvert = true;
    C.d = *d;
    snprintf(C.nom, sizeof(C.nom), "%s", nom);
    prevenir();
}

void clavier_fermer(void)
{
    C.ouvert = false;
}

bool clavier_ouvert(void)
{
    return C.ouvert;
}

const char *clavier_nom(void)
{
    return C.nom;
}

static int nb_touches(int r)
{
    int n = 0;
    while (n < PAR_RANGEE && TOUCHES[C.chiffres][r][n].t)
        n++;
    return n;
}

static void taper(const char *t)
{
    if (!strcmp(t, T_MAJ))
    {
        C.maj = !C.maj;
        return;
    }
    if (!strcmp(t, T_COUCHE))
    {
        C.chiffres = !C.chiffres;
        if (C.r == RANGEES - 1 && C.k >= nb_touches(C.r))
            C.k = nb_touches(C.r) - 1;
        return;
    }
    size_t n = strlen(C.nom);
    if (!strcmp(t, T_EFF))
    {
        // Ôter le dernier caractère entier (UTF-8).
        while (n > 0 && ((unsigned char)C.nom[n - 1] & 0xC0) == 0x80)
            n--;
        if (n > 0)
            n--;
        C.nom[n] = 0;
        prevenir();
        return;
    }
    char c[8];
    if (C.maj || n == 0)
        majuscule(t, c);
    else
        strcpy(c, t);
    if (n + strlen(c) > NOM_MAX - 1)
        return;
    strcat(C.nom, c);
    C.maj = false;
    prevenir();
}

static void repondre(bool oui)
{
    if (oui)
    {
        if (C.nom[0])
            C.d.oui(C.nom);
    }
    else
        C.d.non();
}

uint32_t clavier_touches(uint32_t appuyees, uint32_t tenues, uint32_t lachees)
{
    (void)tenues;
    (void)lachees;
    if (!C.ouvert)
        return 0;
    if (appuyees & KEY_B)
        repondre(false);
    else
    {
        int r = C.r, k = C.k;
        if (appuyees & KEY_UP)
        {
            if (r >= 0)
            {
                r--;
                if (r < 0)
                    k = C.k >= 5;
            }
        }
        else if (appuyees & KEY_DOWN)
        {
            if (r < RANGEES - 1)
            {
                if (r < 0)
                    k = C.k ? 8 : 0;
                r++;
            }
        }
        else if (appuyees & (KEY_LEFT | KEY_RIGHT))
        {
            int n = r < 0 ? 2 : nb_touches(r);
            k = (k + (appuyees & KEY_RIGHT ? 1 : n - 1)) % n;
        }
        if (r >= 0 && k >= nb_touches(r))
            k = nb_touches(r) - 1;
        C.r = r;
        C.k = k;
        if (appuyees & KEY_A)
        {
            if (C.r < 0)
                repondre(C.k == 1);
            else
                taper(TOUCHES[C.chiffres][C.r][C.k].t);
        }
    }
    return KEY_A | KEY_B | KEY_UP | KEY_DOWN | KEY_LEFT | KEY_RIGHT;
}

void clavier_toucher(const stylet_t *s)
{
    if (!C.ouvert)
        return;
    if (k_appui(s, CIBLE_BOUTON, B_CLAVIER_ANNULER))
        repondre(false);
    else if (k_appui(s, CIBLE_BOUTON, B_CLAVIER_OK))
        repondre(true);
    else if (s->genre == CIBLE_TOUCHE && s->phase == STYLET_LEVE && s->dedans)
    {
        C.r = s->id / PAR_RANGEE;
        C.k = s->id % PAR_RANGEE;
        taper(TOUCHES[C.chiffres][C.r][C.k].t);
    }
}

// La flèche de la touche des majuscules.
static void fleche(int x, int y, couleur_t c)
{
    static const int8_t P[][2] = { { 11, 5 }, { 17, 11 }, { 14, 11 }, { 14, 15 }, { 9, 15 }, { 9, 11 }, { 6, 11 } };
    for (unsigned i = 0; i < sizeof(P) / sizeof(P[0]); i++)
    {
        unsigned j = (i + 1) % (sizeof(P) / sizeof(P[0]));
        d_ligne(x + P[i][0], y + P[i][1], x + P[j][0], y + P[j][1], c);
    }
}

void clavier_dessiner(void)
{
    if (!C.ouvert)
        return;
    k_bouton(B_CLAVIER_ANNULER, 8, 27, 52, 20, "CANCEL", BOUTON_CONTOUR);
    k_bouton(B_CLAVIER_OK, 196, 27, 52, 20, C.d.valider, C.nom[0] ? BOUTON_PLEIN : BOUTON_POINTILLE);
    // Le titre et le cadre de la croix autour des boutons (la zone du titre
    // n'efface que sa place ; les cadres sont dans les marges des boutons).
    if (k_zone(CLE(Z_HAUT), sig(sig_texte(1, C.d.titre), (uint32_t)(C.r < 0 ? C.k + 1 : 0))))
    {
        k_effacer(62, 27, 132, 20);
        k_texte_centre(60, 33, 136, F_CAP, K_SECOND, C.d.titre);
        k_effacer(6, 25, 56, 1);
        k_effacer(6, 48, 56, 1);
        k_effacer(6, 25, 1, 24);
        k_effacer(61, 25, 1, 24);
        k_effacer(194, 25, 56, 1);
        k_effacer(194, 48, 56, 1);
        k_effacer(194, 25, 1, 24);
        k_effacer(249, 25, 1, 24);
        if (C.r < 0)
            d_cadre(C.k ? 194 : 6, 25, 56, 24, 0, K_BLANC);
    }
    if (k_zone(CLE(Z_NOM), sig_texte(2, C.nom)))
    {
        k_effacer(8, 51, 240, 22);
        d_cadre(8, 51, 240, 22, 3, K_BLANC);
        // Un nom trop long pour le titre s'écrit en fort : à côté, ce qui reste.
        const police_t *p = k_largeur(F_TITRE, C.nom) <= 168 ? F_TITRE : F_FORTE;
        k_texte_l(14, 56, 168, p, K_BLANC, C.nom);
        int w = k_largeur(p, C.nom);
        d_rect(14 + (w < 168 ? w : 168) + 1, 55, 1, 14, K_BLANC);
        char reste[16];
        snprintf(reste, sizeof(reste), "%d LEFT", (int)(NOM_MAX - 1 - strlen(C.nom)));
        k_texte_droite(242, 58, F_CAP, K_SECOND, reste);
    }
    for (int r = 0; r < RANGEES; r++)
    {
        for (int k = 0; k < nb_touches(r); k++)
        {
            const touche_t *t = &TOUCHES[C.chiffres][r][k];
            int id = r * PAR_RANGEE + k, y = CLAVIER_Y + r * TOUCHE_PAS_Y;
            k_cible(CIBLE_TOUCHE, id, t->x, y, t->l, TOUCHE_H);
            bool f = C.r == r && C.k == k;
            bool tenue = k_tenu(CIBLE_TOUCHE, id) && k_stylet() && k_stylet()->dedans;
            bool allumee = !strcmp(t->t, T_MAJ) && C.maj;
            char aff[8];
            if ((unsigned char)t->t[0] >= 0x20 && t->t[0] != ' ' && (C.maj || !C.nom[0]))
                majuscule(t->t, aff);
            else
                snprintf(aff, sizeof(aff), "%s", t->t);
            uint32_t g = sig_texte(sig(sig(sig(3u + C.chiffres, (uint32_t)(f * 4 + tenue * 2 + allumee)), (uint32_t)t->x),
                                       (uint32_t)t->l), aff);
            if (!k_zone(CLE(Z_TOUCHE + id), g))
                continue;
            k_effacer(t->x, y, t->l, TOUCHE_H);
            d_arrondi(t->x, y, t->l, TOUCHE_H, 2, tenue || allumee ? K_FILET : K_NUIT);
            if (f)
                d_cadre(t->x, y, t->l, TOUCHE_H, 2, K_BLANC);
            couleur_t encre = f ? K_BLANC : K_TEXTE;
            if (!strcmp(t->t, T_MAJ))
                fleche(t->x, y, encre);
            else if (!strcmp(t->t, T_EFF))
                k_texte_centre(t->x, y + 6, t->l, F_CAP, encre, "DEL");
            else if (!strcmp(t->t, T_COUCHE))
                k_texte_centre(t->x, y + 5, t->l, F_PETITE, K_SECOND, C.chiffres ? "abc" : "123");
            else if (!strcmp(t->t, " "))
                k_texte_centre(t->x, y + 5, t->l, F_PETITE, K_SECOND, "space");
            else
                k_texte_centre(t->x, y + 4, t->l, F_TEXTE, encre, aff);
        }
    }
}
