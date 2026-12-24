// TakoTakt Lab : l'essai de la page sound_projet (fiche L14), sur la fausse DS.
//
// Planche : Sound-Project. La carte est remplie par une autre fiche (L18) :
// ici, une source à l'essai, dont les projets passent par projet_relire comme
// ceux de la carte (leurs octets, puis relecture).

#include <string.h>

#include "banc.h"
#include "coeur/projet.h"
#include "ui/pages/sound_projet.h"

#define NB_MAX 8

static int nb_projets;
static bool carte_la, illisible;
static projet_t projets[NB_MAX];

static bool prete(void)
{
    return carte_la;
}

static int lister(fiche_projet_lab_t *liste, int max)
{
    int n = nb_projets < max ? nb_projets : max;
    for (int i = 0; i < n; i++)
    {
        snprintf(liste[i].nom, NOM_MAX, "%s", projets[i].nom);
        projet_fichier_de(projets[i].nom, liste[i].fichier);
    }
    return n;
}

static bool lire(const char *fichier, projet_t *p)
{
    for (int i = 0; i < nb_projets; i++)
    {
        char f[FICHIER_MAX];
        projet_fichier_de(projets[i].nom, f);
        if (strcmp(f, fichier))
            continue;
        // Comme la carte : les octets du fichier, relus et validés.
        static uint8_t octets[sizeof(projet_t)];
        memcpy(octets, &projets[i], sizeof(projet_t));
        if (illisible)
            octets[0] = 0;
        return projet_relire(octets, sizeof(octets), p) != 0;
    }
    return false;
}

static int comptes;     // ceux que la carte dit avoir (0 : ceux d'ici)
static int compter(void)
{
    return comptes ? comptes : nb_projets;
}
static const source_projets_t SOURCE = { prete, lister, lire, compter };

static void patch_usine(projet_t *p, int t, const char *nom)
{
    p->pistes[t].patch = PREREGLAGES[prereglage_nomme(nom)].patch;
}

// La planche : FINAL, ses quatre pistes.
static void preparer(int n)
{
    static const char *const NOMS[NB_MAX] = { "Final", "Démo", "Idée", "Nuit", "Été 2", "Live", "Brouillon", "Zoo" };
    carte_la = true;
    illisible = false;
    nb_projets = n;
    for (int i = 0; i < n; i++)
    {
        projet_vide(&projets[i]);
        snprintf(projets[i].nom, NOM_MAX, "%s", NOMS[i]);
        patch_usine(&projets[i], 0, "Pad chaud");
        patch_usine(&projets[i], 1, "Reese");
        patch_usine(&projets[i], 2, "Pluck");
        patch_usine(&projets[i], 3, "Lead chant");
    }
    sound_projet_source(&SOURCE);
}

static void ouvrir_la_page(void)
{
    banc_demarrer();
    banc_ouvrir("sound_new");
    banc_ouvrir("sound_projet");
}

static void planche(void)
{
    preparer(1);
    ouvrir_la_page();
    VERIFIER(banc_presente(CIBLE_BOUTON, 1), "pas de bouton OPEN");
    banc_capture("Sound-Project-liste");
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(0), "TRACK 1 OF FINAL"), "en haut : %s", ui_essai_lecture(0));
    VERIFIER(!strcmp(ui_essai_lecture(1), "Pad chaud"), "en haut : %s", ui_essai_lecture(1));
    banc_capture("Sound-Project");
}

static void au_stylet(void)
{
    preparer(1);
    ouvrir_la_page();
    // Toucher le projet le vise, OPEN l'ouvre.
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(banc_toucher(CIBLE_BOUTON, 1), "pas de OPEN");
    VERIFIER(banc_presente(CIBLE_LIGNE, 3), "pas de quatre pistes");
    // La piste 2 (Reese) puis LOAD.
    banc_toucher(CIBLE_LIGNE, 1);
    VERIFIER(!strcmp(ui_essai_lecture(0), "TRACK 2 OF FINAL"), "en haut : %s", ui_essai_lecture(0));
    VERIFIER(!strcmp(son()->nom, "Pad chaud"), "toucher une piste a chargé %s", son()->nom);
    banc_capture("Sound-Project-piste");
    banc_toucher(CIBLE_BOUTON, 1);
    VERIFIER(!strcmp(son()->nom, "Reese") && !son_modifie(), "LOAD : %s", son()->nom);
    VERIFIER(!memcmp(&son()->patch, &projets[0].pistes[1].patch, sizeof(patch_t)), "le patch de la piste n'est pas celui chargé");
    banc_attendre(2);
    VERIFIER(labo_voix() > 0, "LOAD ne sonne pas");
    VERIFIER(!strcmp(ui_essai_page(), "sound_projet"), "LOAD a changé de page : %s", ui_essai_page());
    // BACK : la liste ; BACK : NEW.
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && !banc_presente(CIBLE_LIGNE, 1), "BACK ne revient pas à la liste");
    VERIFIER(!strcmp(ui_essai_page(), "sound_projet"), "BACK : %s", ui_essai_page());
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(!strcmp(ui_essai_page(), "sound_new"), "BACK de la liste : %s", ui_essai_page());
}

static void aux_touches(void)
{
    preparer(3);
    ouvrir_la_page();
    banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Démo"), "bas : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    VERIFIER(!strcmp(ui_essai_lecture(0), "TRACK 1 OF DÉMO"), "A sur Démo : %s", ui_essai_lecture(0));
    for (int i = 0; i < 6; i++)
        banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(ui_essai_lecture(0), "TRACK 4 OF DÉMO"), "la croix passe le bas : %s", ui_essai_lecture(0));
    banc_touche(KEY_A);
    VERIFIER(!strcmp(son()->nom, "Lead chant"), "A sur la piste 4 : %s", son()->nom);
    banc_touche(KEY_B);
    VERIFIER(!strcmp(ui_essai_page(), "sound_projet") && !strcmp(ui_essai_lecture(1), "Démo"), "B : %s, %s", ui_essai_page(),
             ui_essai_lecture(1));
    banc_touche(KEY_B);
    VERIFIER(!strcmp(ui_essai_page(), "sound_new"), "B de la liste : %s", ui_essai_page());
}

static void liste_longue(void)
{
    preparer(7);
    ouvrir_la_page();
    banc_capture("Sound-Project-liste");
    int x, y;
    kit_centre(CIBLE_LIGNE, 3, &x, &y);
    banc_glisser(x, y, x, y - 70);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Nuit"), "glisser : %s", ui_essai_lecture(1));
    for (int i = 0; i < 10; i++)
        banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Brouillon"), "le bas : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    VERIFIER(!strcmp(ui_essai_lecture(0), "TRACK 1 OF BROUILLON"), "A : %s", ui_essai_lecture(0));
    banc_touche(KEY_B);
    // Une carte pleine de projets : un mot avant de les ouvrir tous.
    banc_demarrer();
    banc_ouvrir("sound_new");
    comptes = 40;
    page_ouvrir("sound_projet");
    banc_attendre(1);
    VERIFIER(!banc_presente(CIBLE_LIGNE, 0) && !strcmp(ui_essai_lecture(1), "Reading"), "lus sans prévenir : %s", ui_essai_lecture(1));
    banc_attendre(3);
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && !strcmp(ui_essai_lecture(0), "PICK A PROJECT"), "puis la liste : %s", ui_essai_lecture(0));
    comptes = 0;
}

// Une piste retouchée, au mixage près, en sample, un seul instrument.
static void les_pistes(void)
{
    preparer(1);
    projets[0].pistes[0].patch.p[P_VOLUME] = 40;                 // au mixage près : Pad chaud
    projets[0].pistes[1].patch.p[P_COUPURE] ^= 9;                // retouchée
    snprintf(projets[0].samples[2], FICHIER_MAX, "aurora");      // un sample
    ouvrir_la_page();
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Pad chaud"), "au mixage près : %s", ui_essai_lecture(1));
    banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Edited sound"), "retouchée : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    VERIFIER(!strcmp(son()->nom, "Final Basse"), "le nom d'une piste retouchée : %s", son()->nom);
    VERIFIER(!memcmp(&son()->patch, &projets[0].pistes[1].patch, sizeof(patch_t)), "pas le patch de la piste");
    banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(ui_essai_lecture(1), "aurora"), "la piste à sample : %s", ui_essai_lecture(1));
    VERIFIER(!banc_presente(CIBLE_BOUTON, 1), "LOAD reste sur une piste à sample");
    son_t avant = *son();
    banc_touche(KEY_A);
    VERIFIER(!memcmp(son(), &avant, sizeof(son_t)), "A a chargé la piste à sample");
    banc_capture("Sound-Project-sample");

    // Un nom de projet et de piste trop long : coupé, sans caractère à moitié.
    preparer(1);
    snprintf(projets[0].nom, NOM_MAX, "%s", "Très long morceau X");
    projets[0].pistes[3].patch.p[P_COUPURE] ^= 9;
    ouvrir_la_page();
    banc_touche(KEY_A);
    for (int i = 0; i < 3; i++)
        banc_touche(KEY_DOWN);
    banc_touche(KEY_A);
    VERIFIER(!strcmp(son()->nom, "Très long morceau X M"), "le nom coupé : « %s »", son()->nom);

    // Un seul instrument : les quatre pistes jouent le son de la première.
    preparer(1);
    projets[0].solo = 1;
    ouvrir_la_page();
    banc_touche(KEY_A);
    for (int i = 0; i < 3; i++)
        banc_touche(KEY_DOWN);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Pad chaud"), "un seul instrument : %s", ui_essai_lecture(1));
    banc_touche(KEY_A);
    VERIFIER(!strcmp(son()->nom, "Pad chaud"), "un seul instrument : %s", son()->nom);
}

static void sans_rien(void)
{
    preparer(0);
    ouvrir_la_page();
    banc_capture("Sound-Project-vide");
    VERIFIER(!strcmp(ui_essai_lecture(1), "No project"), "sans projet : %s", ui_essai_lecture(1));
    VERIFIER(!banc_presente(CIBLE_BOUTON, 1), "OPEN sans projet");
    banc_touche(KEY_A);
    banc_toucher(CIBLE_BOUTON, 0);
    VERIFIER(!strcmp(ui_essai_page(), "sound_new"), "BACK sans projet : %s", ui_essai_page());

    preparer(2);
    carte_la = false;
    ouvrir_la_page();
    VERIFIER(!strcmp(ui_essai_lecture(1), "No card"), "sans carte : %s", ui_essai_lecture(1));
    VERIFIER(!banc_presente(CIBLE_LIGNE, 0), "des projets sans carte");

    preparer(1);
    illisible = true;
    ouvrir_la_page();
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(!strcmp(ui_essai_lecture(1), "Unreadable"), "illisible : %s", ui_essai_lecture(1));
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && !banc_presente(CIBLE_LIGNE, 1), "un projet illisible s'est ouvert");
}

static void essai(void)
{
    banc_titre("sound_projet : la planche");
    VERIFIER(page_nommee("sound_projet"), "la page n'est pas là");
    planche();
    banc_titre("sound_projet : au stylet");
    au_stylet();
    banc_titre("sound_projet : à la croix, A, B");
    aux_touches();
    banc_titre("sound_projet : une liste longue");
    liste_longue();
    banc_titre("sound_projet : retouchée, sample, un seul instrument");
    les_pistes();
    banc_titre("sound_projet : sans carte, sans projet, illisible");
    sans_rien();
    sound_projet_source(NULL);
}
ESSAI_PAGE("sound_projet", essai)
