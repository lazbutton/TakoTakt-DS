// TakoTakt avec la pieuvre. Live › Tenir (dans le code : Gestes), Mixage. Fiche P15 (avec lot_nuage.h).

// Tenir : le filtre au stylet (le centre, c'est le son tel qu'il est ; il y revient au relâcher), sur les pistes choisies ; Break, Roulement et
// Écho, à tenir au doigt ou par Y, X et B. En haut, le ruban (dessins/tenus.h) montre ce qu'on tient. Ce qui attend la mesure se consume comme
// sur Jouer (`meche`, page_jouer.h).
//
// (La place du filtre et celle des gestes viennent du fragment du nuage, qui serre la page quand son carré est là : lot_nuage.h.)

// Deux axes, d'un bout à l'autre de la course, un petit trait à chaque bout ; b à 0 : un seul, couché.
static void axes(const vue_t *V, int cx, int cy, int a, int b)
{
    const vue_t F = vue_gras(V, PART(0.6));
    if (b)
    {
        ligne(&F, PX(cx), PX(cy - b), PX(cx), PX(cy + b), FOND);
        for (int s = -1; s <= 1; s += 2)
            ligne(&F, PX(cx - 3), PX(cy + s * b), PX(cx + 3), PX(cy + s * b), GRIS_MOT);
    }
    ligne(&F, PX(cx - a), PX(cy), PX(cx + a), PX(cy), FOND);
    for (int s = -1; s <= 1; s += 2)
        ligne(&F, PX(cx + s * a), PX(cy - 3), PX(cx + s * a), PX(cy + 3), GRIS_MOT);
}

// Le rond du stylet, en PX ; il vide ce qui est sous lui.
static void stylet(const vue_t *V, int x, int y, bool tenu)
{
    vider(V, (x + 32) / PX(1) - 5, (y + 32) / PX(1) - 5, 10, 10);
    anneau(V, x, y, tenu ? PX(5) : PX(4), tenu ? BLANC : GRIS_MOT);
}

// Le stylet qui glisse se redessine à chaque image ; quand le processeur manque de place, une sur deux (envoyer l'écran coûte autant que le
// tracer). Vrai : c'est l'heure. `ms` : quand on l'a fait.
static bool doigt_du(uint32_t *ms)
{
    const uint32_t ici = horloge_ms();
    if (charge_totale() > 72 && ici - *ms < 30)
        return false;
    *ms = ici;
    return true;
}

// Le pavé du filtre, dans le rectangle (x, y, l, h) seulement : le stylet qui glisse ne fait refaire que là où il était et là où il est.
static void peindre_xy(const char *valeur, bool tenu, int px, int py, int x, int y, int l, int h)
{
    const place_t c = nuage_place_xy(0);
    const bool serre = nuage_la();
    const vue_t V = place_neuve(BAS, x, y, l, h), F = vue_gras(&V, PART(0.6));
    const int cx = c.x + c.l / 2, cy = c.y + c.h / 2, bas = serre ? 73 : 111, droite = c.x + c.l - 6;
    const bool au_stylet = px > PX(x - 7) && px < PX(x + l + 7) && py > PX(y - 7) && py < PX(y + h + 7);      // (la bande de la valeur ne le touche pas toujours)
    if (y < 17 && x < cx)
        lib(&V, PX(8), PX(8), dire("Filtre"), tenu ? BLANC : CLAIR, GAUCHE);
    if (y < 17 && x + l > cx)
        lib(&V, PX(droite), PX(8), valeur, U.cibles & 15 ? BLANC : GRIS_MOT, DROITE);
    axes(&V, cx, cy, serre ? 54 : 70, serre ? 24 : 46);
    if (y + h > bas && x < cx)
        lib(&V, PX(8), PX(bas), dire("sombre"), FAIBLE, GAUCHE);
    if (y + h > bas && x + l > cx)
        lib(&V, PX(droite), PX(bas), dire("clair"), FAIBLE, DROITE);
    if (tenu)
    {
        ligne(&F, PX(cx), PX(cy), px, py, CLAIR);
        if (!serre)
            point_gris(&V, PX(cx), PX(cy), GRIS_MOT, 256);
    }
    if (tenu || serre)
    {
        if (au_stylet)
            stylet(&V, px, py, tenu);
    }
    else
        anneau(&V, PX(cx), PX(cy), PX(4), GRIS_MOT);
}

static void pave_xy(void)
{
    static int vx, vy;                                          // où le pavé le montre
    static uint32_t ms;
    static struct { int16_t px, py; char valeur[32]; } XY;      // ce qui est tracé
    const place_t c = nuage_place_xy(0);
    const bool tenu = U.xy_tenu || U.xy_x || U.xy_y;
    if (!tenu || doigt_du(&ms))
    {
        vx = U.xy_x;
        vy = U.xy_y;
    }
    ajouter(W_XY, 0, c.x, c.y, c.l, c.h);
    const bool tout = zone(cle(W_XY, 0), sig(sig(U.cibles, tenu), c.l)), bouge = zone(cle(W_DECOR, 218), sig(vx, vy));
    if (!tout && !bouge)
        return;
    const int cx = c.x + c.l / 2, cy = c.y + c.h / 2, px = PX(cx) + PX(c.l / 2 - 7) * vx / 69, py = PX(cy) + PX(c.h / 2 - 7) * vy / 51;
    char t[32] = "";
    if (tenu && (U.cibles & 15))
        snprintf(t, sizeof(t), "%+d · %+d", vx * 2 / 3, -vy * 4 / 3);
    else if (tenu)
        snprintf(t, sizeof(t), "%s", dire("aucune piste"));
    if (tout)
        peindre_xy(t, tenu, px, py, c.x, c.y, c.l, c.h);
    else
    {
        // Du centre au stylet, avant et après ; et la valeur, en haut à droite
        const int x0 = maxi(mini(cx, mini(px, XY.px) / PX(1)) - 8, c.x), x1 = mini(maxi(cx, maxi(px, XY.px) / PX(1)) + 8, c.x + c.l);
        const int y0 = maxi(mini(cy, mini(py, XY.py) / PX(1)) - 8, c.y), y1 = mini(maxi(cy, maxi(py, XY.py) / PX(1)) + 8, c.y + c.h);
        peindre_xy(t, tenu, px, py, x0, y0, x1 - x0, y1 - y0);
        if (strcmp(t, XY.valeur))
            peindre_xy(t, tenu, px, py, cx - 8, c.y, c.x + c.l - cx + 8, 13);
    }
    XY.px = (int16_t)px;
    XY.py = (int16_t)py;
    memcpy(XY.valeur, t, sizeof(t));
}

// Un geste dans une petite case : son nom, puis sa touche ou ce qu'il fait. `temps` : il est lâché, et ne se défait qu'à la mesure.
static void geste_serre(place_t c, const char *nom, const char *quoi, bool tenu, bool sert, int temps)
{
    const vue_t V = place_neuve(BAS, c.x, c.y, c.l, c.h), A = vue_teinte(&V, temps ? AMBRE : ENCRE);
    const int cx = PX(c.x) + PX(c.l) / 2, demi = c.l < 58 ? 21 : 24, taille = c.l >= 58 && largeur_mot(MOT_10, nom) < PX(2 * demi) ? MOT_10 : MOT_7;
    mot(&A, taille, cx, PX(c.y + 5), nom, tenu || temps ? BLANC : sert ? CLAIR : FAIBLE, MILIEU);
    lib(&V, cx, PX(c.y + 19), quoi, FAIBLE, MILIEU);
    if (temps)
        meche(&V, c.x + c.l / 2 - demi, c.x + c.l / 2 + demi, c.y + 30, temps);
    else
        dessous(&V, cx - PX(demi), cx + PX(demi), PX(c.y + 30), tenu ? BLANC : ETEINT);
}

// La coupure lâchée : le kick et la basse reviennent au premier temps de la mesure suivante.
static bool break_attend(void)
{
    return !U.geste[GESTE_BREAK] && (U.break_coupes & seq_coupures_en_attente() & JOUENT_TOUT);
}

static void geste_pad(int g)
{
    static const char *const NOMS[NB_GESTES] = { "Break", "Roulement", "Écho" }, *const QUOI[NB_GESTES] = { "kick et basse", "caisse 1/16", "Envoi" };
    static const char *const TOUCHES_G[NB_GESTES] = { "Y", "X", "B" };
    const place_t c = nuage_place_geste(g);
    const bool tenu = U.geste[g];
    const int temps = g == GESTE_BREAK && break_attend() ? temps_mesure() : 0;
    ajouter(W_GESTE, g, c.x, c.y, c.l, c.h);
    if (!zone(cle(W_GESTE, g), sig(sig(sig(sig(g, tenu), c.x), c.l), temps)))
        return;
    if (c.l < 80)
    {   // serré (le carré du nuage est là)
        geste_serre(c, dire(NOMS[g]), TOUCHES_G[g], tenu, true, temps);
        return;
    }
    const vue_t V = place_neuve(BAS, c.x, c.y, c.l, c.h), A = vue_teinte(&V, temps ? AMBRE : ENCRE);
    mot(&A, MOT_10, PX(172), PX(c.y + 4), dire(NOMS[g]), tenu || temps ? BLANC : CLAIR, GAUCHE);
    lib(&A, PX(172), PX(c.y + 18), dire(temps ? "Mesure suivante" : QUOI[g]), temps ? BLANC : FAIBLE, GAUCHE);
    lib(&V, PX(248), PX(c.y + 6), TOUCHES_G[g], GRIS_MOT, DROITE);
    if (temps)
        meche(&V, 172, 248, c.y + 31, temps);
    else
        dessous(&V, PX(172), PX(248), PX(c.y + 31), tenu ? BLANC : ETEINT);
}

// Une piste que visent le filtre et l'écho.
static void cible_filtre(int t)
{
    const int x = 4 + t * 62, y = 124, l = 58, h = 28;
    ajouter(W_CIBLE, t, x, y, l, h);
    const bool choisi = U.cibles >> t & 1;
    if (!zone(cle(W_CIBLE, t), sig(t, choisi)))
        return;
    const vue_t V = place_neuve(BAS, x, y, l, h), T = vue_teinte(&V, choisi ? TEINTES_PISTES[t] : ENCRE);
    lib(&V, PX(x + 29), PX(135), dire(NOMS_PISTES[t]), choisi ? BLANC : GRIS_MOT, MILIEU);
    dessous(&T, PX(x + 5), PX(x + 53), PX(147), choisi ? BLANC : ETEINT);
}

static void page_gestes(void)
{
    pave_xy();
    for (int g = 0; g < NB_GESTES; g++)
        geste_pad(g);
    for (int t = 0; t < NB_PISTES; t++)
        cible_filtre(t);
    nuage_dessiner();           // son carré et ses deux gestes, s'il est là (lot_nuage.h)
}

// --- Live › Mixage : six tranches, les quatre pistes, toute la batterie et le général -----------------------------------------------------------
// Chacune : l'écho (le niveau de l'écho pour le général) à glisser, le volume (un curseur qui suit le stylet), couper.

#define MIX_HAUT 64             // la course du curseur
#define MIX_BAS 124

static int champ_echo_de(int i)
{
    return i == 5 ? F_ECHO_N : F_MIX_ECHO + i;
}

static int champ_volume_de(int i)
{
    return i == 5 ? F_VOLUME : F_MIX_VOLUME + i;
}

static void tranche_mix(int i)
{
    const int x = 4 + i * 42, l = 40, cx = x + 20, ide = champ_echo_de(i), idv = champ_volume_de(i);
    const bool general = i == 5, coupe = !general && est_coupe(i), hors = coupe && !(P->scenes[scene_courante()].jouent >> i & 1);
    const int teinte = general || coupe ? ENCRE : TEINTES_PISTES[i];
    char t[12];

    // Le nom, de la teinte de la piste ; barré quand on l'a coupée, éteint hors de la scène (comme les pads)
    if (zone(cle(W_DECOR, 210 + i), sig(sig(coupe, hors), 1)))
    {
        const vue_t V = place_neuve(BAS, x, 0, l, 20), T = vue_teinte(&V, teinte);
        const char *nom = general ? dire("Général") : dire_pour(NOMS_PISTES[i], "mixage");
        if (coupe && !hors)
            mot_barre(&V, MOT_7, PX(cx), PX(6), nom, FAIBLE, MILIEU);
        else
            lib(&V, PX(cx), PX(6), nom, hors ? FAIBLE : BLANC, MILIEU);
        dessous(&T, PX(x + 8), PX(x + 32), PX(17.5), coupe ? ETEINT : BLANC);
    }

    // L'écho : un nombre, à glisser
    const int e = champ_lire(ide);
    const bool fe = focus(W_CHAMP, ide);
    ajouter(W_CHAMP, ide, x, 20, l, 26);
    if (zone(cle(W_CHAMP, ide), sig(sig(e, fe), i)))
    {
        const vue_t V = place_neuve(BAS, x, 20, l, 26);
        if (fe)
            croix_cadre(&V, x, 20, l, 26);
        lib(&V, PX(cx), PX(23), dire(general ? "Niveau" : "Écho"), FAIBLE, MILIEU);
        lib(&V, PX(cx), PX(34), nombre(t, e, false), CLAIR, MILIEU);
    }

    // Le volume : sa valeur, la course, le curseur
    const int v = champ_lire(idv);
    const bool fv = focus(W_CHAMP, idv);
    ajouter(W_CHAMP, idv, x, 46, l, 82);
    if (zone(cle(W_CHAMP, idv), sig(sig(sig(v, fv), coupe), i)))
    {
        const vue_t V = place_neuve(BAS, x, 46, l, 82), F = vue_gras(&V, PART(0.6)), G = vue_gras(&V, PART(1.4));
        vue_t T = vue_gras(&V, PART(0.8));
        T.teinte = (uint8_t)teinte;
        if (fv)
            croix_cadre(&V, x, 46, l, 82);
        mot(&V, MOT_10, PX(cx), PX(49), nombre(t, v, false), coupe ? FAIBLE : BLANC, MILIEU);
        const int y = PX(MIX_BAS) - PX(MIX_BAS - MIX_HAUT) * v / 127;
        ligne(&F, PX(cx), PX(MIX_HAUT), PX(cx), PX(MIX_BAS), ETEINT);
        ligne(&T, PX(cx), y, PX(cx), PX(MIX_BAS), coupe ? FAIBLE : BLANC);
        vider(&V, cx - 10, (y + 32) / PX(1) - 3, 20, 6);
        ligne(&G, PX(cx - 9), y, PX(cx + 9), y, coupe ? GRIS_MOT : BLANC);
    }

    // Couper (à la mesure ; L tenu : tout de suite). Une piste hors de la scène : OUT
    if (!general)
    {
        const int temps = seq_coupures_en_attente() >> i & 1 ? temps_mesure() : 0;
        vue_t V;
        if (!bouton_neuf(B_MIX_COUPER + i, x, 130, l, 26, sig(sig(coupe, hors), temps), &V))
            return;
        const vue_t A = vue_teinte(&V, temps ? AMBRE : ENCRE);
        lib(&A, PX(cx), PX(138), dire(hors ? "Hors" : "Couper"), temps || (coupe && !hors) ? BLANC : hors ? FAIBLE : GRIS_MOT, MILIEU);
        if (temps)
            meche(&V, cx - 14, cx + 14, 150, temps);
        else if (coupe && !hors)
            dessous(&V, PX(cx - 14), PX(cx + 14), PX(150), BLANC);
        return;
    }
    if (zone(cle(W_DECOR, 216), 1))
    {
        const vue_t V = place_neuve(BAS, x, 130, l, 26);
        lib(&V, PX(cx), PX(138), dire_pour("Sortie", "mixage"), FAIBLE, MILIEU);
    }
    // Ce qui sort, à gauche et à droite, contre le curseur du général (redessiné après lui) ; blanc près du maximum
    const int hg = hauteur_niveau(U.ng), hd = hauteur_niveau(U.nd);
    if (zone(cle(W_DECOR, 217), sig(sig(sig(sig(hg, hd), v), fv), coupe)))
    {
        const vue_t V = place_neuve(BAS, cx + 10, MIX_HAUT - 2, 6, MIX_BAS - MIX_HAUT + 4), F = vue_gras(&V, PART(0.6));
        for (int k = 0; k < 2; k++)
        {
            const int n = k ? hd : hg;
            if (n)
                ligne(&F, PX(cx + 11 + 3 * k), PX(MIX_BAS), PX(cx + 11 + 3 * k), PX(MIX_BAS) - PX(MIX_BAS - MIX_HAUT) * n / 33, n >= 30 ? BLANC : CLAIR);
        }
    }
}

static void page_mixage(void)
{
    for (int i = 0; i < 6; i++)
        tranche_mix(i);
}

// La valeur d'un champ de la table de mixage touché en (px, py) : l'écho
// suit le stylet d'un bord à l'autre, le volume la course du curseur.
static bool champ_mix(int id)
{
    return (id >= F_MIX_VOLUME && id < F_MIX_ECHO + NB_PISTES + 1)
           || (U.page == PAGE_MIXAGE && (id == F_VOLUME || id == F_ECHO_N));
}

static void toucher_mix(const widget_t *w, int px, int py)
{
    bool echo = w->id == F_ECHO_N || (w->id >= F_MIX_ECHO && w->id < F_MIX_ECHO + NB_PISTES + 1);
    // (le curseur se tient deux pixels au-dessus de la pointe : on le voit)
    int v = echo ? (px - (w->x + 5)) * 127 / 30 : (MIX_BAS + 2 - py) * 127 / (MIX_BAS - MIX_HAUT);
    v = borner(v, 0, 127);
    if (v != champ_lire(w->id))
        champ_ecrire(w->id, v);
}

// --- L'écran du haut de Tenir -----------------------------------------------------------------------------------------------------------------

// Un geste se voit tout de suite : pris ou lâché, l'image suivante le montre ; le stylet qui glisse, vingt par seconde tant que le processeur a
// de la place (dix sinon : la cadence).
static void suivre_le_doigt(uint32_t gestes, uint32_t place)
{
    static uint32_t gestes_vus, place_vue, ms;
    const uint32_t ici = horloge_ms();
    if (gestes == gestes_vus && (place == place_vue || ici - ms < 50 || charge_totale() > 64))
        return;
    gestes_vus = gestes;
    place_vue = place;
    ms = ici;
    cadence_oublier();
}

static void haut_tenus(void)
{
    const bool joue = seq_joue(), vise = U.cibles & 15;
    if (haut_attend())
        return;
    const int a = joue ? seq_scene_en_attente() : SCENE_AUCUNE;
    // Ce que reçoit le synthé (appliquer_gestes) : sans piste visée, ni filtre ni écho
    tenus_t Q = { .tenu = { vise && (U.xy_tenu || U.xy_x || U.xy_y), U.geste[GESTE_BREAK], U.geste[GESTE_ROULEMENT], vise && U.geste[GESTE_ECHO] },
                  .x = (int16_t)(U.xy_x * 256 / 69), .y = (int16_t)(-U.xy_y * 256 / 51), .retour = break_attend(), .arret = !joue };
    if (joue && (Q.tenu[1] || Q.retour))
        Q.temps = (uint8_t)temps_mesure();
    char quand[24], attend[48] = "";
    if (a != SCENE_AUCUNE)
    {
        texte_dans(quand, sizeof(quand), seq_scene_reste());
        snprintf(attend, sizeof(attend), "%s %s", suite_dite(a), quand);
        Q.attend = attend;
    }
    uint32_t s = sig_texte(sig(sig(sig(sig(Q.x, Q.y), Q.retour), Q.temps), joue), attend);
    for (int i = 0; i < 4; i++)
        s = sig(s, Q.tenu[i]);
    const etat_t E = { .actif = -1, .piste = -1, .cachette = (uint8_t)elle(), .plus = &Q };
    if (haut_du(dessin_tenus, &E, s, joue))
        haut_dessin(dessin_tenus, &E);
}

static void haut_gestes(void)
{
    uint32_t g = U.xy_tenu;
    for (int k = 0; k < NB_GESTES_TOUS; k++)
        g |= (uint32_t)U.geste[k] << (k + 1);
    suivre_le_doigt(g, nuage_au_doigt(sig(U.xy_x, U.xy_y)));
    if (!nuage_haut())          // le stylet sur une table ou un nuage (lot_nuage.h)
        haut_tenus();
    bande_live();
}
