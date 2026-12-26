// TakoTakt Lab : l'essai de la page synth_talk (fiche T18), sur la fausse DS. Planche :
// Talk-Page.
//
// Ce que la page montre et dit sur l'iPhone et sur la DS ; une syllabe touchée s'entend ;
// les coupes à la main, tirées, ajoutées, ôtées, défaites ; ROOT calé une fois ; ce qui
// reste quand on quitte le type.

#include "../talk_essai.h"
#include "coeur/synthe_interne.h"
#include "modele/historique.h"
#include "moteur/jeu.h"

static const talk_voix_t VOIX = { .note = 57, .ton = 3, .consonne = 1, .souffle = 12 };

static void ouvrir(bool forte)
{
    banc_demarrer();
    labo_puissance(forte);
    talk_essai_prise(&VOIX);
    VERIFIER(banc_ouvrir("synth_talk"), "la page ne s'ouvre pas (%s)", ui_essai_page());
    banc_attendre(30);
}

static int colonne(double u) { return GRAPHE_X + (int)(u * GRAPHE_L); }

static void essai(void)
{
    banc_titre("synth_talk : la page du type, sur l'iPhone");
    ouvrir(true);
    const page_t *p = page_nommee("synth_talk");
    VERIFIER(type_livre(TYPE_TALK) && !strcmp(page_mot(p), "TALK") && p->quoi[0] && p->quoi[2], "TALK n'est pas livré");
    page_focus_poser(3);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_lecture(0), "ADVANCE") && !strcmp(ui_essai_lecture(1), "Step")
             && !strcmp(ui_essai_lecture(3), "Each note you play says"), "en haut : %s, %s, « %s »", ui_essai_lecture(0), ui_essai_lecture(1),
             ui_essai_lecture(3));
    banc_capture("Talk-Page");
    // Les trois valeurs d'ADVANCE, par A.
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(son_valeur(R_TALK_ADVANCE) == PAROLE_HOLD && !strcmp(ui_essai_lecture(4), "syllable, and holds its"), "Hold : « %s »", ui_essai_lecture(4));
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(son_valeur(R_TALK_ADVANCE) == PAROLE_RUN && !strcmp(ui_essai_lecture(3), "The phrase keeps going"), "Run : « %s »", ui_essai_lecture(3));
    banc_touche(KEY_A);

    banc_titre("synth_talk : FLATTEN à demi, la note donnée suit la voix");
    page_focus_poser(1);
    banc_tenir(KEY_A, 1);
    for (int i = 0; i < 7; i++)
    {
        banc_tenir(KEY_A | KEY_DOWN, 1);
        banc_tenir(KEY_A, 1);
    }
    banc_attendre(6);
    VERIFIER(son_valeur(R_TALK_FLATTEN) == 30 && !strcmp(ui_essai_lecture(0), "FLATTEN"), "A + ↓ : %d", son_valeur(R_TALK_FLATTEN));
    banc_capture("Talk-Page-flatten");
    son_regler(R_TALK_FLATTEN, 100);

    banc_titre("synth_talk : une syllabe touchée s'entend, la suivante attend la prochaine note");
    talk_tenir(colonne(0.5), GRAPHE_Y + 40, 5);
    VERIFIER(jeu_talk_dite() == 2 && jeu_talk_sonne() && labo_voix() == 1, "touchée : la %d, %d voix", jeu_talk_dite() + 1, labo_voix());
    VERIFIER(son_valeur(R_TALK_CUTS) == PAROLE_AUTO, "toucher a changé les coupes");
    banc_lever();
    banc_attendre(20);
    VERIFIER(!jeu_talk_sonne() && jeu_talk_suivante() == 3 && !labo_voix(), "levé, elle sonne encore (%d voix)", labo_voix());
    // La page quittée, le stylet posé.
    talk_tenir(colonne(0.3), GRAPHE_Y + 40, 4);
    banc_ouvrir("synth_filter");
    banc_attendre(30);
    VERIFIER(!labo_voix(), "la page quittée, la note reste");
    banc_lever();

    banc_titre("synth_talk : CUTS à la main");
    ouvrir(true);
    page_focus_poser(7);
    banc_touche(KEY_A);
    VERIFIER(son_valeur(R_TALK_CUTS) == PAROLE_EQUAL, "A : Equal");
    banc_attendre(4);
    banc_capture("Talk-Page-equal");
    banc_touche(KEY_A);
    banc_attendre(4);
    uint8_t v[PAROLE_MAX];
    VERIFIER(son_valeur(R_TALK_CUTS) == PAROLE_HAND && parole_places(v) == 5 && banc_presente(CIBLE_POIGNEE, 4)
             && !strcmp(ui_essai_lecture(3), "Drag a square. Touch the"), "Hand : %d coupes, « %s »", parole_places(v), ui_essai_lecture(3));
    int x, y;
    VERIFIER(kit_centre(CIBLE_POIGNEE, 2, &x, &y), "pas de troisième carré");
    const int avant = v[2];
    banc_stylet(x, y);
    parole_places(v);
    VERIFIER(v[2] == avant, "toucher un carré ne le déplace pas : %d à %d", avant, v[2]);
    banc_poser(x, y);
    talk_tenir(x + 17, y, 2);
    banc_capture("Talk-Page-hand");
    banc_lever();
    parole_places(v);
    VERIFIER(abs(v[2] - avant - 9) <= 1 && parole_lire()->nb == 5, "tiré de 17 pixels : de %d à %d", avant, v[2]);
    // Il s'arrête à ses voisins.
    kit_centre(CIBLE_POIGNEE, 2, &x, &y);
    banc_glisser(x, y, 250, y);
    parole_places(v);
    VERIFIER(parole_places(v) == 5 && v[2] == v[3] - 1, "il a passé son voisin : %d, %d", v[2], v[3]);
    historique_revenir(1);
    banc_attendre(5);
    parole_places(v);
    VERIFIER(abs(v[2] - avant - 9) <= 1, "l'historique : %d", v[2]);
    // Une de plus, là où l'on touche ; puis elle s'en va, tirée hors du graphe.
    banc_stylet(colonne(0.9), GRAPHE_Y + 20);
    banc_attendre(5);
    VERIFIER(parole_places(v) == 6 && abs(v[5] - 114) <= 2 && !labo_voix(), "touchée ailleurs : %d coupes, la dernière à %d", parole_places(v), v[5]);
    VERIFIER(kit_centre(CIBLE_POIGNEE, 5, &x, &y), "pas de sixième carré");
    banc_poser(x, y);
    banc_poser(x, 130);
    VERIFIER(parole_places(v) == 5, "hors du graphe : %d coupes", parole_places(v));
    banc_poser(x, y);
    VERIFIER(parole_places(v) == 6, "revenue : %d", parole_places(v));
    banc_poser(x, 130);
    banc_lever();
    banc_attendre(5);
    VERIFIER(parole_places(v) == 5 && prise_cuite() && prise_cuite()->nb_zones == 1, "ôtée : %d", parole_places(v));

    banc_titre("synth_talk : ROOT calé sur la voix, une seule fois");
    banc_demarrer();
    labo_puissance(true);
    talk_essai_prise(&(talk_voix_t){ .note = 45, .ton = 2, .consonne = 1, .souffle = 12 });
    son_regler(R_REC_ROOT, 72);
    banc_ouvrir("synth_talk");
    VERIFIER(son_valeur(R_REC_ROOT) == 72, "calé sans attendre : la case TYPE ne faisait peut-être que passer");
    banc_attendre(40);
    VERIFIER(abs(son_valeur(R_REC_ROOT) - 45) <= 1 && parole_lire()->note == son_valeur(R_REC_ROOT), "ROOT : %d", son_valeur(R_REC_ROOT));
    historique_revenir(1);
    banc_attendre(60);
    VERIFIER(son_valeur(R_REC_ROOT) == 72, "revenue en arrière, elle s'est recalée : %d", son_valeur(R_REC_ROOT));

    banc_titre("synth_talk : la phrase se garde avec le son ; le type quitté, rien ne reste");
    ouvrir(true);
    int type;
    VERIFIER(prise_faite(NULL, &type) && type == TYPE_TALK, "la phrase n'est pas gardée");
    page_focus_poser(0);
    type_changer(TYPE_NOTE);
    banc_attendre(10);
    VERIFIER(!strcmp(ui_essai_page(), "synth_note") && prise_cuite() && !parole_jouee(), "NOTE : %s", ui_essai_page());

    banc_titre("synth_talk : sur la DS, elle dit ce qu'elle joue");
    ouvrir(false);
    page_focus_poser(3);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_lecture(3), "Only on the iPhone. The"), "ADVANCE sur la DS : « %s »", ui_essai_lecture(3));
    banc_capture("Talk-Page-DS");
    page_focus_poser(5);
    banc_attendre(4);
    VERIFIER(!strcmp(ui_essai_lecture(0), "NOTE GLIDE") && strcmp(ui_essai_lecture(3), "Only on the iPhone. The"), "GLIDE y sert : « %s »",
             ui_essai_lecture(3));
    talk_tenir(colonne(0.5), GRAPHE_Y + 40, 5);
    VERIFIER(labo_voix() == 1, "touchée, elle ne s'entend pas");
    banc_lever();
    banc_attendre(30);
}
ESSAI_PAGE("synth_talk", essai)
