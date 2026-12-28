// TakoTakt avec la pieuvre. L'accueil : l'écran du haut au démarrage.

// Le logo de TakoTakt : 4 × 4 pads, ceux qui dessinent un T allumés de
// l'accent, sur un carré arrondi. Montré à l'écran du haut au démarrage, le
// temps de se rendre utile (l'écran du bas, lui, répond tout de suite).
#define ACCUEIL_IMAGES 90       // 1,5 s

static void haut_accueil(void)
{
    if (!zone(cle(W_DECOR, 190), 1))
        return;
    d_rect(0, 0, LARGEUR, HAUTEUR, C_ECRAN);
    const int cote = 112, x0 = (LARGEUR - cote) / 2, y0 = 22;
    const int pad = 20, ecart = 6, marge = (cote - 4 * pad - 3 * ecart) / 2;
    d_panneau(x0, y0, cote, cote, 8, C_PANNEAU, C_CASE);
    // La lueur derrière le T
    couleur_t lueur = melange(C_PANNEAU, C_ACCENT, 2);
    d_arrondi(x0 + marge - 3, y0 + marge - 3, 4 * pad + 3 * ecart + 6, pad + 6, 8, lueur);
    d_arrondi(x0 + marge + pad + ecart - 3, y0 + marge - 3, 2 * pad + ecart + 6, 4 * pad + 3 * ecart + 6, 8, lueur);
    for (int r = 0; r < 4; r++)
        for (int c = 0; c < 4; c++)
        {
            bool allume = r == 0 || c == 1 || c == 2;
            int xx = x0 + marge + c * (pad + ecart), yy = y0 + marge + r * (pad + ecart);
            d_arrondi(xx, yy, pad, pad, 5, allume ? C_ACCENT : C_CASE);
            d_rect(xx + 4, yy, pad - 8, 1, allume ? melange(C_ACCENT, C_BLANC, 6) : C_RELEVE);
        }
    tx_c(0, 165, LARGEUR, &POLICE_GRANDE, C_TEXTE, "TakoTakt");
    tx_c(0, 181, LARGEUR, &POLICE_CAPITALE, C_LEGENDE, "SYNTHÉ · ACCORDS · SÉQUENCEUR");
}
