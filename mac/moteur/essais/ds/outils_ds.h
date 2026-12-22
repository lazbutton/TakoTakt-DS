// TakoTakt Atelier : ce que partagent les essais de la console DS.
#pragma once

#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>

#include "ds/console.h"
#include "essai.h"

namespace atelier::essais {

// Le son d'une console, tel quel : n blocs, en 16 bits stéréo entrelacés.
inline std::vector<std::int16_t> blocs(ds::ConsoleDS& c, std::size_t n) {
    std::vector<std::int16_t> s(n * 2 * ds::BLOC_DS);
    for (std::size_t i = 0; i < n; i++) c.rendre(&s[i * 2 * ds::BLOC_DS]);
    return s;
}

// Les blocs que durent des mesures à ce tempo (arrondis au-dessus).
inline std::size_t blocs_de(double mesures, double tempo) {
    return static_cast<std::size_t>(mesures * 4 * 60 / tempo * ds::FREQUENCE_DS / ds::BLOC_DS) + 1;
}

// Ce que rend le cœur de la DS seul (coeur-temoin, à côté des essais).
inline std::vector<std::int16_t> temoin(std::size_t n, const std::string& projet = "", long arret = -1) {
    std::string moteur = chemin_moteur();
    std::string commande = "'" + moteur.substr(0, moteur.rfind('/')) + "/coeur-temoin' " + std::to_string(n) + " '" +
                           projet + "' " + std::to_string(arret);
    std::vector<std::int16_t> s(n * 2 * ds::BLOC_DS);
    FILE* f = popen(commande.c_str(), "r");
    if (f == nullptr) return {};
    std::size_t lus = fread(s.data(), sizeof(std::int16_t), s.size(), f);
    int code = pclose(f);
    if (lus != s.size() || code != 0) return {};
    return s;
}

// La première trame où deux sons diffèrent ; −1 : aucune, et ils ont la même longueur.
inline long premier_ecart(const std::vector<std::int16_t>& a, const std::vector<std::int16_t>& b) {
    for (std::size_t i = 0; i < a.size() && i < b.size(); i++)
        if (a[i] != b[i]) return static_cast<long>(i / 2);
    return a.size() == b.size() ? -1 : static_cast<long>(std::min(a.size(), b.size()) / 2);
}

inline bool muet(const std::vector<std::int16_t>& s) {
    for (std::int16_t x : s)
        if (x != 0) return false;
    return true;
}

}  // namespace atelier::essais
