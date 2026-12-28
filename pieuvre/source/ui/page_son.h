// TakoTakt avec la pieuvre. Compo › Son : la page, ses onglets et ses sous-pages, l'écran du haut d'OSC, de FILTER et de MORE. Fiche P20.

// La vue des sons montre la page du son de la piste choisie (un son
// retouché : la page ne change pas).
static void page_du_son(void)
{
    int p = batterie_choisie() ? futs_place() : son_courant();
    if (p >= 0)
        U.page_sons = page_de_place(p);
    else if (batterie_choisie() && futs_vue())
        U.page_sons = borner(U.page_sons, premiere_page_sons(), nb_pages_sons() - 1);
}

// L'onglet Grain de la page Son est-il là : la piste choisie est du synthé,
// elle nomme un sample, et le fragment du grain le donne (lot_grain.h).
static bool onglet_grain(void)
{
    return !batterie_choisie() && a_sample(piste_son()) && grain_onglet();
}

// La ligne du son : ‹, son nom (et le type d'un sample du Lab), › ; le chevron dit qu'elle s'ouvre. Le toucher ouvre la vue des sons, dont la ligne est à elle
// (ligne_des_sons, page_sons.h) : mêmes boutons, mêmes places.
#define LIGNE_SON_Y 28
static void fleche_du_son(int id, int x, int cx, int sens)
{
    ajouter(W_BOUTON, id, x, LIGNE_SON_Y, 30, 22);
    const bool f = focus(W_BOUTON, id);
    if (!zone(cle(W_BOUTON, id), sig(f, x)))
        return;
    const vue_t V = place_neuve(BAS, x, LIGNE_SON_Y, 30, 22);
    if (f)
        croix_cadre(&V, x, LIGNE_SON_Y, 30, 22);
    chevron(&V, PX(cx), PX(39), sens, CLAIR);
}

static void ligne_du_son(const char *nom)
{
    fleche_du_son(B_PRE_PREC, 4, 12, -1);
    ajouter(W_BOUTON, B_SONS, 37, LIGNE_SON_Y, 182, 22);
    const bool f = focus(W_BOUTON, B_SONS);
    const int type = biblio_type_piste();
    if (zone(cle(W_BOUTON, B_SONS), sig_texte(sig(sig(f, 1), type), nom)))
    {
        const vue_t V = place_neuve(BAS, 37, LIGNE_SON_Y, 182, 22);
        if (f)
            croix_cadre(&V, 37, LIGNE_SON_Y, 182, 22);
        // Un sample du Lab dit son type (NOTE, LOOP…), en petit après son nom.
        const char *dit = type ? dire(biblio_nom_type(type)) : "";
        const int lt = dit[0] ? largeur_mot(MOT_7, dit) + PX(7) : 0;
        char t[NOM_MAX + 8];
        snprintf(t, sizeof(t), "%s", nom);
        const int taille = tenir(t, sizeof(t), 150 - lt / PX(1)), w = largeur_mot(taille, t), x = PX(128) - (w + lt) / 2;
        mot(&V, taille, x, PX(34), t, BLANC, GAUCHE);
        lib(&V, x + w + PX(7), PX(36), dit, FAIBLE, GAUCHE);
        chevron_debout(&V, x + w + lt + PX(11), PX(39), 1, CLAIR);
    }
    fleche_du_son(B_PRE_SUIV, 222, 244, 1);
}

// Les réglages de la page Son, huit par page. Ceux qui font un son sont devant (Osc,
// Filtre) ; Env, LFO et Plus ont des sous-pages, toutes faites pareil : d'une enveloppe
// à l'autre, d'un LFO à l'autre, une case garde sa place.
typedef struct
{
    const char *nom;
    uint8_t p[8];
} sous_page_t;

static const sous_page_t SOUS_PAGES[NB_GROUPES][SOUS_PAGES_MAX] =
{
    // (P_LARGEUR : la place de ce qui sert à ce son, case_du_timbre)
    [GROUPE_OSC] = { { "", { P_FORME1, P_FORME2, P_DEMITONS, P_DESACCORD, P_MIX, P_LARGEUR, P_GLISSE, P_JEU } } },
    [GROUPE_FILTRE] = { { "", { P_FILTRE, P_COUPURE, P_RESO, P_ENV_FILTRE, P_SUIVI, P_VEL_FILTRE, P_SATURATION, P_BRUIT } } },
    [GROUPE_ENV] =
    {
        { "Volume", { P_AA, P_AD, P_AS, P_AR, P_AT, P_AC, P_VELOCITE, P_VOLUME } },
        { "Filtre", { P_FA, P_FD, P_FS, P_FR, P_FT, P_FC, P_VEL_FILTRE, P_ENV_FILTRE } },
        { "Hauteur", { P_HA, P_HD, P_HS, P_HR, P_HT, P_HC, P_VEL_HAUTEUR, P_ENV_MOD } },
    },
    [GROUPE_LFO] =
    {
        { "LFO 1", { P_LFO_FORME, P_LFO_VITESSE, P_LFO_TEMPO, P_LFO_DEPART,
                     P_LFO_HAUTEUR, P_LFO_FILTRE, P_TREMOLO, P_LFO_LARGEUR } },
        { "LFO 2", { P_LFO2_FORME, P_LFO2_VITESSE, P_LFO2_TEMPO, P_LFO2_DEPART,
                     P_LFO2_HAUTEUR, P_LFO2_FILTRE, P_LFO2_VOLUME, P_LFO2_TIMBRE } },
    },
    [GROUPE_PLUS] =
    {
        { "Timbre", { P_MODE, P_FM, P_LARGEUR, P_LOFI, P_SUB, P_SUB_SORTE, P_SATUR_SORTE, P_BRUIT_ENV } },
        { "Voix", { P_UNISSON, P_ECART, P_STEREO, P_DERIVE, P_PHASE, P_VOLUME, P_PAN, P_ECHO } },
    },
};

static int nb_sous_pages(int groupe)
{
    int n = 0;
    while (groupe < NB_GROUPES && n < SOUS_PAGES_MAX && SOUS_PAGES[groupe][n].nom)
        n++;
    return n > 1 ? n : 1;
}

// La sous-page que montre l'écran d'un groupe : la sienne s'il est choisi, sinon la première.
static int sous_page_de(int groupe)
{
    return U.groupe == groupe && groupe < NB_GROUPES ? U.sous[groupe] : 0;
}

// Le son a-t-il un carré qui s'entend, ou qui module ?
static bool a_un_carre(const uint8_t *p)
{
    return p[P_FORME2] == 1 || (p[P_FORME1] == 1 && p[P_MODE] != MODE_FM);
}

// Osc, la sixième case : ce qui sert à ce son. L'indice en FM, la largeur d'un carré,
// sinon le sub (tous trois sont aussi à leur place dans Plus).
static int case_du_timbre(const uint8_t *p)
{
    return p[P_MODE] == MODE_FM ? P_FM : (a_un_carre(p) ? P_LARGEUR : P_SUB);
}

// Le son ne l'entend pas, tel qu'il est réglé : la case est grise.
static bool sans_effet(int id)
{
    const uint8_t *p = patch_son()->p;
    const bool sample = a_sample(piste_son()), fm = p[P_MODE] == MODE_FM;
    switch (id)
    {
        case P_FORME1:
            return fm || (p[P_MODE] == MODE_MIX && p[P_MIX] == 127);
        case P_FORME2:
            return !fm && !p[P_MIX];
        case P_DEMITONS:
        case P_DESACCORD:
            return !sample && !fm && !p[P_MIX];
        case P_LARGEUR:
            return sample || !a_un_carre(p);
        case P_MODE:
            return sample;
        case P_FM:
            return sample || !fm;
        case P_ECART:
        case P_STEREO:
            return !p[P_UNISSON];
        case P_SUB_SORTE:
            return !p[P_SUB];
        case P_SATUR_SORTE:
            return !p[P_SATURATION];
        case P_BRUIT_ENV:
            return !p[P_BRUIT];
        case P_FA:
        case P_FD:
        case P_FS:
        case P_FR:
        case P_FT:
        case P_FC:
            return p[P_ENV_FILTRE] == 64 && !(p[P_BRUIT] && p[P_BRUIT_ENV]) && !onglet_grain();
        case P_HA:
        case P_HD:
        case P_HS:
        case P_HR:
        case P_HT:
        case P_HC:
        case P_VEL_HAUTEUR:
            return p[P_ENV_MOD] == 64;
        case P_LFO_VITESSE:
            return p[P_LFO_TEMPO];
        case P_LFO2_VITESSE:
            return p[P_LFO2_TEMPO];
        default:
            return false;
    }
}

// Le nom d'une case de la page Son : celui du réglage, ou ce qu'il mène dans ce son.
static const char *nom_reglage(int id)
{
    static const char *const TIMBRES[3] = { "Largeur", "FM", "Pano" };
    switch (id)
    {
        case P_LFO_LARGEUR:
        case P_LFO2_TIMBRE:
            return TIMBRES[patch_timbre(patch_son(), a_sample(piste_son()))];
        case P_ENV_FILTRE:
            return U.groupe == GROUPE_ENV ? "Effet" : "Env";
        default:
            return PARAMS[id].nom;
    }
}

// Le nom d'une sous-page (la troisième enveloppe : ce qu'elle mène), et si le son s'en sert.
static const char *nom_sous_page(int groupe, int k)
{
    if (groupe == GROUPE_ENV && k == 2)
    {
        static const char *const MODES[NB_MODES_OSC] = { "Hauteur", "Sync", "FM", "Hauteur" };
        return a_sample(piste_son()) ? "Hauteur" : MODES[patch_son()->p[P_MODE] % NB_MODES_OSC];
    }
    return SOUS_PAGES[groupe][k].nom;
}

static bool sous_page_sert(int groupe, int k)
{
    const uint8_t *p = patch_son()->p;
    if (groupe == GROUPE_ENV)
        return k == 0 || (k == 1 ? !sans_effet(P_FA) : !sans_effet(P_HA));
    if (groupe != GROUPE_LFO)
        return false;
    return k ? p[P_LFO2_HAUTEUR] | p[P_LFO2_FILTRE] | p[P_LFO2_VOLUME] | p[P_LFO2_TIMBRE]
             : p[P_LFO_HAUTEUR] | p[P_LFO_FILTRE] | p[P_TREMOLO] | p[P_LFO_LARGEUR];
}

// Les sous-pages d'un groupe, l'une sous l'autre à gauche des cases ; un point : le son
// s'en sert.
#define SOUS_L 46
static void choix_sous_pages(int groupe, int n, couleur_t c)
{
    for (int k = 0; k < n; k++)
    {
        const int y = 80 + k * 78 / n, h = 80 + (k + 1) * 78 / n - y;
        segment(W_BOUTON, B_SOUS_PAGE + k, 4, y, SOUS_L, h, dire_pour(nom_sous_page(groupe, k), "sous-page"),
                &(segment_t){ .choisi = U.sous[groupe] == k, .teinte = c & 7, .dy = h > 30 ? 2 : 1, .point = sous_page_sert(groupe, k) ? PART(0.8) : 0 });
    }
}

// Les huit cases de l'onglet choisi, telles que ce son les montre. Rend faux là où il n'y en a pas (le piano, le nuage).
static bool cases_du_son(int ids[8])
{
    if (U.groupe >= NB_GROUPES)
        return false;
    const uint8_t *cases = SOUS_PAGES[U.groupe][nb_sous_pages(U.groupe) > 1 ? U.sous[U.groupe] : 0].p;
    for (int i = 0; i < 8; i++)
        ids[i] = F_PARAM + (U.groupe == GROUPE_OSC && cases[i] == P_LARGEUR ? case_du_timbre(patch_son()->p) : cases[i]);
    if (U.groupe == GROUPE_OSC && a_sample(piste_son()))
    {
        // Les demi-tons, le désaccord, la glisse et le jeu gardent leur place.
        ids[0] = F_SAMPLE;
        ids[1] = F_ZONES;
        ids[4] = F_DEPART;
        ids[5] = F_BOUCLE;
    }
    return true;
}

// Le préréglage (‹ ›), puis les groupes de réglages et le piano (♪) en
// onglets : deux panneaux de quatre réglages, précédés des sous-pages du groupe
// s'il en a, ou le piano en grand et son octave.
static bool onglet_grain(void);

static void page_son(void)
{
    pastilles();
    if (batterie_choisie())
    {
        // Le fût choisit son sample dans la vue des sons, à la place de sa
        // page (lot_futs.h) : les pages de la carte seulement.
        if (vue_ouverte())
        {
            U.page_sons = borner(U.page_sons, premiere_page_sons(), nb_pages_sons() - 1);
            ligne_des_sons();
            vue_sons(futs_place(), couleur_piste());
            return;
        }
        page_son_batterie();
        return;
    }
    couleur_t c = couleur_piste();
    if (U.groupe == GROUPE_GRAIN && !onglet_grain())
        U.groupe = 0;           // une piste sans nuage

    const int p = son_courant();
    const bool sample = a_sample(piste_son());
    U.page_sons = borner(U.page_sons, 0, nb_pages_sons() - 1);      // la liste du chef s'en va avec lui
    if (U.sons_ouverts)
    {
        ligne_des_sons();
        vue_sons(p, c);
        return;
    }
    ligne_du_son(nom_son_ecran(piste_son()));

    // Les groupes, puis le piano (♪) ; le choisi souligné de la couleur de la
    // piste. Le premier d'une piste à sample : Sample, à la place d'Osc ; et
    // après lui, quand elle l'a (onglet_grain), l'onglet Grain : sept
    // onglets, de 35 de large.
    static const uint8_t XG[NB_GROUPES + 2] = { 4, 45, 86, 128, 169, 210, 252 };
    const bool grain = onglet_grain();
    const int nb = NB_GROUPES + 1 + grain;
    for (int i = 0; i < nb; i++)
    {
        const int g = !grain || i == 0 ? i : (i == 1 ? GROUPE_GRAIN : i - 1);
        const int x = grain ? 4 + i * 248 / nb : XG[i], l = (grain ? 4 + (i + 1) * 248 / nb : XG[i + 1]) - x;
        if (g != GROUPE_PIANO)
        {
            segment(W_GROUPE, g, x, 54, l, 22, dire(g == GROUPE_GRAIN ? "Grain" : !g && sample ? "Smpl" : NOMS_GROUPES[g]),
                    &(segment_t){ .choisi = U.groupe == g, .teinte = c & 7 });
            continue;
        }
        ajouter(W_GROUPE, g, x, 54, l, 22);
        const bool choisi = U.groupe == g, f = focus(W_GROUPE, g);
        if (!zone(cle(W_GROUPE, g), sig(sig(sig(choisi, f), U.piste), x)))
            continue;
        vue_t V = place_neuve(BAS, x, 54, l, 22);
        if (f)
            croix_cadre(&V, x, 54, l, 22);
        note_de_musique(&V, PX(x + l / 2), PX(61), choisi ? BLANC : GRIS_MOT);
        V.teinte = c & 7;
        if (choisi)
            ligne(&V, PX(x + l / 2 - 7), PX(70.5), PX(x + l / 2 + 8), PX(70.5), BLANC);
    }

    if (U.groupe == GROUPE_PIANO)
    {
        page_piano();
        return;
    }
    if (U.groupe == GROUPE_GRAIN)
    {
        grain_dessiner();       // le nuage de la piste, de 80 à 158 (lot_grain.h)
        return;
    }
    int ids[8];
    cases_du_son(ids);
    const int n = nb_sous_pages(U.groupe), x = n > 1 ? 6 + SOUS_L : 4;
    if (n > 1)
        choix_sous_pages(U.groupe, n, c);
    panneau_reglages(x, 80, 252 - x, 39, ids, 4, 0, NULL);
    panneau_reglages(x, 120, 252 - x, 39, ids + 4, 4, 0, NULL);
}

// Un trait d'un pixel et demi : le même, doublé à côté.
static void tracer(int x0, int y0, int x1, int y1, couleur_t c)
{
    d_ligne(x0, y0, x1, y1, c);
    if (abs(x1 - x0) >= abs(y1 - y0))
        d_ligne(x0, y0 + 1, x1, y1 + 1, c);
    else
        d_ligne(x0 + 1, y0, x1 + 1, y1, c);
}

// Une valeur et son unité, sur une ligne de base.
static int valeur_unite(int x, int yb, const char *v, const char *u)
{
    int w = tx(x, yb, &POLICE_FORTE, C_TEXTE, v);
    if (u[0])
        w += 2 + tx(x + w + 2, yb, &POLICE_PETITE, C_SECOND, u);
    return w;
}

// « SINE + TRI +12 · POLY » : les oscillateurs en une ligne ; d'un sample, comment il se joue.
static void resume_du_son(char *t, int n)
{
    const uint8_t *p = patch_son()->p;
    static const char *const LIENS[NB_MODES_OSC] = { "+", "Sync", "FM", "Anneau" };
    char v[4][12] = { "", "", "", "" };
    const int R[4] = { P_FORME1, P_FORME2, P_DEMITONS, P_JEU };
    for (int i = 0; i < 4; i++)
        champ_valeur(F_PARAM + R[i], p[R[i]], v[i], sizeof(v[i]));
    if (a_sample(piste_son()))
        snprintf(t, (size_t)n, "%s · %s", dire("Sample"), v[3]);
    else
        snprintf(t, (size_t)n, "%s %s %s%s%s · %s", v[0], dire(LIENS[p[P_MODE] % NB_MODES_OSC]), v[1], p[P_DEMITONS] == 24 ? "" : " ",
                 p[P_DEMITONS] == 24 ? "" : v[2], v[3]);
    if (p[P_UNISSON])
    {
        const size_t l = strlen(t);
        snprintf(t + l, (size_t)n - l, " · %d %s", p[P_UNISSON] + 1, dire("voix"));
    }
}

enum { SON_OSC, SON_FILTRE, SON_ENV, SON_LFO, SON_PLUS, SON_PIANO, SON_GRAIN, SON_SAMPLE, SON_VUE, SON_FUT, NB_HAUTS_SON };
static int quel_son(void);

// La bande d'un onglet : la piste, le nom du son, et une ligne à lui. Trop longue à côté d'un nom long, elle perd ses derniers morceaux.
static void bande_avec(const char *resume)
{
    char t[96];
    const char *nom = nom_son_ecran(piste_son());
    snprintf(t, sizeof(t), "%s", resume);
    for (char *p; largeur_mot(MOT_10, nom) + PX(8) + largeur_mot(MOT_7, t) > PX(D_HAUT - G_HAUT);)
    {
        for (p = t + strlen(t); p > t && strncmp(p, " · ", 4);)
            p--;
        *p = 0;
        if (p == t)
            break;
    }
    bande_son(U.piste, nom, t);
}

// La même, écrite une fois : elle ne dépend que du son choisi, et un sprintf par image se paie.
static void bande_du_patch(void (*ecrire)(char *t, int n))
{
    static struct
    {
        uint32_t s;
        char t[96];
    } LIGNE;
    uint32_t s = sig(sig((uint32_t)(uintptr_t)ecrire, U.piste), a_sample(piste_son()));
    for (int i = 0; i < NB_PARAMS; i++)
        s = sig(s, patch_son()->p[i]);
    if (s != LIGNE.s)
    {
        LIGNE.s = s;
        ecrire(LIGNE.t, sizeof(LIGNE.t));
    }
    bande_avec(LIGNE.t);
}

// Celle qui sert partout où l'onglet n'a rien de mieux à dire : ce qu'est le son.
static void bande_resume(void)
{
    bande_du_patch(resume_du_son);
}

static void resume_du_filtre(char *t, int n)
{
    static const uint8_t R[3] = { P_FILTRE, P_ENV_FILTRE, P_SUIVI };
    char v[3][16];
    for (int i = 0; i < 3; i++)
        champ_valeur(F_PARAM + R[i], patch_son()->p[R[i]], v[i], sizeof(v[i]));
    snprintf(t, (size_t)n, "%s · %s %s · %s %s", v[0], dire("Env"), v[1], dire("Suivi"), v[2]);
}

static void bande_filtre(void)
{
    bande_du_patch(resume_du_filtre);
}

// Où est la croix parmi les huit cases de l'onglet (0 à 7), −1 ailleurs ; `ids` : ces cases (cases_du_son).
static int croix_du_son(const int ids[8])
{
    for (int i = 0; i < 8; i++)
        if (U.focus_haut == cle(W_CHAMP, ids[i]))
            return i;
    return -1;
}

// La rangée du panneau où est la croix (celle du haut si elle n'y est pas) : ses quatre noms et ce qu'ils valent, comme en bas. À
// n'écrire que pour redessiner, après haut_du.
typedef struct
{
    const char *noms[4];
    char dits[4][16];
} rangee_t;

static void rangee_du_son(rangee_t *R, const int ids[8], int croix)
{
    for (int i = 0; i < 4; i++)
    {
        const int id = ids[i + (croix >= 4 ? 4 : 0)];
        R->noms[i] = champ_dit(id);
        champ_valeur(id, champ_lire(id), R->dits[i], sizeof(R->dits[i]));
    }
}

// Ce que montre l'écran du haut d'OSC, de FILTER et de MORE : un dessin par sorte de réglage, d'après la case où est la croix. Le nom d'un
// onglet ne compte pas : MODE est le même patineur partout.
enum { VU_BALANCE, VU_PATINEUR, VU_SPIROGRAPHE, VU_COLLINE, VU_AMPOULE, VU_IRIS, VU_PHARE };

static int vu_du_son(int id)
{
    switch (id - F_PARAM)
    {
        case P_GLISSE: case P_JEU: return VU_PATINEUR;
        case P_LOFI: return VU_COLLINE;
        case P_SATUR_SORTE: return VU_AMPOULE;
        case P_BRUIT_ENV: return VU_IRIS;
        case P_SUB: case P_SUB_SORTE: return U.groupe == GROUPE_OSC ? VU_BALANCE : VU_SPIROGRAPHE;
        case P_STEREO: case P_VOLUME: case P_PAN: case P_ECHO: return VU_PHARE;
        default: return U.groupe == GROUPE_FILTRE ? VU_IRIS : U.groupe == GROUPE_PLUS && U.sous[GROUPE_PLUS] == 1 ? VU_SPIROGRAPHE : VU_BALANCE;
    }
}

// La case où est la croix, −1 si elle est ailleurs que dans le panneau.
static int case_vue(int ids[8])
{
    const int k = cases_du_son(ids) ? croix_du_son(ids) : -1;
    return k < 0 ? -1 : ids[k];
}

// Les valeurs d'un dessin, telles que l'écran du bas les écrit : quatre réglages du son choisi.
static void dits_du_son(etat_t *E, char t[4][16], const uint8_t R[4])
{
    for (int i = 0; i < 4; i++)
    {
        champ_valeur(F_PARAM + R[i], patch_son()->p[R[i]], t[i], sizeof(t[i]));
        E->dits[i] = t[i];
    }
}

// Le premier oscillateur, tel qu'on l'entend : en FM, la porteuse est toujours un sinus.
static int forme_entendue(const uint8_t *p)
{
    return p[P_MODE] == MODE_FM ? 3 : p[P_FORME1];
}

// Le filtre, et ce qui passe par lui : l'iris. La première page refaite, le modèle des autres (haut.h).
static void vu_iris(int id)
{
    static const uint8_t R[4] = { P_COUPURE, P_RESO, P_SATURATION, P_BRUIT };
    const uint8_t *p = patch_son()->p;
    etat_t E = { .actif = -1, .piste = (int8_t)piste_son() };
    for (int i = 0; i < 4; i++)
    {
        E.v[i] = (int16_t)((p[R[i]] * 200 + 127) / 254);
        if (id == F_PARAM + R[i] || (i == 3 && id == F_PARAM + P_BRUIT_ENV))
            E.actif = (int8_t)i;
    }
    if (haut_du(dessin_iris, &E, 0, seq_joue()))
    {
        char t[4][16];
        dits_du_son(&E, t, R);
        haut_dessin(dessin_iris, &E);
    }
}

// Les deux oscillateurs : la balance ; dessous, la rangée du panneau où est la croix. Elle ne vit que si le second est désaccordé.
static void vu_balance(const int ids[8], int croix)
{
    const uint8_t *p = patch_son()->p;
    son_t S = { .place = seq_joue() ? (int32_t)(MUSIQUE.position & 0x3fffffff) : -1, .mix = p[P_MIX], .large = p[P_LARGEUR], .rangee = croix >= 4 || U.groupe == GROUPE_PLUS };
    etat_t E = { .v = { (int16_t)forme_entendue(p), p[P_FORME2], (int16_t)(p[P_DEMITONS] - 24), (int16_t)(p[P_DESACCORD] - 50) },
                 .actif = (int8_t)(croix < 0 ? -1 : croix & 3), .piste = -1, .cachette = (uint8_t)elle(), .plus = &S };
    uint32_t s = sig(sig(S.mix, S.large), S.rangee);
    for (int i = croix >= 4 ? 4 : 0, n = 0; n < 4; i++, n++)
        s = sig(sig(s, (uint32_t)ids[i]), (uint32_t)champ_lire(ids[i]));
    if (haut_du(dessin_balance, &E, s, seq_joue() && E.v[3]))
    {
        rangee_t R;
        rangee_du_son(&R, ids, croix);
        for (int i = 0; i < 4; i++)
        {
            S.noms[i] = R.noms[i];
            E.dits[i] = R.dits[i];
        }
        haut_dessin(dessin_balance, &E);
    }
}

// GLIDE et MODE : le patineur, sur les notes de la piste. L'arpège monte ses notes dans l'ordre, comme au début d'un accord.
static void vu_patineur(int id)
{
    if (haut_attend())
        return;
    static const uint8_t R[4] = { P_JEU, P_GLISSE, P_JEU, P_JEU };
    const uint8_t *p = patch_son()->p;
    motif_pas_t Q;
    uint32_t s = relever_motif(&Q, 0, PAS_MAX, true);
    if (U.piste == PISTE_ARPEGE)
        for (int i = 0; i < Q.nb; i++)
        {
            uint8_t n[NOTES_ACCORD_MAX] = { 0 };
            seq_notes_du_pas(U.piste, COUPS[i].p, &P->accords[seq_accord()], i, n);
            COUPS[i].n = n[0];
        }
    // (les notes de l'arpège tiennent à l'accord et à son ordre, déjà dans l'empreinte par la première, sauf l'ordre)
    s = sig(sig(s, (uint32_t)P->pistes[PISTE_ARPEGE].mode), (uint32_t)P->pistes[PISTE_ARPEGE].etendue);
    const son_t S = { .place = Q.place, .notes = COUPS, .nb = (uint8_t)(Q.muet && Q.place >= 0 ? 0 : Q.nb), .longueur = Q.longueur, .accord = U.piste == PISTE_ACCORDS };
    etat_t E = { .v = { p[P_JEU], (int16_t)(p[P_GLISSE] * 12) }, .actif = id == F_PARAM + P_JEU ? 0 : 1, .piste = (int8_t)U.piste, .plus = &S };
    if (haut_du(dessin_patineur, &E, s, seq_joue()))
    {
        char t[4][16];
        dits_du_son(&E, t, R);
        haut_dessin(dessin_patineur, &E);
    }
}

// L'unisson, l'écart, la dérive, le sub : le spirographe.
static void vu_spirographe(int id)
{
    const uint8_t *p = patch_son()->p;
    const son_t S = { .place = seq_joue() ? (int32_t)(MUSIQUE.position & 0x3fffffff) : -1 };
    etat_t E = { .v = { (int16_t)forme_entendue(p), (int16_t)(p[P_UNISSON] + 1), (int16_t)((p[P_ECART] * 50 + 63) / 127), p[P_SUB] }, .actif = -1, .piste = -1, .plus = &S };
    switch (id - F_PARAM)
    {
        case P_UNISSON: E.actif = 1; break;
        case P_ECART: case P_DERIVE: E.actif = 2; break;
        case P_SUB: case P_SUB_SORTE: E.actif = 3; break;
        default: break;
    }
    const bool sample = a_sample(piste_son());
    if (haut_du(dessin_spirographe, &E, sample, seq_joue()))
    {
        char onde[16];
        champ_valeur(F_PARAM + P_FORME1, E.v[0], onde, sizeof(onde));
        E.dits[0] = sample ? dire("Smpl") : onde;
        haut_dessin(dessin_spirographe, &E);
    }
}

// LO-FI : la colline. Les bits et la fréquence qu'elle montre sont ceux de la maquette, de plus en plus grossiers avec la dose.
static void vu_colline(void)
{
    const int d = patch_son()->p[P_LOFI];
    const son_t S = { .place = seq_joue() ? 0 : -1 };
    const etat_t E = { .v = { (int16_t)(d ? (8 * 127 - 7 * d + 63) / 127 : 16), (int16_t)(d ? 3360 / (14 + d) : 480), 0, (int16_t)d }, .actif = 0, .piste = (int8_t)piste_son(), .plus = &S };
    if (haut_du(dessin_colline, &E, 0, seq_joue()))
        haut_dessin(dessin_colline, &E);
}

// CLIP : l'ampoule.
static void vu_ampoule(void)
{
    static const uint8_t R[4] = { P_SATUR_SORTE, P_SATURATION, P_SATURATION, P_SATURATION };
    const uint8_t *p = patch_son()->p;
    const son_t S = { .place = seq_joue() ? 0 : -1 };
    etat_t E = { .v = { p[P_SATUR_SORTE], p[P_SATURATION] }, .actif = 0, .piste = (int8_t)piste_son(), .plus = &S };
    if (haut_du(dessin_ampoule, &E, 0, seq_joue()))
    {
        char t[4][16];
        dits_du_son(&E, t, R);
        haut_dessin(dessin_ampoule, &E);
    }
}

// STEREO, VOLUME, PAN, ECHO : le phare (P21). v : PAN de −100 à 100, STEREO de 0 à 200, ECHO et VOLUME de 0 à 100.
static void vu_phare(int id)
{
    static const uint8_t R[4] = { P_PAN, P_STEREO, P_ECHO, P_VOLUME };
    const uint8_t *p = patch_son()->p;
    etat_t E = { .v = { (int16_t)((p[P_PAN] - 64) * 100 / 64), (int16_t)(p[P_STEREO] * 200 / 127), (int16_t)(p[P_ECHO] * 100 / 127), (int16_t)(p[P_VOLUME] * 100 / 127) },
                 .actif = -1, .piste = (int8_t)piste_son() };
    for (int i = 0; i < 4; i++)
        if (id == F_PARAM + R[i])
            E.actif = (int8_t)i;
    if (haut_du(dessin_phare, &E, 0, seq_joue()))
    {
        char t[4][16];
        dits_du_son(&E, t, R);
        haut_dessin(dessin_phare, &E);
    }
}

static void haut_filtre(void)
{
    int ids[8];
    vu_iris(case_vue(ids));
    bande_filtre();
}

// OSC et MORE.
static void haut_osc(void)
{
    int ids[8];
    const int id = case_vue(ids);
    switch (vu_du_son(id))
    {
        case VU_PATINEUR: vu_patineur(id); break;
        case VU_SPIROGRAPHE: vu_spirographe(id); break;
        case VU_COLLINE: vu_colline(); break;
        case VU_AMPOULE: vu_ampoule(); break;
        case VU_IRIS: vu_iris(id); break;
        case VU_PHARE: vu_phare(id); break;
        default: vu_balance(ids, croix_du_son(ids)); break;
    }
    bande_resume();
}

// Pour les onglets d'avant leur fiche : l'ancien écran du haut, sans ses deux premiers panneaux (OSC et FILTER, refaits). La vue des sons et
// le piano, en attendant les leurs, ont la balance.
static void haut_son_avant(void)
{
    if (quel_son() == SON_VUE || quel_son() == SON_PIANO)
    {
        static const int IDS[8] = { F_PARAM + P_FORME1, F_PARAM + P_FORME2, F_PARAM + P_DEMITONS, F_PARAM + P_DESACCORD };
        vu_balance(IDS, -1);
        bande_resume();
        return;
    }
    const uint8_t *p = patch_son()->p;
    couleur_t c = COUL[U.piste];
    int pr = son_courant();
    const bool sample = a_sample(piste_son());
    const char *nom = pr >= 0 || sample ? nom_son_de(piste_son()) : "Modifié";

    uint32_t st = sig(sig(sig(sig(sig(sig(sig_texte(pr, nom), p[P_FORME1]), p[P_FORME2]), p[P_DEMITONS]), p[P_JEU]), p[P_UNISSON]),
                      p[P_MODE]);
    st = sig(st, sample);
    if (titre_zone(cle(W_DECOR, 140), st))
    {
        // Les oscillateurs en une ligne : « Scie sync Carré +7 · Mono · 3 voix »,
        // ou « Sample · Mono ».
        static const char *const LIENS[NB_MODES_OSC] = { "+", "sync", "FM", "anneau" };
        char osc[96], f1[12], f2[12], dt[12], uni[16] = "", jeu[12];
        synthe_texte_valeur(P_FORME1, p[P_FORME1], f1);
        synthe_texte_valeur(P_FORME2, p[P_FORME2], f2);
        synthe_texte_valeur(P_DEMITONS, p[P_DEMITONS], dt);
        synthe_texte_valeur(P_JEU, p[P_JEU], jeu);
        if (p[P_UNISSON])
            snprintf(uni, sizeof(uni), " · %d voix", p[P_UNISSON] + 1);
        snprintf(osc, sizeof(osc), "%s %s %s%s%s · %s%s", f1, LIENS[p[P_MODE] % NB_MODES_OSC], f2,
                 p[P_DEMITONS] == 24 ? "" : " ", p[P_DEMITONS] == 24 ? "" : dt, jeu, uni);
        if (sample)
            snprintf(osc, sizeof(osc), "Sample · %s%s", jeu, uni);
        titre_piste(nom, pr >= 0 || sample ? C_SECOND : C_LEGENDE, NULL, osc);
    }

    // (le nuage à la place du sample, quand le fragment du grain le dessine : lot_grain.h)
    if (sample && !grain_haut(p, c, U.groupe == GROUPE_GRAIN))
        haut_son_sample(p, c, U.groupe == GROUPE_OSC || U.groupe == GROUPE_PLUS);
    entre_deux();
    haut_son_env(p, c, U.groupe == GROUPE_ENV);
    haut_son_lfo(p, c, U.groupe == GROUPE_LFO);
}

// L'AIGUILLAGE DE L'ÉCRAN DU HAUT (quel_son). Chaque onglet, chaque vue a deux fonctions dans le fichier de sa fiche : `haut_…` dessine tout ce qui
// est entre la ligne d'état et le pied (son dessin, puis sa bande) ; `bande_…` est la bande seule, celle qui reste pendant un moment
// (passages.h). Refaire le sien : remplacer le corps des deux, sans toucher à ce fichier ni à ui.c. Un onglet neuf et un onglet
// d'avant peuvent se suivre : l'écran repart vide de l'un à l'autre (quel_haut, ui.c).
//
// Pour le dessin : `croix_du_son` dit sur quelle case est la croix, `rangee_du_son` les noms et les valeurs de sa rangée.

static const struct
{
    void (*haut)(void), (*bande)(void);
} HAUTS_SON[NB_HAUTS_SON] = {
    [SON_OSC] = { haut_osc, bande_resume },
    [SON_FILTRE] = { haut_filtre, bande_filtre },
    [SON_ENV] = { haut_env, bande_env },            // page_son_env.h
    [SON_LFO] = { haut_lfo, bande_lfo },
    [SON_PLUS] = { haut_osc, bande_resume },
    [SON_PIANO] = { haut_piano, bande_piano },      // page_sons.h
    [SON_VUE] = { haut_sons, bande_sons },          // (la vue des sons d'un fût aussi)
    [SON_SAMPLE] = { haut_sample, bande_sample },   // page_sample.h : l'onglet Smpl, un nuage de la DS compris
    [SON_GRAIN] = { haut_grain, bande_grain },      // lot_grain.h : l'onglet Grain, sur une machine forte
    [SON_FUT] = { haut_fut, bande_fut },            // page_futs.h : la batterie, un fût en sample compris
};

static int quel_son(void)
{
    if (vue_ouverte())
        return SON_VUE;
    if (batterie_choisie())
        return SON_FUT;
    if ((U.groupe == GROUPE_OSC || U.groupe == GROUPE_PLUS) && a_sample(piste_son()))
    {   // un sample ne joue pas les oscillateurs : là où serait la balance, le sien
        int ids[8];
        if (vu_du_son(case_vue(ids)) == VU_BALANCE)
            return SON_SAMPLE;
    }
    if (U.groupe == GROUPE_GRAIN)
        return onglet_grain() ? SON_GRAIN : SON_OSC;
    return U.groupe == GROUPE_PIANO ? SON_PIANO : SON_OSC + U.groupe;
}

static void haut_son(void)
{
    HAUTS_SON[quel_son()].haut();
}

static void bande_du_son(void)
{
    HAUTS_SON[quel_son()].bande();
}
