// TakoTakt Atelier : le garde-fou. Un échantillon qui n'est pas un nombre ne sort pas du moteur.
//
// Un seul suffirait à tout faire taire : un filtre, un retard, un limiteur le gardent pour toujours, et le général,
// où passe aussi la console, avec eux (S49). Chaque lot d'une tranche est donc jugé trois fois : ce que rend son
// instrument (ou ce qui y entre), ce qui sort de ses effets et de son fader, et le bout du général. Un lot qui n'est pas
// du son est remplacé par du silence ; ce qui l'a fait est vidé, et rejoue au lot suivant ; l'app l'apprend.
//
// Une somme par lot, pas un test par échantillon : un « pas un nombre » ou un infini la rend fausse à lui seul. Elle
// refuse aussi un nombre démesuré, qui n'est pas du son non plus et qu'un filtre mettrait des minutes à oublier.
#pragma once

#include <cmath>
#include <cstdint>

namespace atelier::garde {

// Où, dans une tranche. Un bit chacun : le protocole dit leur rang (son_ecarte.etage).
enum Etage : std::uint8_t { INSTRUMENT = 1, EFFETS = 2, BOUT = 4 };

// La somme des valeurs absolues d'un lot : 140 dB au-dessus de la pleine échelle, seize fois de suite.
inline constexpr double DEMESURE = 1.6e8;

// Ce qui repart à neuf a ce temps devant lui avant de recommencer (en secondes) : ce qui retomberait en panne à chaque
// lot ne doit pas passer tout le temps du fil du son à se vider. Son lot, lui, est toujours écarté.
inline constexpr double REPIT_S = 0.1;

inline bool est_du_son(const double* x, int n) noexcept [[clang::nonblocking]] {
#pragma clang fp reassociate(on)
    double s = 0;
    for (int i = 0; i < n; i++) s += std::fabs(x[i]);
    return s < DEMESURE;        // faux aussi pour un « pas un nombre »
}

}  // namespace atelier::garde
