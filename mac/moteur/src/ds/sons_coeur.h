// TakoTakt Atelier : un son du Lab tel que le lit le synthé de la DS. Pour qui touche au cœur (sons.cpp, console.cpp).
#pragma once

#include <cstdint>
#include <vector>

#include "ds/sons.h"

extern "C" {
#include "fichier_son.h"
#include "sample.h"
}

namespace atelier::ds {

struct SonDuLab::Coeur {
    std::vector<std::vector<std::int16_t>> zones;       // leurs échantillons, que « sample » désigne
    sample_t sample{};
    fson_tempo_t tempo{};                               // milli_bpm à 0 : sans
};

}  // namespace atelier::ds
