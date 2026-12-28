// TakoTakt avec la pieuvre. L'accueil : l'écran du haut au démarrage, le temps de se rendre utile (l'écran du bas, lui, répond tout
// de suite).
#define ACCUEIL_IMAGES 90       // 1,5 s

static void haut_accueil(void)
{
    if (!zone(cle(W_DECOR, 190), 1))
        return;
    const vue_t V = place_neuve(HAUT, 0, 0, LARGEUR, HAUTEUR), D = vue_dessin(HAUT, DESSIN_X, 27);
    dessin_accueil(&D, &(etat_t){ .actif = -1, .piste = -1 }, &MUSIQUE);
    lib(&V, PX(128), PX(152), dire("SYNTHÉ · ACCORDS · SÉQUENCEUR"), FAIBLE, MILIEU);
}
