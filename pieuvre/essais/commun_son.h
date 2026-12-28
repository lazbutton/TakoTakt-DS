// Son : la page, OSC, FILTER, MORE, contre la maquette. Fiche P20. Inclus par commun.c, dont il prend les outils ; seul : ./commun son
//
// Le bas de tous les onglets de la page (les cases sont à P20, les dessins d'ENV et de LFO à P21), le haut des siens ; puis la démo et un
// vrai morceau, à l'arrêt et en lecture (captures/son-….png, à regarder).

typedef struct { const char *etat; int piste, groupe, sous, champ; uint8_t regle[8][2]; int x1, x2; } son_etat_t;
// regle : un réglage, sa valeur ; après le dernier, SON_FIN. x1, x2 : où commence la comparaison de chaque rangée, quand ses premières cases ont
// un temps que le jeu n'a pas (240 ms, 140 ms, une attaque nulle)
#define SON_FIN 255
// (les réglages de la maquette qui ne sont pas ceux de la démo : la coupure s'y compte de 0 à 100, les temps en millisecondes)
static const son_etat_t SONS_BAS[] = {
    { "son-osc", 0, GROUPE_OSC, 0, P_FORME1, { { SON_FIN } } },
    { "son-osc-2", 0, GROUPE_OSC, 0, P_MIX, { { SON_FIN } } },
    { "son-osc-jeu", 3, GROUPE_OSC, 0, P_GLISSE, { { P_GLISSE, 44 }, { P_JEU, 2 }, { SON_FIN } } },
    { "son-osc-fm", 1, GROUPE_OSC, 0, P_FM, { { P_MODE, MODE_FM }, { P_FM, 62 }, { SON_FIN } } },
    { "son-filtre", 0, GROUPE_FILTRE, 0, P_COUPURE, { { SON_FIN } } },
    { "son-plus", 1, GROUPE_PLUS, 0, P_MODE, { { SON_FIN } } },
    { "son-plus-lofi", 2, GROUPE_PLUS, 0, P_LOFI, { { P_LOFI, 74 }, { SON_FIN } } },
    { "son-plus-satur", 1, GROUPE_PLUS, 0, P_SATUR_SORTE, { { P_SATURATION, 80 }, { P_SATUR_SORTE, 2 }, { SON_FIN } } },
    { "son-plus-voix", 2, GROUPE_PLUS, 1, P_UNISSON, { { P_UNISSON, 2 }, { SON_FIN } } },
    { "son-plus-pan", 2, GROUPE_PLUS, 1, P_PAN, { { P_PAN, 64 - 24 }, { SON_FIN } } },
    { "son-env", 0, GROUPE_ENV, 0, P_AD, { { SON_FIN } } },
    { "son-env-tenue", 0, GROUPE_ENV, 0, P_AT, { { P_AT, 68 }, { P_AC, 64 + 30 }, { SON_FIN } }, 0, 102 },
    { "son-env-filtre", 0, GROUPE_ENV, 1, P_FD, { { SON_FIN } } },
    { "son-env-hauteur", 3, GROUPE_ENV, 2, P_ENV_MOD, { { P_ENV_MOD, 64 + 24 }, { P_HS, 0 }, { P_HC, 64 - 40 }, { SON_FIN } }, 152, 0 },
    { "son-lfo", 0, GROUPE_LFO, 0, -1, { { SON_FIN } } },
    { "son-lfo-2", 2, GROUPE_LFO, 1, P_LFO2_FILTRE, { { P_LFO2_FORME, 7 }, { P_LFO2_TEMPO, 9 }, { P_LFO2_FILTRE, 70 }, { SON_FIN } } },
};
// Le son de la maquette (`son` de morceau.js) sur la piste choisie : ce qu'elle ne dit pas est comme dans la démo. Les temps se disent
// en millisecondes : la valeur qui s'écrit pareil.
static uint8_t son_dit(int id, const char *dit)
{
    char b[24], t[24]; for (int v = 0; v < 128; v++) { synthe_texte_valeur(id, v, b); dire_valeur(t, sizeof t, b, NULL); if (!strcmp(t, dit)) return (uint8_t)v; }
    char m[64]; snprintf(m, sizeof m, "« %s » : aucune valeur ne s'écrit ainsi (réglage %d)", dit, id); verifier(false, m); return 0;
}
static void son_maquette(int piste)
{
    uint8_t *p = P.pistes[piste].patch.p;
    static const uint8_t COMMUN[][2] = { { P_FORME1, 3 }, { P_FORME2, 2 }, { P_DEMITONS, 36 }, { P_DESACCORD, 50 }, { P_MIX, 15 }, { P_LARGEUR, 0 }, { P_GLISSE, 0 }, { P_JEU, 0 },
        { P_FILTRE, 0 }, { P_RESO, 0 }, { P_ENV_FILTRE, 70 }, { P_SUIVI, 64 }, { P_VEL_FILTRE, 20 }, { P_SATURATION, 0 }, { P_BRUIT, 18 }, { P_AS, 110 }, { P_AT, 0 }, { P_AC, 64 }, { P_VELOCITE, 40 },
        { P_FS, 80 }, { P_FT, 0 }, { P_FC, 64 }, { P_HA, 0 }, { P_HS, 0 }, { P_HT, 0 }, { P_HC, 64 }, { P_VEL_HAUTEUR, 0 }, { P_ENV_MOD, 64 }, { P_LFO_FORME, 4 }, { P_LFO_TEMPO, 0 }, { P_LFO_DEPART, 0 }, { P_LFO_HAUTEUR, 22 },
        { P_LFO_FILTRE, 0 }, { P_TREMOLO, 0 }, { P_LFO_LARGEUR, 0 }, { P_LFO2_FORME, 0 }, { P_LFO2_TEMPO, 0 }, { P_LFO2_DEPART, 0 }, { P_LFO2_HAUTEUR, 0 }, { P_LFO2_FILTRE, 0 }, { P_LFO2_VOLUME, 0 }, { P_LFO2_TIMBRE, 0 },
        { P_MODE, 0 }, { P_FM, 40 }, { P_LOFI, 0 }, { P_SUB, 0 }, { P_SUB_SORTE, 0 }, { P_SATUR_SORTE, 0 }, { P_BRUIT_ENV, 0 }, { P_UNISSON, 0 }, { P_STEREO, 0 }, { P_DERIVE, 0 }, { P_PHASE, 0 }, { P_PAN, 64 }, { P_ECHO, 40 } };
    for (int i = 0; i < (int)(sizeof COMMUN / sizeof COMMUN[0]); i++) p[COMMUN[i][0]] = COMMUN[i][1];
    p[P_ECART] = son_dit(P_ECART, "20"); p[P_LFO_VITESSE] = son_dit(P_LFO_VITESSE, "3.8"); p[P_LFO2_VITESSE] = son_dit(P_LFO2_VITESSE, "1.2");
    p[P_AD] = son_dit(P_AD, "160"); p[P_AR] = son_dit(P_AR, "78"); p[P_FA] = son_dit(P_FA, "18"); p[P_FD] = son_dit(P_FD, "160"); p[P_FR] = son_dit(P_FR, "78"); p[P_HD] = 75; p[P_HR] = son_dit(P_HR, "120");
    if (piste == 1) { p[P_FORME1] = 2; p[P_JEU] = 1; p[P_RESO] = 94; p[P_SATURATION] = 43; }
    if (piste == 2) { p[P_RESO] = 80; p[P_ECHO] = 0; p[P_STEREO] = 92; }
    if (piste == 3) { p[P_FORME1] = 2; p[P_ECHO] = 62; p[P_BRUIT] = 30; }
}
static void son_aller(const son_etat_t *E)
{
    demarrer(); attendre(92); toucher(W_ONGLET, 2); if (E->piste) toucher(W_PISTE, E->piste);
    toucher(W_GROUPE, E->groupe); if (E->sous) toucher(W_BOUTON, B_SOUS_PAGE + E->sous);
    uint8_t *p = P.pistes[E->piste].patch.p; son_maquette(E->piste);
    for (int i = 0; i < 8 && E->regle[i][0] != SON_FIN; i++) p[E->regle[i][0]] = E->regle[i][1];
    attendre(2);
    if (E->champ >= 0) { const uint8_t v = p[E->champ]; toucher(W_CHAMP, F_PARAM + E->champ); p[E->champ] = v; }     // (toucher un choix prend le suivant)
    attendre(200);
}
static void son_bas(const son_etat_t *E)
{
    char t[64]; const char *e = E->etat;
    son_aller(E); ecrans("son", e); cadres(e);
    // (le nom : ici un son retouché dit CUSTOM, la maquette garde le sien ; où est la croix d'un état qui ne le dit pas : la maquette n'en a pas)
    snprintf(t, sizeof t, "%s-rail", e); compare(t, e, BAS, 0, 0, 256, 26, MOYEN_INTERFACE);
    snprintf(t, sizeof t, "%s-fleches", e); compare(t, e, BAS, 0, 26, 60, 26, MOYEN_INTERFACE); snprintf(t, sizeof t, "%s-fleches-2", e); compare(t, e, BAS, 200, 26, 56, 26, MOYEN_INTERFACE);
    if (E->champ >= 0) { snprintf(t, sizeof t, "%s-onglets", e); compare(t, e, BAS, 0, 52, 256, 27, MOYEN_INTERFACE); }
    // Les jauges : la maquette compte la coupure de 0 à 100, les temps et les vitesses en vrai ; là, les cases sans elles
    const bool autres = E->groupe == GROUPE_FILTRE || E->groupe == GROUPE_ENV || E->groupe == GROUPE_LFO || E->champ == P_GLISSE;
    snprintf(t, sizeof t, "%s-cases", e); compare(t, e, BAS, E->x1, 79, 256 - E->x1, autres ? 34 : 79, MOYEN_INTERFACE);
    if (autres) { snprintf(t, sizeof t, "%s-cases-2", e); compare(t, e, BAS, E->x2, 119, 256 - E->x2, 34, MOYEN_INTERFACE); }
}
// Le haut de ces états : le dessin, puis la bande sans le nom du son (ici CUSTOM). À côté, et pourquoi : l'iris (la maquette compte la coupure
// de 0 à 100, il n'est pas ouvert pareil), ce que trace le patineur (ici, les vraies notes de la piste), l'onde du premier oscillateur en FM
// (ici un sinus, ce qu'on entend).
static void son_haut(const son_etat_t *E)
{
    char t[64]; const char *e = E->etat; son_aller(E);
    // (de grandes lettres fines, seules dans leur place : leur bord compte plus qu'au milieu d'un dessin)
    const double moyen = E->champ == P_COUPURE || E->champ == P_GLISSE ? 7 : MOYEN_DESSIN;
    #define LA(nom, x, y, l, h) do { snprintf(t, sizeof t, "%s-haut%s", e, nom); compare(t, e, HAUT, x, y, l, h, moyen); } while (0)
    if (E->champ == P_COUPURE) { LA("", 0, 60, 66, 84); LA("-2", 190, 60, 66, 84); }
    else if (E->champ == P_GLISSE) { LA("", 70, 18, 60, 42); LA("-2", 0, 106, 120, 38); }
    else if (E->champ == P_FM) { LA("", 100, 17, 156, 127); LA("-2", 0, 100, 100, 44); LA("-3", 0, 17, 100, 40); }
    else LA("", 0, 17, 256, 127);
    LA("-bande", 0, 145, 256, 12); if (E->champ != P_FM) LA("-bande-2", 100, 157, 156, 18);     // (le jeu y dit « TRI FM TRI », la maquette toujours « + »)
    #undef LA
    verifier(marge(HAUT, 0, 191), e);
}
// Un vrai morceau : ce que montre chaque case d'OSC, de FILTER et de MORE, à l'arrêt puis en lecture. Rien dans la marge, un cadre.
static void son_vivant(const char *nom, int piste)
{
    static const struct { const char *nom; int groupe, sous, champ; } CASES[] = { { "osc", GROUPE_OSC, 0, P_MIX }, { "glide", GROUPE_OSC, 0, P_GLISSE }, { "filter", GROUPE_FILTRE, 0, P_RESO }, { "lofi", GROUPE_PLUS, 0, P_LOFI },
        { "sub", GROUPE_PLUS, 0, P_SUB }, { "clip", GROUPE_PLUS, 0, P_SATUR_SORTE }, { "voix", GROUPE_PLUS, 1, P_ECART } };
    char t[64];
    for (int joue = 0; joue < 2; joue++)
    {
        if (!joue) { toucher(W_ONGLET, 2); if (piste) toucher(W_PISTE, piste); } else { touche(KEY_START); attendre(150); }
        for (int i = 0; i < 7; i++)
        {
            toucher(W_GROUPE, CASES[i].groupe); if (CASES[i].groupe == GROUPE_PLUS) toucher(W_BOUTON, B_SOUS_PAGE + CASES[i].sous);
            uint8_t *v = &P.pistes[piste].patch.p[CASES[i].champ]; const uint8_t avant = *v; toucher(W_CHAMP, F_PARAM + CASES[i].champ); *v = avant;
            attendre(joue ? 40 + 7 * i : 200); snprintf(t, sizeof t, "%s-%d-%s-%s", nom, piste, CASES[i].nom, joue ? "joue" : "arret"); ecrans("son", t); cadres(t); verifier(marge(HAUT, 0, 191), t);
        }
        if (joue) { touche(KEY_START); attendre(60); }
    }
}
static void son_ouvrir(const char *fichier)
{
    static uint8_t octets[sizeof(projet_t) + 64]; FILE *F = fopen(fichier, "rb"); const size_t n = F ? fread(octets, 1, sizeof octets, F) : 0; if (F) fclose(F);
    demarrer(); if (!n || !projet_relire(octets, n, &P)) { verifier(false, fichier); return; } seq_init(&P); attendre(92);
}
static void essai_son(void)
{
    // le son de la démo tel quel : son nom
    demarrer(); attendre(92); toucher(W_ONGLET, 2); toucher(W_CHAMP, F_PARAM + P_MIX); attendre(200); compare("son-nom", "son-osc-2", BAS, 0, 0, 256, 79, MOYEN_INTERFACE); compare("son-nom-bande", "son-osc-2", HAUT, 0, 145, 256, 30, MOYEN_INTERFACE);
    for (int i = 0; i < 9; i++) son_haut(&SONS_BAS[i]);
    for (int i = 0; i < (int)(sizeof SONS_BAS / sizeof SONS_BAS[0]); i++) son_bas(&SONS_BAS[i]);
    demarrer(); attendre(92); for (int p = 0; p < 4; p++) son_vivant("demo", p);
    son_ouvrir("../../morceaux/red_blue.sds"); for (int p = 0; p < 4; p++) son_vivant("red", p);
}
