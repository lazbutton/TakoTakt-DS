// TakoTakt avec la pieuvre. Compo › Son : la batterie. Fiche P23 (avec lot_futs.h).

// La batterie : un fût à la fois, comme sa page Pas ; l'écran du haut montre
// le fût choisi en détail. Les fûts en segments (le toucher : le choisir et
// l'entendre ; le retoucher : le couper ; L tenu : à la mesure), ses quatre
// sons, son timbre, puis son volume, son envoi vers l'écho et Couper (L
// tenu : à la mesure). Son canal et sa sortie sont dans Réglages › Pistes.
#define FUTS_Y    28        // les fûts : 28 à 50
#define SONS_Y    54        // les sons du fût : 54 à 76
#define TIMBRE_Y  80        // Accord, Déclin, Timbre : 80 à 118
#define MIX_FUT_Y 120       // Volume, Écho, Couper : 120 à 158

static void page_son_batterie(void)
{
    segments_futs(4, FUTS_Y, 248);
    segments_sons(4, SONS_Y, 248);
    // (une quatrième case quand le fragment des fûts la donne : l'étouffement, lot_futs.h)
    int timbre[4] = { F_SON + SON_ACCORD, F_SON + SON_DECLIN, F_SON + SON_TIMBRE };
    panneau_reglages(4, TIMBRE_Y, 248, 38, timbre, 3 + futs_champs(timbre), 0, NULL);
    // Le volume et l'écho (les jauges en gris quand il est coupé), Couper à côté
    int f = U.fut;
    bool coupe = fut_coupe(f), attend = seq_coupures_en_attente() >> (COUPURE_FUT + f) & 1;
    const int mix[2] = { F_F_VOLUME + f, F_F_ECHO + f };
    rack_x(4, MIX_FUT_Y, 186, 38, 0, R_HAUT, coupe ? C_LEGENDE : couleur_champs(), mix, 2, NULL, 4);
    bool m = f == FUT_KICK || f == FUT_CHARLEY;
    bouton(B_COUPER_FUT + f, 194, MIX_FUT_Y, 58, 38, -1, coupe ? (m ? "Coupé" : "Coupée") : "Couper",
           attend ? STYLE_ATTENTE : (coupe ? STYLE_DANGER : STYLE_NORMAL));
}

// Page Son, la batterie : la forme du son calculé du fût choisi, sur toute
// sa durée ; ses sons ; ses cinq valeurs, celle du curseur en bas éclairée.
static void haut_son_batterie(void)
{
    const batterie_t *b = &P->batterie;
    const uint8_t *son = b->son[U.fut];
    int modele = b->modele[U.fut];
    couleur_t c = COUL[PISTE_BATTERIE];
    if (titre_zone(cle(W_DECOR, 140), sig_son_fut(sig(U.fut, modele), U.fut)))
    {
        char droite[64], fut[32], note[8];
        nom_son_fut(U.fut, fut, sizeof(fut));
        texte_note(NOTES_FUTS[U.fut], note);
        snprintf(droite, sizeof(droite), "%s · MIDI %s", fut, note);
        titre_piste(NULL, 0, NULL, droite);
    }
    // Un fût qui joue son sample : le fragment des fûts peut dessiner le
    // reste à la place de la forme et des sons du modèle (lot_futs.h).
    if (futs_haut(c))
        return;
    int n;
    const int16_t *t = synthe_son_batterie(U.fut, &n);
    uint32_t sg = sig(sig(sig(sig(U.fut, n), modele), b->muet), c);
    for (int k = 0; k < NB_SONS_FUT; k++)
        sg = sig(sg, son[k]);
    if (zone(cle(W_DECOR, 141), sg))
    {
        const int x = 4, y = 37, x0 = x + 6, L = 236, ym = y + 42, A = 28;
        sous(x, y, 248, 86);
        d_panneau(x, y, 248, 86, 4, C_FACADE, C_CASE);
        tx(x + 6, y + 11, &POLICE_CAPITALE, C_LEGENDE, "FORME DU SON");
        d_rect(x0, ym, L, 1, C_CASE);
        // Le plus grand écart de chaque colonne, et l'enveloppe : la plus
        // grande crête d'ici à la fin, adoucie.
        static int8_t crete[236];
        couleur_t aire = melange(C_FACADE, c, 10);
        for (int i = 0; i < L; i++)
        {
            int a = i * n / L, z = (i + 1) * n / L;
            int bas = 0, haut = 0;
            for (int j = a; j < z; j++)
            {
                if (t[j] < bas)
                    bas = t[j];
                if (t[j] > haut)
                    haut = t[j];
            }
            int yh = ym - haut * A / 32768, yb = ym - bas * A / 32768;
            d_rect(x0 + i, yh, 1, yb - yh + 1, aire);
            crete[i] = (int8_t)((haut > -bas ? haut : -bas) * A / 32768);
        }
        int maxi = 0;
        for (int i = L - 1; i >= 0; i--)
        {
            if (crete[i] > maxi)
                maxi = crete[i];
            crete[i] = (int8_t)maxi;
        }
        int py = 0;
        for (int i = 0; i < L && n > 0; i++)
        {
            int somme = 0, k = 0;
            for (int j = i - 3; j <= i + 3; j++)
                if (j >= 0 && j < L)
                {
                    somme += crete[j];
                    k++;
                }
            int yy = ym - somme / k;
            if (i)
                d_ligne(x0 + i - 1, py, x0 + i, yy, c);
            py = yy;
        }
        // L'échelle du temps
        int ms = (int)((int64_t)n * 1000 / FREQ_ECH);
        for (int k = 0; k < 3; k++)
            d_rect(x0 + k * 118, y + 73, 1, 3, C_CREUX);
        tx(x0, y + 82, &POLICE_PETITE, C_LEGENDE, "0");
        txf(x0 + 118, y + 82, &POLICE_PETITE, C_LEGENDE, "%d ms", ms / 2);
        char fin[16];
        snprintf(fin, sizeof(fin), "%d ms", ms);
        tx_d(x + 242, y + 82, &POLICE_PETITE, C_LEGENDE, fin);
        d_clip_tout();
    }
    // Ses sons sur 210 de large (cinq de 40, ou les six du kick de 33), le choisi éclairé
    if (zone(cle(W_DECOR, 147), sig(U.fut, modele)))
    {
        sous(0, 124, LARGEUR, 20);
        tx(6, 138, &POLICE_CAPITALE, C_LEGENDE, "SONS");
        const int nb = nb_modeles_fut(U.fut), l = (212 - 2 * nb) / nb;
        for (int m = 0; m < nb; m++)
        {
            bool sel = m == modele;
            int x = 40 + m * (l + 2);
            d_arrondi(x, 127, l, 15, 3, sel ? melange(C_FACADE, c, 4) : C_FACADE);
            d_cadre(x, 127, l, 15, 3, sel ? c : C_CASE);
            tx_c(x, 138, l, &POLICE_PETITE, sel ? C_TEXTE : C_SECOND, NOMS_MODELES[U.fut][m]);
        }
        d_clip_tout();
    }
    // Ses valeurs : Accord, Déclin, Timbre, Volume, Écho ; celle que règle
    // le curseur en bas est éclairée.
    int eclaire = -1;
    for (int k = 0; k < 3; k++)
        if (U.focus_haut == cle(W_CHAMP, F_SON + k))
            eclaire = k;
    if (U.focus_haut == cle(W_CHAMP, F_F_VOLUME + U.fut))
        eclaire = 3;
    if (U.focus_haut == cle(W_CHAMP, F_F_ECHO + U.fut))
        eclaire = 4;
    uint32_t sr = sig(sig(sig(sig(U.fut, modele), b->echo[U.fut]), eclaire), 5);
    for (int k = 0; k < NB_SONS_FUT; k++)
        sr = sig(sr, son[k]);
    if (zone(cle(W_DECOR, 146), sr))
    {
        static const char *const NOMS[5] = { "ACCORD", "DÉCLIN", "TIMBRE", "VOLUME", "ÉCHO" };
        sous(0, 146, LARGEUR, 30);
        for (int k = 0; k < 5; k++)
        {
            int x = 4 + k * 50;
            char v[16];
            if (k < NB_SONS_FUT)
                batterie_texte(U.fut, modele, k, son[k], v);
            else
                sprintf(v, "%d", b->echo[U.fut]);
            const char *u = separer_unite(v);
            d_panneau(x, 147, 48, 27, 4, C_FACADE, C_CASE);
            if (k == eclaire)
                d_cadre(x, 147, 48, 27, 4, melange(C_FACADE, c, 7));
            tx(x + 5, 157, &POLICE_CAPITALE, k == eclaire ? c : C_LEGENDE, NOMS[k]);
            valeur_unite(x + 5, 169, v, u);
        }
        d_clip_tout();
    }
}

// La batterie (l'aiguillage : HAUTS_SON, page_son.h) : l'ancien écran du haut, en attendant ; un fût en sample compris (futs_haut).
static void bande_fut(void)
{
    char t[96] = "";
    nom_son_fut(U.fut, t, sizeof(t));
    bande_son(U.piste, NULL, t);
}

static void haut_fut(void)
{
    haut_son_batterie();
}
