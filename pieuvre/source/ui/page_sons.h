// TakoTakt avec la pieuvre. Compo › Son : la vue des sons et le piano. Fiche P22 (avec lot_sons.h).

// Page Son

// Le piano de l'onglet ♪ : deux octaves, en grand
#define PIANO_X 9
#define PIANO_Y 107
#define PIANO_H 51
#define PIANO_NOIRE_H 31
#define PIANO_TOUCHE 17

static int base_clavier(void)
{
    return 12 * (U.octave_clavier + 2);
}

// La note sous un point du piano de la page Son.
static int note_piano(int px, int py)
{
    int base = base_clavier();
    if (py < PIANO_Y + PIANO_NOIRE_H)
    {
        for (int k = 0; k < 13; k++)
        {
            if (k % 7 == 2 || k % 7 == 6)
                continue;
            int bx = PIANO_X + (k + 1) * PIANO_TOUCHE - 5;
            if (px >= bx && px < bx + 10)
                return base + 12 * (k / 7) + BLANCHES[k % 7] + 1;
        }
    }
    int k = borner((px - PIANO_X) / PIANO_TOUCHE, 0, 13);
    return base + 12 * (k / 7) + BLANCHES[k % 7];
}

// Le piano : touches ivoire en relief, noires avec un reflet ; celles qui
// sonnent de la couleur de la piste.
static void piano(void)
{
    ajouter(W_PIANO, 0, PIANO_X, PIANO_Y, 14 * PIANO_TOUCHE, PIANO_H);
    int base = base_clavier();
    uint32_t sg = sig(base, U.piste);
    for (int n = base; n < base + 24; n++)
        sg = sig(sg, U.notes[n] == U.piste + 1);
    if (!zone(cle(W_PIANO, 0), sg))
        return;
    couleur_t c = couleur_piste(), co = melange(c, C_FACADE, 4);
    sous(0, PIANO_Y, LARGEUR, PIANO_H);
    for (int k = 0; k < 14; k++)
    {
        int n = base + 12 * (k / 7) + BLANCHES[k % 7];
        bool actif = U.notes[n] == U.piste + 1;
        touche_relief(PIANO_X + k * PIANO_TOUCHE, PIANO_Y, PIANO_TOUCHE - 1, PIANO_H, 3, actif ? c : C_IVOIRE,
                      actif ? co : C_IVOIRE_OMBRE, 5);
    }
    for (int k = 0; k < 13; k++)
    {
        if (k % 7 == 2 || k % 7 == 6)
            continue;
        int n = base + 12 * (k / 7) + BLANCHES[k % 7] + 1;
        bool actif = U.notes[n] == U.piste + 1;
        int bx = PIANO_X + (k + 1) * PIANO_TOUCHE - 5;
        d_arrondi(bx, PIANO_Y, 10, PIANO_NOIRE_H, 2, actif ? c : C_PANNEAU);
        d_rect(bx + 1, PIANO_Y + PIANO_NOIRE_H - 4, 8, 3, actif ? co : C_GRIS7);
    }
    d_clip_tout();
}

// L'onglet ♪ : l'octave, puis le piano (de 78 à 158).
static void page_piano(void)
{
    // L'octave du piano (son C le plus grave), puis le piano
    if (zone(cle(W_DECOR, 32), 1))
    {
        sous(0, 81, 46, 22);
        tx(6, 93, &POLICE_CAPITALE, C_LEGENDE, "OCTAVE");
        d_clip_tout();
    }
    support_debut(48, 81, 96, 22, 4, C_PANNEAU, C_RELEVE);
    bouton(B_OCT_MOINS, 48, 81, 30, 22, ICONE_MOINS, NULL, STYLE_DISCRET);
    char oct[8];
    texte_note(base_clavier(), oct);
    if (zone(cle(W_DECOR, 31), sig_texte(0, oct)))
    {
        sous(78, 81, 36, 22);
        d_rect(78, 86, 1, 12, C_RELEVE);
        d_rect(113, 86, 1, 12, C_RELEVE);
        tx_c(78, 96, 36, &POLICE_FORTE, C_TEXTE, oct);
        d_clip_tout();
    }
    bouton(B_OCT_PLUS, 114, 81, 30, 22, ICONE_PLUS, NULL, STYLE_DISCRET);
    support_fin();
    piano();
}

// La ligne du son, la vue ouverte : sa page (ou la recherche), que ‹ › tournent, puis le tri et la loupe (lot_sons.h).
static void ligne_des_sons(void)
{
    enum { L = 122 };
    bouton(biblio_fleche(B_PRE_PREC), 4, 28, 30, 22, ICONE_GAUCHE, NULL, STYLE_NORMAL);
    ajouter(W_BOUTON, B_SONS, 37, 28, L, 22);
    const bool f = focus(W_BOUTON, B_SONS);
    if (zone(cle(W_BOUTON, B_SONS), sig(sig(sig(f, 2), biblio_sig_titre()), nb_pages_sons())))
    {
        sous(37, 28, L, 22);
        d_arrondi(37, 28, L, 22, 4, melange(C_CASE, C_ACCENT, 5));
        if (f)
            d_cadre(37, 28, L, 22, 4, C_BLANC);
        const int ic = ICONE_HAUT_10;
        d_icone(37 + L - 8 - ICONES[ic].l, 28 + (22 - ICONES[ic].h) / 2, ic, C_ACCENT);
        char t[64];
        biblio_titre(t);
        const int libre = L - 16 - ICONES[ic].l, lt = d_largeur(&POLICE_TEXTE, t);
        tx_l(37 + 5 + (lt < libre ? (libre - lt) / 2 : 0), 43, libre, &POLICE_TEXTE, C_ACCENT, t);
        d_clip_tout();
    }
    biblio_ligne();
    bouton(biblio_fleche(B_PRE_SUIV), 222, 28, 30, 22, ICONE_DROITE, NULL, STYLE_NORMAL);
}

// La vue des sons : quatre rangées de deux, de 54 à 156
#define VUE_SONS_Y 54

// La vue des sons : huit par page, en deux colonnes de quatre ; celui de la
// piste dans sa couleur, sa famille (pour la carte, son groupe : favoris,
// étiquette) au premier de chacune et en haut de la page. Le toucher le fait
// entendre, le second le donne (lot_sons.h). Ceux de la carte ont un point :
// plein, un sample ; creux, des réglages ; et à côté du nom d'un sample, son
// type, si le Lab l'a dit. Celui qu'on écoute (sinon celui de
// la piste), s'il est de la carte, a son étoile et son ⋯.
static void vue_sons(int p, couleur_t c)
{
    if (biblio_panneau_ouvert())
    {
        biblio_panneau();
        return;
    }
    int nb = 0;                 // les sons de la page
    const int outils = biblio_case_outils(U.page_sons);
    for (int i = 0; i < SONS_PAGE; i++)
    {
        int k = biblio_place(U.page_sons, i);
        const int x = i % 2 ? 130 : 4, y = VUE_SONS_Y + i / 2 * 26, l = i == outils ? 74 : 122, h = 24;
        bool la = k >= 0, lab = k >= NB_PREREGLAGES, choisi = la && k == p, f = la && focus(W_PREREGLAGE, i);
        const char *nom = !la ? "" : (!lab ? PREREGLAGES[k].nom
                              : (est_miroir() ? DU_CHEF.page[i] : sons_carte[k - NB_PREREGLAGES].entete.nom));
        bool sample = lab && (est_miroir() ? DU_CHEF.samples >> i & 1 : !patch_de_place(k));
        nb += la;
        if (la)
            ajouter(W_PREREGLAGE, i, x, y, l, h);
        // La famille, ou le groupe de la carte, au premier de chacun ; rien à
        // côté de l'étoile et du ⋯.
        const uint8_t marque = lab && la ? biblio_marque(k, i) : 0;
        const bool favori = marque >> 7;
        const int type = lab && la ? biblio_type(k, i) : 0;
        const char *fa = "";
        if (la && !lab && (i == 0 || famille_de(k) != famille_de(k - 1)))
            fa = famille(k);
        else if (la && lab
                 && (i == 0 || k == NB_PREREGLAGES
                     || strcmp(biblio_groupe(marque), biblio_groupe(biblio_marque(k - 1, i - 1)))))
            fa = biblio_groupe(marque);
        if (i == outils && lab)
        {
            fa = "";
            biblio_outils(i, x + l, y, favori);
        }
        if (!zone(cle(W_PREREGLAGE, i),
                  sig(sig_texte(sig(sig_texte(sig(sig(sig(sig(k, la), choisi), f), U.piste), nom), sample), fa),
                      sig(sig(marque, l), type))))
            continue;
        sous(x, y, l, h);
        if (la)
        {
            d_panneau(x, y, l, h, 4, choisi ? melange(C_CASE, c, 4) : C_PANNEAU, C_RELEVE);
            if (f)
                d_cadre(x, y, l, h, 4, C_BLANC);
            int b = base_centree(y, h, &POLICE_TEXTE), xn = 6;
            if (lab)
            {
                if (sample)
                    d_arrondi(x + 6, y + 9, 6, 6, 3, C_TEXTE);
                else
                    d_cadre(x + 6, y + 9, 6, 6, 3, C_SECOND);
                xn = 16;
            }
            // Le type (un groupe du même mot le dit déjà). À l'étroit, « Carte »
            // et « Favoris » lui laissent leur place (le point et l'étoile les
            // disent), puis le nom se coupe ; à côté de l'étoile et du ⋯, c'est
            // le type qui s'en va.
            const char *ty = biblio_nom_type(type);
            if (!strcmp(ty, fa))
                ty = "";
            int lt = ty[0] ? 4 + d_largeur(&POLICE_PETITE, ty) : 0;
            const int libre = l - 6 - xn - lt - (favori && i != outils ? 12 : 0) - d_largeur(&POLICE_TEXTE, nom);
            if (lt && fa[0] && 5 + d_largeur(&POLICE_PETITE, fa) > libre && (favori || !strcmp(fa, biblio_groupe(0))))
                fa = "";
            if (lt && i == outils && libre < 0)
                lt = 0;
            int lf = fa[0] ? tx_d(x + l - 6, b, &POLICE_PETITE, C_LEGENDE, fa) + 5 : 0;
            if (favori && i != outils)
            {
                biblio_etoile(x + l - 6 - lf - 9, y + 7, C_ACCENT, true);
                lf += 12;
            }
            const int ln = tx_l(x + xn, b, l - 6 - xn - lf - lt, &POLICE_TEXTE, C_TEXTE, nom);
            if (lt)
                tx(x + xn + ln + 4, b, &POLICE_PETITE, C_LEGENDE, ty);
        }
        d_clip_tout();
    }
    // La carte : ce que disent les points, s'il reste deux rangées ; sans
    // aucun son, où les ranger.
    if (U.page_sons < pages_usine() || nb > 4)
        return;
    bool sans = est_miroir() ? DU_CHEF.pas_de_carte : !stockage_pret();
    if (!zone(cle(W_DECOR, nb ? 34 : 35), sig(sans, U.piste)))
        return;
    const int y = nb ? 118 : 68;
    sous(4, y - 12, 248, 30);
    tx(6, y, &POLICE_PETITE, C_LEGENDE, nb ? "Les sons faits dans le Lab, lus sur la carte."
                                          : (sans ? "Pas de carte." : "Aucun son du Lab sur la carte."));
    if (nb || !sans)
        tx(6, y + 13, &POLICE_PETITE, C_LEGENDE, nb ? "Un point plein : un sample. Un point creux : des réglages."
                                                   : "Ils se rangent dans takotakt/sons/.");
    d_clip_tout();
}

// L'écran du haut de la vue des sons (celle d'un fût aussi) et du piano (l'aiguillage : HAUTS_SON, page_son.h) : l'ancien, en attendant.
static void bande_sons(void)
{
    if (batterie_choisie())
        bande_fut();
    else
        bande_resume();
}

static void haut_sons(void)
{
    if (batterie_choisie())
        haut_fut();
    else
        haut_son_avant();
}

static void bande_piano(void)
{
    bande_resume();
}

static void haut_piano(void)
{
    haut_son_avant();
}
