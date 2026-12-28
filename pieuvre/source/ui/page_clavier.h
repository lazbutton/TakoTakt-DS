// TakoTakt avec la pieuvre. Le clavier : nommer un projet, une scène, un son ; une clé. Fiche P13.
//
// En haut, la plume ; en bas, le nom et les touches AZERTY, à leur place d'aujourd'hui.

#include "../dessins/plume.h"

// Page Clavier : nommer un projet

typedef struct
{
    const char *t;      // ce que la touche écrit, ou son rôle
    uint8_t u;          // largeur, en touches
} touche_t;

#define T_MAJ "\x01"
#define T_EFF "\x02"
#define T_COUCHE "\x03"

static const touche_t TOUCHES[2][4][10] =
{
    {
        { { "a", 1 }, { "z", 1 }, { "e", 1 }, { "r", 1 }, { "t", 1 }, { "y", 1 }, { "u", 1 }, { "i", 1 }, { "o", 1 }, { "p", 1 } },
        { { "q", 1 }, { "s", 1 }, { "d", 1 }, { "f", 1 }, { "g", 1 }, { "h", 1 }, { "j", 1 }, { "k", 1 }, { "l", 1 }, { "m", 1 } },
        { { T_MAJ, 1 }, { "w", 1 }, { "x", 1 }, { "c", 1 }, { "v", 1 }, { "b", 1 }, { "n", 1 }, { "é", 1 }, { "è", 1 }, { T_EFF, 1 } },
        { { T_COUCHE, 2 }, { "à", 1 }, { "ç", 1 }, { " ", 4 }, { "-", 1 }, { "'", 1 }, { NULL, 0 } },
    },
    {
        { { "1", 1 }, { "2", 1 }, { "3", 1 }, { "4", 1 }, { "5", 1 }, { "6", 1 }, { "7", 1 }, { "8", 1 }, { "9", 1 }, { "0", 1 } },
        { { "ê", 1 }, { "ô", 1 }, { "î", 1 }, { "û", 1 }, { "ù", 1 }, { "ë", 1 }, { "ï", 1 }, { "ü", 1 }, { "(", 1 }, { ")", 1 } },
        { { T_MAJ, 1 }, { "#", 1 }, { "&", 1 }, { "+", 1 }, { "=", 1 }, { "!", 1 }, { "?", 1 }, { ",", 1 }, { ".", 1 }, { T_EFF, 1 } },
        { { T_COUCHE, 2 }, { "/", 1 }, { ":", 1 }, { " ", 4 }, { "_", 1 }, { "@", 1 }, { NULL, 0 } },
    },
};

// Quatre rangées de touches, sous le nom.
#define CLAVIER_Y 56        // les touches : 56 à 158
#define TOUCHE_H  25

// La majuscule d'un caractère du clavier (UTF-8), s'il en a une.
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

// Les octets d'un nom au clavier, zéro final compris : celui d'un projet ou
// d'une scène.
static int nom_max(void)
{
    return U.clavier_but == B_RENOMMER_SCENE ? NOM_SCENE : NOM_MAX;
}

static void taper(const char *t)
{
    if (!strcmp(t, T_MAJ))
    {
        U.maj = !U.maj;
        return;
    }
    if (!strcmp(t, T_COUCHE))
    {
        U.chiffres = !U.chiffres;
        return;
    }
    size_t n = strlen(U.nom_edite);
    if (!strcmp(t, T_EFF))
    {
        // Ôter le dernier caractère entier (UTF-8)
        while (n > 0 && ((unsigned char)U.nom_edite[n - 1] & 0xC0) == 0x80)
            n--;
        if (n > 0)
            n--;
        U.nom_edite[n] = 0;
        return;
    }
    char c[8];
    if (U.maj || n == 0)
        majuscule(t, c);
    else
        strcpy(c, t);
    if (n + strlen(c) > (size_t)nom_max() - 1)
    {
        message(MSG_ATTENTE, "Le nom est complet");
        return;
    }
    strcat(U.nom_edite, c);
    U.maj = false;
}

static void ouvrir_clavier(int but)
{
    U.clavier_but = but;
    strcpy(U.nom_edite, but == B_RENOMMER_SCENE ? P->scenes[borner(U.scene, 0, P->nb_scenes - 1)].nom : P->nom);
    U.maj = false;
    U.chiffres = false;
    changer_page(PAGE_CLAVIER);
}

// --- Le dessin, au trait de la maquette (`basClavier`, maquette/pages.js) ----------------------------------------------------------

// Une vue sur un élément, à l'échelle z (en seizièmes de pixel par point), son point (0, 0) au pixel y et à x en 1/1024 de pixel
static vue_t vue_lettre(const vue_t *V, int x, int y, int z)
{
    vue_t R = *V;
    R.x = x + z * 32;
    R.y = y * 1024 + z * 32;
    R.z = (uint8_t)z;
    R.gras = 486;           // 1,9 pixel de crayon, quelle que soit l'échelle
    return R;
}

// Le caractère UTF-8 qui commence en *p, qui avance au suivant
static uint32_t lire_signe(const char **p)
{
    const uint8_t *s = (const uint8_t *)*p;
    uint32_t c = *s++;
    int n = c >= 0xF0 ? 3 : c >= 0xE0 ? 2 : c >= 0xC0 ? 1 : 0;
    if (n)
        c &= 0x3Fu >> n;
    while (n-- && (*s & 0xC0) == 0x80)
        c = c << 6 | (*s++ & 0x3F);
    *p = (const char *)s;
    return c;
}

// Ce qu'un signe prend du nom qu'on tape, en pixels
static int avance(uint32_t c) { return c == ' ' || c == 'i' || c == 'l' ? 7 : 12; }

// Un nom plus long que la ligne montre sa fin, là où l'on écrit
static void nom_tape(void)
{
    const vue_t V = place_neuve(BAS, 4, 28, 248, 27);
    const int reste = nom_max() - 1 - (int)strlen(U.nom_edite);
    char t[16];
    snprintf(t, sizeof(t), "%d %s", reste, dire("restant"));
    lib(&V, PX(250), PX(36), t, FAIBLE, DROITE);

    int large = 0;
    for (const char *p = U.nom_edite; *p;)
        large += avance(lire_signe(&p));
    const char *p = U.nom_edite;
    while (large > 190)
        large -= avance(lire_signe(&p));
    int x = 9;
    while (*p)
    {
        const uint32_t c = lire_signe(&p);
        const vue_t L = vue_lettre(&V, (x + avance(c) / 2) * 1024, 30, 24);
        signe_clavier(&L, 0, 0, c, BLANC);
        x += avance(c);
    }
    if (reste > 0)
    {
        const vue_t A = vue_teinte(&V, ACCENT);
        ligne(&A, PX(x + 3), PX(30), PX(x + 3), PX(49), BLANC);
    }
    dessous(&V, PX(6), PX(250), PX(53), FOND);
}

// Une touche : sa lettre, ou ce qu'elle fait
// `milieu` : celui de la touche dans la maquette, où les dix colonnes font 24,8 pixels (en 1/1024)
static void touche_au_trait(const vue_t *V, const char *t, const char *ecrit, int milieu, int y, bool ici)
{
    const int cx = (milieu + 512) >> 10, encre = ici ? BLANC : CLAIR;
    #define P2(a, b) pt(PX(a), PX(b))
    if (!strcmp(t, T_MAJ))
    {
        const int g = U.maj ? BLANC : GRIS_MOT;
        const pt_t P[] = { P2(cx - 5, y + 13), P2(cx, y + 7), P2(cx + 5, y + 13) };
        trait(V, P, 3, g);
        ligne(V, PX(cx), PX(y + 8), PX(cx), PX(y + 18), g);
        if (U.maj)
        {
            const vue_t A = vue_teinte(V, ACCENT);
            dessous(&A, PX(cx - 6), PX(cx + 6), PX(y + 21), BLANC);
        }
    }
    else if (!strcmp(t, T_EFF))
    {
        const pt_t P[] = { P2(cx - 8, y + 12), P2(cx - 3, y + 7), P2(cx + 7, y + 7), P2(cx + 7, y + 18), P2(cx - 3, y + 18), P2(cx - 8, y + 12) };
        trait(V, P, 6, GRIS_MOT);
        ligne(V, PX(cx - 1), PX(y + 10), PX(cx + 4), PX(y + 15), GRIS_MOT);
        ligne(V, PX(cx + 4), PX(y + 10), PX(cx - 1), PX(y + 15), GRIS_MOT);
    }
    else if (!strcmp(t, T_COUCHE))
        lib(V, PX(cx), PX(y + 9), dire(U.chiffres ? "ABC" : "123"), encre, MILIEU);
    else if (!strcmp(t, " "))
    {
        const pt_t P[] = { P2(cx - 30, y + 11), P2(cx - 30, y + 16), P2(cx + 30, y + 16), P2(cx + 30, y + 11) };
        trait(V, P, 4, encre);
    }
    else
    {
        const char *p = ecrit;
        const vue_t L = vue_lettre(V, milieu, y + 6, 16);
        signe_clavier(&L, 0, 0, lire_signe(&p), encre);
    }
    #undef P2
}

// Annuler et Valider sur la ligne du rail (pour une scène, « Supprimer la scène » entre les deux), le nom, puis les touches.
static void page_clavier(void)
{
    mot_touche(B_CLAVIER_ANNULER, 4, 0, 62, 26, 8, 9, MOT_7, GAUCHE, GRIS_MOT, "Annuler");
    if (U.clavier_but == B_RENOMMER_SCENE)
    {
        // Une scène : la supprimer (appuyer deux fois), au lieu du titre
        ajouter(W_BOUTON, B_SUPPR_SCENE, 76, 0, 100, 26);
        const bool f = focus(W_BOUTON, B_SUPPR_SCENE);
        if (zone(cle(W_BOUTON, B_SUPPR_SCENE), sig(f, 1)))
        {
            const vue_t V = place_neuve(BAS, 76, 0, 100, 26);
            if (f)
                croix_cadre(&V, 76, 0, 100, 26);
            corbeille(&V, PX(88), PX(13), CLAIR);
            lib(&V, PX(100), PX(9), dire("Supprimer la scène"), CLAIR, GAUCHE);
        }
    }
    else if (zone(cle(W_DECOR, 90), sig(U.clavier_but, 0)))
    {
        const vue_t V = place_neuve(BAS, 70, 0, 116, 26);
        const char *titre = lot_du_bouton(U.clavier_but) >= 0 ? lot_clavier(U.clavier_but, CLAVIER_TITRE)
                          : U.clavier_but == B_RENOMMER ? "Renommer" : "Nouvelle copie";
        mot(&V, MOT_10, PX(128), PX(7), dire(titre), BLANC, MILIEU);
    }
    // (« OK » : la table dit « Valider » DONE, plus long que la maquette)
    mot_touche(B_CLAVIER_OK, 190, 0, 62, 26, 248, 7, MOT_10, DROITE, BLANC, "OK");

    // Le nom, avec son curseur
    if (zone(cle(W_DECOR, 91), sig(sig_texte(0, U.nom_edite), nom_max())))
        nom_tape();

    // Quatre rangées de touches ; la dernière a ses largeurs
    static const uint8_t BAS_L[6] = { 54, 24, 24, 92, 26, 28 };
    const int couche = U.chiffres ? 1 : 0;
    for (int r = 0; r < 4; r++)
    {
        int x = 4;
        for (int k = 0; k < 10 && TOUCHES[couche][r][k].t; k++)
        {
            const char *t = TOUCHES[couche][r][k].t;
            const int l = r == 3 ? BAS_L[k] : 4 + ((k + 1) * 248 + 5) / 10 - x, y = CLAVIER_Y + r * 26, id = r * 10 + k;
            const int milieu = r == 3 ? x * 1024 + l * 512 : 4 * 1024 + (2 * k + 1) * 12698;
            ajouter(W_TOUCHE, id, x, y, l, TOUCHE_H);
            const bool f = focus(W_TOUCHE, id), speciale = t[0] > 0 && t[0] < 4;
            const bool allumee = (!strcmp(t, T_MAJ) && U.maj) || (!strcmp(t, T_COUCHE) && U.chiffres);
            char aff[8];
            if (!speciale && (U.maj || !U.nom_edite[0]))
                majuscule(t, aff);
            else
                strcpy(aff, t);
            if (zone(cle(W_TOUCHE, id), sig_texte(sig(sig(sig(id, f), allumee), couche), aff)))
            {
                const vue_t V = place_neuve(BAS, x, y, l, TOUCHE_H);
                if (f)
                    croix_cadre(&V, x, y, l, TOUCHE_H);
                touche_au_trait(&V, t, aff, milieu, y, f);
            }
            x += l;
        }
    }
}

// --- L'écran du haut ---------------------------------------------------------------------------------------------------------------

// La plume écrit ce qu'on tape. La clé d'un réseau a le sien (haut_cle, page_midi.h) et ne s'écrit pas en haut : le jeu n'a pas
// encore de clavier pour elle, `cle_de` ne la nomme jamais.
static void haut_clavier(void)
{
    const int lot = lot_du_bouton(U.clavier_but);
    if (cle_de >= 0)
    {
        haut_cle();
        return;
    }
    if (U.clavier_but == BS_CHERCHER)
    {
        // on cherche un son : la carte du ciel, et ce qu'on tape ; pas de bande
        const etat_t C = { .v = { 0, 3, 10 }, .actif = -1, .piste = (int8_t)(batterie_choisie() ? -1 : piste_son()), .cachette = (uint8_t)elle(),
                           .nom = U.nom_edite[0] ? U.nom_edite : dire("Chercher") };
        if (haut_du(dessin_ciel, &C, sig_texte(0, C.nom), seq_joue()))
            haut_dessin(dessin_ciel, &C);
        return;
    }
    // le morceau, la scène, ou un son
    const int quoi = lot >= 0 ? 3 : U.clavier_but == B_RENOMMER_SCENE ? 1 : 0;
    const etat_t E = { .v = { 0, 0, 0, (int16_t)quoi }, .actif = -1, .piste = -1, .nom = U.nom_edite, .cachette = (uint8_t)elle() };
    if (haut_du(dessin_plume, &E, sig_texte(0, U.nom_edite), seq_joue()))
        haut_dessin(dessin_plume, &E);
    if (live())
        bande_live();
    else
        bande_morceau();
}
