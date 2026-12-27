// TakoTakt Atelier : le moteur Atelier par les messages, dans le moteur lancé pour de vrai. Une piste
// du côté Atelier joue par lui, se règle, et les deux côtés se mêlent.
#include <cstdint>
#include <string>

#include "essai.h"
#include "lien/projet_par_messages.h"
#include "moteur_lance.h"
#include "outils/lecture.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

struct Scene {
    Moteur moteur;
    App app;
    bool prete = false;
    Scene() { prete = moteur.lancer() && app.connecter(moteur.chemin) && app.saluer(); }
};

}  // namespace

ESSAI(moteur_joue_du_cote_atelier) {
    Scene s;
    VERIFIER(s.prete);
    // Un projet de l'Atelier : rien de la DS, ses pistes sont du côté Atelier (la valeur par défaut).
    s.app.envoyer(msg::ProjetDebut{});
    s.app.envoyer(msg::Reglage{0, 0, reg::id::tranche_volume, -6});
    // Un sinus : l'oscillateur 1 est une scie par défaut, et les niveaux d'en dessous sont ceux d'un sinus.
    s.app.envoyer(msg::Reglage{0, 0, reg::id::osc1_onde, 3});
    s.app.envoyer(msg::ProjetFin{});
    msg::Position p;
    VERIFIER(s.app.guetter(p));
    // Une note du clavier : une voix du moteur Atelier, et les niveaux de sa tranche et du général.
    s.app.envoyer(msg::Note{0, 69, 127});
    msg::Voix v;
    VERIFIER(s.app.guetter(v, [](const msg::Voix& x) { return x.total == 1 && x.pistes[0] == 1; }));
    msg::Niveaux n;
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[0].crete_g > -8; }));
    VERIFIER(n.tranches[0].crete_g < -5 && n.tranches[7].crete_g > -8 && n.tranches[1].crete_g == -200);
    // Un sinus tenu : son niveau moyen est 3 dB sous sa crête. La batterie est du côté Atelier : huit fûts.
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[0].rms_g > -9.5 && x.tranches[0].rms_g < -8.5; }));
    VERIFIER(n.futs.size() == 8);
    s.app.envoyer(msg::Frappe{2, 127});
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.futs[2] > -20 && x.futs[1] == -200; }));
    msg::Charge c;
    VERIFIER(s.app.guetter(c, [](const msg::Charge& x) { return x.part > 0; }));
    // Un réglage du son, un fil, une molette : pris sans un mot. Un effet que personne ne fait : noté.
    s.app.envoyer(msg::Reglage{0, 0, reg::id::filtre1_coupure, 800});
    s.app.envoyer(msg::Fil{0, 0, reg::source::macro1, 0, reg::id::filtre1_coupure});
    s.app.envoyer(msg::Reglage{0, 0, reg::id::fil_quantite, 50});
    s.app.envoyer(msg::Molette{0, reg::molette::hauteur, 0.5f});
    s.app.envoyer(msg::Effet{0, 1, 201});
    msg::Ignore ignore;
    VERIFIER(s.app.guetter(ignore) && ignore == (msg::Ignore{2, 0, 1, 201}));
    // Relâchée : la voix est rendue, tout revient au silence.
    s.app.envoyer(msg::Note{0, 69, 0});
    VERIFIER(s.app.guetter(v, [](const msg::Voix& x) { return x.total == 0; }));
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[7].crete_g == -200; }));
    s.app.envoyer(msg::AuRevoir{});
    VERIFIER(s.moteur.attendre_fin() == 0);
}

ESSAI(moteur_mele_les_deux_cotes) {
    Scene s;
    VERIFIER(s.prete);
    // La démo de la DS, son arpège et sa mélodie passés du côté Atelier : le séquenceur fait jouer les deux
    // côtés. La mélodie de la démo est coupée ; on la rétablit sans aucun pas, pour le clavier.
    s.app.envoyer(msg::ProjetDebut{});
    dire_le_projet(octets_de(DEMO), [&s](const auto& m) { s.app.envoyer(m); });
    for (std::uint8_t t : {std::uint8_t{2}, std::uint8_t{3}}) s.app.envoyer(msg::Reglage{t, 0, reg::id::piste_cote, 1});
    s.app.envoyer(msg::Reglage{3, 0, reg::id::tranche_muet, 0});
    for (std::uint16_t i = 0; i < 64; i++) s.app.envoyer(msg::Reglage{3, i, reg::id::pas_actif, 0});
    s.app.envoyer(msg::ProjetFin{});
    s.app.envoyer(msg::Transport{1, 0});
    msg::Niveaux n;
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[0].crete_g > -40 && x.tranches[2].crete_g > -40 && x.tranches[4].crete_g > -40; }));
    VERIFIER(n.tranches[3].crete_g == -200);
    msg::Position p;
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.lecture == 1 && x.pas_morceau > 4 && x.tempo == 124; }));
    s.app.envoyer(msg::Note{3, 72, 127});
    msg::Voix v;
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[3].crete_g > -3 && x.tranches[0].crete_g > -40; }));
    VERIFIER(s.app.guetter(v, [](const msg::Voix& x) { return x.pistes[3] == 1 && x.pistes[0] > 0; }));
    // Le bouton DS / Atelier en jouant : la mélodie revient à la console, la note de l'Atelier s'éteint.
    // L'arpège aussi : il continue, par la console.
    s.app.envoyer(msg::Reglage{3, 0, reg::id::piste_cote, 0});
    s.app.envoyer(msg::Reglage{2, 0, reg::id::piste_cote, 0});
    VERIFIER(s.app.guetter(v, [](const msg::Voix& x) { return x.pistes[3] == 0; }));
    for (int fois = 0; fois < 10; fois++) VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[2].crete_g > -40; }));
    // L'écoute seule l'emporte sur le muet, des deux côtés : la basse coupée et écoutée seule s'entend.
    s.app.envoyer(msg::Reglages{1, {{0, reg::id::tranche_muet, 1}, {0, reg::id::tranche_solo, 1}}});
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[1].crete_g > -40 && x.tranches[0].crete_g == -200 && x.tranches[4].crete_g == -200; }));
    s.app.envoyer(msg::AuRevoir{});
    VERIFIER(s.moteur.attendre_fin() == 0);
}
