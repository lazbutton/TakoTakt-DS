// TakoTakt Atelier : à quels réglages de l'Atelier répondent les enveloppes et le LFO d'un son de la DS.
// Pour l'import (S14). « p » est la valeur du réglage de la DS, de 0 à 127 (P_AA, P_AD, P_LFO_VITESSE…).
//
// Mesuré contre son cœur (essais/voix/modulation/ds.cpp). Ce que la DS calcule :
//   - ses durées vont de 1 ms à 10 s, ×10 000 en 127 crans ; elle les compte à 32 768 Hz mais sort son
//     son à 32 728,5 : tout dure 1,0012 fois plus, tout LFO tourne d'autant moins vite ;
//   - l'attaque est droite, de la valeur en cours ; elle rejoint le palier d'autant plus tôt ;
//   - le déclin et la relâche perdent 60 dB dans leur durée, et s'arrêtent à −66 dB : une exponentielle
//     qui n'atteint jamais son but. Celle de l'Atelier l'atteint au bout de sa durée : pour garder la même
//     pente, elle dure 1,2 fois plus et se creuse de 20 %.
#pragma once

#include <algorithm>
#include <cmath>

namespace atelier::modulation::ds {

// La fréquence où la DS calcule, et celle où elle joue (le bus divisé par 1 024).
inline constexpr double HORLOGE = 32768.0 / (33513982.0 / 1024);

inline double duree_ms(int p) noexcept { return std::pow(10000.0, p / 127.0) * HORLOGE; }

struct Enveloppe {
    double attaque = 0, declin = 0, relache = 0;        // ms
    double maintien = 0;                                // %
    double courbe = 0, courbe_attaque = 0;              // %
};
// Les quatre réglages d'une enveloppe de la DS (P_AA, P_AD, P_AS, P_AR, ou ceux du filtre).
inline Enveloppe enveloppe(int attaque, int declin, int maintien, int relache) noexcept {
    constexpr double DUREE_MAX = 10000;
    const double d = duree_ms(declin), r = duree_ms(relache);
    // Au-delà de 8 s la durée ne peut plus s'allonger de 1,2 : la courbe se creuse d'autant moins.
    const double fois = std::clamp(DUREE_MAX / std::max(d, r), 1.0, 1.2);
    Enveloppe e;
    e.attaque = std::min(DUREE_MAX, duree_ms(attaque));
    e.declin = std::min(DUREE_MAX, d * fois);
    e.relache = std::min(DUREE_MAX, r * fois);
    e.maintien = maintien * 100 / 127.0;
    e.courbe = 100 * (1 - fois);
    return e;
}

struct Lfo {
    int forme = 4;              // lfo.forme
    double phase = 0;           // degrés
    double vitesse = 2;         // Hz
};
// P_LFO_FORME (Tri., Carré, Scie, Hasard, Sinus, Rampe, Dérive, Pompe) et P_LFO_VITESSE. Ce qu'il mène
// passe par des fils, « Autour ». La dérive est un hasard lissé (lfo.lissage, à l'import) ; la pompe, qui
// remonte vite puis se pose, une scie qui monte : l'Atelier n'a pas sa courbe.
inline Lfo lfo(int forme, int vitesse) noexcept {
    Lfo l;
    // Son triangle part d'en haut ; sa scie descend, sa rampe monte.
    l.forme = forme == 2 ? 5 : forme == 5 || forme == 7 ? 2 : forme == 6 ? 3 : std::clamp(forme, 0, 4);
    l.phase = forme == 0 ? 90 : 0;
    l.vitesse = std::max(0.05, 0.05 * std::pow(400.0, vitesse / 127.0) / HORLOGE);
    return l;
}

}  // namespace atelier::modulation::ds
