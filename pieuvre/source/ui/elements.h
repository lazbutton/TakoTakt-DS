// TakoTakt avec la pieuvre. LES ÉLÉMENTS COMMUNS À TOUTES LES PAGES : ce qui se touche, et sait si la croix est dessus. Chacun
// s'ajoute à la page (`ajouter`), se redessine seul quand sa signature change (`zone`), et s'écrit avec les outils (outils.h).
//
//   En JavaScript (pages.js)                                   En C
//   reglage(X, x, y, l, h, r, { teinte })                      panneau_reglages(x, y, l, h, ids, n, 0, NULL) : une rangée de cases,
//                                                              d'après leurs champs (champs.h dit leur nom, leur valeur, leurs bornes)
//   … { petit: true }                                          rack(x, y, l, ids, n), ou toute hauteur sous 36
//   … { nom: '' }                                              l'option R_SANS_NOM de rack_x
//   … { vain }                                                 tout seul : sans_effet() (page_son.h)
//   un mot, une icône qu'on touche (X.cible)                   bouton(id, x, y, l, h, icone, "Effacer", STYLE_NORMAL)
//   aDroite(E, …) et sa cible                                  bouton_droite(id, x, y, l, h, 248, ICONE_CORBEILLE, "Effacer")
//   interrupteur(X, x, y, …) et son mot                        bascule(id, x, y, l, h, "Wi-Fi fixe", allume)
//   choix(E, …) et sa cible                                    segment(genre, id, x, y, l, h, nom, &(segment_t){ .choisi = …, .teinte = … })
//   lib(E, 6, y, 'CLOCK', { n: FAIBLE })                       entete(n, x, y + 8, l, "HORLOGE", NULL, 0)
//   cadre(E, …)                                                rien à faire : l'élément où est la croix a le sien
//
// Les textes sont ceux du code, en français ; ils passent par la table (textes.h) au moment d'être écrits.
//
// En fin de fichier, « Pour les pages d'avant leur fiche » : l'ancien dessin (dessin.h). Une page refaite n'en appelle rien.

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
POUR_LES_FICHES static int base_centree(int y, int h, const police_t *p)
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
POUR_LES_FICHES static void touche_relief(int x, int y, int l, int h, int r, couleur_t face, couleur_t ombre, int ho)
{
    decoupe_t d = d_clip_lire();
    d_clip_et(x, y, l, h - ho);
    d_arrondi(x, y, l, h, r, face);
    d_clip_remettre(d);
    d_clip_et(x, y + h - ho, l, ho);
    d_arrondi(x, y, l, h, r, ombre);
    d_clip_remettre(d);
}

// Un titre de groupe (« PAS 1 sur Am »), suivi de morceaux plus clairs. yb : sa ligne de base.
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
        s = sig(sig_texte(s, m[i].t), m[i].marge);
    if (!zone(cle(W_DECOR, cle_decor), s))
        return;
    const vue_t V = place_neuve(BAS, x, yb - 9, l, 12);
    int xx = PX(x + 2) + lib(&V, PX(x + 2), PX(yb - 8), dire(caps), FAIBLE, GAUCHE);
    for (int i = 0; i < n; i++)
        xx += PX(m[i].marge + 2) + lib(&V, xx + PX(m[i].marge + 2), PX(yb - 8), dire(m[i].t), GRIS_MOT, GAUCHE);
}

// Les cases de réglage : un nom, une valeur, une jauge (en segments pour un choix court, depuis le centre pour un réglage bipolaire).
enum
{
    R_CENTRE = 1, R_SANS_FILET = 2,     // sans objet au trait : tout est centré, rien n'a de filet
    R_SANS_NOM = 4,     // la valeur seule (Réglages › Pistes)
    R_ADRESSE = 8,      // une adresse : des points entre les cases
    R_HAUT = 16, R_TITRE = 32,          // la hauteur le dit
};

// Un choix parmi des noms (une case par choix sous la valeur), pas un nombre.
static bool est_un_choix(int id)
{
    if (id >= F_PARAM && id < F_PARAM + NB_PARAMS)
        return PARAMS[id - F_PARAM].max <= 5 && id - F_PARAM != P_UNISSON;
    switch (champ_genre(id))
    {
        case F_PAS_DUREE: return batterie_choisie();
        case F_MODE: return U.piste == PISTE_ARPEGE;
        case F_PAS_VAL: return U.piste == PISTE_BASSE;
        case F_SORTIE: case F_MUET: case F_HORLOGE: case F_ENVOI: case F_JACK: case F_SOLO: case F_PROC: case F_VOICING: case F_DEPART: return true;
        default: return lot_du_champ(id) >= 0;
    }
}

// Un texte au plus grand qui tienne dans l pixels : les noms, les libellés, puis coupé. Rend la taille prise.
static int tenir(char *t, int taille, int l)
{
    if (largeur_mot(MOT_10, t) <= PX(l))
        return MOT_10;
    for (int n = NOM_MAX; n > 1 && largeur_mot(MOT_7, t) > PX(l); n--)
        court(t, taille, t, n);
    return MOT_7;
}

static bool sans_effet(int id);

static void case_reglage(int id, int x, int y, int l, int h, int options, couleur_t c)
{
    ajouter(W_CHAMP, id, x, y, l, h);
    const bool f = focus(W_CHAMP, id), petit = h < 36;
    int mn, mx, g;
    bornes(id, &mn, &mx, &g);
    bool actif = mx > mn;
    const int v = champ_lire(id), o = champ_origine(id, mn);
    const char *nom = (options & R_SANS_NOM) ? "" : champ_dit(id);
    // Ce qui se lit sans se régler, ou n'a qu'un choix : le sample et ce qu'il est
    const bool lu = id == F_SAMPLE || ((id == F_ZONES || id == F_BOUCLE) && sample_vu()->etat == SAMPLE_PRET);
    actif |= lu;
    // Le texte d'une valeur ne dépend que d'elle, de la piste et du fût (et de son son) : il n'est écrit (sprintf, flottants) que
    // pour redessiner.
    uint32_t s = sig(sig(sig(sig(sig(sig(id, v), f), actif), c), mn), mx);
    s = sig(sig(sig(sig(sig(sig(s, o), x), l), y), h), options);
    s = sig(sig(sig(s, U.piste), U.fut), P->batterie.modele[U.fut]);
    s = sig_texte(s, nom);
    if (id == F_SAMPLE)
    {
        const char *lui = nom_son_de(piste_son());
        s = sig_texte(s, lui ? lui : "");
    }
    // Un réglage que ce son n'entend pas (l'indice de FM hors de la FM…) : il se règle, mais en gris.
    const bool vain = id >= F_PARAM && id < F_PARAM + NB_PARAMS && sans_effet(id - F_PARAM);
    s = sig(s, vain);
    if (lot_du_champ(id) >= 0)
        s = sig(s, lot_sig(id));
    if (!zone(cle(W_CHAMP, id), s))
        return;

    // (Le cadre monte d'un pixel au-dessus de la case.)
    const vue_t V = place_neuve(BAS, x, y - 1, l, h + 1);
    if (f)
        croix_cadre(&V, x + 1, y - 1, l - 2, petit ? h : h + 1);
    const int cx = PX(x) + PX(l) / 2, encre = vain ? FAIBLE : BLANC;
    if (nom[0])
        lib(&V, cx, PX(y + 3), nom, f ? BLANC : GRIS_MOT, MILIEU);
    char t[NOM_MAX + 8] = "-";
    if (actif)
        champ_valeur(id, v, t, sizeof(t));
    if (!petit && largeur_mot(FIN_18, t) <= PX(l - 10))
        mot(&V, FIN_18, cx, PX(y + h - 27), t, encre, MILIEU);
    else
    {
        // (en petit, un mot peut venir un peu plus près des bords : SQUARE tient dans une case de 50)
        const bool ample = largeur_mot(MOT_10, t) <= PX(l - 10);
        if (!ample)
            tenir(t, sizeof(t), l - 6);
        const int taille = ample ? MOT_10 : MOT_7;
        mot(&V, taille, cx, PX(y + (petit ? (nom[0] ? 13 : 5) : h - 22) + (taille == MOT_7)), t, encre, MILIEU);
    }
    if (options & R_ADRESSE)
    {   // l'adresse du Mac, ou celle du chef : un point entre deux nombres
        if ((id >= F_IP0 && id < F_IP3) || (id >= F_CHEF0 && id < F_CHEF3))
            point_gris(&V, PX(x + l - 1), PX(y + h - 10), GRIS_MOT, PART(0.8));
    }
    if (!actif || (lu && id != F_SAMPLE))
        return;                 // rien à choisir : pas de jauge
    const int d = l < 56 ? 6 : 9, a = PX(x + d), b = PX(x + l - d), yj = PX(y + h - 3), teinte = vain ? ENCRE : c & 7;
    if (mx - mn < 6 && est_un_choix(id))
        jauge_choix(&V, a, b, yj, mx - mn + 1, v - mn, encre, teinte);
    else if (mx > mn)
        jauge_fine(&V, a, b, yj, borne((v - mn) * 256 / (mx - mn), 0, 256), (o - mn) * 256 / (mx - mn), encre, teinte);
}

// Une rangée de n cases (largeurs données, ou égales, le reste aux dernières) ; elles commencent en x0 (x, sauf une étiquette avant).
// `c` : la couleur des jauges.
static void rack_x(int x, int y, int l, int h, couleur_t fond, int options, couleur_t c, const int *ids, int n,
                   const uint8_t *largeurs, int x0)
{
    (void)fond;
    int place = x + l - x0, base = place / n, plus = place - base * n, cx = x0;
    for (int i = 0; i < n; i++)
    {
        int cw = largeurs ? largeurs[i] : base + (i >= n - plus ? 1 : 0);
        case_reglage(ids[i], cx, y, cw, h, options, c);
        cx += cw;
    }
}

static void rack(int x, int y, int l, const int *ids, int n)
{
    rack_x(x, y, l, 30, 0, 0, couleur_champs(), ids, n, NULL, x);
}

static void panneau_reglages(int x, int y, int l, int h, const int *ids, int n, int options, const uint8_t *largeurs)
{
    rack_x(x, y, l, h, 0, options, couleur_champs(), ids, n, largeurs, x);
}

// Une icône d'images.h, au trait ; (cx, cy) : son milieu. Rend sa largeur. Celles qui n'ont pas encore leur trait gardent leur image.
static int icone_large(int icone)
{
    switch (icone)
    {
        case ICONE_GAUCHE: case ICONE_DROITE: return 6;
        case ICONE_HAUT_10: case ICONE_BAS_10: case ICONE_HAUT: case ICONE_BAS: return 8;
        case ICONE_PLUS: case ICONE_MOINS: case ICONE_ROND: case ICONE_MIDI: return 10;
        case ICONE_CORBEILLE: case ICONE_CORBEILLE_12: case ICONE_SUITE: case ICONE_WIFI: return 12;
        default: return icone >= 0 && icone < NB_ICONES ? ICONES[icone].l : 0;
    }
}

static void icone_trait(const vue_t *V, int icone, int cx, int cy, int gris)
{
    const int X = PX(cx), Y = PX(cy);
    switch (icone)
    {
        case ICONE_GAUCHE: chevron(V, X, Y, -1, gris); break;
        case ICONE_DROITE: chevron(V, X, Y, 1, gris); break;
        case ICONE_HAUT_10: case ICONE_HAUT: chevron_debout(V, X, Y, -1, gris); break;
        case ICONE_BAS_10: case ICONE_BAS: chevron_debout(V, X, Y, 1, gris); break;
        case ICONE_PLUS: signe_plus(V, X, Y, gris); break;
        case ICONE_MOINS: signe_moins(V, X, Y, gris); break;
        case ICONE_ROND: anneau(V, X, Y, PX(4.5), gris); point_gris(V, X, Y, gris, 256); break;
        case ICONE_MIDI: anneau(V, X, Y, PX(5), gris); break;
        case ICONE_CORBEILLE: case ICONE_CORBEILLE_12: corbeille(V, X, Y, gris); break;
        case ICONE_SUITE: points_suite(V, X, Y, gris); break;
        case ICONE_WIFI: ondes_petites(V, X, Y + PX(4), gris); break;
        default:
            if (icone >= 0 && icone < NB_ICONES)
                d_icone(cx - ICONES[icone].l / 2, cy - ICONES[icone].h / 2, icone, OCTET(gris >> 3, V->teinte));
            break;
    }
}

// Un bouton calé à droite : son mot finit en xd, son icône juste avant (aDroite, maquette/pages.js).
static void bouton_droite(int id, int x, int y, int l, int h, int xd, int icone, const char *texte)
{
    ajouter(W_BOUTON, id, x, y, l, h);
    const bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig_texte(sig(sig(sig(sig(sig(sig(id, f), icone), x), y), l), h), texte)))
        return;
    const vue_t V = place_neuve(BAS, x, y, l, h);
    if (f)
        croix_cadre(&V, x, y, l, h);
    const int w = lib(&V, PX(xd), PX(y + h / 2 - 6), dire(texte), CLAIR, DROITE);
    icone_trait(&V, icone, xd - w / PX(1) - 12, y + h / 2 - 2, CLAIR);
}

// Un bouton est son mot ou son icône, rien autour. STYLE_PLEIN : ce qu'on vient faire ici, en grand ; STYLE_ALLUME : un trait dessous ;
// STYLE_ATTENTE : ambre, en tirets.
static void bouton_p(int id, int x, int y, int l, int h, int icone, const char *texte, int style, const police_t *pol, int r)
{
    (void)pol;
    (void)r;
    ajouter(W_BOUTON, id, x, y, l, h);
    bool f = focus(W_BOUTON, id);
    uint32_t s = sig(sig(sig(id, f), style), icone);
    s = sig(sig(sig(sig(s, x), y), l), h);
    if (!zone(cle(W_BOUTON, id), sig_texte(s, texte ? texte : "")))
        return;
    vue_t V = place_neuve(BAS, x, y, l, h);
    if (f)
        croix_cadre(&V, x, y, l, h);
    if (style == STYLE_ATTENTE)
        V.teinte = AMBRE;
    const int gris = style == STYLE_PLEIN || style == STYLE_ALLUME || style == STYLE_ATTENTE ? BLANC : CLAIR;
    const int li = icone >= 0 ? icone_large(icone) : 0, reste = l - 6 - (li ? li + 5 : 0);
    char t[40];
    dire_tout(t, sizeof(t), texte ? texte : "");
    int taille = tenir(t, sizeof(t), reste);
    if (style != STYLE_PLEIN)
        taille = MOT_7;
    const int lt = t[0] ? largeur_mot(taille, t) : 0, total = lt + PX(li + (li && lt ? 5 : 0)), x0 = PX(x) + (PX(l) - total) / 2;
    if (icone >= 0)
        icone_trait(&V, icone, (x0 + PX(li) / 2) / PX(1), y + h / 2, gris);
    const int haut = taille == MOT_7 ? 8 : 10, yt = y + (h - haut) / 2, xt = x0 + PX(li && lt ? li + 5 : 0);
    if (t[0])
        mot(&V, taille, xt, PX(yt), t, gris, GAUCHE);
    if (style == STYLE_ALLUME || style == STYLE_ATTENTE)
    {
        const int bas = PX(mini(yt + haut + 3, y + h - 2));
        if (style == STYLE_ATTENTE)
            dessous_attend(&V, x0, x0 + total, bas);
        else
            dessous(&V, x0, x0 + total, bas, BLANC);
    }
}

static void bouton(int id, int x, int y, int l, int h, int icone, const char *texte, int style)
{
    bouton_p(id, x, y, l, h, icone, texte, style, &POLICE_TEXTE, 4);
}

// Un réglage oui/non : son nom et un interrupteur.
static void bascule(int id, int x, int y, int l, int h, const char *texte, bool allume)
{
    ajouter(W_BOUTON, id, x, y, l, h);
    bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig_texte(sig(sig(sig(sig(id, f), allume), x), l), texte)))
        return;
    const vue_t V = place_neuve(BAS, x, y, l, h);
    if (f)
        croix_cadre(&V, x, y, l, h);
    lib(&V, PX(x + 6), PX(y + (h - 8) / 2), dire(texte), allume ? BLANC : GRIS_MOT, GAUCHE);
    curseur(&V, x + l - 30, y + (h - 12) / 2, allume);
}

// Un choix parmi des voisins : une piste, une section, un fût, un onglet de la page Son. Le choisi est blanc et souligné de sa teinte ;
// coupé, il est barré ; ce qui attend la mesure a un tiret d'ambre dessous. `point` : celui d'un voisin qui a quelque chose à dire.
typedef struct
{
    bool choisi, coupe, attend;
    int teinte;
    int dy;                     // le mot, de combien plus bas
    int point;                  // 0 : rien ; sinon la grosseur du point sous lui, de sa teinte (256 : un grain)
} segment_t;

static void segment(int genre, int id, int x, int y, int l, int h, const char *nom, const segment_t *q)
{
    ajouter(genre, id, x, y, l, h);
    const bool f = focus(genre, id);
    uint32_t s = sig(sig(sig(sig(sig(sig(id, f), q->choisi), q->coupe), q->attend), q->teinte), q->point);
    if (!zone(cle(genre, id), sig_texte(sig(sig(sig(sig(s, x), y), l), h), nom)))
        return;
    // (Un rail se touche jusqu'à 25, mais laisse cette rangée au cadre de la case du dessous.)
    const int hd = y ? h : h - 1;
    const vue_t V = place_neuve(BAS, x, y, l, hd);
    const int cx = PX(x) + PX(l) / 2, yt = y + h / 2 - 6 + q->dy;
    if (f)
        croix_cadre(&V, x, y, l, hd);
    const int w = choix(&V, MOT_7, cx, PX(yt), nom, q->choisi && !q->attend, q->coupe, q->teinte);
    if (q->attend)
        dessous_attend(&V, cx - w / 2, cx + w / 2, PX(yt + 11.5));
    else if (!q->choisi && q->point)
    {
        const vue_t T = vue_teinte(&V, q->coupe ? ENCRE : q->teinte);
        point_gris(&T, cx, PX(yt + 11.5), q->coupe ? FAIBLE : CLAIR, q->point);
    }
}

// --- Pour les pages d'avant leur fiche ----------------------------------------------------------------------------------------------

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
