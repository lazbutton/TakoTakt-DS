// TakoTakt Atelier : les corrections qui ôtent le repliement d'un saut et d'une cassure.
//
// Une onde calculée « naïvement » (sa valeur exacte à chaque échantillon) se replie dès qu'elle saute
// (une scie, un carré, une synchro) ou qu'elle casse (un triangle, un coude). Ici, chaque saut et chaque
// cassure sont remplacés par ce qu'ils seraient après un filtre : la spline cubique (B-spline d'ordre 3),
// large de quatre échantillons. On ajoute donc au signal naïf, sur les deux échantillons d'avant et les
// deux d'après, la différence entre le saut lissé et le saut brut : le « résidu ».
//
// Ce que cela donne, pour un saut placé n'importe où entre deux échantillons : son spectre est celui
// du saut idéal multiplié par sinc⁴(f / fréquence haute). Ce qui se replierait dans ce qu'on entend
// (à moins de 20 kHz d'un multiple de la fréquence haute) tombe dans les zéros d'ordre 4 du sinc : à
// 384 kHz, 101 dB de moins au pire. Le prix : 0,04 dB de moins à 10 kHz, 0,15 dB à 20 kHz.
//
// Les deux échantillons « d'avant » veulent un retard : le son de la voix sort deux échantillons hauts
// plus tard (5 µs), le même pour tout ce qu'elle mélange.
#pragma once

#include <algorithm>

namespace atelier::voix::osc {

// Les échantillons de retard, et ceux qu'une correction touche.
inline constexpr int RETARD = 2;
inline constexpr int PORTEE = 4;

// Les quatre valeurs du résidu d'un saut d'une unité, et de celui d'une cassure d'une unité de pente par
// échantillon, survenus « tau » échantillon avant l'échantillon courant (0 ≤ tau ≤ 1). Dans l'ordre :
// l'échantillon d'il y a deux, d'il y a un, le courant, le suivant.
struct Residus {
    double saut[PORTEE];
    double cassure[PORTEE];
};

inline Residus residus(double tau) noexcept [[clang::nonblocking]] {
    const double t = std::clamp(tau, 0.0, 1.0), u = 1 - t;
    const double t2 = t * t, u2 = u * u;
    Residus r;
    // Le saut : l'intégrale de la spline, moins la marche. Impair autour du saut.
    r.saut[0] = t2 * t2 * (1.0 / 24);
    r.saut[1] = 0.5 - u * (2.0 / 3 - u2 * (1.0 / 3 - u * 0.125));
    r.saut[2] = -0.5 + t * (2.0 / 3 - t2 * (1.0 / 3 - t * 0.125));
    r.saut[3] = -u2 * u2 * (1.0 / 24);
    // La cassure : l'intégrale du précédent. Pair autour de la cassure.
    r.cassure[0] = t2 * t2 * t * (1.0 / 120);
    r.cassure[1] = 7.0 / 30 - u * 0.5 + u2 * (1.0 / 3 - u2 * (1.0 / 12 - u * (1.0 / 40)));
    r.cassure[2] = 7.0 / 30 - t * 0.5 + t2 * (1.0 / 3 - t2 * (1.0 / 12 - t * (1.0 / 40)));
    r.cassure[3] = u2 * u2 * u * (1.0 / 120);
    return r;
}

}  // namespace atelier::voix::osc
