// TakoTakt avec la pieuvre. Compo › Son : l'écran du haut d'une piste qui joue un sample. Fiche P23 (avec lot_grain.h).

// Une piste à sample : l'onde de sa zone du milieu, le trait où commence la
// boucle, ses zones et leurs racines, son poids. S'il manque, pourquoi.
static void haut_son_sample(const uint8_t *p, couleur_t c, bool eclaire)
{
    const sample_vu_t *v = sample_vu();
    const bool sans_tete = p[P_MIX] == DEPART_BOUCLE && v->boucle;
    uint32_t sg = sig(sig(sig(sig(c, eclaire), 5), v->etat), v->zones);
    sg = sig(sig(sig(sig(sig(sg, v->grave), v->aigu), v->debut), v->ko), sans_tete);
    for (int i = 0; i < ONDE_L; i++)
        sg = sig(sg, v->onde[i]);
    if (!zone(cle(W_DECOR, 142), sg))
        return;
    char droite[24] = "", t[16];
    if (v->zones)
    {
        char n1[8], n2[8];
        texte_note(v->grave, n1);
        texte_note(v->aigu, n2);
        snprintf(droite, sizeof(droite), v->zones > 1 ? "%s – %s" : "%s", n1, n2);
    }
    const int x = 4, y = 37, ym = y + 32;
    panneau_haut(x, y, 122, 68, "SAMPLE", droite, eclaire, c);
    if (v->ko)
        tx_d(x + 116, y + 63, &POLICE_PETITE, C_LEGENDE, texte_ko(v->ko, t));
    if (v->etat != SAMPLE_PRET)
    {
        tx_c(x, y + 32, 122, &POLICE_TEXTE, C_ALERTE, v->etat == SAMPLE_LOURD ? "Trop lourd"
                                                       : v->etat == SAMPLE_ILLISIBLE ? "Illisible" : "Absent de la carte");
        tx_c(x, y + 45, 122, &POLICE_PETITE, C_LEGENDE, "Les oscillateurs jouent");
        d_clip_tout();
        return;
    }
    // La tête en sombre quand les notes partent de la boucle
    for (int i = 0; i < ONDE_L; i++)
        d_rect(x + 6 + i * 2, ym - v->onde[i], 1, 2 * v->onde[i] + 1,
               sans_tete && i < v->debut ? melange(C_FACADE, c, 5) : c);
    if (v->debut && v->debut < ONDE_L)
        for (int yy = y + 17; yy < y + 48; yy += 4)
            d_rect(x + 6 + v->debut * 2, yy, 1, 2, C_SECOND);
    snprintf(t, sizeof(t), "%d", v->zones);
    valeur_unite(x + 6, y + 63, t, v->zones > 1 ? "zones" : "zone");
    d_clip_tout();
}

// L'onglet Smpl (l'aiguillage : HAUTS_SON, page_son.h) : l'ancien écran du haut, en attendant ; un nuage compris (grain_haut).
static void bande_sample(void)
{
    bande_resume();
}

static void haut_sample(void)
{
    haut_son_avant();
}
