// TakoTakt avec la pieuvre. Le clavier : nommer un projet, une scène, un son ; une clé. Fiche P13.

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

// Quatre rangées de touches de 24 × 24 (une touche tous les 25 pixels : 1
// entre deux), sous le nom.
#define NOM_Y     28        // le nom : 28 à 52
#define CLAVIER_Y 56        // les touches : 56 à 158
#define TOUCHE_L  25
#define TOUCHE_H  24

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

// Annuler et Valider sur la ligne du rail (pour une scène, « Supprimer la
// scène » entre les deux), le nom, puis les touches.
static void page_clavier(void)
{
    bouton(B_CLAVIER_ANNULER, 4, 2, 64, RAIL_H, -1, "Annuler", STYLE_DISCRET);
    if (U.clavier_but == B_RENOMMER_SCENE)
    {
        // Une scène : la supprimer (appuyer deux fois), au lieu du titre
        bouton_p(B_SUPPR_SCENE, 72, 2, 112, RAIL_H, ICONE_CORBEILLE_12, "Supprimer la scène", STYLE_DANGER,
                 &POLICE_PETITE, 4);
    }
    else if (zone(cle(W_DECOR, 90), sig(U.clavier_but, 0)))
    {
        sous(70, 0, 116, 26);
        tx_c(70, 17, 116, &POLICE_FORTE, C_TEXTE,
             lot_du_bouton(U.clavier_but) >= 0 ? lot_clavier(U.clavier_but, CLAVIER_TITRE)
             : (U.clavier_but == B_RENOMMER ? "Renommer" : "Nouvelle copie"));
        d_clip_tout();
    }
    bouton(B_CLAVIER_OK, 188, 2, 64, RAIL_H, -1, "Valider", STYLE_PLEIN);

    // Le nom, avec son curseur
    if (zone(cle(W_DECOR, 91), sig_texte(0, U.nom_edite)))
    {
        sous(0, NOM_Y - 2, LARGEUR, 28);
        d_panneau(4, NOM_Y, 248, 24, 4, C_PANNEAU, C_RELEVE);
        d_cadre(4, NOM_Y, 248, 24, 4, melange(C_PANNEAU, C_ACCENT, 8));
        // Un nom trop long pour le titre s'écrit en fort : à côté, ce qui reste.
        const police_t *pn = &POLICE_FORTE;
        int w = tx_l(12, NOM_Y + 18, 180, pn, C_TEXTE, U.nom_edite);
        d_rect(13 + w, NOM_Y + 3, 2, 16, C_ACCENT);
        char reste[16];
        int n = (int)(nom_max() - 1 - (int)strlen(U.nom_edite));
        snprintf(reste, sizeof(reste), "%d restant%s", n, n > 1 ? "s" : "");
        tx_d(246, NOM_Y + 17, &POLICE_PETITE, C_LEGENDE, reste);
        d_clip_tout();
    }

    int couche = U.chiffres ? 1 : 0;
    for (int r = 0; r < 4; r++)
    {
        int col = 0;
        for (int k = 0; k < 10 && TOUCHES[couche][r][k].t; k++)
        {
            const touche_t *t = &TOUCHES[couche][r][k];
            int x = 3 + col * TOUCHE_L, y = CLAVIER_Y + r * (TOUCHE_H + 2), l = t->u * TOUCHE_L - 1;
            int id = r * 10 + k;
            col += t->u;
            ajouter(W_TOUCHE, id, x, y, l, TOUCHE_H);
            bool f = focus(W_TOUCHE, id);
            bool speciale = t->t[0] > 0 && t->t[0] < 4;
            bool allumee = (!strcmp(t->t, T_MAJ) && U.maj) || (!strcmp(t->t, T_COUCHE) && U.chiffres);
            char aff[8];
            if (!speciale && (U.maj || !U.nom_edite[0]))
                majuscule(t->t, aff);
            else
                strcpy(aff, t->t);
            if (!zone(cle(W_TOUCHE, id), sig_texte(sig(sig(sig(id, f), allumee), couche), aff)))
                continue;
            // Une touche en relief : un filet clair en haut, plus sombre en bas.
            sous(x, y, l, TOUCHE_H);
            couleur_t fond = allumee ? melange(C_CASE, C_ACCENT, 5) : (speciale ? C_CASE : C_RELEVE);
            if (f)
                fond = C_GRIS7;
            touche_relief(x, y, l, TOUCHE_H, 3, fond, C_PANNEAU, 2);
            d_rect(x + 3, y, l - 6, 1, speciale ? C_GRIS6 : C_GRIS8);
            if (f)
                d_cadre(x, y, l, TOUCHE_H, 3, C_BLANC);
            couleur_t encre = allumee ? C_ACCENT : (speciale ? C_SECOND : C_TEXTE);
            int yi = y + (TOUCHE_H - 2 - 14) / 2;
            if (!strcmp(t->t, T_EFF))
                d_icone(x + (l - 14) / 2, yi, ICONE_EFFACER, encre);
            else if (!strcmp(t->t, T_MAJ))
                d_icone(x + (l - 14) / 2, yi, ICONE_HAUT, encre);
            else if (!strcmp(t->t, T_COUCHE))
                tx_c(x, base_centree(y, TOUCHE_H - 2, &POLICE_PETITE), l, &POLICE_PETITE, encre,
                     U.chiffres ? "abc" : "123 éô");
            else if (!strcmp(t->t, " "))
                tx_c(x, base_centree(y, TOUCHE_H - 2, &POLICE_PETITE), l, &POLICE_PETITE, C_LEGENDE, "espace");
            else
                tx_c(x, base_centree(y, TOUCHE_H - 2, &POLICE_TEXTE), l, &POLICE_TEXTE, encre, aff);
            d_clip_tout();
        }
    }
}

// L'écran du haut : à refaire (P13). La clé d'un réseau a le sien (haut_cle, page_midi.h) ; chercher un son, le ciel (P22).
static void haut_clavier(void) { haut_cle(); }
