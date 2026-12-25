// TakoTakt DS : la page Pas : la place d'un pas (fiche E20 de PLAN-SAMPLER.md).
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
//   champs   F_SEQUENCE à F_SEQUENCE + 7
//   boutons  B_SEQUENCE à B_SEQUENCE + 7
//   décors   DECOR_LOT(LOT_SEQUENCE, 0 à 49)
//   la vue   VUE_SEQUENCE (8) octets
//
// Ce que tout fragment fournit (sequence_…) :
//   sequence_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   sequence_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   sequence_lire(id)         sa valeur.
//   sequence_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   sequence_nom(id)          son nom, au-dessus de la valeur.
//   sequence_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   sequence_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   sequence_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   sequence_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   sequence_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   sequence_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   sequence_vue_ecrire(v), sequence_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_SEQUENCE, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_sequence de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_sequence.h.
//
// Ta place : la page Pas d'une piste du synthé, l'onglet « PAS n » (le pas choisi : pas_choisi(), U.pas).
//   sequence_champs(ids)   la case que tu ajoutes au panneau du pas, après Note, Vélocité, Durée et Chance : écris
//                          son champ dans ids[0] et rends 1 (une piste à nuage), sinon 0. Cinq cases de 49 au lieu
//                          de quatre de 62.
//   sequence_sig_pas(i)    ce que tu montres du pas i sur sa case de la grille (0 : rien) ; elle ne se redessine
//                          que si ce nombre change.
//   sequence_pas(i, x, y, l, h)   la case du pas i vient d'être dessinée (29 × 27, découpée) : ta marque dessus.

// Tes champs.
static void sequence_bornes(int id, int *mn, int *mx, int *grand)
{
}

static int sequence_origine(int id, int mn)
{
    return mn;
}

static int sequence_lire(int id)
{
    return 0;
}

static void sequence_ecrire(int id, int v)
{
}

static const char *sequence_nom(int id)
{
    return "";
}

static void sequence_texte(int id, int v, char *b)
{
}

static uint32_t sequence_sig(int id)
{
    return 0;
}

// Tes boutons, et le clavier ouvert pour l'un d'eux.
static void sequence_appuyer(int id)
{
}

static const char *sequence_clavier(int but, int moment)
{
    return "";
}

static void sequence_lacher(void)
{
}

static void sequence_tache(int moment)
{
}

// Ta zone de la vue du miroir.
static void sequence_vue_ecrire(uint8_t *v)
{
}

static void sequence_vue_lire(const uint8_t *v)
{
}

// La page Pas.
static int sequence_champs(int *ids)
{
    return 0;
}

static uint32_t sequence_sig_pas(int i)
{
    return 0;
}

static void sequence_pas(int i, int x, int y, int l, int h)
{
}
