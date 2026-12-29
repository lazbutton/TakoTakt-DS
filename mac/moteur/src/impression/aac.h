// TakoTakt Atelier : l'AAC du système (AudioToolbox), le même sur le Mac et sur l'iPhone (S642).
//
// Le son est stéréo, les deux côtés entrelacés. Les octets sont des trames ADTS, bout à bout : un fichier .aac ordinaire.
// Hors du fil du son : un convertisseur s'y construit.
#pragma once

#include <cstddef>
#include <cstdint>
#include <span>
#include <vector>

namespace atelier::impression {

// Ce que le codeur met de lui-même devant le son, en trames : toujours autant, mesuré sur vingt bras (impression/aac.cpp).
inline constexpr int AMORCE = 2112;
inline constexpr int DEBIT = 256'000;

// Vide : le système n'a pas voulu.
std::vector<std::uint8_t> coder_aac(std::span<const float> entrelace, double frequence, int debit = DEBIT);

struct Decode {
    double frequence = 0;
    std::vector<float> son;     // tout ce que rend le décodeur, amorce comprise ; vide : illisible
};
// « trames_max » : au-delà, c'est illisible, et rien ne se décode.
Decode decoder_aac(std::span<const std::uint8_t> octets, std::size_t trames_max);

}  // namespace atelier::impression
