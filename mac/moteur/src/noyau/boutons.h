// TakoTakt Atelier : les huit places d'un emplacement qui porte un plugin (S640). Une place est un réglage du registre
// (plugin.bouton1 à plugin.bouton8) qui peut tenir un bouton du plugin, et vaut alors sa valeur, de 0 à 1. Les fils, les
// verrous, les macros mènent le réglage comme n'importe quel autre ; ce qu'il vaut à chaque trame va au plugin (effets/plugin.h).
#pragma once

#include <array>
#include <cstdint>

#include "registre_gen.h"

namespace atelier {

inline constexpr int PLACES = 8;
static_assert(reg::id::plugin_bouton8 == reg::id::plugin_bouton1 + PLACES - 1);

// Le réglage de cette place, et la place de ce réglage (−1 : ce n'en est pas un).
constexpr std::uint16_t reglage_de_la_place(int k) noexcept { return static_cast<std::uint16_t>(reg::id::plugin_bouton1 + k); }
constexpr int place_du_reglage(std::uint16_t id) noexcept { return id >= reg::id::plugin_bouton1 && id <= reg::id::plugin_bouton8 ? id - reg::id::plugin_bouton1 : -1; }

struct BoutonTenu {
    bool tient = false;             // faux : rien n'en part
    std::uint32_t bouton = 0;       // son numéro dans le plugin
    std::uint32_t crans = 0;        // 0 : continu ; sinon les pas entre le bas et le haut de sa course
    bool operator==(const BoutonTenu&) const = default;
};

// Ce que tiennent les huit à partir de maintenant. « poser » : un bit par place dont le réglage prend sa valeur, d'un coup :
// celui du bouton qu'elle vient de prendre, ou qu'on a tourné chez le plugin.
struct BoutonsTenus {
    std::array<BoutonTenu, PLACES> boutons{};
    std::array<double, PLACES> valeurs{};
    std::uint8_t poser = 0;
};

}  // namespace atelier
