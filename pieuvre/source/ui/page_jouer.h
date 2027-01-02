// TakoTakt avec la pieuvre. Live › Jouer, Scènes ; l'écran du haut de Live. Fiche P14.

// Ce qui attend la mesure se lit de loin : il est en ambre, un tiret dessous. Dans la dernière mesure, ce tiret brûle comme une mèche : il lui
// en reste un quart par temps, et la chose se fait quand il s'éteint. Le mot de la maquette (NEXT BAR, IN 2 BEATS) est à côté.
//
// En haut, la grande roue (dessins/roue.h) : une cabine par scène, le cycle de celle qu'on entend en traits sur la jante ; le nombre est la
// mesure où l'on est, ou, en ambre, ce qui reste avant le départ de la scène demandée. Un break prend sa place : jusqu'au 1.

// Un tiret d'ambre de x0 à x1, avec ce qu'il lui reste à `temps` temps du départ.
static void meche(const vue_t *V, int x0, int x1, int y, int temps)
{
    const int x = x0 + (x1 - x0) * borner(temps, 1, 4) / 4;
    if (x < x1)
        dessous(V, PX(x), PX(x1), PX(y), ETEINT);
    dessous_attend(V, PX(x0), PX(x), PX(y));
}

// Les temps qui restent à la mesure en cours, ou avant la scène qui attend ; quatre au plus.
static int temps_mesure(void)
{
    return mini(temps_avant(MESURE_I - seq_impulsion() % MESURE_I), 4);
}

static int temps_scene(void)
{
    return mini(temps_avant(seq_scene_reste()), 4);
}

// Un bouton de ces deux pages : sa cible, sa croix ; vrai s'il est à redessiner, dans V.
static bool bouton_neuf(int id, int x, int y, int l, int h, uint32_t s, vue_t *V)
{
    ajouter(W_BOUTON, id, x, y, l, h);
    const bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig(s, f)))
        return false;
    *V = place_neuve(BAS, x, y, l, h);
    if (f)
        croix_cadre(V, x, y, l, h);
    return true;
}

// Revenir (une flèche qui tourne), garder (une flèche dans un bac) ; (cx, cy) : leur milieu, en PX.
static void signe_revenir(const vue_t *V, int cx, int cy, int gris)
{
    const vue_t F = vue_gras(V, PART(0.8));
    pt_t A[24];
    trait(&F, A, arc(A, cx, cy, PX(4), PX(4), TOUR(0.2), TOUR(1), 0), gris);
    trait(&F, (pt_t[3]){ pt(cx - PX(4), cy - PX(6)), pt(cx - PX(1), cy - PX(4)), pt(cx - PX(3), cy - PX(1)) }, 3, gris);
}

static void signe_garder(const vue_t *V, int cx, int cy, int gris)
{
    const vue_t F = vue_gras(V, PART(0.8));
    ligne(&F, cx, cy - PX(5), cx, cy + PX(2), gris);
    trait(&F, (pt_t[3]){ pt(cx - PX(3), cy - PX(1)), pt(cx, cy + PX(2)), pt(cx + PX(3), cy - PX(1)) }, 3, gris);
    trait(&F, (pt_t[4]){ pt(cx - PX(5), cy + PX(2)), pt(cx - PX(5), cy + PX(5)), pt(cx + PX(5), cy + PX(5)), pt(cx + PX(5), cy + PX(2)) }, 4, gris);
}

// La suivante telle que l'écran la nomme : une scène, ou la fin du set.
static const char *suite_dite(int s)
{
    return s == SCENE_FIN ? dire_pour("Fin", "départ") : scene_dite(s);
}

// --- Live › Jouer -----------------------------------------------------------------------------------------------------------------
// Rejouer la scène, la suivante en grand, huit pads (les pistes, la batterie, ses trois fûts), revenir à la scène et y garder ce qui joue.

enum { PAD_JOUE, PAD_HORS, PAD_COUPE, PAD_SOLO, PAD_SOURDINE };

static const char *nom_cible(int c)
{
    return c < COUPURE_FUT ? NOMS_PISTES[c] : NOMS_FUTS[c - COUPURE_FUT];
}

static bool cible_sonne(int c)
{
    if (c == PISTE_BATTERIE)
        return batterie_sonne();
    return c >= COUPURE_FUT ? synthe_frappe_en_cours(c - COUPURE_FUT) : MUSIQUE.note[c].tenue;
}

// Le nom de son son dans la signature, puis tel que l'écran l'écrit.
static uint32_t sig_son(uint32_t s, int c)
{
    if (c == PISTE_BATTERIE)
        return s;
    const char *nom = c < NB_PISTES ? nom_son_de(c) : futs_nom_sample(c - COUPURE_FUT);
    return sig(sig_texte(s, nom ? nom : ""), c < NB_PISTES ? 0 : P->batterie.modele[c - COUPURE_FUT]);
}

static const char *son_dit(int c)
{
    if (c < NB_PISTES)
        return nom_son_ecran(c);
    if (c == PISTE_BATTERIE)
        return dire("3 fûts");
    const int f = c - COUPURE_FUT;
    const char *sample = futs_nom_sample(f);     // (lot_futs.h)
    return sample ? sample : dire_modele(f, P->batterie.modele[f]);
}

// Les pas allumés d'une cible dans la page qui joue (en bits), et celui qui
// joue (−1 à l'arrêt).
static uint16_t pas_de_cible(int c, int *tete)
{
    const batterie_t *b = &P->batterie;
    const int t = c < NB_PISTES ? c : PISTE_BATTERIE, joue = seq_pas(t), base = joue >= 0 ? joue / NB_PAS * NB_PAS : 0;
    const int n = mini(NB_PAS, (t < NB_PISTES ? P->pistes[t].longueur : b->longueur) - base);
    *tete = joue >= 0 ? joue % NB_PAS : -1;
    uint16_t m = 0;
    for (int i = 0; i < n; i++)
    {
        const int k = base + i;
        const bool on = c < NB_PISTES ? P->pistes[c].pas[k].on
                        : c == PISTE_BATTERIE ? b->pas[0][k].on || b->pas[1][k].on || b->pas[2][k].on : b->pas[c - COUPURE_FUT][k].on;
        m |= (uint16_t)(on << i);
    }
    return m;
}

// Un des seize pas d'un pad, dans sa colonne : il s'efface et se retrace sans toucher à ses voisins (ils sont à trois pixels et quart).
static void pas_du_pad(int x, int y, int i, bool on, bool tete, int gris, int teinte)
{
    const int c = PX(x + 5) + PX(3.25) * i, a = (c - PX(1.2)) / PX(1), b = (c + PX(1.2)) / PX(1);
    const vue_t V = place_neuve(BAS, a, y + 28, b + 1 - a, 10), F = vue_gras(&V, PART(0.6)), T = vue_teinte(&F, teinte);
    if (tete)
        ligne(&F, c, PX(y + 29), c, PX(y + 36), BLANC);
    else if (on)
        ligne(&T, c, PX(y + 31), c, PX(y + 36), gris);
}

// Un pad : toucher, couper ou rétablir à la mesure (L tenu : tout de suite) ; tenir, le solo. Son nom, blanc quand il joue, éteint hors de la
// scène, barré quand on l'a coupé ; dessous, son son, ou ce qui lui arrive. Le trait du bas est allumé de sa teinte tant qu'il joue, et
// s'épaissit à chaque note ; il est en ambre quand quelque chose l'attend : une coupure, ou la scène demandée, qui le fera entrer ou sortir.
//
// La lecture ne redessine que deux de ses pas et ce trait : le reste est une zone à part. PADS : ce qui est tracé.
static struct { int8_t tete; uint8_t bas; } PADS[NB_COUPURES];

static void pad(int k)
{
    const int x = 4 + (k % 4) * 63, y = 44 + (k / 4) * 47, solo = seq_solo_cible(), w = seq_scene_en_attente();
    ajouter(W_PAD, k, x, y, PAD_L, PAD_H);
    const bool fut = k >= COUPURE_FUT, dans_scene = P->scenes[scene_courante()].jouent >> k & 1;
    const int etat = solo >= 0 ? (solo == k ? PAD_SOLO : fut && solo == PISTE_BATTERIE && !est_coupe(k) ? PAD_JOUE : PAD_SOURDINE)
                               : !est_coupe(k) ? PAD_JOUE : dans_scene ? PAD_COUPE : PAD_HORS;
    const bool eteint = etat == PAD_COUPE || etat == PAD_SOURDINE || etat == PAD_HORS;
    const char *arrive = NULL;                  // ce qui l'attend, puis ce qui lui arrive
    int temps = 0;
    if (seq_coupures_en_attente() >> k & 1)
    {
        arrive = "Mesure suivante";
        temps = temps_mesure();
    }
    else if (w >= 0 && w < P->nb_scenes)
    {
        const bool apres = P->scenes[w].jouent >> k & 1, maintenant = jouent_apres() >> k & 1;
        if (apres != maintenant)
        {
            arrive = apres ? "Entre" : "Sort";
            temps = temps_scene();
        }
    }
    if (etat == PAD_SOLO)
        arrive = "SOLO";
    else if (!temps && k == COUPURE_FUT + FUT_CAISSE && U.geste[GESTE_ROULEMENT])
        arrive = "Roulement";
    else if (!temps && etat == PAD_COUPE)
        arrive = U.geste[GESTE_BREAK] && U.break_coupes >> k & 1 ? "Break" : "Coupé";
    else if (!temps && etat == PAD_HORS)
        arrive = "Hors";
    if (etat == PAD_SOLO)
        temps = 0;
    int tete;
    const uint16_t pas = pas_de_cible(k, &tete);
    if (etat == PAD_HORS)
        tete = -1;                              // il ne joue pas : ses pas se cachent
    const int teinte = eteint ? ENCRE : TEINTES_PISTES[k < NB_PISTES ? k : PISTE_BATTERIE], gris = eteint ? FAIBLE : CLAIR;

    // Le nom, son état, ses pas
    const bool tout = zone(cle(W_PAD, k), sig_son(sig(sig_texte(sig(sig(k, etat), temps > 0), arrive ? arrive : ""), pas), k));
    if (tout)
    {
        const vue_t V = place_neuve(BAS, x, y, PAD_L, 28), A = vue_teinte(&V, AMBRE);
        const char *nom = dire(nom_cible(k));
        if (etat == PAD_COUPE)
            mot_barre(&V, MOT_7, PX(x + 4), PX(y + 6), nom, GRIS_MOT, GAUCHE);
        else
            lib(&V, PX(x + 4), PX(y + 6), nom, eteint ? FAIBLE : BLANC, GAUCHE);
        char t[NOM_MAX + 8];
        bref(t, sizeof(t), son_dit(k), 34);
        lib(temps ? &A : &V, PX(x + 4), PX(y + 17), arrive ? dire(arrive) : t, temps || (arrive && !eteint) ? BLANC : eteint ? FAIBLE : GRIS_MOT, GAUCHE);
        for (int i = 0; i < NB_PAS; i++)
            pas_du_pad(x, y, i, pas >> i & 1 && etat != PAD_HORS, i == tete, gris, teinte);
    }

    // Où en est la lecture, et le trait du bas
    const bool joue = seq_joue() && !eteint && !(fut && solo < 0 && P->batterie.muet);
    const int bas = temps ? temps : joue ? (cible_sonne(k) ? 6 : 5) : 0;
    const bool bouge = zone(cle(W_DECOR, 240 + k), sig(sig(tete, bas), k));
    if (bouge && !tout && tete != PADS[k].tete)
    {
        const int avant = PADS[k].tete;
        if (avant >= 0)
            pas_du_pad(x, y, avant, pas >> avant & 1, false, gris, teinte);
        if (tete >= 0)
            pas_du_pad(x, y, tete, pas >> tete & 1, true, gris, teinte);
    }
    if (tout || (bouge && bas != PADS[k].bas))
    {
        const vue_t V = place_neuve(BAS, x, y + 38, PAD_L, 5), T = vue_teinte(&V, TEINTES_PISTES[k < NB_PISTES ? k : PISTE_BATTERIE]), G = vue_gras(&T, PART(1.5));
        if (temps)
            meche(&V, x + 4, x + 55, y + 40, temps);
        else if (bas == 6)
            ligne(&G, PX(x + 4), PX(y + 40), PX(x + 55), PX(y + 40), BLANC);
        else
            dessous(joue ? &T : &V, PX(x + 4), PX(x + 55), PX(y + 40), joue ? BLANC : ETEINT);
    }
    PADS[k].tete = (int8_t)tete;
    PADS[k].bas = (uint8_t)bas;
}

// Suivante, en grand : la scène d'après et quand elle partirait ; touchée, elle attend son départ (en ambre ; toucher encore : annuler) ; sur la
// dernière scène, la fin du set.
static void bouton_suivante(void)
{
    const int x = 44, y = 2, l = 208, h = 40, a = seq_joue() ? seq_scene_en_attente() : SCENE_AUCUNE;
    const bool attente = a != SCENE_AUCUNE && a != scene_courante();
    const int s = attente ? a : scene_suivante(), temps = attente ? temps_scene() : 0;
    static const char *const DEPARTS[NB_DEPARTS] = { "à la mesure", "aux 4 mesures", "fin du cycle" };
    char quand[24];
    if (attente)
        texte_dans(quand, sizeof(quand), seq_scene_reste());
    else
        snprintf(quand, sizeof(quand), "%s", dire(DEPARTS[borner(P->depart, 0, NB_DEPARTS - 1)]));
    vue_t V;
    if (!bouton_neuf(B_SUIVANTE, x, y, l, h, sig_texte(sig_texte(sig(sig(s, attente), temps), quand), suite_dite(s)), &V))
        return;
    const vue_t A = vue_teinte(&V, attente ? AMBRE : ENCRE);
    const int gris = attente ? BLANC : GRIS_MOT;
    lib(&A, PX(54), PX(6), dire(attente ? "Attend" : "Suivante"), gris, GAUCHE);
    lib(&A, PX(224), PX(6), quand, gris, DROITE);
    mot(&V, FIN_18, PX(54), PX(16), suite_dite(s), BLANC, GAUCHE);
    trait(&V, (pt_t[4]){ pt(PX(232), PX(15)), pt(PX(242), PX(22)), pt(PX(232), PX(29)), pt(PX(232), PX(15)) }, 4, CLAIR);
    ligne(&V, PX(245), PX(15), PX(245), PX(29), CLAIR);
    if (attente)
        meche(&V, 54, 246, 39, temps);
    else
        dessous(&V, PX(54), PX(246), PX(39), ETEINT);
}

static void page_jouer(void)
{
    // Rejouer : la scène repart au début de son cycle
    vue_t V;
    const bool rejoue = seq_joue() && seq_scene_en_attente() == scene_courante();
    if (bouton_neuf(B_REJOUER, 4, 2, 36, 40, rejoue ? temps_scene() : 0, &V))
    {
        ligne(&V, PX(15), PX(15), PX(15), PX(29), CLAIR);
        trait(&V, (pt_t[4]){ pt(PX(29), PX(15)), pt(PX(19), PX(22)), pt(PX(29), PX(29)), pt(PX(29), PX(15)) }, 4, CLAIR);
        if (rejoue)
            meche(&V, 12, 32, 38, temps_scene());
    }
    bouton_suivante();
    for (int k = 0; k < NB_COUPURES; k++)
        pad(k);
    const int n = ecarts();
    if (bouton_neuf(B_REVENIR, 4, 137, 122, 24, (uint32_t)n, &V))
    {
        const vue_t A = vue_teinte(&V, n ? AMBRE : ENCRE);
        signe_revenir(&A, PX(13), PX(149), n ? BLANC : GRIS_MOT);
        char t[32];
        snprintf(t, sizeof(t), n ? "%s · %d" : "%s", dire("Revenir à la scène"), n);
        lib(&A, PX(25), PX(145), t, n ? BLANC : GRIS_MOT, GAUCHE);
    }
    if (bouton_neuf(B_GARDER, 130, 137, 122, 24, 0, &V))
    {
        const int w = lib(&V, PX(248), PX(145), dire("Garder dans la scène"), CLAIR, DROITE);
        signe_garder(&V, PX(248 - 12) - w, PX(149), CLAIR);
    }
}

// --- Live › Scènes ----------------------------------------------------------------------------------------------------------------
// Préparer le set. Le tempo (− et +, glisser, taper) et quand une scène part ; les huit scènes ; la choisie : son cycle, garder ici, renommer.

// Une scène : son rang, qui y joue, son nom, son cycle. Blanche et soulignée, on l'a choisie ; un triangle, elle joue ; pâle, elle est passée ;
// en ambre, elle attend. La première place libre a un plus ; les autres se touchent aussi.
static void carte_scene(int k)
{
    const int x = 4 + (k % 4) * 63, y = 30 + (k / 4) * 48;
    ajouter(W_SCENE, k, x, y, PAD_L, PAD_H);
    const bool existe = k < P->nb_scenes, lecture = existe && seq_joue(), joue = lecture && k == scene_jouee(), jouee = lecture && k < scene_jouee();
    const bool choisie = existe && k == U.scene;
    const int temps = lecture && seq_scene_en_attente() == k ? temps_scene() : 0;
    const scene_t *sc = &P->scenes[k];
    const int g = projet_progression(P, k);
    const bool lettres = projet_scenes_de(P, 0) < P->nb_scenes;
    uint32_t s = sig(sig(sig(sig(sig(sig(k, existe), joue), jouee), choisie), temps), k == P->nb_scenes);
    if (existe)
        s = sig(sig(sig(sig_texte(s, sc->nom), sc->cycle), sc->jouent), lettres ? g + 1 : 0);
    if (!zone(cle(W_SCENE, k), s))
        return;
    const vue_t V = place_neuve(BAS, x, y, PAD_L, PAD_H), F = vue_gras(&V, PART(0.8));
    if (!existe)
    {
        if (k == P->nb_scenes)
            signe_plus(&V, PX(x + 29.5), PX(y + 21.5), GRIS_MOT);
        return;
    }
    char t[NOM_SCENE + 12];
    const int l = lib(&V, PX(x + 4), PX(y + 5), nombre(t, k + 1, false), joue ? BLANC : GRIS_MOT, GAUCHE), xj = PX(x + 8) + l;
    if (joue)
        trait(&F, (pt_t[4]){ pt(xj, PX(y + 5)), pt(xj + PX(5), PX(y + 8.5)), pt(xj, PX(y + 12)), pt(xj, PX(y + 5)) }, 4, BLANC);
    for (int p = 0; p <= NB_PISTES; p++)
    {
        const bool dedans = sc->jouent >> p & 1;
        const vue_t T = vue_teinte(&V, dedans ? TEINTES_PISTES[p] : ENCRE);
        point_gris(&T, PX(x + 30 + p * 6), PX(y + 8.5), dedans ? CLAIR : ETEINT, dedans ? PART(0.9) : PART(0.6));
    }
    snprintf(t, sizeof(t), "%s", scene_dite(k));
    couper_au_bord(t, 52);
    lib(&V, PX(x + 4), PX(y + 16), t, choisie || joue ? BLANC : jouee ? GRIS_MOT : CLAIR, GAUCHE);
    snprintf(t, sizeof(t), "%d %s", sc->cycle, dire(sc->cycle > 1 ? "mesures" : "une mesure"));
    lib(&V, PX(x + 4), PX(y + 28), t, FAIBLE, GAUCHE);
    // Ses accords : leur lettre, rose dès que ce ne sont plus ceux du morceau ; rien tant que toutes les scènes jouent ceux-là
    const vue_t R = vue_teinte(&V, g ? ROSE : ENCRE);
    if (lettres)
        lib(&R, PX(x + 20), PX(y + 5), (const char[2]){ (char)('A' + g), 0 }, g ? CLAIR : GRIS_MOT, GAUCHE);
    if (temps)
        meche(&V, x + 4, x + 55, y + 40, temps);
    else
        dessous(&V, PX(x + 4), PX(x + 55), PX(y + 40), choisie ? BLANC : ETEINT);
}

static void page_scenes(void)
{
    vue_t V;
    char t[8];
    if (bouton_neuf(B_TEMPO_MOINS, 4, 2, 24, 26, 0, &V))
        signe_moins(&V, PX(16), PX(13), CLAIR);
    ajouter(W_CHAMP, F_TEMPO, 28, 2, 44, 26);
    const bool ft = focus(W_CHAMP, F_TEMPO);
    if (zone(cle(W_CHAMP, F_TEMPO), sig(sig(P->tempo, ft), P->horloge)))
    {
        V = place_neuve(BAS, 28, 2, 44, 26);
        if (ft)
            croix_cadre(&V, 28, 2, 44, 26);
        mot(&V, MOT_10, PX(50), PX(8), nombre(t, P->tempo, false), P->horloge ? GRIS_MOT : BLANC, MILIEU);
    }
    if (bouton_neuf(B_TEMPO_PLUS, 72, 2, 24, 26, 0, &V))
        signe_plus(&V, PX(84), PX(13), CLAIR);
    if (bouton_neuf(B_TAPER, 100, 2, 40, 26, 0, &V))
        lib(&V, PX(120), PX(9), dire("Taper"), CLAIR, MILIEU);

    // Quand une scène part
    static const char *const DEPARTS[NB_DEPARTS] = { "1 mes.", "4 mes.", "Fin" };
    static const uint8_t X_DEPART[NB_DEPARTS + 1] = { 144, 176, 222, 252 }, C_DEPART[NB_DEPARTS] = { 160, 198, 238 };
    for (int k = 0; k < NB_DEPARTS; k++)
        if (bouton_neuf(B_DEPART + k, X_DEPART[k], 2, X_DEPART[k + 1] - X_DEPART[k], 26, sig(P->depart == k, 1), &V))
            choix(&V, MOT_7, PX(C_DEPART[k]), PX(9), dire_pour(DEPARTS[k], "départ"), P->depart == k, false, ENCRE);

    for (int k = 0; k < NB_SCENES; k++)
        carte_scene(k);

    // La scène choisie : son cycle (à gauche moins, à droite plus), garder ici, renommer
    const scene_t *sc = &P->scenes[borner(U.scene, 0, P->nb_scenes - 1)];
    if (bouton_neuf(B_CYCLE_MOINS, 4, 126, 55, 28, 0, &V))
    {
        chevron(&V, PX(12), PX(140), -1, CLAIR);
        lib(&V, PX(26), PX(136), dire("mesures"), GRIS_MOT, GAUCHE);
    }
    if (bouton_neuf(B_CYCLE_PLUS, 59, 126, 55, 28, sc->cycle, &V))
    {
        mot(&V, MOT_10, PX(78), PX(135), nombre(t, sc->cycle, false), BLANC, MILIEU);
        chevron(&V, PX(104), PX(140), 1, CLAIR);
    }
    if (bouton_neuf(B_GARDER_ICI, 118, 126, 50, 28, 0, &V))
    {
        signe_garder(&V, PX(130), PX(140), CLAIR);
        lib(&V, PX(141), PX(136), dire("Garder ici"), CLAIR, GAUCHE);
    }
    // Ses accords : leur lettre. Toucher, la suivante ; glisser, l'une ou l'autre.
    ajouter(W_CHAMP, F_PROGRESSION, 168, 126, 34, 28);
    const bool fp = focus(W_CHAMP, F_PROGRESSION);
    const int g = projet_progression(P, U.scene);
    if (zone(cle(W_CHAMP, F_PROGRESSION), sig(sig(2, fp), g)))
    {
        V = place_neuve(BAS, 168, 126, 34, 28);
        if (fp)
            croix_cadre(&V, 168, 126, 34, 28);
        picto(&V, PICTO_ACCORDS, 171, 134, GRIS_MOT);
        mot(&V, MOT_10, PX(191), PX(135), (const char[2]){ (char)('A' + g), 0 }, BLANC, GAUCHE);
    }
    if (bouton_neuf(B_RENOMMER_SCENE, 202, 126, 50, 28, 0, &V))
        lib(&V, PX(248), PX(136), dire("Renommer"), CLAIR, DROITE);
}

// --- L'écran du haut : Jouer, Scènes, Mixage --------------------------------------------------------------------------------------

static void haut_roue(void)
{
    if (haut_attend())
        return;
    const bool joue = seq_joue();
    const int s = scene_courante(), cycle = borner(P->scenes[s].cycle, 1, CYCLE_MAX), a = joue ? seq_scene_en_attente() : SCENE_AUCUNE;
    const uint32_t fait = seq_scene_impulsions() % (uint32_t)(cycle * MESURE_I), reste = seq_scene_reste();
    const bool attend = a != SCENE_AUCUNE, tenu = U.geste[GESTE_BREAK], casse = tenu || (U.break_coupes & seq_coupures_en_attente() & JOUENT_TOUT);
    const int e = attend ? a : scene_suivante();
    roue_t Q = { .nb = P->nb_scenes, .joue = (uint8_t)s, .suit = (int8_t)(e == SCENE_FIN ? -1 : e), .mesures = (uint8_t)cycle, .attend = attend,
                 .fait = (int32_t)(fait * 256 / MESURE_I), .reste = (int32_t)(reste * 256 / MESURE_I), .titre = scene_dite(s), .suite = suite_dite(e), .arret = !joue };
    if (casse)
    {   // le kick et la basse sont coupés : ils reviennent au premier temps après qu'on a lâché
        const int temps = temps_mesure();
        Q.titre = dire("Break");
        Q.compte = (int16_t)temps;
        Q.unite = dire(temps > 1 ? "temps" : "un temps");
        Q.ambre = !tenu;
        Q.suite = dire(tenu ? "Lâche sur le 1" : "Retour sur le 1");
        Q.sous = dire("kick et basse");
    }
    else
    {
        // Une scène part à son heure ; l'arrêt demandé par START, toujours à la mesure
        static const char *const DEPARTS[NB_DEPARTS] = { "1 mes.", "4 mes.", "Fin" };
        Q.quand = dire_pour(DEPARTS[a == SCENE_FIN && !U.fin_du_set ? DEPART_MESURE : borner(P->depart, 0, NB_DEPARTS - 1)], "départ");
        const int temps = temps_avant(reste);
        Q.ambre = attend;
        Q.compte = (int16_t)(!attend ? (int)(fait / MESURE_I) + 1 : temps > 4 ? (temps + 3) / 4 : temps);
        Q.unite = !attend ? NULL : dire(temps > 4 ? "mesures" : temps > 1 ? "temps" : "un temps");
    }
    const etat_t E = { .v = { (int16_t)e, P->depart, (int16_t)cycle, Q.compte }, .actif = -1, .piste = -1, .cachette = (uint8_t)elle(), .plus = &Q };
    uint32_t h = sig(sig(sig(sig(Q.nb, s), attend), Q.ambre), casse);
    h = sig_texte(sig_texte(sig_texte(sig_texte(h, Q.titre), Q.suite), Q.unite ? Q.unite : ""), Q.quand ? Q.quand : "");
    if (haut_du(dessin_roue, &E, h, joue))
        haut_dessin(dessin_roue, &E);
}

static void haut_live(void)
{
    haut_roue();
    bande_live();
}
