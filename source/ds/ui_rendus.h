// TakoTakt DS : Réglages › Rendus : rendre, reprendre, l'écho granulaire (fiche E21 de PLAN-SAMPLER.md).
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
//   champs   F_RENDUS à F_RENDUS + 23
//   boutons  B_RENDUS à B_RENDUS + 23
//   décors   DECOR_LOT(LOT_RENDUS, 0 à 49)
//   la vue   VUE_RENDUS (32) octets
//   la section  W_SECTION, SECTION_RENDUS (U.section le vaut quand elle est choisie ; elle est déjà dans la vue)
//
// Ce que tout fragment fournit (rendus_…) :
//   rendus_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   rendus_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   rendus_lire(id)         sa valeur.
//   rendus_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   rendus_nom(id)          son nom, au-dessus de la valeur.
//   rendus_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   rendus_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   rendus_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   rendus_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   rendus_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   rendus_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   rendus_vue_ecrire(v), rendus_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_RENDUS, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_rendus de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_rendus.h.
//
// Ta place : une septième section des Réglages, « Rendus », après Ensemble. (Réglages › Projet et › Lecture sont
// pleines : tes trois lignes ont leur page, plutôt qu'une place prise à d'autres.)
//   rendus_section()       la section est-elle là ? (Une machine forte ; chez un miroir, ce que dit le chef.) Vrai :
//                          les sept sections se serrent dans le rail.
//   rendus_dessiner()      la section choisie : toute la page sous le rail, de y = 25 à 161. Trois lignes comme
//                          celles de Réglages › Lecture (un titre : entete(n, 4, 34, 248, "…", NULL, 0), puis un
//                          panneau de 30 de haut : rack(4, 38, 248, ids, 4) ; de même à 80 et 84, à 126 et 130) :
//                          rendre le morceau en WAV, reprendre dans le Lab, l'écho granulaire. Le numéro d'un
//                          titre est une clé de décor : passe 400 + LOT_RENDUS * 50 + n (celle de DECOR_LOT).
// Un bouton de 24 de haut au moins ; la barre d'un rendu en cours : un décor, redessiné quand sa signature change.

// Tes champs.
static void rendus_bornes(int id, int *mn, int *mx, int *grand)
{
}

static int rendus_origine(int id, int mn)
{
    return mn;
}

static int rendus_lire(int id)
{
    return 0;
}

static void rendus_ecrire(int id, int v)
{
}

static const char *rendus_nom(int id)
{
    return "";
}

static void rendus_texte(int id, int v, char *b)
{
}

static uint32_t rendus_sig(int id)
{
    return 0;
}

// Tes boutons, et le clavier ouvert pour l'un d'eux.
static void rendus_appuyer(int id)
{
}

static const char *rendus_clavier(int but, int moment)
{
    return "";
}

static void rendus_lacher(void)
{
}

static void rendus_tache(int moment)
{
}

// Ta zone de la vue du miroir.
static void rendus_vue_ecrire(uint8_t *v)
{
}

static void rendus_vue_lire(const uint8_t *v)
{
}

// Réglages › Rendus.
static bool rendus_section(void)
{
    return false;
}

static void rendus_dessiner(void)
{
}
