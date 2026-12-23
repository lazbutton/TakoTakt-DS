// TakoTakt Atelier : l'intensité de sons donnés à l'entrée (voir intensites.h).
#include "outils/intensites.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <string>
#include <string_view>
#include <vector>

#include "outils/commandes.h"
#include "outils/mesurer_son.h"
#include "outils/son.h"
#include "outils/sons.h"

namespace atelier::outils {

namespace {

// Un son qui ne rend rien : le bas de l'échelle de la mesure, pas « -inf », que l'app ne lirait pas.
constexpr double SILENCE_LUFS = -200;

struct UnSon {
    std::string texte, dit;
    bool lu = false;
};

void mesurer_un(UnSon& u) {
    Son s;
    std::string pourquoi;
    u.lu = lire_son(u.texte, s, pourquoi);
    if (!u.lu) {
        u.dit = "illisible " + pourquoi;
        return;
    }
    const Stereo ph = jouer(s, phrase(s));
    double crete = 0;
    const double intensite = intensite_de(ph, &crete);
    // Une valeur folle ne se mesure pas : le son est à jeter.
    const bool fini = std::all_of(ph.g.begin(), ph.g.end(), [](double x) { return std::isfinite(x); }) && std::all_of(ph.d.begin(), ph.d.end(), [](double x) { return std::isfinite(x); });
    char t[64];
    std::snprintf(t, sizeof t, "%.3f %.3f", std::max(SILENCE_LUFS, intensite), std::max(SILENCE_LUFS, crete));
    u.dit = fini ? t : "illisible des valeurs folles";
    u.lu = fini;
}

}  // namespace

bool commande_intensites(int argc, char** argv, int& code) {
    if (std::string_view(argv[1]) != "--intensites") return false;
    int fils = 3;
    if (argc == 4 && std::string_view(argv[2]) == "--fils") fils = std::clamp(std::atoi(argv[3]), 1, 16);
    else if (argc != 2) return std::fputs(AIDE_COMMANDES, stderr), code = 2, true;
    std::vector<UnSon> sons;
    for (std::string ligne; std::getline(std::cin, ligne);) sons.push_back({ligne, "", false});
    a_plusieurs(static_cast<int>(sons.size()), fils, [](void* moi, int i) { mesurer_un((*static_cast<std::vector<UnSon>*>(moi))[static_cast<std::size_t>(i)]); }, &sons);
    for (const UnSon& u : sons) std::printf("%s\n", u.dit.c_str());
    code = std::all_of(sons.begin(), sons.end(), [](const UnSon& u) { return u.lu; }) ? 0 : 1;
    return true;
}

}  // namespace atelier::outils
