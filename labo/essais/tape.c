// TakoTakt Lab, essais : TAPE (fiche T21), ce que ses pages demandent à la bande
// (moteur/jeu_tape.c) et WOW sur le mouvement (modele/cuire_tape.c). La bande
// elle-même : bande.c. Les pages : pages/synth_tape.c, pages/play_tape.c.
//
//   make tape && ./tape

#include "banc.h"
#include "coeur/synthe_interne.h"
#include "modele/cuire_tape.h"
#include "modele/historique.h"
#include "moteur/bande.h"
#include "moteur/jeu.h"
#include "tape_essai.h"

// La main tire la bande de tant de centièmes de sa vitesse, pendant tant d'images.
static void tirer(int pour_cent, int images)
{
    for (int i = 0; i < images; i++)
    {
        jeu_tape_tirer((int)prise_freq() * pour_cent / 6000);
        banc_attendre(1);
    }
}

static void essai_bande(void)
{
    banc_titre("TAPE : posée, la main fait jouer la bande, immobile");
    banc_demarrer();
    tape_essai_prise();
    VERIFIER(!jeu_tape_tient(), "elle se tient avant d'être posée");
    jeu_tape_poser();
    tirer(0, 30);
    VERIFIER(jeu_tape_tient() && labo_voix() == 1 && bande_tenue(), "voix %d, tenue %d", labo_voix(), bande_tenue());
    VERIFIER(tape_essai_pres(jeu_tape_etat().vitesse, 0, 3), "immobile sous la main : %d", jeu_tape_etat().vitesse);

    banc_titre("TAPE : lâchée, elle revient à sa vitesse en SPIN (0,6 s)");
    jeu_tape_lacher();
    banc_attendre(15);
    int v = jeu_tape_etat().vitesse;
    VERIFIER(v > 10 && v < 75, "au quart de seconde : %d, ni arrêtée ni déjà là", v);
    banc_attendre(30);
    v = jeu_tape_etat().vitesse;
    VERIFIER(tape_essai_pres(v, 100, 3), "à 0,75 s : %d", v);
    VERIFIER(!bande_tenue() && labo_voix() == 1, "la note suit : %d voix", labo_voix());

    banc_titre("TAPE : la vitesse suit la main");
    jeu_tape_poser();
    tirer(-140, 40);
    v = jeu_tape_etat().vitesse;
    VERIFIER(tape_essai_pres(v, -140, 8), "tirée à l'envers : %d", v);
    tirer(70, 40);
    v = jeu_tape_etat().vitesse;
    VERIFIER(tape_essai_pres(v, 70, 6), "tirée doucement : %d", v);
    VERIFIER(labo_voix() == 1, "posée de nouveau, elle a repris une voix : %d", labo_voix());
    jeu_tape_lacher();

    banc_titre("TAPE : SPEED, négative, à l'envers");
    son_regler(R_TAPE_SPEED, -140);
    banc_attendre(60);
    v = jeu_tape_etat().vitesse;
    VERIFIER(tape_essai_pres(v, -140, 4), "%d", v);
    son_regler(R_TAPE_SPEED, 100);
    banc_attendre(60);

    banc_titre("TAPE : REVERSE, HALF, BRAKE");
    jeu_tape_renverser();
    banc_attendre(90);
    v = jeu_tape_etat().vitesse;
    VERIFIER(jeu_tape_etat().envers && tape_essai_pres(v, -100, 4), "REVERSE : %d", v);
    jeu_tape_ralentir();
    banc_attendre(90);
    v = jeu_tape_etat().vitesse;
    VERIFIER(jeu_tape_etat().demi && tape_essai_pres(v, -50, 4), "REVERSE et HALF : %d", v);
    jeu_tape_renverser();
    jeu_tape_ralentir();
    jeu_tape_frein(true);
    banc_attendre(90);
    v = jeu_tape_etat().vitesse;
    VERIFIER(jeu_tape_etat().frein && !jeu_tape_etat().envers && !jeu_tape_etat().demi && tape_essai_pres(v, 0, 2), "BRAKE : %d", v);
    jeu_tape_frein(false);
    banc_attendre(90);
    v = jeu_tape_etat().vitesse;
    VERIFIER(tape_essai_pres(v, 100, 3), "le frein lâché : %d", v);

    banc_titre("TAPE : la note lâchée");
    jeu_tape_arreter();
    banc_attendre(90);
    VERIFIER(!jeu_tape_tient() && labo_voix() == 0, "tenue %d, %d voix", jeu_tape_tient(), labo_voix());
}

static void essai_wow(void)
{
    banc_titre("TAPE : WOW s'écrit sur le mouvement du patch");
    banc_demarrer();
    tape_essai_prise();
    VERIFIER(son()->patch.p[P_LFO_HAUTEUR] == 0, "choisir TAPE a déjà écrit le mouvement : la page le pose");
    VERIFIER(tape_wow_a_poser(), "WOW à 10 et un mouvement vierge : rien à poser ?");
    son_regler(R_TAPE_WOW, 40);
    const int h = son()->patch.p[P_LFO_HAUTEUR];
    VERIFIER(h > 0 && son()->patch.p[P_LFO_FORME] == LFO_SINUS && son()->patch.p[P_LFO_VITESSE] == 56, "LFO %d %d %d",
             son()->patch.p[P_LFO_FORME], son()->patch.p[P_LFO_VITESSE], h);
    son_regler(R_TAPE_WOW, 100);
    VERIFIER(son()->patch.p[P_LFO_HAUTEUR] > h, "WOW monte, pas le mouvement : %d", son()->patch.p[P_LFO_HAUTEUR]);
    VERIFIER(!tape_wow_a_poser(), "déjà posé");
    son_regler(R_TAPE_WOW, 0);
    VERIFIER(son()->patch.p[P_LFO_HAUTEUR] == 0, "WOW à 0 : %d", son()->patch.p[P_LFO_HAUTEUR]);
    VERIFIER(!tape_wow_a_poser(), "à 0, rien à poser");
    son_regler(R_TAPE_WOW, 30);
    son_regler(P_LFO_HAUTEUR, 0);
    VERIFIER(!tape_wow_a_poser(), "un mouvement mis à 0 à la main reste à 0");

    banc_titre("TAPE : un autre mouvement garde sa place");
    son_regler(P_LFO_FILTRE, 30);
    son_regler(R_TAPE_WOW, 30);
    VERIFIER(!tape_wow_a_poser(), "le filtre bouge : on n'y touche pas");

    banc_titre("TAPE : une bande ne cuit rien, et rien ne la sonne toute seule");
    VERIFIER(prise_cuite() != NULL, "pas de sample cuit");
    VERIFIER(labo_voix() == 0, "%d voix", labo_voix());
}

int main(void)
{
    essai_bande();
    essai_wow();
    return banc_bilan("tape");
}
