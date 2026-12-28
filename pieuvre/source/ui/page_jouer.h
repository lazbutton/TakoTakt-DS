// TakoTakt avec la pieuvre. Live › Jouer, Scènes ; l'écran du haut de Live. Fiche P14.

// Live › Jouer : rejouer la scène, la suivante en grand, huit pads (les
// pistes, la batterie, ses trois fûts), revenir à la scène et y garder ce
// qui joue.

enum { PAD_JOUE, PAD_HORS, PAD_COUPE, PAD_SOLO, PAD_SOURDINE };
enum { BADGE_AUCUN, BADGE_DANS, BADGE_ENTRE, BADGE_SORT };

static const char *nom_cible(int c)
{
    return c < COUPURE_FUT ? NOMS_PISTES[c] : NOMS_FUTS[c - COUPURE_FUT];
}

// Le son d'une cible : celui de la piste, préréglage ou de la carte, s'il l'est
// tel quel (son volume, son pano et son écho à part : ils se règlent au mixage).
static const char *nom_du_son(int c)
{
    if (c == PISTE_BATTERIE)
        return "3 fûts";
    if (c >= COUPURE_FUT)
    {
        const char *sample = futs_nom_sample(c - COUPURE_FUT);     // (lot_futs.h)
        return sample ? sample : NOMS_MODELES[c - COUPURE_FUT][P->batterie.modele[c - COUPURE_FUT]];
    }
    const char *nom = nom_son_de(c);
    return nom ? nom : "Son perso";
}

static bool cible_sonne(int c)
{
    if (c == PISTE_BATTERIE)
        return batterie_sonne();
    if (c >= COUPURE_FUT)
        return synthe_frappe_en_cours(c - COUPURE_FUT);
    for (int n = 0; n < 128; n++)
        if (U.notes[n] == c + 1)
            return true;
    return false;
}

// Les pas allumés d'une cible dans la page qui joue (en bits), et celui qui
// joue (−1 à l'arrêt).
static uint16_t pas_de_cible(int c, int *tete)
{
    int t = c < NB_PISTES ? c : PISTE_BATTERIE;
    int l = t < NB_PISTES ? P->pistes[t].longueur : P->batterie.longueur;
    int joue = seq_pas(t);
    int base = joue >= 0 ? joue / NB_PAS * NB_PAS : 0;
    *tete = joue >= 0 ? joue % NB_PAS : -1;
    uint16_t m = 0;
    for (int i = 0; i < NB_PAS && base + i < l; i++)
    {
        const batterie_t *b = &P->batterie;
        int k = base + i;
        bool on = c < NB_PISTES ? P->pistes[c].pas[k].on
                  : (c == PISTE_BATTERIE ? (b->pas[0][k].on || b->pas[1][k].on || b->pas[2][k].on)
                                         : b->pas[c - COUPURE_FUT][k].on);
        if (on)
            m |= (uint16_t)(1u << i);
    }
    return m;
}

static uint32_t sig_patch(uint32_t h, const patch_t *p)
{
    for (int i = 0; i < NB_PARAMS; i++)
        h = sig(h, p->p[i]);
    return h;
}

// Un contour de deux pixels.
static void cadre2(int x, int y, int l, int h, int r, couleur_t c)
{
    d_cadre(x, y, l, h, r, c);
    d_cadre(x + 1, y + 1, l - 2, h - 2, r > 1 ? r - 1 : 1, c);
}

// Un pad : toucher, couper ou rétablir à la mesure (L tenu : tout de suite) ;
// tenir, le solo. Il s'éclaire tant que sa cible sonne ; hors de la scène,
// il est sombre ; coupé alors que la scène le joue, barré de rouge. Un badge
// dit ce qui attend : une coupure (dans n temps), ou ce que fera la scène
// qui attend (entre, sort).
static void pad(int k)
{
    const int x = 4 + (k % 4) * 63, y = 44 + (k / 4) * 47;
    ajouter(W_PAD, k, x, y, PAD_L, PAD_H);
    int solo = seq_solo_cible();
    bool joue = !est_coupe(k);
    bool dans_scene = P->scenes[scene_courante()].jouent >> k & 1;
    int etat = solo >= 0 ? (solo == k ? PAD_SOLO : PAD_SOURDINE)
                         : (joue ? PAD_JOUE : (dans_scene ? PAD_COUPE : PAD_HORS));
    bool eteint = etat == PAD_COUPE || etat == PAD_SOURDINE || etat == PAD_HORS;
    bool sonne = !eteint && cible_sonne(k);
    int badge = BADGE_AUCUN, dans = 0, w = seq_scene_en_attente();
    if (seq_coupures_en_attente() >> k & 1)
    {
        badge = BADGE_DANS;
        dans = temps_avant(MESURE_I - seq_impulsion() % MESURE_I);
    }
    else if (w >= 0 && w < P->nb_scenes)
    {
        bool apres = P->scenes[w].jouent >> k & 1, maintenant = jouent_apres() >> k & 1;
        badge = apres && !maintenant ? BADGE_ENTRE : (!apres && maintenant ? BADGE_SORT : BADGE_AUCUN);
    }
    int tete;
    uint16_t pas = pas_de_cible(k, &tete);
    uint32_t sg = sig(sig(sig(sig(sig(sig(k, etat), sonne), badge), dans), pas), (uint32_t)tete);
    if (k < NB_PISTES)
        sg = sig_texte(sig_patch(sg, &P->pistes[k].patch), nom_du_son(k));
    else if (k >= COUPURE_FUT)
        sg = sig(sg, P->batterie.modele[k - COUPURE_FUT]);
    if (!zone(cle(W_PAD, k), sg))
        return;
    sous(x, y, PAD_L, PAD_H);
    couleur_t c = COUL[k < NB_PISTES ? k : PISTE_BATTERIE];
    couleur_t fond = eteint ? C_PANNEAU : melange(C_PANNEAU, c, sonne ? 7 : 3);
    d_arrondi(x, y, PAD_L, PAD_H, 6, fond);
    d_rect(x + 4, y, PAD_L - 8, 1, melange(fond, C_BLANC, 3));
    int lt = tx_l(x + 6, y + 14, PAD_L - 12, &POLICE_TEXTE, eteint ? C_LEGENDE : C_TEXTE, nom_cible(k));
    if (etat == PAD_COUPE)
        d_rect(x + 6, y + 9, lt, 1, C_ROUGE);      // barré
    const char *b = NULL;
    char t[12];
    couleur_t cb = C_ATTENTE;
    if (etat == PAD_SOLO)
    {
        b = "SOLO";
        cb = C_BLANC;
    }
    else if (badge == BADGE_DANS)
    {
        snprintf(t, sizeof(t), "DANS %d", dans);
        b = t;
    }
    else if (badge != BADGE_AUCUN)
    {
        b = badge == BADGE_ENTRE ? "ENTRE" : "SORT";
    }
    else if (etat == PAD_COUPE)
    {
        // Le kick et le charley au masculin
        b = k == COUPURE_FUT + FUT_KICK || k == COUPURE_FUT + FUT_CHARLEY ? "COUPÉ" : "COUPÉE";
        cb = C_ALERTE;
    }
    if (b)
        tx(x + 6, y + 26, &POLICE_CAPITALE, cb, b);
    else
        tx_l(x + 6, y + 26, PAD_L - 10, &POLICE_PETITE, eteint ? C_ETEINT : (sonne ? C_TEXTE : C_SECOND),
             nom_du_son(k));
    for (int i = 0; i < NB_PAS; i++)
    {
        couleur_t col;
        if (i == tete && !eteint)
            col = C_BLANC;
        else if (pas >> i & 1)
            col = eteint ? C_ETEINT : (sonne ? c : melange(fond, c, 10));
        else
            col = eteint ? C_RELEVE : C_CASE;
        d_rect(x + 6 + i * 3, y + PAD_H - 9, 2, 4, col);
    }
    if (etat == PAD_SOLO)
        cadre2(x, y, PAD_L, PAD_H, 6, C_BLANC);
    else if (badge != BADGE_AUCUN)
        cadre2(x, y, PAD_L, PAD_H, 6, C_ATTENTE);
    d_clip_tout();
}

// Suivante, en grand : la scène d'après et quand elle partirait ; touchée,
// elle attend son départ (de la couleur d'attente ; toucher encore :
// annuler) ; sur la dernière scène, la fin du set.
static void bouton_suivante(void)
{
    const int x = 44, y = 4, l = 208, h = 36;
    ajouter(W_BOUTON, B_SUIVANTE, x, y, l, h);
    bool joue = seq_joue(), f = focus(W_BOUTON, B_SUIVANTE);
    int a = joue ? seq_scene_en_attente() : SCENE_AUCUNE;
    bool attente = a != SCENE_AUCUNE && a != scene_courante();
    int s = attente ? a : scene_suivante();
    char quand[24];
    static const char *const DEPARTS[NB_DEPARTS] = { "à la mesure", "aux 4 mesures", "fin du cycle" };
    if (attente)
        texte_dans(quand, sizeof(quand), seq_scene_reste());
    else
        snprintf(quand, sizeof(quand), "%s", joue ? DEPARTS[P->depart] : "tout de suite");
    const char *cap = attente ? "EN ATTENTE" : (s == SCENE_FIN ? "FIN DU SET" : "SUIVANTE");
    uint32_t sg = sig_texte(sig_texte(sig(sig(sig(s, attente), f), joue), quand), nom_scene(s));
    if (!zone(cle(W_BOUTON, B_SUIVANTE), sg))
        return;
    sous(x, y, l, h);
    if (attente)
    {
        d_arrondi(x, y, l, h, 6, melange(C_CASE, C_ATTENTE, 2));
        cadre2(x, y, l, h, 6, C_ATTENTE);
    }
    else
    {
        d_panneau(x, y, l, h, 6, C_RELEVE, C_GRIS7);
    }
    if (f)
        d_cadre(x, y, l, h, 6, C_BLANC);
    tx(x + 10, y + 13, &POLICE_CAPITALE, attente ? C_ATTENTE : C_LEGENDE, cap);
    tx_l(x + 10, y + 29, 160, &POLICE_FORTE, C_TEXTE, nom_scene(s));
    tx_d(x + 180, y + 13, &POLICE_PETITE, attente ? C_ATTENTE : C_SECOND, quand);
    d_icone(x + 186, y + 11, s == SCENE_FIN ? ICONE_ARRET : ICONE_SUIVANTE, attente ? C_ATTENTE : C_TEXTE);
    d_clip_tout();
}

static void page_jouer(void)
{
    bool rejoue = seq_joue() && seq_scene_en_attente() == scene_courante();
    bouton_p(B_REJOUER, 4, 4, 36, 36, ICONE_PRECEDENTE, NULL, rejoue ? STYLE_ATTENTE : STYLE_NORMAL, &POLICE_TEXTE,
             6);
    bouton_suivante();
    for (int k = 0; k < NB_COUPURES; k++)
        pad(k);
    int n = ecarts();
    char t[32];
    if (n)
        snprintf(t, sizeof(t), "Revenir à la scène · %d", n);
    else
        snprintf(t, sizeof(t), "Revenir à la scène");
    bouton_p(B_REVENIR, 4, 138, 122, 22, ICONE_REVENIR_12, t, n ? STYLE_ATTENTE : STYLE_NORMAL, &POLICE_PETITE, 4);
    bouton_p(B_GARDER, 130, 138, 122, 22, ICONE_GARDER_12, "Garder dans la scène", STYLE_NORMAL, &POLICE_PETITE,
             4);
}

// Live › Scènes : préparer le set. Le tempo (− et +, glisser, taper) et
// quand une scène part ; les huit scènes ; la scène choisie : son cycle,
// Garder ici, Renommer.

static void carte_scene(int k)
{
    const int x = 4 + (k % 4) * 63, y = 30 + (k / 4) * 48, l = PAD_L, h = 44;
    ajouter(W_SCENE, k, x, y, l, h);
    bool existe = k < P->nb_scenes, lecture = seq_joue();
    bool joue = existe && lecture && k == scene_jouee();
    bool jouee = existe && lecture && k < scene_jouee();
    bool attente = existe && lecture && seq_scene_en_attente() == k;
    bool choisie = existe && k == U.scene;
    const scene_t *sc = &P->scenes[k];
    uint32_t sg = sig(sig(sig(sig(sig(k, existe), joue), jouee), attente), choisie);
    if (existe)
        sg = sig(sig(sig_texte(sg, sc->nom), sc->cycle), sc->jouent);
    if (!zone(cle(W_SCENE, k), sg))
        return;
    sous(x, y, l, h);
    if (!existe)
    {
        d_pointilles(x, y, l, h, C_CREUX);
        d_icone(x + (l - 14) / 2, y + 15, ICONE_PLUS, C_LEGENDE);
        d_clip_tout();
        return;
    }
    couleur_t fond = joue ? C_TEXTE : (jouee ? melange(C_PANNEAU, C_BLANC, 1) : C_PANNEAU);
    couleur_t encre = joue ? C_FACADE : C_TEXTE;
    d_arrondi(x, y, l, h, 6, fond);
    txf(x + 6, y + 11, &POLICE_CAPITALE, joue ? C_FACADE : C_LEGENDE, "%d", k + 1);
    if (joue)
        d_icone(x + 13, y + 3, ICONE_LECTURE_10, C_FACADE);
    for (int t = 0; t <= NB_PISTES; t++)
        d_rect(x + 33 + t * 4, y + 6, 3, 3,
               sc->jouent >> t & 1 ? COUL[t] : (joue ? melange(C_TEXTE, C_FACADE, 10) : C_CREUX));
    tx_l(x + 6, y + 25, l - 9, &POLICE_TEXTE, encre, sc->nom);
    txf(x + 6, y + 37, &POLICE_PETITE, joue ? melange(C_TEXTE, C_FACADE, 8) : C_SECOND, "%d mes.", sc->cycle);
    if (attente)
        cadre2(x, y, l, h, 6, C_ATTENTE);
    else if (choisie)
        d_cadre(x, y, l, h, 6, C_BLANC);
    d_clip_tout();
}

static void page_scenes(void)
{
    // Le tempo : − et +, la valeur (glisser, ou A et la croix), taper.
    support_debut(4, 4, 92, 22, 4, C_PANNEAU, 0);
    if (zone(cle(W_DECOR, 200), 1))
    {
        for (int k = 0; k < 2; k++)
        {
            sous(k ? 73 : 26, 4, 1, 22);
            d_rect(k ? 73 : 26, 9, 1, 12, C_RELEVE);
            d_clip_tout();
        }
    }
    bouton_p(B_TEMPO_MOINS, 4, 4, 22, 22, ICONE_MOINS, NULL, STYLE_DISCRET, &POLICE_TEXTE, 4);
    bouton_p(B_TEMPO_PLUS, 74, 4, 22, 22, ICONE_PLUS, NULL, STYLE_DISCRET, &POLICE_TEXTE, 4);
    ajouter(W_CHAMP, F_TEMPO, 27, 4, 46, 22);
    bool ft = focus(W_CHAMP, F_TEMPO);
    if (zone(cle(W_CHAMP, F_TEMPO), sig(sig(P->tempo, ft), P->horloge)))
    {
        sous(27, 4, 46, 22);
        if (ft)
            d_cadre(27, 5, 46, 20, 3, C_BLANC);
        char t[8];
        snprintf(t, sizeof(t), "%d", P->tempo);
        int w = d_largeur(&POLICE_FORTE, t) + 3 + d_largeur(&POLICE_CAPITALE, "BPM");
        int x0 = 27 + (46 - w) / 2;
        x0 += tx(x0, 19, &POLICE_FORTE, P->horloge ? C_LEGENDE : C_TEXTE, t) + 3;
        tx(x0, 19, &POLICE_CAPITALE, C_LEGENDE, "BPM");
        d_clip_tout();
    }
    support_fin();
    bouton_p(B_TAPER, 100, 4, 40, 22, -1, "Taper", STYLE_NORMAL, &POLICE_PETITE, 4);

    // Quand une scène part
    static const char *const DEPARTS[NB_DEPARTS] = { "1 mes.", "4 mes.", "Fin" };
    support_debut(144, 4, 108, 22, 4, C_PANNEAU, 0);
    for (int k = 0; k < NB_DEPARTS; k++)
    {
        int x = 144 + k * 36;
        ajouter(W_BOUTON, B_DEPART + k, x, 4, 36, 22);
        bool choisi = P->depart == k, f = focus(W_BOUTON, B_DEPART + k);
        if (!zone(cle(W_BOUTON, B_DEPART + k), sig(sig(k, choisi), f)))
            continue;
        sous(x, 4, 36, 22);
        if (choisi)
            d_panneau(x + 2, 6, 32, 18, 3, C_RELEVE, C_GRIS7);
        if (f)
            d_cadre(x + 2, 6, 32, 18, 3, C_BLANC);
        tx_c(x, base_centree(4, 22, &POLICE_PETITE), 36, &POLICE_PETITE, choisi ? C_TEXTE : C_LEGENDE, DEPARTS[k]);
        d_clip_tout();
    }
    support_fin();

    for (int k = 0; k < NB_SCENES; k++)
        carte_scene(k);

    // La scène choisie : son cycle, Garder ici, Renommer
    const scene_t *sc = &P->scenes[borner(U.scene, 0, P->nb_scenes - 1)];
    support_debut(4, 128, 110, 26, 4, C_PANNEAU, 0);
    if (zone(cle(W_DECOR, 202), sc->cycle))
    {
        sous(26, 128, 66, 26);
        char n[8];
        snprintf(n, sizeof(n), "%d", sc->cycle);
        int w = d_largeur(&POLICE_CAPITALE, "CYCLE") + 4 + d_largeur(&POLICE_FORTE, n) + 2
                + d_largeur(&POLICE_PETITE, "mes.");
        int x0 = 26 + (66 - w) / 2;
        x0 += tx(x0, 145, &POLICE_CAPITALE, C_LEGENDE, "CYCLE") + 4;
        x0 += tx(x0, 145, &POLICE_FORTE, C_TEXTE, n) + 2;
        tx(x0, 145, &POLICE_PETITE, C_SECOND, "mes.");
        d_clip_tout();
    }
    bouton_p(B_CYCLE_MOINS, 4, 128, 22, 26, ICONE_GAUCHE, NULL, STYLE_DISCRET, &POLICE_TEXTE, 4);
    bouton_p(B_CYCLE_PLUS, 92, 128, 22, 26, ICONE_DROITE, NULL, STYLE_DISCRET, &POLICE_TEXTE, 4);
    support_fin();
    bouton_p(B_GARDER_ICI, 118, 128, 70, 26, ICONE_GARDER_12, "Garder ici", STYLE_NORMAL, &POLICE_PETITE, 4);
    bouton_p(B_RENOMMER_SCENE, 192, 128, 60, 26, -1, "Renommer", STYLE_NORMAL, &POLICE_PETITE, 4);
}

// L'écran du haut en Live : un tableau de bord. La scène, sa mesure et son
// cycle en segments (pendant Break : ce qui est coupé et quand ça revient) ;
// ce qui vient ensuite et quand ; l'accord, le suivant et quand ; le set.

static void haut_live(void)
{
    bool joue = seq_joue();
    int s = scene_courante();
    const scene_t *sc = &P->scenes[s];
    uint32_t t = seq_impulsion();
    int mesure = joue ? (int)(seq_scene_impulsions() / MESURE_I % sc->cycle) + 1 : 0;
    int temps = joue ? (int)(t / PPQN % 4) + 1 : 1;
    uint32_t reste_mesure = MESURE_I - t % MESURE_I;
    bool brk = U.geste[GESTE_BREAK] || (U.break_coupes & seq_coupures_en_attente() & JOUENT_TOUT);
    int n = ecarts();

    // La scène, ou la bannière de Break
    uint32_t sg = brk ? sig(sig(sig(1, U.geste[GESTE_BREAK]), joue ? temps : 0), joue ? temps_avant(reste_mesure) : 0)
                      : sig(sig(sig(sig(sig(sig(2, s), joue), mesure), sc->cycle), n > 0), P->nb_scenes);
    if (zone(cle(W_DECOR, 220), sig_texte(sg, sc->nom)))
    {
        sous(4, 21, 248, 54);
        if (brk)
        {
            d_panneau(4, 21, 248, 54, 6, melange(C_FACADE, C_BLANC, 1), C_CASE);
            d_cadre(4, 21, 248, 54, 6, C_BLANC);
            tx(10, 32, &POLICE_CAPITALE, C_BLANC, "BREAK · KICK ET BASSE COUPÉS");
            tx_grand(10, 59, 180, C_TEXTE, U.geste[GESTE_BREAK] ? "Lâche sur le 1" : "Retour sur le 1", GAUCHE);
            if (joue)
            {
                tx_d(246, 32, &POLICE_CAPITALE, C_LEGENDE, "LA MESURE");
                for (int b = 0; b < 4; b++)
                    d_arrondi(194 + b * 14, 49, 10, 10, 5, b < temps ? C_BLANC : C_CREUX);
                char d[24];
                texte_dans(d, sizeof(d), reste_mesure);
                tx_d(246, 71, &POLICE_PETITE, C_ATTENTE, d);
            }
        }
        else
        {
            d_panneau(4, 21, 248, 54, 6, C_FACADE, C_CASE);
            int x = 10 + txf(10, 32, &POLICE_CAPITALE, C_LEGENDE, "SCÈNE %d / %d", s + 1, P->nb_scenes);
            if (n)
            {
                int w = d_largeur(&POLICE_CAPITALE, "MODIFIÉE") + 8;
                d_arrondi(x + 6, 24, w, 11, 3, melange(C_FACADE, C_ATTENTE, 3));
                tx(x + 10, 32, &POLICE_CAPITALE, C_ATTENTE, "MODIFIÉE");
            }
            tx_grand(10, 60, 170, C_TEXTE, scene_dite(s), GAUCHE);
            char m[16];
            if (joue)
            {
                tx_d(246, 32, &POLICE_CAPITALE, C_LEGENDE, "MESURE");
                snprintf(m, sizeof(m), "/ %d", sc->cycle);
                int w = tx_d(246, 60, &POLICE_TEXTE, C_LEGENDE, m);
                snprintf(m, sizeof(m), "%d", mesure);
                tx_grand(246 - w - 3, 60, 60, C_TEXTE, m, DROITE);
            }
            else
            {
                tx_d(246, 32, &POLICE_CAPITALE, C_ATTENTE, "PRÊTE");
                snprintf(m, sizeof(m), "%d mesure%s", sc->cycle, sc->cycle > 1 ? "s" : "");
                tx_d(246, 60, &POLICE_TEXTE, C_LEGENDE, m);
            }
            for (int b = 0; b < sc->cycle; b++)
            {
                int xa = 10 + b * 236 / sc->cycle, xb = 10 + (b + 1) * 236 / sc->cycle;
                couleur_t col = b < mesure - 1 ? C_SECOND : (b == mesure - 1 && joue ? C_BLANC : C_CREUX);
                d_rect(xa, 66, xb - xa - 2 > 1 ? xb - xa - 2 : 1, 4, col);
            }
        }
        d_clip_tout();
    }

    // Ensuite : ce qui attend et quand, ou ce que lancerait Suivante
    int a = joue ? seq_scene_en_attente() : SCENE_AUCUNE;
    bool attente = a != SCENE_AUCUNE;
    int e = attente ? a : scene_suivante();
    char quand[24];
    if (attente)
        texte_dans(quand, sizeof(quand), seq_scene_reste());
    else
        snprintf(quand, sizeof(quand), "sur Suivante");
    if (zone(cle(W_DECOR, 221), sig_texte(sig_texte(sig(sig(sig(3, e), attente), a == s), quand), nom_scene(e))))
    {
        sous(4, 79, 122, 34);
        d_panneau(4, 79, 122, 34, 6, C_FACADE, C_CASE);
        if (attente)
            d_cadre(4, 79, 122, 34, 6, melange(C_FACADE, C_ATTENTE, 9));
        tx(10, 90, &POLICE_CAPITALE, attente ? C_ATTENTE : C_LEGENDE, a == s ? "ENCORE" : "ENSUITE");
        tx_d(120, 90, &POLICE_PETITE, attente ? C_ATTENTE : C_SECOND, quand);
        tx_l(10, 106, 110, &POLICE_FORTE, C_TEXTE, nom_scene(e));
        d_clip_tout();
    }

    // L'accord, le suivant, et dans combien de temps (à l'arrêt : ceux du
    // départ)
    int ia = joue ? borner(seq_accord(), 0, P->nb_accords - 1) : 0, total = 0, fin = 0;
    for (int i = 0; i < P->nb_accords; i++)
    {
        total += P->accords[i].duree;
        if (i <= ia)
            fin = total;
    }
    int pos = joue && total ? (int)(t / PPQN % (uint32_t)total) : 0;
    int dans_t = fin - pos > 0 ? fin - pos : P->accords[ia].duree;
    int is = (ia + 1) % P->nb_accords;
    const accord_t *ac = &P->accords[ia], *as = &P->accords[is];
    uint32_t sa = sig(sig(sig(sig(4, ia), is), dans_t), (uint32_t)(ac->fond | ac->qualite << 4 | as->fond << 12
                                                                   | as->qualite << 16));
    sa = sig(sig(sig(sa, ac->renv | ac->voicing << 4), as->renv | as->voicing << 4), P->tonique << 4 | P->mode);
    if (zone(cle(W_DECOR, 222), sa))
    {
        sous(130, 79, 122, 34);
        d_panneau(130, 79, 122, 34, 6, C_FACADE, C_CASE);
        tx(136, 90, &POLICE_CAPITALE, C_LEGENDE, "ACCORD");
        char d[24];
        snprintf(d, sizeof(d), "dans %d t.", dans_t);
        tx_d(246, 90, &POLICE_PETITE, C_SECOND, d);
        char nom[24], deg[8];
        accord_nom(ac, nom);
        degre_de(ac, deg);
        int x = 136 + tx(136, 106, &POLICE_FORTE, COUL[PISTE_ACCORDS], nom);
        if (deg[0])
            x += 3 + tx(x + 3, 106, &POLICE_PETITE, C_LEGENDE, deg);
        d_icone(x + 4, 97, ICONE_DROITE_10, C_SECOND);     // la police n'a pas de flèche
        x += 14;
        accord_nom(as, nom);
        tx_l(x + 3, 106, 246 - x - 3, &POLICE_FORTE, C_TEXTE, nom);
        d_clip_tout();
    }

    // Le set : ses scènes dans l'ordre, toutes de la même largeur ; celle
    // qui joue en clair, celle qui attend encadrée, la tête à sa place dans
    // le cycle.
    const int x0 = 4, ys = 125, hs = 20, ls = 248, nb = P->nb_scenes;
    int tete = -1;
    if (joue)
    {
        uint32_t cycle = (uint32_t)sc->cycle * MESURE_I;
        tete = x0 + (int)(((uint32_t)s * cycle + seq_scene_impulsions() % cycle) * (uint32_t)ls / ((uint32_t)nb * cycle));
    }
    uint32_t sb = sig(sig(sig(sig(5, joue ? s : -1), a), tete), nb);
    for (int i = 0; i < nb; i++)
        sb = sig_texte(sb, P->scenes[i].nom);
    if (zone(cle(W_DECOR, 223), sb))
    {
        sous(0, 113, LARGEUR, 36);
        int x = x0 + 2 + tx(x0 + 2, 121, &POLICE_CAPITALE, C_LEGENDE, "LE SET");
        txf(x + 4, 121, &POLICE_PETITE, C_LEGENDE, "· %d scène%s, chacune en boucle jusqu’à Suivante", nb,
            nb > 1 ? "s" : "");
        for (int i = 0; i < nb; i++)
        {
            int xa = x0 + i * ls / nb, xb = x0 + (i + 1) * ls / nb;
            couleur_t fond = C_PANNEAU, encre = C_SECOND;
            if (joue && i == s)
            {
                fond = C_TEXTE;
                encre = C_FACADE;
            }
            else if (joue && i < s)
            {
                fond = melange(C_PANNEAU, C_BLANC, 1);
                encre = C_LEGENDE;
            }
            d_arrondi(xa, ys, xb - xa - 2, hs, 3, fond);
            if (joue && i == a)
                cadre2(xa, ys, xb - xa - 2, hs, 3, C_ATTENTE);
            const char *nm = P->scenes[i].nom;
            int lw = d_largeur(&POLICE_PETITE, nm), lc = xb - xa - 6;
            tx_l(xa + 2 + (lw < lc ? (lc - lw) / 2 : 0), ys + 14, lc, &POLICE_PETITE, encre, nm);
        }
        if (tete >= 0)
            d_rect(tete, ys - 2, 1, hs + 4, C_BLANC);
        d_clip_tout();
    }

    // Ce qui joue (un solo : lui seul)
    uint8_t j = projet_jouent(P);
    int solo = seq_solo_cible();
    if (zone(cle(W_DECOR, 224), sig(sig(6, j), solo)))
    {
        sous(0, 156, LARGEUR, 20);
        int x = 6 + tx(6, 168, &POLICE_CAPITALE, C_LEGENDE, solo >= 0 ? "SOLO" : "JOUENT");
        char liste[64] = "";
        if (solo >= 0)
        {
            snprintf(liste, sizeof(liste), "%s", nom_cible(solo));
        }
        else
        {
            for (int c = 0; c <= NB_PISTES; c++)
                if (j >> c & 1)
                {
                    if (liste[0])
                        strcat(liste, " · ");
                    strcat(liste, NOMS_PISTES[c]);
                }
            if (!liste[0])
                snprintf(liste, sizeof(liste), "rien");
        }
        tx_l(x + 6, 168, 244 - x, &POLICE_PETITE, C_TEXTE, liste);
        d_clip_tout();
    }
}
