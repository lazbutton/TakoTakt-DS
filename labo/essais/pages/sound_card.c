// TakoTakt Lab : l'essai de la page sound_card (fiches L18 et E26), sur la
// fausse DS.
//
// Planches : Sound-Card, Sound-Delete, Sound-No-Card. Chaque geste au stylet et
// aux touches, sur la carte des planches (build/carte/).

#include <sys/stat.h>
#include <utime.h>

#include "banc.h"
#include "ds/carte.h"
#include "faux_carte.h"
#include "faux_ds.h"
#include "modele/historique.h"
#include "moteur/rendu_sample.h"
#include "ui/clavier.h"

const char *portrait_texte(int k);

// Ceux de la page.
enum
{
    B_SUPPRIMER = 1, B_RENOMMER, B_CHARGER, B_REGARDER, B_ETIQUETER, B_CHERCHER, B_TRIER,
    B_ETOILE = 10, B_ANNULER_ETIQ = 20, B_ETIQ = 30,
};
enum { ETIQ_KICK = 1, ETIQ_SNARE, ETIQ_HAT, ETIQ_PERC };
enum { B_CLAVIER_ANNULER_ = 0xE00, B_CLAVIER_OK_ = 0xE01, B_NON = 0xF00, B_OUI = 0xF01 };

static void usine(const char *nom)
{
    for (int i = 0; i < NB_PREREGLAGES; i++)
        if (!strcmp(PREREGLAGES[i].nom, nom))
        {
            son_t s;
            son_usine(&s, i);
            son_charger(&s, "essai");
            return;
        }
    VERIFIER(0, "pas de préréglage %s", nom);
}

static void enregistrer(const char *nom)
{
    son_nommer(nom);
    char fichier[FICHIER_MAX];
    VERIFIER(carte_enregistrer(son(), fichier), "%s pas enregistré", nom);
}

// Un sample de tant de zones (rang dans ZONES), tête et boucle (rangs aussi).
static void sample(const char *de, const char *nom, int zones, int tete, int boucle)
{
    usine(de);
    son_regler(R_SPACE_ON, 1);
    son_regler(R_EXPORT_ZONES, zones);
    son_regler(R_EXPORT_HEAD, tete);
    son_regler(R_EXPORT_LOOP, boucle);
    son_nommer(nom);
    VERIFIER(rendu_commencer(son()), "%s : le rendu ne part pas", nom);
    for (int i = 0; i < 3000 && rendu()->etat == RENDU_EN_COURS; i++)
        rendu_avancer();
    enregistrer(nom);
    rendu_oublier();
}

// La carte des planches.
static void remplir(void)
{
    sample("Pad chaud", "Aurora", 3, 1, 2);     // 4 zones, 1 s et 4 s : 654 K
    usine("Brume");
    enregistrer("Brume large");
    sample("Aube", "Nuit blanche", 2, 2, 1);    // 3 zones, 2 s et 2 s : 393 K
    usine("Verre");
    enregistrer("Verre doux");
}

static int nb_sons(void)
{
    static fiche_son_t l[16];
    return carte_lister(l, 16);
}

static void ouvrir_page(void)
{
    usine("Pad chaud");
    banc_ouvrir("sound_new");
    banc_ouvrir("sound_card");
}

// Charger par-dessus des changements : la question de sound_perdre (L15), si
// elle vient. Y répondre DROP, le « non » de la feuille (0xF00, pages.c) : A y
// dirait SAVE FIRST, qui ouvre l'enregistrement au lieu de charger.
static void confirmer_si_demande(void)
{
    if (feuille_ouverte())
        banc_toucher(CIBLE_BOUTON, 0xF00);
    banc_attendre(2);
}

static void sans_carte(void)
{
    banc_titre("sound_card : sans carte, LOOK AGAIN au stylet et A");
    faux_carte_vider();
    banc_demarrer();
    faux_carte(false);
    carte_regarder();
    ouvrir_page();
    VERIFIER(!carte_prete() && banc_presente(CIBLE_BOUTON, B_REGARDER), "pas de LOOK AGAIN");
    VERIFIER(!banc_presente(CIBLE_BOUTON, B_CHARGER), "LOAD sans carte");
    banc_capture("Sound-No-Card");
    banc_toucher(CIBLE_BOUTON, B_REGARDER);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_REGARDER), "la carte absente revenue");
    faux_carte(true);
    banc_toucher(CIBLE_BOUTON, B_REGARDER);
    VERIFIER(carte_prete() && !banc_presente(CIBLE_BOUTON, B_REGARDER), "LOOK AGAIN au stylet");
    // Vide : rien à faire, A ne fait rien.
    VERIFIER(!banc_presente(CIBLE_BOUTON, B_CHARGER) && !banc_presente(CIBLE_LIGNE, 0), "la carte vide");
    banc_touche(KEY_A);
    VERIFIER(!feuille_ouverte() && !clavier_ouvert(), "A sur la carte vide");

    faux_carte(false);
    carte_regarder();
    ouvrir_page();
    faux_carte(true);
    banc_touche(KEY_A);
    VERIFIER(carte_prete(), "A regarde de nouveau");
    // « touch CARD again », dit la page : son onglet regarde aussi.
    faux_carte(false);
    carte_regarder();
    ouvrir_page();
    banc_toucher(CIBLE_RAIL, 1);
    VERIFIER(!carte_prete(), "toujours pas de carte");
    faux_carte(true);
    banc_toucher(CIBLE_RAIL, 1);
    VERIFIER(carte_prete() && !banc_presente(CIBLE_BOUTON, B_REGARDER), "CARD touché de nouveau");
}

static void liste(void)
{
    banc_titre("sound_card : la liste, au stylet et à la croix");
    faux_carte_vider();
    banc_demarrer();
    remplir();
    ouvrir_page();
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && banc_presente(CIBLE_LIGNE, 3), "quatre lignes");
    banc_toucher(CIBLE_LIGNE, 1);
    VERIFIER(!strcmp(portrait_texte(0), "PADS · CARD"), "titre « %s »", portrait_texte(0));
    VERIFIER(!strcmp(portrait_texte(1), "Patch, 40 settings"), "FORM « %s »", portrait_texte(1));
    VERIFIER(!strcmp(portrait_texte(2), "Brume"), "FROM « %s »", portrait_texte(2));
    VERIFIER(!strcmp(portrait_texte(3), "From the Lab"), "SAVED « %s »", portrait_texte(3));
    banc_capture("Sound-Card");

    banc_toucher(CIBLE_LIGNE, 2);
    VERIFIER(!strcmp(portrait_texte(1), "Sample, 3 zones") && !strcmp(portrait_texte(2), "Aube"), "Nuit blanche « %s »",
             portrait_texte(1));
    banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(portrait_texte(2), "Verre"), "↓ : « %s »", portrait_texte(2));
    banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(portrait_texte(2), "Verre"), "↓ au bout");
    banc_touche(KEY_UP);
    banc_touche(KEY_UP);
    VERIFIER(!strcmp(portrait_texte(2), "Brume"), "↑ ↑ : « %s »", portrait_texte(2));
}

static void charger(void)
{
    banc_titre("sound_card : LOAD au stylet et avec A ; un patch, un sample rouverts avec leur recette");
    faux_carte_vider();
    banc_demarrer();
    remplir();
    ouvrir_page();
    // Un rendu fini d'un autre son : LOAD l'oublie.
    son_regler(R_SPACE_ON, 1);
    VERIFIER(rendu_commencer(son()), "le rendu ne part pas");
    for (int i = 0; i < 3000 && rendu()->etat == RENDU_EN_COURS; i++)
        rendu_avancer();
    VERIFIER(rendu()->etat == RENDU_FINI, "rendu : état %d", rendu()->etat);
    banc_toucher(CIBLE_LIGNE, 2);
    banc_toucher(CIBLE_BOUTON, B_CHARGER);
    confirmer_si_demande();
    VERIFIER(!strcmp(son()->nom, "Nuit blanche"), "chargé « %s »", son()->nom);
    VERIFIER(son()->lab[R_SPACE_ON - NB_PARAMS] == 1 && son()->lab[R_EXPORT_ZONES - NB_PARAMS] == 2
                 && son_forme(son()) == FORME_SAMPLE,
             "la recette du sample");
    VERIFIER(!son_modifie(), "EDITED après LOAD");
    VERIFIER(rendu()->etat != RENDU_FINI, "un rendu d'avant reste");

    // Quittée pendant « Loading… » : rien ne se charge, ni là, ni au retour.
    usine("Verre");
    banc_toucher(CIBLE_LIGNE, 2);
    banc_tenir(KEY_A, 1);
    banc_ouvrir("sound_new");
    banc_ouvrir("sound_card");
    banc_attendre(4);
    VERIFIER(!strcmp(son()->nom, "Verre") && banc_presente(CIBLE_LIGNE, 0), "chargé après coup : %s", son()->nom);

    banc_toucher(CIBLE_LIGNE, 1);
    banc_touche(KEY_A);
    confirmer_si_demande();
    VERIFIER(!strcmp(son()->nom, "Brume large") && son_forme(son()) == FORME_PATCH, "A charge « %s »", son()->nom);
    VERIFIER(!strcmp(historique_son_depart()->nom, "Brume large"), "l'historique repart");
}

static void supprimer(void)
{
    banc_titre("sound_card : DELETE demande, au stylet et à la croix");
    faux_carte_vider();
    banc_demarrer();
    remplir();
    ouvrir_page();
    banc_toucher(CIBLE_LIGNE, 2);
    banc_toucher(CIBLE_BOUTON, B_SUPPRIMER);
    VERIFIER(feuille_ouverte(), "pas de question");
    VERIFIER(!strcmp(portrait_texte(1), "Sample, 3 zones") && !strcmp(portrait_texte(2), "392 K")
                 && !strcmp(portrait_texte(3), "Aube"),
             "en haut : %s, %s, %s", portrait_texte(1), portrait_texte(2), portrait_texte(3));
    banc_capture("Sound-Delete");
    banc_toucher(CIBLE_BOUTON, B_NON);
    VERIFIER(!feuille_ouverte() && nb_sons() == 4, "CANCEL a supprimé");
    VERIFIER(!strcmp(portrait_texte(3), "From the Lab"), "le haut après CANCEL : « %s »", portrait_texte(3));

    // À la croix : ← ← ← (TAG, RENAME, DELETE), A, puis B.
    banc_touche(KEY_LEFT);
    banc_touche(KEY_LEFT);
    banc_touche(KEY_LEFT);
    banc_touche(KEY_A);
    VERIFIER(feuille_ouverte(), "A sur DELETE");
    banc_touche(KEY_B);
    VERIFIER(!feuille_ouverte() && nb_sons() == 4, "B a supprimé");
    banc_touche(KEY_A);
    banc_touche(KEY_A);
    VERIFIER(nb_sons() == 3 && !carte_existe("nuit_blanche"), "A n'a pas supprimé, %d", nb_sons());
    VERIFIER(banc_presente(CIBLE_LIGNE, 2) && !banc_presente(CIBLE_LIGNE, 3), "la liste relue");

    banc_toucher(CIBLE_BOUTON, B_SUPPRIMER);
    VERIFIER(feuille_ouverte(), "DELETE au stylet");
    banc_toucher(CIBLE_BOUTON, B_OUI);
    VERIFIER(nb_sons() == 2, "DELETE confirmé au stylet : %d", nb_sons());
}

static void effacer_nom(void)
{
    for (int i = 0; i < NOM_MAX && clavier_nom()[0]; i++)
        banc_toucher(CIBLE_TOUCHE, 29);
}

static void renommer(void)
{
    banc_titre("sound_card : RENAME, le clavier à la place de la liste");
    faux_carte_vider();
    banc_demarrer();
    remplir();
    ouvrir_page();
    banc_toucher(CIBLE_LIGNE, 1);
    banc_toucher(CIBLE_BOUTON, B_RENOMMER);
    VERIFIER(clavier_ouvert() && !strcmp(clavier_nom(), "Brume large"), "le clavier « %s »", clavier_nom());
    VERIFIER(!banc_presente(CIBLE_LIGNE, 0) && !banc_presente(CIBLE_BOUTON, B_CHARGER), "la liste sous le clavier");
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_ANNULER_);
    VERIFIER(!clavier_ouvert() && banc_presente(CIBLE_LIGNE, 0) && carte_existe("brume_large"), "CANCEL");

    // Un nom pris : refusé, le clavier reste.
    banc_toucher(CIBLE_BOUTON, B_RENOMMER);
    effacer_nom();
    static const int AURORA[] = { 0, 6, 3, 8, 3, 0 };     // a u r o r a
    for (int i = 0; i < 6; i++)
        banc_toucher(CIBLE_TOUCHE, AURORA[i]);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK_);
    VERIFIER(clavier_ouvert() && carte_existe("brume_large"), "un nom pris accepté");

    // Un nom vide : le bouton est en pointillé, sans cible ; A sur lui ne fait rien.
    effacer_nom();
    VERIFIER(!banc_presente(CIBLE_BOUTON, B_CLAVIER_OK_), "RENAME d'un nom vide");
    banc_touche(KEY_UP);
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    VERIFIER(clavier_ouvert() && carte_existe("brume_large"), "un nom vide");

    // Libre : le son en cours, qui venait de ce fichier, prend le nom.
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_ANNULER_);
    banc_toucher(CIBLE_LIGNE, 1);
    banc_toucher(CIBLE_BOUTON, B_CHARGER);
    confirmer_si_demande();
    banc_toucher(CIBLE_BOUTON, B_RENOMMER);
    effacer_nom();
    static const int BRUME[] = { 25, 3, 6, 19, 2 };       // b r u m e
    for (int i = 0; i < 5; i++)
        banc_toucher(CIBLE_TOUCHE, BRUME[i]);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK_);
    VERIFIER(!clavier_ouvert() && carte_existe("brume") && !carte_existe("brume_2"), "renommé");
    VERIFIER(!carte_existe("brume_large") && !strcmp(son()->nom, "Brume"), "le son en cours « %s »", son()->nom);
    VERIFIER(!strcmp(portrait_texte(2), "Brume"), "choisi : « %s »", portrait_texte(2));

    // À la croix : ← (TAG) ← (RENAME), A ; B referme.
    banc_touche(KEY_LEFT);
    banc_touche(KEY_LEFT);
    banc_touche(KEY_A);
    VERIFIER(clavier_ouvert(), "A sur RENAME");
    banc_touche(KEY_B);
    VERIFIER(!clavier_ouvert(), "B referme");
    // Quitter la page referme le clavier.
    banc_touche(KEY_A);
    banc_ouvrir("sound_new");
    VERIFIER(!clavier_ouvert(), "le clavier reste");
}

static void defiler(void)
{
    banc_titre("sound_card : plus de quatre sons, la liste défile");
    faux_carte_vider();
    banc_demarrer();
    static const char *const NOMS[] = { "Aa", "Bb", "Cc", "Dd", "Ee", "Ff", "Gg" };
    usine("Pad chaud");
    for (int i = 0; i < 7; i++)
        enregistrer(NOMS[i]);
    ouvrir_page();
    static fiche_son_t l[16];
    carte_lister(l, 16);
    for (int i = 0; i < 6; i++)
        banc_touche(KEY_DOWN);
    banc_touche(KEY_A);
    confirmer_si_demande();
    VERIFIER(!strcmp(son()->nom, "Gg"), "↓ jusqu'au bout : « %s »", son()->nom);
    banc_capture("Sound-Card-7");
    // Glisser vers le bas : on remonte en tête ; la première ligne est « Aa ».
    int x, y;
    VERIFIER(kit_centre(CIBLE_LIGNE, 0, &x, &y), "pas de ligne");
    banc_glisser(x, y, x, y + 80);
    banc_toucher(CIBLE_LIGNE, 0);
    banc_toucher(CIBLE_BOUTON, B_CHARGER);
    confirmer_si_demande();
    VERIFIER(!strcmp(son()->nom, "Aa"), "glisser en tête : « %s »", son()->nom);
    // Et vers le haut.
    banc_glisser(x, y + 72, x, y);
    banc_toucher(CIBLE_LIGNE, 3);
    banc_toucher(CIBLE_BOUTON, B_CHARGER);
    confirmer_si_demande();
    VERIFIER(!strcmp(son()->nom, "Gg"), "glisser en bas : « %s »", son()->nom);
}

// Ranger (fiche E26)

static const fiche_son_t *fiche_de(const char *fichier)
{
    static fiche_son_t l[16];
    int n = carte_lister(l, 16);
    for (int i = 0; i < n; i++)
        if (!strcmp(l[i].fichier, fichier))
            return &l[i];
    VERIFIER(0, "pas de fiche « %s »", fichier);
    return &l[0];
}

static void chemin(const char *fichier, char ch[160])
{
    snprintf(ch, 160, FAUX_CARTE_RACINE "/takotakt/sons/%s.son", fichier);
}

static long taille(const char *fichier)
{
    char ch[160];
    struct stat st;
    chemin(fichier, ch);
    return stat(ch, &st) == 0 ? (long)st.st_size : -1;
}

static void dater(const char *fichier, long quand)
{
    char ch[160];
    struct utimbuf t = { .actime = quand, .modtime = quand };
    chemin(fichier, ch);
    VERIFIER(utime(ch, &t) == 0, "%s : pas daté", fichier);
}

// Un geste qui écrit : le mot d'abord, puis le fichier, puis la liste.
static void toucher_et_ecrire(int genre, int id)
{
    banc_toucher(genre, id);
    banc_attendre(4);
}

static void favoris(void)
{
    banc_titre("sound_card : l'étoile, les favoris d'abord, au stylet et à la croix");
    faux_carte_vider();
    banc_demarrer();
    remplir();
    ouvrir_page();
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ETOILE) && banc_presente(CIBLE_BOUTON, B_ETOILE + 3), "quatre étoiles");
    long avant = taille("nuit_blanche");
    toucher_et_ecrire(CIBLE_BOUTON, B_ETOILE + 2);
    VERIFIER(fiche_de("nuit_blanche")->favori == 1 && fiche_de("aurora")->favori == 0, "pas favori");
    VERIFIER(taille("nuit_blanche") == avant + FSON_ETIQ_MORCEAU, "un « ETIQ » de plus : %ld, %ld", avant, taille("nuit_blanche"));
    // En tête, et toujours choisi.
    VERIFIER(!strcmp(portrait_texte(2), "Aube"), "Nuit blanche en haut : « %s »", portrait_texte(2));
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(!strcmp(portrait_texte(2), "Aube"), "la première ligne : « %s »", portrait_texte(2));
    banc_capture("Sound-Card-favori");

    // À la croix : LOAD → l'étoile, A ; le son reste choisi à sa place des noms.
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    banc_attendre(4);
    VERIFIER(fiche_de("nuit_blanche")->favori == 0, "l'étoile à la croix");
    VERIFIER(taille("nuit_blanche") == avant + FSON_ETIQ_MORCEAU, "récrit sur place : %ld", taille("nuit_blanche"));
    VERIFIER(!strcmp(portrait_texte(2), "Aube"), "toujours choisi : « %s »", portrait_texte(2));
    // ↑ ↓ gardent l'étoile.
    banc_touche(KEY_UP);
    banc_touche(KEY_A);
    banc_attendre(4);
    VERIFIER(fiche_de("brume_large")->favori == 1, "↑ puis A : l'étoile de la ligne d'avant");

    // Le son de la carte se rouvre et se réenregistre : son étoile reste.
    toucher_et_ecrire(CIBLE_BOUTON, B_ETOILE + 1);
    VERIFIER(fiche_de("aurora")->favori == 1 && fiche_de("brume_large")->favori == 1, "l'étoile de la deuxième ligne");
    faux_carte_vider();
    banc_demarrer();
    remplir();
    VERIFIER(carte_marquer("aurora", 1, "Pad", NULL), "aurora pas marquée");
    sample("Pad chaud", "Aurora", 3, 1, 2);     // réenregistré sous son nom
    VERIFIER(fiche_de("aurora")->favori == 1 && !strcmp(fiche_de("aurora")->etiquette, "Pad"), "un sample réenregistré a perdu");
}

static void etiquettes(void)
{
    banc_titre("sound_card : l'étiquette, au stylet et à la croix");
    faux_carte_vider();
    banc_demarrer();
    remplir();
    ouvrir_page();
    long avant = taille("brume_large");
    banc_toucher(CIBLE_LIGNE, 1);
    banc_toucher(CIBLE_BOUTON, B_ETIQUETER);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ETIQ) && banc_presente(CIBLE_BOUTON, B_ETIQ + 9)
                 && !banc_presente(CIBLE_LIGNE, 0),
             "la liste des étiquettes");
    banc_capture("Sound-Card-tag");
    banc_toucher(CIBLE_BOUTON, B_ANNULER_ETIQ);
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && taille("brume_large") == avant, "CANCEL a écrit");

    banc_toucher(CIBLE_BOUTON, B_ETIQUETER);
    toucher_et_ecrire(CIBLE_BOUTON, B_ETIQ + ETIQ_KICK);
    VERIFIER(!strcmp(fiche_de("brume_large")->etiquette, "Kick") && taille("brume_large") == avant + FSON_ETIQ_MORCEAU,
             "Kick : « %s », %ld", fiche_de("brume_large")->etiquette, taille("brume_large"));
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && !banc_presente(CIBLE_BOUTON, B_ETIQ), "la liste des sons revient");

    // À la croix : ← (TAG), A ; la croix part de Kick, ↓ mène à Hat (deux colonnes), B annule.
    banc_touche(KEY_LEFT);
    banc_touche(KEY_A);
    VERIFIER(banc_presente(CIBLE_BOUTON, B_ETIQ), "A sur TAG");
    banc_touche(KEY_DOWN);
    banc_touche(KEY_B);
    VERIFIER(!strcmp(fiche_de("brume_large")->etiquette, "Kick"), "B a écrit");
    banc_touche(KEY_A);
    banc_touche(KEY_DOWN);
    banc_touche(KEY_A);
    banc_attendre(4);
    VERIFIER(!strcmp(fiche_de("brume_large")->etiquette, "Hat"), "↓ A : « %s »", fiche_de("brume_large")->etiquette);
    VERIFIER(taille("brume_large") == avant + FSON_ETIQ_MORCEAU, "sur place : %ld", taille("brume_large"));
    // Rouvert, réenregistré sous son nom : il garde son étiquette et son étoile.
    VERIFIER(carte_marquer("brume_large", 1, "Hat", NULL), "l'étoile");
    ouvrir_page();
    banc_toucher(CIBLE_LIGNE, 0);       // le favori en tête
    banc_toucher(CIBLE_BOUTON, B_CHARGER);
    confirmer_si_demande();
    VERIFIER(!strcmp(son()->nom, "Brume large"), "chargé « %s »", son()->nom);
    son_regler(P_COUPURE, 40);
    enregistrer("Brume large");
    VERIFIER(fiche_de("brume_large")->favori == 1 && !strcmp(fiche_de("brume_large")->etiquette, "Hat"),
             "réenregistré : %d « %s »", fiche_de("brume_large")->favori, fiche_de("brume_large")->etiquette);
    // None l'ôte.
    ouvrir_page();
    banc_toucher(CIBLE_LIGNE, 0);
    banc_toucher(CIBLE_BOUTON, B_ETIQUETER);
    toucher_et_ecrire(CIBLE_BOUTON, B_ETIQ);
    VERIFIER(!fiche_de("brume_large")->etiquette[0] && fiche_de("brume_large")->favori == 1, "None");
}

static void trier_les_sons(void)
{
    banc_titre("sound_card : BY NAME, BY DATE, les favoris d'abord dans les deux");
    faux_carte_vider();
    banc_demarrer();
    remplir();
    dater("aurora", 1000000000);
    dater("brume_large", 1100000000);
    dater("nuit_blanche", 1300000000);
    dater("verre_doux", 1200000000);
    static fiche_son_t l[16];
    int n = carte_lister(l, 16);
    carte_trier(l, n, true);
    VERIFIER(!strcmp(l[0].fichier, "nuit_blanche") && !strcmp(l[1].fichier, "verre_doux") && !strcmp(l[3].fichier, "aurora"),
             "par date : %s, %s, %s, %s", l[0].fichier, l[1].fichier, l[2].fichier, l[3].fichier);
    l[3].favori = 1;
    carte_trier(l, n, true);
    VERIFIER(!strcmp(l[0].fichier, "aurora"), "le favori d'abord : %s", l[0].fichier);
    carte_trier(l, n, false);
    VERIFIER(!strcmp(l[0].fichier, "aurora") && !strcmp(l[1].fichier, "brume_large") && !strcmp(l[3].fichier, "verre_doux"),
             "par nom : %s, %s, %s, %s", l[0].fichier, l[1].fichier, l[2].fichier, l[3].fichier);

    ouvrir_page();
    banc_toucher(CIBLE_BOUTON, B_TRIER);
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(!strcmp(portrait_texte(2), "Aube"), "BY DATE : « %s » en tête", portrait_texte(2));
    banc_toucher(CIBLE_LIGNE, 1);
    VERIFIER(!strcmp(portrait_texte(2), "Verre"), "BY DATE : « %s » ensuite", portrait_texte(2));
    // Le tri tient d'une arrivée à l'autre ; à la croix : → → → (étoile, SEARCH, tri), A.
    ouvrir_page();
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(!strcmp(portrait_texte(2), "Aube"), "le tri gardé : « %s »", portrait_texte(2));
    for (int i = 0; i < 3; i++)
        banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(!strcmp(portrait_texte(2), "Pad chaud"), "de retour BY NAME : « %s »", portrait_texte(2));
}

static void taper_touches(const int *ids, int n)
{
    for (int i = 0; i < n; i++)
        banc_toucher(CIBLE_TOUCHE, ids[i]);
}

static void chercher_les_sons(void)
{
    banc_titre("sound_card : SEARCH au clavier, sans accents ni casse, par le nom ou l'étiquette");
    faux_carte_vider();
    banc_demarrer();
    remplir();
    usine("Verre");
    enregistrer("Été chaud");
    VERIFIER(carte_marquer("brume_large", 0, "Kick", NULL), "Kick");
    ouvrir_page();
    static const int VER[] = { 24, 2, 3 };
    banc_toucher(CIBLE_BOUTON, B_CHERCHER);
    VERIFIER(clavier_ouvert() && !banc_presente(CIBLE_LIGNE, 0), "le clavier");
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_ANNULER_);
    VERIFIER(!clavier_ouvert() && banc_presente(CIBLE_LIGNE, 3), "CANCEL");
    banc_toucher(CIBLE_BOUTON, B_CHERCHER);
    taper_touches(VER, 3);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK_);
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && !banc_presente(CIBLE_LIGNE, 1) && !strcmp(portrait_texte(2), "Verre"),
             "« ver » : « %s »", portrait_texte(2));
    banc_capture("Sound-Card-search");
    // CLEAR.
    banc_toucher(CIBLE_BOUTON, B_CHERCHER);
    VERIFIER(banc_presente(CIBLE_LIGNE, 3), "CLEAR n'ôte pas la recherche");

    // « ete » trouve « Été chaud » ; « kick » trouve ce qui est étiqueté.
    static const int ETE[] = { 2, 4, 2 };
    banc_toucher(CIBLE_BOUTON, B_CHERCHER);
    taper_touches(ETE, 3);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK_);
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && !banc_presente(CIBLE_LIGNE, 1), "« ete » sans accents");
    banc_toucher(CIBLE_BOUTON, B_CHERCHER);
    static const int KICK[] = { 17, 7, 23, 17 };
    banc_toucher(CIBLE_BOUTON, B_CHERCHER);
    taper_touches(KICK, 4);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK_);
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && !banc_presente(CIBLE_LIGNE, 1), "« kick » par l'étiquette");

    // Rien : ni ligne ni boutons du bas ; A efface la recherche.
    static const int ZZZ[] = { 1, 1, 1 };
    banc_toucher(CIBLE_BOUTON, B_CHERCHER);
    banc_toucher(CIBLE_BOUTON, B_CHERCHER);
    taper_touches(ZZZ, 3);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK_);
    VERIFIER(!banc_presente(CIBLE_LIGNE, 0) && !banc_presente(CIBLE_BOUTON, B_CHARGER), "« zzz » trouve");
    banc_touche(KEY_A);
    VERIFIER(banc_presente(CIBLE_LIGNE, 3), "A n'efface pas la recherche");

    // Quitter la page l'oublie ; la carte, elle, n'a rien changé.
    banc_toucher(CIBLE_BOUTON, B_CHERCHER);
    taper_touches(VER, 3);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK_);
    ouvrir_page();
    VERIFIER(banc_presente(CIBLE_LIGNE, 3), "la recherche reste après avoir quitté la page");
}

// Ce qui fige l'écran s'annonce : beaucoup de sons à lister, un sample à relire.
static void annoncer(void)
{
    banc_titre("sound_card : un mot avant de lire beaucoup de sons, et avant un sample");
    faux_carte_vider();
    banc_demarrer();
    usine("Pad chaud");
    for (int i = 0; i < 12; i++)
    {
        char nom[8];
        snprintf(nom, sizeof(nom), "Son %c", 'A' + i);
        enregistrer(nom);
    }
    sample("Brume", "Zone", 0, 0, 0);
    usine("Pad chaud");
    banc_ouvrir("sound_new");
    banc_touche(KEY_L);
    banc_touche(KEY_L);
    VERIFIER(!strcmp(ui_essai_page(), "sound_card") && !banc_presente(CIBLE_LIGNE, 0) && !banc_presente(CIBLE_BOUTON, B_CHARGER)
             && !strcmp(ui_essai_lecture(1), "Reading"), "treize sons : lus sans prévenir (%s)", ui_essai_lecture(1));
    banc_capture("Sound-Card-reading");
    banc_attendre(2);
    VERIFIER(banc_presente(CIBLE_LIGNE, 3) && !strcmp(ui_essai_lecture(0), "ON THE CARD") && strcmp(ui_essai_lecture(1), "Reading"),
             "puis la liste : %s, %s", ui_essai_lecture(0), ui_essai_lecture(1));
    // Quittée avant : rien ne se lit après coup dans une autre page.
    banc_ouvrir("sound_new");
    page_ouvrir("sound_card");
    banc_touche(KEY_L);
    banc_toucher(CIBLE_LIEU, LIEU_SYNTH);
    banc_attendre(4);
    VERIFIER(ui_essai_lieu() == LIEU_SYNTH && strcmp(ui_essai_lecture(1), "Reading"), "quittée avant la liste : %s", ui_essai_lecture(1));
    banc_ouvrir("sound_card");
    banc_attendre(3);

    // Un patch arrive tout de suite.
    for (int i = 0; i < 12; i++)
        banc_touche(KEY_UP);
    banc_tenir(KEY_A, 1);
    VERIFIER(!strcmp(son()->nom, "Son A"), "un patch attend : %s", son()->nom);
    banc_attendre(2);
    // Un sample : le mot d'abord, le son d'avant toujours là ; puis lui.
    for (int i = 0; i < 12; i++)
        banc_touche(KEY_DOWN);
    banc_tenir(KEY_A, 1);
    VERIFIER(!strcmp(son()->nom, "Son A") && !strcmp(ui_essai_lecture(0), "LOADING") && !strcmp(ui_essai_lecture(1), "Zone")
             && !banc_presente(CIBLE_LIGNE, 0), "un sample : %s, « %s %s »", son()->nom, ui_essai_lecture(0), ui_essai_lecture(1));
    banc_attendre(1);
    banc_capture("Sound-Card-loading");
    banc_attendre(2);
    VERIFIER(!strcmp(son()->nom, "Zone") && banc_presente(CIBLE_LIGNE, 0), "puis chargé : %s", son()->nom);

    // SAVE FIRST ramène ici d'EXPORT : la liste se lit aussi avant de charger.
    usine("Pad chaud");
    son_regler(P_COUPURE, 40);
    banc_touche(KEY_A);
    VERIFIER(feuille_ouverte(), "pas de question");
    banc_touche(KEY_A);
    banc_attendre(2);
    banc_toucher(CIBLE_BOUTON, B_CLAVIER_OK_);
    banc_attendre(3);
    banc_touche(KEY_A);             // CONTINUE
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_page(), "sound_card") && !strcmp(son()->nom, "Zone") && banc_presente(CIBLE_LIGNE, 3),
             "CONTINUE : %s, %s", ui_essai_page(), son()->nom);

    // Le garde-fou ne juge pas la demi-seconde où la carte se lit.
    synthe_garde_fou_passer();
    labo_garde_fou(90, 0, 5, false);
    int voix = synthe_voix_permises();
    static fiche_son_t l[16];
    carte_lister(l, 16);
    labo_garde_fou(2, 0, 90, true);
    VERIFIER(synthe_voix_permises() == voix, "lire la carte ôte des voix : %d, puis %d", voix, synthe_voix_permises());
    labo_garde_fou(2, 0, 90, true);
    VERIFIER(synthe_voix_permises() < voix, "la suivante compte : %d", synthe_voix_permises());
}

static void essai(void)
{
    annoncer();
    sans_carte();
    liste();
    charger();
    supprimer();
    renommer();
    defiler();
    favoris();
    etiquettes();
    trier_les_sons();
    chercher_les_sons();
    faux_carte_vider();
}
ESSAI_PAGE("sound_card", essai)
