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

// La barre d'onglets : les quatre pages du mode (celle où l'on est : en blanc, c'est tout), R et ses deux flèches pour changer de
// mode, et la lecture (en ambre quand l'arrêt attend la mesure ; EXT quand l'horloge vient du Mac).
static void barre_onglets(void)
{
    const int ici = onglet_de(U.page), y = BARRE_Y, h = HAUTEUR - BARRE_Y;
    for (int i = 0; i < NB_PAGES; i++)
    {
        const int x = 2 + i * 44, l = 44;
        ajouter(W_ONGLET, i, x, y, l, h);
        const bool f = focus(W_ONGLET, i);
        if (!zone(cle(W_ONGLET, i), sig(sig(ici == i, f), U.mode)))
            continue;
        const vue_t V = place_neuve(BAS, x, y, l, h);
        const int gris = ici == i ? BLANC : GRIS_MOT;
        if (f)
            croix_cadre(&V, x, y, l, 27);
        picto(&V, (live() ? PICTO_JOUER : PICTO_PAS) + i, x + 14, y + 2, gris);
        lib(&V, PX(x + 22), PX(y + 18), dire_pour(NOMS_ONGLETS[U.mode][i], "onglet"), gris, MILIEU);
    }

    // R : changer de mode au stylet
    ajouter(W_BOUTON, B_MODE, 180, y, 36, h);
    const bool fm = focus(W_BOUTON, B_MODE);
    if (zone(cle(W_BOUTON, B_MODE), sig(fm, 1)))
    {
        const vue_t V = place_neuve(BAS, 180, y, 36, h);
        if (fm)
            croix_cadre(&V, 180, y, 36, 27);
        lib(&V, PX(188), PX(y + 9), "R", GRIS_MOT, GAUCHE);
        for (int s = -1; s <= 1; s += 2)
        {
            const int x = PX(203 + 3 * s), b = PX(y + (s < 0 ? 6 : 18));
            ligne(&V, x, PX(y + 6), x, PX(y + 18), CLAIR);
            trait(&V, (pt_t[3]){ pt(x - PX(3), b - s * PX(3)), pt(x, b), pt(x + PX(3), b - s * PX(3)) }, 3, CLAIR);
        }
    }

    // La lecture
    const bool joue = seq_joue(), attend = joue && live() && seq_scene_en_attente() == SCENE_FIN;
    ajouter(W_BOUTON, B_LECTURE, 216, y, LARGEUR - 216, h);
    const bool f = focus(W_BOUTON, B_LECTURE);
    if (zone(cle(W_BOUTON, B_LECTURE), sig(sig(sig(joue, f), P->horloge), attend)))
    {
        const vue_t V = place_neuve(BAS, 216, y, LARGEUR - 216, h), A = vue_teinte(&V, attend ? AMBRE : ENCRE);
        if (f)
            croix_cadre(&V, 216, y, 37, 27);
        if (P->horloge)
            lib(&V, PX(236), PX(y + 9), "EXT", joue ? BLANC : CLAIR, MILIEU);
        else if (joue)
            carre_arret(&A, PX(235.5), PX(y + 12.5), BLANC);
        else
            triangle(&V, PX(231), PX(y + 12), CLAIR);
        if (attend)
            dessous_attend(&V, PX(226), PX(245), PX(y + 23));
    }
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
    if (c && !seq_joue())
        passer(CHUT, dire(nom), NULL, 0);
    message(MSG_OK, "%s %s", nom, c ? (m ? "coupé" : "coupée") : (m ? "rétabli" : "rétablie"));
}

static bool batterie_sonne(void)
{
    for (int f = 0; f < NB_FUTS; f++)
        if (synthe_frappe_en_cours(f))
            return true;
    return false;
}

// Les rails : en haut de l'écran du bas, les pistes (batterie comprise) ou les sections des Réglages. Une case se touche de 0 à 25.
#define RAIL_BAS 25             // la première rangée de la page, dessous
static const uint8_t LARG5[NB_PISTES + 1] = { 50, 49, 50, 49, 50 };

// Les pistes (en-tête des pages Pas et Son) : la choisie soulignée de sa teinte, les autres un point, plus gros quand elle sonne.
static void pastilles(void)
{
    int x = 4;
    uint32_t sonnent = batterie_sonne() ? 1u << PISTE_BATTERIE : 0;
    for (int n = 0; n < 128; n += 4)
        if (quatre_notes(n))
            for (int k = n; k < n + 4; k++)
                sonnent |= U.notes[k] ? 1u << ((U.notes[k] - 1) & 31) : 0;
    etage(0, 0, RAIL_BAS);
    for (int t = 0; t <= NB_PISTES; t++)
    {
        const bool sonne = sonnent >> t & 1;
        segment(W_PISTE, t, x, 0, LARG5[t], 26, dire(NOMS_PISTES[t]),
                &(segment_t){ .choisi = U.piste == t, .coupe = *muet_de(t), .attend = seq_coupures_en_attente() >> t & 1,
                              .teinte = TEINTES_PISTES[t], .point = sonne ? PART(1.5) : PART(0.8) });
        x += LARG5[t];
    }
    etage(1, RAIL_BAS, BARRE_Y);
}

// Les six sections des Réglages ; une septième, Rendus, quand son fragment la donne (pas sur la DS) : elles se serrent.
static const uint8_t LARG6[NB_SECTIONS] = { 34, 51, 30, 38, 50, 45 };
static const uint8_t LARG7[NB_SECTIONS + 1] = { 30, 47, 27, 33, 46, 41, 24 };

static void sections(void)
{
    const int nb = NB_SECTIONS + rendus_section();
    etage(0, 0, RAIL_BAS);
    for (int s = 0, x = 4; s < nb; s++)
    {
        const int l = nb > NB_SECTIONS ? LARG7[s] : LARG6[s];
        segment(W_SECTION, s, x, 0, l, 26, dire(s < NB_SECTIONS ? NOMS_SECTIONS[s] : "Rendus|section"),
                &(segment_t){ .choisi = U.section == s && U.page == PAGE_REGLAGES });
        x += l;
    }
    etage(1, RAIL_BAS, BARRE_Y);
}
