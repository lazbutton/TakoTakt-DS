// TakoTakt Atelier : ce que le fuzz a trouvé, rejoué à chaque passage des essais (et sous leurs sanitaires).
//
// essais/fuzz/trouves/<cible>/<nom> : les octets qui ont montré un défaut, réduits. Les autres lignes de ces essais
// donnent à chaque cible quelques octets semés : de quoi voir qu'elle marche encore.
#include <algorithm>
#include <cstdint>
#include <filesystem>
#include <random>
#include <string>
#include <vector>

#include "essai.h"
#include "fuzz/cibles.h"
#include "outils/lecture.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

std::string en_cours;

void jouer(const fuzz::Cible& c, const std::string& nom, const std::vector<std::uint8_t>& octets) {
    en_cours = std::string(c.nom) + "/" + nom;
    fuzz::sur_faute = [](const char* quoi) { echec(__FILE__, __LINE__, en_cours + " : " + quoi); };
    c.jouer(octets);
    fuzz::sur_faute = nullptr;
}

}  // namespace

ESSAI(fuzz_ce_qui_a_ete_trouve) {
    for (int i = 0; i < fuzz::NB_CIBLES; i++) {
        const fuzz::Cible& c = fuzz::CIBLES[i];
        const std::filesystem::path ou = std::filesystem::path(ATELIER_FUZZ_TROUVES) / c.nom;
        if (!std::filesystem::is_directory(ou)) continue;
        std::vector<std::filesystem::path> fichiers;
        for (const auto& f : std::filesystem::directory_iterator(ou)) fichiers.push_back(f.path());
        std::sort(fichiers.begin(), fichiers.end());
        for (const auto& f : fichiers) jouer(c, f.filename().string(), octets_de(f.string()));
    }
}

ESSAI(fuzz_chaque_cible_tourne) {
    for (int i = 0; i < fuzz::NB_CIBLES; i++) {
        jouer(fuzz::CIBLES[i], "rien", {});
        std::mt19937 hasard(static_cast<unsigned>(44 + i));
        for (int fois = 0; fois < 3; fois++) {
            std::vector<std::uint8_t> o(600);
            for (std::uint8_t& x : o) x = static_cast<std::uint8_t>(hasard());
            jouer(fuzz::CIBLES[i], "semé " + std::to_string(fois), o);
        }
    }
}
