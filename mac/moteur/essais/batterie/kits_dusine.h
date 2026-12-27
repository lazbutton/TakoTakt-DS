// TakoTakt Atelier : les huit kits d'usine, pour les essais des fûts (S302, S305).
#pragma once

#include <string>
#include <vector>

#include "batterie/outils_batterie.h"
#include "outils/lecture.h"
#include "outils/son.h"

namespace atelier::banc {

inline const char* const KITS[8] = {"beton", "cabane", "crypte", "forge", "neon", "orage", "poussiere", "velours"};

inline std::string lire_texte(const std::string& chemin) {
    const std::vector<std::uint8_t> o = essais::octets_de(chemin);
    return {o.begin(), o.end()};
}

struct FutDUsine {
    std::string nom;
    int fut = 0;
    batterie::Valeurs v;
};
// Les fûts d'un kit : ce que dit son fichier, sans ses fils ni ses effets.
inline std::vector<FutDUsine> futs_du_kit(const std::string& kit) {
    outils::Son s;
    std::string pourquoi;
    std::vector<FutDUsine> l;
    VERIFIER(outils::lire_son(lire_texte(std::string(ATELIER_VECTEURS) + "/../../sons/kits/" + kit + ".json"), s, pourquoi));
    for (std::size_t f = 0; f < s.futs.size(); f++) {
        FutDUsine x{kit + " " + NOMS_FUTS[f], static_cast<int>(f), {}};
        for (const outils::Valeur& v : s.futs[f]) x.v.push_back({v.id, v.valeur});
        l.push_back(x);
    }
    return l;
}
inline void suite(Son& a, const Son& b) {
    a.g.insert(a.g.end(), b.g.begin(), b.g.end());
    a.d.insert(a.d.end(), b.d.begin(), b.d.end());
}

}  // namespace atelier::banc
