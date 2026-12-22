// TakoTakt Atelier : refaire l'écho de la DS avec l'Écho. Pour l'import des sons (S14), qui le pose sur le
// retour Écho, et pour l'essai qui le mesure contre le cœur de la console (essais/effets/espace/echo_ds.cpp).
//
// L'écho de la DS (source/coeur/rendu.itcm.arm.c, echo_bloc) : un écho croisé. Ce que les pistes lui envoient
// va à gauche, la gauche nourrit la droite, la droite nourrit la gauche, et un passe-bas d'un pôle assombrit
// chaque tour. Avec l'Écho de l'Atelier :
//
//   echo.synchro     1
//   echo.temps_pas   echo_temps                       (les mêmes pas, de 1 à 16)
//   echo.croise      1
//   echo.retour      ds_vers_retour(echo_retour)      (en %)
//   echo.coupe_haut  ECHO_DS_COUPE_HAUT_HZ
//   echo.coupe_bas   20 Hz (rien), echo.derive 0, echo.efface 0
//   echo.melange     100 %                             (sur un retour, on n'entend que l'écho)
//
// et, hors de l'effet : le volume du retour Écho vaut ds_vers_niveau_db(echo_niveau), l'envoi d'une piste
// ds_vers_niveau_db(P_ECHO × 128 / 127) (le gain d'une valeur sur 128).
#pragma once

#include <algorithm>
#include <cmath>

namespace atelier::effets::espace {

// echo_retour (0 à 127) → echo.retour, en % : la DS le ramène à 115 au plus, sur 128 (synthe_echo).
constexpr double ds_vers_retour(int echo_retour) noexcept { return (std::clamp(echo_retour, 0, 127) * 115 / 127) / 128.0 * 100; }

// Le passe-bas de la boucle de la DS (y += (x − y) × 5 / 8, à 32 728,5 Hz) perd 3 dB à 5 579 Hz. Le coupe-haut
// de l'Écho, à cette fréquence, le refait à 0,2 dB près par tour jusqu'à 6 kHz ; au-dessus, il coupe plus
// (1,6 dB de plus à 10 kHz, 4,4 à 14 kHz) : les répétitions de l'Atelier sont un peu plus sombres tout en
// haut.
inline constexpr double ECHO_DS_COUPE_HAUT_HZ = 5579;

// Un niveau de la DS sur 128 (echo_niveau, ou l'envoi d'une piste) → des dB. −∞ à 0.
inline double ds_vers_niveau_db(int sur_128) noexcept { return sur_128 <= 0 ? -1e9 : 20 * std::log10(sur_128 / 128.0); }

// Le temps de l'écho de la DS, en trames de la DS (sequenceur.c, seq_appliquer) : une double croche comptée en
// trames entières, fois echo_temps. Elle arrondit donc chaque pas vers le bas : son écho est en avance sur la
// grille d'au plus echo_temps trames (0,5 ms pour seize pas), celui de l'Atelier tombe dessus. Pour le refaire
// à la trame : echo.synchro 0 et echo.temps = ds_temps_ms.
constexpr int ds_temps_trames(int tempo, int echo_temps) noexcept {
    constexpr unsigned long long HORLOGE = 33513982, PAR_TRAME = 1024;
    const unsigned long long impulsion = HORLOGE * 60 * (65536 / PAR_TRAME) / (static_cast<unsigned long long>(tempo) * 24);
    return std::clamp(static_cast<int>((impulsion * 6) >> 16) * echo_temps, 1, 32767);
}
constexpr double ds_temps_ms(int tempo, int echo_temps) noexcept { return ds_temps_trames(tempo, echo_temps) * 1000.0 * 1024 / 33513982; }

}  // namespace atelier::effets::espace
