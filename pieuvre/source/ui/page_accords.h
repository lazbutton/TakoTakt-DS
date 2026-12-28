// TakoTakt avec la pieuvre. Compo › Accords : la grille, l'accord choisi, la tonalité. Fiche P10.

// Page Accords

static const char *qualite_courte(int q)
{
    const char *n = QUALITES[borner(q, 0, NB_QUALITES - 1)].nom;
    if (!strcmp(n, "7sus4"))
        return "7sus";
    if (!strcmp(n, "mMaj7"))
        return "mM7";
    return n;
}

// Un accord de la progression : sa fondamentale, puis le reste de son nom.
// Le toucher le choisit et le fait entendre ; glisser dessus (vers le haut ou
// le bas) change son octave.
static void dessiner_accord(int i)
{
    const int l = 29, h = 23;
    int x = X8[i % 8], y = 28 + (i / 8) * 25;
    ajouter(W_ACCORD, i, x, y, l, h);
    bool f = focus(W_ACCORD, i);
    const accord_t *a = &P->accords[i];
    bool dans = i < P->nb_accords;
    bool joue = seq_joue() && seq_accord() == i;
    uint32_t sg = sig(sig(sig(sig(sig(sig(i, dans), f), joue), a->fond), a->qualite), a->duree);
    sg = sig(sig(sig(sig(sig(sg, i == P->nb_accords), U.accord == i), a->renv), a->voicing), (uint32_t)a->octave);
    if (!zone(cle(W_ACCORD, i), sg))
        return;
    char nom[24];
    accord_nom(a, nom);       // la basse change avec le renversement et le voicing
    sous(x, y, l, h);
    if (!dans)
    {
        if (i == P->nb_accords)
        {
            // La case où ajouter un accord
            d_pointilles(x, y, l, h, C_CREUX);
            d_icone(x + (l - 14) / 2, y + (h - 14) / 2, ICONE_PLUS, C_LEGENDE);
        }
        else
        {
            d_arrondi(x, y, l, h, 3, C_PANNEAU);
        }
        if (f)
            d_cadre(x, y, l, h, 3, C_BLANC);
        d_clip_tout();
        return;
    }
    couleur_t ca = COUL[PISTE_ACCORDS];
    couleur_t fond = joue ? ca : melange(C_CASE, ca, U.accord == i ? 6 : 3);
    couleur_t encre = joue ? C_FACADE : ca, encre2 = joue ? melange(ca, C_FACADE, 9) : C_SECOND;
    d_arrondi(x, y, l, h, 3, fond);
    d_rect(x + 3, y, 23, 1, melange(fond, C_BLANC, 3));
    // La fondamentale, puis le reste du nom (qualité, basse) ; abrégé s'il
    // ne tient pas.
    const char *racine = NOMS_NOTES[a->fond % 12];
    const char *reste = strncmp(nom, racine, strlen(racine)) ? qualite_courte(a->qualite) : nom + strlen(racine);
    if (d_largeur(&POLICE_PETITE, reste) > l - 5)
        reste = qualite_courte(a->qualite);
    tx_l(x + 4, y + 11, l - 5, &POLICE_FORTE, encre, racine);
    tx_l(x + 4, y + 20, l - 5, &POLICE_PETITE, encre2, reste);
    if (f)
        d_cadre(x, y, l, h, 3, C_BLANC);
    d_clip_tout();
}

// La tonalité en haut, un bouton : touchée, le panneau du bas la montre en
// grand avec sa gamme, à la place de l'accord choisi (encore : l'accord).
// Puis apprendre, insérer, supprimer ; la progression ; les degrés pour
// l'écrire ; l'accord choisi en un panneau (son octave : glisser sur lui).
// Le texte de la tonalité (« A mineur ») et sa police, pour un bouton de 92 :
// refaits seulement quand elle change.
static const char *texte_tonalite(const police_t **pol)
{
    static char ton[24];
    static const police_t *pt;
    static int vu = -1;
    int k = P->tonique * NB_MODES + P->mode;
    if (k != vu)
    {
        char mode[16];
        mode_minuscule(mode);
        snprintf(ton, sizeof(ton), "%s %s", NOMS_NOTES[borner(P->tonique, 0, 11)], mode);
        pt = &POLICE_FORTE;
        if (d_largeur(pt, ton) + 15 > 84)
            pt = &POLICE_TEXTE;
        if (d_largeur(pt, ton) + 15 > 84)
            pt = &POLICE_PETITE;
        vu = k;
    }
    *pol = pt;
    return ton;
}

static void page_accords(void)
{
    couleur_t ca = COUL[PISTE_ACCORDS];
    const police_t *pt;
    const char *ton = texte_tonalite(&pt);
    bool ouvert = U.ton_ouvert;
    bouton_p(B_TONALITE, 4, 2, 92, 22, ouvert ? ICONE_HAUT_10 : ICONE_BAS_10, ton, ouvert ? STYLE_ALLUME : STYLE_NORMAL,
             pt, 4);

    // Le nombre d'accords, et leurs temps s'il y a la place
    int temps = 0;
    for (int i = 0; i < P->nb_accords; i++)
        temps += P->accords[i].duree;
    const char *s = P->nb_accords > 1 ? "s" : "";
    if (zone(cle(W_DECOR, 20), sig(sig(1, P->nb_accords), temps)))
    {
        char info[40];
        snprintf(info, sizeof(info), "%d accord%s · %d temps", P->nb_accords, s, temps);
        if (d_largeur(&POLICE_PETITE, info) > 72)
            snprintf(info, sizeof(info), "%d accord%s · %d t.", P->nb_accords, s, temps);
        if (d_largeur(&POLICE_PETITE, info) > 72)
            snprintf(info, sizeof(info), "%d accord%s", P->nb_accords, s);
        sous(98, 2, 76, 22);
        tx(102, 16, &POLICE_PETITE, C_LEGENDE, info);
        d_clip_tout();
    }
    bouton(B_APPRENDRE, 176, 2, 24, 22, ICONE_ROND, NULL, U.apprendre ? STYLE_ALLUME : STYLE_DISCRET);
    bouton(B_INSERER, 202, 2, 24, 22, ICONE_PLUS, NULL, STYLE_DISCRET);
    bouton(B_SUPPRIMER, 228, 2, 24, 22, ICONE_CORBEILLE, NULL, STYLE_DISCRET);

    for (int i = 0; i < NB_ACCORDS; i++)
        dessiner_accord(i);

    // Les degrés de la tonalité
    const accord_t *a = accord_choisi();
    for (int d = 0; d < 7; d++)
    {
        const int x = X8[d], y = 81, l = 29, h = 25;
        ajouter(W_DEGRE, d, x, y, l, h);
        accord_t x_a = *a;
        accord_degre(P->tonique, P->mode, d, P->septiemes, &x_a);
        bool egal = x_a.fond == a->fond;
        bool f = focus(W_DEGRE, d);
        if (!zone(cle(W_DEGRE, d), sig(sig(sig(sig(sig(egal, f), x_a.fond), x_a.qualite), P->septiemes), P->mode)))
            continue;
        char t[12];
        texte_degre(P->mode, d, P->septiemes, t);
        sous(x, y, l, h);
        couleur_t fond = egal ? melange(C_CASE, ca, 5) : C_CASE;
        d_arrondi(x, y, l, h, 3, fond);
        d_rect(x + 3, y, 23, 1, egal ? melange(fond, C_BLANC, 3) : C_RELEVE);
        const police_t *pd = d_largeur(&POLICE_FORTE, t) <= 27 ? &POLICE_FORTE : &POLICE_PETITE;
        tx_c(x, y + 12, l, pd, egal ? ca : C_TEXTE, t);
        char n[16];
        snprintf(n, sizeof(n), "%s%s", NOMS_NOTES[x_a.fond], qualite_courte(x_a.qualite));
        tx_c(x, y + 21, l, &POLICE_PETITE, C_LEGENDE, n);
        if (f)
            d_cadre(x, y, l, h, 3, C_BLANC);
        d_clip_tout();
    }
    bouton_p(B_SEPT, X8[7], 81, 29, 25, -1, "7e", P->septiemes ? STYLE_ALLUME : STYLE_NORMAL, &POLICE_FORTE, 4);

    // Un seul panneau : l'accord choisi, ou la tonalité et la gamme
    if (ouvert)
    {
        static const int TON[2] = { F_TONIQUE, F_GAMME };
        rack_x(4, 113, 248, PANNEAU_H, melange(C_PANNEAU, ca, 1), R_HAUT | R_TITRE, ca, TON, 2, NULL, 4);
    }
    else
    {
        static const int ACCORD[5] = { F_FOND, F_QUALITE, F_RENV, F_VOICING, F_ACC_DUREE };
        static const uint8_t LARGEURS[5] = { 46, 46, 50, 50, 56 };
        panneau_reglages(4, 113, 248, PANNEAU_H, ACCORD, 5, 0, LARGEURS);
    }
}

// Page Accords : l'accord choisi en détail, et les suites courantes.
static const int8_t SUITES[7][4] =
{
    { 3, 4, 5, 1 },     // I    → IV, V, vi, ii
    { 4, 6, 0, 3 },     // ii   → V, vii, I, IV
    { 5, 3, 1, 0 },     // iii  → vi, IV, ii, I
    { 4, 0, 1, 5 },     // IV   → V, I, ii, vi
    { 0, 5, 3, 2 },     // V    → I, vi, IV, iii
    { 3, 1, 4, 0 },     // vi   → IV, ii, V, I
    { 0, 2, 5, 4 },     // vii  → I, iii, vi, V
};

static const char *const INTERVALLES[12] =
{
    "R", "b9", "9", "3m", "3", "4", "b5", "5", "#5", "6", "7", "7M"
};

static const char *const NOMS_INTERVALLES[12] =
{
    "fondamentale", "neuvième mineure", "neuvième", "tierce mineure", "tierce", "quarte", "quinte diminuée",
    "quinte", "quinte augmentée", "sixte", "septième", "septième majeure"
};

// L'accord que montre l'écran du haut : à l'arrêt, l'accord choisi ; en
// lecture, celui qu'on entend, sauf un accord qu'on vient de toucher ou de
// régler, montré jusqu'à ce que l'accord change.
static int accord_du_haut(void)
{
    const accord_t *a = accord_choisi();
    uint32_t vu = sig(sig(sig(sig(sig(sig(U.accord, a->fond), a->qualite), a->renv), a->voicing),
                          (uint32_t)a->octave), a->duree);
    int joue = seq_joue() ? borner(seq_accord(), 0, P->nb_accords - 1) : -1;
    if (joue != U.accord_joue)
        U.accord_montre = false;
    else if (vu != U.accord_vu)
        U.accord_montre = true;
    U.accord_joue = joue;
    U.accord_vu = vu;
    return joue < 0 || U.accord_montre ? U.accord : joue;
}

static void haut_accords(void)
{
    const int ia = accord_du_haut();
    const accord_t *a = &P->accords[ia];
    couleur_t ca = COUL[PISTE_ACCORDS];
    uint8_t notes[NOTES_ACCORD_MAX];
    int n = accord_notes(a, notes);
    uint32_t sg = sig(sig(sig(sig(sig(sig(ia, a->fond), a->qualite), a->renv), a->voicing), a->octave), a->duree);
    sg = sig(sig(sig(sig(sg, P->nb_accords), P->tonique), P->mode), P->septiemes);
    if (zone(cle(W_DECOR, 130), sg))
    {
        sous(0, 18, LARGEUR, 127);
        char nom[24], deg[12];
        accord_nom(a, nom);
        degre_de(a, deg);
        int w = tx(6, 48, &POLICE_GRANDE, ca, nom);
        if (deg[0])
            tx(12 + w, 48, &POLICE_TITRE, C_LEGENDE, deg);
        char t[40];
        snprintf(t, sizeof(t), "ACCORD %d / %d", ia + 1, P->nb_accords);
        tx_d(251, 31, &POLICE_CAPITALE, C_LEGENDE, t);
        char m[32];
        if (a->duree % 4 == 0)
            snprintf(m, sizeof(m), "temps · %d mesure%s", a->duree / 4, a->duree > 4 ? "s" : "");
        else
            strcpy(m, "temps");
        int lm = tx_d(251, 45, &POLICE_PETITE, C_SECOND, m);
        char nb[8];
        snprintf(nb, sizeof(nb), "%d", a->duree);
        tx_d(248 - lm, 45, &POLICE_FORTE, C_TEXTE, nb);

        // Les intervalles, de la basse à l'aigu (une fois chacun), et leurs noms
        int x = 6, vus = 0;
        char mots[96] = "";
        for (int i = 0; i < n; i++)
        {
            int iv = ((notes[i] - a->fond) % 12 + 12) % 12;
            if (vus >> iv & 1)
                continue;
            vus |= 1 << iv;
            int l = d_largeur(&POLICE_FORTE, INTERVALLES[iv]) + 8;
            if (x + l > 250)
                break;
            d_arrondi(x, 53, l, 12, 3, iv == 0 ? ca : C_CASE);
            tx(x + 4, 63, &POLICE_FORTE, iv == 0 ? C_FACADE : C_TEXTE, INTERVALLES[iv]);
            x += l + 3;
            if (mots[0])
                strcat(mots, ", ");
            if (strlen(mots) + strlen(NOMS_INTERVALLES[iv]) < sizeof(mots) - 1)
                strcat(mots, NOMS_INTERVALLES[iv]);
        }
        if (x + 3 + d_largeur(&POLICE_PETITE, mots) <= 251)
            tx(x + 3, 62, &POLICE_PETITE, C_LEGENDE, mots);

        // Le voicing sur trois octaves, touches en relief ; à gauche, la note
        // de la première (le clavier part de l'octave de la plus grave)
        int base = (notes[0] / 12) * 12;
        char oct[8];
        texte_note(base, oct);
        tx_d(17, 105, &POLICE_PETITE, C_LEGENDE, oct);
        for (int k = 0; k < 21; k++)
        {
            int m_ = base + 12 * (k / 7) + BLANCHES[k % 7];
            bool dans = false, racine = false;
            for (int i = 0; i < n; i++)
                if (notes[i] == m_)
                    dans = true, racine = m_ % 12 == a->fond;
            couleur_t face = racine ? ca : (dans ? melange(C_IVOIRE, ca, 9) : C_IVOIRE);
            couleur_t ombre = racine ? melange(ca, C_FACADE, 4) : (dans ? melange(face, C_FACADE, 3) : C_IVOIRE_OMBRE);
            touche_relief(20 + k * 11, 69, 10, 38, 2, face, ombre, 4);
        }
        for (int k = 1; k < 21; k++)
        {
            if (k % 7 == 0 || k % 7 == 3)
                continue;
            int m_ = base + 12 * ((k - 1) / 7) + BLANCHES[(k - 1) % 7] + 1;
            bool dans = false, racine = false;
            for (int i = 0; i < n; i++)
                if (notes[i] == m_)
                    dans = true, racine = m_ % 12 == a->fond;
            int bx = 20 + k * 11 - 4;
            couleur_t face = racine ? ca : (dans ? melange(C_PANNEAU, ca, 10) : C_PANNEAU);
            d_arrondi(bx, 69, 7, 24, 2, face);
            d_rect(bx + 1, 90, 5, 2, racine || dans ? melange(face, C_FACADE, 4) : C_GRIS7);
        }

        // Les suites courantes, d'après le degré de l'accord dans la tonalité
        int degre = -1;
        for (int dd = 0; dd < 7; dd++)
        {
            accord_t x_a = *a;
            accord_degre(P->tonique, P->mode, dd, false, &x_a);
            if (x_a.fond == a->fond)
                degre = dd;
        }
        static const int8_t PAR_DEFAUT[4] = { 0, 3, 4, 5 };
        const int8_t *suites = degre >= 0 ? SUITES[degre] : PAR_DEFAUT;
        tx(6, 120, &POLICE_CAPITALE, C_LEGENDE, degre >= 0 ? "ENSUITE, SOUVENT" : "ACCORDS DE LA TONALITÉ");
        for (int i = 0; i < 4; i++)
        {
            accord_t x_a = *a;
            accord_degre(P->tonique, P->mode, suites[i], P->septiemes, &x_a);
            char nn[16], dg[12];
            snprintf(nn, sizeof(nn), "%s%s", NOMS_NOTES[x_a.fond], QUALITES[x_a.qualite].nom);
            texte_degre(P->mode, suites[i], P->septiemes, dg);
            int cx = 4 + i * 62;
            d_panneau(cx, 124, 60, 18, 4, C_PANNEAU, C_RELEVE);
            decoupe_t dc = d_clip_lire();
            d_clip_et(cx, 124, 60, 18);
            int wn = tx(cx + 6, 137, &POLICE_FORTE, C_TEXTE, nn);
            if (wn + 4 + d_largeur(&POLICE_PETITE, dg) <= 51)
                tx(cx + 10 + wn, 137, &POLICE_PETITE, C_LEGENDE, dg);
            d_clip_remettre(dc);
        }
        d_clip_tout();
    }
    bande_accords(cle(W_DECOR, 131), 147);
}
