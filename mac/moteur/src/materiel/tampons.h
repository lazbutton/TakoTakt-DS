// TakoTakt Atelier : ce que le fil du son fait des tampons d'une carte, la même chose sur un Mac (sortie_coreaudio) et sur un
// iPhone (sortie_ios). S'essaie avec des tampons fabriqués (essais/materiel/rappel.cpp).
#pragma once

#include <cstdint>

#include <CoreAudioTypes/CoreAudioTypes.h>

#include "materiel/rappel.h"

namespace atelier::materiel {

// Les deux canaux où va le stéréo, comptés à partir de 1 dans tous les tampons d'une carte mis bout à
// bout. Une carte à un seul canal : les deux sont le même, qui reçoit la moyenne des côtés.
struct Canaux {
    std::uint32_t gauche = 1, droite = 2;
};

// Le fil du son : tous les tampons à zéro, puis le stéréo dans ses deux canaux.
void remplir_tampons(AudioBufferList* tampons, Canaux canaux, Rappel& rappel) noexcept [[clang::nonblocking]];

// Un iPhone ne prévient pas quand il a manqué un tour, comme le fait un Mac : cela se lit à l'heure de ses appels, qui saute.
// Au fil du son ; repartir() quand il ne tourne pas.
class SuiteDesAppels {
public:
    void repartir() noexcept { attendue_ = -1; }
    // « ou » : la trame de la carte où commence cet appel de n trames. Vrai : des trames ont manqué depuis le précédent.
    bool saute(double ou, std::uint32_t n) noexcept [[clang::nonblocking]] {
        const bool oui = attendue_ >= 0 && ou > attendue_ + 0.5;
        attendue_ = ou + n;
        return oui;
    }

private:
    double attendue_ = -1;
};

}  // namespace atelier::materiel
