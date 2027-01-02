// TakoTakt avec la pieuvre. Le miroir : la vue que le chef écrit, que le miroir lit ; et ses touches, qui ne font rien.

// Le miroir (Réglages › Ensemble › Miroir, par la box). Le chef écrit à
// chaque image la vue de son écran, que ses miroirs reprennent quand elle
// change : la page et ce qui y est choisi, ce que le doigt tient (le filtre,
// un geste, une touche), son message, le nom qu'il tape, sa couleur. Le reste
// (le projet, le son, le Live) arrive par le flot du miroir.
enum
{
    V_PAGE, V_MODE, V_PAGE_AUTRE, V_PISTE, V_PAS, V_ACCORD, V_GROUPE, V_SECTION, V_FUT, V_ONGLET_PAS,
    V_DRAPEAUX,     // bits : tonalité, ⋯, suivre, apprendre, fin du set, solo, filtre tenu, L tenu
    V_CLAVIER,      // bits : majuscule, chiffres ; la vue des sons ouverte pour un fût, pour une piste ; les scènes de la page Accords
    V_OCTAVE, V_SCENE, V_GESTES, V_GESTE_DOIGT, V_CIBLES, V_XY_X, V_XY_Y, V_BREAK, V_ACCENT, V_SORTE,
    V_SONS,         // la vue des sons : sa page + 1, 0 fermée
    V_FOCUS = 24,               // 4 octets
    V_TOUCHE = 28,              // 4
    V_MESSAGE_N = 32,           // 2 : le message, compté
    V_CLAVIER_BUT = 34,         // 2
    V_MESSAGE = 36,             // 48
    V_NOM = V_MESSAGE + 48,     // NOM_MAX
    // La famille Carte : ce que l'écran dit des sons de la carte du chef
    V_NB_SONS = V_NOM + NOM_MAX,
    V_SANS_CARTE,
    V_SAMPLES,                  // la page montrée : bits, ceux qui sont des samples
    V_PLACES,                   // 2 par piste : la place de son son + 1, 0 retouché
    V_SONS_PISTES = V_PLACES + 2 * NB_PISTES,       // NOM_MAX par piste : son nom, s'il vient de la carte
    V_PAGE_SONS = V_SONS_PISTES + NB_PISTES * NOM_MAX,      // NOM_MAX par son : les noms de la page montrée
    // Le sample de la piste choisie (sample_vu_t)
    V_SAMPLE = V_PAGE_SONS + SONS_PAGE * NOM_MAX,           // son état, et ses zones dans les bits 3 à 7
    V_S_GRAVE, V_S_AIGU, V_S_DEBUT, V_S_NB, V_S_RANG,
    V_S_KO,                     // 2
    V_S_BOUCLE = V_S_KO + 2,    // 2
    V_S_ONDE = V_S_BOUCLE + 2,  // 4 bits par colonne
    V_FIN = V_S_ONDE + (ONDE_L + 1) / 2,
    // Puis la zone de chaque lot (ui_ids.h), que son fragment écrit et lit
    V_GRAIN = VUE_LOTS,
    V_NUAGE = V_GRAIN + VUE_GRAIN,
    V_FUTS = V_NUAGE + VUE_NUAGE,
    V_SEQUENCE = V_FUTS + VUE_FUTS,
    V_RENDUS = V_SEQUENCE + VUE_SEQUENCE,
    V_BIBLIO = V_RENDUS + VUE_RENDUS,
    V_FIN_LOTS = V_BIBLIO + VUE_BIBLIO
};
_Static_assert(V_FIN <= VUE_LOTS && V_FIN_LOTS <= ENS_VUE && NB_GESTES_TOUS <= 8, "les lots dans la vue du miroir");
_Static_assert(ONDE_MAX < 16 && SAMPLE_ZONES_MAX < 32 && SAMPLE_ILLISIBLE < 8 && ONDE_L < 256, "le sample dans la vue du miroir");
_Static_assert(SONS_LAB_MAX <= 255 && V_SONS < V_FOCUS && V_FIN <= ENS_VUE && sizeof(U.message) == 48, "la vue du miroir");

static void vue_ecrire(uint8_t *v)
{
    memset(v, 0, ENS_VUE);
    v[V_PAGE] = (uint8_t)U.page;
    v[V_MODE] = (uint8_t)U.mode;
    v[V_PAGE_AUTRE] = (uint8_t)U.page_autre;
    v[V_PISTE] = (uint8_t)U.piste;
    v[V_PAS] = (uint8_t)U.pas;
    v[V_ACCORD] = (uint8_t)U.accord;
    v[V_GROUPE] = (uint8_t)(U.groupe | (U.groupe < NB_GROUPES ? U.sous[U.groupe] : 0) << 4);
    v[V_SECTION] = (uint8_t)U.section;
    v[V_FUT] = (uint8_t)U.fut;
    v[V_ONGLET_PAS] = (uint8_t)U.onglet_pas;
    v[V_DRAPEAUX] = (uint8_t)(U.ton_ouvert | U.suite << 1 | U.suivre << 2 | U.apprendre << 3 | U.fin_du_set << 4
                              | U.solo << 5 | U.xy_tenu << 6 | U.l_tenu << 7);
    v[V_CLAVIER] = (uint8_t)(U.maj | U.chiffres << 1 | U.sons_fut << 2 | U.sons_ouverts << 3 | U.scenes_ouvertes << 4);
    v[V_OCTAVE] = (uint8_t)U.octave_clavier;
    v[V_SCENE] = (uint8_t)U.scene;
    for (int k = 0; k < NB_GESTES_TOUS; k++)
        v[V_GESTES] |= (uint8_t)(U.geste[k] << k);
    v[V_GESTE_DOIGT] = (uint8_t)(int8_t)U.geste_doigt;
    v[V_CIBLES] = U.cibles;
    v[V_XY_X] = (uint8_t)(int8_t)U.xy_x;
    v[V_XY_Y] = (uint8_t)(int8_t)U.xy_y;
    v[V_BREAK] = U.break_coupes;
    v[V_ACCENT] = C->accent;
    v[V_SORTE] = (uint8_t)U.message_sorte;
    v[V_SONS] = (uint8_t)(U.sons_ouverts || U.sons_fut ? U.page_sons + 1 : 0);
    for (int i = 0; i < 4; i++)
    {
        v[V_FOCUS + i] = (uint8_t)((uint32_t)U.focus >> (8 * i));
        v[V_TOUCHE + i] = (uint8_t)((uint32_t)U.touche >> (8 * i));
    }
    v[V_MESSAGE_N] = (uint8_t)U.message_n;
    v[V_MESSAGE_N + 1] = (uint8_t)(U.message_n >> 8);
    v[V_CLAVIER_BUT] = (uint8_t)U.clavier_but;
    v[V_CLAVIER_BUT + 1] = (uint8_t)(U.clavier_but >> 8);
    // Le message seulement tant qu'il se montre (il ne change pas la vue
    // en s'effaçant image après image).
    if (U.message_images > 0)
        memcpy(v + V_MESSAGE, U.message, sizeof(U.message));
    memcpy(v + V_NOM, U.nom_edite, NOM_MAX);
    // Les sons de la carte : la page montrée (sinon rien), et les pistes qui
    // en jouent un.
    v[V_NB_SONS] = (uint8_t)nb_sons_carte;
    v[V_SANS_CARTE] = !stockage_pret();
    for (int i = 0; i < SONS_PAGE && (U.sons_ouverts || U.sons_fut); i++)
    {
        int k = place_dans_page(U.page_sons, i) - NB_PREREGLAGES;
        if (k < 0)
            continue;
        memcpy(v + V_PAGE_SONS + i * NOM_MAX, sons_carte[k].entete.nom, NOM_MAX);
        v[V_SAMPLES] |= (uint8_t)((sons_carte[k].entete.forme == FSON_SAMPLE) << i);
    }
    for (int t = 0; t < NB_PISTES; t++)
    {
        int k = son_de(t);
        v[V_PLACES + 2 * t] = (uint8_t)(k + 1);
        v[V_PLACES + 2 * t + 1] = (uint8_t)((k + 1) >> 8);
        if (k < 0 && SU[t].usine < 0)
            k = SU[t].lab;
        if (k >= NB_PREREGLAGES)
            memcpy(v + V_SONS_PISTES + t * NOM_MAX, sons_carte[k - NB_PREREGLAGES].entete.nom, NOM_MAX);
    }
    // La zone de chaque lot (déjà à zéro)
#define X(L, l) l##_vue_ecrire(v + V_##L);
    POUR_LES_LOTS(X)
#undef X
    if (batterie_choisie() || !a_sample(piste_son()))
        return;
    const sample_vu_t *s = sample_vu();
    v[V_SAMPLE] = (uint8_t)(s->etat | s->zones << 3);
    v[V_S_GRAVE] = s->grave;
    v[V_S_AIGU] = s->aigu;
    v[V_S_DEBUT] = s->debut;
    v[V_S_NB] = s->nb;
    v[V_S_RANG] = s->rang;
    v[V_S_KO] = (uint8_t)s->ko;
    v[V_S_KO + 1] = (uint8_t)(s->ko >> 8);
    v[V_S_BOUCLE] = (uint8_t)s->boucle;
    v[V_S_BOUCLE + 1] = (uint8_t)(s->boucle >> 8);
    for (int i = 0; i < ONDE_L; i++)
        v[V_S_ONDE + i / 2] |= (uint8_t)(s->onde[i] << (i % 2 * 4));
}

// Un texte venu d'ailleurs : terminé, sans octet de contrôle.
static void texte_recu(char *d, const uint8_t *s, int n)
{
    memcpy(d, s, (size_t)n);
    d[n - 1] = 0;
    for (int i = 0; d[i]; i++)
        if ((unsigned char)d[i] < 0x20 || d[i] == 0x7F)
            d[i] = ' ';
}

static int lire_v32(const uint8_t *v)
{
    return (int)((uint32_t)v[0] | (uint32_t)v[1] << 8 | (uint32_t)v[2] << 16 | (uint32_t)v[3] << 24);
}

// La vue du chef, dans les bornes de ce que l'écran sait montrer.
static void vue_lire(const uint8_t *v)
{
    // Les lots d'abord : ce que le chef en montre (son onglet Grain, sa
    // section Rendus) borne la suite.
#define X(L, l) l##_vue_lire(v + V_##L);
    POUR_LES_LOTS(X)
#undef X
    U.page = borner(v[V_PAGE], 0, PAGE_DERNIERE);
    U.mode = v[V_MODE] == MODE_LIVE ? MODE_LIVE : MODE_COMPO;
    U.page_autre = borner(v[V_PAGE_AUTRE], 0, PAGE_DERNIERE);
    U.piste = borner(v[V_PISTE], 0, PISTE_BATTERIE);
    U.pas = borner(v[V_PAS], 0, PAS_MAX - 1);
    U.accord = borner(v[V_ACCORD], 0, nb_accords() - 1);
    U.groupe = borner(v[V_GROUPE] & 15, 0, GROUPE_GRAIN);
    if (U.groupe < NB_GROUPES)
        U.sous[U.groupe] = (uint8_t)borner(v[V_GROUPE] >> 4, 0, nb_sous_pages(U.groupe) - 1);
    U.section = borner(v[V_SECTION], 0, NB_SECTIONS - 1 + rendus_section());
    U.fut = borner(v[V_FUT], 0, NB_FUTS - 1);
    U.onglet_pas = v[V_ONGLET_PAS] ? 1 : 0;
    uint8_t d = v[V_DRAPEAUX];
    U.ton_ouvert = d & 1;
    U.suite = d >> 1 & 1;
    U.suivre = d >> 2 & 1;
    U.apprendre = d >> 3 & 1;
    U.fin_du_set = d >> 4 & 1;
    U.solo = d >> 5 & 1;
    U.xy_tenu = d >> 6 & 1;
    U.l_tenu = d >> 7 & 1;
    U.maj = v[V_CLAVIER] & 1;
    U.chiffres = v[V_CLAVIER] >> 1 & 1;
    U.sons_fut = v[V_CLAVIER] >> 2 & 1;
    U.scenes_ouvertes = v[V_CLAVIER] >> 4 & 1;
    U.octave_clavier = borner(v[V_OCTAVE], 0, 6);
    U.scene = borner(v[V_SCENE], 0, NB_SCENES - 1);
    for (int k = 0; k < NB_GESTES_TOUS; k++)
        U.geste[k] = v[V_GESTES] >> k & 1;
    U.geste_doigt = borner((int8_t)v[V_GESTE_DOIGT], -1, NB_GESTES_TOUS - 1);
    U.cibles = v[V_CIBLES] & 15;
    U.xy_x = borner((int8_t)v[V_XY_X], -69, 69);
    U.xy_y = borner((int8_t)v[V_XY_Y], -51, 51);
    U.break_coupes = v[V_BREAK];
    U.sons_ouverts = v[V_CLAVIER] >> 3 & 1;
    DU_CHEF.nb = borner(v[V_NB_SONS], 0, SONS_LAB_MAX);
    DU_CHEF.pas_de_carte = v[V_SANS_CARTE] != 0;
    DU_CHEF.samples = v[V_SAMPLES];
    for (int i = 0; i < SONS_PAGE; i++)
        texte_recu(DU_CHEF.page[i], v + V_PAGE_SONS + i * NOM_MAX, NOM_MAX);
    for (int t = 0; t < NB_PISTES; t++)
    {
        int k = v[V_PLACES + 2 * t] | v[V_PLACES + 2 * t + 1] << 8;
        DU_CHEF.place[t] = k <= NB_PREREGLAGES + DU_CHEF.nb ? k - 1 : -1;
        texte_recu(DU_CHEF.piste[t], v + V_SONS_PISTES + t * NOM_MAX, NOM_MAX);
    }
    sample_vu_t *s = &DU_CHEF.sample;
    s->etat = (uint8_t)borner(v[V_SAMPLE] & 7, SAMPLE_AUCUN, SAMPLE_ILLISIBLE);
    s->zones = (uint8_t)borner(v[V_SAMPLE] >> 3, s->etat == SAMPLE_PRET, SAMPLE_ZONES_MAX);
    s->grave = v[V_S_GRAVE] & 127;
    s->aigu = v[V_S_AIGU] & 127;
    s->debut = (uint8_t)borner(v[V_S_DEBUT], 0, ONDE_L);
    s->nb = (uint8_t)borner(v[V_S_NB], 0, SONS_LAB_MAX);
    s->rang = (uint8_t)borner(v[V_S_RANG], 0, s->nb);
    s->ko = (uint16_t)(v[V_S_KO] | v[V_S_KO + 1] << 8);
    s->boucle = (uint16_t)(v[V_S_BOUCLE] | v[V_S_BOUCLE + 1] << 8);
    for (int i = 0; i < ONDE_L; i++)
        s->onde[i] = (uint8_t)borner(v[V_S_ONDE + i / 2] >> (i % 2 * 4) & 15, 0, ONDE_MAX);
    U.page_sons = borner(v[V_SONS] - 1, 0, nb_pages_sons() - 1);
    if (v[V_ACCENT] < NB_ACCENTS && v[V_ACCENT] != U.accent_miroir)
    {
        U.accent_miroir = v[V_ACCENT];
        palette_choisir(U.accent_miroir);
        zones_oublier(HAUT);
        zones_oublier(BAS);
    }
    U.focus = lire_v32(v + V_FOCUS);
    U.touche = lire_v32(v + V_TOUCHE);
    int but = v[V_CLAVIER_BUT] | v[V_CLAVIER_BUT + 1] << 8;
    U.clavier_but = but == B_RENOMMER || but == B_RENOMMER_SCENE || lot_du_bouton(but) >= 0 ? but : B_ENREG_SOUS;
    texte_recu(U.nom_edite, v + V_NOM, NOM_MAX);
    // Un message nouveau du chef (pas pendant l'aide du miroir).
    uint16_t n = (uint16_t)(v[V_MESSAGE_N] | v[V_MESSAGE_N + 1] << 8);
    if (n != U.message_n_vu && U.aide_images <= 0)
    {
        U.message_n_vu = n;
        if (v[V_MESSAGE])
        {
            texte_recu(U.message, v + V_MESSAGE, (int)sizeof(U.message));
            U.message_sorte = borner(v[V_SORTE], MSG_OK, MSG_ALERTE);
            U.message_images = MESSAGE_IMAGES;
        }
    }
}

#define SELECT_TENU_IMAGES 60   // SELECT tenu une seconde : quitter le miroir

// Quitter le miroir : le projet du chef devient celui de cette DS, le
// synthé le reprend (sans les gestes du chef), la lecture s'arrête.
static void quitter_miroir(void)
{
    ensemble_quitter();
    appliquer_projet();
    U.accent_miroir = -1;
    palette_choisir(C->accent);
    zones_oublier(HAUT);
    zones_oublier(BAS);
    U.liste_valide = false;
    for (int k = 0; k < NB_GESTES_TOUS; k++)
        U.geste[k] = false;
    U.geste_doigt = -1;
    U.xy_x = U.xy_y = 0;
    U.xy_tenu = false;
    lots_lacher();
    U.solo = false;
    U.apprendre = false;
    U.select_images = 0;
    U.aide_images = 0;
    U.mode = MODE_COMPO;
    changer_page(PAGE_REGLAGES);
    U.section = SECTION_ENSEMBLE;
    ui_message("Miroir quitté : le projet est à toi");
}

// Une image du miroir : ses touches ne font rien (sauf SELECT tenu, qui le
// quitte, et l'aide qu'une autre montre) ; l'écran reprend la vue du chef.
static void tache_miroir(uint32_t appuye, uint32_t tenu)
{
    const ens_t *en = ensemble();
    if (tenu & KEY_SELECT)
    {
        if (++U.select_images >= SELECT_TENU_IMAGES)
        {
            quitter_miroir();
            return;
        }
    }
    else
    {
        U.select_images = 0;
    }
    if (appuye & (KEY_A | KEY_B | KEY_X | KEY_Y | KEY_L | KEY_R | KEY_START | KEY_SELECT | KEY_TOUCH | KEY_UP
                  | KEY_DOWN | KEY_LEFT | KEY_RIGHT))
    {
        U.aide_images = MESSAGE_IMAGES;
        message(MSG_ATTENTE, "Miroir de %s · SELECT tenu : quitter", en->chef);
    }
    if (U.aide_images > 0)
        U.aide_images--;
    suivre_progression();
    const uint8_t *v = ens_miroir_vue(en);
    if (v && en->mir.vues != U.vues_lues)
    {
        U.vues_lues = en->mir.vues;
        vue_lire(v);
    }
    suivre_progression();
    int cg, cd;
    synthe_cretes(&cg, &cd);
    U.ng = cg > U.ng ? cg : U.ng * 7 / 8;
    U.nd = cd > U.nd ? cd : U.nd * 7 / 8;
    U.focus_haut = U.focus;
    relever_musique();
    tache_passages();
}
