// TakoTakt Atelier : ce que les essais des effets de mouvement ajoutent au banc et aux outils de la couleur.
#pragma once

#include <cstddef>
#include <string>

#include "effets/couleur/outils_couleur.h"

namespace atelier::banc::mouvement {

using couleur::des_deux;
using couleur::EffetNu;
using couleur::Reglages;

inline constexpr const char* EFFETS[] = {"chorus", "flanger", "phaser", "tremolo", "vibrato", "rotatif", "hachoir"};

// Le souffle d'une ligne à retard qui bouge : ce que l'effet ajoute à un sinus et qui n'est pas son mouvement.
// Mené par une horloge de VITESSE_SOUFFLE (trois cases du spectre), un son pur ne donne que des raies à un
// multiple de trois cases de la sienne : tout le reste (l'erreur de lecture, ce qui se replie, un bruit) tombe
// ailleurs, et se compte. Toute cette énergie, jusqu'à 20 kHz, par rapport à celle du son, en dB ; le pire des
// deux côtés. L'effet doit être linéaire (pas de saturation).
inline constexpr double VITESSE_SOUFFLE = 3 * 48000.0 / couleur::N_EXACT;     // 8,79 Hz
double souffle_db(const std::string& module, const Reglages& reglages, double hz);

// Le volume d'un effet qui ne fait que cela, trame par trame : ce qu'il fait d'une valeur constante de 1.
Son volume(EffetNu& e, std::size_t trames, int lot = LOT_MAX);

}  // namespace atelier::banc::mouvement
