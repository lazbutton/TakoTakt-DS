// TakoTakt avec la pieuvre. Compo › Accords : la grille, les degrés, la tonalité, l'accord choisi en bas ; en haut, la flûte de Pan
// (l'accord et la progression), le poteau (ce qui vient souvent ensuite, la croix sur un degré) ou le carillon (la tonalité ouverte).

#include "../dessins/accords.h"

// --- L'écran du bas ----------------------------------------------------------------------------------------------------------------

// La tonalité ouverte : « B MAJOR » et la gamme.
static const char *nom_tonalite(char t[24])
{
    snprintf(t, 24, "%s %s", NOMS_NOTES[borner(P->tonique, 0, 11)], dire(NOMS_MODES[borner(P->mode, 0, NB_MODES - 1)]));
    return t;
}

// Plusieurs scènes : la page dit de laquelle sont les accords. (Un membre montre ceux de son chef, pas d'une de ses scènes.)
static bool avec_scenes(void)
{
    return P->nb_scenes > 1 && seq_role() != ENS_MEMBRE;
}

// La tonalité en haut : son nom et un chevron ; ouverte, il est souligné de la teinte des accords. À côté du nom d'une scène, elle est
// en petites lettres, et la gamme s'abrège s'il le faut (« C# PHR »).
static void bouton_tonalite(void)
{
    const bool court = avec_scenes();
    const int l = court ? 70 : 92;
    ajouter(W_BOUTON, B_TONALITE, 4, 2, l, 22);
    const bool f = focus(W_BOUTON, B_TONALITE), ouvert = U.ton_ouvert;
    if (!zone(cle(W_BOUTON, B_TONALITE), sig(sig(sig(sig(1, f), ouvert), P->tonique), P->mode)))
        return;
    const vue_t V = place_neuve(BAS, 4, 2, l, 22), R = vue_teinte(&V, ROSE);
    if (f)
        croix_cadre(&V, 4, 2, l, 22);
    char t[24];
    nom_tonalite(t);
    if (court && largeur_mot(MOT_7, t) > PX(50))
        snprintf(t, sizeof(t), "%s %s", NOMS_NOTES[borner(P->tonique, 0, 11)], dire_pour(NOMS_MODES[borner(P->mode, 0, NB_MODES - 1)], "court"));
    const int taille = !court && largeur_mot(MOT_10, t) <= PX(68) ? MOT_10 : MOT_7;
    const int w = mot(&V, taille, PX(6), PX(court ? 9 : taille == MOT_10 ? 7 : 8), t, BLANC, GAUCHE);
    if (ouvert)
        dessous(&R, PX(6), PX(6) + w, PX(21), BLANC);
    const int cx = w + PX(13), y0 = PX(ouvert ? 14 : 10), y1 = PX(ouvert ? 9.5 : 14.5);
    trait(&V, (pt_t[3]){ pt(cx, y0), pt(cx + PX(4), y1), pt(cx + PX(8), y0) }, 3, CLAIR);
}

// La fin du nom d'un accord, dans une case de la progression.
// (dans l'ordre de QUALITES, coeur/accords.c)
static const char *const COURTES[] = { "", "MI", "7", "MA7", "MI7", "-7B5", "DIM", "DIM7", "AUG", "SUS2", "SUS4", "7SUS", "6", "MI6",
                                       "ADD9", "MI+9", "9", "MA9", "MI9", "-MA7", "5",
                                       "MI11", "13", "13SU", "7B9", "7#9", "7ALT", "M#11", "-MA9", "69", "MI69" };

// Un accord de la progression : sa fondamentale, puis le reste de son nom ; dessous, un trait : celui qui joue (de la teinte des
// accords), celui qu'on a choisi quand la croix est ailleurs. Le toucher le choisit et le fait entendre ; glisser dessus change son
// octave.
static void dessiner_accord(int i)
{
    const int x = X8[i % 8], y = 28 + (i / 8) * 25;
    ajouter(W_ACCORD, i, x, y, 29, 23);
    const bool f = focus(W_ACCORD, i);
    const accord_t *a = &les_accords()[i];
    const int nb = nb_accords();
    const bool dans = i < nb, choisi = U.accord == i, joue = seq_joue() && accord_joue() == i;
    uint32_t sg = sig(sig(sig(sig(sig(sig(i, dans), f), joue), a->fond), a->qualite), choisi);
    sg = sig(sig(sig(sig(sg, i == nb), a->renv), a->voicing), (uint32_t)a->octave);
    if (!zone(cle(W_ACCORD, i), sg))
        return;
    const vue_t V = place_neuve(BAS, x, y - 1, 29, 25);
    if (!dans)
    {   // la case où ajouter un accord, puis les places libres
        if (i == nb)
            signe_plus(&V, PX(x + 14.5), PX(y + 11.5), GRIS_MOT);
        else
            point_gris(&V, PX(x + 14.5), PX(y + 11.5), ETEINT, PART(0.7));
        if (f)
            croix_cadre(&V, x, y - 1, 29, 25);
        return;
    }
    if (f)
        croix_cadre(&V, x, y - 1, 29, 25);
    const vue_t R = vue_teinte(&V, ROSE);
    if (joue)
        dessous(&R, PX(x + 5), PX(x + 24), PX(y + 21.5), BLANC);
    else
        dessous(&V, PX(x + 5), PX(x + 24), PX(y + 21.5), choisi && !f ? BLANC : ETEINT);
    mot(&V, MOT_10, PX(x + 5), PX(y + 1), NOMS_NOTES[a->fond % 12], choisi || joue ? BLANC : CLAIR, GAUCHE);
    // La basse, quand la plus grave n'est pas la fondamentale (renversement, voicing) : après la barre, s'il y a la place.
    const char *qualite = COURTES[borner(a->qualite, 0, (int)(sizeof(COURTES) / sizeof(COURTES[0])) - 1)];
    char nom[24], reste[24];
    accord_nom(a, nom);
    const char *barre = strchr(nom, '/');
    snprintf(reste, sizeof(reste), "%s%s", qualite, barre ? barre : "");
    if (largeur_mot(MOT_7, reste) > PX(24))
        snprintf(reste, sizeof(reste), "%s", qualite);
    // (« SUS4 », « ADD9 » : trois pixels plus à gauche, pour tenir dans la case)
    lib(&V, PX(largeur_mot(MOT_7, reste) > PX(24) ? x + 2 : x + 5), PX(y + 12), reste, GRIS_MOT, GAUCHE);
}

// Un degré de la tonalité : son chiffre romain et l'accord qu'il donne.
static void dessiner_degre(int d)
{
    static const char *const ROMAINS[7] = { "I", "II", "III", "IV", "V", "VI", "VII" };
    const int x = X8[d];
    ajouter(W_DEGRE, d, x, 81, 29, 25);
    const bool f = focus(W_DEGRE, d);
    const accord_t *a = accord_choisi();
    accord_t x_a = *a;
    accord_degre(P->tonique, P->mode, d, P->septiemes, &x_a);
    const bool ici = x_a.fond == a->fond;
    if (!zone(cle(W_DEGRE, d), sig(sig(sig(sig(ici, f), x_a.fond), x_a.qualite), 1)))
        return;
    const vue_t V = place_neuve(BAS, x, 80, 29, 27), R = vue_teinte(&V, ROSE);
    if (f)
        croix_cadre(&V, x, 80, 29, 27);
    lib(&V, PX(x + 14.5), PX(83), ROMAINS[d], ici ? BLANC : GRIS_MOT, MILIEU);
    // « F#m », « A#- » (diminué) ; en septièmes « BMA7 », « C#m7 », et sans la septième quand le nom ne tient pas.
    static const char *const SUITE[] = { "", "m", "7", "MA7", "m7", "-7", "-", "-", "+", "2", "4", "7", "6", "m6", "9", "m9",
                                        "9", "MA9", "m9", "mM7", "5" };
    const char *note = NOMS_NOTES[x_a.fond % 12];
    char n[16];
    const int dernier = (int)(sizeof(SUITE) / sizeof(SUITE[0])) - 1;
    snprintf(n, sizeof(n), "%s%s", note, SUITE[borner(x_a.qualite, 0, dernier)]);
    if (largeur_mot(FIN_9, n) > PX(29))
    {
        accord_t t = *a;
        accord_degre(P->tonique, P->mode, d, false, &t);
        snprintf(n, sizeof(n), "%s%s", note, SUITE[borner(t.qualite, 0, dernier)]);
    }
    mot(&V, FIN_9, PX(x + 14.5), PX(92), n, ici ? BLANC : FAIBLE, MILIEU);
    if (ici)
        dessous(&R, PX(x + 7), PX(x + 22), PX(103.5), BLANC);
}

// Les degrés donnent-ils des septièmes ?
static void bouton_septiemes(void)
{
    const int x = X8[7];
    ajouter(W_BOUTON, B_SEPT, x, 81, 29, 25);
    const bool f = focus(W_BOUTON, B_SEPT);
    if (!zone(cle(W_BOUTON, B_SEPT), sig(sig(1, f), P->septiemes)))
        return;
    const vue_t V = place_neuve(BAS, x, 80, 29, 27), R = vue_teinte(&V, ROSE);
    if (f)
        croix_cadre(&V, x, 80, 29, 27);
    lib(&V, PX(x + 14.5), PX(92), dire("7e"), P->septiemes ? BLANC : GRIS_MOT, MILIEU);
    if (P->septiemes)
        dessous(&R, PX(x + 5), PX(x + 24), PX(103.5), BLANC);
}

// La scène qu'on entend, dont on écrit les accords : son nom et un chevron. Souligné de la teinte des accords : elle a les siens ; sans
// trait, elle joue ceux du morceau. Toucher : les scènes et leurs accords, à la place de l'accord choisi (panneau_scenes).
static void bouton_scene(void)
{
    ajouter(W_BOUTON, B_SCENE_ACCORDS, 74, 2, 72, 22);
    const bool f = focus(W_BOUTON, B_SCENE_ACCORDS), ouvert = U.scenes_ouvertes;
    char t[NOM_SCENE];
    snprintf(t, sizeof(t), "%s", scene_dite(scene_jouee()));
    if (!zone(cle(W_BOUTON, B_SCENE_ACCORDS), sig(sig(sig_texte(f, t), ouvert), U.progression > 0)))
        return;
    const vue_t V = place_neuve(BAS, 74, 2, 72, 22), R = vue_teinte(&V, ROSE);
    if (f)
        croix_cadre(&V, 74, 2, 72, 22);
    couper_au_bord(t, 51);
    const int w = lib(&V, PX(78), PX(9), t, BLANC, GAUCHE), cx = PX(85) + w, y0 = ouvert ? PX(14) : PX(10.5), y1 = ouvert ? PX(10.5) : PX(14);
    if (ouvert || U.progression)
        dessous(&R, PX(78), PX(78) + w, PX(20), BLANC);
    trait(&V, (pt_t[3]){ pt(cx, y0), pt(cx + PX(3.5), y1), pt(cx + PX(7), y0) }, 3, CLAIR);
}

// LINK : son mot occupe toute la case (« bouton » le couperait).
static void bouton_lier(void)
{
    ajouter(W_BOUTON, B_LIER, 146, 2, 28, 22);
    const bool f = focus(W_BOUTON, B_LIER);
    if (!zone(cle(W_BOUTON, B_LIER), sig(1, f)))
        return;
    const vue_t V = place_neuve(BAS, 146, 2, 28, 22);
    if (f)
        croix_cadre(&V, 146, 2, 28, 22);
    mot(&V, MOT_7, PX(160), PX(9), dire("Lier"), CLAIR, MILIEU);
}

// La tonalité ouverte, à la place de l'accord choisi : son nom en grand et les notes de sa gamme. Deux cases y sont, qu'on touche ou
// règle comme les autres ; elles ne se montrent que quand la croix y est.
static void panneau_tonalite(void)
{
    static const int TON[2] = { F_TONIQUE, F_GAMME };
    if (focus(W_CHAMP, F_TONIQUE) || focus(W_CHAMP, F_GAMME))
    {
        panneau_reglages(4, PANNEAU_Y, 248, PANNEAU_H, TON, 2, 0, NULL);
        return;
    }
    for (int k = 0; k < 2; k++)
    {
        const int x = 4 + 124 * k;
        ajouter(W_CHAMP, TON[k], x, PANNEAU_Y, 124, PANNEAU_H);
        // (les mêmes zones que les cases, pour que rien d'autre ne se redessine quand la croix y entre)
        if (!zone(cle(W_CHAMP, TON[k]), sig(sig(sig(0x70a1u, P->tonique), P->mode), k)))
            continue;
        const vue_t V = place_neuve(BAS, x, PANNEAU_Y - 1, 124, PANNEAU_H + 1);
        char t[24], g[40];
        mot(&V, FIN_18, PX(8), PX(PANNEAU_Y + 2), nom_tonalite(t), BLANC, GAUCHE);
        int n = 0;
        for (int i = 0; i < 12 && n + 4 < (int)sizeof(g); i++)
        {
            const int note = (P->tonique + i) % 12;
            if (gamme_contient(note, P->tonique, P->mode))
                n += snprintf(g + n, sizeof(g) - n, n ? " %s" : "%s", NOMS_NOTES[note]);
        }
        mot(&V, MOT_10, PX(8), PX(PANNEAU_Y + 28), g, CLAIR, GAUCHE);
    }
}

// Les scènes ouvertes, à la place de l'accord choisi : « CHORUS PLAYS ‹ C › », OWN CHORDS (éteint : elle est déjà seule à jouer les
// siens), puis les scènes, chacune la lettre de ses accords.
static void panneau_scenes(void)
{
    const int s = scene_jouee();
    char t[NOM_SCENE + 16];
    snprintf(t, sizeof(t), "%s", scene_dite(s));
    couper_au_bord(t, 51);
    snprintf(t + strlen(t), sizeof(t) - strlen(t), " %s", dire("joue"));
    const int w = (largeur_mot(MOT_7, t) + PX(1) - 1) / PX(1);
    ajouter(W_BOUTON, B_ACCORDS_MOINS, w + 5, 106, 26, 22);
    ajouter(W_BOUTON, B_ACCORDS_PLUS, w + 31, 106, 26, 22);
    const int f = focus(W_BOUTON, B_ACCORDS_MOINS) ? 1 : focus(W_BOUTON, B_ACCORDS_PLUS) ? 2 : 0;
    bool autres = false;
    for (int g = 0; g < NB_PROGRESSIONS; g++)
        autres |= g != U.progression && *projet_nb_accords(P, g);
    if (zone(cle(W_BOUTON, B_ACCORDS_MOINS), sig(sig(sig_texte(f, t), U.progression), autres)))
    {
        const vue_t V = place_neuve(BAS, 4, 107, 168, 20);
        if (f)
            croix_cadre(&V, w + (f == 1 ? 9 : 37), 107, 16, 20);      // (le chevron seul : la lettre est entre les deux)
        lib(&V, PX(6), PX(114), t, GRIS_MOT, GAUCHE);
        chevron(&V, PX(w + 17), PX(118), -1, autres ? CLAIR : ETEINT);
        mot(&V, MOT_10, PX(w + 31), PX(113), (const char[2]){ (char)('A' + U.progression), 0 }, BLANC, MILIEU);
        chevron(&V, PX(w + 45), PX(118), 1, autres ? CLAIR : ETEINT);
    }
    ajouter(W_BOUTON, B_SIENS, 174, 106, 78, 22);
    const bool seule = projet_scenes_de(P, U.progression) < 2, fs = focus(W_BOUTON, B_SIENS);
    if (zone(cle(W_BOUTON, B_SIENS), sig(sig(1, seule), fs)))
    {
        const vue_t V = place_neuve(BAS, 172, 107, 80, 20);
        if (fs)
            croix_cadre(&V, 172, 107, 80, 20);
        lib(&V, PX(250), PX(114), dire("Ses accords"), seule ? FOND : BLANC, DROITE);
    }
    for (int k = 0; k < NB_SCENES; k++)
    {
        const int x = X8[k];
        const bool existe = k < P->nb_scenes, ici = k == s, attend = existe && seq_joue() && !ici && seq_scene_en_attente() == k;
        if (existe)
            ajouter(W_SCENE, k, x, 128, 29, 28);
        const bool fk = existe && focus(W_SCENE, k);
        const int g = projet_progression(P, k);
        if (!zone(cle(W_SCENE, k), sig(sig(sig(sig(sig(1, existe), ici), attend), fk), g)))
            continue;
        const vue_t V = place_neuve(BAS, x, 127, 29, 30), R = vue_teinte(&V, ici ? ROSE : ENCRE);
        if (!existe)
        {
            point_gris(&V, PX(x + 14.5), PX(141), ETEINT, PART(0.7));
            continue;
        }
        if (fk)
            croix_cadre(&V, x, 127, 29, 30);
        char n[4];
        lib(&V, PX(x + 5), PX(129), nombre(n, k + 1, false), ici ? CLAIR : FAIBLE, GAUCHE);
        mot(&V, MOT_10, PX(x + 5), PX(140), (const char[2]){ (char)('A' + g), 0 }, ici ? BLANC : g ? CLAIR : GRIS_MOT, GAUCHE);
        if (attend)
            dessous_attend(&V, PX(x + 5), PX(x + 24), PX(154.5));
        else
            dessous(&R, PX(x + 5), PX(x + 24), PX(154.5), ici ? BLANC : ETEINT);
    }
}

// La tonalité, apprendre, insérer, supprimer ; la progression ; les degrés pour l'écrire ; l'accord choisi en un panneau (son
// octave : glisser sur lui), la tonalité, ou les scènes et leurs accords.
static void page_accords(void)
{
    bouton_tonalite();
    if (avec_scenes())
        bouton_scene();
    else if (zone(cle(W_DECOR, 20), sig(1, nb_accords())))
    {
        const vue_t V = place_neuve(BAS, 98, 2, 48, 22);
        char info[8];       // le nombre seul : « 8 CHORDS » irait sous LINK
        snprintf(info, sizeof(info), "%d", nb_accords());
        lib(&V, PX(102), PX(9), info, FAIBLE, GAUCHE);
    }
    bouton_lier();
    bouton(B_APPRENDRE, 176, 2, 24, 22, ICONE_ROND, NULL, U.apprendre ? STYLE_ALLUME : STYLE_DISCRET);
    bouton(B_INSERER, 202, 2, 24, 22, ICONE_PLUS, NULL, STYLE_DISCRET);
    bouton(B_SUPPRIMER, 228, 2, 24, 22, ICONE_CORBEILLE, NULL, STYLE_DISCRET);

    for (int i = 0; i < NB_ACCORDS; i++)
        dessiner_accord(i);
    for (int d = 0; d < 7; d++)
        dessiner_degre(d);
    bouton_septiemes();

    if (U.ton_ouvert)
        panneau_tonalite();
    else if (U.scenes_ouvertes && avec_scenes())
        panneau_scenes();
    else
    {
        static const int ACCORD[5] = { F_FOND, F_QUALITE, F_RENV, F_VOICING, F_ACC_DUREE };
        static const uint8_t LARGEURS[5] = { 46, 46, 50, 50, 56 };
        panneau_reglages(4, PANNEAU_Y, 248, PANNEAU_H, ACCORD, 5, 0, LARGEURS);
    }
}

// --- L'écran du haut ---------------------------------------------------------------------------------------------------------------

// Les suites courantes, par degré : les plus fréquentes d'abord.
static const int8_t SUITES[7][4] =
{
    { 3, 4, 5, 1 },     // I    → IV, V, vi, ii
    { 4, 6, 0, 3 },     // ii   → V, vii, I, IV
    { 5, 3, 1, 0 },     // iii  → vi, IV, ii, I
    { 4, 0, 1, 5 },     // IV   → V, I, ii, vi
    { 0, 5, 3, 2 },     // V    → I, vi, IV, iii
    { 3, 1, 4, 0 },     // vi   → IV, ii, V, I
    { 0, 2, 5, 4 },     // vii  → I, iii, vi, V
};

// L'accord que montre l'écran du haut : à l'arrêt, l'accord choisi ; en
// lecture, celui qu'on entend, sauf un accord qu'on vient de toucher ou de
// régler, montré jusqu'à ce que l'accord change.
static int accord_du_haut(void)
{
    const accord_t *a = accord_choisi();
    uint32_t vu = sig(sig(sig(sig(sig(sig(U.accord, a->fond), a->qualite), a->renv), a->voicing),
                          (uint32_t)a->octave), a->duree);
    int joue = seq_joue() ? accord_joue() : -1;
    if (joue != U.accord_joue)
        U.accord_montre = false;
    else if (vu != U.accord_vu)
        U.accord_montre = true;
    U.accord_joue = joue;
    U.accord_vu = vu;
    return joue < 0 || U.accord_montre ? U.accord : joue;
}

// Les tuyaux d'un accord : un par demi-ton depuis le do sous sa fondamentale.
static uint32_t tuyaux_de(const accord_t *a)
{
    uint8_t notes[NOTES_ACCORD_MAX];
    const int n = accord_notes(a, notes), bas = 12 * (a->octave + 2);
    uint32_t m = 0;
    for (int i = 0; i < n; i++)
    {
        int k = notes[i] - bas;
        while (k < 0)
            k += 12;
        while (k >= TUYAUX)
            k -= 12;
        m |= 1u << k;
    }
    return m;
}

#ifdef ESSAI_HOTE
// L'essai d'interface du jeu veut un clavier immobile pendant un accord : pont.c fige le souffle pour lui (commun et
// planche_accords le voient vivre).
bool essai_sans_souffle;
#endif

// La flûte : l'accord montré, celui qu'on entend, son souffle. L'octave ne se dit que si ce n'est pas l'ordinaire.
static void haut_flute(int ia)
{
    static flute_t F;
    static char reste[12];
    const accord_t *a = &les_accords()[ia];
    const int8_t actif = U.focus_haut == cle(W_CHAMP, F_FOND) ? 1 : U.focus_haut == cle(W_CHAMP, F_QUALITE) ? 2
                         : U.focus_haut == cle(W_CHAMP, F_RENV) ? 3 : -1;
    F.choisi = tuyaux_de(a);
    F.joue = seq_joue() ? tuyaux_de(seq_accord_entendu()) : F.choisi;
    // Pendant qu'on règle : la fondamentale seule reste blanche, ou les notes renversées (les plus hautes).
    F.clairs = F.choisi;
    if (actif == 1)
        for (int k = 0; k < TUYAUX; k++)
            if (k % 12 != a->fond % 12)
                F.clairs &= ~(1u << k);
    if (actif == 3 && a->renv)
    {
        F.clairs = 0;
        for (int k = TUYAUX - 1, n = a->renv; k >= 0 && n; k--)
            if (F.choisi >> k & 1)
                F.clairs |= 1u << k, n--;
    }
    // Le nom : « F# », un « m » s'il est mineur, et le reste en capitales.
    const char *q = QUALITES[borner(a->qualite, 0, NB_QUALITES - 1)].nom;
    const bool mineur = q[0] == 'm' && strncmp(q, "maj", 3);
    F.fond = NOMS_NOTES[a->fond % 12];
    F.grand = mineur ? "m" : "";
    const char *r = q + mineur;
    int l = 0;
    for (; r[l] && l < (int)sizeof(reste) - 1; l++)
        reste[l] = r[l] >= 'a' && r[l] <= 'z' ? (char)(r[l] - 32) : r[l];
    reste[l] = 0;
    F.reste = l || mineur ? reste : "MAJ";
    // Le souffle : celui de la piste des accords ; à l'arrêt, le premier temps tel qu'il est écrit.
    if (seq_joue())
    {
        F.age = MUSIQUE.note[PISTE_ACCORDS].age;
        F.force = MUSIQUE.note[PISTE_ACCORDS].force;
    }
    else
    {
        const piste_t *pi = &P->pistes[PISTE_ACCORDS];
        F.age = JAMAIS;
        F.force = 0;
        for (int age = 0; sonne_encore(PISTE_ACCORDS) && age < NB_PAS && F.age == JAMAIS; age++)
        {
            const int p = (NB_PAS - age) % NB_PAS;
            if (p < pi->longueur && pi->pas[p].on)
                F.age = PAS(age), F.force = pi->pas[p].vel;
        }
    }
    static char octave[12];
    snprintf(octave, sizeof(octave), "OCT %d", a->octave);
    F.octave = a->octave == 3 ? NULL : octave;
#ifdef ESSAI_HOTE
    if (essai_sans_souffle)
        F.age = JAMAIS, F.force = 0;
#endif
    const etat_t E = { .v = { (int16_t)(ia + 1), a->fond, a->qualite, a->renv }, .actif = actif, .piste = PISTE_ACCORDS, .plus = &F };
    uint32_t s = sig(sig(sig(sig(sig(F.choisi, F.joue), F.clairs), (uint32_t)F.age), F.force), (uint32_t)a->octave);
    if (haut_du(dessin_flute, &E, s, seq_joue()))
        haut_dessin(dessin_flute, &E);
}

// Le poteau : la croix est sur un degré ; l'accord choisi, et ce qui vient souvent après lui.
static void haut_poteau(void)
{
    static poteau_t Q;
    static char nom[24], noms[FLECHES][8];
    static const char *const ROMAINS[7] = { "I", "II", "III", "IV", "V", "VI", "VII" };
    const accord_t *a = accord_choisi();
    int degre = -1;
    for (int d = 0; d < 7; d++)
    {
        accord_t x = *a;
        accord_degre(P->tonique, P->mode, d, false, &x);
        if (x.fond == a->fond)
            degre = d;
    }
    static const int8_t PAR_DEFAUT[3] = { 0, 3, 4 };
    const int8_t *suites = degre >= 0 ? SUITES[degre] : PAR_DEFAUT;
    // trois flèches : la place au pied du poteau reste à la pieuvre
    Q.nb = 3;
    Q.vient = -1;
    const accord_t *apres = &les_accords()[(U.accord + 1) % nb_accords()];
    uint32_t s = sig(sig(sig_texte(1, nom_accord(a, nom)), degre), Q.nb);
    Q.accord = nom;
    Q.degre = degre >= 0 ? ROMAINS[degre] : "";
    for (int i = 0; i < Q.nb; i++)
    {
        accord_t x = *a;
        accord_degre(P->tonique, P->mode, suites[i], false, &x);
        const char *q = QUALITES[x.qualite].nom;
        snprintf(noms[i], sizeof(noms[i]), "%s%s", NOMS_NOTES[x.fond % 12], !strcmp(q, "dim") ? "DIM" : !strcmp(q, "aug") ? "AUG" : q);
        Q.suites[i].nom = noms[i];
        Q.suites[i].degre = ROMAINS[suites[i]];
        if (x.fond == apres->fond && Q.vient < 0)
            Q.vient = (int8_t)i;
        s = sig(sig_texte(s, noms[i]), suites[i]);
    }
    Q.place = seq_joue() ? (int32_t)MUSIQUE.position : -1;
    const etat_t E = { .actif = -1, .piste = PISTE_ACCORDS, .cachette = (uint8_t)elle(), .plus = &Q };
    if (haut_du(dessin_poteau, &E, sig(s, Q.vient), seq_joue()))
        haut_dessin(dessin_poteau, &E);
}

// La tonalité ouverte : le carillon, qui sonne tant que le morceau joue.
typedef struct { moment_t m; int32_t temps; } carillon_t;

static void dessin_carillon(const vue_t *V, const etat_t *E, const musique_t *M)
{
    (void)M;
    const carillon_t *c = E->plus;
    moment(V, CARILLON, c->temps, &c->m);
}

static void haut_tonalite(void)
{
    static carillon_t C;
    C.m = (moment_t){ .quoi = NOMS_NOTES[borner(P->tonique, 0, 11)], .mot = dire(NOMS_MODES[borner(P->mode, 0, NB_MODES - 1)]) };
    C.temps = seq_joue() ? (int32_t)MUSIQUE.horloge : REPOS;
    const etat_t E = { .v = { (int16_t)moment_image(CARILLON, C.temps) }, .actif = -1, .piste = -1, .plus = &C };
    if (haut_du(dessin_carillon, &E, sig(sig(1, P->tonique), P->mode), seq_joue()))
        haut_dessin(dessin_carillon, &E);
}

static void haut_accords(void)
{
    const int ia = accord_du_haut();
    if (haut_attend())
        return;
    if (U.ton_ouvert)
        haut_tonalite();
    else if (U.focus_haut >= cle(W_DEGRE, 0) && U.focus_haut <= cle(W_DEGRE, 6))
        haut_poteau();
    else
        haut_flute(ia);
}
