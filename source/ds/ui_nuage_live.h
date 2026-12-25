// TakoTakt DS : Live › Gestes : le nuage au doigt, le gel, le bégaiement (fiche E12 de PLAN-SAMPLER.md).
//
// C'est un fragment de ui.c, qui l'inclut juste avant ui_tache : tout ce que
// ui.c définit plus haut se voit d'ici (U, P, C, colonne par panneau_reglages,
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

// Tes champs.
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

// Tes boutons, et le clavier ouvert pour l'un d'eux.
static void nuage_appuyer(int id)
{
}

static const char *nuage_clavier(int but, int moment)
{
    return "";
}

static void nuage_lacher(void)
{
}

static void nuage_tache(int moment)
{
}

// Ta zone de la vue du miroir.
static void nuage_vue_ecrire(uint8_t *v)
{
}

static void nuage_vue_lire(const uint8_t *v)
{
}

// Live › Gestes.
static bool nuage_la(void)
{
    return false;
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
    return (place_t){ (int16_t)(4 + g * 50), 86, 48, 36 };
}

static void nuage_dessiner(void)
{
}

static void nuage_toucher(int px, int py)
{
}

static void nuage_geste(int g, bool tenu)
{
}
