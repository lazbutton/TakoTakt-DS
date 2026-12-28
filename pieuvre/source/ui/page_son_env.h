// TakoTakt avec la pieuvre. Compo › Son : l'écran du haut des enveloppes, des LFO, et de la place de la piste. Fiche P21.
//
// Les dessins montrent ce qu'on entend : leurs formes sont les lois du synthé (dessins/env.h), le LFO est à sa vraie phase
// (lfo_vivant.h). À l'arrêt, l'instant de repos de la maquette.

// Rien ne joue sur cette piste, et la dernière note qu'on a écoutée s'est éteinte.
static bool son_au_repos(int t)
{
    return !seq_joue() && MUSIQUE.note[t].age >= PAS(16);
}

// Quand la note s'est-elle lâchée : MUSIQUE ne garde que son début. (Suivi tant que la page est ouverte ; -1 : pas vu.)
static int32_t note_lachee(int t)
{
    static struct { int8_t piste; bool tenait; int32_t age, lachee; } L;
    const note_jouee_t *N = &MUSIQUE.note[t];
    if (t != L.piste || N->tenue || N->age < L.age)
        L.lachee = -1;
    else if (L.tenait)
        L.lachee = N->age;
    L.piste = (int8_t)t;
    L.tenait = N->tenue;
    L.age = N->age;
    return L.lachee;
}

// La case où est la croix, parmi les huit d'une sous-page ; -1 : ailleurs.
static int case_choisie(const uint8_t *cases)
{
    for (int i = 0; i < 8; i++)
        if (U.focus_haut == cle(W_CHAMP, F_PARAM + cases[i]))
            return i;
    return -1;
}

static uint32_t sig_sous_pages(int groupe)
{
    const uint8_t *p = patch_son()->p;
    uint32_t s = sig(groupe, sous_page_de(groupe));
    for (int e = 0; e < nb_sous_pages(groupe); e++)
        s = sig(sig_texte(s, nom_sous_page(groupe, e)), sous_page_sert(groupe, e));
    for (int e = 0; e < nb_sous_pages(groupe); e++)
        for (int k = 0; k < 8; k++)
            s = sig(s, p[SOUS_PAGES[groupe][e].p[k]]);
    return s;
}

static enveloppe_t enveloppe_du_son(int e)
{
    const uint8_t *p = patch_son()->p, *c = SOUS_PAGES[GROUPE_ENV][e].p;
    return (enveloppe_t){ p[c[0]], p[c[1]], p[c[2]], p[c[3]], p[c[4]], (int8_t)(p[c[5]] - COURBE_DROITE) };
}

// L'onglet ENV : les montagnes. Celle de la sous-page choisie ; derrière, en pointillé, les autres que le son entend.
static void haut_env(void)
{
    const int t = piste_son(), choisie = sous_page_de(GROUPE_ENV);
    const int32_t lachee = note_lachee(t);
    if (haut_attend())
        return;
    const uint8_t *cases = SOUS_PAGES[GROUPE_ENV][choisie].p;
    const int i = case_choisie(cases), rangee = i >= 4 ? 4 : 0;
    montagnes_t Q = { .ici = enveloppe_du_son(choisie), .tout = rangee, .arret = son_au_repos(t), .tempo = (uint16_t)seq_tempo_x10(), .lachee = lachee };
    etat_t E = { .actif = (int8_t)(i < 0 ? -1 : i & 3), .piste = (int8_t)t, .plus = &Q };
    if (!haut_du(dessin_montagnes, &E, sig(sig(sig_sous_pages(GROUPE_ENV), rangee), Q.arret), seq_joue()))
        return;
    for (int e = 0; e < 3; e++)
        if (e != choisie && sous_page_sert(GROUPE_ENV, e))
            Q.autres[Q.nb++] = enveloppe_du_son(e);
    char dits[4][16];
    for (int k = 0; k < 4; k++)
    {
        const int id = cases[rangee + k];
        champ_valeur(F_PARAM + id, patch_son()->p[id], dits[k], sizeof(dits[k]));
        E.dits[k] = dits[k];
        Q.noms[k] = champ_dit(F_PARAM + id);
    }
    haut_dessin(dessin_montagnes, &E);
}

// Ce que pousse le plus un LFO : laquelle de ses quatre cases du bas.
static int plus_forte(const uint8_t *cases)
{
    const uint8_t *p = patch_son()->p;
    int m = 4;
    for (int k = 5; k < 8; k++)
        if (p[cases[k]] > p[cases[m]])
            m = k;
    return m;
}

static onde_lfo_t onde_du_son(int t, int n, bool repos)
{
    const uint8_t *p = patch_son()->p, *c = SOUS_PAGES[GROUPE_LFO][n].p;
    onde_lfo_t O = { .forme = p[c[0]], .dose = p[c[plus_forte(c)]], .fondu = 256 };
    // Sa vitesse, en rang : calée, ses tours en LFO_CYCLE pas ; libre, de 0,05 à 20 Hz, en 1/256 d'octave autour d'un tour par pas
    if (p[c[2]])
        O.rang = (int16_t)rang_lfo(LFO_TEMPOS[p[c[2]]] * 65536u / LFO_CYCLE);
    else
        O.rang = (int16_t)borner(rang_lfo((150u << 16) / (uint32_t)seq_tempo_x10()) + p[c[1]] * 2213 / 127 - 1106, 0, 2048);
    if (!repos)
    {
        lfo_vivant(t, n, &O);
        return O;
    }
    O.phase = (int32_t)(tours_lfo(O.rang) * PAS(1.1) / 256);
    if (O.forme == ONDE_HASARD || O.forme == ONDE_DERIVE)
        for (int k = 0; k < TIRAGES; k++)
            O.tirages[k] = (int16_t)(hasard((O.phase >> 16) - 1 + k, 5) / 2 - 16384);
    return O;
}

// L'onglet LFO : le bateau. Un LFO mène plusieurs choses ; on dit celle où est la croix, sinon la plus forte.
static void haut_lfo(void)
{
    if (haut_attend())
        return;
    const int t = piste_son(), choisi = sous_page_de(GROUPE_LFO);
    const uint8_t *p = patch_son()->p, *cases = SOUS_PAGES[GROUPE_LFO][choisi].p;
    static const int8_t ACTIF[8] = { 0, 1, 1, -1, 2, 2, 2, 2 };
    const int i = case_choisie(cases), vise = i >= 4 ? i : plus_forte(cases);
    bateau_t Q = { .deux = sous_page_sert(GROUPE_LFO, !choisi), .arret = son_au_repos(t), .numero = (uint8_t)(choisi + 1) };
    etat_t E = { .actif = i < 0 ? -1 : ACTIF[i], .piste = (int8_t)t, .plus = &Q };
    if (!haut_du(dessin_bateau, &E, sig(sig(sig(sig_sous_pages(GROUPE_LFO), vise), Q.arret), seq_tempo_x10()), seq_joue()))
        return;
    Q.ici = onde_du_son(t, choisi, Q.arret);
    Q.ici.dose = p[cases[vise]];
    if (Q.deux)
        Q.autre = onde_du_son(t, !choisi, Q.arret);
    Q.vers = p[cases[vise]] || i >= 4 ? champ_dit(F_PARAM + cases[vise]) : dire_pour("Rien", "LFO");
    char dits[3][16];
    const int allure = p[cases[2]] ? cases[2] : cases[1];           // calé au tempo, ou à sa vitesse
    champ_valeur(F_PARAM + cases[0], p[cases[0]], dits[0], sizeof(dits[0]));
    champ_valeur(F_PARAM + allure, p[allure], dits[1], sizeof(dits[1]) - 3);
    if (allure == cases[1])
        strcat(dits[1], " HZ");
    champ_valeur(F_PARAM + cases[vise], p[cases[vise]], dits[2], sizeof(dits[2]));
    for (int k = 0; k < 3; k++)
        E.dits[k] = dits[k];
    haut_dessin(dessin_bateau, &E);
}

// La sous-page VOICE, la croix sur STEREO, VOLUME, PAN ou ECHO : le phare. Faux : elle est ailleurs, rien n'est dessiné.
static bool haut_phare(void)
{
    static const uint8_t R[4] = { P_PAN, P_STEREO, P_ECHO, P_VOLUME };
    const uint8_t *p = patch_son()->p;
    const int t = piste_son();
    phare_t Q = { .arret = son_au_repos(t) };
    etat_t E = { .actif = -1, .piste = (int8_t)t, .nom = dire(NOMS_PISTES[U.piste]), .plus = &Q };
    for (int i = 0; i < 4; i++)
    {
        E.v[i] = (int16_t)(p[R[i]] - (i ? 0 : 64));
        if (U.focus_haut == cle(W_CHAMP, F_PARAM + R[i]))
            E.actif = (int8_t)i;
    }
    if (E.actif < 0)
        return false;
    if (haut_du(dessin_phare, &E, sig(U.piste, Q.arret), seq_joue()))
    {
        char dit_[16];
        champ_valeur(F_PARAM + R[E.actif], p[R[E.actif]], dit_, sizeof(dit_));
        E.dits[E.actif] = dit_;
        haut_dessin(dessin_phare, &E);
    }
    return true;
}

// La bande : « AMP · FILTER BEHIND » ; « STARTS FREE · LFO 1 BEHIND ». Ce qu'on règle, et ce que le dessin montre derrière.
static void bande_derriere(int groupe, const char *devant)
{
    const int choisie = sous_page_de(groupe);
    char t[64];
    int l = snprintf(t, sizeof(t), "%s", devant), nb = 0;
    for (int e = 0; e < nb_sous_pages(groupe); e++)
        if (e != choisie && sous_page_sert(groupe, e))
            l += snprintf(t + l, sizeof(t) - (size_t)l, nb++ ? " + %s" : " · %s", dire_pour(nom_sous_page(groupe, e), "sous-page"));
    if (nb)
        snprintf(t + l, sizeof(t) - (size_t)l, " %s", dire("Derrière"));
    bande_avec(t);
}

static void bande_env(void)
{
    bande_derriere(GROUPE_ENV, dire_pour(nom_sous_page(GROUPE_ENV, sous_page_de(GROUPE_ENV)), "sous-page"));
}

static void bande_lfo(void)
{
    const int depart = patch_son()->p[SOUS_PAGES[GROUPE_LFO][sous_page_de(GROUPE_LFO)].p[3]];
    bande_derriere(GROUPE_LFO, dire(!depart ? "Part libre" : depart == 1 ? "Part à la note" : "Part en fondu"));
}
