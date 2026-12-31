// Son : la vue des sons, le piano, contre la maquette. Fiche P22. Inclus par commun.c, dont il prend les outils ; seul : ./commun sons
//
// Les écarts, dits dans la note de la fiche : les familles du jeu n'ont pas dix sons chacune (le ciel n'a pas le même nombre d'étoiles
// que la maquette : il est comparé à part, planche_sons) ; la carte se range par nom (les états de la carte sont pris triés par date,
// écrits du dernier au premier, pour que les noms tombent à la place de ceux de la maquette : le mot du tri n'est pas comparé) ; le
// jeu ne lit pas le type d'un son sans sample (STRING n'a pas son PLUCK) ; un son retouché dit CUSTOM, la maquette garde son nom ; le
// type d'un sample reste à côté d'un nom long, qui rapetisse (KICK 808 LAZ KIT, WHITE NIGHT LOOP), la maquette l'efface.

#include "../../source/coeur/fichier_son.h"

int ui_essai_sons(void);

// Les boutons de la vue (lot_sons.h) : le tri, la recherche, le panneau, l'étoile et le ••• d'une case.
#define SB(n) (B_BIBLIO + 16 + (n))
enum { SB_TRI = 0, SB_CHERCHER = 1, SB_RETOUR = 4, SB_FAVORI, SB_ETIQUETTE, SB_RENOMMER, SB_DUPLIQUER, SB_SUPPRIMER };
#define SB_PLUS(i) (B_BIBLIO + 8 + (i))

static uint8_t sons_octets[20000];
static uint32_t sons_n;
static bool sons_ecrire(void *ctx, const void *octets, uint32_t n) { (void)ctx; memcpy(sons_octets + sons_n, octets, n); sons_n += n; return true; }

// Un son du Lab sur la fausse carte : un sample (une zone, d'une prise inventée) ou des réglages seuls ; son type (FSON_TYPE_…), −1 : aucun.
static void son_sur_carte(const char *nom, bool sample, int type)
{
    static int16_t ech[4000];
    for (int i = 0; i < 4000; i++) ech[i] = (int16_t)(i * 331 % 20000 - 10000);
    const fson_sample_t s = { .frequence = FSON_FREQ_BASSE, .canaux = 1, .nb_zones = 1, .zones = { { .racine = 60, .derniere = 127, .tete = 4000 } } };
    fson_son_t f = { .nom = nom, .patch = &PREREGLAGES[0].patch, .sample = sample ? &s : NULL, .zones = { sample ? ech : NULL } };
    sons_n = 0;
    verifier(fson_ecrire(&f, sons_ecrire, NULL) == FSON_OK, nom);
    if (type >= 0)
    {   // « TYPE » entre l'en-tête et la suite, comme le Lab le pose
        uint8_t *t = sons_octets, *m = t + FSON_ENTETE;
        memmove(m + 20, m, sons_n - FSON_ENTETE); memset(m, 0, 20); memcpy(m, "TYPE\1", 5); m[12] = (uint8_t)type; sons_n += 20;
        const uint32_t c1 = fson_crc(0, m, 8), c2 = fson_crc(0, m + 12, 4); memcpy(m + 8, &c1, 4); memcpy(m + 16, &c2, 4); memcpy(t + 8, &sons_n, 4);
        const uint32_t c = fson_crc(0, t, 60); memcpy(t + 60, &c, 4);
    }
    char fichier[FICHIER_MAX];
    projet_fichier_de(nom, fichier);
    faux_son(fichier, sons_octets, sons_n);
}

// La carte de la maquette (CARTE, morceau.js), du dernier au premier : par date, le plus récent devant, comme dans sa liste.
static void carte_maquette(void)
{
    faux_carte(true);
    son_sur_carte("String", false, -1);
    son_sur_carte("Soft glass", false, -1);
    son_sur_carte("Drone", true, FSON_TYPE_CLOUD);
    son_sur_carte("White night", true, FSON_TYPE_LOOP);
    son_sur_carte("Long ah", true, FSON_TYPE_TALK);
    son_sur_carte("Wide mist", false, -1);
    son_sur_carte("Kick 808 Laz", true, FSON_TYPE_KIT);
    son_sur_carte("Aurora", true, FSON_TYPE_NOTE);
    verifier(stockage_son_marquer("aurora", 1, ""), "aurora en favori");
}

// La vue des sons ouverte à sa page `page`.
static void liste_des_sons(int page)
{
    toucher(W_ONGLET, 2);
    toucher(W_BOUTON, B_SONS);
    for (int i = 0; i < 40 && ui_essai_sons() != page; i++)
        toucher(W_BOUTON, B_PRE_SUIV);
    attendre(4);
}

static void sons_regard(const char *quoi)
{   // l'écran redessiné d'un coup, et sa capture : captures/sons-<quoi>.png
    char t[64];
    snprintf(t, sizeof t, "sons, %s", quoi);
    cadres(t);
    ecrans("sons", quoi);
}

#define SONS_BAS_HAUT(e) compare(e "-rail", e, BAS, 0, 0, 256, 26, MOYEN_INTERFACE), compare(e "-onglets", e, BAS, 0, 162, 256, 30, MOYEN_INTERFACE)
// (à gauche du pied, les voix qui sonnent : celles de la maquette ne sont pas les nôtres)
#define SONS_PIED(e) compare(e "-etat", e, HAUT, 0, 0, 256, 17, MOYEN_INTERFACE), compare(e "-pied", e, HAUT, 140, 178, 116, 14, MOYEN_INTERFACE)

// Une page de la carte, triée par date : la ligne (sans le mot du tri) et les cases.
static void compare_carte(const char *e)
{
    char t[64];
    snprintf(t, sizeof t, "%s-ligne", e);
    compare(t, e, BAS, 0, 26, 160, 27, MOYEN_INTERFACE);
    snprintf(t, sizeof t, "%s-loupe", e);
    compare(t, e, BAS, 192, 26, 64, 27, MOYEN_INTERFACE);
    snprintf(t, sizeof t, "%s-cases", e);
    compare(t, e, BAS, 0, 53, 128, 52, MOYEN_INTERFACE);        // (dessous, WHITE NIGHT : son type aussi)
    snprintf(t, sizeof t, "%s-cases-bas-gauche", e);
    compare(t, e, BAS, 0, 132, 128, 28, MOYEN_INTERFACE);
    snprintf(t, sizeof t, "%s-cases-droite", e);
    compare(t, e, BAS, 128, 79, 128, 53, MOYEN_INTERFACE);      // (sous KICK 808 LAZ : son type)
    snprintf(t, sizeof t, "%s-cases-bas", e);
    compare(t, e, BAS, 128, 132, 76, 28, MOYEN_INTERFACE);      // (à droite de STRING : son type)
}

static void essai_sons(void)
{
    stockage_vivant = true;     // la vue relit la carte à chaque ouverture, comme sur l'iPhone : les essais la remplissent après coup
    // La liste des préréglages : la piste Accords, SUPER SAW écouté
    demarrer(); attendre(92); son_maquette(0); liste_des_sons(0); toucher(W_PREREGLAGE, 3); attendre(300);
    sons_regard("liste");
    SONS_BAS_HAUT("son-liste"); SONS_PIED("son-liste");
    compare("son-liste-ligne", "son-liste", BAS, 0, 26, 256, 27, MOYEN_INTERFACE);
    compare("son-liste-cases", "son-liste", BAS, 0, 53, 256, 107, MOYEN_INTERFACE);
    compare("son-liste-bande", "son-liste", HAUT, 0, 143, 256, 34, MOYEN_INTERFACE);

    // Une famille qui déborde sur deux pages ; la recherche sans résultat
    toucher(W_BOUTON, B_PRE_SUIV); attendre(200); sons_regard("liste-suite");
    toucher(W_BOUTON, SB(SB_CHERCHER));
    for (int i = 0; i < 3; i++) toucher(W_TOUCHE, 1);        // « zzz »
    toucher(W_BOUTON, B_CLAVIER_OK); attendre(4); sons_regard("rien-trouve");

    // Le piano : la note tenue
    demarrer(); attendre(92); son_maquette(0); toucher(W_ONGLET, 2); toucher(W_GROUPE, GROUPE_PIANO); attendre(200);
    for (int i = 0; i < 40; i++) image(0, true, 8 + 16 + 8, 150);      // (la note tient : le coup de tête est passé)
    sons_regard("piano");
    SONS_BAS_HAUT("son-piano"); SONS_PIED("son-piano");
    compare("son-piano-octave", "son-piano", BAS, 0, 77, 256, 27, MOYEN_INTERFACE);
    compare("son-piano-clavier", "son-piano", BAS, 0, 102, 256, 60, MOYEN_INTERFACE);
    // (la pieuvre se balance avec le morceau : son dessin est essayé à part, planche_sons ; ici le nom de la piste, le clavier, la bande)
    compare("son-piano-piste", "son-piano", HAUT, 0, 17, 150, 40, MOYEN_DESSIN);
    compare("son-piano-touches", "son-piano", HAUT, 0, 108, 256, 67, MOYEN_DESSIN);
    image(0, false, 0, 0); attendre(200); sons_regard("piano-apres");       // la main attend au-dessus de la dernière note

    // La carte, AURORA écouté : son étoile et son •••
    demarrer(); attendre(92); son_maquette(0); carte_maquette(); liste_des_sons(20); toucher(W_BOUTON, SB(SB_TRI)); toucher(W_PREREGLAGE, 0); attendre(300);
    sons_regard("carte");
    SONS_BAS_HAUT("son-carte"); SONS_PIED("son-carte");
    compare_carte("son-carte");
    compare("son-carte-bande", "son-carte", HAUT, 0, 143, 256, 34, MOYEN_INTERFACE);

    // Ranger : le panneau d'AURORA, étiqueté PAD
    demarrer(); attendre(92); carte_maquette(); verifier(stockage_son_marquer("aurora", 1, "Voice"), "aurora étiqueté"); liste_des_sons(20);
    toucher(W_BOUTON, SB(SB_TRI)); toucher(W_PREREGLAGE, 0); toucher(W_BOUTON, SB_PLUS(0)); toucher(W_BOUTON, SB(SB_ETIQUETTE)); attendre(300);
    sons_regard("range");
    SONS_BAS_HAUT("son-range"); SONS_PIED("son-range");
    compare_carte("son-range");

    // Supprimer SOFT GLASS : la question, en ambre
    demarrer(); attendre(92); carte_maquette(); liste_des_sons(20); toucher(W_BOUTON, SB(SB_TRI)); toucher(W_PREREGLAGE, 6); attendre(200);
    toucher(W_BOUTON, SB_PLUS(6)); attendre(200); toucher(W_BOUTON, SB(SB_SUPPRIMER)); attendre(4);
    sons_regard("supprime");
    SONS_BAS_HAUT("son-supprime"); SONS_PIED("son-supprime");
    compare_carte("son-supprime");

    // La carte sans un son, puis pas de carte
    demarrer(); attendre(92); son_maquette(0); faux_carte(true); liste_des_sons(20); attendre(200);
    sons_regard("carte-vide");
    SONS_BAS_HAUT("son-carte-vide"); SONS_PIED("son-carte-vide");
    compare("son-carte-vide-bas", "son-carte-vide", BAS, 0, 26, 212, 136, MOYEN_INTERFACE);   // (à droite, la croix : on y est venu par la flèche)
    compare("son-carte-vide-haut", "son-carte-vide", HAUT, 0, 17, 256, 160, MOYEN_DESSIN);
    demarrer(); attendre(92); son_maquette(0); faux_carte(false); liste_des_sons(20); attendre(200);
    sons_regard("carte-absente");
    compare("son-carte-absente-bas", "son-carte-absente", BAS, 0, 26, 212, 136, MOYEN_INTERFACE);
    compare("son-carte-absente-haut", "son-carte-absente", HAUT, 0, 17, 256, 160, MOYEN_DESSIN);

    // La recherche au clavier : le ciel
    demarrer(); attendre(92); liste_des_sons(0); toucher(W_BOUTON, SB(SB_CHERCHER)); toucher(W_TOUCHE, 25); toucher(W_TOUCHE, 3); attendre(4);
    sons_regard("clavier-cherche");
    compare("clavier-cherche-haut", "clavier-cherche", HAUT, 0, 17, 256, 127, MOYEN_DESSIN);

    // Un nom long et accentué, un son qui ne se lit plus, un sample de quatre zones : la carte, puis leur panneau
    demarrer(); attendre(92); faux_carte(true);
    son_sur_carte("Élégie des très grands bois", true, FSON_TYPE_LOOP);
    son_sur_carte("Ça déjà l'été", false, -1);
    son_sur_carte("Abîmé", true, FSON_TYPE_TAPE);
    {   // son en-tête va bien, pas ses échantillons
        char f[FICHIER_MAX]; projet_fichier_de("Abîmé", f); son_ouvert_t o; static uint8_t t[20000];
        verifier(stockage_son_ouvrir(f, &o) && o.octets <= sizeof t, "abîmé à relire"); stockage_son_lire(&o, 0, t, o.octets); stockage_son_fermer(&o);
        t[o.octets - 100] ^= 4; stockage_son_supprimer(f); faux_son(f, t, o.octets);
    }
    son_sur_carte("Zéro", true, -1);
    liste_des_sons(20); attendre(4); sons_regard("carte-noms");
    toucher(W_PREREGLAGE, 0); attendre(200); sons_regard("carte-ecoute");
    toucher(W_BOUTON, SB_PLUS(0)); attendre(4); sons_regard("carte-panneau-long");
    toucher(W_BOUTON, SB(SB_RETOUR)); toucher(W_PREREGLAGE, 0); toucher(W_PREREGLAGE, 0); attendre(4); sons_regard("carte-illisible");   // donné : refusé
    // La vue des sons d'un fût : le ciel aussi (la maquette ne la dessine pas)
    demarrer(); attendre(92); carte_maquette(); toucher(W_ONGLET, 2); toucher(W_PISTE, 4); toucher(W_BOUTON, B_FUT_SAMPLE); attendre(4);
    verifier(ui_essai_sons() >= 0, "le fût en sample ouvre sa vue des sons"); sons_regard("fut-vue");
    toucher(W_PREREGLAGE, 1); attendre(100); sons_regard("fut-ecoute");
    toucher(W_PREREGLAGE, 1); attendre(100); sons_regard("fut-donne");
    stockage_vivant = false;
}
