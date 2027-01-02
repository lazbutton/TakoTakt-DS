// Live › Jouer, Scènes, contre la maquette. Fiche P14. Inclus par commun.c, dont il prend les outils ; seul : ./commun jouer
//
// À côté : la ligne d'état et le pied (la charge, la position, les voix), déjà comparés ailleurs ; le trait d'un pad qui sonne, plus épais
// qu'un pad qui se tait (la maquette n'en a qu'un). La maquette donne l'arpège au final, et à la basse et à l'arpège des sons d'usine : la démo, non.
#define PADS_1 0, 42, 256, 41           // les pads sans leur trait, rangée par rangée
#define PADS_2 0, 88, 256, 42
static void live_ouvrir(int scene, int page)
{   // une scène choisie à l'arrêt, une page de Live, sans croix
    attendre(92); touche(KEY_R); toucher(W_ONGLET, 1); toucher(W_SCENE, scene);
    for (int l = 0; l < page + 3; l++) touche(KEY_L);
    attendre(200);
}
static const patch_t *usine(const char *nom) { for (int i = 0; i < NB_PREREGLAGES; i++) if (!strcmp(PREREGLAGES[i].nom, nom)) return &PREREGLAGES[i].patch; return NULL; }
static void live_demo(int scene, int page)
{
    demarrer(); P.scenes[5].jouent |= 1 << PISTE_ARPEGE; P.pistes[PISTE_BASSE].patch = *usine("Reese"); P.pistes[PISTE_ARPEGE].patch = *usine("Chœur"); live_ouvrir(scene, page);
}
static void jusqu_au_pas(int pas) { for (int i = 0; i < 8000 && seq_impulsion() < (uint32_t)(pas * TICKS_PAS) + 1; i++) image(0, false, 0, 0); attendre(1); }
static void haut_du_live(const char *etat) { char t[64]; snprintf(t, sizeof t, "%s-haut", etat); compare(t, etat, HAUT, 0, 17, 256, 158, MOYEN_DESSIN); verifier(marge(HAUT, 0, 191), t); }
static void planche_live(const char *nom) { char t[64]; snprintf(t, sizeof t, "live, %s", nom); cadres(t); verifier(marge(BAS, 24, 161), t); ecrans("live", nom); }
static void pad_tout_de_suite(int k) { int x, y; ui_essai_centre(W_PAD, k, &x, &y); image(KEY_L, false, 0, 0); image(KEY_L, true, x, y); image(KEY_L, true, x, y); image(KEY_L, false, 0, 0); image(0, false, 0, 0); }

// Un vrai morceau : ses pads et son set, à l'arrêt, puis en lecture, une scène demandée ; à la cadence de la DS, rien ne reste d'avant.
static void live_morceau(const char *fichier, const char *nom)
{
    static uint8_t octets[sizeof(projet_t) + 64]; char t[96]; FILE *F = fopen(fichier, "rb"); const size_t n = F ? fread(octets, 1, sizeof octets, F) : 0; if (F) fclose(F);
    demarrer(); snprintf(t, sizeof t, "%s ne se lit pas", fichier); if (!n || !projet_relire(octets, n, &P)) { verifier(false, t); return; }
    seq_init(&P); live_ouvrir(0, 0); snprintf(t, sizeof t, "%s-arret", nom); planche_live(t);
    cadence_libre = false; touche(KEY_START); jusqu_au_pas(27); snprintf(t, sizeof t, "%s-joue", nom); planche_live(t); touche(KEY_RIGHT); toucher(W_PAD, 4); attendre(8); snprintf(t, sizeof t, "%s-attend", nom); planche_live(t); touche(KEY_L); attendre(9); snprintf(t, sizeof t, "%s-scenes", nom); planche_live(t); cadence_libre = true;
}

static void essai_jouer(void)
{
    live_morceau("../../morceaux/moon_and_it_went_like.sds", "moon"); live_morceau("../../morceaux/red_blue.sds", "red_blue");

    // --- Les états de la maquette
    live_demo(2, 0); compare("moment-garde-bas", "moment-garde", BAS, 0, 0, 256, 192, MOYEN_INTERFACE); compare("moment-revient-bas", "moment-revient", BAS, 0, 0, 256, 192, MOYEN_INTERFACE); planche_live("jouer-arret");
    toucher(W_BOUTON, B_GARDER); verifier(ui_essai_moment() == BOCAL, "garder : KEPT"); P.pistes[0].muet = 1; toucher(W_BOUTON, B_REVENIR); verifier(ui_essai_moment() == YOYO, "revenir : UNDO");
    live_demo(2, 0); touche(KEY_START); jusqu_au_pas(2); verifier(ui_essai_moment() == DROP, "le refrain part : son carton");
    compare("moment-scene-tete", "moment-scene", BAS, 0, 0, 256, 42, MOYEN_INTERFACE); compare("moment-scene-pads-1", "moment-scene", BAS, PADS_1, MOYEN_INTERFACE); compare("moment-scene-pads-2", "moment-scene", BAS, PADS_2, MOYEN_INTERFACE); compare("moment-scene-pied", "moment-scene", BAS, 0, 135, 256, 57, MOYEN_INTERFACE);
    live_demo(2, 0); touche(KEY_START); jusqu_au_pas(1); P.pistes[PISTE_BASSE].muet = 1; toucher(W_PAD, 7); verifier(seq_impulsion() < 2 * TICKS_PAS, "encore sur le deuxième pas");
    compare("live-jouer-tete", "live-jouer", BAS, 0, 0, 256, 42, MOYEN_INTERFACE); compare("live-jouer-pads-1", "live-jouer", BAS, PADS_1, MOYEN_INTERFACE); compare("live-jouer-pads-2", "live-jouer", BAS, PADS_2, MOYEN_INTERFACE); compare("live-jouer-attend", "live-jouer", BAS, 192, 88, 64, 48, MOYEN_INTERFACE); compare("live-jouer-pied", "live-jouer", BAS, 0, 135, 256, 57, MOYEN_INTERFACE); planche_live("jouer-coupures");
    live_demo(2, 0); P.scenes[2].nom[0] = 'S'; touche(KEY_START); jusqu_au_pas(1); strcpy(P.scenes[2].nom, "Refrain"); attendre(1); haut_du_live("live-jouer");
    live_demo(0, 1); haut_du_live("live-scenes"); compare("live-scenes-bas", "live-scenes", BAS, 0, 0, 256, 192, MOYEN_INTERFACE); planche_live("scenes-arret");
    live_demo(2, 1); compare("moment-tap-bas", "moment-tap", BAS, 0, 0, 256, 192, MOYEN_INTERFACE);
    // (en haut, sans NEXT : la maquette y coupe CHORUS à cinq lettres)
    accords_suites(1); touche(KEY_R); compare("live-scenes-accords-haut", "live-scenes-accords", HAUT, 0, 17, 256, 82, MOYEN_DESSIN); compare("live-scenes-accords-bande", "live-scenes-accords", HAUT, 0, 130, 256, 45, MOYEN_DESSIN);
    compare("live-scenes-accords-bas", "live-scenes-accords", BAS, 0, 0, 256, 192, MOYEN_INTERFACE); planche_live("scenes-accords"); touche(KEY_START); jusqu_au_pas(3); planche_live("scenes-accords-joue"); touche(KEY_START); touche(KEY_START);
    live_demo(2, 3); touche(KEY_START); jusqu_au_pas(36); haut_du_live("live-mixage");

    // --- Ce que la maquette n'a pas : captures/live-….png. Une scène demandée, dans trois mesures puis dans le dernier temps, vue des trois pages
    live_demo(1, 0); P.depart = DEPART_4; touche(KEY_START); jusqu_au_pas(20); touche(KEY_RIGHT); attendre(2); planche_live("suivante-mesures"); jusqu_au_pas(56); planche_live("suivante-temps"); jusqu_au_pas(60); planche_live("suivante-dernier");
    touche(KEY_L); attendre(2); planche_live("suivante-scenes"); touche(KEY_L); touche(KEY_L); attendre(2); ecrans("live", "suivante-mixage");
    jusqu_au_pas(65); verifier(ui_essai_moment() == DROP && seq_scene_jouee() == 2, "la suivante part aux quatre mesures, son carton passe");
    // la fin du set, l'arrêt demandé, rejouer
    live_demo(5, 0); touche(KEY_START); jusqu_au_pas(18); planche_live("derniere"); P.depart = DEPART_4; touche(KEY_RIGHT); attendre(2); planche_live("fin-du-set");
    live_demo(1, 0); P.depart = DEPART_CYCLE; touche(KEY_START); jusqu_au_pas(20); touche(KEY_START); attendre(2); planche_live("arret-demande");
    live_demo(1, 0); touche(KEY_START); jusqu_au_pas(24); touche(KEY_LEFT); attendre(2); planche_live("rejouer");
    // le break, tenu puis lâché ; le solo ; le roulement
    live_demo(2, 0); touche(KEY_START); jusqu_au_pas(20); image(KEY_Y, false, 0, 0); for (int i = 0; i < 3; i++) image(KEY_Y, false, 0, 0); ecrans("live", "break-tenu"); image(0, false, 0, 0); attendre(2); planche_live("break-lache"); jusqu_au_pas(33); planche_live("break-revenu");
    { int x, y; ui_essai_centre(W_PAD, 1, &x, &y); for (int i = 0; i < 30; i++) image(0, true, x, y); ecrans("live", "solo"); image(0, false, 0, 0); ui_essai_centre(W_PAD, 4, &x, &y); for (int i = 0; i < 30; i++) image(0, true, x, y); ecrans("live", "solo-batterie"); image(0, false, 0, 0); }
    for (int i = 0; i < 4; i++) image(KEY_X, false, 0, 0);
    ecrans("live", "roulement"); image(0, false, 0, 0);
    // hors de la scène (l'intro n'a que deux pistes), une qui y entre, une coupée
    live_demo(0, 0); touche(KEY_START); jusqu_au_pas(10); toucher(W_PAD, 3); pad_tout_de_suite(2); attendre(2); planche_live("intro");
    // une seule scène ; huit, des noms longs, un cycle de soixante-quatre
    demarrer(); P.nb_scenes = 1; strcpy(P.scenes[0].nom, "Scène 1"); live_ouvrir(0, 0); touche(KEY_START); jusqu_au_pas(40); planche_live("une-scene"); touche(KEY_L); attendre(2); planche_live("une-scene-scenes");
    demarrer(); P.nb_scenes = 8; { static const char *const NOMS[8] = { "Solo de bas", "WAHWAHWAHWA", "Montée", "Pont", "l’été", "Refrain", "Scène 7", "Sans été" }; for (int i = 0; i < 8; i++) { P.scenes[i] = (scene_t){ .cycle = (uint8_t[]){ 16, 64, 1, 2, 12, 48, 24, 6 }[i], .jouent = (uint8_t)(37 * (i + 3)) }; strcpy(P.scenes[i].nom, NOMS[i]); } }
    P.depart = DEPART_CYCLE; live_ouvrir(1, 0); touche(KEY_START); jusqu_au_pas(330); touche(KEY_RIGHT); attendre(2); planche_live("huit"); touche(KEY_L); attendre(2); toucher(W_SCENE, 4); toucher(W_CHAMP, F_TEMPO); planche_live("huit-scenes");
}
