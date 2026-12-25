// TakoTakt DS : la vue des sons : pré-écoute, favoris, étiquettes, renommer (fiche E22 de PLAN-SAMPLER.md).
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
//   champs   F_BIBLIO à F_BIBLIO + 15
//   boutons  B_BIBLIO à B_BIBLIO + 39 (de quoi donner une étoile et un ⋯ à chacun des huit sons d'une page)
//   décors   DECOR_LOT(LOT_BIBLIO, 0 à 49)
//   la vue   VUE_BIBLIO (64) octets
// (Tes fonctions s'appellent biblio_… : sons_… est déjà pris dans ui.c.)
//
// Ce que tout fragment fournit (biblio_…) :
//   biblio_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   biblio_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   biblio_lire(id)         sa valeur.
//   biblio_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   biblio_nom(id)          son nom, au-dessus de la valeur.
//   biblio_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   biblio_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   biblio_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   biblio_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   biblio_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   biblio_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   biblio_vue_ecrire(v), biblio_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_BIBLIO, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_biblio de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_sons.h.
//
// Ta place : la vue des sons de la page Son. Dans ui.c, elle est à toi aussi (vue_sons, lister_sons, donner_son,
// toucher_son) : aucune autre fiche de ta vague n'y touche. Depuis E13, elle sert aussi à un fût (la batterie
// choisie : page_son l'ouvre sur les seules pages de la carte, premiere_page_sons ; le son touché va à
// futs_donner) : garde ce chemin.
//   biblio_toucher(k, stylet)   le son de la place k touché dans la vue, pour une piste du synthé (au stylet, ou
//                          par A ; k < 0 : une case vide). Vrai : tu t'en occupes et rien n'est donné à la piste
//                          (le premier toucher : le faire entendre ; le stylet levé : biblio_lacher). Faux : ui.c
//                          le donne à la piste (donner_son) et le fait entendre tant que le stylet le tient.

// Tes champs.
static void biblio_bornes(int id, int *mn, int *mx, int *grand)
{
}

static int biblio_origine(int id, int mn)
{
    return mn;
}

static int biblio_lire(int id)
{
    return 0;
}

static void biblio_ecrire(int id, int v)
{
}

static const char *biblio_nom(int id)
{
    return "";
}

static void biblio_texte(int id, int v, char *b)
{
}

static uint32_t biblio_sig(int id)
{
    return 0;
}

// Tes boutons, et le clavier ouvert pour l'un d'eux.
static void biblio_appuyer(int id)
{
}

static const char *biblio_clavier(int but, int moment)
{
    return "";
}

static void biblio_lacher(void)
{
}

static void biblio_tache(int moment)
{
}

// Ta zone de la vue du miroir.
static void biblio_vue_ecrire(uint8_t *v)
{
}

static void biblio_vue_lire(const uint8_t *v)
{
}

// La vue des sons.
static bool biblio_toucher(int k, bool stylet)
{
    return false;
}
