// TakoTakt Atelier : des réglages du filtre de la DS (P_FILTRE … P_SATURATION, de 0 à 127) à ceux de
// l'Atelier, pour un filtre de type DS. Pour l'import des sons (S14).
//
// Chaque fonction refait le calcul en entiers de « cuire » (source/coeur/synthe.c), arrondis compris,
// puis l'écrit dans l'unité du registre : le filtre de type DS retrouve alors exactement le coefficient
// de la console. Un essai (essais/voix/filtres/ds.cpp) le vérifie contre le cœur de la DS.
#pragma once

#include <algorithm>
#include <cmath>

#include "voix/filtres/lois.h"

namespace atelier::voix::filtres {

// P_FILTRE (0 bas, 1 bande, 2 haut, 3 bas à 24 dB, 4 creux) → filtre1.type. Les deux derniers n'ont pas
// de type DS : ceux de l'Atelier qui font la même chose.
constexpr int ds_vers_type(int p_filtre) noexcept {
    enum { LP_24 = 1, CREUX = 4 };
    return p_filtre == 3 ? LP_24 : p_filtre == 4 ? CREUX : DS_BAS + std::clamp(p_filtre, 0, 2);
}

// P_COUPURE → filtre1.coupure, en Hz : la note 20 + p × 112 / 127, au 256e de demi-ton.
inline double ds_vers_coupure(int p) noexcept {
    const int coupure = 20 * 256 + p * 112 * 256 / 127;
    return 440.0 * std::exp2((coupure / 256.0 - 69) / 12);
}

// P_RESO → filtre1.reso, en % : l'amortissement va de 2 à 0,08.
constexpr double ds_vers_reso(int p) noexcept {
    const int k = 131072 - p * (131072 - 5243) / 127;
    return (2 - k / 65536.0) / (2 - DS_AMORTI_MIN) * 100;
}

// P_ENV_FILTRE → filtre1.env, en demi-tons : (p − 64) × 1,125.
constexpr double ds_vers_env(int p) noexcept { return (p - 64) * 288 / 256.0; }

// P_SUIVI → filtre1.suivi, en %. Le clavier compte autour de C3 (60), des deux côtés.
constexpr double ds_vers_suivi(int p) noexcept { return (p * 128 / 127) / 128.0 * 100; }

// P_VEL_FILTRE → filtre1.velocite, en %. La part qui va à la coupure ; celle qui va au volume est à
// ampli.velocite.
constexpr double ds_vers_velocite(int p) noexcept { return p / 1.27; }

// P_SATURATION → filtre1.saturation, en % : le signal multiplié par ⅔ à 16 (au 256e près), ou pas de
// saturation du tout à 0. Celle de l'Atelier multiplie par 1 au moins, et entre en fondu jusqu'à son
// premier cran (DS_SATURE_PREMIER_CRAN) : les premiers crans de la DS, à peine audibles, y tombent.
inline double ds_pousse_de(int p) noexcept { return std::floor(256.0 * 2 / 3 * std::pow(24.0, p / 127.0) + 0.5) / 256; }
inline double ds_vers_saturation(int p) noexcept {
    if (p <= 0) return 0;
    constexpr double PREMIER = 1 + 15 * DS_SATURE_PREMIER_CRAN, BAS = 2.0 / 3;
    const double pousse = ds_pousse_de(p);
    return 100 * (pousse >= PREMIER ? (pousse - 1) / 15 : DS_SATURE_PREMIER_CRAN * (pousse - BAS) / (PREMIER - BAS));
}

// P_BRUIT → melange.bruit, en % (T_BRUIT : la puissance 2,5 de sa course).
inline double ds_vers_bruit(int p) noexcept { return std::floor(32768 * std::pow(p / 127.0, 2.5) + 0.5) / 327.68; }

// P_LFO_FILTRE → la quantité d'un fil du LFO vers filtre1.coupure, en % (100 % : toute la course de la
// coupure, de 20 Hz à 20 kHz). Sur la DS : ± p × 97 / 256 demi-tons.
inline double ds_vers_lfo_filtre(int p) noexcept { return p * 97 / 256.0 / (12 * std::log2(20000.0 / 20)) * 100; }

}  // namespace atelier::voix::filtres
