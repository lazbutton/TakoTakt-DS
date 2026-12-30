// TakoTakt Lab : l'essai de la page sound_library (fiche L14), sur la fausse DS.
//
// Planche : Main. Les sept familles, la liste au stylet (un son chargé et qui
// sonne, les onglets, le glissement), la croix et A, Y.

#include <string.h>

#include "banc.h"
#include "ui/pages/sound_commun.h"

// Le son chargé est celui-là, tel qu'à l'usine.
static bool charge(const char *nom)
{
    int p = prereglage_nomme(nom);
    return !strcmp(son()->nom, nom) && !memcmp(&son()->patch, &PREREGLAGES[p].patch, sizeof(patch_t)) && !son_modifie();
}

static void familles(void)
{
    // Sept familles, les 159 sons (KEYS a les accords courts, LEADS les voix, FX les textures) : chaque préréglage dans une et une seule.
    static const int NB[NB_FAMILLES_USINE] = { 30, 30, 42, 28, 12, 8, 9 };
    int total = 0;
    for (int f = 0; f < NB_FAMILLES_USINE; f++)
    {
        VERIFIER(usine_nb(f) == NB[f], "famille %s : %d sons, %d attendus", FAMILLES_USINE[f], usine_nb(f), NB[f]);
        VERIFIER(usine_debut(f) == total, "famille %s : commence à %d", FAMILLES_USINE[f], usine_debut(f));
        total += usine_nb(f);
    }
    VERIFIER(total == NB_PREREGLAGES && NB_PREREGLAGES == 159, "%d sons dans les familles, %d préréglages", total, NB_PREREGLAGES);
    for (int i = 0; i < NB_PREREGLAGES; i++)
    {
        int f = usine_famille(i);
        VERIFIER(i >= usine_debut(f) && i < usine_debut(f) + usine_nb(f), "préréglage %d : famille %d", i, f);
    }
}

static void au_stylet(void)
{
    banc_demarrer();
    banc_ouvrir("sound_library");

    // Toucher un son : il est chargé, il sonne, puis se tait.
    VERIFIER(banc_toucher(CIBLE_LIGNE, 1), "pas de deuxième ligne");
    VERIFIER(charge("Cordes"), "Cordes pas chargé : %s", son()->nom);
    banc_attendre(2);
    VERIFIER(labo_voix() > 0, "le son chargé ne sonne pas");
    VERIFIER(!strcmp(ui_essai_lecture(1), "Cordes"), "en haut : %s", ui_essai_lecture(1));
    VERIFIER(!strcmp(ui_essai_lecture(0), "LOADED"), "en haut : %s", ui_essai_lecture(0));

    // Les onglets : BASS, puis « Basse ronde », dont la relâche est courte.
    VERIFIER(banc_toucher(CIBLE_ONGLET, 1), "pas d'onglet BASS");
    VERIFIER(charge("Cordes"), "changer de famille a chargé %s", son()->nom);
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(charge("Basse ronde"), "Basse ronde pas chargée : %s", son()->nom);
    banc_attendre(200);
    VERIFIER(labo_voix() == 0, "l'aperçu n'est pas lâché : %d voix", labo_voix());

    // Glisser fait défiler sans charger : vers le haut, la liste descend de ses rangées.
    banc_toucher(CIBLE_ONGLET, 0);
    int x, y;
    VERIFIER(kit_centre(CIBLE_LIGNE, 6, &x, &y), "pas de septième ligne");
    banc_glisser(x, y, x, y - 70);
    VERIFIER(charge("Basse ronde"), "glisser a chargé %s", son()->nom);
    banc_capture("Main-glisse");
    // PADS : 30 sons, 15 rangées ; trois de défilement : la première ligne est « Pad PWM » (rang 6).
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(charge("Pad PWM"), "après le glissement, la première ligne est %s", son()->nom);
    // Tirer vers le bas remonte.
    banc_toucher(CIBLE_ONGLET, 0);
    kit_centre(CIBLE_LIGNE, 0, &x, &y);
    banc_glisser(x, y, x, y + 70);
    banc_toucher(CIBLE_LIGNE, 0);
    VERIFIER(charge("Pad chaud"), "la liste ne remonte pas : %s", son()->nom);
}

static void a_la_croix(void)
{
    banc_demarrer();
    banc_ouvrir("sound_library");
    // La croix part de « Pad chaud » (chargé) ; droite puis A : Cordes.
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    VERIFIER(charge("Cordes"), "droite, A : %s", son()->nom);
    banc_touche(KEY_DOWN);
    banc_touche(KEY_A);
    VERIFIER(charge("Super scie"), "bas, A : %s", son()->nom);
    banc_touche(KEY_LEFT);
    banc_touche(KEY_A);
    VERIFIER(charge("Brume"), "gauche, A : %s", son()->nom);
    // Au bout d'une rangée, à gauche : la famille d'avant (FX, la dernière).
    banc_touche(KEY_LEFT);
    banc_touche(KEY_A);
    VERIFIER(usine_famille(prereglage_nomme(son()->nom)) == NB_FAMILLES_USINE - 1, "gauche au bord : %s", son()->nom);
    // Et retour : à droite du bord droit, la famille d'après.
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_A);
    VERIFIER(usine_famille(prereglage_nomme(son()->nom)) == 0, "droite au bord : %s", son()->nom);

    // Le bas d'une famille : la dernière rangée, et la liste a suivi.
    banc_demarrer();
    banc_ouvrir("sound_library");
    for (int i = 0; i < 20; i++)
        banc_touche(KEY_DOWN);
    banc_touche(KEY_A);
    VERIFIER(charge("Vieille bande"), "le bas de PADS : %s", son()->nom);
    VERIFIER(banc_presente(CIBLE_LIGNE, 0) && banc_presente(CIBLE_LIGNE, 7), "les quatre dernières rangées sont là");
    for (int i = 0; i < 20; i++)
        banc_touche(KEY_UP);
    banc_touche(KEY_A);
    VERIFIER(charge("Pad chaud"), "le haut de PADS : %s", son()->nom);

    // Y : l'accord d'essai, une fois de plus.
    banc_attendre(400);
    banc_tenir(KEY_Y, 3);
    VERIFIER(labo_voix() > 0, "Y ne rejoue pas");
    banc_attendre(1);
}

// Rouvrir la page retrouve le son chargé, quelle que soit sa famille.
static void rouverte(void)
{
    banc_demarrer();
    son_t s;
    son_usine(&s, prereglage_nomme("Cloche"));
    son_charger(&s, "Cloche loaded");
    banc_ouvrir("sound_new");
    banc_ouvrir("sound_library");
    VERIFIER(banc_presente(CIBLE_LIGNE, 1), "pas de liste");
    banc_touche(KEY_A);
    VERIFIER(charge("Cloche"), "la croix n'est pas sur le son chargé : %s", son()->nom);
}

// Par-dessus des changements : la question de sound_perdre, si elle est là
// (L15), puis DROP (le bouton « non » de la feuille).
static void par_dessus_des_changements(void)
{
    banc_demarrer();
    banc_ouvrir("sound_library");
    son_regler(P_COUPURE, 90);
    VERIFIER(son_modifie(), "le réglage n'a rien changé");
    banc_toucher(CIBLE_LIGNE, 1);
    if (feuille_ouverte())
    {
        VERIFIER(!strcmp(son()->nom, "Pad chaud"), "chargé avant la réponse : %s", son()->nom);
        banc_toucher(CIBLE_BOUTON, 0xF00);
    }
    VERIFIER(charge("Cordes"), "après DROP : %s", son()->nom);
    banc_attendre(2);
    VERIFIER(labo_voix() > 0, "après la question, le son ne sonne pas");
}

static void essai(void)
{
    banc_titre("sound_library : les familles");
    banc_demarrer();
    familles();
    banc_titre("sound_library : la planche");
    VERIFIER(banc_ouvrir("sound_library"), "la page ne s'ouvre pas");
    banc_attendre(90);
    banc_capture("Main");
    banc_titre("sound_library : au stylet");
    au_stylet();
    // Le tempo et la phrase sont à qui écoute : un autre son ne les change pas.
    son_regler(R_PLAY_TEMPO, 140);
    son_regler(R_PLAY_PHRASE, PHRASE_BASS);
    banc_toucher(CIBLE_LIGNE, 2);
    VERIFIER(!feuille_ouverte() && charge(PREREGLAGES[usine_debut(0) + 2].nom) && son_valeur(R_PLAY_TEMPO) == 140
             && son_valeur(R_PLAY_PHRASE) == PHRASE_BASS, "%s : tempo %d, phrase %d", son()->nom, son_valeur(R_PLAY_TEMPO),
             son_valeur(R_PLAY_PHRASE));
    banc_titre("sound_library : à la croix, A, Y");
    a_la_croix();
    banc_titre("sound_library : rouverte");
    rouverte();
    banc_titre("sound_library : par-dessus des changements");
    par_dessus_des_changements();
}
ESSAI_PAGE("sound_library", essai)
