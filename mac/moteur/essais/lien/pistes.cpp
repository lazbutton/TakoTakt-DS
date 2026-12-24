// TakoTakt Atelier : les trois pistes de plus (les tranches 8 à 10), par les messages de l'app.
#include <cstdint>
#include <vector>

#include "essai.h"
#include "lien/regie.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;

constexpr std::uint8_t MORCEAU = reg::tranche::morceau;

}  // namespace

// Tout ce qu'une piste reçoit, envoyé à chacune des trois : aucune erreur, et rien d'ignoré.
ESSAI(pistes_de_plus_tout_ce_que_dit_l_app_se_prend) {
    Regie r;
    std::vector<msg::Erreur> erreurs;
    std::vector<msg::Ignore> ignores;
    r.noter_les(erreurs);
    r.noter_les(ignores);
    for (int passe = 0; passe < 2; passe++) {
        // D'abord dans un projet qui se construit, puis en jouant.
        if (passe == 0) r.dire(msg::ProjetDebut{});
        for (std::uint8_t t = reg::tranche::piste6; t <= reg::tranche::piste8; t++) {
            r.dire(msg::Effet{t, 0, reg::code_module::saturation});
            r.dire(msg::Effet{t, 3, reg::code_module::echo});
            r.dire(msg::EffetDeplacer{t, 3, 1});
            r.dire(msg::Fil{t, 0, reg::source::lfo1, 0, id::filtre1_coupure});
            r.dire(msg::LfoDessin{t, 0, {{0, 0, 0}, {0.5F, 1, 0}}});
            r.dire(msg::Reglages{t, {{0, id::fil_quantite, 40}, {0, id::filtre1_coupure, 900}, {0, id::motif_longueur, 32}, {3, id::pas_actif, 1}, {3, id::pas_note, 64},
                                     {0, id::saturation_gain, 6}, {2, id::macro_valeur, 50}, {0, id::tranche_muet, 1}, {0, id::tranche_solo, 0}, {0, id::piste_cote, 0},
                                     {0, id::tranche_volume, -6}, {0, id::suiveur_source, 5}}});
            r.dire(msg::Verrou{t, 3, 0, id::filtre1_coupure, 1200, 1});
            r.dire(msg::Verrou{t, 3, 0, id::filtre1_coupure, 0, 0});
        }
        for (std::uint16_t s = 0; s < 8; s++)
            for (const std::uint16_t i : {id::scene_piste6, id::scene_piste7, id::scene_piste8}) r.dire(msg::Reglage{MORCEAU, s, i, 0});
        if (passe == 0) r.dire(msg::ProjetFin{});
        r.rendre(4);
        for (std::uint8_t t = reg::tranche::piste6; t <= reg::tranche::piste8; t++) {
            r.dire(msg::MidiPiste{t});
            r.dire(msg::Note{t, 60, 100});
            r.dire(msg::Molette{t, reg::molette::modulation, 0.5F});
            r.dire(msg::Ecoute{t, 1});
        }
        r.dire(msg::Transport{1, 0});
        r.rendre(20);
        for (std::uint8_t t = reg::tranche::piste6; t <= reg::tranche::piste8; t++) r.dire(msg::Note{t, 60, 0});
        r.dire(msg::Transport{0, 0});
        r.rendre(4);
    }
    VERIFIER(erreurs.empty());
    VERIFIER(ignores.empty());
    for (const msg::Erreur& e : erreurs) echec(__FILE__, __LINE__, e.texte);
}
