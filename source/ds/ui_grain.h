// TakoTakt DS : l'onglet Grain de la page Son (fiche E10 de PLAN-SAMPLER.md).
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
//   champs   F_GRAIN + G_… (les GRAIN_OCTETS octets du bloc d'un nuage, nommés par grain.h : F_GRAIN + G_TAILLE…),
//            puis F_GRAIN_PLUS à F_GRAIN_PLUS + 15 (la lecture, le sens, le second sample, le nuage tout fait…)
//   boutons  B_GRAIN à B_GRAIN + 15
//   décors   DECOR_LOT(LOT_GRAIN, 0 à 49)
//   la vue   VUE_GRAIN (48) octets
//   l'onglet W_GROUPE, GROUPE_GRAIN (U.groupe le vaut quand il est choisi ; il est déjà dans la vue)
//
// Ce que tout fragment fournit (grain_…) :
//   grain_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   grain_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   grain_lire(id)         sa valeur.
//   grain_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   grain_nom(id)          son nom, au-dessus de la valeur.
//   grain_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   grain_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   grain_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   grain_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   grain_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   grain_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   grain_vue_ecrire(v), grain_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_GRAIN, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_grain de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_grain.h.
//
// Ta place : la page Son d'une piste du synthé qui nomme un sample.
//   grain_onglet()         cette piste a-t-elle l'onglet Grain ? (ui.c a déjà vérifié qu'elle est du synthé et
//                          nomme un sample ; à toi : une machine forte, et chez un miroir ce que dit le chef, par
//                          ta zone de la vue.) Vrai : sept onglets de 35 de large au lieu de six, Grain le
//                          deuxième, après Sample. Faux : U.groupe quitte GROUPE_GRAIN de lui-même.
//   grain_ouvrir(deja)     l'onglet Grain touché (ou A) ; deja : il était déjà choisi (de quoi tourner tes pages
//                          de huit cases).
//   grain_dessiner()       l'onglet choisi : tout ce qui est sous les onglets, de y = 80 à 158, x de 4 à 252.
//                          Comme les autres groupes : panneau_reglages(4, 80, 248, 38, ids, 4, 0, NULL) et
//                          panneau_reglages(4, 120, 248, 38, ids + 4, 4, 0, NULL).
//   grain_haut(p, c, eclaire)   l'écran du haut, à la place du panneau SAMPLE (haut_son_sample : x 4, y 37,
//                          122 × 68, par panneau_haut) : l'onde (sample_vu()->onde), la fenêtre, la tête de
//                          lecture. p : le patch ; c : la couleur de la piste ; eclaire : l'onglet Grain est
//                          choisi. Rend faux pour laisser le panneau SAMPLE. (Chaque image de l'écran du haut
//                          est comparée à un dessin complet : la tête de lecture entre dans la signature.)
//   grain_donne(piste)     la piste vient de recevoir un son (donner_son, jamais chez un miroir) : un sample de
//                          la carte (a_sample(piste) ; samples_grain(piste) rend alors le nuage de son fichier,
//                          son morceau « GRAI », ou NULL), ou un préréglage (son sample est parti). À toi de
//                          mettre d'accord avec lui, dans le projet, le nuage, le sens et le second sample de
//                          la piste : un son du Lab réglé en nuage joue alors en nuage sans rien régler.
// Les choix d'une piste qui ne sont pas dans le bloc (la lecture d'un trait, par grains ou en table d'ondes : c'est
// G_LECTURE ; le sens : envers[] du projet ; le second sample) sont des champs de plus (F_GRAIN_PLUS + …), dans
// tes pages : l'onglet Sample est plein, et ses cases sont choisies dans page_son, que tu ne touches pas.

// Tes champs.
static void grain_bornes(int id, int *mn, int *mx, int *grand)
{
}

static int grain_origine(int id, int mn)
{
    return mn;
}

static int grain_lire(int id)
{
    return 0;
}

static void grain_ecrire(int id, int v)
{
}

static const char *grain_nom(int id)
{
    return "";
}

static void grain_texte(int id, int v, char *b)
{
}

static uint32_t grain_sig(int id)
{
    return 0;
}

// Tes boutons, et le clavier ouvert pour l'un d'eux.
static void grain_appuyer(int id)
{
}

static const char *grain_clavier(int but, int moment)
{
    return "";
}

static void grain_lacher(void)
{
}

static void grain_tache(int moment)
{
}

// Ta zone de la vue du miroir.
static void grain_vue_ecrire(uint8_t *v)
{
}

static void grain_vue_lire(const uint8_t *v)
{
}

// L'onglet Grain.
static bool grain_onglet(void)
{
    return false;
}

static void grain_ouvrir(bool deja)
{
}

static void grain_dessiner(void)
{
}

static bool grain_haut(const uint8_t *p, couleur_t c, bool eclaire)
{
    return false;
}

static void grain_donne(int piste)
{
}
