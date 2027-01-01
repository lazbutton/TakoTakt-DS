// TakoTakt Atelier : la queue de chaque effet d'espace, c'est-à-dire le temps qu'il sonne encore après la
// fin de son entrée, d'après ses réglages. Pour le mixage (S19), qui remplace les 30 s fixes de la chaîne
// par ce que chaque effet annonce ; et pour les essais, qui vérifient ces durées contre le son.
//
// Chaque fonction rend des secondes : au bout, ce qui reste est à 100 dB sous ce qui sonnait. SANS_FIN :
// l'effet ne s'arrête pas de lui-même (un écho à 100 % de retour, un gel).
#pragma once

#include <algorithm>
#include <cmath>
#include <iterator>

namespace atelier::effets::espace::queues {

inline constexpr double SANS_FIN = 1e9;
inline constexpr double BAS_DB = 100;           // « éteint » : 100 dB plus bas

// ---- L'Écho.
inline constexpr double ECHO_TEMPS_MAX_S = 4;       // la ligne à retard ; un temps plus long est divisé par deux
inline constexpr double ECHO_RETARD_MIN = 16;       // trames

// Le temps de l'écho, en trames : celui du réglage (en ms, ou en pas du morceau s'il est calé), ramené
// à une trame entière.
// Le côté droit vaut « part » fois le gauche (echo.droite et echo.ecart) ; à 1, le même nombre, au bit près.
inline double echo_trames(bool cale, double ms, double pas, double tempo, double frequence, double part = 1) noexcept [[clang::nonblocking]] {
    double trames = (cale ? pas * 15 / std::max(1.0, tempo) : 0.001 * ms) * frequence;
    while (trames > ECHO_TEMPS_MAX_S * frequence) trames *= 0.5;
    trames *= part;
    while (trames > ECHO_TEMPS_MAX_S * frequence) trames *= 0.5;
    return std::max(ECHO_RETARD_MIN, std::round(trames));
}
// Ce que dure le côté droit, sur le gauche : le rang du choix (echo.droite), et l'écart en %.
inline constexpr double ECHO_DROITE[] = {1, 1.0 / 4, 1.0 / 3, 1.0 / 2, 2.0 / 3, 3.0 / 4, 4.0 / 3, 3.0 / 2, 2};
inline double echo_part(double droite, double ecart_pct) noexcept [[clang::nonblocking]] {
    return ECHO_DROITE[std::clamp(static_cast<int>(droite), 0, static_cast<int>(std::size(ECHO_DROITE)) - 1)] * (1 + 0.01 * ecart_pct);
}
// « temps_s » : echo_trames / fréquence, du plus long des deux côtés. Chaque répétition vaut « retour » fois la précédente ; les filtres
// de la boucle ne font que raccourcir.
inline double echo(double temps_s, double retour_pct) noexcept {
    const double r = 0.01 * retour_pct;
    if (r >= 1) return SANS_FIN;
    if (r <= 0) return temps_s;
    return temps_s * (1 + std::ceil(BAS_DB / (-20 * std::log10(r))));
}

// ---- La Réverbe : son avance, ses premières réflexions et sa plus longue ligne (0,7 s au plus), puis sa
// durée, qui est celle de 60 dB.
inline double reverbe(double duree_ms, double avance_ms) noexcept { return 0.001 * avance_ms + 0.7 + 0.001 * duree_ms * BAS_DB / 60; }

// ---- Les Grains : un grain né à la fin de l'entrée va chercher jusqu'à position + écart en arrière, et
// dure sa taille. Gelés, ils ne s'arrêtent pas.
inline constexpr double GRAINS_POSITION_S = 2;      // position à 100 %
inline constexpr double GRAINS_ECART_S = 1;         // écart à 100 %
inline double grains(double taille_ms, double position_pct, double ecart_pct, bool gele) noexcept {
    if (gele) return SANS_FIN;
    return 0.01 * position_pct * GRAINS_POSITION_S + 0.01 * ecart_pct * GRAINS_ECART_S + 0.001 * taille_ms + 0.05;
}

// ---- Le Gel : gelé, il tient ; dégelé, il s'en va en « fondu ».
inline constexpr double GEL_FONDU_MIN_S = 0.005;
inline double gel(double fondu_ms, bool gele) noexcept { return gele ? SANS_FIN : std::max(GEL_FONDU_MIN_S, 0.001 * fondu_ms) + 0.01; }

// ---- Le Résonateur : sa durée est celle de 60 dB.
inline double resonateur(double duree_ms) noexcept { return 0.001 * duree_ms * BAS_DB / 60 + 0.05; }

// ---- La Largeur : son décalage, et son coupe-bas du côté.
inline double largeur(double decalage_ms) noexcept { return 0.001 * decalage_ms + 0.1; }

}  // namespace atelier::effets::espace::queues
