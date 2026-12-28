// TakoTakt avec la pieuvre. Compo › Pas : les cinq pistes, la batterie comprise. Fiche P05.

// En bas, un pas n'est pas une boîte : son numéro, et le trait où se pose sa note (casePas de maquette/pages.js). Éteint, le trait se
// voit à peine ; allumé, il est de la teinte de la piste, plus pâle quand le pas est faible, et court sous les pas que sa durée couvre ;
// coupé, il est gris. « ? » : sa chance est sous 100. Un point : la lecture y passe. Le cadre : la croix. À la batterie, un coup est un
// rond posé sur le trait, en autant de bulles que de frappes ; en tirets, sa chance est sous 100.
//
// En haut, un dessin par piste, qui montre ce qui joue (dessins/pas.h) : les tulipes (Accords), les oiseaux (Basse, Mélodie), la
// grenouille (Arpège), la vague (Batterie) ; l'escargot pour la piste entière (l'onglet PISTE, la longueur de la batterie).

// La batterie, une boîte à rythmes. Page Pas : un fût à la fois, en pas
// aussi grands que ceux des pistes ; les fûts en segments sous les pas (le
// toucher le choisit, sans le faire entendre ; retouché, il se coupe ou se
// rétablit) ; l'écran du haut montre les trois.

static bool fut_coupe(int f)
{
    return (P->batterie.muets >> f) & 1;
}

// « Caisse Claire » : le fût et son son.
static void nom_son_fut(int f, char *b, int n)
{
    // (son sample, s'il en joue un : lot_futs.h)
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
    for (int f = 0; f < NB_FUTS; f++)
    {
        const int xa = x + f * l / NB_FUTS, sl = x + (f + 1) * l / NB_FUTS - xa;
        const bool coupe = fut_coupe(f), sonne = !coupe && synthe_frappe_en_cours(f);
        segment(W_FUT, f, xa, y, sl, 22, dire(NOMS_FUTS[f]),
                &(segment_t){ .choisi = U.fut == f, .coupe = coupe, .attend = seq_coupures_en_attente() >> (COUPURE_FUT + f) & 1,
                              .teinte = TEINTES_PISTES[PISTE_BATTERIE], .point = sonne ? PART(1.5) : 0 });
    }
}

// Ce que tous les pas ont : le cadre de la croix, le numéro (sauf si une note prend sa place), le trait éteint à la hauteur `fil`, le
// point de la lecture. (x, y) : le coin de la case.
static void case_pas(const vue_t *V, int j, int x, int y, int fil, bool croix, bool dans, bool allume, bool trait_eteint, bool joue, bool numero)
{
    if (croix)
        croix_cadre(V, x, y, PAS_L, PAS_H);
    if (!dans)
    {
        point_gris(V, PX(x) + PX(14.5), PX(y + fil), ETEINT, PART(0.6));
        return;
    }
    if (trait_eteint)
        dessous(V, PX(x + 6), PX(x + 23), PX(y + fil), ETEINT);
    if (numero)
    {
        char t[8];
        lib(V, PX(x + 5), PX(y + 4), nombre(t, j + 1, false), allume || joue ? BLANC : j % 4 ? FAIBLE : GRIS_MOT, GAUCHE);
    }
    if (joue)
        point_gris(V, PX(x + 23), PX(y + 7), BLANC, PART(0.9));
}

// Le pas de la place j de la page vue, pour le fût choisi.
static void pas_fut(int j)
{
    const int x = X8[j % 8], y = GRILLE_Y + (j / 8) * (PAS_H + 2), i = debut_vue() + j;
    ajouter(W_PAS, j, x, y, PAS_L, PAS_H);
    const batterie_t *b = &P->batterie;
    const pas_t *s = &b->pas[U.fut][i];
    const bool f = focus(W_PAS, j), dans = i < b->longueur, joue = seq_pas(PISTE_BATTERIE) == i, gris = fut_coupe(U.fut) || b->muet, on = s->on && dans;
    const uint32_t sg = sig(sig(sig(sig(sig(sig(sig(sig(sig(i, U.fut), on), s->vel), s->prob), f), dans), joue), gris), s->duree);
    if (!zone(cle(W_PAS, j), sg))
        return;
    const vue_t V = place_neuve(BAS, x, y, PAS_L, PAS_H), T = vue_teinte(&V, gris ? ENCRE : TEINTES_PISTES[PISTE_BATTERIE]);
    case_pas(&V, j, x, y, 18, f, dans, on, !on, joue, true);
    if (!on)
        return;
    const int nf = borner(s->duree, 1, FRAPPES_MAX), r = (PX(3.5) + PX(5.5) * s->vel / 127) / nf;
    for (int q = 0; q < nf; q++)
    {
        pt_t R[36];          // (un rond de neuf pixels en prend trente-deux)
        const int n = arc(R, PX(x) + PX(14.5) + (2 * q - nf + 1) * r, PX(y + 18), r, PX(4), 0, TOUR(1), 0);
        if (s->prob < 100)
            trait_tirets(&T, R, n, gris ? FAIBLE : BLANC, (tirets_t){ PX(2), PX(2), 0 });
        else
            trait(&T, R, n, gris ? FAIBLE : BLANC);
    }
}

// Les pages de la piste choisie, à droite de la ligne y : 1 à n, puis « + » tant qu'il y en a moins de quatre. La page vue est
// soulignée de la teinte de la piste ; celle qui joue a un point. Toucher une page, c'est y aller (elle ne suit plus la lecture) ;
// toucher celle qui joue, la suivre ; « + » allonge la piste (allonger()).
static void bande_pages(int y)
{
    const int l = 24, h = 22, n = pages_choisies(), vue = page_vue(), c = seq_pas(U.piste), cases = n < PAGES_MAX ? n + 1 : n;
    for (int p = 0; p < cases; p++)
    {
        const int px = 228 - (cases - 1 - p) * (l + 3);
        ajouter(W_PAGE, p, px, y, l, h);
        const bool f = focus(W_PAGE, p), plus = p == n, joue = c >= 0 && c / NB_PAS == p;
        if (!zone(cle(W_PAGE, p), sig(sig(sig(sig(sig(sig(p, f), plus), p == vue), joue), U.piste), px)))
            continue;
        const vue_t V = place_neuve(BAS, px, y, l, h);
        char t[4];
        if (f)
            croix_cadre(&V, px, y, l, h);
        if (plus)
            signe_plus(&V, PX(px + 12), PX(y + 8), GRIS_MOT);
        else
            choix(&V, MOT_10, PX(px + 12), PX(y + 3), nombre(t, p + 1, false), p == vue, false, TEINTES_PISTES[U.piste]);
        if (joue)
            point_gris(&V, PX(px + 21), PX(y + 6), BLANC, PART(0.8));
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
    if (p == 1)
        passer_etire(U.piste, 2);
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
    panneau_reglages(4, PANNEAU_Y, 216, PANNEAU_H, PAS, 4, 0, NULL);
    bouton(B_EFFACER, 224, PANNEAU_Y, 28, PANNEAU_H, ICONE_CORBEILLE, NULL, STYLE_NORMAL);
}

// Page Son : les sons du fût choisi (six pour le kick, cinq pour les
// autres), en segments sous les fûts. Un toucher en choisit un (recalculé,
// puis entendu). Après eux, quand le fragment des fûts le donne (lot_futs.h) :
// « Sample », choisi quand le fût joue le sien.
static void segments_sons(int x, int y, int l)
{
    const int f = U.fut, modeles = nb_modeles_fut(f), nb = modeles + futs_segment();
    const bool au_sample = futs_au_sample(f);
    const int m = borner(P->batterie.modele[f], 0, modeles - 1);
    for (int k = 0; k < nb; k++)
    {
        const int xa = x + k * l / nb, sl = x + (k + 1) * l / nb - xa;
        segment(W_BOUTON, k < modeles ? B_SON_FUT + k : B_FUT_SAMPLE, xa, y, sl, 22, dire(k < modeles ? NOMS_MODELES[f][k] : "Smpl"),
                &(segment_t){ .choisi = k < modeles ? k == m && !au_sample : au_sample, .teinte = TEINTES_PISTES[PISTE_BATTERIE] });
    }
}

// Un son du fût choisi : recalculé s'il change (quelques ms), puis entendu.
static void choisir_son(int m)
{
    batterie_t *b = &P->batterie;
    futs_modele(U.fut);         // son sample s'en va (lot_futs.h)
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

// Les pas couverts par la durée d'un pas allumé plus tôt : sa vélocité, 0 s'ils ne le sont pas. La couverture s'arrête au pas allumé
// suivant, et à la fin de la piste.
static void couvertures(uint8_t cv[PAS_MAX + 1])
{
    memset(cv, 0, PAS_MAX + 1);
    const int lg = longueur_choisie();
    for (int i = 0; i < lg; i++)
    {
        const pas_t *s = pas_de(i);
        if (s->on)
            for (int j = i + 1; j < mini(i + s->duree, lg) && !pas_de(j)->on; j++)
                cv[j] = s->vel;
    }
}

// Le pas de la place j de la page vue. cv : ce qui le couvre, et ce qui couvre le suivant (couvertures).
static void dessiner_pas(int j, const uint8_t *cv)
{
    const int x = X8[j % 8], y = GRILLE_Y + (j / 8) * (PAS_H + 2), i = debut_vue() + j;
    const int g = j % 8 ? x - X8[j % 8 - 1] - PAS_L : 0;        // l'écart à gauche, où passe la durée
    ajouter(W_PAS, j, x, y, PAS_L, PAS_H);
    const pas_t *s = pas_de(i);
    const bool f = focus(W_PAS, j), dans = i < longueur_choisie(), joue = seq_pas(U.piste) == i, on = s->on && dans, muet = *muet_de(U.piste);
    const int octave = piste()->octave, force = on ? s->vel : cv[0], suite = force ? cv[1] : 0;
    uint32_t sg = sig(sig(sig(sig(sig(sig(sig(i, on), force), suite), s->prob), f), joue), dans);
    sg = sig(sig(sig(sig(sig(sg, U.piste), s->val), octave), muet), sequence_sig_pas(i));
    if (!zone(cle(W_PAS, j), sg))
        return;
    const vue_t V = place_neuve(BAS, x - g, y, PAS_L + g, PAS_H);
    // La basse : son choix, sauf la fondamentale ; la mélodie : sa note. Elle prend la place du numéro.
    char t[NOM_MAX + 8] = "";
    if (on && U.piste == PISTE_BASSE && s->val)
    {   // (« LOW 5 » n'y tient pas)
        char b[NOM_MAX + 8];
        champ_texte(F_PAS_VAL, s->val, b);
        dire_valeur(t, sizeof(t), b, s->val == BASSE_QUINTE_GRAVE ? "pas" : "basse");
    }
    else if (on && U.piste == PISTE_MELODIE)
        texte_note(s->val + octave * 12, t);
    case_pas(&V, j, x, y, 22, f, dans, on, !force, joue, !t[0]);
    if (force)
    {   // la note et sa durée ; elle vient du pas d'avant, elle va jusqu'au suivant : le trait dépasse, la place le coupe
        vue_t T = vue_gras(&V, PART(1.3));
        T.teinte = muet ? ENCRE : TEINTES_PISTES[U.piste];
        ligne(&T, PX(on ? x + 6 : x - 20), PX(y + 22), PX(suite ? x + 60 : x + 23), PX(y + 22), muet ? FAIBLE : GRIS(6) + GRIS(9) * force / 127);
    }
    const bool doute = on && s->prob < 100;
    if (t[0])
        mot(&V, FIN_9, PX(x + 15), PX(y + (doute ? 10 : 8)), t, BLANC, MILIEU);
    if (doute && !joue)         // (la lecture a son point à cette place)
        lib(&V, PX(x + 24), PX(y + (t[0] ? 2 : 4)), "?", CLAIR, DROITE);
    if (on)
        sequence_pas(i, x, y, PAS_L, PAS_H);        // la place du pas (lot_sequence.h) : un creux dans le trait
}

// Pas | Piste : le panneau de réglages montre celui du pas choisi (son
// numéro dans le segment), ou celui de la piste.
static void segments_pas(void)
{
    char t[16];
    snprintf(t, sizeof(t), "%s %d", dire("PAS"), U.pas + 1);
    for (int k = 0; k < 2; k++)
        segment(W_BOUTON, B_ONGLET_PAS + k, 4 + k * 52, LIGNE_Y, 52, 22, k ? dire("PISTE") : t,
                &(segment_t){ .choisi = U.onglet_pas == k, .teinte = TEINTES_PISTES[U.piste] });
}

static void page_pas(void)
{
    pastilles();
    if (batterie_choisie())
    {
        page_pas_batterie();
        return;
    }
    uint8_t cv[PAS_MAX + 1];
    couvertures(cv);
    for (int j = 0; j < NB_PAS; j++)
        dessiner_pas(j, cv + debut_vue() + j);
    segments_pas();
    if (U.onglet_pas == 0)
    {
        // Le pas choisi, et les pages ; une cinquième case quand le fragment
        // de la séquence la donne (la place du pas : lot_sequence.h)
        bande_pages(LIGNE_Y);
        int pas[5] = { F_PAS_VAL, F_PAS_VEL, F_PAS_DUREE, F_PAS_PROB };
        static const uint8_t CINQ[5] = { 49, 50, 50, 49, 50 };      // (la place d'un pas : les cases de la maquette, au pixel)
        const int n = 4 + sequence_champs(pas + 4);
        panneau_reglages(4, PANNEAU_Y, 248, PANNEAU_H, pas, n, 0, n > 4 ? CINQ : NULL);
        return;
    }
    // La piste, et la corbeille (elle efface les pas de la piste, toutes pages)
    bouton_droite(B_EFFACER, 172, LIGNE_Y, 80, 22, 248, ICONE_CORBEILLE, "Effacer");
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

// --- L'écran du haut --------------------------------------------------------------------------------------------------------------

// La part du dessin que règle la croix : son rang parmi ces champs, -1 si elle est ailleurs.
static int8_t regle_en_haut(const int16_t champs[4])
{
    for (int i = 0; i < 4; i++)
        if (champs[i] >= 0 && U.focus_haut == cle(W_CHAMP, champs[i]))
            return (int8_t)i;
    return -1;
}

// Les coups de la piste choisie, du pas `de` au pas `a` ; les notes sont celles que l'accord en cours leur donne. Rend leur empreinte.
static coup_pas_t COUPS[PAS_MAX];
static uint32_t relever_motif(motif_pas_t *Q, int de, int a, bool notes)
{
    const accord_t *A = &P->accords[seq_accord()];
    const bool batterie = batterie_choisie();
    *Q = (motif_pas_t){ .place = place_de(U.piste), .longueur = (uint8_t)longueur_choisie(), .mesure = (uint8_t)(page_vue() + 1), .mesures = (uint8_t)pages_choisies(), .coups = COUPS };
    Q->muet = !sonne_encore(U.piste) || (batterie && !sonne_encore(COUPURE_FUT + U.fut));
    for (int n = 0; notes && n < 12; n++)
        Q->gamme |= (uint16_t)(gamme_contient(n, P->tonique, P->mode) << n);
    uint32_t s = sig(sig(sig(sig(sig(Q->longueur, Q->mesure), Q->mesures), Q->muet), Q->gamme), U.piste);
    for (int i = de; i < mini(a, Q->longueur); i++)
    {
        const pas_t *p = pas_de(i);
        if (!p->on)
            continue;
        uint8_t n[NOTES_ACCORD_MAX] = { 0 };
        if (notes)
            seq_notes_du_pas(U.piste, i, A, 0, n);
        COUPS[Q->nb++] = (coup_pas_t){ .p = (uint8_t)(i - de), .n = n[0], .f = p->vel, .l = batterie ? 1 : p->duree, .c = p->prob };
        s = sig(sig(s, (uint32_t)(i << 24 | n[0] << 16 | p->vel << 8 | p->prob)), p->duree);
    }
    return s;
}

// La piste entière : l'escargot.
static void haut_entiere(void)
{
    motif_pas_t Q;
    const uint32_t s = relever_motif(&Q, 0, PAS_MAX, false);
    const int octave = champ_lire(F_OCTAVE);
    etat_t E = { .v = { Q.longueur, 0, P->swing, (int16_t)octave }, .actif = regle_en_haut((const int16_t[4]){ F_LONGUEUR, -1, -1, F_OCTAVE }), .piste = (int8_t)U.piste, .cachette = (uint8_t)elle(), .plus = &Q };
    if (haut_du(dessin_escargot, &E, s, seq_joue()))
    {
        char swing[16], oct[16];
        champ_valeur(F_SWING, P->swing, swing, sizeof(swing));
        champ_valeur(F_OCTAVE, octave, oct, sizeof(oct));
        E.dits[2] = swing;
        E.dits[3] = oct;
        haut_dessin(dessin_escargot, &E);
    }
}

// Les accords : les tulipes. Leur dernière case suit la chance.
static void haut_accords_pas(void)
{
    motif_pas_t Q;
    const pas_t *p = pas_choisi();
    const uint32_t s = relever_motif(&Q, debut_vue(), debut_vue() + NB_PAS, false);
    const etat_t E = { .v = { (int16_t)(U.pas % NB_PAS + 1), p->vel, p->duree, p->prob }, .actif = regle_en_haut((const int16_t[4]){ F_PAS_VAL, F_PAS_VEL, F_PAS_DUREE, F_PAS_PROB }), .piste = (int8_t)U.piste, .cachette = (uint8_t)elle(), .plus = &Q };
    if (haut_du(dessin_tulipes, &E, s, seq_joue()))
        haut_dessin(dessin_tulipes, &E);
}

// La basse, la mélodie : les oiseaux, à la hauteur qu'on entend sur l'accord en cours.
static void haut_notes(void)
{
    motif_pas_t Q;
    const pas_t *p = pas_choisi();
    const uint32_t s = relever_motif(&Q, debut_vue(), debut_vue() + NB_PAS, true);
    uint8_t n[NOTES_ACCORD_MAX];
    seq_notes_du_pas(U.piste, U.pas, &P->accords[seq_accord()], 0, n);
    etat_t E = { .v = { (int16_t)(U.pas % NB_PAS + 1), n[0], p->duree, p->vel }, .actif = regle_en_haut((const int16_t[4]){ -1, F_PAS_VAL, F_PAS_DUREE, F_PAS_VEL }), .piste = (int8_t)U.piste, .cachette = (uint8_t)elle(), .plus = &Q };
    if (haut_du(dessin_oiseaux, &E, s, seq_joue()))
    {
        char t[8];
        texte_note(n[0], t);
        E.dits[1] = t;
        haut_dessin(dessin_oiseaux, &E);
    }
}

// Les temps qui restent à l'accord en cours, en impulsions.
static int reste_accord(void)
{
    const int total = duree_du_morceau(), ici = seq_accord() % P->nb_accords;
    int fin = 0;
    for (int k = 0; k <= ici; k++)
        fin += P->accords[k].duree;
    return total ? fin * PPQN - (int)(seq_impulsion() % (uint32_t)(total * PPQN)) : 0;
}

// L'arpège : où est la grenouille, et où elle ira. Elle est sur la note qu'on entend, et saute à temps pour le prochain pas allumé ; un
// accord neuf reprend l'arpège du début. Au hasard, personne ne sait la note d'après : elle saute sur place, sans pointillé.
static void relever_sauts(sauts_pas_t *S)
{
    const piste_t *pi = &P->pistes[PISTE_ARPEGE];
    uint8_t notes[NOTES_ACCORD_MAX];
    const int m = accord_notes(&P->accords[seq_accord()], notes), nb = m * borner(pi->etendue, 1, 3), l = borner(pi->longueur, 1, PAS_MAX), i = seq_pas(PISTE_ARPEGE);
    *S = (sauts_pas_t){ .notes = (uint8_t)m, .nb = (uint8_t)nb, .suite = { 0, -1, -1, -1 }, .depuis = JAMAIS, .dans = JAMAIS };
    bool allume = false, doute = pi->mode == ARP_HASARD;
    for (int k = 0; k < l; k++)
    {
        allume |= pi->pas[k].on;
        doute |= pi->pas[k].on && pi->pas[k].prob < 100;
    }
    if (!allume || !sonne_encore(PISTE_ARPEGE))
        return;                 // elle attend sur le premier
    if (i < 0 || i >= l)
    {   // à l'arrêt, l'instant que montre la maquette : son quatrième saut
        for (int k = 0; k < 4; k++)
            S->suite[k] = (int8_t)arpege_rang(pi->mode, nb, 3 + k);
        S->depuis = S->dans = PAS(0.5);
        return;
    }
    const int32_t fraction = place_de(PISTE_ARPEGE) - PAS(i);
    int avant = 0, apres = 1, rangs[NB_PAS];
    while (!pi->pas[(i - avant + l) % l].on)
        avant++;
    while (!pi->pas[(i + apres) % l].on)
        apres++;
    seq_rangs_arpege(PISTE_ARPEGE, i / NB_PAS * NB_PAS, rangs);
    int rang = maxi(rangs[i % NB_PAS] + pi->pas[i].on - 1, 0);
    S->depuis = PAS(avant) + fraction;
    S->dans = maxi(0, PAS(apres) - fraction);
    if (doute)
    {   // un pas a pu se taire : la note qu'on entend dit où elle est
        const int note = MUSIQUE.note[PISTE_ARPEGE].note - pi->octave * 12;
        int ou = 0, periode = maxi(1, pi->mode == ARP_HAUT_BAS ? 2 * nb - 2 : nb);
        for (int k = 0; k < nb; k++)
            ou += notes[k % m] + k / m * 12 < note;
        ou = mini(ou, nb - 1);
        S->depuis = MUSIQUE.note[PISTE_ARPEGE].age;
        S->suite[0] = (int8_t)ou;
        if (pi->mode == ARP_HASARD)
            return;
        rang += periode;
        for (int k = 0; k < periode && arpege_rang(pi->mode, nb, rang) != ou; k++)
            rang--;
    }
    const bool neuf = S->dans * TICKS_PAS / 256 >= reste_accord();
    S->suite[0] = (int8_t)arpege_rang(pi->mode, nb, rang);
    for (int k = 0; k < 3; k++)
        S->suite[k + 1] = (int8_t)arpege_rang(pi->mode, nb, neuf ? k : rang + 1 + k);
}

static void haut_arpege(void)
{
    const piste_t *pi = &P->pistes[PISTE_ARPEGE];
    sauts_pas_t S;
    relever_sauts(&S);
    etat_t E = { .v = { pi->mode, pi->etendue }, .actif = regle_en_haut((const int16_t[4]){ F_MODE, F_ETENDUE, -1, -1 }), .piste = PISTE_ARPEGE, .plus = &S };
    const uint32_t s = seq_joue() ? 1 : sig(sig(sig(S.notes, S.nb), (uint32_t)S.suite[0]), (uint32_t)S.suite[1]);
    if (haut_du(dessin_grenouille, &E, s, seq_joue()))
    {
        char ordre[16], octaves[16];
        champ_valeur(F_MODE, pi->mode, ordre, sizeof(ordre));
        champ_valeur(F_ETENDUE, pi->etendue, octaves, sizeof(octaves));
        E.dits[0] = ordre;
        E.dits[1] = octaves;
        haut_dessin(dessin_grenouille, &E);
    }
}

// La batterie : la vague, les trois fûts sur la page vue ; sa longueur, l'escargot (les pas du fût choisi).
static void haut_batterie(void)
{
    if (U.focus_haut == cle(W_CHAMP, F_LONGUEUR))
    {
        haut_entiere();
        return;
    }
    const batterie_t *b = &P->batterie;
    const pas_t *p = pas_choisi();
    eau_pas_t Q = { .place = place_de(PISTE_BATTERIE), .longueur = b->longueur, .mesure = (uint8_t)(page_vue() + 1), .mesures = (uint8_t)pages_choisies(), .nom = dire(NOMS_FUTS[U.fut]) };
    uint32_t s = sig(sig(Q.longueur, Q.mesure), Q.mesures);
    for (int f = 0; f < NB_FUTS; f++)
    {
        Q.muets |= (uint8_t)((!sonne_encore(COUPURE_FUT + f) || b->muet) << f);
        for (int j = 0; j < NB_PAS && debut_vue() + j < b->longueur; j++)
        {
            const pas_t *c = &b->pas[f][debut_vue() + j];
            Q.force[f][j] = c->on ? c->vel : 0;
            Q.frappes[f][j] = c->duree;
            s = sig(s, (uint32_t)(Q.force[f][j] << 8 | c->duree));
        }
    }
    const etat_t E = { .v = { (int16_t)(U.pas % NB_PAS + 1), (int16_t)U.fut, p->vel, (int16_t)borner(p->duree, 1, FRAPPES_MAX) }, .actif = regle_en_haut((const int16_t[4]){ -1, -1, F_PAS_VEL, F_PAS_DUREE }), .piste = PISTE_BATTERIE, .plus = &Q };
    if (haut_du(dessin_vague, &E, sig(s, Q.muets), seq_joue()))
        haut_dessin(dessin_vague, &E);
}

static void haut_piste(void)
{
    if (haut_attend())
        return;
    const bool longueur = U.focus_haut == cle(W_CHAMP, F_LONGUEUR) || U.focus_haut == cle(W_CHAMP, F_OCTAVE);
    if (batterie_choisie())
        haut_batterie();
    else if (U.onglet_pas == 1 && (U.piste != PISTE_ARPEGE || longueur))
        haut_entiere();
    else if (U.piste == PISTE_ACCORDS)
        haut_accords_pas();
    else if (U.piste == PISTE_ARPEGE)
        haut_arpege();
    else
        haut_notes();
}
