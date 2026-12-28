// TakoTakt avec la pieuvre. Où en étaient le Wi-Fi, la session du Mac et l'ensemble au dernier relevé : cinq fois par seconde, et dès que
// l'un change, ui_tache dit que tout ce qui se compte (un écart, un message) est à relire (`releve_frais`, page_midi.h).
static struct { int etat_wifi, etat_rtp, etat_ens, nb_ens; } CX;

static void relever_connexion(void)
{
    CX.etat_wifi = reseau_etat();
    CX.etat_rtp = reseau_rtp()->etat;
    CX.etat_ens = ensemble_etat();
    CX.nb_ens = ens_nb_membres(ensemble());
}
