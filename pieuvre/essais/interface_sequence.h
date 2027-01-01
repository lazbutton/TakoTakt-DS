// Essai d'interface, fiche E20 de PLAN-SAMPLER.md (../source/ui/lot_sequence.h) :
// la page Pas : la place d'un pas.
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
// Sur une machine forte (interface_32, liste_32) : la case d'une piste par grains, et ce
// qu'on entend du séquenceur : la place de chaque pas, les grains sur les divisions du
// pas (swing et tempo qui change compris), la boucle qui suit le tempo. Sur la DS : la
// case d'une table d'ondes seule. (La place dans le son d'une table, l'avance du MIDI et
// les décisions d'un miroir : essai_places_et_temps d'essais.c. Les sons, le miroir et
// les réglages d'une piste viennent d'interface_grain.h et d'interface_nuage_live.h.)

#define VUE_S (VUE_LOTS + VUE_GRAIN + VUE_NUAGE + VUE_FUTS)     // sa zone de la vue

static page_miroir_t pages_sequence[4];

// La page Pas d'une piste du synthé, le segment du pas.
static void page_pas_s(int piste)
{
    if (ui_essai_mode() == MODE_LIVE)
        touche(KEY_R);
    toucher(W_ONGLET, PAGE_PAS);
    if (ui_essai_piste() != piste)
        toucher(W_PISTE, piste);
    toucher(W_BOUTON, B_ONGLET_PAS);
    VERIFIER(ui_essai_page() == PAGE_PAS && ui_essai_piste() == piste, "page %d, piste %d", ui_essai_page(), ui_essai_piste());
}

// Choisit ce pas, allumé (le toucher l'éteint, puis le rallume).
static void choisir_pas_s(int piste, int i)
{
    P.pistes[piste].pas[i].on = 1;
    toucher(W_PAS, i);
    toucher(W_PAS, i);
    VERIFIER(ui_essai_pas() == i && P.pistes[piste].pas[i].on, "le pas %d choisi au lieu de %d", ui_essai_pas(), i);
}

static void comparer_bas_s(const page_miroir_t *g)
{
    int n = 0;
    for (int i = 0; i < HAUTEUR * LARGEUR; i++)
        n += dessin_image(BAS)[i] != g->bas[i];
    if (n)
    {
        char nom[64];
        snprintf(nom, sizeof(nom), "captures/ECHEC-miroir-sequence-%s.png", g->nom);
        png_ecrire(nom, g->bas, dessin_image(BAS), 2);
    }
    VERIFIER(!n, "%s : %d pixels de l'écran du bas diffèrent de ceux du chef", g->nom, n);
}

// La case d'une piste qui se lit ainsi : au stylet et aux touches, les marques de la grille.
static void essai_case_s(int lecture)
{
    demarrer();
    sons_du_grain();
    page_pas_s(0);
    VERIFIER(!present(W_CHAMP, F_SEQUENCE) && present(W_CHAMP, F_PAS_PROB), "une case sans nuage ni table");
    poser_piste_n(0, "onde", LECTURE_TRAIT);
    VERIFIER(!present(W_CHAMP, F_SEQUENCE), "une case pour un sample d'un trait");
    poser_piste_n(0, lecture == LECTURE_TABLE ? "tables" : "onde", lecture);
    VERIFIER(present(W_CHAMP, F_SEQUENCE) && present(W_CHAMP, F_PAS_PROB), "pas de case");
    verifier_ecrans();
    memset(P.places, 0, sizeof(P.places));
    for (int i = 0; i < 4; i++)
        P.pistes[0].pas[4 * i].on = 1;
    choisir_pas_s(0, 4);
    capture(lecture == LECTURE_TABLE ? "sequence-table" : "sequence-nuage");
    regler(F_SEQUENCE, KEY_RIGHT);
    VERIFIER(P.places[0][4] == 1, "la place du pas 5 : %d", P.places[0][4]);
    verifier_ecrans();
    regler(F_SEQUENCE, KEY_UP);
    VERIFIER(P.places[0][4] == 11, "dix de plus : %d", P.places[0][4]);
    P.places[0][0] = 1;
    P.places[0][8] = 64;
    P.places[0][12] = PLACE_PAS_MAX;
    P.places[0][13] = 90;
    P.pistes[0].pas[13].on = 0;     // éteint : sa place ne se montre pas
    attendre(2);
    verifier_ecrans();
    verifier_projet();
    capture(lecture == LECTURE_TABLE ? "sequence-table-places" : "sequence-nuage-places");
    int autres = 0;
    for (int t = 0; t < NB_PISTES; t++)
        for (int i = 0; i < PAS_MAX; i++)
            autres += P.places[t][i] != 0;
    VERIFIER(autres == 5, "%d places écrites au lieu de 5", autres);
    // Éteint et rallumé, un pas garde sa place ; la corbeille de la piste les ôte toutes.
    choisir_pas_s(0, 8);
    VERIFIER(P.places[0][8] == 64, "le pas rallumé : %d", P.places[0][8]);
    P.places[1][3] = 7;
    toucher(W_BOUTON, B_ONGLET_PISTE);
    verifier_ecrans();
    toucher(W_BOUTON, B_EFFACER);
    toucher(W_BOUTON, B_EFFACER);
    attendre(2);
    autres = 0;
    for (int i = 0; i < PAS_MAX; i++)
        autres += P.places[0][i] != 0;
    VERIFIER(!autres && P.places[1][3] == 7, "la piste effacée garde %d places (celle d'une autre : %d)", autres, P.places[1][3]);
    toucher(W_BOUTON, B_ONGLET_PAS);
    // Un seul instrument : le son de la première piste, les pas de la choisie.
    P.solo = 1;
    seq_appliquer();
    toucher(W_PISTE, 2);
    attendre(2);
    VERIFIER(present(W_CHAMP, F_SEQUENCE), "un seul instrument : pas de case");
    choisir_pas_s(2, 0);
    regler(F_SEQUENCE, KEY_RIGHT);
    VERIFIER(P.places[2][0] == 1 && !P.places[0][0], "un seul instrument : la place %d", P.places[2][0]);
    verifier_ecrans();
    P.solo = 0;
    seq_appliquer();
    attendre(2);
    VERIFIER(!present(W_CHAMP, F_SEQUENCE), "chacune son son : la case reste");
    verifier_ecrans();
}

// Le miroir montre la page de son chef : d'un trait, puis avec la case. Rend le nombre
// de pages comparées ; il reste miroir.
static int essai_miroir_s(void)
{
    demarrer();
    sons_du_grain();
    mener_g();
    page_pas_s(0);
    for (int i = 0; i < 4; i++)
        P.pistes[0].pas[4 * i].on = 1;
    choisir_pas_s(0, 4);
    attendre(96);               // la note que fait entendre le pas s'éteint : le voyant de la piste avec
    int np = 0;
    poser_piste_n(0, "onde", LECTURE_TRAIT);
    garder_page(&pages_sequence[np++], "trait");
    P.places[0][0] = 1;
    P.places[0][4] = 50;
    P.places[0][12] = PLACE_PAS_MAX;
    poser_piste_n(0, "tables", LECTURE_TABLE);
    garder_page(&pages_sequence[np++], "table");
    if (MACHINE_FORTE)
    {
        poser_piste_n(0, "onde", LECTURE_GRAINS);
        garder_page(&pages_sequence[np++], "nuage");
    }
    ne_plus_mener_g();
    faux_carte(true);           // le miroir n'a pas les sons
    ui_init(&P, &C);
    samples_oublier();
    attendre(96);
    for (int k = 0; k < np; k++)
    {
        if (!k)
            suivre_g(&pages_sequence[k].p, pages_sequence[k].vue);
        else
            faux_chef_miroir(&pages_sequence[k].p, pages_sequence[k].vue);
        attendre(6);
        VERIFIER(present(W_CHAMP, F_SEQUENCE) == (k > 0), "%s : la case", pages_sequence[k].nom);
        comparer_bas_s(&pages_sequence[k]);
        verifier_ecrans();
    }
    return np;
}

#if !MACHINE_FORTE

static void essai_sequence(void)
{
    titre("la place d'un pas, sur la DS : la case d'une table d'ondes ; un nuage, joué d'un trait, n'en a pas");
    demarrer();
    sons_du_grain();
    page_pas_s(0);
    poser_piste_n(0, "onde", LECTURE_GRAINS);
    P.places[0][0] = 40;
    attendre(2);
    VERIFIER(!present(W_CHAMP, F_SEQUENCE) && P.places[0][0] == 40, "un nuage : la case, ou sa place perdue (%d)",
             P.places[0][0]);
    verifier_ecrans();
    essai_case_s(LECTURE_TABLE);

    titre("la place d'un pas : un miroir DS montre la page de son chef, un iPhone compris");
    essai_miroir_s();
    page_miroir_t *g = &pages_sequence[1];
    grain_defaut(g->p.grains[0]);
    g->vue[VUE_S] = LECTURE_GRAINS;
    g->vue[VUE_S + 1] = 0;
    faux_chef_miroir(&g->p, g->vue);
    attendre(6);
    VERIFIER(present(W_CHAMP, F_SEQUENCE), "la case d'un chef iPhone");
    verifier_ecrans();
    capture("sequence-miroir-ds");
    // Une vue abîmée se borne.
    memset(g->vue + VUE_S, 255, VUE_SEQUENCE);
    faux_chef_miroir(&g->p, g->vue);
    attendre(6);
    VERIFIER(!present(W_CHAMP, F_SEQUENCE), "une lecture inconnue montre la case");
    verifier_ecrans();
    ne_plus_suivre_g();
    verifier_ecrans();
}

#else

// Le séquenceur s'écoute de la première trame de la lecture (« son_s ») : une mesure à 90
// tient 87 276 trames.
#define TRAMES_S_MAX 90000
static int16_t son_s[2 * TRAMES_S_MAX];
#define PISTE_S PISTE_MELODIE

static void poser_son_s(const char *nom, const int16_t *ech, int trames, const fson_tempo_t *tempo)
{
    patch_t p = patch_aurora();
    fson_sample_t s = { .frequence = FSON_FREQ_HAUTE, .canaux = 1, .nb_zones = 1,
                        .zones = { { .racine = 60, .derniere = 127, .tete = (uint32_t)trames } } };
    fson_son_t f = { .nom = nom, .patch = &p, .sample = &s, .zones = { ech }, .tempo = tempo };
    son_n = 0;
    VERIFIER(fson_ecrire(&f, son_ecrire, NULL) == FSON_OK, "%s ne s'écrit pas", nom);
    char fichier[FICHIER_MAX];
    projet_fichier_de(nom, fichier);
    faux_son(fichier, son_octets, son_n);
}

// Un projet où seule la mélodie joue ce son par grains, sans rien d'autre autour ; ses pas
// sont à allumer. Rend le bloc de son nuage.
static uint8_t *projet_s(const char *fichier, int tempo, int swing)
{
    for (int t = 0; t < NB_PISTES; t++)
    {
        for (int i = 0; i < PAS_MAX; i++)
            P.pistes[t].pas[i].on = 0;
        P.pistes[t].muet = 0;
    }
    memset(P.batterie.pas, 0, sizeof(P.batterie.pas));
    projet_valider(&P);         // (un pas de batterie éteint garde une frappe)
    memset(P.places, 0, sizeof(P.places));
    P.tempo = (uint16_t)tempo;
    P.swing = (uint8_t)swing;
    P.solo = 0;
    P.pistes[PISTE_S].longueur = 16;
    P.pistes[PISTE_S].octave = 0;
    poser_piste_n(PISTE_S, fichier, LECTURE_GRAINS);
    uint8_t *p = P.pistes[PISTE_S].patch.p;
    p[P_AR] = p[P_LFO_HAUTEUR] = p[P_UNISSON] = p[P_BRUIT] = p[P_SUB] = p[P_SATURATION] = p[P_TREMOLO] = 0;
    synthe_patch(PISTE_S, &P.pistes[PISTE_S].patch);
    attendre(40);
    return P.grains[PISTE_S];
}

static void pas_s(int i, int duree, int place)
{
    P.pistes[PISTE_S].pas[i] = (pas_t){ .on = 1, .val = 60, .vel = 100, .duree = (uint8_t)duree, .prob = 100 };
    P.places[PISTE_S][i] = (uint8_t)place;
}

// Lance la lecture et garde « trames » trames depuis sa première impulsion (le premier
// bloc décidé : le moteur finit d'abord celui qui est entamé).
static void lire_s(int trames)
{
    seq_appliquer();
    seq_lecture();
    const int reste = (int)((BLOC - moteur_trames_sorties() % BLOC) % BLOC);
    int16_t avant[2 * BLOC];
    moteur_rendre(avant, reste);
    moteur_rendre(son_s, trames);
}

static void arreter_s(void)
{
    seq_arret();
    attendre(40);
}

// Les coups séparés par du silence (au moins « silence » trames) : le milieu de chacun,
// d'après son énergie. Rend leur nombre.
static int coups_s(int trames, int silence, double *milieu, int max)
{
    int crete = 0, n = 0, dernier = -1;
    for (int i = 0; i < trames; i++)
        crete = abs(son_s[2 * i]) > crete ? abs(son_s[2 * i]) : crete;
    const int seuil = crete / 16;
    double e = 0, me = 0;
    for (int i = 0; i <= trames; i++)
    {
        const bool fin = i == trames;
        if (dernier >= 0 && (fin || i - dernier > silence))
        {
            if (n < max)
                milieu[n] = me / e;
            n++;
            dernier = -1;
            e = me = 0;
        }
        if (fin || crete < 200 || abs(son_s[2 * i]) <= seuil)
            continue;
        const double c = (double)son_s[2 * i] * son_s[2 * i];
        e += c;
        me += c * i;
        dernier = i;
    }
    return n;
}

#define DEUX_MS 65.5            // en trames

static void essai_sequence(void)
{
    titre("la place d'un pas : la case d'une piste par grains, celle d'une table");
    essai_case_s(LECTURE_GRAINS);
    essai_case_s(LECTURE_TABLE);

    titre("la place d'un pas : un miroir montre la page de son chef, au pixel près");
    essai_miroir_s();
    ne_plus_suivre_g();
    verifier_ecrans();

    titre("la place d'un pas, dans le son : quatre notes, chacune prise à son endroit");
    demarrer();
    enum { QUART = 16000 };
    static const int PERIODES[4] = { 96, 48, 24, 12 };      // 341, 682, 1 364 et 2 727 Hz
    int16_t *ech = malloc(4 * QUART * sizeof(int16_t));
    for (int i = 0; i < 4 * QUART; i++)
        ech[i] = (int16_t)(12000 * sinf(6.2831853f * (float)i / (float)PERIODES[i / QUART]));
    poser_son_s("Quarts", ech, 4 * QUART, NULL);
    free(ech);
    uint8_t *b = projet_s("quarts", 120, SWING_DROIT);
    b[G_VITESSE] = 100;         // à l'arrêt : la place, et rien d'autre
    b[G_PLACE] = 48;            // la piste : le deuxième quart
    static const int OU[4] = { 3, 0, 1, 2 };                // le quart de chaque temps
    pas_s(0, 2, 111 + 1);
    pas_s(4, 2, 16 + 1);
    pas_s(8, 2, 0);             // celle de la piste
    pas_s(12, 2, 79 + 1);
    lire_s(4 * 16364);
    arreter_s();
    for (int t = 0; t < 4; t++)
    {
        double r[4], autres = 0;
        for (int q = 0; q < 4; q++)
        {
            r[q] = raie_n(son_s + 2 * (t * 16364 + 1500), 6000, 32728.5 / PERIODES[q]);
            autres += q == OU[t] ? 0 : r[q];
        }
        printf("  temps %d : 341 Hz %.0f, 682 Hz %.0f, 1364 Hz %.0f, 2727 Hz %.0f\n", t + 1, r[0], r[1], r[2], r[3]);
        VERIFIER(r[OU[t]] > 200 && r[OU[t]] > 10 * autres, "le temps %d ne joue pas son quart (%d)", t + 1, OU[t] + 1);
    }

    titre("calé sur le tempo : un grain à chaque double croche, swing compris");
    demarrer();
    sons_du_grain();
    b = projet_s("fine", 120, 62);
    b[G_VITESSE] = 100;
    b[G_PLACE] = 64;
    b[G_TAILLE] = 38;           // 19,8 ms : du silence entre deux
    b[G_TEMPO] = TEMPO_DOUBLE;
    const double demi = 5 * pow(100, 38 / 127.0) * 32.7285 / 2;
    pas_s(0, 16, 0);
    const double impulsion = 32728.5 * 60 / 120 / PPQN;
    int n = (int)(96 * impulsion) - 200;
    lire_s(n);
    arreter_s();
    double milieu[32], pire = 0;
    int nb = coups_s(n, 1200, milieu, 32);
    for (int k = 0; k < 16 && k < nb; k++)
    {
        // À 62 %, un pas impair commence 7,44 impulsions après le pair.
        const double la = (12 * (k / 2) + (k & 1 ? 7.44 : 0)) * impulsion + demi;
        pire = fabs(milieu[k] - la) > pire ? fabs(milieu[k] - la) : pire;
    }
    printf("  %d grains, à %.1f trames de leur double croche au pire\n", nb, pire);
    VERIFIER(nb == 16 && pire < DEUX_MS, "%d grains au lieu de 16, à %.1f trames au pire", nb, pire);

    titre("calé sur le tempo : le tempo qui change les emmène");
    P.swing = SWING_DROIT;
    lire_s(16364);              // quatre pas à 120, puis le reste de la mesure à 150
    P.tempo = 150;
    seq_appliquer();
    const double pas_150 = 32728.5 * 60 / 150 / 4;
    n = (int)(12 * pas_150) - 300;
    moteur_rendre(son_s, n);
    arreter_s();
    nb = coups_s(n, 1200, milieu, 32);
    pire = 0;
    for (int k = 2; k < 11 && k < nb; k++)
    {
        const double e = fabs(milieu[k] - milieu[k - 1] - pas_150);
        pire = e > pire ? e : pire;
    }
    printf("  à 150 : %d grains, à %.1f trames d'un pas au pire\n", nb, pire);
    VERIFIER(nb >= 11 && nb <= 13 && pire < DEUX_MS, "%d grains, un pas faux de %.1f trames", nb, pire);

    // Deux temps à 120, une bouffée de 1 200 Hz (8 ms) 20 ms après chacun, et un dixième de
    // seconde de trop au bout : lue à la suite, la boucle arriverait en retard au tour
    // d'après. Des grains de 12 ms, 300 par seconde : lue aux trois quarts de sa vitesse,
    // une bouffée ne s'étale que de ±1,5 ms autour de sa place. À 1 200 Hz, deux grains de
    // suite s'y ajoutent en phase (un quart des 3,3 ms qui les séparent : un tour) ; le
    // hasard de hauteur (13 centièmes) ôte le calage d'un grain sur l'autre, qui la
    // déplacerait.
    titre("une boucle de 120 jouée à 90 : sa hauteur gardée, sur les temps à 2 ms près, reprise au premier");
    demarrer();
    enum { BOUCLE = 32728, DE_TROP = 3272, APRES = 655, DEMI = 131 };
    ech = calloc(BOUCLE + DE_TROP, sizeof(int16_t));
    for (int t = 0; t < 2; t++)
        for (int i = -DEMI; i <= DEMI; i++)
            ech[t * BOUCLE / 2 + APRES + i] = (int16_t)(12000 * (0.5 + 0.5 * cos(M_PI * i / DEMI))
                                                        * cos(2 * M_PI * 1200 * i / 32728.5));
    static const fson_tempo_t TEMPO = { .milli_bpm = 120000, .temps = 2 };
    poser_son_s("Boucle", ech, BOUCLE + DE_TROP, &TEMPO);
    free(ech);
    const double noire = 32728.5 * 60 / 90;
    n = (int)(4 * noire) - 500;
    for (int cas = 0; cas < 3; cas++)
    {
        // Un nuage par note ; un seul pour la piste ; puis un pas qui prend la boucle au
        // milieu : au tour suivant, elle repart de la place de la piste.
        b = projet_s("boucle", 90, SWING_DROIT);
        b[G_TAILLE] = 24;
        b[G_DENSITE] = 127;
        b[G_EPAIS] = 1;
        b[G_D_HAUTEUR] = 32;
        b[G_SUIVRE] = 1;
        b[G_NUAGE] = cas == 1;
        pas_s(0, 16, cas == 2 ? 64 + 1 : 0);
        lire_s(n);
        arreter_s();
        nb = coups_s(n, 2000, milieu, 32);
        // Au troisième cas, seul compte ce qui suit la reprise (le troisième temps).
        const int premier = cas == 2 ? 2 : 0;
        int j = 0;
        while (j < nb && j < 32 && milieu[j] < premier * noire - 500)
            j++;
        pire = 0;
        for (int t = premier; t < 4 && j + t - premier < nb; t++)
        {
            const double e = fabs(milieu[j + t - premier] - (t * noire + APRES / 0.75));
            pire = e > pire ? e : pire;
        }
        printf("  cas %d : %d bouffées, à %.1f trames de leur place au pire (2 ms : 65)\n", cas, nb - j, pire);
        VERIFIER(nb - j == 4 - premier && pire < DEUX_MS, "cas %d : %d bouffées, à %.1f trames de leur place", cas, nb - j, pire);
        const int la = (int)(3 * noire + APRES / 0.75) - 512;
        const double juste = raie_n(son_s + 2 * la, 1024, 1200), bas = raie_n(son_s + 2 * la, 1024, 900),
                     haut = raie_n(son_s + 2 * la, 1024, 1600);
        printf("  1200 Hz %.0f, 900 Hz %.0f, 1600 Hz %.0f\n", juste, bas, haut);
        VERIFIER(juste > 50 && juste > 4 * bas && juste > 4 * haut, "cas %d : la boucle change de hauteur (%.0f, %.0f, %.0f)", cas,
                 bas, juste, haut);
    }
    verifier_projet();
}

#endif

// La page Pas, sa cinquième case : une table d'ondes, que les deux machines montrent.
static void cibles_sequence(void)
{
    sons_du_grain();
    page_pas_s(0);
    poser_piste_n(0, "tables", LECTURE_TABLE);
    VERIFIER(present(W_CHAMP, F_SEQUENCE), "pas de case pour la place d'un pas");
    cibles_compo("Pas, la place d'un pas");
    memset(P.samples[0], 0, sizeof(P.samples[0]));
    memset(P.grains[0], 0, GRAIN_OCTETS);
    seq_appliquer();
    attendre(4);
}
