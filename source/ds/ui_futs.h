// TakoTakt DS : la batterie : le sample d'un fût, l'étouffement (fiche E13 de PLAN-SAMPLER.md).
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
//   champs   F_FUTS à F_FUTS + 15
//   boutons  B_FUTS à B_FUTS + 7 ; le premier, B_FUT_SAMPLE, est le segment « Sample » que ui.c dessine
//   décors   DECOR_LOT(LOT_FUTS, 0 à 49)
//   la vue   VUE_FUTS (32) octets
//
// Ce que tout fragment fournit (futs_…) :
//   futs_bornes(id, &mn, &mx, &grand)   les bornes d'un de tes champs ; à l'appel mn = 0, mx = 0, grand = 1
//                          (le pas de ↑ ↓ et de A + ↑ ↓). mx == mn : la case est éteinte (« — ») ;
//                          mx − mn ≤ 3 : un toucher ou A passe à la valeur suivante.
//   futs_origine(id, mn)  le zéro de sa jauge (un réglage bipolaire : son milieu), sinon mn.
//   futs_lire(id)         sa valeur.
//   futs_ecrire(id, v)    v est déjà dans les bornes. (Au stylet, on glisse sur la case ; aux touches, A tenu
//                          et la croix.)
//   futs_nom(id)          son nom, au-dessus de la valeur.
//   futs_texte(id, v, b)  sa valeur en clair dans b, 23 octets au plus (« 120 ms » : l'unité s'écrit en petit).
//   futs_sig(id)          ce dont ce texte dépend en plus de la valeur, de la piste et du fût choisis (0 : rien) :
//                          la case ne se redessine que si sa signature change.
//   futs_appuyer(id)      un de tes boutons touché (ou A). Un bouton : bouton(), bouton_p(), bascule(), ou
//                          ajouter(W_BOUTON, id, x, y, l, h) et ton dessin dans une zone (cle(W_BOUTON, id)).
//   futs_clavier(but, moment)   le clavier ouvert pour un de tes boutons (ouvrir_clavier(but), puis écris
//                          U.nom_edite) : CLAVIER_TITRE rend son titre ; CLAVIER_VALIDE (le texte est dans
//                          U.nom_edite) et CLAVIER_ANNULE reviennent d'eux-mêmes à ta page (changer_page).
//   futs_lacher()         le stylet levé, la page changée, le miroir quitté : ce que tu tenais se lâche.
//   futs_tache(moment)    TACHE_INIT (ui_init : remets tes états à zéro) ; à chaque image TACHE_DEBUT (les
//                          samples du projet viennent d'être accordés ; chez un miroir aussi), puis, sauf chez
//                          un miroir, TACHE_FIN (après les touches et les gestes, avant que la vue s'écrive).
//   futs_vue_ecrire(v), futs_vue_lire(v)   ta zone de la vue du miroir : le chef y écrit à chaque image
//                          (elle arrive à zéro) tout ce que ton écran montre et qui n'est ni dans le projet ni
//                          dans ce que ui.c écrit déjà (vue_ecrire) ; le miroir le relit, borné (ce qui vient
//                          du réseau peut être n'importe quoi). L'essai compare l'écran du miroir à celui du
//                          chef. Les touches d'un miroir ne font rien : rien d'autre ne t'y appelle que la
//                          tâche (TACHE_DEBUT), la vue et tes dessins.
//
// Le dessin : chaque élément dans sa zone (if (zone(clé, signature)) { sous(x, y, l, h); … d_clip_tout(); }), sa
// signature faite de nombres ; un décor : DECOR_LOT(LOT_FUTS, n). Les teintes viennent de la palette (C_…, COUL).
// En Compo, aucune cible sous 24 × 22 (cibles_futs de ton essai le vérifie). Un texte de l'écran : court, en français.
// Ton essai : essais/interface_futs.h.
//
// Ta place : la page Son de la batterie (page_son_batterie), le fût choisi étant U.fut.
//   futs_segment()         le segment « Sample » est-il là, après les modèles du fût choisi ? (Les segments se
//                          serrent : sept de 35 pour le kick.) ui.c le dessine ; touché, il arrive à
//                          futs_appuyer(B_FUT_SAMPLE) : ouvre la vue des sons par appuyer(B_SONS).
//   futs_au_sample(fut)    ce fût joue-t-il son sample ? (Le segment « Sample » est alors le choisi, aucun modèle.)
//   futs_modele(fut)       un modèle vient d'être touché pour ce fût (choisir_son) : son sample s'en va.
//   futs_champs(ids)       les cases que tu ajoutes au panneau du timbre (Accord, Déclin, Timbre) : écris-en une
//                          au plus dans ids[0] (l'étouffement), rends leur nombre.
//   futs_vue()             la vue des sons sert-elle au fût ? Vrai : tant qu'elle est ouverte (U.sons_ouverts) sur
//                          la page Son de la batterie, elle prend la place de la page, avec sa ligne (‹, « Sons
//                          1 / 2 », ›) et les seules pages de la carte ; B, ou le nom, la referme.
//   futs_place()           la place, dans la liste des sons, du sample du fût choisi (place_du_sample(fichier)),
//                          −1 s'il n'en a pas : la vue s'ouvre à sa page et le montre choisi.
//   futs_donner(k)         le son de la place k touché dans cette vue (k < 0 : une case vide) : s'il est un
//                          sample (patch_de_place(k) == NULL ; sons_carte[k − NB_PREREGLAGES] dit son fichier), le
//                          fût le prend, et tu le fais entendre (seq_frapper) ; sinon dis pourquoi (message).
//                          Vrai s'il l'a pris.
//   futs_nom_sample(fut)   le nom du sample que joue ce fût, NULL s'il joue un modèle : l'écran du haut et Live
//                          disent alors « Kick <ce nom> » (il entre dans leurs signatures). Un miroir n'a pas la
//                          carte du chef : ce nom passe par ta zone de la vue.
//   futs_haut(c)           l'écran du haut de la page Son de la batterie, sous son titre (à partir de y = 37 ;
//                          c : la couleur de la batterie) : vrai si tu l'as dessiné (le fût choisi joue son
//                          sample : son onde, son poids), faux pour laisser la forme et les sons du modèle.

// Tes champs.
static void futs_bornes(int id, int *mn, int *mx, int *grand)
{
}

static int futs_origine(int id, int mn)
{
    return mn;
}

static int futs_lire(int id)
{
    return 0;
}

static void futs_ecrire(int id, int v)
{
}

static const char *futs_nom(int id)
{
    return "";
}

static void futs_texte(int id, int v, char *b)
{
}

static uint32_t futs_sig(int id)
{
    return 0;
}

// Tes boutons, et le clavier ouvert pour l'un d'eux.
static void futs_appuyer(int id)
{
}

static const char *futs_clavier(int but, int moment)
{
    return "";
}

static void futs_lacher(void)
{
}

static void futs_tache(int moment)
{
}

// Ta zone de la vue du miroir.
static void futs_vue_ecrire(uint8_t *v)
{
}

static void futs_vue_lire(const uint8_t *v)
{
}

// La batterie.
static bool futs_segment(void)
{
    return false;
}

static bool futs_au_sample(int fut)
{
    return false;
}

static void futs_modele(int fut)
{
}

static int futs_champs(int *ids)
{
    return 0;
}

static bool futs_vue(void)
{
    return false;
}

static int futs_place(void)
{
    return -1;
}

static bool futs_donner(int k)
{
    return false;
}

static const char *futs_nom_sample(int fut)
{
    return NULL;
}

static bool futs_haut(couleur_t c)
{
    return false;
}
