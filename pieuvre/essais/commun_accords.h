// La page Accords (planche.mjs) : ses trois états en haut et en bas, le bas des deux moments, puis ce que la maquette ne montre pas :
// les septièmes et des noms longs, la tonalité sous la croix, la lecture. Ses écrans : captures/accords-….png.
static void accords_captures(const char *quoi) { ecrans("accords", quoi); }
static void accords_haut(const char *etat)
{
    char t[64]; snprintf(t, sizeof t, "%s-haut", etat); compare(t, etat, HAUT, 0, 17, 256, 158, MOYEN_DESSIN); verifier(marge(HAUT, 0, 191), t);
}
// Tout l'écran du bas, sauf la barre d'onglets (déjà comparée) : la grille, les degrés, le panneau.
#define ACCORDS_GRILLE 0, 26, 256, 54
// Les degrés sans la case 7TH : dans la maquette elle dit la septième de l'accord choisi, dans le jeu le réglage du projet (éteint dans
// la démo). La case, à part, le réglage mis. Le panneau sans ses jauges : le jeu a 31 sortes d'accords et 16 temps, la maquette 12 et 32.
#define ACCORDS_DEGRES 0, 80, 222, 34
#define ACCORDS_PANNEAU 0, 114, 256, 36
// La ligne du haut : la tonalité, le nombre d'accords ou la scène, LINK, apprendre, insérer, supprimer.
static void accords_titre(const char *nom, const char *etat) { compare(nom, etat, BAS, 0, 0, 256, 26, MOYEN_INTERFACE); }
// Une seule scène : la page comme elle a toujours été.
static void accords_ouvrir(void) { demarrer(); P.nb_scenes = 1; attendre(92); toucher(W_ONGLET, 1); }
// Le morceau des états à plusieurs scènes (planche.mjs, SUITES) : VERSE a les siens, les deux CHORUS partagent les leurs.
static void accords_suites(int scene)
{
    static const struct { uint8_t fond, qualite, duree; } B[4] = { { 8, 4, 4 }, { 4, 3, 4 }, { 11, 0, 4 }, { 6, 0, 4 } }, C[2] = { { 4, 3, 8 }, { 6, 0, 8 } };
    demarrer();
    P.nb_progressions[0] = 4; P.nb_progressions[1] = 2;
    for (int i = 0; i < 4; i++) P.progressions[0][i] = (accord_t){ .fond = B[i].fond, .qualite = B[i].qualite, .octave = 3, .duree = B[i].duree };
    for (int i = 0; i < 2; i++) P.progressions[1][i] = (accord_t){ .fond = C[i].fond, .qualite = C[i].qualite, .octave = 3, .duree = C[i].duree };
    P.scenes[1].progression = 1; P.scenes[2].progression = P.scenes[4].progression = 2;
    projet_valider(&P); attendre(92); touche(KEY_R); toucher(W_ONGLET, 1); toucher(W_SCENE, scene); touche(KEY_R); toucher(W_ONGLET, 1);
}
static void accords_scenes(void)
{
    static const char *const ETATS[2] = { "accords-scene", "accords-siens" };
    for (int i = 0; i < 2; i++)
    {
        char t[48]; accords_suites(i); toucher(W_ACCORD, 0); attendre(200); accords_haut(ETATS[i]);
        snprintf(t, sizeof t, "%s-titre", ETATS[i]); accords_titre(t, ETATS[i]); snprintf(t, sizeof t, "%s-grille", ETATS[i]); compare(t, ETATS[i], BAS, ACCORDS_GRILLE, MOYEN_INTERFACE);
        snprintf(t, sizeof t, "%s-degres", ETATS[i]); compare(t, ETATS[i], BAS, ACCORDS_DEGRES, MOYEN_INTERFACE); snprintf(t, sizeof t, "%s-panneau", ETATS[i]); compare(t, ETATS[i], BAS, ACCORDS_PANNEAU, MOYEN_INTERFACE);
        cadres(ETATS[i]); accords_captures(i ? "scene-siens" : "scene");
    }
    // le nom touché : les scènes, à la place de l'accord choisi (dans le jeu, la croix est sur le nom : le titre se compare quand elle est sur la scène)
    accords_suites(2); toucher(W_BOUTON, B_SCENE_ACCORDS); attendre(200); accords_haut("accords-scenes"); accords_captures("scenes-croix"); cadres("les scènes");
    compare("accords-scenes-grille", "accords-scenes", BAS, ACCORDS_GRILLE, MOYEN_INTERFACE); compare("accords-scenes-degres", "accords-scenes", BAS, 0, 80, 222, 26, MOYEN_INTERFACE);
    compare("accords-scenes-panneau", "accords-scenes", BAS, 0, 106, 256, 54, MOYEN_INTERFACE);
    toucher(W_SCENE, 2); attendre(200); accords_titre("accords-scenes-titre", "accords-scenes");
    // où la maquette n'a pas d'image : chaque case du panneau sous la croix ; une scène qui attend ; des noms longs, une gamme longue
    cadres("la croix sur une scène"); accords_captures("scenes-une"); touche(KEY_UP); cadres("la croix au-dessus"); accords_captures("scenes-dessus");
    touche(KEY_START); toucher(W_SCENE, 1); attendre(4); cadres("une scène attend"); accords_captures("scenes-attend"); touche(KEY_START); touche(KEY_START);
    accords_suites(0); P.nb_scenes = 8; strcpy(P.scenes[0].nom, "Sans basse"); P.tonique = 1; P.mode = 3; toucher(W_BOUTON, B_SCENE_ACCORDS); attendre(4); cadres("noms longs"); accords_captures("scenes-longs");
    toucher(W_BOUTON, B_TONALITE); attendre(4); cadres("la tonalité, plusieurs scènes"); accords_captures("scenes-ton");
}
static void essai_accords(void)
{
    accords_scenes();
    accords_ouvrir(); toucher(W_ACCORD, 0); attendre(200);
    accords_haut("accords"); accords_titre("accords-titre", "accords"); compare("accords-grille", "accords", BAS, ACCORDS_GRILLE, MOYEN_INTERFACE);
    compare("accords-degres", "accords", BAS, ACCORDS_DEGRES, MOYEN_INTERFACE); compare("accords-panneau", "accords", BAS, ACCORDS_PANNEAU, MOYEN_INTERFACE); cadres("accords"); accords_captures("repos");
    P.septiemes = 1; attendre(4); compare("accords-septieme", "accords", BAS, 222, 90, 34, 24, MOYEN_INTERFACE);
    // la croix sur un degré : le poteau (le premier degré est déjà celui de l'accord choisi ; en septièmes, il le reste)
    toucher(W_DEGRE, 0); P.septiemes = 0; attendre(200); accords_haut("accords-ensuite"); compare("accords-ensuite-degres", "accords-ensuite", BAS, ACCORDS_DEGRES, MOYEN_INTERFACE);
    compare("accords-ensuite-grille", "accords-ensuite", BAS, ACCORDS_GRILLE, MOYEN_INTERFACE); cadres("accords, un degré"); accords_captures("ensuite");
    // la tonalité ouverte : le carillon, le nom et la gamme (dans le jeu, la croix est sur son bouton)
    toucher(W_BOUTON, B_TONALITE); attendre(200); accords_haut("accords-ton");
    compare("accords-ton-degres", "accords-ton", BAS, ACCORDS_DEGRES, MOYEN_INTERFACE); compare("accords-ton-panneau", "accords-ton", BAS, ACCORDS_PANNEAU, MOYEN_INTERFACE); cadres("tonalité"); accords_captures("ton");
    // la croix dans le panneau : les deux cases, et un seul cadre ; la tonalité s'y règle
    toucher(W_CHAMP, F_TONIQUE); attendre(4); cadres("tonalité, la croix dans le panneau"); accords_captures("ton-croix");
    accords_titre("accords-ton-titre", "accords-ton");       // (la croix est dans le panneau : le bouton n'a pas de cadre)
    const int tonique = P.tonique; image(KEY_A, false, 0, 0); image(KEY_A | KEY_LEFT, false, 0, 0); image(KEY_A, false, 0, 0); image(0, false, 0, 0); attendre(4); verifier(P.tonique == tonique - 1, "A et gauche : la tonique descend"); P.tonique = (uint8_t)tonique;
    toucher(W_BOUTON, B_TONALITE); attendre(4); cadres("tonalité refermée");
    // les deux moments : le bas reste celui de la page
    accords_ouvrir(); toucher(W_BOUTON, B_APPRENDRE); attendre(4);
    compare("moment-apprend-degres", "moment-apprend", BAS, ACCORDS_DEGRES, MOYEN_INTERFACE); compare("moment-apprend-panneau", "moment-apprend", BAS, ACCORDS_PANNEAU, MOYEN_INTERFACE); cadres("apprendre"); accords_captures("apprendre");
    accords_ouvrir(); toucher(W_BOUTON, B_INSERER); attendre(4);
    compare("moment-copie-degres", "moment-copie", BAS, ACCORDS_DEGRES, MOYEN_INTERFACE); compare("moment-copie-panneau", "moment-copie", BAS, ACCORDS_PANNEAU, MOYEN_INTERFACE); cadres("copie"); accords_captures("copie");
    // ce que la maquette ne montre pas : des noms longs, les septièmes en degrés, des mineurs dans les deux écrans
    demarrer(); attendre(92); toucher(W_ONGLET, 1);
    static const struct { uint8_t fond, qualite, renv; } LONGS[] = { { 10, 5, 0 }, { 1, 19, 1 }, { 6, 7, 0 }, { 3, 4, 2 }, { 8, 17, 0 }, { 1, 1, 0 }, { 11, 11, 3 }, { 0, 0, 1 } };
    P.nb_accords = 8;
    for (int i = 0; i < 8; i++) P.accords[i] = (accord_t){ .fond = LONGS[i].fond, .qualite = LONGS[i].qualite, .renv = LONGS[i].renv, .duree = 4 };
    P.septiemes = 1; P.tonique = 1; P.mode = 6; attendre(4);
    for (int i = 0; i < 8; i++)
    {
        char t[32]; toucher(W_ACCORD, i); attendre(60); snprintf(t, sizeof t, "long-%d", i); accords_captures(t); snprintf(t, sizeof t, "accord long %d", i); cadres(t);
    }
    toucher(W_ACCORD, 1); toucher(W_CHAMP, F_QUALITE); attendre(4); accords_captures("regle-type");
    toucher(W_CHAMP, F_RENV); attendre(4); accords_captures("regle-renv"); toucher(W_CHAMP, F_FOND); attendre(4); accords_captures("regle-fond");
    toucher(W_DEGRE, 4); attendre(30); accords_captures("degre-v"); cadres("degré V");
    P.septiemes = 0; P.mode = 1; toucher(W_DEGRE, 1); attendre(30); accords_captures("degre-ii");
    // les dix dernières sortes : leurs noms dans les cases et à la flûte ; puis LINK, touché deux fois
    demarrer(); attendre(92); toucher(W_ONGLET, 1);
    P.nb_accords = 16;
    for (int i = 0; i < 16; i++) P.accords[i] = (accord_t){ .fond = (uint8_t)(1 + i % 12), .qualite = (uint8_t)(21 + i % 10), .voicing = (uint8_t)(i < 10 ? 0 : 3), .octave = 3, .duree = 4 };
    attendre(4);
    for (int i = 0; i < 10; i++)
    {
        char t[32]; toucher(W_ACCORD, i); attendre(60); snprintf(t, sizeof t, "sorte-%d", i); accords_captures(t); snprintf(t, sizeof t, "sorte neuve %d", i); cadres(t);
    }
    toucher(W_ACCORD, 1); toucher(W_BOUTON, B_LIER); attendre(60);
    verifier(P.accords[1].voicing == 3 && P.accords[1].qualite == 22, "LINK : l'accord choisi est relié, sa sorte reste");
    toucher(W_BOUTON, B_LIER); attendre(60);
    verifier(P.accords[2].voicing == 3 && P.accords[3].voicing == 0, "LINK encore : le suivant, et lui seul"); accords_captures("lie"); cadres("LINK");
    // en lecture : la flûte suit ce qu'on entend, dix images par seconde au plus
    demarrer(); attendre(92); toucher(W_ONGLET, 1); cadence_libre = false; touche(KEY_START);
    static uint8_t avant[128][256]; int n = 0;
    for (int i = 0; i < 300; i++) { memcpy(avant, ecran_image[HAUT][17], sizeof avant); image(0, false, 0, 0); n += memcmp(avant, ecran_image[HAUT][17], sizeof avant) != 0; verifier(marge(HAUT, 0, 191), "la marge, en lecture"); if (i == 100) accords_captures("joue"); }
    printf("  ok   la flûte vit : %d images en cinq secondes\n", n); verifier(n >= 10 && n <= 51, "la flûte : dix images par seconde au plus");
    for (int i = 0; i < 2000 && seq_accord() != 1; i++) image(0, false, 0, 0);
    attendre(8); accords_captures("joue-second"); cadres("en lecture, le second accord");
    touche(KEY_START); attendre(30); cadence_libre = true;
    // quatorze accords serrés, le premier un peu plus long : le nom du dernier reste hors de la marge
    for (int plus = 0; plus < 4; plus++)
    {
        demarrer(); P.nb_accords = 14; for (int i = 0; i < 14; i++) P.accords[i] = (accord_t){ .fond = 6, .octave = 3, .duree = (uint8_t)(i ? 4 : 4 + plus) };
        attendre(92); toucher(W_ONGLET, 1); attendre(4); verifier(marge(HAUT, 0, 191), "des accords serrés : la marge"); if (plus == 1) accords_captures("serres");
    }
    // un accord monté d'une octave : la flûte le dit, la maquette n'a pas ce cas
    {
        static uint8_t avant[ECRAN_H * ECRAN_L];
        demarrer(); attendre(92); toucher(W_ONGLET, 1); toucher(W_ACCORD, 0); attendre(30);
        memcpy(avant, ecran_image[HAUT], sizeof avant);
        P.accords[0].octave = 4; attendre(2);
        verifier(memcmp(avant, ecran_image[HAUT], sizeof avant) != 0, "une octave plus haut, l'écran du haut est le même");
        accords_captures("octave"); cadres("octave");
    }
    // un vrai morceau : ses accords, la flûte en lecture, le poteau, la tonalité
    for (int k = 0; k < 2; k++)
    {
        static uint8_t octets[sizeof(projet_t) + 64]; static const char *const MORCEAUX[] = { "red_blue", "moon_and_it_went_like" }; char f[96];
        snprintf(f, sizeof f, "../../morceaux/%s.sds", MORCEAUX[k]); FILE *F = fopen(f, "rb"); const size_t lu = F ? fread(octets, 1, sizeof octets, F) : 0; if (F) fclose(F);
        demarrer(); verifier(lu && projet_relire(octets, lu, &P), "le morceau ne se lit pas"); seq_init(&P); attendre(92); toucher(W_ONGLET, 1); toucher(W_ACCORD, 1); attendre(60);
        snprintf(f, sizeof f, "%s-repos", MORCEAUX[k]); accords_captures(f); cadres(f);
        cadence_libre = false; touche(KEY_START); attendre(100); snprintf(f, sizeof f, "%s-joue", MORCEAUX[k]); accords_captures(f); cadres(f); touche(KEY_START); attendre(30); cadence_libre = true;
        toucher(W_DEGRE, 3); attendre(30); snprintf(f, sizeof f, "%s-degre", MORCEAUX[k]); accords_captures(f);
        toucher(W_BOUTON, B_TONALITE); attendre(30); snprintf(f, sizeof f, "%s-ton", MORCEAUX[k]); accords_captures(f); cadres(f);
    }
}
