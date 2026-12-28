// TakoTakt avec la pieuvre. Les éléments communs à toutes les pages : le texte, le panneau, la case de réglage et sa jauge, le bouton,
// le segment.

// Éléments

static void ajouter(int genre, int id, int x, int y, int l, int h)
{
    if (nbW == W_MAX)
        return;
    widget_t *w = &W[nbW++];
    w->genre = (uint8_t)genre;
    w->id = (int16_t)id;
    w->x = (int16_t)x;
    w->y = (int16_t)y;
    w->l = (int16_t)l;
    w->h = (int16_t)h;
}

static bool focus(int genre, int id)
{
    return U.focus == cle(genre, id);
}

static couleur_t couleur_piste(void)
{
    return COUL[U.piste];
}

// La couleur des jauges : celle de la piste, l'accent dans Accords et Réglages.
static couleur_t couleur_champs(void)
{
    if (U.page == PAGE_ACCORDS)
        return COUL[PISTE_ACCORDS];
    return U.page == PAGE_REGLAGES ? C_ACCENT : couleur_piste();
}

// Plus clair quand plus fort : une note, un pas allumé (13 à partir de 100).
static int teinte_velocite(int vel)
{
    return 7 + (vel > 100 ? 100 : vel) * 6 / 100;
}

// Texte placé par sa ligne de base yb, comme dans les maquettes ; rend la
// largeur.
static int tx(int x, int yb, const police_t *p, couleur_t c, const char *t)
{
    return d_texte(x, yb - p->ascendante, p, c, t);
}

static int txf(int x, int yb, const police_t *p, couleur_t c, const char *f, ...)
    __attribute__((format(printf, 5, 6)));

static int txf(int x, int yb, const police_t *p, couleur_t c, const char *f, ...)
{
    char b[80];
    va_list va;
    va_start(va, f);
    vsnprintf(b, sizeof(b), f, va);
    va_end(va);
    return tx(x, yb, p, c, b);
}

static int tx_d(int xd, int yb, const police_t *p, couleur_t c, const char *t)
{
    int w = d_largeur(p, t);
    tx(xd - w, yb, p, c, t);
    return w;
}

static void tx_c(int x, int yb, int l, const police_t *p, couleur_t c, const char *t)
{
    tx(x + (l - d_largeur(p, t)) / 2, yb, p, c, t);
}

// Au plus l pixels de large (coupé) ; rend la largeur dessinée.
static int tx_l(int x, int yb, int l, const police_t *p, couleur_t c, const char *t)
{
    d_texte_l(x, yb - p->ascendante, l, p, c, t);
    int w = d_largeur(p, t);
    return w < l ? w : l;
}

// La ligne de base d'un texte centré dans une boîte de hauteur h (comme une
// ligne de hauteur 1 en CSS ; l'ascendante de ces polices est leur taille).
static int base_centree(int y, int h, const police_t *p)
{
    int a = p->ascendante;
    return y + ((h - a) * 500 + a * 864 + 500) / 1000;
}

// Le panneau sous les éléments qu'on dessine (actif faux : le fond de
// l'écran). Un élément redessiné seul efface son rectangle, puis y remet la
// part du panneau qui est dessous : dessiné par morceaux ou en entier,
// l'écran est le même.
static struct
{
    bool actif;
    int16_t x, y, l, h;
    uint8_t r;
    couleur_t fond, relief;
} support;

static void support_debut(int x, int y, int l, int h, int r, couleur_t fond, couleur_t relief)
{
    support.actif = true;
    support.x = (int16_t)x;
    support.y = (int16_t)y;
    support.l = (int16_t)l;
    support.h = (int16_t)h;
    support.r = (uint8_t)r;
    support.fond = fond;
    support.relief = relief;
}

static void support_fin(void)
{
    support.actif = false;
}

// Efface un rectangle (le fond, puis le panneau qui le porte) et y découpe
// le dessin. d_clip_tout() après.
static void sous(int x, int y, int l, int h)
{
    d_clip_tout();
    d_rect(x, y, l, h, d_fond());
    d_clip(x, y, l, h);
    if (support.actif)
        d_panneau(support.x, support.y, support.l, support.h, support.r, support.fond, support.relief);
}

// Une touche en relief : la face, et une ombre plus sombre sur les ho
// pixels du bas (dans la découpe en cours).
static void touche_relief(int x, int y, int l, int h, int r, couleur_t face, couleur_t ombre, int ho)
{
    decoupe_t d = d_clip_lire();
    d_clip_et(x, y, l, h - ho);
    d_arrondi(x, y, l, h, r, face);
    d_clip_remettre(d);
    d_clip_et(x, y + h - ho, l, ho);
    d_arrondi(x, y, l, h, r, ombre);
    d_clip_remettre(d);
}

// Un interrupteur de 18 × 10.
static void interrupteur(int x, int y, bool allume, couleur_t c)
{
    d_arrondi(x, y, 18, 10, 5, allume ? c : C_CREUX);
    d_arrondi(x + (allume ? 9 : 1), y + 1, 8, 8, 4, allume ? C_TEXTE : C_SECOND);
}

// Un titre de groupe en capitales (« PAS 1 sur Am »), suivi de morceaux en
// petit, et prolongé d'un filet jusqu'au bout de sa largeur.
typedef struct
{
    const char *t;
    couleur_t c;
    int8_t marge;
} morceau_t;

static void entete(int cle_decor, int x, int yb, int l, const char *caps, const morceau_t *m, int n)
{
    uint32_t s = sig(sig(sig(x, yb), l), n);
    s = sig_texte(s, caps);
    for (int i = 0; i < n; i++)
        s = sig(sig(sig_texte(s, m[i].t), m[i].c), m[i].marge);
    if (!zone(cle(W_DECOR, cle_decor), s))
        return;
    sous(x, yb - 9, l, 12);
    int xx = x + tx(x, yb, &POLICE_CAPITALE, C_TEXTE, caps);
    for (int i = 0; i < n; i++)
        xx += m[i].marge + tx(xx + m[i].marge, yb, &POLICE_PETITE, m[i].c, m[i].t);
    if (x + l - 4 > xx + 5)
        d_rect(xx + 5, yb - 6, x + l - 4 - xx - 5, 1, C_RELEVE);
    d_clip_tout();
}

// Panneaux de réglages : des colonnes, chacune un champ (une case qui se
// dessine seule) avec son nom, sa valeur forte et son unité, une jauge fine
// (en segments pour un choix court, depuis le centre pour un réglage
// bipolaire). Au curseur : un contour blanc.
enum
{
    R_CENTRE = 1,       // nom et valeur centrés
    R_SANS_FILET = 2,   // pas de filet entre les colonnes
    R_SANS_NOM = 4,     // la valeur seule, plus haut (Réglages › Pistes)
    R_ADRESSE = 8,      // l'adresse du Mac : des points entre les colonnes
    R_HAUT = 16,        // un panneau haut (Compo, 38 ou 42) : le nom en haut, la valeur et la jauge en bas
    R_TITRE = 32,       // (avec R_HAUT) la valeur en titre (16) plutôt qu'en fort (12)
};

// « 3 pas » : la valeur « 3 », et rend l'unité « pas ». Seulement pour un
// texte qui commence par un nombre (« Par piste » reste entier).
static const char *separer_unite(char *t)
{
    bool nombre = (t[0] >= '0' && t[0] <= '9') || ((t[0] == '+' || t[0] == '-') && t[1] >= '0' && t[1] <= '9');
    char *e = nombre ? strchr(t, ' ') : NULL;
    if (!e)
        return "";
    *e = 0;
    return e + 1;
}

static void jauge(int x, int y, int l, int v, int mn, int mx, int o, couleur_t c)
{
    int n = mx - mn + 1;
    if (n <= 8)
    {
        for (int i = 0; i < n; i++)
        {
            int xa = x + i * (l + 2) / n, xb = x + (i + 1) * (l + 2) / n - 2;
            d_arrondi(xa, y, xb - xa, 2, 1, mn + i == v ? c : C_CREUX);
        }
        return;
    }
    d_arrondi(x, y, l, 2, 1, C_CREUX);
    int pv = (v - mn) * l / (mx - mn), po = (o - mn) * l / (mx - mn);
    if (pv != po)
        d_rect(x + (pv < po ? pv : po), y, abs(pv - po), 2, c);
    if (o != mn)
        d_rect(x + (o - mn) * (l - 1) / (mx - mn), y - 1, 1, 4, C_SECOND);
    d_rect(x + (v - mn) * (l - 1) / (mx - mn), y - 1, 1, 4, C_BLANC);
}

static void colonne(int id, int cx, int y, int cw, int h, int options, bool filet, couleur_t c)
{
    ajouter(W_CHAMP, id, cx, y, cw, h);
    bool f = focus(W_CHAMP, id);
    int mn, mx, g;
    bornes(id, &mn, &mx, &g);
    bool actif = mx > mn;
    int v = champ_lire(id);
    int o = champ_origine(id, mn);
    const char *nom = (options & R_SANS_NOM) ? "" : champ_nom(id);
    // Ce qui se lit sans se régler, ou n'a qu'un choix : le sample et ce qu'il est
    if (id == F_SAMPLE || ((id == F_ZONES || id == F_BOUCLE) && sample_vu()->etat == SAMPLE_PRET))
        actif = true;
    // Le texte d'une valeur ne dépend que d'elle, de la piste et du fût (et
    // de son son) : il n'est écrit (sprintf, flottants) que pour redessiner.
    uint32_t s = sig(sig(sig(sig(sig(sig(sig(id, v), f), actif), c), filet), mn), mx);
    s = sig(sig(sig(sig(sig(sig(sig(s, o), cx), cw), y), h), options), support.actif ? support.fond : 0);
    s = sig(sig(sig(s, U.piste), U.fut), P->batterie.modele[U.fut]);
    s = sig_texte(s, nom);
    if (id == F_SAMPLE)
    {
        const char *lui = nom_son_de(piste_son());
        s = sig_texte(s, lui ? lui : "");
    }
    // Un réglage que ce son n'entend pas (l'indice de FM hors de la FM…) : il se
    // règle, mais en gris.
    const bool vain = id >= F_PARAM && id < F_PARAM + NB_PARAMS && sans_effet(id - F_PARAM);
    s = sig(s, vain);
    if (lot_du_champ(id) >= 0)
        s = sig(s, lot_sig(id));
    if (!zone(cle(W_CHAMP, id), s))
        return;
    char t[24];
    if (actif)
        champ_texte(id, v, t);
    else
        strcpy(t, "—");

    sous(cx, y, cw, h);
    if (f)
    {
        d_arrondi(cx + 1, y + 1, cw - 2, h - 2, 3, C_RELEVE);
        d_cadre(cx + 1, y + 1, cw - 2, h - 2, 3, C_BLANC);
    }
    else if (filet)
    {
        if (options & R_HAUT)
            d_rect(cx, y + 8, 1, h - 16, C_RELEVE);
        else if (h < 26)
            d_rect(cx, y + 5, 1, 13, C_RELEVE);
        else
            d_rect(cx, y + 7, 1, h - 14, C_RELEVE);
    }
    bool centre = options & R_CENTRE, haut = options & R_HAUT;
    int lt = cw - 12, yn = haut ? y + 13 : y + 10, yv = haut ? y + h - 11 : y + 22, yj = haut ? y + h - 7 : y + 25;
    const police_t *pv = (options & R_TITRE) ? &POLICE_TITRE : &POLICE_FORTE;
    if (nom[0])
    {
        couleur_t cn = f ? C_TEXTE : C_LEGENDE;
        if (centre)
            tx_c(cx, yn, cw, &POLICE_PETITE, cn, nom);
        else
            tx_l(cx + 6, yn, haut ? cw - 8 : lt, &POLICE_PETITE, cn, nom);
    }
    else if (options & R_SANS_NOM)
    {
        yv = y + (h * 3 + 2) / 5;       // 17 sur 29 pixels, 14 sur 23
        yj = yv + (h < 26 ? 4 : 5);
    }
    if (options & R_ADRESSE)
    {
        // Les points de l'adresse et les deux-points du port tombent sur le
        // bord de deux colonnes : chacune en dessine sa part.
        // L'adresse du chef (Réglages › Ensemble) : des points, sans port.
        bool ip = (id > F_IP0 && id <= F_IP3) || (id > F_CHEF0 && id <= F_CHEF3);
        const char *gauche = id == F_PORT ? ":" : (ip ? "." : NULL);
        const char *droite = id == F_IP3 ? ":" : ((id >= F_IP0 && id < F_IP3) || (id >= F_CHEF0 && id < F_CHEF3) ? "." : NULL);
        if (gauche)
            tx_c(cx - 3, y + 24, 6, &POLICE_FORTE, C_LEGENDE, gauche);
        if (droite)
            tx_c(cx + cw - 3, y + 24, 6, &POLICE_FORTE, C_LEGENDE, droite);
    }
    if (!actif)
    {
        tx(cx + 6, yv, pv, C_ETEINT, t);
        d_clip_tout();
        return;
    }
    const char *u = separer_unite(t);
    int lu = u[0] ? 2 + d_largeur(&POLICE_PETITE, u) : 0;
    const police_t *p = pv;
    if (d_largeur(p, t) + lu > lt)
        p = &POLICE_FORTE;
    if (d_largeur(p, t) + lu > lt)
        p = &POLICE_TEXTE;
    if (d_largeur(p, t) + lu > lt)
        p = &POLICE_PETITE;
    int xv = centre ? cx + (cw - d_largeur(p, t) - lu) / 2 : cx + 6;
    int w = tx_l(xv, yv, lt, p, vain ? C_LEGENDE : C_TEXTE, t);
    if (u[0])
        tx(xv + w + 2, yv, &POLICE_PETITE, vain ? C_LEGENDE : C_SECOND, u);
    if (vain)
        c = C_LEGENDE;
    if (id == F_ZONES)
        jauge(cx + 6, yj, lt, v, 1, v, 1, c);
    else if (id == F_BOUCLE)
        jauge(cx + 6, yj, lt, v ? 127 : 0, 0, 127, 0, c);
    else if (id == F_SAMPLE && v < 0 && mx > 7)
        d_arrondi(cx + 6, yj, lt, 2, 1, C_CREUX);       // il n'est pas dans la liste
    else
        jauge(cx + 6, yj, lt, v, mn, mx, o, c);
    d_clip_tout();
}

// Un panneau de n colonnes (largeurs données, ou égales, le reste aux
// dernières) ; elles commencent en x0 (x, sauf une étiquette avant).
static void rack_x(int x, int y, int l, int h, couleur_t fond, int options, couleur_t c, const int *ids, int n,
                   const uint8_t *largeurs, int x0)
{
    support_debut(x, y, l, h, 4, fond ? fond : C_PANNEAU, C_RELEVE);
    int foc = -1;
    for (int i = 0; i < n; i++)
        if (focus(W_CHAMP, ids[i]))
            foc = i;
    int place = x + l - x0, base = place / n, plus = place - base * n, cx = x0;
    for (int i = 0; i < n; i++)
    {
        int cw = largeurs ? largeurs[i] : base + (i >= n - plus ? 1 : 0);
        bool filet = i > 0 && i != foc && i - 1 != foc && !(options & R_SANS_FILET);
        colonne(ids[i], cx, y, cw, h, options, filet, c);
        cx += cw;
    }
    support_fin();
}

static void rack(int x, int y, int l, const int *ids, int n)
{
    rack_x(x, y, l, 30, 0, 0, couleur_champs(), ids, n, NULL, x);
}

// Un panneau de réglages de Compo, plus haut (38 ou 42) : le nom en haut,
// la valeur plus bas, en titre (R_TITRE) ou en fort, la jauge dessous.
static void panneau_reglages(int x, int y, int l, int h, const int *ids, int n, int options, const uint8_t *largeurs)
{
    rack_x(x, y, l, h, 0, R_HAUT | options, couleur_champs(), ids, n, largeurs, x);
}

// Boutons : primaire (l'accent), second (relevé), fantôme, danger, allumé.
static void bouton_p(int id, int x, int y, int l, int h, int icone, const char *texte, int style,
                     const police_t *pol, int r)
{
    ajouter(W_BOUTON, id, x, y, l, h);
    bool f = focus(W_BOUTON, id);
    uint32_t s = sig(sig(sig(sig(sig(id, f), style), icone), r), pol->ascendante);
    s = sig(sig(sig(sig(s, x), y), l), h);
    s = sig(s, support.actif ? support.fond : 0);
    s = sig_texte(s, texte ? texte : "");
    if (!zone(cle(W_BOUTON, id), s))
        return;
    couleur_t fond = 0, encre = C_TEXTE, haut = 0;
    switch (style)
    {
        case STYLE_PLEIN: fond = C_ACCENT; encre = C_FACADE; break;
        case STYLE_ALLUME: fond = melange(C_CASE, C_ACCENT, 5); encre = C_ACCENT; break;
        case STYLE_DISCRET: encre = C_SECOND; break;
        case STYLE_DANGER: fond = C_CASE; encre = C_ALERTE; haut = C_GRIS6; break;
        case STYLE_ATTENTE: fond = melange(C_CASE, C_ATTENTE, 2); encre = C_ATTENTE; haut = C_GRIS7; break;
        default: fond = C_RELEVE; haut = C_GRIS7; break;
    }
    sous(x, y, l, h);
    if (fond)
        d_panneau(x, y, l, h, r, fond, haut);
    if (f)
        d_cadre(x, y, l, h, r, C_BLANC);
    int li = icone >= 0 ? ICONES[icone].l : 0;
    int lt = texte ? d_largeur(pol, texte) : 0;
    int total = lt + li + (lt && li ? 5 : 0);
    int x0 = x + (l - total) / 2;
    if (icone >= 0)
        d_icone(x0, y + (h - ICONES[icone].h) / 2, icone, encre);
    if (texte)
        tx(x0 + li + (li ? 5 : 0), base_centree(y, h, pol), pol, encre, texte);
    d_clip_tout();
}

static void bouton(int id, int x, int y, int l, int h, int icone, const char *texte, int style)
{
    bouton_p(id, x, y, l, h, icone, texte, style, &POLICE_TEXTE, 4);
}

// Un réglage oui/non en panneau : son nom et un interrupteur.
static void bascule(int id, int x, int y, int l, int h, const char *texte, bool allume)
{
    ajouter(W_BOUTON, id, x, y, l, h);
    bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig_texte(sig(sig(id, f), allume), texte)))
        return;
    sous(x, y, l, h);
    d_panneau(x, y, l, h, 4, C_PANNEAU, C_RELEVE);
    if (f)
        d_cadre(x, y, l, h, 4, C_BLANC);
    tx(x + 6, base_centree(y, h, &POLICE_PETITE), &POLICE_PETITE, C_TEXTE, texte);
    interrupteur(x + l - 24, y + (h - 10) / 2, allume, C_ACCENT);
    d_clip_tout();
}

// Un choix en segments (Pas | Piste, les fûts) : le segment choisi en relief,
// un contour blanc au curseur (ou de la couleur d'attente).
static void fond_segment(int x, int y, int l, int h, bool choisi, couleur_t cadre)
{
    if (choisi)
    {
        d_arrondi(x + 1, y + 1, l - 2, h - 2, 4, C_RELEVE);
        d_rect(x + 5, y + 1, l - 10, 1, C_CREUX);
    }
    if (cadre)
        d_cadre(x + 1, y + 1, l - 2, h - 2, 4, cadre);
}
