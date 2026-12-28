// TakoTakt avec la pieuvre. LES MOMENTS (moments/moments.h) : après un geste qui fait quelque chose, son dessin prend la place de
// celui de la page une seconde ou deux. Un geste le demande d'une ligne ; le reste est ici :
//
//   passer(BALAI, dire(NOMS_PISTES[t]), NULL, 0);          `mot` tel qu'il s'écrit : traduit par celui qui l'appelle, ou un nom à lui
//
// À l'arrêt comme en lecture. Un moment en remplace un autre ; l'arrêt de la lecture l'efface.

static struct
{
    int quel;                       // -1 : aucun
    uint32_t debut;                 // l'horloge de MUSIQUE à son début
    char mot[NOM_MAX + 8], quoi[16];
    motif_t notes[NB_PAS];
    moment_t M;
} MO = { .quel = -1 };

static void passer(int quel, const char *mot, const char *quoi, int valeur)
{
    MO.quel = quel;
    MO.debut = MUSIQUE.horloge;
    snprintf(MO.mot, sizeof(MO.mot), "%s", mot ? mot : "");
    snprintf(MO.quoi, sizeof(MO.quoi), "%s", quoi ? quoi : "");
    MO.M = (moment_t){ .mot = mot ? MO.mot : NULL, .quoi = quoi ? MO.quoi : NULL, .valeur = (int16_t)valeur };
}

// Une page de plus : les notes du motif avant qu'on le double (sa première page).
static void passer_etire(int piste, int mesures)
{
    int n = 0;
    for (int i = 0; i < NB_PAS; i++)
    {
        if (piste == PISTE_BATTERIE)
        {   // les trois fûts, l'un au-dessus de l'autre
            for (int f = 0; f < NB_FUTS && n < NB_PAS; f++)
                if (P->batterie.pas[f][i].on)
                    MO.notes[n++] = (motif_t){ (uint8_t)i, (uint8_t)(f * 4), 1 };
            continue;
        }
        const pas_t *s = &P->pistes[piste].pas[i];
        if (s->on && n < NB_PAS)
            MO.notes[n++] = (motif_t){ (uint8_t)i, piste == PISTE_MELODIE || piste == PISTE_BASSE ? s->val : 0, s->duree };
    }
    passer(ETIRE, NULL, NULL, mesures);
    MO.M.notes = MO.notes;
    MO.M.nb = (uint8_t)n;
}

// Le nom d'une scène à l'écran : ceux d'usine en anglais, un autre (le sien) tel quel.
static const char *scene_dite(int s)
{
    static const char *const USINE[] = { "Intro", "Couplet", "Refrain", "Pont", "Fin" };
    const char *nom = P->scenes[borner(s, 0, NB_SCENES - 1)].nom;
    for (int i = 0; i < 5; i++)
        if (!strcmp(nom, USINE[i]))
            return dire(nom);
    return nom;
}

// Une scène part : son carton, une mesure. D'après son nom, celui d'usine ou le même en anglais ; un autre n'en a pas.
static void passer_scene(int s)
{
    static const struct { const char *nom; int quel; } CARTONS[] =
    {
        { "INTRO", INTRO }, { "VERSE", VERSE }, { "CHORUS", DROP }, { "DROP", DROP }, { "BRIDGE", BREAK }, { "BREAK", BREAK }, { "OUTRO", OUTRO },
    };
    if (s < 0 || s >= P->nb_scenes)
        return;
    const char *nom = scene_dite(s);
    for (int i = 0; i < (int)(sizeof(CARTONS) / sizeof(CARTONS[0])); i++)
        if (!strcasecmp(nom, CARTONS[i].nom))
            passer(CARTONS[i].quel, nom, NULL, 0);
}

static void passage_fini(void)
{
    MO.quel = -1;
}

// À chaque image, une fois l'horloge avancée : ceux qui ont fait leur temps s'en vont ; une scène qu'on entend partir amène le sien.
static void tache_passages(void)
{
    static bool jouait;
    static int scene = -1;
    const bool joue = seq_joue();
    const int s = joue && live() ? seq_scene_jouee() : -1;
    if (jouait && !joue)
        passage_fini();
    if (s >= 0 && s != scene)
        passer_scene(s);
    // Un carton ne cache pas ce qui se joue : une scène demandée (son compte à rebours), un geste qu'on tient
    bool dessus = joue && seq_scene_en_attente() != SCENE_AUCUNE;
    for (int k = 0; k < NB_GESTES_TOUS && U.page == PAGE_GESTES; k++)
        dessus |= U.geste[k] || U.xy_tenu;
    if (MO.quel >= INTRO && MO.quel <= OUTRO && dessus)
        passage_fini();
    scene = s;
    jouait = joue;
    if (MO.quel >= 0 && (int32_t)(MUSIQUE.horloge - MO.debut) >= moment_dure(MO.quel))
        passage_fini();
}

// Vrai s'il a pris la place du dessin.
static bool haut_moment(void)
{
    if (MO.quel < 0)
        return false;
    const int32_t temps = (int32_t)(MUSIQUE.horloge - MO.debut);
    if (!image_due(sig(sig(MO.debut, (uint32_t)MO.quel), (uint32_t)moment_image(MO.quel, temps)), false))
        return true;
    cadence_debut();
    vider(&(vue_t){ .x1 = LARGEUR, .y1 = HAUTEUR, .ecran = HAUT }, 0, 17, LARGEUR, 128);
    const vue_t V = vue_dessin(HAUT, DESSIN_X, DESSIN_Y);
    moment(&V, MO.quel, temps, &MO.M);
    cadence_fin();
    return true;
}
