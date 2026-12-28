// TakoTakt DS : Live › Gestes : le nuage au doigt, le gel, le bégaiement (fiche E12 de PLAN-SAMPLER.md).
//
// C'est un fragment de ui.c, qui l'inclut juste avant ui_tache : tout ce que
// ui.c définit plus haut se voit d'ici (U, P, C, case_reglage par panneau_reglages,
// rack et rack_x, bouton, bouton_p, bascule, entete, zone, sous, tx…, message,
// appuyer, changer_page, ouvrir_clavier, est_miroir, sample_vu, donner_son…).
// ui.c n'appelle d'ici que les fonctions ci-dessous, déclarées dans son bloc
// « Les lots du sampler » : leurs signatures ne changent pas, et aucune ne
// manque (une fonction sans objet reste vide). Tout le reste est à toi :
// tes états (un « static struct » ici, pas dans U), tes fonctions.
//
// Ce qui t'est réservé (ui_ids.h) :
//   champs   F_NUAGE à F_NUAGE + 7
//   boutons  B_NUAGE à B_NUAGE + 7
//   décors   DECOR_LOT(LOT_NUAGE, 0 à 49)
//   la vue   VUE_NUAGE (8) octets
//   le carré W_XY2 (ajouter(W_XY2, 0, x, y, l, h)) ; les gestes GESTE_GEL et GESTE_BEGAIEMENT (W_GESTE)
//
// Ce que tout fragment fournit (nuage_…) :
//   nuage_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   nuage_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   nuage_lire(id)         sa valeur.
//   nuage_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   nuage_nom(id)          son nom, au-dessus de la valeur.
//   nuage_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   nuage_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   nuage_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   nuage_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   nuage_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   nuage_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   nuage_vue_ecrire(v), nuage_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_NUAGE, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_nuage de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_nuage_live.h.
//
// Ta place : Live › Gestes. Sans toi, la page d'avant : le filtre (152 × 116), trois gestes en colonne, les quatre
// pistes visées dessous. Quand ton carré est là (nuage_la), elle se serre : deux carrés de 122 × 78 côte à côte (le
// filtre à gauche, le nuage à droite), les cinq gestes en une rangée de cases de 48 × 36 (Break, Roul., Écho, puis
// les tiens), les pistes visées (U.cibles) à leur place. pave_xy et geste_pad de ui.c suivent ces places et se
// dessinent serrés d'eux-mêmes ; elles sont écrites ci-dessous, à toi de les changer si tu veux une autre page.
//   nuage_la()             ton carré et tes deux gestes sont-ils là ? (Une machine forte ; chez un miroir, ce que
//                          dit le chef.) Tout le reste en découle.
//   nuage_place_xy(n)      la place du carré n : 0 le filtre, 1 le nuage.
//   nuage_place_geste(g)   la place du geste g, de GESTE_BREAK à GESTE_BEGAIEMENT.
//   nuage_dessiner()       à la fin de page_gestes : ton carré (ajouter(W_XY2, 0, …) à nuage_place_xy(1)) et tes
//                          deux gestes (ajouter(W_GESTE, GESTE_GEL, …) à nuage_place_geste(GESTE_GEL), de même
//                          GESTE_BEGAIEMENT), que tu dessines (geste_pad ne connaît que les trois d'avant). Un
//                          geste tenu : U.geste[g], que ui.c tient à jour et met dans la vue.
//   nuage_toucher(px, py)  le stylet sur ton carré : posé, puis à chaque image tant qu'il y reste. Levé :
//                          nuage_lacher.
//   nuage_geste(g, tenu)   GESTE_GEL ou GESTE_BEGAIEMENT vient d'être tenu ou lâché (au doigt : Y, X et B sont
//                          pris).
// Ce que tu appliques au synthé à chaque image (comme appliquer_gestes) : dans nuage_tache(TACHE_FIN).

// Ce que c'est devenu (E12).
//
// Le carré mène le nuage des pistes visées (celles du filtre) : de gauche à droite
// la place dans le son, de bas en haut la taille des grains ; le doigt posé gèle, levé
// le nuage reprend d'où il était. Une table d'ondes n'en suit que la place (son cycle).
// Gel tient le nuage où il est ; Bégaiement répète ce qui vient de sortir (seq_begayer).
// Tout part au synthé par le séquenceur (seq_nuage), jamais au projet.
//
// Sur une machine forte, le carré et les deux gestes sont toujours là. La DS, qui ne
// joue ni les nuages ni le bégaiement, mais joue les tables, montre le carré et Gel dès
// que le projet en a une ; Bégaiement n'y est pas, et les quatre gestes s'élargissent.
// Un miroir montre la page de son chef, d'où que vienne le son.
//
// (grain.h est déjà là : lot_grain.h, inclus avant.)

static struct
{
    bool la, begaie;            // le carré est là ; le geste Bégaiement aussi
    uint8_t nuages, tables;     // les pistes qu'il mène (bits) : par grains, en table d'ondes
    bool tenu;
    int place, taille;          // sous le doigt, de 0 à 127
} NV;

// Les pistes visées que le carré mène (bits). Un seul instrument : le son de la première,
// les notes de toutes.
static int nuage_vises(int pistes)
{
    if (P->solo)
        return (U.cibles & 15) && (pistes & 1) ? 15 : 0;
    return U.cibles & pistes & 15;
}

// Ce que le projet permet ici ; la page se refait si ses places changent.
static void nuage_disposer(bool la, bool begaie)
{
    if (NV.la == la && NV.begaie == begaie)
        return;
    NV.la = la;
    NV.begaie = begaie;
    zones_oublier(BAS);
}

static void nuage_relever(void)
{
    NV.nuages = NV.tables = 0;
    for (int t = 0; t < NB_PISTES; t++)
    {
        const sample_t *s = a_sample(t) ? samples_lire(t) : NULL;
        const int lecture = P->grains[t][G_LECTURE];
        if (s && lecture == LECTURE_TABLE && s->cycle)
            NV.tables |= (uint8_t)(1 << t);
        else if (s && lecture == LECTURE_GRAINS && MACHINE_FORTE)
            NV.nuages |= (uint8_t)(1 << t);
    }
    nuage_disposer(MACHINE_FORTE || (P->solo ? NV.tables & 1 : NV.tables), MACHINE_FORTE);
}

// Ni champ, ni bouton : le carré et les gestes se tiennent.
static void nuage_bornes(int id, int *mn, int *mx, int *grand)
{
}

static int nuage_origine(int id, int mn)
{
    return mn;
}

static int nuage_lire(int id)
{
    return 0;
}

static void nuage_ecrire(int id, int v)
{
}

static const char *nuage_nom(int id)
{
    return "";
}

static void nuage_texte(int id, int v, char *b)
{
}

static uint32_t nuage_sig(int id)
{
    return 0;
}

static void nuage_appuyer(int id)
{
}

static const char *nuage_clavier(int but, int moment)
{
    return "";
}

static void nuage_lacher(void)
{
    NV.tenu = false;
}

static void nuage_tache(int moment)
{
    if (moment == TACHE_INIT)
    {
        memset(&NV, 0, sizeof(NV));
        NV.la = NV.begaie = MACHINE_FORTE;
    }
    else if (moment == TACHE_DEBUT)
    {
        if (!est_miroir())
            nuage_relever();
    }
    else
    {
        const int vises = nuage_vises(NV.nuages | NV.tables);
        const bool gel = NV.tenu || U.geste[GESTE_GEL];
        for (int t = 0; t < NB_PISTES; t++)
        {
            const bool vise = vises >> t & 1;
            seq_nuage(t, vise && NV.tenu ? NV.place : -1, vise && NV.tenu ? NV.taille : -1, vise && gel ? 1 : -1);
        }
    }
}

// La zone de la vue du miroir. (Les gestes tenus et les pistes visées y sont déjà ; le
// reste se lit dans le projet.)
enum { VN_DRAPEAUX, VN_PISTES, VN_PLACE, VN_TAILLE };

static void nuage_vue_ecrire(uint8_t *v)
{
    v[VN_DRAPEAUX] = (uint8_t)(NV.la | NV.begaie << 1 | NV.tenu << 2);
    v[VN_PISTES] = (uint8_t)(NV.nuages | NV.tables << 4);
    v[VN_PLACE] = (uint8_t)NV.place;
    v[VN_TAILLE] = (uint8_t)NV.taille;
}

static void nuage_vue_lire(const uint8_t *v)
{
    nuage_disposer(v[VN_DRAPEAUX] & 1, v[VN_DRAPEAUX] >> 1 & 1);
    NV.tenu = v[VN_DRAPEAUX] >> 2 & 1;
    NV.nuages = v[VN_PISTES] & 15;
    NV.tables = v[VN_PISTES] >> 4;
    NV.place = borner(v[VN_PLACE], 0, 127);
    NV.taille = borner(v[VN_TAILLE], 0, 127);
}

// Live › Gestes.
static bool nuage_la(void)
{
    return NV.la;
}

static place_t nuage_place_xy(int n)
{
    if (!nuage_la())
        return (place_t){ 4, 4, 152, 116 };
    return (place_t){ (int16_t)(4 + n * 126), 4, 122, 78 };
}

static place_t nuage_place_geste(int g)
{
    if (!nuage_la())
        return (place_t){ 160, (int16_t)(4 + g * 40), 92, 36 };
    if (!NV.begaie)
        return (place_t){ (int16_t)(4 + g * 63), 86, 59, 36 };
    return (place_t){ (int16_t)(4 + g * 50), 86, 48, 36 };
}

#define NUAGE_BORD 7            // du bord du carré au bout de la course

// Le carré : le point où est le nuage (sous le doigt ; sinon, celui que règle le projet,
// de la première piste menée), et un trait de la largeur d'un grain.
static void nuage_carre(void)
{
    const place_t c = nuage_place_xy(1);
    const int x0 = c.x, y0 = c.y, l = c.l, h = c.h;
    ajouter(W_XY2, 0, x0, y0, l, h);
    const int vises = nuage_vises(NV.nuages | NV.tables);
    const bool table = vises && !nuage_vises(NV.nuages);
    int place = NV.place, taille = NV.taille;
    if (vises && !NV.tenu)
    {
        const uint8_t *b = P->grains[P->solo ? 0 : __builtin_ctz((unsigned)vises)];
        place = b[G_PLACE];
        taille = b[G_TAILLE];
    }
    if (!zone(cle(W_XY2, 0), sig(sig(sig(sig(NV.tenu, place), taille), vises), table)))
        return;
    sous(x0, y0, l, h);
    d_arrondi(x0, y0, l, h, 6, C_PANNEAU);
    const couleur_t grille = melange(C_PANNEAU, C_CASE, 8);
    for (int k = 1; k <= 3; k++)
    {
        d_rect(x0 + l * k / 4, y0 + 6, 1, h - 12, grille);
        if (!table)
            d_rect(x0 + 6, y0 + h * k / 4, l - 12, 1, grille);
    }
    tx(x0 + 6, y0 + 13, &POLICE_CAPITALE, C_LEGENDE, table ? "TABLE" : "NUAGE");
    char t[32] = "aucun";
    if (table)
        snprintf(t, sizeof(t), "%d %%", (place * 100 + 63) / 127);
    else if (vises)
        snprintf(t, sizeof(t), "%d %% · %d ms", (place * 100 + 63) / 127, (grain_taille_dms(taille) + 5) / 10);
    tx_d(x0 + l - 6, y0 + 13, &POLICE_PETITE, NV.tenu && vises ? C_TEXTE : C_LEGENDE, t);
    tx(x0 + 6, y0 + h - 6, &POLICE_PETITE, C_LEGENDE, "début");
    tx_d(x0 + l - 6, y0 + h - 6, &POLICE_PETITE, C_LEGENDE, "fin");
    if (vises)
    {
        const int cx = x0 + NUAGE_BORD + place * (l - 2 * NUAGE_BORD) / 127;
        const int cy = table ? y0 + h / 2 : y0 + h - NUAGE_BORD - taille * (h - 2 * NUAGE_BORD) / 127;
        if (!table)
        {
            const int demi = 8 + taille * 22 / 127;
            const int g = cx - demi > x0 + 4 ? cx - demi : x0 + 4;
            const int d = cx + demi < x0 + l - 4 ? cx + demi : x0 + l - 4;
            d_arrondi(g, cy - 1, d - g, 3, 1, NV.tenu ? C_SECOND : C_RELEVE);
        }
        d_arrondi(cx - 8, cy - 8, 16, 16, 8, C_PANNEAU);
        d_arrondi(cx - 6, cy - 6, 12, 12, 6, NV.tenu ? C_BLANC : C_SECOND);
        if (!NV.tenu)
            d_arrondi(cx - 4, cy - 4, 8, 8, 4, C_PANNEAU);
    }
    d_clip_tout();
}

// Un de ses deux gestes, comme ceux de geste_pad quand ils sont serrés ; à la place de la
// touche (ils n'en ont pas), ce qu'il fait. Gel s'éteint sans nuage à tenir.
static void nuage_pad(int g, const char *nom, const char *quoi, bool sert)
{
    const place_t c = nuage_place_geste(g);
    const int x = c.x, y = c.y, l = c.l, h = c.h;
    ajouter(W_GESTE, g, x, y, l, h);
    const bool tenu = U.geste[g];
    if (!zone(cle(W_GESTE, g), sig(sig(sig(g, tenu), l), sert)))
        return;
    sous(x, y, l, h);
    d_arrondi(x, y, l, h, 6, tenu ? C_TEXTE : melange(C_CASE, C_BLANC, 1));
    if (!tenu)
        d_cadre(x, y, l, h, 6, C_RELEVE);
    tx_c(x, y + 14, l, &POLICE_PETITE, tenu ? C_FACADE : (sert ? C_TEXTE : C_LEGENDE), nom);
    tx_c(x, y + 28, l, &POLICE_PETITE, tenu ? melange(C_TEXTE, C_FACADE, 8) : C_LEGENDE, quoi);
    d_clip_tout();
}

static void nuage_dessiner(void)
{
    if (!nuage_la())
        return;
    nuage_carre();
    nuage_pad(GESTE_GEL, "Gel", "nuage", nuage_vises(NV.nuages | NV.tables) != 0);
    if (NV.begaie)
        nuage_pad(GESTE_BEGAIEMENT, "Bégaie", "1/16", true);
}

static void nuage_toucher(int px, int py)
{
    const place_t c = nuage_place_xy(1);
    NV.tenu = true;
    NV.place = borner((px - c.x - NUAGE_BORD) * 127 / (c.l - 2 * NUAGE_BORD), 0, 127);
    NV.taille = borner((c.y + c.h - NUAGE_BORD - py) * 127 / (c.h - 2 * NUAGE_BORD), 0, 127);
}

// (Gel : à la tâche, avec le carré.)
static void nuage_geste(int g, bool tenu)
{
    if (g == GESTE_BEGAIEMENT)
        seq_begayer(tenu);
}
