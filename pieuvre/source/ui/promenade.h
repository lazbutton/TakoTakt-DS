// make MESURE=2 PAGE=9 : la ROM se promène seule sur toutes les pages, pendant que la démo joue (outils/promenade.sh). Une page toutes les
// vingt-cinq images : les cinq pistes, les accords, tous les onglets et sous-pages de Son, Réglages, Live ; puis chaque case dont la croix
// change le dessin du haut. À la fin d'un tour, elle ouvre un projet de la carte, l'enregistre, et recommence avec lui ; au tour d'après, le
// projet suivant.
//
// Au journal de l'émulateur : « Etape », ce que la page a coûté (la première image du haut, celle du bas, puis la plus longue d'après, en µs,
// le son ôté) ; « Pointe », chaque demi-seconde à 78 pour cent ou plus, avec les pages qu'elle a vues ; « Minute », ce que la charge a fait de
// pire. promenade.sh en fait le tableau. (Sans « % » : melonDS y chercherait une variable.)
#if defined(MESURE_PAGE) && MESURE_PAGE == 9
#define PROMENADE_PAR 25                // images par page

typedef struct
{
    const char *nom;
    uint8_t mode, page, piste;
    int8_t a, b;                        // Pas : l'onglet ; Accords : la tonalité ; Son : le groupe, la sous-page ; Réglages : la section
    int16_t champ;                      // la case où va la croix, −1 : où elle veut
} etape_t;

#define ETAPES_SON(nom, piste, g, k, p) { nom, MODE_COMPO, PAGE_SON, piste, g, k, (p) < 0 ? -1 : F_PARAM + (p) }
static const etape_t ETAPES[] =
{
    { "PAS accords", MODE_COMPO, PAGE_PAS, 0, 0, 0, -1 }, { "PAS accords, piste", MODE_COMPO, PAGE_PAS, 0, 1, 0, -1 },
    { "PAS basse", MODE_COMPO, PAGE_PAS, 1, 0, 0, -1 }, { "PAS basse, piste", MODE_COMPO, PAGE_PAS, 1, 1, 0, -1 },
    { "PAS arpege", MODE_COMPO, PAGE_PAS, 2, 0, 0, -1 }, { "PAS arpege, piste", MODE_COMPO, PAGE_PAS, 2, 1, 0, -1 },
    { "PAS melodie", MODE_COMPO, PAGE_PAS, 3, 0, 0, -1 }, { "PAS melodie, piste", MODE_COMPO, PAGE_PAS, 3, 1, 0, -1 },
    { "PAS batterie", MODE_COMPO, PAGE_PAS, 4, 0, 0, -1 }, { "PAS batterie, piste", MODE_COMPO, PAGE_PAS, 4, 1, 0, -1 },
    { "ACCORDS", MODE_COMPO, PAGE_ACCORDS, 0, 0, 0, -1 }, { "ACCORDS tonalite", MODE_COMPO, PAGE_ACCORDS, 0, 1, 0, -1 },
    ETAPES_SON("SON osc", 0, 0, 0, -1), ETAPES_SON("SON filtre", 1, 1, 0, -1), ETAPES_SON("SON env volume", 2, 2, 0, -1),
    ETAPES_SON("SON env filtre", 3, 2, 1, -1), ETAPES_SON("SON env hauteur", 0, 2, 2, -1), ETAPES_SON("SON lfo 1", 1, 3, 0, -1),
    ETAPES_SON("SON lfo 2", 2, 3, 1, -1), ETAPES_SON("SON plus timbre", 3, 4, 0, -1), ETAPES_SON("SON plus voix", 0, 4, 1, -1),
    ETAPES_SON("SON piano", 1, GROUPE_PIANO, 0, -1),
    { "SONS premiere page", MODE_COMPO, PAGE_SON, 2, 0, 1, -1 }, { "SONS derniere page", MODE_COMPO, PAGE_SON, 3, 0, 2, -1 },
    ETAPES_SON("SON batterie", PISTE_BATTERIE, 0, 0, -1),
    { "REGLAGES lecture", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_LECTURE, 0, -1 }, { "REGLAGES pistes", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_PISTES, 0, -1 },
    { "REGLAGES midi", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_MIDI, 0, -1 }, { "REGLAGES projet", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_PROJET, 0, -1 },
    { "REGLAGES ecran", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_ECRAN, 0, -1 }, { "REGLAGES groupe", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_ENSEMBLE, 0, -1 },
    { "RESEAUX", MODE_COMPO, PAGE_WIFI, 0, 0, 0, -1 }, { "CLAVIER", MODE_COMPO, PAGE_CLAVIER, 0, 0, 0, -1 },
    { "LIVE jouer", MODE_LIVE, PAGE_JOUER, 0, 0, 0, -1 }, { "LIVE scenes", MODE_LIVE, PAGE_SCENES, 0, 0, 0, -1 },
    { "LIVE tenir", MODE_LIVE, PAGE_GESTES, 0, 0, 0, -1 }, { "LIVE mixage", MODE_LIVE, PAGE_MIXAGE, 0, 0, 0, -1 },
    // Les cases dont la croix change le dessin
    { "REGLAGES horloge", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_LECTURE, 0, F_HORLOGE }, { "REGLAGES echo", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_LECTURE, 0, F_ECHO_R },
    { "REGLAGES casque", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_LECTURE, 0, F_JACK }, { "REGLAGES processeur", MODE_COMPO, PAGE_REGLAGES, 0, SECTION_LECTURE, 0, F_PROC },
    ETAPES_SON("SON osc, glisse", 0, 0, 0, P_GLISSE), ETAPES_SON("SON osc, jeu, arpege", 2, 0, 0, P_JEU), ETAPES_SON("SON osc, desaccord", 0, 0, 0, P_DESACCORD),
    ETAPES_SON("SON filtre, coupure", 0, 1, 0, P_COUPURE), ETAPES_SON("SON env, chute", 0, 2, 0, P_AD), ETAPES_SON("SON lfo, vitesse", 0, 3, 0, P_LFO_VITESSE),
    ETAPES_SON("SON plus, lo-fi", 0, 4, 0, P_LOFI), ETAPES_SON("SON plus, sub", 0, 4, 0, P_SUB), ETAPES_SON("SON plus, saturation", 0, 4, 0, P_SATUR_SORTE),
    ETAPES_SON("SON plus, souffle", 0, 4, 0, P_BRUIT_ENV), ETAPES_SON("SON plus, stereo", 0, 4, 1, P_STEREO), ETAPES_SON("SON plus, pan", 3, 4, 1, P_PAN),
};
#define PR_NEUVE (PR.images % PROMENADE_PAR <= 4)     // (outils/profil.sh : les images d'une page qui vient de changer)
#define NB_ETAPES (int)(sizeof(ETAPES) / sizeof(ETAPES[0]))

static struct
{
    int images, pire, etape;            // l'étape en cours, NB_ETAPES : la liste, l'ouverture, l'enregistrement
    const char *nom, *avant;            // la page qu'on voit, celle d'avant
    uint32_t premier[2], suivant[2];    // le premier écran de cette page, le plus long d'après (µs) : en haut, en bas
    uint32_t somme;                     // tout ce que ses écrans ont pris
    int son, ecran, libre;              // la dernière demi-seconde vue
    char ouvert[48];
} PR = { .nom = "", .avant = "" };

static void promener_dire(void)
{
    if (PR.nom[0])
        fprintf(stderr, "Etape : %s ; haut %u, bas %u ; ensuite %u, %u ; en tout %u\n", PR.nom, (unsigned)PR.premier[HAUT], (unsigned)PR.premier[BAS],
                (unsigned)PR.suivant[HAUT], (unsigned)PR.suivant[BAS], (unsigned)PR.somme);
    memset(PR.premier, 0, sizeof(PR.premier));
    memset(PR.suivant, 0, sizeof(PR.suivant));
    PR.somme = 0;
}

static void promener_montrer(const etape_t *E)
{
    U.mode = E->mode;
    U.ton_ouvert = false;
    if (E->page == PAGE_CLAVIER)
        ouvrir_clavier(B_ENREG_SOUS);
    else
        changer_page(E->page);
    U.piste = E->piste;
    if (E->page == PAGE_PAS)
        U.onglet_pas = E->a;
    else if (E->page == PAGE_ACCORDS)
        U.ton_ouvert = E->a;
    else if (E->page == PAGE_REGLAGES)
        U.section = E->a;
    U.sons_ouverts = E->nom[3] == 'S' && E->page == PAGE_SON;       // « SONS … »
    if (E->page == PAGE_SON)
    {
        U.groupe = E->a;
        if (U.sons_ouverts)
            U.page_sons = E->b == 2 ? nb_pages_sons() - 1 : 0;
        else if (U.groupe < NB_GROUPES)
            U.sous[U.groupe] = (uint8_t)E->b;
    }
    if (E->champ >= 0)
        U.focus = U.focus_haut = cle(W_CHAMP, E->champ);
}

static void promener(void)
{
    static int tour;
    // Une demi-seconde de plus : ses pages, si elle est lourde
    const int son = charge(CHARGE_SON), ecran = charge(CHARGE_ECRAN), libre = charge(CHARGE_LIBRE);
    if (PR.images > 600 && (son != PR.son || ecran != PR.ecran || libre != PR.libre))
    {
        PR.pire = maxi(PR.pire, 100 - libre);
        if (100 - libre >= 78)
            fprintf(stderr, "Pointe : %d (son %d, ecran %d) ; %s > %s\n", 100 - libre, son, ecran, PR.avant, PR.nom);
    }
    PR.son = son;
    PR.ecran = ecran;
    PR.libre = libre;
    if (PR.images && PR.images % 3600 == 0)
        fprintf(stderr, "Minute %d : au pire %d, %u decrochages\n", PR.images / 3600, PR.pire, (unsigned)audio_decrochages());
    if (PR.images++ % PROMENADE_PAR)
        return;
    promener_dire();
    PR.avant = PR.nom;
    if (PR.etape < NB_ETAPES)
    {
        promener_montrer(&ETAPES[PR.etape]);
        PR.nom = ETAPES[PR.etape].nom;
    }
    else if (PR.etape == NB_ETAPES)
    {
        U.mode = MODE_COMPO;
        U.section = SECTION_PROJET;
        changer_page(PAGE_REGLAGES);
        PR.nom = "LES PROJETS";
    }
    else if (PR.etape == NB_ETAPES + 1)
    {
        fprintf(stderr, "Promenade : %d projets sur la carte, %u decrochages\n", U.nb_liste, (unsigned)audio_decrochages());
        if (U.nb_liste)
        {
            strcpy(U.choix, liste_projets[tour % U.nb_liste].fichier);
            appuyer(B_CHARGER);
            appuyer(B_CHARGER);
            seq_lecture();
        }
        snprintf(PR.ouvert, sizeof(PR.ouvert), "ouvert : %.16s", P->nom);
        PR.nom = PR.ouvert;
    }
    else
    {
        const uint32_t t = horloge_ms();
        if (P->nom[0] && tour < U.nb_liste)
            appuyer(B_ENREGISTRER);
        fprintf(stderr, "Promenade : %s, enregistre en %u ms, %u decrochages\n", PR.ouvert, (unsigned)(horloge_ms() - t), (unsigned)audio_decrochages());
        PR.nom = "ENREGISTRE";
        tour++;
    }
    PR.etape = (PR.etape + 1) % (NB_ETAPES + 3);
}

// Autour de chaque écran dessiné (ui_dessiner) : son temps, le son ôté.
static uint32_t promener_avant(void)
{
    return horloge_tops() - audio_tops_son();
}
static void promener_apres(int ecran, uint32_t t0)
{
    const uint32_t us = (uint32_t)((uint64_t)(horloge_tops() - audio_tops_son() - t0) * 1000000u / horloge_frequence());
    PR.somme += us;
    if (!PR.premier[ecran])
        PR.premier[ecran] = us;
    else
        PR.suivant[ecran] = us > PR.suivant[ecran] ? us : PR.suivant[ecran];
}
#else
#define PR_NEUVE false
#endif
