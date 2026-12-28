// TakoTakt avec la pieuvre. Live › Gestes, Mixage. Fiche P15 (avec lot_nuage.h).

// Live › Gestes : le filtre en XY (le centre, c'est le son tel qu'il est ;
// il y revient au relâcher), sur les pistes choisies ; Break, Roulement et
// Écho, à tenir au doigt ou par Y, X et B.

// (Sa place et celle des gestes viennent du fragment du nuage, qui serre la
// page quand son carré est là : lot_nuage.h.)
static void pave_xy(void)
{
    const place_t c = nuage_place_xy(0);
    const int x0 = c.x, y0 = c.y, l = c.l, h = c.h;
    ajouter(W_XY, 0, x0, y0, l, h);
    int px = U.xy_x * (l / 2 - 7) / 69, py = U.xy_y * (h / 2 - 7) / 51;
    if (!zone(cle(W_XY, 0), sig(sig(sig(sig(sig(U.xy_x, U.xy_y), U.cibles), 1), x0), l)))
        return;
    sous(x0, y0, l, h);
    d_arrondi(x0, y0, l, h, 6, C_PANNEAU);
    couleur_t grille = melange(C_PANNEAU, C_CASE, 8);
    for (int k = 1; k <= 3; k += 2)
    {
        d_rect(x0 + l * k / 4, y0 + 6, 1, h - 12, grille);
        d_rect(x0 + 6, y0 + h * k / 4, l - 12, 1, grille);
    }
    d_rect(x0 + l / 2, y0 + 6, 1, h - 12, C_CASE);
    d_rect(x0 + 6, y0 + h / 2, l - 12, 1, C_CASE);
    tx(x0 + 6, y0 + 13, &POLICE_CAPITALE, C_LEGENDE, "FILTRE");
    char t[32];
    snprintf(t, sizeof(t), "%+d · %+d", U.xy_x * 2 / 3, -U.xy_y * 4 / 3);
    tx_d(x0 + l - 6, y0 + 13, &POLICE_PETITE, U.cibles ? C_TEXTE : C_LEGENDE, U.cibles ? t : "aucune piste");
    tx(x0 + 6, y0 + h - 6, &POLICE_PETITE, C_LEGENDE, "– sombre");
    tx_d(x0 + l - 6, y0 + h - 6, &POLICE_PETITE, C_LEGENDE, "clair +");
    int cx = x0 + l / 2, cy = y0 + h / 2;
    d_ligne(cx, cy, cx + px, cy + py, C_SECOND);
    d_arrondi(cx - 2, cy - 2, 5, 5, 2, C_SECOND);
    d_arrondi(cx + px - 8, cy + py - 8, 16, 16, 8, C_PANNEAU);
    d_arrondi(cx + px - 6, cy + py - 6, 12, 12, 6, C_BLANC);
    d_clip_tout();
}

static void geste_pad(int g)
{
    static const char *const NOMS[NB_GESTES] = { "Break", "Roulement", "Écho" };
    static const char *const QUOI[NB_GESTES] = { "kick et basse", "caisse · 1/16", "lancer" };
    static const char *const TOUCHES_G[NB_GESTES] = { "Y", "X", "B" };
    static const char *const COURTS[NB_GESTES] = { "Break", "Roul.", "Écho" };
    const place_t c = nuage_place_geste(g);
    const int x = c.x, y = c.y, l = c.l, h = c.h;
    ajouter(W_GESTE, g, x, y, l, h);
    bool tenu = U.geste[g];
    if (!zone(cle(W_GESTE, g), sig(sig(sig(g, tenu), x), l)))
        return;
    sous(x, y, l, h);
    d_arrondi(x, y, l, h, 6, tenu ? C_TEXTE : melange(C_CASE, C_BLANC, 1));
    if (!tenu)
        d_cadre(x, y, l, h, 6, C_RELEVE);
    if (l < 80)
    {
        // Serré (le carré du nuage est là) : son nom court, sa touche dessous.
        const int xt = x + (l - 16) / 2;
        tx_c(x, y + 14, l, &POLICE_PETITE, tenu ? C_FACADE : C_TEXTE, COURTS[g]);
        d_arrondi(xt, y + 18, 16, 14, 3, tenu ? melange(C_TEXTE, C_FACADE, 4) : C_CASE);
        if (!tenu)
            d_rect(xt + 2, y + 31, 12, 1, C_CREUX);
        tx_c(xt, y + 28, 16, &POLICE_CAPITALE, tenu ? C_FACADE : C_TEXTE, TOUCHES_G[g]);
        d_clip_tout();
        return;
    }
    tx(x + 8, y + 16, &POLICE_TEXTE, tenu ? C_FACADE : C_TEXTE, NOMS[g]);
    tx(x + 8, y + 28, &POLICE_PETITE, tenu ? melange(C_TEXTE, C_FACADE, 8) : C_LEGENDE,
       tenu && g == GESTE_BREAK ? "lâcher : le 1" : QUOI[g]);
    d_arrondi(x + l - 22, y + 4, 16, 14, 3, tenu ? melange(C_TEXTE, C_FACADE, 4) : C_CASE);
    if (!tenu)
        d_rect(x + l - 20, y + 17, 12, 1, C_CREUX);
    tx_c(x + l - 22, y + 14, 16, &POLICE_CAPITALE, tenu ? C_FACADE : C_TEXTE, TOUCHES_G[g]);
    d_clip_tout();
}

static void cible_filtre(int t)
{
    const int x = 4 + t * 62, y = 126, l = 58, h = 24;
    ajouter(W_CIBLE, t, x, y, l, h);
    bool choisi = U.cibles >> t & 1;
    if (!zone(cle(W_CIBLE, t), sig(t, choisi)))
        return;
    sous(x, y, l, h);
    couleur_t c = COUL[t];
    d_arrondi(x, y, l, h, 4, choisi ? melange(C_CASE, c, 4) : C_PANNEAU);
    d_arrondi(x + 7, y + 9, 5, 5, 2, choisi ? c : melange(C_PANNEAU, c, 6));
    tx_l(x + 17, y + 16, l - 19, &POLICE_PETITE, choisi ? C_TEXTE : C_LEGENDE, NOMS_PISTES[t]);
    d_clip_tout();
}

static void page_gestes(void)
{
    pave_xy();
    for (int g = 0; g < NB_GESTES; g++)
        geste_pad(g);
    for (int t = 0; t < NB_PISTES; t++)
        cible_filtre(t);
    nuage_dessiner();           // son carré et ses deux gestes, s'il est là (lot_nuage.h)
}

// Live › Mixage : six tranches, les quatre pistes, toute la batterie et le
// général. Chacune : l'écho (le niveau de l'écho pour le général) à
// glisser, le volume (un curseur qui suit le doigt), couper ; une piste hors
// de la scène est sombre, sans rouge.

#define MIX_Y 4
#define MIX_HAUT (MIX_Y + 64)   // la course du curseur
#define MIX_BAS (MIX_Y + 122)

static int champ_echo_de(int i)
{
    return i == 5 ? F_ECHO_N : F_MIX_ECHO + i;
}

static int champ_volume_de(int i)
{
    return i == 5 ? F_VOLUME : F_MIX_VOLUME + i;
}

static void tranche_mix(int i)
{
    const int x = 3 + i * 42, y = MIX_Y, l = 40, h = 154;
    bool general = i == 5;
    couleur_t c = general ? C_TEXTE : COUL[i];
    int ide = champ_echo_de(i), idv = champ_volume_de(i);
    ajouter(W_CHAMP, ide, x, y + 22, l, 24);
    ajouter(W_CHAMP, idv, x, y + 58, l, 70);
    support_debut(x, y, l, h, 5, C_PANNEAU, 0);
    if (zone(cle(W_DECOR, 210 + i), 1))
    {
        sous(x, y, l, h);
        d_arrondi(x + 6, y + 3, l - 12, 2, 1, c);
        tx_c(x, y + 16, l, &POLICE_PETITE, C_TEXTE, general ? "Général" : NOMS_PISTES[i]);
        tx_c(x, y + 28, l, &POLICE_CAPITALE, C_LEGENDE, general ? "NIVEAU" : "ÉCHO");
        if (general)
            tx_c(x, y + 143, l, &POLICE_CAPITALE, C_LEGENDE, "SORTIE");
        d_clip_tout();
    }

    // L'écho : une pilule, à glisser
    int e = champ_lire(ide);
    bool fe = focus(W_CHAMP, ide);
    if (zone(cle(W_CHAMP, ide), sig(sig(e, fe), i)))
    {
        sous(x + 3, y + 30, l - 6, 14);
        d_arrondi(x + 5, y + 31, 30, 12, 3, C_CREUX);
        int plein = 30 * e / 127;
        if (plein > 1)
            d_arrondi(x + 5, y + 31, plein, 12, 3, melange(C_CREUX, c, 6));
        char t[12];
        snprintf(t, sizeof(t), "%d", e);
        tx_c(x + 5, y + 40, 30, &POLICE_PETITE, C_TEXTE, t);
        if (fe)
            d_cadre(x + 4, y + 30, 32, 14, 3, C_BLANC);
        d_clip_tout();
    }

    // Le volume : sa valeur, la course, le curseur ; le général montre les
    // niveaux de sortie à côté.
    bool coupe = !general && est_coupe(i);
    int v = champ_lire(idv);
    bool fv = focus(W_CHAMP, idv);
    int hg = general ? hauteur_niveau(U.ng) : 0, hd = general ? hauteur_niveau(U.nd) : 0;
    if (zone(cle(W_CHAMP, idv), sig(sig(sig(sig(sig(v, fv), coupe), hg), hd), i)))
    {
        sous(x, y + 46, l, 82);
        char t[8];
        snprintf(t, sizeof(t), "%d", v);
        tx_c(x, y + 58, l, &POLICE_FORTE, coupe ? C_LEGENDE : C_TEXTE, t);
        int cap = MIX_BAS - (MIX_BAS - MIX_HAUT) * v / 127;
        d_arrondi(x + 18, MIX_HAUT, 4, MIX_BAS - MIX_HAUT, 2, C_CREUX);
        if (MIX_BAS > cap)
            d_arrondi(x + 18, cap, 4, MIX_BAS - cap, 2, coupe ? C_ETEINT : c);
        if (general)
        {
            for (int k = 0; k < 2; k++)
            {
                int n = k ? hd : hg, hh = (MIX_BAS - MIX_HAUT) * n / 33;
                d_rect(x + 27 + k * 4, MIX_HAUT, 2, MIX_BAS - MIX_HAUT, C_CASE);
                if (hh)
                {
                    d_rect(x + 27 + k * 4, MIX_BAS - hh, 2, hh, C_OK);
                    d_rect(x + 27 + k * 4, MIX_BAS - hh, 2, hh < 4 ? hh : 4, n >= 30 ? C_ALERTE : C_ATTENTE);
                }
            }
        }
        d_arrondi(x + 5, cap - 5, 30, 10, 3, C_IVOIRE);
        d_rect(x + 9, cap, 22, 1, C_IVOIRE_OMBRE);
        if (fv)
            d_cadre(x + 4, cap - 6, 32, 12, 3, C_BLANC);
        d_clip_tout();
    }

    // Couper (à la mesure ; L tenu : tout de suite), ou hors de la scène
    if (!general)
    {
        bool dans = P->scenes[scene_courante()].jouent >> i & 1;
        bool attend = seq_coupures_en_attente() >> i & 1;
        bool hors = coupe && !dans;
        const char *t = hors ? "Hors" : (coupe ? "Coupée" : "Couper");
        int style = attend ? STYLE_ATTENTE : (hors ? STYLE_DISCRET : (coupe ? STYLE_DANGER : STYLE_NORMAL));
        bouton_p(B_MIX_COUPER + i, x + 3, y + 128, 34, 22, -1, t, style, &POLICE_PETITE, 4);
    }
    support_fin();
}

static void page_mixage(void)
{
    for (int i = 0; i < 6; i++)
        tranche_mix(i);
}

// La valeur d'un champ de la table de mixage touché en (px, py) : l'écho
// suit la pilule, le volume la course du curseur.
static bool champ_mix(int id)
{
    return (id >= F_MIX_VOLUME && id < F_MIX_ECHO + NB_PISTES + 1)
           || (U.page == PAGE_MIXAGE && (id == F_VOLUME || id == F_ECHO_N));
}

static void toucher_mix(const widget_t *w, int px, int py)
{
    bool echo = w->id == F_ECHO_N || (w->id >= F_MIX_ECHO && w->id < F_MIX_ECHO + NB_PISTES + 1);
    int v = echo ? (px - (w->x + 5)) * 127 / 30 : (MIX_BAS - py) * 127 / (MIX_BAS - MIX_HAUT);
    v = borner(v, 0, 127);
    if (v != champ_lire(w->id))
        champ_ecrire(w->id, v);
}

// L'écran du haut de Tenir : à refaire (P15)
static void haut_gestes(void) { haut_live(); }
