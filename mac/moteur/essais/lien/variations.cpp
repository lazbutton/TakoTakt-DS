// TakoTakt Atelier : les variations d'une piste (S510) par les messages de l'app. Ce qui joue, ce qui attend et quand ;
// l'export de la boucle, qui rend celle qu'on entend ; et le silence là-dessus d'un morceau qui ne s'en sert pas.
#include <cstddef>
#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include "essai.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;
constexpr std::uint8_t MORCEAU = reg::tranche::morceau, BASSE = 1;
constexpr double MESURE = 96000.0 / 512;        // en blocs, à 120 BPM

template <typename F>
void projet(F dire) {
    for (int v = 0; v < 4; v++) {
        dire(msg::Reglage{BASSE, static_cast<std::uint16_t>(16 * v), id::pas_actif, 1});
        dire(msg::Reglage{BASSE, static_cast<std::uint16_t>(16 * v), id::pas_note, 48.0 + v});
    }
    dire(msg::Reglage{BASSE, 0, id::motif_sens, 5});
    dire(msg::Reglage{BASSE, 0, id::motif_suit, 0});
    dire(msg::Reglage{MORCEAU, 0, id::morceau_nb_scenes, 2});
}
void ouvrir(Regie& r, bool avec) {
    r.dire(msg::ProjetDebut{});
    projet([&r](const auto& m) { r.dire(m); });
    if (avec) {
        r.dire(msg::Reglage{BASSE, 0, id::motif_depart, 1});
        r.dire(msg::Reglage{MORCEAU, 1, id::scene_variation_basse, 4});
    }
    r.dire(msg::ProjetFin{});
}
std::vector<std::uint8_t> huit(std::uint8_t reste, std::uint8_t basse) {
    std::vector<std::uint8_t> v(PISTES, reste);
    v[BASSE] = basse;
    return v;
}

}  // namespace

ESSAI(variations_l_app_sait_ce_qui_joue_et_ce_qui_attend) {
    Regie r;
    std::vector<msg::Variations> dites;
    std::vector<msg::Ignore> ignores;
    r.noter_les(dites);
    r.noter_les(ignores);
    // Un morceau qui n'en a pas n'en dit rien, à l'arrêt comme en lecture.
    ouvrir(r, false);
    r.dire(msg::Transport{1, 0});
    r.rendre(static_cast<int>(1.5 * MESURE));
    VERIFIER(dites.empty());
    // Lancée : elle attend la mesure 2, puis elle joue.
    r.dire(msg::PisteVariation{BASSE, 2});
    r.rendre(8);
    VERIFIER(dites.size() == 1 && dites[0].jouent == huit(0, 0) && dites[0].attendent == huit(255, 2) && dites[0].mesures[BASSE] == 2);
    r.rendre(static_cast<int>(MESURE));
    VERIFIER(dites.size() == 2 && dites[1].jouent == huit(0, 2) && dites[1].attendent == huit(255, 255) && dites[1].mesures[BASSE] == 0);
    // Le séquenceur l'a jouée à la mesure : C1, C#1… une note par variation.
    std::string notes;
    for (std::size_t i = 0; i < r.espion->nombre; i++)
        if (r.espion->vus[i].e.sorte == atelier::Sorte::NoteJouee) notes += static_cast<char>('A' + r.espion->vus[i].e.note - 48);
    VERIFIER_TEXTE(notes, "AAC");
    VERIFIER(ignores.empty());
    r.dire(msg::PisteVariation{BASSE, 4});
    r.dire(msg::PisteVariation{RETOUR_ECHO, 1});
    VERIFIER(ignores.size() == 2 && ignores[0].id == 51000);

    // Un autre morceau : la sienne se dit tout de suite ; la carte fermée, un réglage, une main et une scène aussi.
    r.dire(msg::Transport{0, 0});
    r.rendre(4);
    dites.clear();
    ouvrir(r, true);
    VERIFIER(dites.size() == 1 && dites[0].jouent == huit(0, 1));
    r.rendre(8);
    r.moteur->fermer();
    r.dire(msg::Reglage{BASSE, 0, id::motif_depart, 2});
    VERIFIER(dites.size() == 2 && dites[1].jouent == huit(0, 2));
    r.dire(msg::Scene{1});
    VERIFIER(dites.size() == 3 && dites[2].jouent == huit(0, 3));
    r.dire(msg::PisteVariation{BASSE, 0});
    VERIFIER(dites.size() == 4 && dites[3].jouent == huit(0, 0));
    r.dire(msg::PisteVariation{BASSE, 255});
    VERIFIER(dites.size() == 5 && dites[4].jouent == huit(0, 3));
    // Le même redit : une page qui vient de se rouvrir n'en sait plus rien. Puis un morceau sans variation, une fois.
    ouvrir(r, true);
    VERIFIER(dites.size() == 6 && dites[5].jouent == huit(0, 1));
    ouvrir(r, false);
    VERIFIER(dites.size() == 7 && dites[6].jouent == huit(0, 0));
    ouvrir(r, false);
    VERIFIER(dites.size() == 7);
}

// L'export de la boucle rend la variation qu'on entend : le projet y va comme si la piste la jouait d'elle-même.
ESSAI(variations_l_export_de_la_boucle) {
    lien::ProjetDit p, voulu;
    projet([&](const auto& m) {
        p.noter(m);
        voulu.noter(m);
    });
    // Sans variation, pas un octet de plus.
    VERIFIER(p.en_trames({}, lien::ProjetDit::Variations{}) == p.en_trames());
    voulu.noter(msg::Reglage{BASSE, 0, id::motif_depart, 2});
    p.noter(msg::Reglage{BASSE, 0, id::motif_depart, 1});
    p.noter(msg::Reglage{MORCEAU, 0, id::scene_variation_basse, 4});
    p.noter(msg::Reglage{MORCEAU, 1, id::scene_variation_piste8, 1});
    lien::ProjetDit::Variations v{};
    v[BASSE] = 2;
    VERIFIER(p.en_trames({}, v) == voulu.en_trames());
    VERIFIER(p.en_trames() != voulu.en_trames());
}
