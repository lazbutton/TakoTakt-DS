// TakoTakt DS : Live › Gestes : le nuage au doigt, le gel, le bégaiement (fiche E12 de PLAN-SAMPLER.md).
//
// C'est un fragment de ui.c, qui l'inclut juste avant ui_tache : tout ce que
// ui.c définit plus haut se voit d'ici (U, P, C, case_reglage par panneau_reglages,
// rack_x, bouton, bascule, segment, zone, place_neuve, message,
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
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { vue_t V = place_neuve(BAS, x, y, l, h); … }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_NUAGE, n). Au trait, avec les outils (outils.h).
// En Compo, aucune cible sous 24 × 22 (cibles_nuage de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : pieuvre/essais/interface_nuage_live.h.
//
// Ta place : Live › Gestes. Sans toi, la page d'avant : le filtre (152 × 118), trois gestes en colonne, les quatre
// pistes visées dessous. Quand ton carré est là (nuage_la), elle se serre : deux carrés de 122 sur 80 et 78 côte à côte (le
// filtre à gauche, le nuage à droite), les cinq gestes en une rangée de cases de 48 × 36 (Break, Roul., Écho, puis
// les tiens), les pistes visées (U.cibles) à leur place. pave_xy et geste_pad de page_tenir.h suivent ces places et se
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
        return (place_t){ 4, 4, 152, 118 };
    return (place_t){ (int16_t)(4 + n * 126), 4, 122, (int16_t)(n ? 78 : 80) };
}

static place_t nuage_place_geste(int g)
{
    if (!nuage_la())
        return (place_t){ 160, (int16_t)(4 + g * 40), 92, 36 };
    if (!NV.begaie)
        return (place_t){ (int16_t)(4 + g * 62), 86, 58, 36 };
    return (place_t){ (int16_t)(4 + g * 50), 86, 48, 36 };
}

#define NUAGE_BORD 7            // du bord du carré au bout de la course

// Le point où est le nuage ou la table : sous le stylet ; sinon, celui que règle le projet, de la première piste menée. Rend cette piste.
static int nuage_point(int vises, int *place, int *taille)
{
    const int t = vises ? (P->solo ? 0 : __builtin_ctz((unsigned)vises)) : 0;
    *place = NV.tenu || !vises ? NV.place : P->grains[t][G_PLACE];
    *taille = NV.tenu || !vises ? NV.taille : P->grains[t][G_TAILLE];
    return t;
}

// Une table : une ligne, du début à la fin de son cycle, pleine jusqu'où l'on est, de la teinte de sa piste. Un nuage : deux axes, comme le
// filtre ; un trait, de la largeur d'un grain, le traverse.
static void nuage_carre(void)
{
    const place_t c = nuage_place_xy(1);
    ajouter(W_XY2, 0, c.x, c.y, c.l, c.h);
    const int vises = nuage_vises(NV.nuages | NV.tables);
    const bool table = vises ? !nuage_vises(NV.nuages) : !NV.begaie, tenu = NV.tenu && vises;
    static uint32_t ms;
    static int vu_place, vu_taille;             // sous le stylet, une image sur deux quand le processeur manque de place (doigt_du)
    int place, taille;
    const int t = nuage_point(vises, &place, &taille);
    if (!tenu || doigt_du(&ms))
    {
        vu_place = place;
        vu_taille = taille;
    }
    place = vu_place;
    taille = vu_taille;
    if (!zone(cle(W_XY2, 0), sig(sig(sig(sig(sig(NV.tenu, place), taille), vises), table), t)))
        return;
    const vue_t V = place_neuve(BAS, c.x, c.y, c.l, c.h);
    lib(&V, PX(136), PX(8), dire(table ? "Table" : "Nuage"), tenu ? BLANC : CLAIR, GAUCHE);
    char b[32];
    if (!vises)
        snprintf(b, sizeof(b), "%s", dire("aucun"));
    else if (table)
        nombre(b, (place * 100 + 63) / 127, false);
    else
        snprintf(b, sizeof(b), "%d · %d MS", (place * 100 + 63) / 127, (grain_taille_dms(taille) + 5) / 10);
    lib(&V, PX(248), PX(8), b, tenu ? BLANC : GRIS_MOT, DROITE);
    axes(&V, 192, 44, 54, table ? 0 : 24);
    lib(&V, PX(136), PX(73), dire("Départ"), FAIBLE, GAUCHE);
    lib(&V, PX(248), PX(73), dire_pour("Fin", "départ"), FAIBLE, DROITE);
    if (!vises)
        return;
    const int cx = PX(138) + PX(108) * place / 127, cy = table ? PX(44) : PX(c.y + c.h - NUAGE_BORD) - PX(c.h - 2 * NUAGE_BORD) * taille / 127;
    vue_t T = vue_gras(&V, PART(0.8));
    T.teinte = TEINTES_PISTES[t];
    if (table)
        ligne(&T, PX(138), cy, cx, cy, BLANC);
    else
        ligne(&T, maxi(cx - PX(8 + taille * 22 / 127), PX(c.x + 2)), cy, mini(cx + PX(8 + taille * 22 / 127), PX(c.x + c.l - 2)), cy, BLANC);
    stylet(&V, cx, cy, tenu);
}

// Un de ses deux gestes, comme les trois autres quand ils sont serrés ; à la place de la touche (ils n'en ont pas), ce qu'il fait. Gel s'éteint
// sans rien à tenir.
static void nuage_pad(int g, const char *nom, const char *quoi, bool sert)
{
    const place_t c = nuage_place_geste(g);
    ajouter(W_GESTE, g, c.x, c.y, c.l, c.h);
    if (zone(cle(W_GESTE, g), sig(sig(sig(g, U.geste[g]), c.l), sert)))
        geste_serre(c, dire(nom), quoi, U.geste[g], sert, 0);
}

static void nuage_dessiner(void)
{
    if (!nuage_la())
        return;
    nuage_carre();
    nuage_pad(GESTE_GEL, "Gel", dire("Nuage"), nuage_vises(NV.nuages | NV.tables) != 0);
    if (NV.begaie)
        nuage_pad(GESTE_BEGAIEMENT, "Bégaie", "1/16", true);
}

// En haut, tant que le stylet est sur le carré : le kaléidoscope, d'après l'onde du sample à cette place. (Un miroir n'a pas les samples de son
// chef : une sinusoïde.)
static void relever_onde_place(int t, int place, bool table, onde_table_t *O)
{
    const sample_t *s = a_sample(t) ? samples_lire(t) : NULL;
    const sample_zone_t *z = s ? &s->zones[table ? 0 : sample_zone_de(s, 60)] : NULL;
    const uint32_t n = !z ? 0 : table ? s->cycle : 128, tout = z ? z->tete + z->boucle : 0;
    if (!z || !z->ech || !n || tout < n)
    {
        for (int i = 0; i < ONDE_POINTS; i++)
            O->onde[i] = (int16_t)sinus(i * 65536 / (ONDE_POINTS - 1));
        return;
    }
    // Une table : son cycle à cette place ; un nuage : ce qu'on y lit, quatre millièmes de seconde
    const uint32_t de = table ? (uint32_t)(place * (s->nb_cycles - 1) / 127) * n : (uint32_t)((uint64_t)(tout - n) * (unsigned)place / 127);
    for (int i = 0; i < ONDE_POINTS; i++)
        O->onde[i] = z->ech[(de + mini((int)(n * (unsigned)i / (ONDE_POINTS - 1)), (int)n - 1)) * s->canaux];
}

static uint32_t nuage_au_doigt(uint32_t s)
{
    return sig(sig(sig(s, NV.tenu), NV.place), NV.taille);
}

static bool nuage_haut(void)
{
    const int vises = nuage_vises(NV.nuages | NV.tables);
    if (!nuage_la() || !NV.tenu || !vises)
        return false;
    if (haut_attend())
        return true;
    int place, taille;
    const int t = nuage_point(vises, &place, &taille);
    const bool table = !nuage_vises(NV.nuages);
    onde_table_t O;
    const etat_t E = { .v = { !table, (int16_t)((place * 100 + 63) / 127) }, .actif = 1, .piste = (int8_t)t, .nom = dire(NOMS_PISTES[t]), .plus = &O };
    if (haut_du(dessin_kaleidoscope, &E, (uint32_t)place, seq_joue()))
    {
        relever_onde_place(t, place, table, &O);
        haut_dessin(dessin_kaleidoscope, &E);
    }
    return true;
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
