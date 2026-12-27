// TakoTakt Atelier : l'état d'un plugin, tel qu'il voyage et se garde : les octets d'un fichier .vstpreset, le format que
// publie Steinberg et que lisent les autres hôtes. Un en-tête (« VST3 », 1, la classe du plugin, où est la table), les états
// bout à bout, puis la table : « Comp », celui du calcul, « Cont », celui de la fenêtre.
#pragma once

#include <cstddef>
#include <cstdint>
#include <span>
#include <string>
#include <vector>

namespace atelier::plugins {

// Au-delà, il ne se donne ni ne se lit. La prise du moteur garde 4 Mo d'avance au plus, et lâche l'app après
// (lien/serveur.cpp) : un état doit y tenir entier.
inline constexpr std::size_t ETAT_MAX = 3u << 20;

std::vector<std::uint8_t> ecrire_etat(const std::string& id, std::span<const std::uint8_t> calcul, std::span<const std::uint8_t> fenetre);

struct EtatLu {
    std::string id;
    std::span<const std::uint8_t> calcul, fenetre;      // dans les octets donnés ; vides : il n'y en avait pas
};
// Faux : ce n'est pas un état. Les octets viennent d'un fichier de l'utilisateur, ou d'ailleurs : rien n'est cru.
bool lire_etat(std::span<const std::uint8_t> octets, EtatLu& lu);

}  // namespace atelier::plugins
