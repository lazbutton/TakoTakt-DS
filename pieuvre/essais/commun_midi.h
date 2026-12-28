// Réglages › MIDI, Réseaux, Groupe, contre la maquette. Fiche P12. Inclus par commun.c, dont il prend les outils ; seul : ./commun midi
//
// D'abord les états de la maquette, puis tous ceux que le réseau peut prendre et qu'elle n'a pas : leurs écrans vont dans
// captures/midi-….png, à regarder ; l'essai y compte les cadres, les marges et les textes absents de la table.

// --- Ce que la fausse DS ne sait pas feindre (feints.h) ---
static struct { int wifi, groupe; bool silence, reseaux; int nb_reseaux; uint32_t refus; } FEINT = { .wifi = -1, .groupe = -1 };
int faux_reseau_etat(void); const char *faux_reseau_texte(void); uint32_t faux_reseau_ip(void); int faux_reseau_liste(point_acces_t *, int); void faux_reseau_paquets(paquets_t *); void faux_reseau_tache(void); int faux_ensemble_etat(void); const char *faux_ensemble_texte(void);
int reseau_etat(void) { return FEINT.wifi >= 0 ? FEINT.wifi : faux_reseau_etat(); }
const char *reseau_texte(void) { static const char *const T[] = { "Éteint", "Recherche…", "Connexion…", "Connecté", "Échec", "En veille", "Ensemble" }; return FEINT.wifi >= 0 ? T[FEINT.wifi] : faux_reseau_texte(); }     // ceux de source/ds/reseau.c
uint32_t reseau_ip(void) { return FEINT.wifi >= 0 ? (FEINT.wifi == WIFI_CONNECTE ? 0x2A01A8C0u : 0) : faux_reseau_ip(); }
int reseau_liste(point_acces_t *aps, int max)
{
    static const point_acces_t R[4] = { { "TAKOTAKT", 0, 90, false }, { "STUDIO", 3, 50, true }, { "CAFE 12", 0, 20, false }, { "Le Wi-Fi de la cuisine d'en haut", 1, 70, true } };
    if (!FEINT.reseaux) return faux_reseau_liste(aps, max);
    int n = 0; for (; n < FEINT.nb_reseaux && n < max; n++) aps[n] = R[n];
    return n;
}
void reseau_paquets(paquets_t *p) { faux_reseau_paquets(p); p->rejetes += FEINT.refus; }
void reseau_tache(void) { if (!FEINT.silence) faux_reseau_tache(); }
int ensemble_etat(void) { return FEINT.groupe >= 0 ? FEINT.groupe : faux_ensemble_etat(); }
const char *ensemble_texte(void)
{
    static const char *const T[] = { "Seule", "Préparation…", "Chef", "Recherche…", "Connexion…", "Membre", "Chef perdu", "Radio refusée" };
    return FEINT.groupe >= 0 ? T[FEINT.groupe] : faux_ensemble_texte();
}

void ui_essai_cle(int ap);
static void repos(void) { ((musique_t *)(uintptr_t)ui_essai_musique())->horloge = 0; image(0, false, 0, 0); }         // l'instant que montre la maquette
// La croix atteint tout ce qui se touche : une promenade aux flèches.
int ui_essai_focus(void); int ui_essai_nb_elements(void); void ui_essai_element_n(int i, int *genre, int *id, int *x, int *y, int *l, int *h);
static void croix(const char *ou)
{
    static const uint32_t K[4] = { KEY_LEFT, KEY_RIGHT, KEY_UP, KEY_DOWN }; static bool vus[64000]; memset(vus, 0, sizeof vus); uint32_t g = 1;
    for (int i = 0; i < 500; i++) { g = g * 1664525u + 1013904223u; touche(K[g >> 13 & 3]); const int f = ui_essai_focus(); if (f >= 0 && f < 64000) vus[f] = true; }
    for (int i = 0; i < ui_essai_nb_elements(); i++) { int genre, id, x, y, l, h; ui_essai_element_n(i, &genre, &id, &x, &y, &l, &h); char t[96]; snprintf(t, sizeof t, "%s : la croix n'atteint pas %d/%d (%d, %d)", ou, genre, id, x, y); verifier(vus[genre * 1000 + id], t); }
}
static void montrer(const char *nom)
{
    attendre(14); for (int i = 0; i < 64; i++) textes_manques[i][0] = 0;
    char t[96]; snprintf(t, sizeof t, "midi, %s", nom); cadres(t); ecrans("midi", nom); verifier(marge(HAUT, 0, 191), t);
    for (int i = 0; i < 64 && textes_manques[i][0]; i++) { printf("ÉCHEC  %s : « %s » n'est pas dans la table\n", nom, textes_manques[i]); echecs++; }
}
static void hors(void) { toucher(W_ONGLET, 3); }        // la croix sur l'onglet où l'on est déjà : hors de la page
static void compare_haut(const char *etat, int l) { char t[64]; snprintf(t, sizeof t, "%s-haut", etat); compare(t, etat, HAUT, 0, 17, 256, 128, MOYEN_DESSIN); verifier(marge(HAUT, 0, 191), t); if (!l) return; snprintf(t, sizeof t, "%s-bande", etat); compare(t, etat, HAUT, 0, 145, l, 30, MOYEN_INTERFACE); }
static void compare_bas(const char *etat, int y, int h) { char t[64]; snprintf(t, sizeof t, "%s-bas", etat); compare(t, etat, BAS, 0, y, 256, h, MOYEN_INTERFACE); cadres(t); }
static void aux_reglages(int section)
{
    FEINT = (typeof(FEINT)){ .wifi = -1, .groupe = -1 }; demarrer(); attendre(92); rtp_t *r = (rtp_t *)(uintptr_t)reseau_rtp(); memset(r, 0, sizeof *r);
    memcpy(C.ip, (uint8_t[4]){ 192, 168, 1, 10 }, 4); memcpy(C.chef_ip, (uint8_t[4]){ 192, 168, 1, 20 }, 4); C.port = 5004; toucher(W_ONGLET, 3); toucher(W_SECTION, section); attendre(4);
}

static void midi_maquette(void)
{
    aux_reglages(SECTION_MIDI); hors(); compare_haut("reglages-midi", 256); compare_bas("reglages-midi", 0, 162);
    toucher(W_BOUTON, B_SESSION); attendre(2); verifier(ui_essai_moment() == OUPS, "sans Wi-Fi : OOPS"); hors(); compare_bas("moment-oups", 0, 162); attendre(200);
    // les réseaux : trois trouvés, le premier rejoint. À côté : la rangée du bas, que la maquette n'a pas (la console, éteindre)
    FEINT.reseaux = true; FEINT.nb_reseaux = 3; toucher(W_BOUTON, B_WIFI); attendre(2); strcpy(C.ssid, "TAKOTAKT"); C.wifi = 2; FEINT.wifi = WIFI_CONNECTE; attendre(3); repos();
    compare_haut("reglages-reseaux", 0); compare("reglages-reseaux-bas", "reglages-reseaux", BAS, 0, 0, 256, 129, MOYEN_INTERFACE); compare("reglages-reseaux-onglets", "reglages-reseaux", BAS, 0, 162, 256, 30, MOYEN_INTERFACE); cadres("réseaux"); montrer("reseaux-rejoint");
    // la clé d'un réseau : le clavier (sa page est à P13) ; seul l'écran du haut est à cette fiche
    toucher(W_BOUTON, B_RETOUR); toucher(W_SECTION, SECTION_PROJET); toucher(W_BOUTON, B_ENREG_SOUS); ui_essai_cle(1); attendre(2); repos(); compare("clavier-cle-haut", "clavier-cle", HAUT, 0, 17, 256, 161, MOYEN_DESSIN); ui_essai_cle(-1); attendre(2);
    // la session ouverte ; à droite de SESSION OPEN, la ROM dit le trajet
    aux_reglages(SECTION_MIDI); strcpy(C.ssid, "TAKOTAKT"); C.wifi = 2; faux_reseau_init(); reseau_wfc(); C.wifi = 2; attendre(2); toucher(W_BOUTON, B_SESSION); attendre(3); hors(); attendre(120); repos();
    compare_haut("reglages-session", 0); compare("reglages-session-bas", "reglages-session", BAS, 0, 0, 256, 138, MOYEN_INTERFACE); compare("reglages-session-etat", "reglages-session", BAS, 0, 138, 190, 24, MOYEN_INTERFACE); montrer("session-ouverte");
}

static void groupe_maquette(void)
{
    aux_reglages(SECTION_ENSEMBLE); hors(); compare_haut("reglages-ensemble", 256); compare_bas("reglages-ensemble", 0, 162);
    // par la box ; à droite de l'interrupteur, la ROM dit l'adresse de cette DS
    toucher(W_BOUTON, B_PAR_BOX); attendre(160); hors(); attendre(4); compare_haut("groupe-box", 256); compare("groupe-box-bas", "groupe-box", BAS, 0, 0, 152, 162, MOYEN_INTERFACE); compare("groupe-box-bas-2", "groupe-box", BAS, 152, 0, 104, 95, MOYEN_INTERFACE); compare("groupe-box-adresse", "groupe-box", BAS, 152, 122, 104, 40, MOYEN_INTERFACE); montrer("groupe-box-sans-wifi");
    FEINT.wifi = WIFI_CONNECTE; montrer("groupe-box"); FEINT.wifi = -1; croix("groupe, par la box"); toucher(W_BOUTON, B_PAR_BOX);
    // on cherche qui mène ; entre les chefs et LEAVE, la ROM garde SEARCH et LEAD
    toucher(W_BOUTON, B_REJOINDRE); attendre(6); touche(KEY_DOWN); for (int i = 0; i < 12 && !croix_cadres[BAS]; i++) attendre(1);
    attendre(150); repos(); compare_haut("groupe-cherche", 256); montrer("groupe-cherche");
    compare("groupe-cherche-bas", "groupe-cherche", BAS, 0, 0, 256, 62, MOYEN_INTERFACE); compare("groupe-cherche-chefs", "groupe-cherche", BAS, 0, 62, 111, 28, MOYEN_INTERFACE); compare("groupe-cherche-quitter", "groupe-cherche", BAS, 205, 62, 51, 28, MOYEN_INTERFACE); compare("groupe-cherche-liste", "groupe-cherche", BAS, 0, 90, 256, 72, MOYEN_INTERFACE);
    toucher(W_CHEF, 1); montrer("groupe-complet"); croix("groupe, on cherche");
    // membre : trois dans le groupe ; sous le chef, la ROM dit comment on suit
    toucher(W_CHEF, 0); attendre(10); hors(); attendre(170); FEINT.silence = true; ensemble()->nb_chef = 3; ensemble()->t_vu = UINT64_MAX / 2; repos(); compare_haut("groupe-suit", 100); compare("groupe-suit-bas", "groupe-suit", BAS, 0, 0, 256, 117, MOYEN_INTERFACE); montrer("groupe-suit");
    // un projet arrive, puis il est là
    FEINT.silence = false; faux_chef_envoie(); image(0, false, 0, 0); image(0, false, 0, 0); ecrans("midi", "groupe-arrive"); cadres("un projet arrive"); attendre(10); envoi_t *v = ensemble_envoi(); verifier(v->pret, "le projet n'est pas arrivé"); strcpy(v->recu.nom, "Night Bus"); attendre(2);
    FEINT.silence = true; ensemble()->nb_chef = 3; repos(); compare_haut("groupe-recu", 100); compare("groupe-recu-bas", "groupe-recu", BAS, 0, 0, 256, 137, MOYEN_INTERFACE); montrer("groupe-recu"); FEINT.silence = false;
    toucher(W_BOUTON, B_QUITTER); attendre(180); montrer("groupe-recu-seule"); croix("groupe, seule, un projet reçu"); toucher(W_BOUTON, B_RECU_IGNORER); attendre(180);
    // on mène : personne, puis deux, puis trois à qui l'on envoie
    toucher(W_BOUTON, B_MENER); attendre(180); montrer("groupe-chef-seul"); faux_membres(2); attendre(20); for (int i = 1; i < 3; i++) ensemble()->membres[i].ecart_us = (int16_t)(1200 * i);
    hors(); FEINT.silence = true; attendre(14); repos(); compare_haut("reglages-ensemble-chef", 100); compare_bas("reglages-ensemble-chef", 0, 162); montrer("groupe-chef");
    FEINT.silence = false; faux_membres(3); attendre(10);
    touche(KEY_START); for (int i = 0; i < 600 && seq_impulsion() < 20 * TICKS_PAS; i++) image(0, false, 0, 0);
    FEINT.silence = true; toucher(W_BOUTON, B_ENVOYER); hors(); while (seq_impulsion() < 21 * TICKS_PAS) image(0, false, 0, 0);
    compare_haut("groupe-envoi", 100); compare("groupe-envoi-pied", "groupe-envoi", HAUT, 0, 178, 256, 14, MOYEN_INTERFACE); compare_bas("groupe-envoi", 0, 162); ecrans("midi", "groupe-envoi");
    envoi_t *e = ensemble_envoi(); e->membres[1].etat = ENVOI_RECU; e->membres[2].etat = ENVOI_ILLISIBLE; e->membres[3].etat = ENVOI_PERDU; e->actif = false; montrer("groupe-envoi-fini"); FEINT.silence = false; touche(KEY_START);
}

// --- Les états que la maquette n'a pas ---
static void midi_etats(void)
{
    aux_reglages(SECTION_MIDI); hors(); strcpy(C.ssid, "TAKOTAKT"); C.wifi = 2; rtp_t *r = (rtp_t *)(uintptr_t)reseau_rtp();
    static const struct { const char *nom; int wifi; } W_[] = { { "wifi-cherche", WIFI_RECHERCHE }, { "wifi-rejoint", WIFI_CONNEXION }, { "wifi-echec", WIFI_ECHEC }, { "wifi-groupe", WIFI_ENSEMBLE } };
    for (int i = 0; i < 4; i++) { FEINT.wifi = W_[i].wifi; montrer(W_[i].nom); }
    FEINT.wifi = WIFI_VEILLE; C.automatique = 1; for (int i = 0; i < 4; i++) P.pistes[i].sortie = SORTIE_SYNTHE;
    P.batterie.sortie = SORTIE_SYNTHE; P.envoi_horloge = 0; montrer("wifi-veille"); C.automatique = 0; croix("MIDI");
    FEINT.wifi = WIFI_CONNECTE; montrer("mac-arret");
    static const struct { const char *nom; int etat; bool voulu, relance; } S_[] = { { "mac-invite", RTP_INVITE_DONNEES, true }, { "mac-refus", RTP_REFUSE, true, true }, { "mac-sans-reponse", RTP_SANS_REPONSE, true, true }, { "mac-ferme", RTP_FERME, false }, { "mac-perdu", RTP_PERDU, true, true } };
    for (int i = 0; i < 5; i++) { r->etat = S_[i].etat; r->voulu = S_[i].voulu; r->essais = 3; r->canal_muet = RTP_CTRL; r->t_relance = S_[i].relance ? horloge_100us() + 80000 : 0; montrer(S_[i].nom); }
    r->etat = RTP_CONNECTE; r->voulu = true; r->t_synchro = 0; strcpy(r->nom_distant, "Le studio de Laz"); montrer("mac-synchro");
    r->t_synchro = horloge_100us(); r->latence = 23; const uint8_t note[3] = { 0x90, 60, 100 }; seq_midi_recu(note, 3); image(0, false, 0, 0); image(0, false, 0, 0); ecrans("midi", "mac-note"); montrer("mac-ouverte");
    FEINT.refus = 12; montrer("mac-paquets-refuses"); FEINT.refus = 0; P.horloge = 1; montrer("mac-sans-horloge"); uint8_t top = 0xF8; for (int i = 0; i < 30; i++) { seq_midi_recu(&top, 1); image(0, false, 0, 0); } seq_midi_recu(&top, 1); ecrans("midi", "mac-horloge"); P.horloge = 0;
    attendre(26 * 60); montrer("mac-muet");
}
static void reseaux_etats(void)
{
    aux_reglages(SECTION_MIDI); FEINT.reseaux = true; C.wifi = 2; strcpy(C.ssid, "TAKOTAKT"); FEINT.wifi = WIFI_RECHERCHE; toucher(W_BOUTON, B_WIFI); montrer("reseaux-cherche-rien");
    FEINT.nb_reseaux = 2; attendre(3); hors(); toucher(W_BOUTON, B_WIFI); attendre(1); montrer("reseaux-cherche-deux"); croix("réseaux, deux"); FEINT.nb_reseaux = 4; montrer("reseaux-cherche-quatre"); croix("réseaux, quatre"); for (int i = 0; i < 40 && ui_essai_focus() != W_AP * 1000 + 1; i++) touche(i & 1 ? KEY_UP : i % 8 == 6 ? KEY_LEFT : KEY_DOWN);
    montrer("reseaux-cle-connue");
    FEINT.wifi = WIFI_CONNEXION; montrer("reseaux-connexion"); FEINT.wifi = WIFI_ECHEC; montrer("reseaux-echec"); FEINT.wifi = WIFI_CONNECTE; toucher(W_BOUTON, B_COUPER); FEINT.wifi = WIFI_ETEINT; montrer("reseaux-eteint"); FEINT.wifi = WIFI_VEILLE; montrer("reseaux-veille");
    FEINT.wifi = WIFI_CONNECTE; strcpy(C.ssid, "Ailleurs"); touche(KEY_DOWN); touche(KEY_DOWN); touche(KEY_DOWN); montrer("reseaux-ailleurs");
    FEINT.nb_reseaux = 0; FEINT.wifi = WIFI_RECHERCHE; attendre(2); FEINT.wifi = WIFI_CONNECTE; montrer("reseaux-rejoint-seul"); C.wifi = 1; montrer("reseaux-wfc");
}
static void groupe_etats(void)
{
    aux_reglages(SECTION_ENSEMBLE); FEINT.groupe = ENS_E_IMPOSSIBLE; montrer("groupe-impossible"); FEINT.groupe = ENS_E_PREPARATION; montrer("groupe-prepare"); FEINT.groupe = -1; attendre(2);
    // membre : il rejoint, il suit, son chef se tait, il le perd
    toucher(W_BOUTON, B_REJOINDRE); attendre(6); toucher(W_CHEF, 0); FEINT.silence = true; montrer("groupe-rejoint"); FEINT.silence = false; attendre(30); touche(KEY_START); attendre(40); montrer("groupe-suit-joue");
    FEINT.silence = true; attendre(80); montrer("groupe-chef-muet"); FEINT.groupe = ENS_E_PERDU; montrer("groupe-perdu"); FEINT.groupe = -1; FEINT.silence = false; attendre(20); touche(KEY_START); attendre(30); toucher(W_BOUTON, B_QUITTER); attendre(200);
    // par la box : le chef, son miroir, le son éteint ici
    C.ens_box = 1; reseau_wfc(); attendre(2); toucher(W_BOUTON, B_MENER); faux_membres(1); faux_miroir(true); attendre(200); montrer("box-chef-miroir"); croix("groupe, chef par la box"); faux_membres(2); toucher(W_BOUTON, B_SON_ICI); attendre(200); montrer("box-chef-muet"); toucher(W_BOUTON, B_QUITTER); toucher(W_BOUTON, B_QUITTER); attendre(200); faux_miroir(false); faux_membres(0);
    // par la box : le miroir ; la page qu'il montre est celle de son chef, ici la même
    static uint8_t vue[ENS_VUE]; static projet_t p; toucher(W_BOUTON, B_MENER); attendre(4); memcpy(vue, ensemble()->vue, ENS_VUE); p = P; toucher(W_BOUTON, B_QUITTER); attendre(200); faux_chef_miroir(&p, vue);
    toucher(W_BOUTON, B_MIROIR); FEINT.silence = true; montrer("box-miroir-rejoint"); FEINT.silence = false; attendre(200); montrer("box-miroir"); ensemble()->mir.tard = 3; montrer("box-miroir-en-retard"); FEINT.silence = true; ensemble()->mir.pret = false; montrer("box-miroir-recoit"); attendre(80); montrer("box-miroir-muet");
    ensemble_quitter();
}
static void essai_midi(void)
{
    midi_maquette(); groupe_maquette(); midi_etats(); reseaux_etats(); groupe_etats(); FEINT = (typeof(FEINT)){ .wifi = -1, .groupe = -1 }; faux_reseau_init();
}
