// TakoTakt avec la pieuvre. Compo › Pas : les cinq pistes, la batterie comprise. Fiche P05.

// La batterie, une boîte à rythmes. Page Pas : un fût à la fois, en pas
// aussi grands que ceux des pistes ; les fûts en segments sous les pas (le
// toucher le choisit, sans le faire entendre ; retouché, il se coupe ou se
// rétablit) ; l'écran du haut montre les trois. La hauteur de la barre d'un
// pas dit sa vélocité ; en contour, sa chance est sous 100 %.

// Une barre de vélocité de 10 de large, dans une hauteur h (l'écran du
// haut). Un pas à plusieurs frappes : autant de barres, plus étroites (deux
// de 4, trois de 2).
static void barre_pas(int x, int y, int h, int vel, int prob, int frappes, couleur_t c)
{
    int hp = (h * vel * 2 + 127) / 254;
    if (hp < 3)
        hp = 3;
    if (frappes > 1)
    {
        int l = frappes == 2 ? 4 : 2, ecart = frappes == 2 ? 6 : 4;
        for (int q = 0; q < frappes; q++)
        {
            if (prob < 100 && l > 2)
                d_cadre(x + q * ecart, y + h - hp, l, hp, 1, c);
            else
                d_rect(x + q * ecart, y + h - hp, l, hp, prob < 100 ? melange(C_FACADE, c, 8) : c);
        }
        return;
    }
    if (prob < 100)
    {
        d_cadre(x, y + h - hp, 10, hp, 2, c);
        return;
    }
    d_arrondi(x, y + h - hp, 10, hp, 2, c);
    d_rect(x + 2, y + h - hp, 6, 1, melange(c, C_BLANC, 6));
}

static bool fut_coupe(int f)
{
    return (P->batterie.muets >> f) & 1;
}

// « Caisse Claire » : le fût et son son.
static void nom_son_fut(int f, char *b, int n)
{
    // (son sample, s'il en joue un : ui_futs.h)
    const char *sample = futs_nom_sample(f);
    snprintf(b, (size_t)n, "%s %s", NOMS_FUTS[f],
             sample ? sample : NOMS_MODELES[f][borner(P->batterie.modele[f], 0, nb_modeles_fut(f) - 1)]);
}

// Ce nom dans une signature (le modèle y est déjà : le sample en plus).
static uint32_t sig_son_fut(uint32_t s, int f)
{
    const char *sample = futs_nom_sample(f);
    return sig_texte(s, sample ? sample : "");
}

// Les fûts en segments (W_FUT), sous les pas : une pastille qui s'allume
// quand il sonne, le nom barré de rouge quand il est coupé, un cadre de la
// couleur d'attente quand une coupure attend la mesure suivante. Le toucher
// le choisit (sur la page Son, il le fait aussi entendre ; sur la page Pas,
// il se tait, comme ses pas : Y l'écoute) ; retoucher le fût choisi le coupe
// ou le rétablit ; L tenu + toucher : à la mesure suivante.
static void segments_futs(int x, int y, int l)
{
    const int h = 22;
    couleur_t c = COUL[PISTE_BATTERIE];
    support_debut(x, y, l, h, 5, C_PANNEAU, 0);
    for (int f = 0; f < NB_FUTS; f++)
    {
        int xa = x + f * l / NB_FUTS, sl = x + (f + 1) * l / NB_FUTS - xa;
        ajouter(W_FUT, f, xa, y, sl, h);
        bool choisi = U.fut == f, foc = focus(W_FUT, f), coupe = fut_coupe(f);
        bool sonne = !coupe && synthe_frappe_en_cours(f), attente = seq_coupures_en_attente() >> (COUPURE_FUT + f) & 1;
        if (!zone(cle(W_FUT, f), sig(sig(sig(sig(sig(sig(sig(f, choisi), foc), coupe), sonne), attente), xa), sl)))
            continue;
        sous(xa, y, sl, h);
        fond_segment(xa, y, sl, h, choisi, attente ? C_ATTENTE : (foc ? C_BLANC : 0));
        // La pastille et le nom, centrés ensemble
        int ln = d_largeur(&POLICE_PETITE, NOMS_FUTS[f]), gx = xa + (sl - 9 - ln) / 2;
        d_arrondi(gx, y + 9, 5, 5, 2, coupe ? C_CREUX : (sonne ? C_BLANC : (choisi ? c : melange(C_PANNEAU, c, 8))));
        int w = tx(gx + 9, base_centree(y, h, &POLICE_PETITE), &POLICE_PETITE, choisi && !coupe ? C_TEXTE : C_LEGENDE,
                   NOMS_FUTS[f]);
        if (coupe)
            d_rect(gx + 9, y + 11, w, 1, C_ROUGE);      // barré
        d_clip_tout();
    }
    support_fin();
}

// Le pas de la place j de la page vue, pour le fût choisi : la hauteur de
// sa barre dit sa vélocité ; en contour, une chance sous 100 % ; en deux ou
// trois barres, ses frappes.
static void pas_fut(int j)
{
    const int l = 29, h = PAS_H;
    int x = X8[j % 8], y = GRILLE_Y + (j / 8) * (PAS_H + 2), i = debut_vue() + j;
    ajouter(W_PAS, j, x, y, l, h);
    const batterie_t *b = &P->batterie;
    const pas_t *s = &b->pas[U.fut][i];
    bool f = focus(W_PAS, j), dans = i < b->longueur, joue = seq_pas(PISTE_BATTERIE) == i;
    bool gris = fut_coupe(U.fut) || b->muet, on = s->on && dans;
    uint32_t sg = sig(sig(sig(sig(sig(sig(sig(sig(sig(i, U.fut), on), s->vel), s->prob), f), dans), joue), gris), j);
    sg = sig(sg, s->duree);
    if (!zone(cle(W_PAS, j), sg))
        return;
    couleur_t c = COUL[PISTE_BATTERIE];
    sous(x, y, l, h);
    couleur_t fond = !dans ? C_PANNEAU : (on ? melange(C_CASE, gris ? C_CREUX : c, 3) : C_CASE);
    d_arrondi(x, y, l, h, 3, fond);
    if (dans)
        d_rect(x + 3, y, 23, 1, on ? melange(fond, C_BLANC, 3) : C_RELEVE);
    if (joue)
        d_arrondi(x + 4, y + 1, 21, 2, 1, C_BLANC);
    txf(x + 4, y + 10, &POLICE_PETITE, !dans ? C_ETEINT : (on ? C_SECOND : C_LEGENDE), "%d", i + 1);
    if (on)
    {
        couleur_t cb = gris ? C_CREUX : c;
        int hb = (14 * s->vel * 2 + 127) / 254;
        if (hb < 3)
            hb = 3;
        int yb = y + h - 4 - hb, nf = borner(s->duree, 1, FRAPPES_MAX);
        // Les 21 de large en une barre, deux de 10 ou trois de 6 (la dernière de 7)
        for (int q = 0; q < nf; q++)
        {
            int xa = x + 4 + q * 22 / nf, la = x + 4 + (q + 1) * 22 / nf - 1 - xa;
            if (s->prob < 100)
            {
                d_cadre(xa, yb, la, hb, 2, cb);
            }
            else
            {
                d_arrondi(xa, yb, la, hb, 2, cb);
                d_rect(xa + 2, yb, la - 4, 1, melange(cb, C_BLANC, 6));
            }
        }
    }
    if (f)
        d_cadre(x, y, l, h, 3, C_BLANC);
    d_clip_tout();
}

// Les pages de la piste choisie, à droite de la ligne y : 1 à n, puis « + »
// tant qu'il y en a moins de quatre. La page vue est pleine, de la couleur de
// la piste ; celle qui joue a un point blanc qui avance avec la tête de
// lecture. Toucher une page, c'est y aller (elle ne suit plus la lecture) ;
// toucher celle qui joue, la suivre ; « + » allonge la piste (allonger()).
static void bande_pages(int y)
{
    const int l = 24, h = 22;
    int n = pages_choisies(), vue = page_vue(), c = seq_pas(U.piste);
    int cases = n < PAGES_MAX ? n + 1 : n, x0 = 252 - cases * l - (cases - 1) * 3;
    couleur_t coul = couleur_piste();
    for (int p = 0; p < cases; p++)
    {
        int px = x0 + p * (l + 3);
        ajouter(W_PAGE, p, px, y, l, h);
        bool f = focus(W_PAGE, p), plus = p == n, vu = p == vue;
        int tete = c >= 0 && c / NB_PAS == p ? c % NB_PAS : -1;
        if (!zone(cle(W_PAGE, p), sig(sig(sig(sig(sig(sig(p, f), plus), vu), tete), coul), px)))
            continue;
        sous(px, y, l, h);
        if (plus)
        {
            d_cadre(px, y, l, h, 4, C_RELEVE);
            d_icone(px + (l - 14) / 2, y + (h - 14) / 2, ICONE_PLUS, C_LEGENDE);
        }
        else
        {
            d_arrondi(px, y, l, h, 4, vu ? melange(C_CASE, coul, 8) : C_CASE);
            char t[4];
            snprintf(t, sizeof(t), "%d", p + 1);
            tx_c(px, y + 15, l, &POLICE_FORTE, vu ? C_FACADE : C_SECOND, t);
            if (tete >= 0)
                d_rect(px + 3 + (tete * (l - 8) + 7) / (NB_PAS - 1), y + h - 4, 2, 2, C_BLANC);
        }
        if (f)
            d_cadre(px, y, l, h, 4, C_BLANC);
        d_clip_tout();
    }
}

// Le pas i de la rangée f : pour la batterie, celle d'un fût ; pour une
// piste du synthé, sa seule rangée.
static pas_t *pas_rangee(int f, int i)
{
    return batterie_choisie() ? &P->batterie.pas[f][i] : &piste()->pas[i];
}

// Allonge la piste choisie (ou la batterie) jusqu'au bout de la page p, et
// y va. Les pas ajoutés reprennent le motif (le pas i, celui de i modulo
// l'ancienne longueur) s'ils sont tous éteints : la piste sonne comme
// avant ; sinon (une longueur raccourcie puis rallongée) ils restent tels
// quels.
static void allonger(int p)
{
    int l0 = longueur_choisie(), l1 = (p + 1) * NB_PAS;
    if (l1 <= l0 || l1 > PAS_MAX)
        return;
    int rangees = batterie_choisie() ? NB_FUTS : 1;
    bool vides = true;
    for (int f = 0; f < rangees; f++)
        for (int i = l0; i < l1; i++)
            vides = vides && !pas_rangee(f, i)->on;
    if (vides)
        for (int f = 0; f < rangees; f++)
            for (int i = l0; i < l1; i++)
                *pas_rangee(f, i) = *pas_rangee(f, i % l0);
    champ_ecrire(F_LONGUEUR, l1);
    aller_page(p);
    message(MSG_OK, vides ? "%d pas : le motif se répète" : "%d pas", l1);
}

// Une page touchée : y aller ; si c'est celle qui joue, la suivre (la page
// vue tournera avec la lecture). Le message dit quand cela change.
static void toucher_page(int p)
{
    int joue = seq_pas(U.piste);
    if (joue >= 0 && joue / NB_PAS == p)
    {
        voir_page(p);
        if (!U.suivre)
            message(MSG_OK, "La page suit la lecture");
        U.suivre = true;
        return;
    }
    if (U.suivre && joue >= 0)
        message(MSG_OK, "La page reste, la lecture continue");
    aller_page(p);
}

// Les pas du fût choisi, les fûts et les pages, puis un panneau : la
// vélocité, la chance et les frappes du pas (une, deux ou trois dans le pas),
// la longueur de la batterie ; la corbeille à côté (elle efface les pas du
// fût, toutes pages).
static void page_pas_batterie(void)
{
    for (int j = 0; j < NB_PAS; j++)
        pas_fut(j);
    segments_futs(4, LIGNE_Y, 138);
    bande_pages(LIGNE_Y);
    static const int PAS[4] = { F_PAS_VEL, F_PAS_PROB, F_PAS_DUREE, F_LONGUEUR };
    panneau_reglages(4, PANNEAU_Y, 214, PANNEAU_H, PAS, 4, R_TITRE, NULL);
    bouton_p(B_EFFACER, 222, PANNEAU_Y, 30, PANNEAU_H, ICONE_CORBEILLE, NULL, STYLE_DANGER, &POLICE_TEXTE, 4);
}

// Page Son : les sons du fût choisi (six pour le kick, cinq pour les
// autres), en segments sous les fûts. Un toucher en choisit un (recalculé,
// puis entendu). Après eux, quand le fragment des fûts le donne (ui_futs.h) :
// « Sample », choisi quand le fût joue le sien.
static void segments_sons(int x, int y, int l)
{
    const int h = 22, f = U.fut, modeles = nb_modeles_fut(f), nb = modeles + futs_segment();
    const bool au_sample = futs_au_sample(f);
    int m = borner(P->batterie.modele[f], 0, modeles - 1);
    support_debut(x, y, l, h, 5, C_PANNEAU, 0);
    for (int k = 0; k < nb; k++)
    {
        int xa = x + k * l / nb, sl = x + (k + 1) * l / nb - xa, id = k < modeles ? B_SON_FUT + k : B_FUT_SAMPLE;
        ajouter(W_BOUTON, id, xa, y, sl, h);
        bool choisi = k < modeles ? k == m && !au_sample : au_sample, foc = focus(W_BOUTON, id);
        if (!zone(cle(W_BOUTON, id), sig(sig(sig(sig(sig(f, k), choisi), foc), xa), sl)))
            continue;
        sous(xa, y, sl, h);
        fond_segment(xa, y, sl, h, choisi, foc ? C_BLANC : 0);
        tx_c(xa, base_centree(y, h, &POLICE_PETITE), sl, &POLICE_PETITE, choisi ? C_TEXTE : C_LEGENDE,
             k < modeles ? NOMS_MODELES[f][k] : "Sample");
        d_clip_tout();
    }
    support_fin();
}

// Un son du fût choisi : recalculé s'il change (quelques ms), puis entendu.
static void choisir_son(int m)
{
    batterie_t *b = &P->batterie;
    futs_modele(U.fut);         // son sample s'en va (ui_futs.h)
    if (b->modele[U.fut] != m)
    {
        b->modele[U.fut] = (uint8_t)m;
        synthe_batterie(U.fut, m, b->son[U.fut]);
    }
    seq_frapper(U.fut, 100);
}

// Page Pas : deux rangées de huit pas (une page de 16), les quatre pas d'un
// temps groupés ; un pas allumé dessine sa durée sur les suivants, jusque
// dans la page d'après.

// Les pas couverts par la durée d'un pas allumé plus tôt : 1, et 2 pour le
// dernier ; 0 sinon. La couverture s'arrête au pas allumé suivant.
static void couvertures(uint8_t cv[PAS_MAX])
{
    memset(cv, 0, PAS_MAX);
    if (batterie_choisie())
        return;
    int lg = longueur_choisie();
    for (int i = 0; i < lg; i++)
    {
        const pas_t *s = pas_de(i);
        if (!s->on)
            continue;
        int fin = i + s->duree, dernier = -1;
        if (fin > lg)
            fin = lg;
        for (int j = i + 1; j < fin && !pas_de(j)->on; j++)
        {
            cv[j] = 1;
            dernier = j;
        }
        if (dernier >= 0)
            cv[dernier] = 2;
    }
}

// Le pas de la place j de la page vue (cv : sa couverture) : son numéro en
// haut, la note (ou le choix de la basse) en bas, le « ? » d'une chance sous
// 100 % en haut à droite.
static void dessiner_pas(int j, int cv)
{
    const int l = 29, h = PAS_H;
    int x = X8[j % 8], y = GRILLE_Y + (j / 8) * (PAS_H + 2), i = debut_vue() + j;
    int g = j % 8 ? X8[j % 8] - X8[j % 8 - 1] - l : 0;      // l'écart à gauche, où passe la durée
    ajouter(W_PAS, j, x, y, l, h);
    const pas_t *s = pas_de(i);
    bool f = focus(W_PAS, j);
    bool dans = i < longueur_choisie();
    bool joue = seq_pas(U.piste) == i;
    int octave = batterie_choisie() ? 0 : piste()->octave;
    uint32_t sg = sig(sig(sig(sig(sig(sig(sig(i, s->on), s->vel), s->prob), f), joue), dans), cv);
    sg = sig(sig(sig(sig(sg, U.piste), U.fut), s->val), octave);
    sg = sig(sg, sequence_sig_pas(i));
    if (!zone(cle(W_PAS, j), sg))
        return;
    // La basse : son choix ; la mélodie : sa note.
    char t[12] = "";
    if (s->on && dans)
    {
        if (U.piste == PISTE_BASSE)
            strcpy(t, NOMS_CHOIX_BASSE[borner(s->val, 0, NB_CHOIX_BASSE - 1)]);
        else if (U.piste == PISTE_MELODIE)
            texte_note(s->val + octave * 12, t);
    }

    couleur_t c = couleur_piste();
    sous(x - g, y, l + g, h);
    couleur_t fond, num, hl;
    if (!dans)
    {
        fond = C_PANNEAU;
        num = C_ETEINT;
        hl = 0;
    }
    else if (s->on)
    {
        fond = melange(C_CASE, c, teinte_velocite(s->vel));
        num = melange(fond, C_FACADE, 9);
        hl = melange(fond, C_BLANC, 6);
    }
    else if (cv)
    {
        fond = melange(C_CASE, c, 2);
        num = C_LEGENDE;
        hl = melange(C_CASE, c, 3);
    }
    else
    {
        fond = C_CASE;
        num = C_LEGENDE;
        hl = C_RELEVE;
    }
    d_arrondi(x, y, l, h, 3, fond);
    if (hl)
        d_rect(x + 3, y, 23, 1, hl);
    if (joue)
        d_arrondi(x + 4, y + 1, 21, 2, 1, C_BLANC);
    txf(x + 4, y + 10, &POLICE_PETITE, num, "%d", i + 1);
    if (t[0])
        tx_c(x, y + h - 6, l, d_largeur(&POLICE_FORTE, t) <= l - 2 ? &POLICE_FORTE : &POLICE_PETITE, C_FACADE, t);
    if (s->on && dans && s->prob < 100)
        tx_d(x + 25, y + 10, &POLICE_PETITE, C_FACADE, "?");
    if (f)
        d_cadre(x, y, l, h, 3, C_BLANC);
    // La durée d'un pas allumé plus tôt, depuis le bord du pas d'avant
    if (cv)
    {
        int debut = j % 8 ? x - g : x, fin = cv == 2 ? x + l - 5 : x + l;
        couleur_t cq = melange(C_CASE, c, 10);
        if (cv == 2)
            d_arrondi(debut, y + h - 7, fin - debut, 3, 1, cq);
        else
            d_rect(debut, y + h - 7, fin - debut, 3, cq);
    }
    sequence_pas(i, x, y, l, h);        // ce que le fragment de la séquence y ajoute (ui_sequence.h)
    d_clip_tout();
}

// Pas | Piste : le panneau de réglages montre celui du pas choisi (son
// numéro dans le segment), ou celui de la piste.
static void segments_pas(void)
{
    const int x = 4, y = LIGNE_Y, l = 52, h = 22;
    support_debut(x, y, 2 * l, h, 5, C_PANNEAU, 0);
    for (int k = 0; k < 2; k++)
    {
        int sx = x + k * l, id = B_ONGLET_PAS + k;
        ajouter(W_BOUTON, id, sx, y, l, h);
        bool choisi = U.onglet_pas == k, f = focus(W_BOUTON, id);
        if (!zone(cle(W_BOUTON, id), sig(sig(sig(id, choisi), f), k ? 0 : U.pas)))
            continue;
        sous(sx, y, l, h);
        fond_segment(sx, y, l, h, choisi, f ? C_BLANC : 0);
        char t[16] = "PISTE";
        if (!k)
            snprintf(t, sizeof(t), "PAS %d", U.pas + 1);
        tx_c(sx, y + 15, l, &POLICE_CAPITALE, choisi ? C_TEXTE : C_LEGENDE, t);
        d_clip_tout();
    }
    support_fin();
}

static void page_pas(void)
{
    pastilles();
    if (batterie_choisie())
    {
        page_pas_batterie();
        return;
    }
    uint8_t cv[PAS_MAX];
    couvertures(cv);
    for (int j = 0; j < NB_PAS; j++)
        dessiner_pas(j, cv[debut_vue() + j]);
    segments_pas();
    if (U.onglet_pas == 0)
    {
        // Le pas choisi, et les pages ; une cinquième case quand le fragment
        // de la séquence la donne (la place du pas : ui_sequence.h)
        bande_pages(LIGNE_Y);
        int pas[5] = { F_PAS_VAL, F_PAS_VEL, F_PAS_DUREE, F_PAS_PROB };
        panneau_reglages(4, PANNEAU_Y, 248, PANNEAU_H, pas, 4 + sequence_champs(pas + 4), R_TITRE, NULL);
        return;
    }
    // La piste, et la corbeille (elle efface les pas de la piste, toutes pages)
    bouton_p(B_EFFACER, 172, LIGNE_Y, 80, 22, ICONE_CORBEILLE_12, "Effacer", STYLE_DANGER, &POLICE_PETITE, 4);
    int ids[4] = { F_LONGUEUR, F_OCTAVE, F_CANAL, F_SORTIE };
    switch (U.piste)
    {
        case PISTE_ACCORDS:
            ids[2] = F_MODE;
            ids[3] = F_CANAL;
            break;
        case PISTE_ARPEGE:
            ids[2] = F_MODE;
            ids[3] = F_ETENDUE;
            break;
        default:
            break;
    }
    panneau_reglages(4, PANNEAU_Y, 248, PANNEAU_H, ids, 4, 0, NULL);
}

// Page Pas, la batterie : les trois fûts sur les 16 pas de la page vue,
// colonne sur colonne (la hauteur d'une barre dit la vélocité ; en contour,
// une chance sous 100 %). Ce qu'on écrit en bas, fût par fût, se voit ici en
// entier : le fût choisi en clair, le pas choisi marqué, la tête de lecture
// en blanc. À gauche, un voyant par fût, allumé tant qu'il sonne, son nom
// (barré de rouge s'il est coupé) et son son.
static int x_haut(int i)
{
    return 58 + (i / 4) * 48 + (i % 4) * 12;
}

static void haut_batterie(void)
{
    const batterie_t *b = &P->batterie;
    couleur_t c = COUL[PISTE_BATTERIE];
    if (titre_zone(cle(W_DECOR, 119), sig_son_fut(sig(sig(U.fut, b->modele[U.fut]), U.pas), U.fut)))
    {
        char fut[32], droite[64];
        nom_son_fut(U.fut, fut, sizeof(fut));
        snprintf(droite, sizeof(droite), "%s · pas %d", fut, U.pas + 1);
        titre_piste(NULL, 0, NULL, droite);
    }
    // Le panneau, puis ses parts : les étiquettes des fûts, les pas
    support_debut(4, 37, 248, 100, 4, C_FACADE, C_CASE);
    if (zone(cle(W_DECOR, 122), 1))
        d_panneau(4, 37, 248, 100, 4, C_FACADE, C_CASE);
    for (int f = 0; f < NB_FUTS; f++)
    {
        const int y = 43 + f * 30;
        bool choisi = f == U.fut, coupe = fut_coupe(f), attente = seq_coupures_en_attente() >> (COUPURE_FUT + f) & 1;
        bool allume = !coupe && synthe_frappe_en_cours(f);
        if (!zone(cle(W_DECOR, 123 + f), sig(sig(sig(sig(sig(f, coupe), attente), allume), choisi), b->modele[f])))
            continue;
        sous(6, y - 1, 48, 28);
        if (choisi)
            d_arrondi(6, y - 1, 48, 28, 3, melange(C_FACADE, c, 3));
        if (attente)
            d_cadre(6, y - 1, 48, 28, 3, C_ATTENTE);
        d_arrondi(9, y + 4, 8, 8, 4, allume ? c : C_CREUX);
        if (allume)
            d_arrondi(11, y + 6, 4, 4, 2, C_BLANC);
        int w = tx_l(20, y + 11, 33, &POLICE_PETITE, coupe ? C_LEGENDE : (choisi ? C_TEXTE : C_SECOND), NOMS_FUTS[f]);
        if (coupe)
            d_rect(20, y + 7, w, 1, C_ROUGE);       // barré
        tx_l(9, y + 22, 44, &POLICE_PETITE, C_LEGENDE, NOMS_MODELES[f][borner(b->modele[f], 0, nb_modeles_fut(f) - 1)]);
        d_clip_tout();
    }
    int courant = seq_pas(PISTE_BATTERIE), base = debut_vue();
    uint32_t sg = sig(sig(sig(sig(sig(sig(U.fut, U.pas), courant), b->longueur), base), b->muet), b->muets);
    for (int f = 0; f < NB_FUTS; f++)
        for (int j = 0; j < NB_PAS; j++)
        {
            const pas_t *p = &b->pas[f][base + j];
            sg = sig(sig(sig(sig(sg, p->on), p->vel), p->prob), p->duree);
        }
    if (zone(cle(W_DECOR, 126), sg))
    {
        sous(55, 38, 196, 98);
        for (int k = 0; k < 4; k++)
            d_arrondi(x_haut(4 * k) - 2, 41, 48, 92, 2, k % 2 ? C_PANNEAU : C_FACADE);
        if (U.pas < b->longueur)
            d_arrondi(x_haut(U.pas - base) - 1, 41, 12, 92, 2, C_CASE);
        for (int f = 0; f < NB_FUTS; f++)
        {
            const int y = 43 + f * 30;
            d_rect(56, y + 26, 190, 1, C_CREUX);
            couleur_t col = fut_coupe(f) || b->muet ? C_CREUX : melange(C_FACADE, c, f == U.fut ? 13 : 8);
            for (int j = 0; j < NB_PAS && base + j < b->longueur; j++)
            {
                const pas_t *p = &b->pas[f][base + j];
                if (p->on)
                    barre_pas(x_haut(j), y + 2, 23, p->vel, p->prob, borner(p->duree, 1, FRAPPES_MAX), col);
            }
        }
        if (courant >= base && courant < base + NB_PAS)
        {
            int x = x_haut(courant - base) + 4;
            d_rect(x, 41, 1, 92, C_BLANC);
            d_rect(x - 1, 39, 3, 2, C_BLANC);
        }
        d_clip_tout();
    }
    support_fin();
    bande_accords(cle(W_DECOR, 121), 145);
}

// Page Pas : ce que la piste joue vraiment sur l'accord en cours, en
// piano-roll (des bandes par temps, des notes en relief).
static void haut_piste(void)
{
    if (batterie_choisie())
    {
        haut_batterie();
        return;
    }
    const piste_t *pi = piste();
    int t = U.piste;
    const accord_t *a = &P->accords[seq_accord()];
    couleur_t c = COUL[t];
    uint32_t st = sig(sig(sig(sig(sig(sig(U.pas, pi->longueur), a->fond), a->qualite), a->renv), a->voicing),
                      (uint32_t)a->octave);
    if (titre_zone(cle(W_DECOR, 119), st))
    {
        char nom[24], droite[32];
        accord_nom(a, nom);
        snprintf(droite, sizeof(droite), "Pas %d / %d", U.pas + 1, pi->longueur);
        titre_piste("sur", C_LEGENDE, nom, droite);
    }

    // La page vue, et la page d'avant pour ses notes qui y débordent : la
    // place k montre le pas base − 16 + k.
    int courant = seq_pas(t), base = debut_vue();
    uint8_t notes[2 * NB_PAS][NOTES_ACCORD_MAX];
    int nb[2 * NB_PAS], fin[2 * NB_PAS];
    int bas = 127, haut = 0, rangs[2 * NB_PAS];
    seq_rangs_arpege(t, base - NB_PAS, rangs);
    seq_rangs_arpege(t, base, rangs + NB_PAS);
    uint32_t sg = sig(sig(sig(sig(sig(sig(t, courant), U.pas), pi->longueur), pi->muet), c), base);
    sg = sig(sig(sig(sig(sig(sg, a->fond), a->qualite), a->renv), a->voicing), (uint32_t)a->octave);
    for (int k = 0; k < 2 * NB_PAS; k++)
    {
        int i = base - NB_PAS + k;
        nb[k] = 0;
        if (i < 0 || i >= pi->longueur)
            continue;
        const pas_t *s = &pi->pas[i];
        fin[k] = i + (s->duree < pi->longueur - i ? s->duree : pi->longueur - i);
        if (s->on && fin[k] > base)
            nb[k] = seq_notes_du_pas(t, i, a, rangs[k], notes[k]);
        for (int j = 0; j < nb[k]; j++)
        {
            if (notes[k][j] < bas)
                bas = notes[k][j];
            if (notes[k][j] > haut)
                haut = notes[k][j];
            sg = sig(sg, notes[k][j]);
        }
        sg = sig(sig(sig(sg, s->on), s->vel), s->duree);
    }
    if (zone(cle(W_DECOR, 120), sg))
    {
        if (haut < bas)
        {
            bas = 60;
            haut = 71;
        }
        while (haut - bas < 11)
        {
            if (bas > 0)
                bas--;
            if (haut - bas < 11 && haut < 127)
                haut++;
        }
        // 16 colonnes de 14 pixels (la page vue), une rangée par demi-ton
        // (de 1 à 8 pixels ; au-delà de 96 demi-tons, mis à l'échelle).
        const int x0 = 27, cw = 14, y0 = 39, H = 96;
        int r = haut - bas + 1;
        int hp = H / r;
        if (hp > 8)
            hp = 8;
        int total = hp >= 1 ? r * hp : H;
        int yb = y0 + (H - total) / 2;
        #define RANG_Y(n) (yb + (hp >= 1 ? (haut - (n)) * hp : (haut - (n)) * H / r))
        int hn = hp > 2 ? hp - 1 : (hp >= 1 ? hp : 1);
        sous(0, 37, LARGEUR, 100);
        d_arrondi(4, 37, 248, 100, 4, C_FACADE);
        for (int k = 0; k < 4; k += 2)
            d_rect(x0 + k * 4 * cw, y0, 4 * cw, H, C_PANNEAU);
        if (U.pas < pi->longueur)
            d_rect(x0 + (U.pas - base) * cw, y0, cw, H, C_CASE);
        // Une étiquette par octave, ou une sur deux si elles sont serrées
        int px_octave = hp >= 1 ? 12 * hp : 12 * H / r;
        int pas_octave = px_octave < 10 ? 24 : 12;
        for (int n = bas; n <= haut; n++)
        {
            if (n % 12 != 0)
                continue;
            int y = RANG_Y(n);
            d_rect(x0, y + hn - 1 + (hp > 2), NB_PAS * cw, 1, C_RELEVE);
            if (n % pas_octave == 0)
            {
                char e[8];
                texte_note(n, e);
                d_clip(4, y0 - 2, x0 - 4, H + 4);
                tx_d(24, y + hn, &POLICE_PETITE, C_LEGENDE, e);
                d_clip(0, 37, LARGEUR, 100);
            }
        }
        // Les notes, coupées au bord de la page (une note de la page d'avant
        // y entre par la gauche)
        d_clip(x0, 37, NB_PAS * cw, 100);
        for (int k = 0; k < 2 * NB_PAS; k++)
        {
            int i = base - NB_PAS + k, x = x0 + (i - base) * cw;
            if (!nb[k])
                continue;
            const pas_t *s = &pi->pas[i];
            int d = fin[k] - i;
            couleur_t note = pi->muet ? C_CREUX : melange(C_PANNEAU, c, teinte_velocite(s->vel));
            for (int j = 0; j < nb[k]; j++)
            {
                int y = RANG_Y(notes[k][j]);
                d_arrondi(x + 1, y, d * cw - 2, hn, 2, note);
                if (hn >= 3 && !pi->muet)
                    d_rect(x + 3, y, d * cw - 6, 1, melange(note, C_BLANC, 6));
            }
        }
        d_clip(0, 37, LARGEUR, 100);
        if (pi->longueur < base + NB_PAS)
            d_rect(x0 + (pi->longueur - base) * cw, y0, (base + NB_PAS - pi->longueur) * cw, H, C_FACADE);
        if (courant >= base && courant < base + NB_PAS)
        {
            int x = x0 + (courant - base) * cw;
            d_rect(x, y0, 1, H, C_BLANC);
            d_rect(x - 1, y0 - 2, 3, 2, C_BLANC);
        }
        d_clip_tout();
        #undef RANG_Y
    }
    bande_accords(cle(W_DECOR, 121), 141);
}
