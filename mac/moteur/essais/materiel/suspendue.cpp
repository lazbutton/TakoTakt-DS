// TakoTakt Atelier : une sortie que le système prend (un appel, sur un téléphone), vue du moteur (S401, S452). La lecture s'arrête
// et la sortie se ferme ; rien ne les rend, même quand le système rend le son : il faut un geste. La vraie, sortie_ios, ne
// s'essaie que dans un simulateur (essais/embarque/temoin.mm).
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <string>
#include <vector>

#include "essai.h"
#include "lien/moteur.h"
#include "lien/projet_par_messages.h"
#include "lien/regie.h"
#include "outils/lecture.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

constexpr int TAILLE = 512, SECONDE = 48000 / TAILLE;
const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

// La démo ouverte, ses cinq pistes de ce côté : la DS (0) ou l'Atelier (1).
void la_demo(Regie& r, double cote) {
    lien::ProjetDit p = lien::ProjetDit::depuis_ds(octets_de(DEMO));
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) p.noter(msg::Reglage{t, 0, reg::id::piste_cote, cote});
    msg::Decoupeur decoupeur;
    decoupeur.ajouter(p.en_trames());
    std::vector<std::uint8_t> corps;
    msg::Message m;
    std::uint16_t code = 0;
    while (decoupeur.suivante(corps))
        if (msg::decoder(corps, m, code) == msg::Lu::ok) r.moteur->recu(m, code);
}
// La crête de la dernière seconde.
double crete_a_la_fin(const Regie& r) {
    double c = 0;
    for (std::size_t i = r.g.size() - 48000; i < r.g.size(); i++) c = std::max({c, std::fabs(r.g[i]), std::fabs(r.d[i])});
    return c;
}

}  // namespace

ESSAI(moteur_un_appel_arrete_la_lecture) {
    for (const double cote : {1.0, 0.0}) {
        Regie r(48000, TAILLE);
        std::vector<msg::Position> positions;
        r.noter_les(positions);
        la_demo(r, cote);
        r.dire(msg::Transport{1, 0});
        r.rendre(SECONDE);
        const int ouvertures = r.sortie->ouvertures;
        VERIFIER(r.moteur->lit() && r.moteur->ouverte() != nullptr);
        r.sortie->prise = true;
        r.moteur->ronde();
        VERIFIER(!r.moteur->lit() && r.moteur->ouverte() == nullptr && !positions.empty() && positions.back().lecture == 0);
        // Le système rend le son, les rondes passent, un réglage change : elle reste arrêtée et fermée.
        r.sortie->prise = false;
        for (int i = 0; i < 3; i++) r.moteur->ronde();
        r.dire(msg::Reglage{0, 0, reg::id::tranche_volume, -3});
        VERIFIER(r.moteur->ouverte() == nullptr && r.sortie->ouvertures == ouvertures);
        // Un geste la rouvre. Aucune note d'avant l'appel n'est restée tenue : le son s'éteint après celle qu'on joue.
        r.dire(msg::Note{1, 60, 100});
        VERIFIER(r.moteur->ouverte() != nullptr && r.sortie->ouvertures == ouvertures + 1 && !r.moteur->lit());
        r.rendre(SECONDE / 4);
        r.dire(msg::Note{1, 60, 0});
        r.rendre(14 * SECONDE);
        const double reste = crete_a_la_fin(r);
        if (reste > 1e-3) echec(__FILE__, __LINE__, "une note est restée tenue : crête " + std::to_string(reste));
        // Et la lecture repart quand on la demande.
        r.dire(msg::Transport{1, 0});
        r.rendre(SECONDE);
        VERIFIER(r.moteur->lit() && crete_a_la_fin(r) > 0.01);
    }
}

ESSAI(moteur_un_geste_pendant_l_appel_ne_relance_pas_le_morceau) {
    // Le système l'a prise, et le moteur ne l'a pas encore vu : une note demandée là ne rend pas la lecture d'avant.
    Regie r(48000, TAILLE);
    la_demo(r, 1);
    r.dire(msg::Transport{1, 0});
    r.rendre(SECONDE);
    r.sortie->prise = true;
    r.dire(msg::Note{1, 60, 100});
    VERIFIER(r.moteur->ouverte() != nullptr);
    r.rendre(SECONDE / 4);
    VERIFIER(!r.moteur->lit());
}
