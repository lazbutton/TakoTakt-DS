// Réglages › Projet, Écran ; le clavier, contre la maquette. Fiche P13. Inclus par commun.c, dont il prend les outils ; seul : ./commun projet
//
// Les écarts, dits dans la note de la fiche : la liste du jeu ne sait d'un projet que son nom, et le range par nom ; le disque ne dit donc
// « tempo · ton » que du projet ouvert, et ses rangées ne le disent pas. Les signes du clavier sont ceux du jeu (ù, = et la virgule).


static void regard(const char *quoi)
{   // l'écran redessiné d'un coup, et sa capture : captures/projet-<quoi>.png
    char t[64]; snprintf(t, sizeof t, "projet, %s", quoi); cadres(t); snprintf(t, sizeof t, "%s : la marge en bas", quoi); verifier(marge(BAS, 26, 158), t);
    ecrans("projet", quoi);
}

static void page_projet_(int section)
{
    toucher(W_ONGLET, PAGE_REGLAGES); toucher(W_SECTION, section); attendre(4);
}

static void enregistre_projet(const char *nom, bool le_courant)
{
    static projet_t q; char f[FICHIER_MAX]; q = P; snprintf(q.nom, sizeof q.nom, "%s", nom);
    verifier(stockage_enregistrer("", &q, f), nom); if (le_courant) { snprintf(C.fichier, sizeof C.fichier, "%s", f); snprintf(P.nom, sizeof P.nom, "%s", nom); }
}

static void six_projets(void)
{   // ceux de la maquette, à peu près, dans l'ordre où le jeu les range
    static const char *const NOMS[] = { "HANGAR", "NIGHT BUS", "PULSE", "SLOW TIDE", "TAKO" };
    enregistre_projet("Démo", true); for (int i = 0; i < 5; i++) enregistre_projet(NOMS[i], false);
}

#define HAUT_DESSIN 0, 17, 256, 127
#define BAS_PAGE 0, 26, 256, 136

static void clavier_contre(void)
{
    // une copie : « My song », la croix sur y
    demarrer(); attendre(92); snprintf(P.nom, sizeof P.nom, "My song"); page_projet_(SECTION_PROJET); toucher(W_BOUTON, B_ENREG_SOUS); attendre(3);
    for (int i = 0; i < 5; i++) touche(KEY_RIGHT);
    attendre(3); regard("clavier-copie"); compare("clavier-copie-bas", "clavier-copie", BAS, 0, 0, 256, 162, MOYEN_INTERFACE);
    // (la plume et la pieuvre de l'encrier bougent à l'heure de la maquette : le nom, la ligne du bas, le flacon)
    compare("clavier-copie-haut", "clavier-copie", HAUT, 0, 80, 256, 64, MOYEN_DESSIN); compare("clavier-copie-encrier", "clavier-copie", HAUT, 208, 42, 48, 37, MOYEN_DESSIN);
    // les signes : « Demo 2 », la croix sur 2. La première rangée ; les autres sont celles du jeu
    demarrer(); attendre(92); snprintf(P.nom, sizeof P.nom, "Demo 2"); page_projet_(SECTION_PROJET); toucher(W_BOUTON, B_SUITE); toucher(W_BOUTON, B_RENOMMER); attendre(2);
    toucher(W_TOUCHE, 30); for (int i = 0; i < 3; i++) touche(KEY_UP); attendre(3); regard("clavier-signes");
    compare("clavier-signes-haut-du-bas", "clavier-signes", BAS, 0, 0, 256, 82, MOYEN_INTERFACE); compare("clavier-signes-rang2", "clavier-signes", BAS, 0, 82, 100, 26, MOYEN_INTERFACE);
    // la clé d'un réseau, pour ses touches : le jeu n'a que le clavier d'un nom, « Tako2 » ; son titre et « OK » à part
    demarrer(); attendre(92); snprintf(P.nom, sizeof P.nom, "Tako2"); page_projet_(SECTION_PROJET); toucher(W_BOUTON, B_SUITE); toucher(W_BOUTON, B_RENOMMER); attendre(2);
    touche(KEY_DOWN); touche(KEY_DOWN); attendre(3); regard("clavier-cle"); compare("clavier-cle-bas", "clavier-cle", BAS, BAS_PAGE, MOYEN_INTERFACE);
    // une scène : « Chorus », la croix sur q
    demarrer(); attendre(92); snprintf(P.scenes[0].nom, sizeof P.scenes[0].nom, "Chorus"); touche(KEY_R); toucher(W_ONGLET, PAGE_SCENES - PAGE_JOUER); toucher(W_BOUTON, B_RENOMMER_SCENE); attendre(3);
    touche(KEY_DOWN); attendre(3); regard("clavier-scene"); compare("clavier-scene-bas", "clavier-scene", BAS, 0, 0, 256, 162, MOYEN_INTERFACE);
    compare("clavier-scene-haut", "clavier-scene", HAUT, 0, 80, 256, 64, MOYEN_DESSIN);
    // chercher un son : « BR »
    demarrer(); attendre(92); toucher(W_ONGLET, PAGE_SON); toucher(W_BOUTON, B_SONS); toucher(W_BOUTON, B_BIBLIO + 17); attendre(3);
    toucher(W_TOUCHE, 25); toucher(W_TOUCHE, 20); toucher(W_TOUCHE, 3); toucher(W_TOUCHE, 20); touche(KEY_UP); touche(KEY_UP); for (int i = 0; i < 3; i++) touche(KEY_RIGHT);
    attendre(3); regard("clavier-cherche"); compare("clavier-cherche-bas", "clavier-cherche", BAS, BAS_PAGE, MOYEN_INTERFACE);
}

static void projet_contre(void)
{
    // une carte vide, le projet jamais enregistré
    demarrer(); attendre(92); page_projet_(SECTION_PROJET); regard("vide");
    compare("reglages-projet-bas", "reglages-projet", BAS, BAS_PAGE, MOYEN_INTERFACE);
    compare("reglages-projet-haut", "reglages-projet", HAUT, 0, 17, 256, 100, MOYEN_DESSIN); compare("reglages-projet-bande", "reglages-projet", HAUT, 0, 145, 256, 30, MOYEN_INTERFACE);

    // la liste : six projets, le premier ouvert
    demarrer(); attendre(92); six_projets(); page_projet_(SECTION_PROJET); toucher(W_PROJET, 2); attendre(3); regard("liste-night-bus");
    compare("projet-liste-nom", "projet-liste", HAUT, 0, 17, 256, 40, MOYEN_DESSIN);
    toucher(W_PROJET, 1); attendre(3); regard("liste");
    compare("projet-liste-entete", "projet-liste", BAS, 0, 26, 256, 34, MOYEN_INTERFACE); compare("projet-liste-ouvert", "projet-liste", BAS, 0, 61, 222, 23, MOYEN_INTERFACE);
    compare("projet-liste-cadre", "projet-liste", BAS, 0, 84, 8, 23, MOYEN_INTERFACE); compare("projet-liste-fleches", "projet-liste", BAS, 222, 60, 34, 70, MOYEN_INTERFACE);
    compare("projet-liste-actions", "projet-liste", BAS, 0, 130, 256, 32, MOYEN_INTERFACE);
    // l'autre rangée d'actions
    // (IMPORT n'est pas dans la maquette : S652. La même rangée, dessinée par ses outils avec lui : references-projet.mjs)
    toucher(W_BOUTON, B_SUITE); attendre(3); regard("suite");
    controles++; if (!conforme("projet-suite-actions", &ecran_image[BAS][0][0], accent_hote, "reference/projet-suite-import.png", 0, 132, 216, 28, MOYEN_INTERFACE)) echecs++;
    toucher(W_BOUTON, B_SUITE); toucher(W_BOUTON, B_LISTE_BAS); attendre(3); regard("liste-descendue");

    // vers le Mac : on le cherche, puis le morceau part
    demarrer(); attendre(92); static uint8_t gros[90000]; faux_son("nappe", gros, sizeof gros); P.horloge = P.envoi_horloge = 0;
    C.wifi = 2; snprintf(C.ssid, sizeof C.ssid, "Studio-DS"); page_projet_(SECTION_PROJET); faux_atelier(FAUX_ATELIER_ABSENT); toucher(W_BOUTON, B_AU_MAC);
    int pc = 0; for (int i = 0; i < 900 && atelier_etat(&pc) != ATELIER_CHERCHE; i++) image(0, false, 0, 0);
    attendre(4); verifier(atelier_occupe(), "l'envoi ne commence pas"); regard("cherche-mac");
    compare("projet-cherche-mac", "projet-cherche-mac", BAS, 0, 131, 190, 31, MOYEN_INTERFACE); compare("projet-cherche-mac-disques", "projet-cherche-mac", HAUT, 0, 17, 256, 100, MOYEN_DESSIN);
    toucher(W_BOUTON, B_AU_MAC_ARRETER); attendre(3); verifier(!atelier_occupe(), "STOP n'arrête pas");
    faux_atelier(FAUX_ATELIER_LA); snprintf(P.samples[2], sizeof P.samples[2], "nappe"); toucher(W_BOUTON, B_AU_MAC);
    for (int i = 0; i < 1200 && atelier_occupe() && !(atelier_etat(&pc) == ATELIER_ENVOIE && pc >= 69); i++) image(0, false, 0, 0);
    zones_oublier(BAS); zones_oublier(HAUT); ui_dessiner(HAUT); ui_dessiner(BAS); verifier(atelier_etat(&pc) == ATELIER_ENVOIE && pc >= 69 && pc < 75, "l'envoi à 69"); ecrans("projet", "vers-mac");
    compare("projet-vers-mac", "projet-vers-mac", BAS, 0, 131, 256, 31, MOYEN_INTERFACE);
    toucher(W_BOUTON, B_AU_MAC_ARRETER); attendre(3); faux_atelier(FAUX_ATELIER_ABSENT);

    // un morceau vient du Mac (S652) : on l'attend, puis il arrive, la bouteille revenue de l'horizon
    demarrer(); attendre(92); P.horloge = P.envoi_horloge = 0; C.wifi = 2; snprintf(C.ssid, sizeof C.ssid, "Studio-DS"); page_projet_(SECTION_PROJET);
    toucher(W_BOUTON, B_SUITE); toucher(W_BOUTON, B_DU_MAC); for (int i = 0; i < 900 && atelier_etat(&pc) != ATELIER_ATTEND; i++) image(0, false, 0, 0);
    attendre(4); verifier(atelier_recoit(), "la réception ne commence pas"); regard("attend-mac"); toucher(W_BOUTON, B_AU_MAC_ARRETER); attendre(3); verifier(!atelier_occupe(), "STOP n'arrête pas la réception");
    { static projet_t q; q = P; snprintf(q.nom, sizeof q.nom, "Night Bus"); faux_atelier(FAUX_ATELIER_ENVOIE); snprintf(q.samples[2], sizeof q.samples[2], "nappe"); faux_atelier_a(&q, "nappe", gros, sizeof gros); }
    toucher(W_BOUTON, B_SUITE); toucher(W_BOUTON, B_DU_MAC); for (int i = 0; i < 1200 && atelier_occupe() && !(atelier_etat(&pc) == ATELIER_ARRIVE && pc >= 69); i++) image(0, false, 0, 0);
    zones_oublier(BAS); zones_oublier(HAUT); ui_dessiner(HAUT); ui_dessiner(BAS); verifier(atelier_etat(&pc) == ATELIER_ARRIVE && pc >= 69, "l'arrivée à 69"); ecrans("projet", "du-mac");
    toucher(W_BOUTON, B_AU_MAC_ARRETER); attendre(3); faux_atelier(FAUX_ATELIER_ABSENT);

    // ce que la maquette n'a pas
    demarrer(); attendre(92); faux_carte(false); page_projet_(SECTION_PROJET); regard("sans-carte");
    demarrer(); attendre(92); snprintf(P.nom, sizeof P.nom, "Étude très longue là"); page_projet_(SECTION_PROJET); regard("nom-long-neuf");
    toucher(W_BOUTON, B_ENREG_SOUS); attendre(3); regard("clavier-nom-long"); toucher(W_BOUTON, B_CLAVIER_OK); attendre(200); page_projet_(SECTION_PROJET); toucher(W_PROJET, 0); attendre(3); regard("nom-long");
    demarrer(); attendre(92); enregistre_projet("WWWWWWWWWWWWWWWWWWWWWWW", true); enregistre_projet("Été à Çà", false);
    { static projet_t q; char f[FICHIER_MAX]; q = P; memset(&q, 0x55, sizeof q.magie); stockage_enregistrer("", &q, f); }      // un projet illisible : la liste le saute
    page_projet_(SECTION_PROJET); toucher(W_PROJET, 0); attendre(3); regard("accents");
}

static void ecran_contre(void)
{
    demarrer(); attendre(92); page_projet_(SECTION_ECRAN); regard("ecran");
    compare("reglages-ecran-bas", "reglages-ecran", BAS, BAS_PAGE, MOYEN_INTERFACE); compare("reglages-ecran-haut", "reglages-ecran", HAUT, 0, 17, 256, 82, MOYEN_DESSIN);      // (plus bas, le tracé et la pieuvre ont l'heure de la maquette)
    toucher(W_COULEUR, 2); attendre(3); regard("ecran-menthe"); touche(KEY_DOWN); attendre(3); regard("ecran-ambre"); toucher(W_COULEUR, 0);
    faux_maj(MAJ_NOUVELLE, 215, 218); attendre(3); regard("ecran-app"); faux_maj(MAJ_ABSENTE, 0, 0); attendre(3);
}

static void essai_projet(void)
{
    projet_contre(); ecran_contre(); clavier_contre();
}
