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

// P_FILTRE (0 bas, 1 bande, 2 haut) → filtre1.type.
constexpr int ds_vers_type(int p_filtre) noexcept { return DS_BAS + std::clamp(p_filtre, 0, 2); }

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

// P_VELOCITE → filtre1.velocite, en %. La part qui va à la coupure ; celle qui va au volume est à
// ampli.velocite.
constexpr double ds_vers_velocite(int p) noexcept { return p / 1.27; }

// P_SATURATION → filtre1.saturation, en % : le signal multiplié par 1 à 16 (au seizième près), ou pas
// de saturation du tout à 0.
constexpr double ds_vers_saturation(int p) noexcept {
    if (p <= 0) return 0;
    const int sat = 16 + p * 240 / 127;
    return (sat / 16.0 - 1) / 15 * 100;
}

// P_LFO_FILTRE → la quantité d'un fil du LFO vers filtre1.coupure, en % (100 % : toute la course de la
// coupure, de 20 Hz à 20 kHz). Sur la DS : ± p × 97 / 256 demi-tons.
inline double ds_vers_lfo_filtre(int p) noexcept { return p * 97 / 256.0 / (12 * std::log2(20000.0 / 20)) * 100; }

}  // namespace atelier::voix::filtres
