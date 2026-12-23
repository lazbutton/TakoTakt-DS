// TakoTakt Atelier : la forme d'un fondu court. En ligne droite, un fondu de 5 ms fait un angle à chaque bout :
// sous un son grave tenu, il s'entend au-dessus de 3,5 kHz, à −70 ou −85 dB. En S, sans angle, sous −95.
#pragma once

namespace atelier::mixage {

// De 0 à 1, pour une avance de 0 à 1 ; plat aux deux bouts, et juste au bit près à 0 et à 1.
constexpr double doux(double avance) noexcept { return avance * avance * (3 - 2 * avance); }

}  // namespace atelier::mixage
