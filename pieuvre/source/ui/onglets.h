// TakoTakt avec la pieuvre. Les deux modes, la barre d'onglets, les coupures, le rail des pistes et celui des sections.

// Les deux modes : Live a ses pages (et le clavier, quand il nomme une
// scène) ; chaque mode garde la page où l'on était.
static bool live(void)
{
    return U.mode == MODE_LIVE;
}

static bool page_live(int page)
{
    return page >= PAGE_JOUER && page <= PAGE_MIXAGE;
}

// L'onglet d'une page dans son mode (une sous-page : celui d'où elle vient).
static int onglet_de(int page)
{
    if (page_live(page))
        return page - PAGE_JOUER;
    if (page == PAGE_CLAVIER && live())
        return PAGE_SCENES - PAGE_JOUER;
    return page >= NB_PAGES ? PAGE_REGLAGES : page;
}

static int page_de_l_onglet(int i)
{
    return live() ? PAGE_JOUER + i : i;
}

static void basculer_mode(void)
{
    int p = U.page;
    U.mode = live() ? MODE_COMPO : MODE_LIVE;
    changer_page(U.page_autre);
    U.page_autre = p;
    U.page_dessinee = -1;       // tout redessiner (le clavier sert aux deux)
    U.page_haut = -1;
}

static void onglet_suivant(void)
{
    changer_page(page_de_l_onglet((onglet_de(U.page) + 1) % NB_PAGES));
}

// Barre d'onglets : les quatre pages du mode (un voyant sur la page choisie :
// l'accent en Compo, le blanc en Live), R ⇅ pour changer de mode, et la
// lecture (verte en lecture ; en Live, de la couleur d'attente quand l'arrêt
// attend la mesure).

static void barre_onglets(void)
{
    int choisi_i = onglet_de(U.page), m = U.mode;
    const int y = BARRE_Y, h = HAUTEUR - BARRE_Y;
    support_debut(0, y, LARGEUR, h, 0, C_PANNEAU, C_RELEVE);
    if (zone(cle(W_DECOR, 1), 1))
    {
        sous(0, y, LARGEUR, h);
        d_clip_tout();
    }
    for (int i = 0; i < NB_PAGES; i++)
    {
        int x = 2 + i * 44, l = 44;
        ajouter(W_ONGLET, i, x, y, l, h);
        bool choisi = choisi_i == i;
        bool f = focus(W_ONGLET, i);
        if (!zone(cle(W_ONGLET, i), sig(sig(choisi, f), m)))
            continue;
        sous(x, y, l, h);
        couleur_t c = choisi ? C_TEXTE : C_LEGENDE;
        if (f)
            d_cadre(x + 1, y + 3, l - 2, h - 4, 5, C_BLANC);
        d_icone(x + 15, y + 3, ICONES_ONGLETS[m][i], c);
        tx_c(x, y + 26, l, &POLICE_PETITE, c, NOMS_ONGLETS[m][i]);
        if (choisi)
            d_arrondi(x + 14, y, 16, 2, 1, m == MODE_LIVE ? C_BLANC : C_ACCENT);
        d_clip_tout();
    }

    // R ⇅ : changer de mode au stylet
    ajouter(W_BOUTON, B_MODE, 180, y, 36, h);
    bool fm = focus(W_BOUTON, B_MODE);
    if (zone(cle(W_BOUTON, B_MODE), sig(fm, 1)))
    {
        sous(180, y, 36, h);
        const int bx = 182, by = y + 3, bl = 32, bh = 24;
        d_panneau(bx, by, bl, bh, 6, C_RELEVE, C_GRIS7);
        if (fm)
            d_cadre(bx, by, bl, bh, 6, C_BLANC);
        tx(bx + 6, by + 16, &POLICE_CAPITALE, C_SECOND, "R");
        d_icone(bx + 15, by + 6, ICONE_ECHANGER_12, C_TEXTE);
        d_clip_tout();
    }

    // Lecture
    bool joue = seq_joue();
    bool arret_attend = joue && live() && seq_scene_en_attente() == SCENE_FIN;
    ajouter(W_BOUTON, B_LECTURE, 216, y, LARGEUR - 216, h);
    bool f = focus(W_BOUTON, B_LECTURE);
    if (zone(cle(W_BOUTON, B_LECTURE), sig(sig(sig(joue, f), P->horloge), arret_attend)))
    {
        sous(216, y, LARGEUR - 216, h);
        const int bx = 218, by = y + 3, bl = 34, bh = 24;
        bool vert = joue && !P->horloge;
        d_panneau(bx, by, bl, bh, 6, arret_attend ? C_ATTENTE : (vert ? C_OK : C_RELEVE), C_GRIS7);
        if (f)
            d_cadre(bx, by, bl, bh, 6, C_BLANC);
        if (P->horloge)
            tx_c(bx, base_centree(by, bh, &POLICE_CAPITALE), bl, &POLICE_CAPITALE, C_BLEU, "EXT");
        else
            d_icone(bx + (bl - 14) / 2, by + (bh - 14) / 2, joue ? ICONE_ARRET : ICONE_LECTURE,
                    joue ? C_FACADE : C_TEXTE);
        d_clip_tout();
    }
    support_fin();
}

// Coupures : une piste (0 à 3), la batterie, ou un fût (COUPURE_FUT + fût)

static bool est_coupe(int cible)
{
    if (cible < NB_PISTES)
        return P->pistes[cible].muet;
    if (cible == PISTE_BATTERIE)
        return P->batterie.muet;
    return (P->batterie.muets >> (cible - COUPURE_FUT)) & 1;
}

// Tout de suite, ou au premier temps de la mesure suivante (en lecture).
static void couper(int cible, bool a_la_mesure)
{
    seq_couper(cible, a_la_mesure);
    const char *nom = cible < COUPURE_FUT ? NOMS_PISTES[cible] : NOMS_FUTS[cible - COUPURE_FUT];
    // Les pistes (et la caisse) au féminin ; le kick et le charley au masculin.
    bool m = cible == COUPURE_FUT + FUT_KICK || cible == COUPURE_FUT + FUT_CHARLEY;
    bool c = est_coupe(cible);
    if (a_la_mesure && seq_joue())
    {
        // En attente, ce qui se fera ; annulée, ce qui ne se fera pas.
        if (seq_coupures_en_attente() >> cible & 1)
            message(MSG_ATTENTE, "%s %s à la mesure", nom,
                    c ? (m ? "rétabli" : "rétablie") : (m ? "coupé" : "coupée"));
        else
            message(MSG_ATTENTE, "%s : %s", nom, c ? "retour annulé" : "coupure annulée");
        return;
    }
    message(c ? MSG_ATTENTE : MSG_OK, "%s %s", nom, c ? (m ? "coupé" : "coupée") : (m ? "rétabli" : "rétablie"));
}

static bool batterie_sonne(void)
{
    for (int f = 0; f < NB_FUTS; f++)
        if (synthe_frappe_en_cours(f))
            return true;
    return false;
}

// Les rails : un panneau de 22 en haut de l'écran du bas, cinq cases (les
// pistes, batterie comprise, ou les sections des Réglages). Une case se
// touche de 0 à 25 (le haut de l'écran compris).
static const uint8_t LARG5[5] = { 50, 49, 50, 49, 50 };

// Les pistes (en-tête des pages Pas et Son) : une pastille qui s'allume
// quand la piste sonne, le nom barré de rouge quand elle est coupée, un
// cadre de la couleur d'attente quand une coupure attend la mesure suivante.
static void pastilles(void)
{
    support_debut(4, 2, 248, RAIL_H, 5, C_PANNEAU, 0);
    int x = 4;
    for (int t = 0; t <= NB_PISTES; t++)
    {
        int l = LARG5[t];
        ajouter(W_PISTE, t, x, 0, l, 26);
        bool muet = *muet_de(t);
        bool choisi = U.piste == t, f = focus(W_PISTE, t);
        bool sonne = t == PISTE_BATTERIE && batterie_sonne();
        bool attente = seq_coupures_en_attente() >> t & 1;
        for (int n = 0; n < 128; n++)
            sonne |= U.notes[n] == t + 1;
        if (zone(cle(W_PISTE, t), sig(sig(sig(sig(choisi, f), muet), sonne), attente)))
        {
            sous(x, 0, l, 25);
            if (choisi)
                d_arrondi(x + 1, 3, l - 2, RAIL_H - 2, 4, melange(C_CASE, COUL[t], 4));
            if (attente)
                d_cadre(x + 1, 3, l - 2, RAIL_H - 2, 4, C_ATTENTE);
            else if (f)
                d_cadre(x + 1, 3, l - 2, RAIL_H - 2, 4, C_BLANC);
            d_arrondi(x + 5, 10, 5, 5, 2, muet ? C_ETEINT : (sonne ? C_BLANC : COUL[t]));
            int w = tx_l(x + 12, 17, l - 13, &POLICE_PETITE,
                         choisi ? C_TEXTE : (muet ? C_LEGENDE : C_SECOND), NOMS_PISTES[t]);
            if (muet)
                d_rect(x + 12, 13, w, 1, C_ROUGE);      // barré

            d_clip_tout();
        }
        x += l;
    }
    support_fin();
}

// Les six sections des Réglages ; une septième, Rendus, quand le fragment
// des rendus la donne (ui_rendus.h) : elles se serrent.
static const uint8_t LARG6[NB_SECTIONS] = { 40, 37, 33, 38, 36, 64 };
static const uint8_t LARG7[NB_SECTIONS + 1] = { 38, 34, 30, 35, 33, 44, 34 };

static void sections(void)
{
    support_debut(4, 2, 248, RAIL_H, 5, C_PANNEAU, 0);
    int x = 4;
    const int nb = NB_SECTIONS + rendus_section();
    for (int s = 0; s < nb; s++)
    {
        int l = nb > NB_SECTIONS ? LARG7[s] : LARG6[s];
        ajouter(W_SECTION, s, x, 0, l, 26);
        bool choisi = U.section == s && U.page == PAGE_REGLAGES, f = focus(W_SECTION, s);
        if (zone(cle(W_SECTION, s), sig(sig(choisi, f), x)))
        {
            sous(x, 0, l, 25);
            if (choisi)
            {
                d_arrondi(x + 1, 3, l - 2, RAIL_H - 2, 4, C_RELEVE);
                d_rect(x + 5, 3, l - 10, 1, C_CREUX);
            }
            if (f)
                d_cadre(x + 1, 3, l - 2, RAIL_H - 2, 4, C_BLANC);
            tx_c(x, 17, l, &POLICE_PETITE, choisi ? C_TEXTE : C_LEGENDE, s < NB_SECTIONS ? NOMS_SECTIONS[s] : "Rendus");
            d_clip_tout();
        }
        x += l;
    }
    support_fin();
}
