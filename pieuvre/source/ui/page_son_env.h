// TakoTakt avec la pieuvre. Compo › Son : l'écran du haut des enveloppes et des LFO. Fiche P21.

// Une enveloppe dans « l » colonnes de « hauteur » pixels : le haut de chacune, de 0 (en
// bas) à « hauteur » ; −1 passé la fin du relâchement. Sa forme est celle qu'on entend :
// l'attaque droite, la tenue, le déclin et le relâchement qui s'aplatissent, sa courbe
// par-dessus. Les temps ne sont pas à l'échelle : chacun a sa largeur, de 4 à 24.
static void tracer_enveloppe(const uint8_t *p, const uint8_t cases[8], int l, int hauteur, int8_t *haut)
{
    // e^(−3 u), ramenée de 1 à 0, en seize pas
    static const uint8_t CHUTE[17] = { 255, 206, 166, 132, 104, 81, 62, 47, 34, 25, 17, 11, 8, 5, 3, 1, 0 };
    const int maintien = p[cases[2]] * 255 / 127, tenue = p[cases[4]], courbe = p[cases[5]] - 64;
    const int fin[5] = { 4 + p[cases[0]] * 20 / 127, tenue ? 2 + tenue * 14 / 127 : 0, 4 + p[cases[1]] * 20 / 127, 16,
                         4 + p[cases[3]] * 20 / 127 };
    int x = 0;
    for (int e = 0; e < 5; e++)
        for (int i = 0; i < fin[e] && x < l; i++, x++)
        {
            const int u = i * 16 * 256 / fin[e], k = u >> 8;
            const int chute = CHUTE[k] + (((CHUTE[k + 1] - CHUTE[k]) * (u & 255)) >> 8);
            int v = 255;
            if (e == 0)
                v = i * 255 / fin[0];
            else if (e == 2)
                v = maintien + (255 - maintien) * chute / 255;
            else if (e == 3)
                v = maintien;
            else if (e == 4)
                v = maintien * chute / 255;
            v += v * (255 - v) / 255 * courbe / 64;
            haut[x] = (int8_t)((v * hauteur + 127) / 255);
        }
    if (x < l)
        haut[x++] = 0;
    for (; x < l; x++)
        haut[x] = -1;
}

// Les trois enveloppes : celle de la sous-page choisie pleine, dans la couleur de la
// piste ; derrière, en sombre, les autres que le son entend.
static void haut_son_env(const uint8_t *p, couleur_t c, bool eclaire)
{
    const int choisie = sous_page_de(GROUPE_ENV);
    uint32_t sg = sig(sig(sig(c, eclaire), 3), choisie);
    for (int e = 0; e < 3; e++)
        for (int k = 0; k < 8; k++)
            sg = sig(sg, p[SOUS_PAGES[GROUPE_ENV][e].p[k]]);
    sg = sig(sig(sg, sous_page_sert(GROUPE_ENV, 1)), sous_page_sert(GROUPE_ENV, 2));
    const char *nom = nom_sous_page(GROUPE_ENV, choisie);
    if (!zone(cle(W_DECOR, 144), sig_texte(sg, nom)))
        return;
    enum { L = 110, H = 40 };
    const int x = 4, y = 108, x0 = x + 6, bas = y + 60;
    panneau_haut(x, y, 122, 68, "ENVELOPPES", nom, eclaire, c);
    d_rect(x0, bas, L, 1, C_CASE);
    int8_t haut[L];
    // L'aire de la choisie d'abord, puis les traits des autres, et le sien par-dessus.
    for (int tour = 0; tour < 4; tour++)
    {
        const int e = tour == 0 || tour == 3 ? choisie : (tour - 1 >= choisie ? tour : tour - 1);
        if (e != choisie && !sous_page_sert(GROUPE_ENV, e))
            continue;
        tracer_enveloppe(p, SOUS_PAGES[GROUPE_ENV][e].p, L, H, haut);
        if (!tour)
            for (int i = 0; i < L && haut[i] >= 0; i++)
                d_rect(x0 + i, bas - haut[i], 1, haut[i], melange(C_FACADE, c, 3));
        else
            for (int i = 1; i < L && haut[i] >= 0; i++)
                tracer(x0 + i - 1, bas - haut[i - 1], x0 + i, bas - haut[i], e == choisie ? c : melange(C_FACADE, c, 7));
    }
    d_clip_tout();
}

// Une forme de LFO à une place de son tour (0 à 255), de −a à a, comme au synthé
// (lfo_suivant) ; « tour » : lequel, pour les deux formes au hasard.
static int forme_lfo(int forme, int ph, int tour, int a)
{
    static const int8_t HASARD[4] = { -70, 95, 20, -110 };      // sur 127
    switch (forme)
    {
        case 0: return ph < 128 ? a - ph * 2 * a / 128 : -a + (ph - 128) * 2 * a / 128;
        case 1: return ph < 128 ? a : -a;
        case 2: return a - ph * 2 * a / 256;
        case 3: return HASARD[tour & 3] * a / 127;
        case 5: return -a + ph * 2 * a / 256;
        case 6:
        {
            const int de = HASARD[tour & 3], vers = HASARD[(tour + 1) & 3], d = ph * ph / 256 * (768 - 2 * ph) / 256;
            return (de + (vers - de) * d / 256) * a / 127;
        }
        case 7:
        {
            const int r = 256 - ph;
            return a - 2 * a * (r * r / 256 * r / 256) / 256;
        }
        default: return (int)(a * sinf(ph * 6.2831853f / 256.0f));
    }
}

// Le LFO choisi : sa forme sur deux tours (quatre au hasard), qui s'ouvre s'il entre en
// fondu, et ce qu'il mène ; derrière, en sombre, l'autre s'il mène quelque chose.
static void haut_son_lfo(const uint8_t *p, couleur_t c, bool eclaire)
{
    const int choisi = sous_page_de(GROUPE_LFO);
    const bool autre = sous_page_sert(GROUPE_LFO, !choisi);
    uint32_t sg = sig(sig(sig(sig(c, eclaire), 4), choisi), autre);
    for (int e = 0; e < 2; e++)
        for (int k = 0; k < 8; k++)
            sg = sig(sg, p[SOUS_PAGES[GROUPE_LFO][e].p[k]]);
    const uint8_t *lui = SOUS_PAGES[GROUPE_LFO][choisi].p;
    const char *timbre = nom_reglage(lui[7]);
    if (!zone(cle(W_DECOR, 145), sig_texte(sg, timbre)))
        return;
    char forme[16], vit[16], droite[40];
    synthe_texte_valeur(lui[0], p[lui[0]], forme);
    const int allure = p[lui[2]] ? lui[2] : lui[1];     // calé au tempo, ou à sa vitesse
    synthe_texte_valeur(allure, p[allure], vit);
    snprintf(droite, sizeof(droite), "%s · %s", forme, vit);
    const int x = 130, y = 108;
    panneau_haut(x, y, 122, 68, nom_sous_page(GROUPE_LFO, choisi), droite, eclaire, c);
    const int x0 = x + 6, L = 110, ym = y + 26, A = 9;
    d_rect(x0, ym, L, 1, C_CASE);
    for (int passe = autre ? 0 : 1; passe < 2; passe++)
    {
        const uint8_t *q = SOUS_PAGES[GROUPE_LFO][passe ? choisi : !choisi].p;
        const int f = p[q[0]], tours = f == 3 || f == 6 ? 4 : 2;
        const bool fondu = p[q[3]] > 1;
        int py = 0;
        for (int i = 0; i <= L; i++)
        {
            const int t = i * tours * 256 / L;
            int v = forme_lfo(f, i == L ? 255 : t & 255, i == L ? tours - 1 : t >> 8, A);
            if (fondu)
                v = v * i / L;
            const int yy = ym - v;
            if (i)
                tracer(x0 + i - 1, py, x0 + i, yy, passe ? c : melange(C_FACADE, c, 6));
            py = yy;
        }
    }
    // Ce qu'il mène, et de combien
    static const char *const NOMS[4] = { "Haut.", "Filtre", "Vol.", NULL };
    for (int k = 0; k < 4; k++)
    {
        const int v = p[lui[4 + k]], xk = x + 6 + k * 28;
        tx(xk, y + 50, &POLICE_PETITE, v ? C_SECOND : C_LEGENDE, NOMS[k] ? NOMS[k] : (!strcmp(timbre, "Largeur") ? "Larg." : timbre));
        txf(xk, y + 63, &POLICE_FORTE, v ? C_TEXTE : C_LEGENDE, "%d", v);
    }
    d_clip_tout();
}

// L'écran du haut des deux onglets (l'aiguillage : HAUTS_SON, page_son.h) : l'ancien, en attendant.
static void bande_env(void)
{
    bande_resume();
}

static void haut_env(void)
{
    haut_son_avant();
}

static void bande_lfo(void)
{
    bande_resume();
}

static void haut_lfo(void)
{
    haut_son_avant();
}
