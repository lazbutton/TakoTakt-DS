// Essai d'interface : les accords de chaque scène (coeur/projet.h, « Les progressions »). La page Accords montre et écrit ceux de la
// scène qu'on entend ; son signe (B_SIENS) lui donne les siens ; Live › Scènes dit la lettre de chacune et la change (F_PROGRESSION).
//
// Un fragment d'interface.c, qui l'inclut juste avant main, comme ceux des lots (interface_sequence.h dit ce qui s'y voit). Ce que joue le
// séquenceur, temps par temps, est dans essais.c (essai_progressions_regle) ; le miroir, dans duel.c.

static page_miroir_t pages_progressions[2];

static void sur_accords(void)
{
    if (ui_essai_mode() == MODE_LIVE)
        touche(KEY_R);
    toucher(W_ONGLET, PAGE_ACCORDS);
}

static void sur_scenes(void)
{
    if (ui_essai_mode() != MODE_LIVE)
        touche(KEY_R);
    toucher(W_ONGLET, 1);
    VERIFIER(ui_essai_page() == PAGE_SCENES, "page %d", ui_essai_page());
}

static void sur_reglages_quitter(void)
{
    toucher(W_ONGLET, PAGE_REGLAGES);
    toucher(W_SECTION, SECTION_ENSEMBLE);
    toucher(W_BOUTON, B_QUITTER);
    toucher(W_BOUTON, B_QUITTER);
    attendre(6);
}

static int lettre(int scene)
{
    return projet_progression(&P, scene);
}

static void essai_progressions(void)
{
    titre("Accords : d'un toucher, la scène prend les siens ; ce qu'on y écrit ne change plus les autres");
    demarrer();
    toucher(W_ONGLET, PAGE_ACCORDS);
    const projet_t avant = P;
    VERIFIER(present(W_BOUTON, B_SIENS) && P.nb_scenes == 6, "le signe n'y est pas (%d scènes)", P.nb_scenes);
    verifier_ecrans();
    capture("accords-scenes");
    toucher(W_BOUTON, B_SIENS);
    VERIFIER(lettre(0) == 1 && *projet_nb_accords(&P, 1) == 3 && !memcmp(projet_accords(&P, 1), avant.accords, sizeof(avant.accords)),
             "l'intro joue %c, de %d accords", 'A' + lettre(0), *projet_nb_accords(&P, 1));
    VERIFIER(strstr(ui_essai_message(), "a ses accords : B"), "message : « %s »", ui_essai_message());
    verifier_ecrans();
    capture("accords-les-siens");
    toucher(W_ACCORD, 1);
    toucher(W_DEGRE, 3);
    toucher(W_ACCORD, 4);               // deux accords de plus
    toucher(W_BOUTON, B_INSERER);
    toucher(W_ACCORD, 0);
    toucher(W_BOUTON, B_SUPPRIMER);
    touche(KEY_Y);
    VERIFIER(*projet_nb_accords(&P, 1) == 5 && ui_essai_accord() == 0, "B : %d accords, le %d choisi", *projet_nb_accords(&P, 1),
             ui_essai_accord() + 1);
    VERIFIER(!memcmp(P.accords, avant.accords, sizeof(P.accords)) && P.nb_accords == avant.nb_accords, "A a changé avec B");
    VERIFIER(projet_accords(&P, 1)[0].fond != avant.accords[0].fond, "B n'a pas changé");
    verifier_ecrans();
    verifier_projet();

    titre("Accords : LINK, apprendre au clavier et glisser l'octave, sur ceux de la scène");
    {
        const accord_t garde = P.accords[0];
        toucher(W_ACCORD, 1);
        toucher(W_BOUTON, B_LIER);
        VERIFIER(ui_essai_accord() == 2, "LINK : l'accord %d", ui_essai_accord() + 1);
        toucher(W_ACCORD, 0);
        toucher(W_BOUTON, B_APPRENDRE);
        static const uint8_t DO[3] = { 60, 64, 67 };
        for (int i = 0; i < 3; i++)
            seq_midi_recu((const uint8_t[3]){ 0x90, DO[i], 100 }, 3);
        attendre(2);
        for (int i = 0; i < 3; i++)
            seq_midi_recu((const uint8_t[3]){ 0x80, DO[i], 0 }, 3);
        toucher(W_BOUTON, B_APPRENDRE);
        VERIFIER(projet_accords(&P, 1)[0].fond == 0 && projet_accords(&P, 1)[0].qualite == 0, "appris : %d %d",
                 projet_accords(&P, 1)[0].fond, projet_accords(&P, 1)[0].qualite);
        int x, y;
        ui_essai_centre(W_ACCORD, 0, &x, &y);
        for (int k = 0; k <= 3; k++)
            image(0, true, x, y + 9 * k);
        image(0, false, x, y + 27);
        VERIFIER(projet_accords(&P, 1)[0].octave == 1, "l'octave glissée : %d", projet_accords(&P, 1)[0].octave);
        VERIFIER(!memcmp(&P.accords[0], &garde, sizeof(garde)), "A a changé avec B");
        verifier_ecrans();
    }

    titre("Accords : seule à les jouer, elle le dit ; sans y avoir rien changé, elle les partage de nouveau");
    toucher(W_BOUTON, B_SIENS);
    VERIFIER(lettre(0) == 1 && strstr(ui_essai_message(), "est seule"), "B à elle : « %s »", ui_essai_message());
    sur_scenes();
    toucher(W_SCENE, 2);
    sur_accords();
    toucher(W_BOUTON, B_SIENS);
    VERIFIER(lettre(2) == 2, "le refrain joue %c", 'A' + lettre(2));
    toucher(W_BOUTON, B_SIENS);
    VERIFIER(lettre(2) == 0 && *projet_nb_accords(&P, 2) == 0, "le refrain joue %c, C a %d accords", 'A' + lettre(2),
             *projet_nb_accords(&P, 2));
    verifier_projet();

    titre("Live › Scènes : la lettre de chaque scène ; la toucher passe à la suivante, la glisser en choisit une");
    sur_scenes();
    verifier_ecrans();
    capture("live-lettres");
    toucher(W_SCENE, 3);
    toucher(W_CHAMP, F_PROGRESSION);
    VERIFIER(lettre(3) == 1 && strstr(ui_essai_message(), "joue les accords B"), "le pont : %c, « %s »", 'A' + lettre(3), ui_essai_message());
    toucher(W_CHAMP, F_PROGRESSION);    // la première pas écrite : une copie de B
    VERIFIER(lettre(3) == 2 && projet_memes_accords(&P, 1, 2), "le pont : %c", 'A' + lettre(3));
    toucher(W_CHAMP, F_PROGRESSION);    // seule à jouer C : rien de plus à offrir, on revient à A ; C, pareille à B, s'efface
    VERIFIER(lettre(3) == 0 && *projet_nb_accords(&P, 2) == 0, "le pont : %c, C a %d accords", 'A' + lettre(3), *projet_nb_accords(&P, 2));
    {
        int x, y;
        ui_essai_centre(W_CHAMP, F_PROGRESSION, &x, &y);
        image(0, true, x, y);
        image(0, true, x + 10, y);
        image(0, true, x + 40, y);      // au-delà de ce qui s'offre
        VERIFIER(lettre(3) == 2, "glissé à droite : %c", 'A' + lettre(3));
        image(0, true, x - 40, y);
        image(0, false, x - 40, y);
        VERIFIER(lettre(3) == 0 && *projet_nb_accords(&P, 2) == 0, "glissé à gauche : %c", 'A' + lettre(3));
    }
    image(KEY_A, false, 0, 0);          // la croix y est encore
    image(KEY_A | KEY_UP, false, 0, 0);
    image(KEY_A, false, 0, 0);
    image(0, false, 0, 0);
    VERIFIER(lettre(3) == 1, "A et haut : %c", 'A' + lettre(3));
    verifier_ecrans();
    verifier_projet();

    titre("Live › Scènes : une scène ajoutée garde les accords qui jouent ; une supprimée n'emporte que les siens");
    toucher(W_SCENE, 6);
    VERIFIER(P.nb_scenes == 7 && lettre(6) == 1 && seq_scene_jouee() == 6, "la septième : %c, la scène %d", 'A' + lettre(6),
             seq_scene_jouee() + 1);
    toucher(W_CHAMP, F_PROGRESSION);
    toucher(W_BOUTON, B_RENOMMER_SCENE);
    toucher(W_BOUTON, B_SUPPR_SCENE);
    toucher(W_BOUTON, B_SUPPR_SCENE);
    VERIFIER(P.nb_scenes == 6 && lettre(0) == 1 && lettre(3) == 1 && lettre(1) == 0, "après : %c %c %c", 'A' + lettre(0), 'A' + lettre(1),
             'A' + lettre(3));
    verifier_ecrans();
    verifier_projet();

    titre("Accords : en lecture, la page suit la scène qu'on entend ; ce qu'on tenait se lâche, rien ne s'écrit ailleurs");
    sur_scenes();
    toucher(W_SCENE, 0);
    sur_accords();
    touche(KEY_START);
    attendre(4);
    VERIFIER(seq_joue() && seq_progression() == 1, "l'intro joue %c", 'A' + seq_progression());
    verifier_ecrans();
    capture("accords-intro-joue");
    seq_scene(1, 1);                    // le couplet, tout en A, à la mesure
    {
        int x, y;
        toucher(W_ACCORD, 4);           // que A n'a pas
        ui_essai_centre(W_CHAMP, F_ACC_DUREE, &x, &y);
        projet_t pendant = P;
        bool lache = false;
        image(0, true, x, y);
        for (int i = 0; i < 400 && !lache; i++)
        {
            image(0, true, x + (seq_progression() ? 0 : 40), y);        // le doigt glisse quand la scène a changé
            lache = seq_progression() == 0 && seq_impulsion() % (PPQN * 4) > PPQN;
        }
        image(0, false, x, y);
        VERIFIER(lache && !memcmp(P.accords, pendant.accords, sizeof(P.accords)), "le doigt d'avant a écrit dans A");
        VERIFIER(ui_essai_accord() < P.nb_accords, "l'accord %d choisi sur %d", ui_essai_accord() + 1, P.nb_accords);
    }
    verifier_ecrans();
    toucher(W_ACCORD, 1);
    toucher(W_DEGRE, 5);
    VERIFIER(memcmp(&P.accords[1], &avant.accords[1], sizeof(accord_t)) != 0, "le couplet écrit ailleurs qu'en A");
    verifier_ecrans();
    touche(KEY_START);

    titre("Accords : un morceau d'une seule scène, et un membre d'un ensemble, n'ont que le nombre d'accords");
    seq_ensemble(ENS_MEMBRE);
    attendre(2);
    VERIFIER(!present(W_BOUTON, B_SIENS), "le signe chez un membre");
    verifier_ecrans();
    seq_ensemble(ENS_SEUL);
    attendre(2);
    VERIFIER(present(W_BOUTON, B_SIENS), "seul, le signe ne revient pas");
    P.nb_scenes = 1;
    attendre(2);
    VERIFIER(!present(W_BOUTON, B_SIENS), "le signe sur un morceau d'une scène");
    verifier_ecrans();

    titre("Projets : huit scènes et huit progressions s'enregistrent et se rouvrent ; on repart de la scène où l'on était");
    demarrer();
    P.nb_scenes = NB_SCENES;
    for (int s = 0; s < NB_SCENES; s++)
    {
        if (s >= 6)
            scene_nouvelle(&P.scenes[s], s + 1, JOUENT_TOUT);
        if (s)
            VERIFIER(projet_detacher(&P, s) && lettre(s) == s, "la scène %d joue %c", s + 1, 'A' + lettre(s));
        *projet_nb_accords(&P, s) = (uint8_t)(s + 1);
        for (int i = 0; i <= s; i++)
            projet_accords(&P, s)[i] = (accord_t){ .fond = (uint8_t)((s + i) % 12), .octave = 3, .duree = (uint8_t)(1 + i) };
    }
    VERIFIER(!projet_detacher(&P, 3), "elle a déjà les siens");
    projet_valider(&P);
    strcpy(P.nom, "Huit");
    {
        static projet_t huit;
        huit = P;
        char fichier[FICHIER_MAX];
        stockage_enregistrer("", &P, fichier);
        sur_scenes();
        toucher(W_SCENE, 7);
        VERIFIER(seq_progression() == 7, "la huitième : %c", 'A' + seq_progression());
        verifier_ecrans();
        capture("live-huit-lettres");
        sur_accords();
        verifier_ecrans();
        capture("accords-huit");
        projet_defaut(&P);
        ouvrir_projet("Huit");
        VERIFIER(!memcmp(&P, &huit, sizeof(P)), "« %s » rouvert n'est pas le même", P.nom);
        VERIFIER(seq_progression() == 0 && seq_scene_jouee() == 0, "rouvert : la scène %d, %c", seq_scene_jouee() + 1, 'A' + seq_progression());
        // Enregistré à la cinquième scène, il y revient : ses accords, ses coupures, et elle est choisie dans Live.
        sur_scenes();
        toucher(W_SCENE, 4);
        huit = P;
        sur_accords();
        stockage_enregistrer("huit", &P, fichier);
        projet_defaut(&P);
        ouvrir_projet("Huit");
        VERIFIER(!memcmp(&P, &huit, sizeof(P)) && seq_progression() == 4 && seq_scene_jouee() == 4 && ui_essai_scene() == 4,
                 "rouvert à la cinquième scène : la %d, %c, la %d choisie", seq_scene_jouee() + 1, 'A' + seq_progression(), ui_essai_scene() + 1);
        verifier_ecrans();
        verifier_projet();
    }

    titre("Ensemble : un membre montre les accords de la scène de son chef, sans rien écrire chez lui ; une console d'avant est nommée");
    demarrer();
    {
        projet_t chef = P;
        VERIFIER(projet_detacher(&chef, 0), "pas détachée");
        *projet_nb_accords(&chef, 1) = 2;
        projet_accords(&chef, 1)[0] = (accord_t){ .fond = 9, .octave = 3, .duree = 8 };
        projet_accords(&chef, 1)[1] = (accord_t){ .fond = 2, .octave = 3, .duree = 4 };
        C.wifi = 2;
        C.automatique = 1;
        reseau_demarrer(&C);
        attendre(2);
        toucher(W_ONGLET, PAGE_REGLAGES);
        toucher(W_SECTION, SECTION_ENSEMBLE);
        attendre(2);
        faux_chef_progression(&chef, 1);
        toucher(W_BOUTON, B_REJOINDRE);
        attendre(6);
        toucher(W_CHEF, 0);
        attendre(20);
        VERIFIER(seq_role() == ENS_MEMBRE, "pas membre");
        toucher(W_ONGLET, PAGE_ACCORDS);
        attendre(4);
        int nb;
        const accord_t *a = seq_accords(&nb);
        VERIFIER(seq_progression() == 1 && nb == 2 && a[0].fond == 9,
                 "le membre : %c, %d accords, le premier %d", 'A' + seq_progression(), nb, a[0].fond);
        VERIFIER(!P.nb_progressions[0] && P.nb_accords == 3, "chez lui : %d accords en B, %d en A", P.nb_progressions[0], P.nb_accords);
        verifier_ecrans();
        capture("accords-membre");
        faux_chef_progression(&chef, 0);
        attendre(20);
        VERIFIER(seq_progression() == 0 && *projet_nb_accords(&P, 0) == 3, "le chef revient en A : %c", 'A' + seq_progression());
        verifier_ecrans();
        toucher(W_ONGLET, PAGE_REGLAGES);
        toucher(W_SECTION, SECTION_ENSEMBLE);
        toucher(W_BOUTON, B_QUITTER);
        attendre(6);
        VERIFIER(seq_role() == ENS_SEUL, "pas quitté");

        faux_membres(2);
        toucher(W_BOUTON, B_MENER);
        attendre(20);
        VERIFIER(ens_nb_membres(ensemble()) == 2 && !ens_sans_progressions(ensemble()), "deux consoles d'aujourd'hui");
        faux_membre_d_avant(1);
        attendre(20);
        VERIFIER(ens_sans_progressions(ensemble()) && !strstr(ui_essai_message(), "accords A"), "en A, il n'y a rien à dire : « %s »",
                 ui_essai_message());
        sur_accords();
        toucher(W_BOUTON, B_SIENS);
        attendre(2);
        VERIFIER(strstr(ui_essai_message(), ens_sans_progressions(ensemble())) && strstr(ui_essai_message(), "accords A"),
                 "la console d'avant : « %s »", ui_essai_message());
        verifier_ecrans();
        capture("accords-console-d-avant");
        faux_membres(0);
        sur_reglages_quitter();
    }

    titre("Le miroir montre les accords de la scène de son chef, et sa lettre");
    demarrer();
    mener_g();
    toucher(W_ONGLET, PAGE_ACCORDS);
    toucher(W_BOUTON, B_SIENS);
    toucher(W_ACCORD, 1);
    toucher(W_DEGRE, 3);
    attendre(200);
    garder_page(&pages_progressions[0], "accords");
    sur_scenes();
    garder_page(&pages_progressions[1], "scenes");
    touche(KEY_R);
    ne_plus_mener_g();
    demarrer();
    for (int i = 0; i < 2; i++)
    {
        const page_miroir_t *g = &pages_progressions[i];
        if (!i)
            suivre_g(&g->p, g->vue);
        else
            faux_chef_miroir(&g->p, g->vue);
        attendre(6);
        VERIFIER(seq_progression() == 1 && present(i ? W_CHAMP : W_BOUTON, i ? F_PROGRESSION : B_SIENS), "%s : %c", g->nom,
                 'A' + seq_progression());
        comparer_bas_s(g);
        verifier_ecrans();
    }
    ne_plus_suivre_g();
}
