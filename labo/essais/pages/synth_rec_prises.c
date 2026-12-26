// TakoTakt Lab : l'essai de la page synth_rec_prises (TAKES, fiche E23 de
// PLAN-SAMPLER.md) : ajouter des prises au micro, les choisir, les entendre, les
// ranger, en ôter une.

#include "banc.h"
#include "modele/prise_cuite.h"
#include "../prise_essai.h"

enum { B_RECORD, B_REMOVE };

static void attendre_la_prise(void)
{
    for (int i = 0; i < 300 && (micro_ouvert() || labo_est_muet()); i++)
        banc_attendre(1);
    for (int i = 0; i < 120 && !banc_presente(CIBLE_BOUTON, B_RECORD); i++)
        banc_attendre(1);
    banc_attendre(2);
}

static void essai(void)
{
    banc_titre("synth_rec_prises : sans la prise en mémoire");
    banc_demarrer();
    banc_prise(210);
    VERIFIER(banc_ouvrir("synth_rec_prises"), "la page ne s'ouvre pas");
    banc_touche(KEY_A);
    banc_attendre(3);
    VERIFIER(!micro_ouvert(), "le micro s'ouvre sans prise à compléter");

    banc_titre("synth_rec_prises : une prise de plus, au stylet");
    banc_demarrer();
    faux_micro_gain(true);
    VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "pas gardée");
    son_regler(R_REC_ROOT, 60);
    banc_ouvrir("synth_rec_prises");
    banc_capture("Synth-Rec-Takes-une");
    VERIFIER(!banc_presente(CIBLE_BOUTON, B_REMOVE), "la seule prise s'ôterait");
    faux_micro_son(FAUX_VOIX);
    banc_toucher(CIBLE_BOUTON, B_RECORD);
    VERIFIER(micro_ouvert() && labo_est_muet(), "RECORD n'écoute pas");
    banc_capture("Synth-Rec-Takes-attend");
    banc_attendre(60);
    banc_capture("Synth-Rec-Takes-prend");
    banc_attendre(80);
    banc_toucher(CIBLE_BOUTON, B_RECORD);
    attendre_la_prise();
    VERIFIER(prises_nb(son()) == 2 && prises_choisie() == 1 && son_valeur(R_REC_ROOT) == 69 && !labo_est_muet(),
             "%d prises, ROOT %d", prises_nb(son()), son_valeur(R_REC_ROOT));
    VERIFIER(prise_cuite() && prise_cuite()->nb_zones == 2 && son_modifie(), "deux zones");

    banc_titre("synth_rec_prises : aux touches, A enregistre et arrête, B abandonne");
    faux_micro_son(FAUX_FRAPPE);
    banc_touche(KEY_A);
    banc_attendre(70);
    banc_touche(KEY_A);
    attendre_la_prise();
    VERIFIER(prises_nb(son()) == 3, "A : %d prises", prises_nb(son()));
    banc_touche(KEY_A);
    banc_attendre(20);
    banc_touche(KEY_B);
    VERIFIER(prises_nb(son()) == 3 && !micro_ouvert() && !labo_est_muet() && !strcmp(ui_essai_page(), "synth_rec_prises"), "B abandonne");
    faux_micro_son(FAUX_SILENCE);
    banc_touche(KEY_A);
    banc_attendre(60);
    banc_touche(KEY_A);
    attendre_la_prise();
    VERIFIER(prises_nb(son()) == 3, "du silence fait une prise");
    banc_touche(KEY_A);
    banc_attendre(5);
    banc_ouvrir("synth_filter");
    VERIFIER(!micro_ouvert() && !labo_est_muet(), "partir laisse le micro ouvert");
    banc_ouvrir("synth_rec_prises");

    banc_titre("synth_rec_prises : choisir, entendre, ranger");
    int x, y;
    kit_centre(CIBLE_ONGLET, 0, &x, &y);
    banc_poser(x, y);
    banc_poser(x, y);
    VERIFIER(prises_choisie() == 0 && prise_tete() >= 0 && son_valeur(R_REC_ROOT) == 60, "la première touchée : %d, la tête à %d",
             prises_choisie(), prise_tete());
    banc_lever();
    banc_touche(KEY_LEFT);
    VERIFIER(prises_choisie() == 2, "à gauche de la première, la dernière : %d", prises_choisie());
    banc_touche(KEY_RIGHT);
    banc_touche(KEY_DOWN);
    VERIFIER(page_focus() == 0 && prises_choisie() == 0, "la croix descend aux cases");
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(son_valeur(R_TAKES_LAYOUT) == TAKES_KIT && prise_cuite()->zones[2].racine == KIT_NOTE + 2, "LAYOUT Kit");
    banc_capture("Synth-Rec-Takes-kit");
    banc_touche(KEY_UP);
    VERIFIER(page_focus() < 0, "et remonte aux prises");

    banc_titre("synth_rec_prises : en ôter une, après la question");
    banc_toucher(CIBLE_BOUTON, B_REMOVE);
    banc_attendre(2);
    VERIFIER(feuille_ouverte() && prises_nb(son()) == 3, "sans question");
    banc_capture("Synth-Rec-Takes-oter");
    banc_touche(KEY_B);
    banc_attendre(2);
    VERIFIER(!feuille_ouverte() && prises_nb(son()) == 3, "B en ôte une");
    banc_toucher(CIBLE_BOUTON, B_REMOVE);
    banc_attendre(2);
    banc_touche(KEY_A);
    banc_attendre(2);
    VERIFIER(prises_nb(son()) == 2 && prise_cuite()->nb_zones == 2, "REMOVE : %d prises", prises_nb(son()));

    banc_titre("synth_rec_prises : la même note plusieurs fois, chacune s'entend quand on la touche");
    for (int nb = 2; nb <= 4; nb++)
    {
        while (prises_nb(son()) > 1)
            prises_oter();
        VERIFIER(essai_garder(essai_prendre(FAUX_VOIX, DEPART_TENU)), "pas gardée");
        while (prises_nb(son()) < nb)
            VERIFIER(prises_ajouter(essai_prendre(FAUX_VOIX, DEPART_TENU)) == PRISE_AJOUTEE, "pas ajoutée");
        banc_ouvrir("synth_rec_prises");
        for (int i = 0; i < nb; i++)
        {
            int x = 0, y = 0;
            VERIFIER(kit_centre(CIBLE_ONGLET, i, &x, &y), "la place %d", i + 1);
            for (int k = 0; k < 5; k++)
                banc_poser(x, y);               // tenue : elle joue
            VERIFIER(prises_choisie() == i && prise_tete() > 0, "la prise %d de %d ne joue pas", i + 1, nb);
            banc_lever();
        }
    }

    banc_titre("synth_rec_prises : seize");
    // (Une demi-seconde chacune : seize de plus de deux secondes ne tiennent pas sur la DS.)
    prise_t p = *essai_prendre(FAUX_FRAPPE, DEPART_SON);
    p.nb = p.nb < prise_freq() / 2 ? p.nb : prise_freq() / 2;
    p.fin = p.fin < p.nb ? p.fin : p.nb;
    while (prises_nb(son()) < PRISES_MAX && prises_ajouter(&p) == PRISE_AJOUTEE)
        ;
    son_regler(R_TAKES_LAYOUT, TAKES_PITCH);
    banc_attendre(3);
    VERIFIER(prises_nb(son()) == PRISES_MAX, "%d prises", prises_nb(son()));
    banc_capture("Synth-Rec-Takes");
    banc_toucher(CIBLE_BOUTON, B_RECORD);
    VERIFIER(!micro_ouvert(), "une dix-septième");
    son_regler(R_SLICE_MODE, SLICE_EQUAL);
    banc_attendre(3);
    banc_capture("Synth-Rec-Takes-tranches");
}
ESSAI_PAGE("synth_rec_prises", essai)
