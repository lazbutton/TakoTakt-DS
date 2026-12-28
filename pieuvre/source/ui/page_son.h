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

// La ligne du son : ‹, son nom et sa famille, › (p : sa place, −1 retouché ;
// sample : il vient d'un fichier de la carte, son type à côté de lui). Le toucher ouvre la vue des
// sons : la ligne dit alors sa page (ou la recherche), que ‹ › tournent, et
// laisse la place du tri et de la loupe (lot_sons.h).
static void ligne_du_son(int p, bool sample, const char *nom)
{
    const bool vue = vue_ouverte();
    const int ls = vue ? 122 : 182, type = biblio_type_piste();
    bouton(vue ? biblio_fleche(B_PRE_PREC) : B_PRE_PREC, 4, 28, 30, 22, ICONE_GAUCHE, NULL, STYLE_NORMAL);
    ajouter(W_BOUTON, B_SONS, 37, 28, ls, 22);
    bool fs = focus(W_BOUTON, B_SONS);
    if (zone(cle(W_BOUTON, B_SONS), sig_texte(sig(sig(sig(sig(sig(p, U.piste), fs), vue ? biblio_sig_titre() : 0),
                                                       nb_pages_sons()), sig(sample, type)), nom)))
    {
        sous(37, 28, ls, 22);
        d_arrondi(37, 28, ls, 22, 4, vue ? melange(C_CASE, C_ACCENT, 5) : C_PANNEAU);
        if (fs)
            d_cadre(37, 28, ls, 22, 4, C_BLANC);
        int ic = vue ? ICONE_HAUT_10 : ICONE_BAS_10;
        d_icone(37 + ls - 8 - ICONES[ic].l, 28 + (22 - ICONES[ic].h) / 2, ic, vue ? C_ACCENT : C_LEGENDE);
        if (vue)
        {
            char t[64];
            biblio_titre(t);
            const int libre = ls - 16 - ICONES[ic].l, lt = d_largeur(&POLICE_TEXTE, t);
            tx_l(37 + 5 + (lt < libre ? (libre - lt) / 2 : 0), 43, libre, &POLICE_TEXTE, C_ACCENT, t);
        }
        else
        {
            const char *fa = p >= 0 ? famille(p) : sample ? "Carte" : "";
            char deux[32];
            if (type)
            {
                snprintf(deux, sizeof(deux), "%s · %s", fa, biblio_nom_type(type));
                fa = deux;
            }
            int ln = d_largeur(&POLICE_TEXTE, nom), lf = fa[0] ? 5 + d_largeur(&POLICE_PETITE, fa) : 0;
            const int large = type ? 142 : 158;     // le type s'arrête avant le chevron
            if (type && ln + lf > large)
            {
                fa = biblio_nom_type(type);     // le type seul, et le nom se coupe avant lui
                lf = 5 + d_largeur(&POLICE_PETITE, fa);
            }
            else if (ln + lf > large)
                lf = 0;
            const int lm = type ? large - lf : 146;
            if (ln > lm)
                ln = lm;        // un nom de la carte peut être plus long que la place : avant le chevron
            int x = 37 + (182 - ln - lf) / 2;
            x += tx_l(x, 43, lm, &POLICE_TEXTE, p >= 0 || sample ? C_TEXTE : C_SECOND, nom);
            if (lf)
                tx(x + 5, 43, &POLICE_PETITE, C_LEGENDE, fa);
        }
        d_clip_tout();
    }
    if (vue)
        biblio_ligne();
    bouton(vue ? biblio_fleche(B_PRE_SUIV) : B_PRE_SUIV, 222, 28, 30, 22, ICONE_DROITE, NULL, STYLE_NORMAL);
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
            int p = futs_place();
            U.page_sons = borner(U.page_sons, premiere_page_sons(), nb_pages_sons() - 1);
            ligne_du_son(p, true, "");
            vue_sons(p, couleur_piste());
            return;
        }
        page_son_batterie();
        return;
    }
    couleur_t c = couleur_piste();
    if (U.groupe == GROUPE_GRAIN && !onglet_grain())
        U.groupe = 0;           // une piste sans nuage

    // Le préréglage, et sa famille.
    int p = son_courant();
    const bool sample = a_sample(piste_son());
    const char *nom = p >= 0 || sample ? nom_son_de(piste_son()) : "Modifié";
    U.page_sons = borner(U.page_sons, 0, nb_pages_sons() - 1);      // la liste du chef s'en va avec lui
    ligne_du_son(p, sample, nom);
    if (U.sons_ouverts)
    {
        vue_sons(p, c);
        return;
    }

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
        // L'octave du piano (son C le plus grave), puis le piano
        if (zone(cle(W_DECOR, 32), 1))
        {
            sous(0, 81, 46, 22);
            tx(6, 93, &POLICE_CAPITALE, C_LEGENDE, "OCTAVE");
            d_clip_tout();
        }
        support_debut(48, 81, 96, 22, 4, C_PANNEAU, C_RELEVE);
        bouton(B_OCT_MOINS, 48, 81, 30, 22, ICONE_MOINS, NULL, STYLE_DISCRET);
        char oct[8];
        texte_note(base_clavier(), oct);
        if (zone(cle(W_DECOR, 31), sig_texte(0, oct)))
        {
            sous(78, 81, 36, 22);
            d_rect(78, 86, 1, 12, C_RELEVE);
            d_rect(113, 86, 1, 12, C_RELEVE);
            tx_c(78, 96, 36, &POLICE_FORTE, C_TEXTE, oct);
            d_clip_tout();
        }
        bouton(B_OCT_PLUS, 114, 81, 30, 22, ICONE_PLUS, NULL, STYLE_DISCRET);
        support_fin();
        piano();
        return;
    }
    if (U.groupe == GROUPE_GRAIN)
    {
        grain_dessiner();       // le nuage de la piste, de 80 à 158 (lot_grain.h)
        return;
    }
    int ids[8];
    const int n = nb_sous_pages(U.groupe);
    const uint8_t *cases = SOUS_PAGES[U.groupe][n > 1 ? U.sous[U.groupe] : 0].p;
    for (int i = 0; i < 8; i++)
        ids[i] = F_PARAM + (U.groupe == GROUPE_OSC && cases[i] == P_LARGEUR ? case_du_timbre(patch_son()->p) : cases[i]);
    if (!U.groupe && sample)
    {
        // Les demi-tons, le désaccord, la glisse et le jeu gardent leur place.
        ids[0] = F_SAMPLE;
        ids[1] = F_ZONES;
        ids[4] = F_DEPART;
        ids[5] = F_BOUCLE;
    }
    const int x = n > 1 ? 6 + SOUS_L : 4;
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

// La forme d'un oscillateur, sur « cycles » périodes, dans 45 × 19 : un
// bord vertical (scie, carré) est le trait d'un pixel à l'autre. « haut » : la part
// haute d'un carré, sur 256.
static void forme_osc(int x, int y, int forme, int cycles, int haut, couleur_t c)
{
    const int l = 45, h = 19;
    int px = 0, py = 0;
    uint32_t hasard = 777;
    for (int i = 0; i <= l; i++)
    {
        int ph = (i * cycles * 256 / l) & 255, v;        // la phase, de 0 à 255 ; v de 0 (bas) à h
        if (i == l)
            ph = 255;
        switch (forme)
        {
            case 0: v = ph * h / 255; break;                                        // scie
            case 1: v = ph < haut ? h : 0; break;                                   // carré
            case 2: v = ph < 128 ? ph * h / 127 : (255 - ph) * h / 128; break;      // triangle
            case 3: v = (int)(h / 2.0f + h / 2.0f * sinf(ph * 6.2831853f / 256.0f) + 0.5f); break;
            default: v = (int)(hasard_suivant(&hasard) % (uint32_t)(h + 1)); break;
        }
        int nx = x + i, ny = y + h - v;
        if (i)
            tracer(px, py, nx, ny, c);
        px = nx;
        py = ny;
    }
}

// log2 à un centième près, d'après les bits du flottant.
static float log2_approche(float x)
{
    union { float f; uint32_t u; } v = { x };
    float e = (float)((int)((v.u >> 23) & 255) - 128);
    v.u = (v.u & 0x007FFFFFu) | 0x3F800000u;
    float m = v.f;
    return e + (-0.34484843f * m + 2.02466578f) * m - 0.67487759f;
}

// « 552Hz » : le nombre et l'unité (« 1,2k » : « kHz »).
static void separer_hz(const char *t, char *nombre, char *unite)
{
    int i = 0;
    while (t[i] && ((t[i] >= '0' && t[i] <= '9') || t[i] == ','))
    {
        nombre[i] = t[i];
        i++;
    }
    nombre[i] = 0;
    strcpy(unite, !strcmp(t + i, "k") ? "kHz" : t + i);
}

// Une valeur et son unité, sur une ligne de base.
static int valeur_unite(int x, int yb, const char *v, const char *u)
{
    int w = tx(x, yb, &POLICE_FORTE, C_TEXTE, v);
    if (u[0])
        w += 2 + tx(x + w + 2, yb, &POLICE_PETITE, C_SECOND, u);
    return w;
}

static void haut_son_osc(const uint8_t *p, couleur_t c, bool eclaire)
{
    uint32_t sg = sig(sig(c, eclaire), 1);
    for (int i = P_FORME1; i <= P_JEU; i++)
        sg = sig(sg, p[i]);
    sg = sig(sig(sig(sg, p[P_MODE]), p[P_FM]), p[P_MIX]);
    if (!zone(cle(W_DECOR, 142), sg))
        return;
    char droite[16];
    switch (p[P_MODE])
    {
        case MODE_MIX: snprintf(droite, sizeof(droite), "Mix %d", p[P_MIX]); break;
        case MODE_SYNC: strcpy(droite, "Sync"); break;
        case MODE_FM: snprintf(droite, sizeof(droite), "FM %d", p[P_FM]); break;
        default: strcpy(droite, "Anneau"); break;
    }
    const int x = 4, y = 37;
    panneau_haut(x, y, 122, 68, "OSCILLATEURS", droite, eclaire, c);
    int dt = p[P_DEMITONS] - 24;
    int cycles2 = (int)(2.0f * exp2f(dt / 12.0f) + 0.5f);
    cycles2 = borner(cycles2, 1, 8);
    for (int k = 0; k < 2; k++)
    {
        int bx = x + 6 + k * 57;
        d_arrondi(bx, y + 17, 53, 31, 3, C_ECRAN);
        decoupe_t dc = d_clip_lire();
        d_clip_et(bx, y + 17, 53, 31);
        // (En FM, le premier est toujours un sinus : la porteuse.)
        forme_osc(bx + 4, y + 23, k ? p[P_FORME2] : (p[P_MODE] == MODE_FM ? 3 : p[P_FORME1]), k ? cycles2 : 2,
                  128 - p[P_LARGEUR] * 115 / 127, k ? melange(C_FACADE, c, 9) : c);
        d_clip_remettre(dc);
        char nom[12], detail[12] = "";
        synthe_texte_valeur(k ? P_FORME2 : P_FORME1, p[k ? P_FORME2 : P_FORME1], nom);
        if (k && p[P_DEMITONS] != 24)
            synthe_texte_valeur(P_DEMITONS, p[P_DEMITONS], detail);
        else if (k && p[P_DESACCORD] != 50)
            synthe_texte_valeur(P_DESACCORD, p[P_DESACCORD], detail);
        int w = tx(bx, y + 60, &POLICE_PETITE, C_TEXTE, nom);
        if (detail[0])
            tx(bx + w + 3, y + 60, &POLICE_PETITE, C_LEGENDE, detail);
    }
    d_clip_tout();
}

static void haut_son_filtre(const uint8_t *p, couleur_t c, bool eclaire)
{
    uint32_t sg = sig(sig(sig(sig(sig(c, eclaire), p[P_FILTRE]), p[P_COUPURE]), p[P_RESO]), 2);
    if (!zone(cle(W_DECOR, 143), sg))
        return;
    static const char *const TYPES[5] = { "Passe-bas", "Passe-bande", "Passe-haut", "Passe-bas 24", "Coupe-bande" };
    const int type = borner(p[P_FILTRE], 0, 4);
    const int x = 130, y = 37;
    panneau_haut(x, y, 122, 68, "FILTRE", TYPES[type], eclaire, c);
    // La réponse en fréquence, de 20 Hz à 16 kHz, de +18 à −30 dB. En
    // flottants simples, sans pow ni log par point (la DS les émule) : les
    // fréquences se suivent d'un même rapport, et le log est approché.
    const int gx = x + 6, L = 110, gy = y + 17, H = 31;
    float note = 20.0f + p[P_COUPURE] * 112.0f / 127.0f;
    float fc = 440.0f * exp2f((note - 69.0f) / 12.0f);
    if (fc > 0.45f * FREQ_ECH)
        fc = 0.45f * FREQ_ECH;
    float k = 2.0f - p[P_RESO] * 1.92f / 127.0f;
    if (type == 3)
        k = sqrtf(k);       // deux de suite (cuire, synthe.c)
    d_rect(gx, gy + 18 * H / 47, L, 1, C_CASE);
    int xc = gx + (int)(log2_approche(fc / 20.0f) / 9.643856f * (L - 1));   // log2(800)
    d_rect(xc, gy, 1, H, C_CREUX);
    couleur_t aire = melange(C_FACADE, c, 3);
    int py = -1;
    const float rapport = 1.0634495f;      // 800^(1/109)
    float wv = 20.0f / fc;
    for (int i = 0; i < L; i++, wv *= rapport)
    {
        float w2 = wv * wv, re = 1.0f - w2, im = k * wv;
        float den = re * re + im * im;
        float m2 = type == 1 ? w2 / den : (type == 2 ? w2 * w2 / den : (type == 4 ? re * re / den : 1.0f / den));
        if (type == 3)
            m2 *= m2;
        float db = 3.0103f * log2_approche(m2 + 1e-12f);
        int yy = gy + (int)((18.0f - db) * H / 47.0f);
        yy = borner(yy, gy, gy + H - 1);
        d_rect(gx + i, yy, 1, gy + H - yy, aire);
        if (py >= 0)
            tracer(gx + i - 1, py, gx + i, yy, c);
        py = yy;
    }
    char fc_txt[12], nombre[12], unite[8], reso[16];
    synthe_texte_valeur(P_COUPURE, p[P_COUPURE], fc_txt);
    separer_hz(fc_txt, nombre, unite);
    valeur_unite(x + 6, y + 63, nombre, unite);
    snprintf(reso, sizeof(reso), "Réso %d", p[P_RESO]);
    tx_d(x + 116, y + 63, &POLICE_PETITE, C_LEGENDE, reso);
    d_clip_tout();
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

static void bande_du_son(void)
{
    char t[96] = "";
    if (batterie_choisie())
        nom_son_fut(U.fut, t, sizeof(t));
    else
        resume_du_son(t, sizeof(t));
    bande_son(U.piste, batterie_choisie() ? NULL : nom_son_ecran(piste_son()), t);
}

// L'onglet FILTER : l'iris. La première page refaite, le modèle des autres (haut.h).
static void haut_filtre(void)
{
    static const uint8_t R[4] = { P_COUPURE, P_RESO, P_SATURATION, P_BRUIT };
    const uint8_t *p = patch_son()->p;
    etat_t E = { .actif = -1, .piste = (int8_t)piste_son() };
    for (int i = 0; i < 4; i++)
    {
        E.v[i] = (int16_t)((p[R[i]] * 200 + 127) / 254);
        if (U.focus_haut == cle(W_CHAMP, F_PARAM + R[i]))
            E.actif = (int8_t)i;
    }
    if (haut_du(dessin_iris, &E, 0, seq_joue()))
    {
        char dits[4][16];
        for (int i = 0; i < 4; i++)
        {
            champ_valeur(F_PARAM + R[i], p[R[i]], dits[i], sizeof(dits[i]));
            E.dits[i] = dits[i];
        }
        haut_dessin(dessin_iris, &E);
    }
}

static void haut_son(void)
{
    if (batterie_choisie())
    {
        haut_son_batterie();
        return;
    }
    if (U.groupe == GROUPE_FILTRE && !vue_ouverte())
    {
        haut_filtre();
        bande_du_son();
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
    if (!sample)
        haut_son_osc(p, c, U.groupe == GROUPE_OSC || U.groupe == GROUPE_PLUS);
    else if (!grain_haut(p, c, U.groupe == GROUPE_GRAIN))
        haut_son_sample(p, c, U.groupe == GROUPE_OSC || U.groupe == GROUPE_PLUS);
    entre_deux();
    haut_son_filtre(p, c, U.groupe == GROUPE_FILTRE);
    entre_deux();
    haut_son_env(p, c, U.groupe == GROUPE_ENV);
    haut_son_lfo(p, c, U.groupe == GROUPE_LFO);
}
