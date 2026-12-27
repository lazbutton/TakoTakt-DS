// TakoTakt Atelier : un son du Lab (.son) pour les essais, écrit par le code de la DS (fichier_son.c).
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <numbers>
#include <vector>

extern "C" {
#include "fichier_son.h"
}

namespace atelier::essais {

struct SonDEssai {
    std::vector<int> racines = {60};        // une zone chacune ; chacune joue jusqu'à mi-chemin de la suivante
    int canaux = 1;
    int frequence = FSON_FREQ_BASSE;
    bool boucle = true;
    int harmoniques = 12;
    bool table = false;
    const std::uint8_t* nuage = nullptr;
    const patch_t* patch = nullptr;
};

// Chaque zone tient la note de sa racine : une montée de 12 ms, puis une demi-seconde qui boucle sur un nombre entier de
// cycles. En stéréo, la droite n'a que la moitié du niveau de la gauche.
inline std::vector<std::uint8_t> son_d_essai(const SonDEssai& e = {}) {
    // La fréquence où la console relit vraiment ce son : son bus divisé par 1024 ou 2048.
    const double fs = 33513982.0 / (e.frequence == FSON_FREQ_BASSE ? 2048 : 1024);
    std::vector<std::vector<std::int16_t>> ech;
    fson_sample_t s{};
    s.frequence = static_cast<std::uint16_t>(e.frequence);
    s.canaux = static_cast<std::uint8_t>(e.canaux);
    s.nb_zones = static_cast<std::uint8_t>(e.racines.size());
    for (std::size_t z = 0; z < e.racines.size(); z++) {
        const double hz = 440 * std::exp2((e.racines[z] - 69) / 12.0);
        const int cycles = std::max(1, static_cast<int>(hz / 2));
        const int boucle = static_cast<int>(std::lround(cycles * fs / hz)), tete = static_cast<int>(fs / 20);
        std::vector<std::int16_t> x;
        for (int i = 0; i < tete + boucle; i++) {
            const double phase = 2 * std::numbers::pi * cycles * (i - tete) / boucle;
            double v = 0;
            for (int k = 1; k <= e.harmoniques && k * hz < 0.4 * fs; k++) v += std::sin(k * phase) / k;
            v *= 0.4 * std::min(1.0, i / (0.012 * fs));
            for (int c = 0; c < e.canaux; c++) x.push_back(static_cast<std::int16_t>(std::lround(32767 * v * (c == 0 ? 1 : 0.5))));
        }
        const bool derniere = z + 1 == e.racines.size();
        s.zones[z] = {static_cast<std::uint8_t>(e.racines[z]), 0, static_cast<std::uint8_t>(derniere ? 127 : (e.racines[z] + e.racines[z + 1]) / 2),
                      static_cast<std::uint32_t>(e.boucle ? tete : tete + boucle), static_cast<std::uint32_t>(e.boucle ? boucle : 0)};
        ech.push_back(std::move(x));
    }
    patch_t neutre{};
    std::memcpy(&neutre, &PREREGLAGES[0].patch, sizeof neutre);
    const fson_table_t table{64, 16};
    fson_son_t son{};
    son.nom = "Essai";
    son.patch = e.patch != nullptr ? e.patch : &neutre;
    son.sample = &s;
    for (std::size_t z = 0; z < ech.size(); z++) son.zones[z] = ech[z].data();
    son.grain = e.nuage;
    son.table = e.table ? &table : nullptr;
    std::vector<std::uint8_t> o;
    const fson_etat_t etat = fson_ecrire(&son, [](void* ctx, const void* octets, std::uint32_t n) {
        const auto* b = static_cast<const std::uint8_t*>(octets);
        auto& vers = *static_cast<std::vector<std::uint8_t>*>(ctx);
        vers.insert(vers.end(), b, b + n);
        return true;
    }, &o);
    if (etat != FSON_OK) o.clear();
    return o;
}

}  // namespace atelier::essais
