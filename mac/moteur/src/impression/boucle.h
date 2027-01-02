// TakoTakt Atelier : une boucle imprimée, prête à jouer (S642).
#pragma once

#include <cstddef>
#include <cstdint>
#include <memory>
#include <span>
#include <vector>

namespace atelier::impression {

// Le raccord de sa couture, et celui du lecteur quand il saute : 5 ms.
inline constexpr double FONDU_S = 0.005;
inline constexpr int VARIATIONS = 16;
// Deux minutes : seize accords de quatre mesures à 120 en font une et demie avec un motif qui n'y tombe pas juste.
inline constexpr double SECONDES_MAX = 120;

struct Boucle {
    // Ce que lit le filtre du lecteur de part et d'autre : la boucle y continue, en tournant.
    static constexpr int MARGE = 72;
    std::vector<std::int16_t> son;      // (MARGE + trames + MARGE) × 2 côtés
    int trames = 0;
    double frequence = 48000;
    double impulsions = 96;             // ce qu'elle dure dans le morceau
    double gain = 1;                    // d'un entier à sa valeur
};

// La fin du son passe dans son début en FONDU_S : « suite » est ce qui vient après elle. Sur place.
void raccorder(std::span<float> entrelace, std::span<const float> suite, double frequence);

// Les champs du message piste_imprimee, hors de ses adresses. Nul : illisible, trop longue, ou pas de la durée qu'elle dit.
std::shared_ptr<const Boucle> boucle_de(std::span<const std::uint8_t> aac, std::uint32_t impulsions, std::uint32_t trames, std::uint32_t tete, double gain_db);

}  // namespace atelier::impression
