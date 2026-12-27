// TakoTakt Atelier : les seize motifs du Hachoir, de seize pas chacun (x : ouvert). L'écran les dessine d'après
// cette table : hachoir.motif vaut de 1 à 16.
#pragma once

#include <cstdint>

namespace atelier::effets::mouvement {

inline constexpr int MOTIFS = 16, PAS_MOTIF = 16;
inline constexpr const char* DESSINS_MOTIFS[MOTIFS] = {
    "xxxxxxxxxxxxxxxx",     //  1 : chaque pas
    "x.x.x.x.x.x.x.x.",     //  2 : un sur deux
    ".x.x.x.x.x.x.x.x",     //  3 : à contretemps
    "x...x...x...x...",     //  4 : les temps
    "..x...x...x...x.",     //  5 : entre les temps
    "xxx.xxx.xxx.xxx.",     //  6
    "x.xxx.xxx.xxx.xx",     //  7 : le galop
    "xx.xx.xx.xx.xx.x",     //  8 : trois pas contre quatre
    "x..x..x.x..x..x.",     //  9 : 3, 3, 2
    "x..x..x..x..x...",     // 10 : 3, 3, 3, 3, 4
    "x..x..x...x.x...",     // 11 : la clave
    "x..x...x..x.x...",     // 12 : la clave de rumba
    "xxxx....xxxx....",     // 13 : un temps sur deux
    "xxxxxxxxxxxx....",     // 14 : le dernier temps manque
    "x.x.xx.xx.x.xx.x",     // 15
    "xxxxxx.x.xx.xxx.",     // 16
};
// Le pas « k » (0 à 15) du motif « m » (0 à 15) : le bit k.
constexpr std::uint16_t masque_motif(int m) noexcept {
    unsigned v = 0;
    for (int k = 0; k < PAS_MOTIF; k++)
        if (DESSINS_MOTIFS[m][k] == 'x') v |= 1u << k;
    return static_cast<std::uint16_t>(v);
}

}  // namespace atelier::effets::mouvement
