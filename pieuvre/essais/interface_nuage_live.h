// Essai d'interface, fiche E12 de PLAN-SAMPLER.md (../source/ui/lot_nuage.h) :
// Live › Gestes : le nuage au doigt, le gel, le bégaiement.
//
// Un fragment d'interface.c, qui l'inclut juste avant main : tout ce qu'il
// définit plus haut se voit d'ici (VERIFIER, titre, demarrer, image, attendre,
// touche, stylet, toucher, toucher_en_tenant, present, regler, capture,
// verifier_ecrans, verifier_projet, cibles_compo, ouvrir_projet, sons_du_lab,
// poser_sample…). verifier_ecrans() compare les deux écrans à un dessin
// complet : appelle-le après chaque geste, puis capture("…") (les captures
// vont dans captures/interface/captures/ : regarde-les). Le miroir : mène par la box et
// garde tes pages (garder_page), puis rejoins un faux chef qui les montre
// (faux_chef_miroir) et compare l'écran du bas, comme essai_miroir.

//
// Sur une machine forte (interface_32, liste_32) : le carré mène un nuage, Gel le
// tient, le bégaiement se compare à l'échantillon et au spectre. Sur la DS : la
// page d'avant, sauf quand le projet a une table d'ondes, que le carré mène aussi.
// Ce qu'une DS en miroir montre d'un chef iPhone va dans captures/nuage-miroir.bin,
// que la machine forte, qui passe après elle, compare à ses écrans.
// (Les sons, le miroir et les notes viennent d'interface_grain.h, inclus avant.)

// Le son d'un sample de la carte sur une piste, sans rien changer à sa hauteur.
static void poser_piste_n(int piste, const char *fichier, int lecture)
{
    strcpy(P.samples[piste], fichier);
    P.pistes[piste].patch = patch_aurora();
    P.pistes[piste].patch.p[P_DEMITONS] = 24;
    P.pistes[piste].patch.p[P_DESACCORD] = 50;
    P.pistes[piste].patch.p[P_MIX] = 0;
    P.pistes[piste].patch.p[P_ECHO] = 0;
    memset(P.grains[piste], 0, GRAIN_OCTETS);
    if (lecture != LECTURE_TRAIT)
        grain_defaut(P.grains[piste]);
    P.grains[piste][G_LECTURE] = (uint8_t)lecture;
    synthe_patch(piste, &P.pistes[piste].patch);
    seq_appliquer();
    attendre(4);
}

static void page_gestes_n(void)
{
    if (ui_essai_mode() != MODE_LIVE)
        touche(KEY_R);
    toucher(W_ONGLET, PAGE_GESTES - PAGE_JOUER);
    VERIFIER(ui_essai_page() == PAGE_GESTES, "page %d", ui_essai_page());
}

// La place du carré du nuage, en pixels, d'une place et d'une taille sur 127.
static int carre_x(int place)
{
    return 130 + 7 + (place * 108 + 63) / 127;
}

static int carre_y(int taille)
{
    return 4 + 78 - 7 - (taille * 64 + 63) / 127;
}

#define FICHIER_NUAGE "captures/nuage-miroir.bin"
typedef struct
{
    projet_t p;
    uint8_t vue[ENS_VUE];
    uint16_t bas[HAUTEUR * LARGEUR];
} bas_garde_n;

static page_miroir_t pages_nuage[6];

#if !MACHINE_FORTE

static void essai_nuage(void)
{
    titre("nuage en Live, sur la DS : la page d'avant ; une table d'ondes amène le carré et Gel, qui la mènent");
    demarrer();
    sons_du_grain();
    page_gestes_n();
    VERIFIER(!present(W_XY2, 0) && !present(W_GESTE, GESTE_GEL) && !present(W_GESTE, GESTE_BEGAIEMENT), "sans table");
    poser_piste_n(0, "onde", LECTURE_GRAINS);
    VERIFIER(!present(W_XY2, 0), "un nuage, que la DS ne joue pas, amène le carré");
    verifier_ecrans();
    poser_piste_n(0, "onde", LECTURE_TABLE);
    VERIFIER(!present(W_XY2, 0), "un sample qui n'est pas une table amène le carré");
    poser_piste_n(0, "tables", LECTURE_TABLE);
    VERIFIER(present(W_XY2, 0) && present(W_GESTE, GESTE_GEL) && !present(W_GESTE, GESTE_BEGAIEMENT), "une table");
    verifier_ecrans();
    capture("nuage-live-ds");
    const projet_t avant = P;
    seq_note_directe(0, 60, 100);
    attendre(8);
    const int repos = synthe_grain_tete(0, NULL);
    for (int i = 0; i < 6; i++)
        image(0, true, carre_x(100), carre_y(30));
    const int tenue = synthe_grain_tete(0, NULL);
    verifier_ecrans();
    capture("nuage-live-ds-tenu");
    attendre(10);
    VERIFIER(abs(tenue - 100 * 65535 / 127) < 1200 && abs(synthe_grain_tete(0, NULL) - repos) < 300,
             "la table : %d au repos, %d sous le doigt, %d lâchée", repos, tenue, synthe_grain_tete(0, NULL));
    VERIFIER(!memcmp(&avant, &P, sizeof(P)), "le geste a écrit dans le projet");
    seq_note_directe(0, 60, 0);
    // Pas visée : le carré ne la mène pas.
    toucher(W_CIBLE, 0);
    verifier_ecrans();
    capture("nuage-live-ds-aucun");
    P.grains[0][G_LECTURE] = LECTURE_TRAIT;
    attendre(3);
    VERIFIER(!present(W_XY2, 0), "le carré reste sans table");
    verifier_ecrans();
    capture("nuage-live-ds-sans");

    titre("nuage en Live : un miroir DS montre la page d'un chef iPhone");
    demarrer();
    sons_du_grain();
    mener_g();
    page_gestes_n();
    page_miroir_t *g = &pages_nuage[0];
    garder_page(g, "ds");
    touche(KEY_R);              // Réglages est en Compo
    ne_plus_mener_g();
    faux_carte(true);
    ui_init(&P, &C);
    samples_oublier();
    attendre(96);
    FILE *f = fopen(FICHIER_NUAGE, "wb");
    VERIFIER(f != NULL, "%s ne s'écrit pas", FICHIER_NUAGE);
    for (int k = 0; k < 6; k++)
    {
        // Ce qu'écrit un chef iPhone : le carré et le bégaiement, tenus ou non, les pistes menées.
        uint8_t *v = g->vue + VUE_LOTS + VUE_GRAIN;
        memset(v, 0, VUE_NUAGE);
        v[0] = (uint8_t)(3 | (k == 2 || k == 5) << 2);
        v[1] = (uint8_t)(k == 0 ? 0 : (k >= 4 ? 1 << 4 : 1));
        v[2] = 90;
        v[3] = 40;
        g->vue[14] = (uint8_t)(k == 3 ? 1 << GESTE_BEGAIEMENT : (k == 4 ? 1 << GESTE_GEL : 0));
        strcpy(g->p.samples[0], "ailleurs");
        grain_defaut(g->p.grains[0]);
        if (k >= 4)
            g->p.grains[0][G_LECTURE] = LECTURE_TABLE;
        if (!k)
            suivre_g(&g->p, g->vue);
        else
            faux_chef_miroir(&g->p, g->vue);
        attendre(6);
        VERIFIER(ui_essai_page() == PAGE_GESTES && present(W_XY2, 0) && present(W_GESTE, GESTE_BEGAIEMENT),
                 "le miroir, vue %d : page %d", k, ui_essai_page());
        verifier_ecrans();
        char nom[32];
        snprintf(nom, sizeof(nom), "nuage-miroir-ds-%d", k);
        capture(nom);
        static bas_garde_n e;
        e.p = g->p;
        memcpy(e.vue, g->vue, ENS_VUE);
        memcpy(e.bas, dessin_image(BAS), sizeof(e.bas));
        if (f)
            fwrite(&e, sizeof(e), 1, f);
    }
    if (f)
        fclose(f);
    // Une vue abîmée se borne ; puis le chef montre la page d'avant.
    memset(g->vue + VUE_LOTS + VUE_GRAIN, 255, VUE_NUAGE);
    faux_chef_miroir(&g->p, g->vue);
    attendre(6);
    verifier_ecrans();
    memset(g->vue + VUE_LOTS + VUE_GRAIN, 0, VUE_NUAGE);
    faux_chef_miroir(&g->p, g->vue);
    attendre(6);
    VERIFIER(!present(W_XY2, 0), "le carré reste");
    verifier_ecrans();
    ne_plus_suivre_g();
    verifier_ecrans();
}

#else

// Un son de deux secondes : 341 Hz dans sa première moitié, 1 364 Hz dans l'autre.
static void poser_deux_notes_n(void)
{
    enum { N = 2 * SON_TRAMES };
    int16_t *ech = malloc(N * sizeof(int16_t));
    for (int i = 0; i < N; i++)
        ech[i] = (int16_t)(12000 * sinf(6.2831853f * (float)(i % 96) / (i < N / 2 ? 96.0f : 24.0f)));
    patch_t p = patch_aurora();
    fson_sample_t s = { .frequence = FSON_FREQ_HAUTE, .canaux = 1, .nb_zones = 1,
                        .zones = { { .racine = 60, .derniere = 127, .tete = N } } };
    fson_son_t f = { .nom = "Deux", .patch = &p, .sample = &s, .zones = { ech } };
    son_n = 0;
    VERIFIER(fson_ecrire(&f, son_ecrire, NULL) == FSON_OK, "Deux ne s'écrit pas");
    faux_son("deux", son_octets, son_n);
    free(ech);
}

// Une page du chef, le stylet encore posé (garder_page le lèverait).
static void garder_tenu_n(page_miroir_t *g, const char *nom, int x, int y)
{
    image(0, true, x, y);
    image(0, true, x, y);
    image(0, true, x, y);
    g->nom = nom;
    memcpy(g->vue, ensemble()->vue, ENS_VUE);
    g->p = P;
    memcpy(g->bas, dessin_image(BAS), sizeof(g->bas));
}

static void comparer_bas_n(const page_miroir_t *g)
{
    int n = 0;
    for (int i = 0; i < HAUTEUR * LARGEUR; i++)
        n += dessin_image(BAS)[i] != g->bas[i];
    if (n)
    {
        char nom[64];
        snprintf(nom, sizeof(nom), "captures/ECHEC-miroir-nuage-%s.png", g->nom);
        png_ecrire(nom, g->bas, dessin_image(BAS), 2);
    }
    VERIFIER(!n, "%s : %d pixels de l'écran du bas diffèrent de ceux du chef", g->nom, n);
}

// Des images dont on garde le son (une image : 546 trames).
#define TRAMES_IMAGE_N 546
#define SON_IMAGES_N 260
static int16_t son_n1[2 * TRAMES_IMAGE_N * SON_IMAGES_N], son_n2[2 * TRAMES_IMAGE_N * SON_IMAGES_N];
static int ecrites_n;

static void image_son(int16_t *son, bool pose, int x, int y)
{
    faux_entrees(0, pose, x, y);
    moteur_rendre(son + 2 * ecrites_n, TRAMES_IMAGE_N);
    ecrites_n += TRAMES_IMAGE_N;
    faux_temps(16667);
    reseau_tache();
    ui_tache();
    ui_dessiner(HAUT);
    ui_dessiner(BAS);
    dessin_envoyer();
    images++;
}

// Combien une raie pèse dans « n » trames de la gauche (Goertzel, fenêtre de Hann).
static double raie_n(const int16_t *son, int n, double hz)
{
    double re = 0, im = 0;
    for (int i = 0; i < n; i++)
    {
        const double w = 0.5 - 0.5 * cos(2 * M_PI * i / n), a = 2 * M_PI * hz * i / 32728.5;
        re += son[2 * i] * w * cos(a);
        im += son[2 * i] * w * sin(a);
    }
    return 4 * sqrt(re * re + im * im) / n;
}

// La crête de ce que « n » trames ont au-dessus de 4 kHz : un filtre de 255 coefficients,
// fenêtre de Blackman (−74 dB en dessous).
static double aigu_n(const int16_t *son, int n)
{
    double h[255], pire = 0;
    for (int k = 0; k < 255; k++)
    {
        const double fc = 4000 / 32728.5, t = k - 127, w = 0.42 - 0.5 * cos(2 * M_PI * k / 254) + 0.08 * cos(4 * M_PI * k / 254);
        h[k] = ((k == 127 ? 1 : 0) - (k == 127 ? 2 * fc : sin(2 * M_PI * fc * t) / (M_PI * t))) * w;
    }
    for (int i = 254; i < n; i++)
    {
        double y = 0;
        for (int k = 0; k < 255; k++)
            y += h[k] * son[2 * (i - k)];
        pire = fabs(y) > pire ? fabs(y) : pire;
    }
    return pire;
}

// La plus grande cassure : ce que chaque trame s'écarte de la droite des deux d'avant.
static int cassure_n(const int16_t *son, int n)
{
    int pire = 0;
    for (int i = 2; i < n; i++)
    {
        const int d = abs(son[2 * i] - 2 * son[2 * i - 2] + son[2 * i - 4]);
        pire = d > pire ? d : pire;
    }
    return pire;
}

// Les trames de [de ; à[ qui ne répètent pas celles d'une longueur « l » avant elles.
static int ecarts_n(const int16_t *son, int de, int a, int l)
{
    int n = 0;
    for (int i = de; i < a; i++)
        n += son[2 * i] != son[2 * (i - l)] || son[2 * i + 1] != son[2 * (i - l) + 1];
    return n;
}

// Le même départ à chaque fois, au bloc près : le moteur garde un bout de bloc d'un appel
// à l'autre (546 trames : 2 de plus que 17 blocs).
static void caler_images_n(void)
{
    while (images % 16)
        attendre(1);
}

// Joue le projet de départ « n » images, le bégaiement tenu entre deux d'elles.
static void jouer_n(int16_t *son, int n, int tenu, int lache)
{
    caler_images_n();       // autant d'images entre le synthé neuf et la lecture, à chaque fois : ses LFO partent du même point
    demarrer();
    page_gestes_n();
    int x, y;
    ui_essai_centre(W_GESTE, GESTE_BEGAIEMENT, &x, &y);
    caler_images_n();
    ecrites_n = 0;
    seq_lecture();
    for (int i = 0; i < n; i++)
        image_son(son, i >= tenu && i < lache, x, y);
    seq_arret();
}

static void essai_nuage(void)
{
    titre("nuage en Live : le carré mène la place et la taille, Gel tient la tête ; le projet ne change pas");
    demarrer();
    sons_du_grain();
    poser_deux_notes_n();
    page_gestes_n();
    VERIFIER(present(W_XY2, 0) && present(W_GESTE, GESTE_GEL) && present(W_GESTE, GESTE_BEGAIEMENT), "la page");
    verifier_ecrans();
    capture("nuage-live-aucun");
    poser_piste_n(0, "deux", LECTURE_GRAINS);
    P.grains[0][G_DENSITE] = 110;
    P.grains[0][G_D_PLACE] = 0;
    P.grains[0][G_D_HAUTEUR] = 0;
    seq_appliquer();
    attendre(2);
    verifier_ecrans();
    capture("nuage-live");
    const projet_t avant = P;
    seq_note_directe(0, 60, 100);
    ecrites_n = 0;
    for (int i = 0; i < 60; i++)
        image_son(son_n1, true, carre_x(32), carre_y(40));
    const int t1 = synthe_grain_tete(0, NULL), s1 = 30 * TRAMES_IMAGE_N;
    verifier_ecrans();
    capture("nuage-live-tenu");
    for (int i = 0; i < 60; i++)
        image_son(son_n1, true, carre_x(96), carre_y(90));
    const int t2 = synthe_grain_tete(0, NULL), s2 = 90 * TRAMES_IMAGE_N;
    verifier_ecrans();
    capture("nuage-live-tenu-loin");
    const double g1 = raie_n(son_n1 + 2 * s1, 16000, 341), a1 = raie_n(son_n1 + 2 * s1, 16000, 1364);
    const double g2 = raie_n(son_n1 + 2 * s2, 16000, 341), a2 = raie_n(son_n1 + 2 * s2, 16000, 1364);
    printf("  au quart : 341 Hz %.0f, 1364 Hz %.0f ; aux trois quarts : %.0f, %.0f\n", g1, a1, g2, a2);
    VERIFIER(g1 > 300 && g1 > 20 * a1 && a2 > 300 && a2 > 20 * g2, "le doigt ne mène pas le nuage");
    VERIFIER(abs(t1 - 32 * 65535 / 127) < 700 && abs(t2 - 96 * 65535 / 127) < 700, "la tête : %d, puis %d", t1, t2);
    VERIFIER(!memcmp(&avant, &P, sizeof(P)), "le geste a écrit dans le projet");
    // Lâché, la tête repart, et avance ; Gel la tient.
    attendre(4);
    const int t3 = synthe_grain_tete(0, NULL);
    attendre(10);
    const int t4 = synthe_grain_tete(0, NULL);
    VERIFIER(t4 != t3 && abs(t3 - t2) > 2000, "lâché : %d, puis %d", t3, t4);
    int x, y;
    ui_essai_centre(W_GESTE, GESTE_GEL, &x, &y);
    image(0, true, x, y);
    image(0, true, x, y);
    image(0, true, x, y);
    const int t5 = synthe_grain_tete(0, NULL);
    for (int i = 0; i < 12; i++)
        image(0, true, x, y);
    VERIFIER(synthe_grain_tete(0, NULL) == t5, "Gel : la tête va de %d à %d", t5, synthe_grain_tete(0, NULL));
    verifier_ecrans();
    capture("nuage-live-gel");
    attendre(10);
    VERIFIER(synthe_grain_tete(0, NULL) != t5, "Gel lâché : la tête reste à %d", t5);
    // Une piste pas visée ne suit pas ; un seul instrument, toutes.
    toucher(W_CIBLE, 0);
    for (int i = 0; i < 4; i++)
        image(0, true, carre_x(127), carre_y(40));
    VERIFIER(synthe_grain_tete(0, NULL) < 60000, "une piste pas visée suit le doigt");
    image(0, false, 0, 0);
    toucher(W_CIBLE, 0);
    seq_note_directe(0, 60, 0);
    attendre(60);
    P.solo = 1;
    seq_appliquer();
    seq_note_directe(2, 60, 100);
    for (int i = 0; i < 8; i++)
        image(0, true, carre_x(96), carre_y(40));
    VERIFIER(abs(synthe_grain_tete(2, NULL) - 96 * 65535 / 127) < 700, "un seul instrument : la tête à %d",
             synthe_grain_tete(2, NULL));
    // La page quittée, le doigt encore posé : tout se lâche.
    for (int i = 0; i < 6; i++)
        image(KEY_R, true, carre_x(96), carre_y(40));
    VERIFIER(abs(synthe_grain_tete(2, NULL) - 96 * 65535 / 127) > 1000, "la page quittée tient le nuage");
    attendre(12);
    if (ui_essai_mode() != MODE_LIVE)
        touche(KEY_R);
    seq_note_directe(2, 60, 0);
    attendre(60);

    titre("bégaiement : la double croche se répète, puis en triolets, puis en triples croches ; dessous, rien ne change");
    enum { IMAGES = 240, TENU = 40, LACHE = 200 };
    jouer_n(son_n1, IMAGES, IMAGES, IMAGES);
    jouer_n(son_n2, IMAGES, TENU, LACHE);
    // Où les deux se séparent : le départ (une double croche au plus après le doigt) ; où ils se retrouvent.
    int depart = 0, retour = ecrites_n;
    while (depart < ecrites_n && !memcmp(son_n1 + 2 * depart, son_n2 + 2 * depart, 4))
        depart++;
    while (retour > 0 && !memcmp(son_n1 + 2 * (retour - 1), son_n2 + 2 * (retour - 1), 4))
        retour--;
    // Les durées du séquenceur (Q.spt : une impulsion, en trames × 65 536).
    const uint64_t spt = (uint64_t)HORLOGE_BUS * 60 * (65536 / TOPS_PAR_TRAME) / (uint32_t)(P.tempo * PPQN);
    const int noire = (int)(spt * PPQN >> 16);
    const int double_c = (int)(spt * 6 >> 16), triolet = (int)(spt * 4 >> 16), triple = (int)(spt * 3 >> 16);
    printf("  parti à %d (doigt à %d), revenu à %d (levé à %d) ; une double croche : %d trames\n", depart,
           TENU * TRAMES_IMAGE_N, retour, LACHE * TRAMES_IMAGE_N, double_c);
    VERIFIER(depart >= TENU * TRAMES_IMAGE_N && depart < (TENU + 2) * TRAMES_IMAGE_N + double_c, "parti à %d", depart);
    VERIFIER(retour > LACHE * TRAMES_IMAGE_N && retour < (LACHE + 2) * TRAMES_IMAGE_N + 2 * BLOC + 128,
             "revenu à %d", retour);
    // La boucle, d'abord : les trames sorties juste avant, son attaque comprise, à la couture près.
    // (Le fondu commence par des trames égales : son bloc, un peu avant, est où la reprise tombe juste.)
    int d = depart;
    while (d > depart - 64 && memcmp(son_n2 + 2 * (d + double_c), son_n1 + 2 * (d - double_c), 4 * (size_t)(double_c - 200)))
        d--;
    const int cale = 200;       // l'entrée (un fondu de 128 trames), et l'arrondi des places
    VERIFIER(!ecarts_n(son_n2, d + cale, d + double_c - cale, double_c), "la première boucle : %d trames fausses",
             ecarts_n(son_n2, d + cale, d + double_c - cale, double_c));
    VERIFIER(!memcmp(son_n2 + 2 * (d + double_c), son_n1 + 2 * (d - double_c), 4 * (size_t)(double_c - cale)),
             "la deuxième boucle n'est pas la double croche d'avant, son attaque comprise");
    const int t = noire;
    const int f16 = ecarts_n(son_n2, d + double_c + cale, d + t - cale, double_c);
    const int f24 = ecarts_n(son_n2, d + t + triolet + cale, d + 2 * t - cale, triolet);
    const int f32 = ecarts_n(son_n2, d + 2 * t + triple + cale, LACHE * TRAMES_IMAGE_N, triple);
    VERIFIER(!f16 && !f24 && !f32, "trames fausses : %d en doubles, %d en triolets, %d en triples", f16, f24, f32);
    int muettes = 0;
    for (int i = d; i < LACHE * TRAMES_IMAGE_N; i++)
        muettes += !son_n2[2 * i] && !son_n2[2 * i + 1];
    VERIFIER(muettes < (LACHE * TRAMES_IMAGE_N - d) / 4, "%d trames muettes", muettes);

    titre("bégaiement, à l'arrêt : une note tenue bégaie sans clic, au spectre");
    demarrer();
    sons_du_grain();
    page_gestes_n();
    // Un sinus : la table à son premier cycle. À 100, aucune des boucles n'en compte un nombre entier.
    P.tempo = 100;
    poser_piste_n(0, "tables", LECTURE_TABLE);
    P.grains[0][G_PLACE] = 0;
    seq_appliquer();
    seq_note_directe(0, 60, 100);
    attendre(30);
    ui_essai_centre(W_GESTE, GESTE_BEGAIEMENT, &x, &y);
    ecrites_n = 0;
    for (int i = 0; i < 200; i++)
        image_son(son_n1, i >= 40 && i < 180, x, y);
    // Le sinus fait 64 Hz : au-dessus de 4 kHz, il ne reste que ce qu'ajoutent les coutures.
    const int c0 = cassure_n(son_n1, 38 * TRAMES_IMAGE_N), c1 = cassure_n(son_n1, ecrites_n);
    const double haut0 = aigu_n(son_n1, 38 * TRAMES_IMAGE_N), haut1 = aigu_n(son_n1, ecrites_n);
    const double bas1 = raie_n(son_n1, 38 * TRAMES_IMAGE_N, 63.92);
    printf("  cassure : %d sans, %d avec ; au-dessus de 4 kHz : %.2f sans, %.2f avec, pour %.0f à 64 Hz\n", c0, c1, haut0,
           haut1, bas1);
    VERIFIER(c1 <= 4 * c0 + 8 && c1 < 60, "un clic : cassure %d, au lieu de %d", c1, c0);
    // (L'arrondi à 16 bits en laisse un pas ou deux, un clic en mettrait des dizaines.)
    VERIFIER(bas1 > 300 && haut1 < haut0 + 1, "au-dessus de 4 kHz : %.2f au lieu de %.2f, pour %.0f", haut1, haut0, bas1);
    // Le son coupé, ou joué ailleurs, pendant le geste : rien ne se répète.
    for (int i = 0; i < 20; i++)
        image(0, true, x, y);
    synthe_muet(true);
    int16_t bloc[2 * BLOC];
    int pire = 0;
    for (int k = 0; k < 64; k++)
    {
        synthe_bloc(bloc);
        for (int i = 0; i < 2 * BLOC; i++)
            pire = abs(bloc[i]) > pire ? abs(bloc[i]) : pire;
    }
    VERIFIER(!pire, "muet, il bégaie : %d", pire);
    synthe_muet(false);
    seq_note_directe(0, 60, 0);
    attendre(60);

    titre("nuage et bégaiement : ce qu'un miroir reçoit, et ce qu'il en fait");
    // Le chef garde ses décisions, comme quand un miroir le suit.
    demarrer();
    sons_du_grain();
    page_gestes_n();
    poser_piste_n(0, "onde", LECTURE_GRAINS);
    static seq_miroir_t m[4096];
    int nm = 0, nuages = 0, begaies = 0, datees = 0, derniere = -1, lacher = -1;
    seq_miroir_capter(true);
    seq_lecture();
    ui_essai_centre(W_GESTE, GESTE_BEGAIEMENT, &x, &y);
    for (int i = 0; i < 300; i++)
    {
        if (i < 120)
            image(0, i < 100, carre_x(i), carre_y(64));
        else
            image(0, i < 280, x, y);
        while (nm < 4096 && seq_miroir_lire(&m[nm]))
        {
            if (m[nm].type == SEQ_M_NUAGE && m[nm].a == 0)
            {
                nuages++;
                lacher = m[nm].b == 255 && m[nm].c == 255 && !m[nm].v1;
            }
            if (m[nm].type == SEQ_M_BEGAYER)
            {
                begaies++;
                datees += m[nm].date;
                derniere = (int)m[nm].v1;
            }
            nm += m[nm].type == SEQ_M_NUAGE || m[nm].type == SEQ_M_BEGAYER;
        }
    }
    seq_miroir_capter(false);
    seq_arret();
    VERIFIER(nuages > 80 && nuages <= 102 && lacher == 1, "%d décisions du nuage, lâché %d", nuages, lacher);
    VERIFIER(begaies >= 5 && begaies < 12 && datees == begaies && derniere == 0,
             "%d décisions du bégaiement, %d datées, la dernière à %d", begaies, datees, derniere);

    titre("nuage en Live : un miroir montre l'écran de son chef, au pixel près");
    demarrer();
    sons_du_grain();
    mener_g();
    page_gestes_n();
    int np = 0;
    garder_page(&pages_nuage[np++], "aucun");
    poser_piste_n(0, "onde", LECTURE_GRAINS);
    garder_page(&pages_nuage[np++], "repos");
    garder_tenu_n(&pages_nuage[np++], "tenu", carre_x(90), carre_y(110));
    attendre(3);
    ui_essai_centre(W_GESTE, GESTE_GEL, &x, &y);
    garder_tenu_n(&pages_nuage[np++], "gel", x, y);
    attendre(3);
    ui_essai_centre(W_GESTE, GESTE_BEGAIEMENT, &x, &y);
    garder_tenu_n(&pages_nuage[np++], "begaie", x, y);
    attendre(3);
    poser_piste_n(0, "tables", LECTURE_TABLE);
    garder_tenu_n(&pages_nuage[np++], "table", carre_x(20), carre_y(110));
    attendre(3);
    capture("nuage-live-table");
    touche(KEY_R);              // Réglages est en Compo
    ne_plus_mener_g();
    faux_carte(true);
    ui_init(&P, &C);
    samples_oublier();
    attendre(96);
    for (int k = 0; k < np; k++)
    {
        if (!k)
            suivre_g(&pages_nuage[k].p, pages_nuage[k].vue);
        faux_chef_miroir(&pages_nuage[k].p, pages_nuage[k].vue);
        attendre(6);
        comparer_bas_n(&pages_nuage[k]);
        verifier_ecrans();
    }
    // Son synthé suit les décisions, et rien ne lui reste d'un flot perdu.
    sons_du_grain();
    samples_oublier();
    faux_chef_miroir(&pages_nuage[1].p, pages_nuage[1].vue);
    attendre(6);
    VERIFIER(samples_etat(0) == SAMPLE_PRET, "le miroir n'a pas le sample");
    synthe_note_on(0, 60, 100);
    seq_miroir_t dm = { SEQ_M_NUAGE, 0, 100, 60, false, 0, 2, 0 };
    seq_miroir_jouer(&dm);
    attendre(6);
    const int sous = synthe_grain_tete(0, NULL);
    seq_miroir_oublier();
    synthe_note_on(0, 60, 100);
    attendre(6);
    VERIFIER(abs(sous - 100 * 65535 / 127) < 700 && abs(synthe_grain_tete(0, NULL) - 100 * 65535 / 127) > 1000,
             "le miroir : la tête à %d, puis %d", sous, synthe_grain_tete(0, NULL));
    dm = (seq_miroir_t){ SEQ_M_BEGAYER, 0, 0, 0, false, 0, 1024, 0 };
    seq_miroir_jouer(&dm);
    ecrites_n = 0;
    for (int i = 0; i < 20; i++)
        image_son(son_n1, false, 0, 0);
    // (Une boucle de 1 024 trames n'a de raies que ses harmoniques : la onzième, près des 341 Hz du son.)
    const double onze = raie_n(son_n1 + 4096, 8192, 11 * 32728.5 / 1024);
    VERIFIER(!ecarts_n(son_n1, 2 * 1024, ecrites_n, 1024) && onze > 100,
             "le miroir ne bégaie pas : %d trames fausses, %.0f à sa onzième raie", ecarts_n(son_n1, 2 * 1024, ecrites_n, 1024), onze);
    seq_miroir_oublier();
    ecrites_n = 0;
    for (int i = 0; i < 20; i++)
        image_son(son_n1, false, 0, 0);
    VERIFIER(ecarts_n(son_n1, 3000, ecrites_n, 1024) > 1000, "le flot repris, il bégaie encore");
    // Une piste hors de tout, un gel absurde : sans effet, sans dégât.
    dm = (seq_miroir_t){ SEQ_M_NUAGE, 200, 5, 5, false, 0, 1, 0 };
    VERIFIER(!seq_miroir_jouer(&dm), "une piste 200");
    dm = (seq_miroir_t){ SEQ_M_NUAGE, 1, 254, 129, false, 0, 0x80000000u, 0 };
    seq_miroir_jouer(&dm);
    dm = (seq_miroir_t){ SEQ_M_BEGAYER, 0, 0, 0, false, 0, 0x7FFFFFFFu, 0 };
    seq_miroir_jouer(&dm);
    attendre(4);
    seq_miroir_oublier();
    attendre(60);

    // Et ce que montre une DS en miroir, le même (l'essai de la DS l'a gardé).
    FILE *f = fopen(FICHIER_NUAGE, "rb");
    if (!f)
        printf("  (pas de %s : passer d'abord ./interface pour comparer au miroir d'une DS)\n", FICHIER_NUAGE);
    static bas_garde_n e;
    int lus = 0;
    for (; f && fread(&e, sizeof(e), 1, f) == 1; lus++)
    {
        page_miroir_t *g = &pages_nuage[0];
        g->nom = "ds";
        memcpy(g->bas, e.bas, sizeof(g->bas));
        faux_chef_miroir(&e.p, e.vue);
        attendre(6);
        comparer_bas_n(g);
    }
    if (f)
        fclose(f);
    printf("  %d écrans d'un miroir DS comparés\n", lus);
    ne_plus_suivre_g();
    verifier_ecrans();
}

#endif

// Rien en Compo : le carré (122 × 78) et les gestes (48 × 36) sont en Live.
static void cibles_nuage(void)
{
}
