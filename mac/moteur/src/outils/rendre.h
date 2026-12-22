// TakoTakt Atelier : le rendu hors ligne d'un projet de la DS dans un WAV.
//
// La console DS, remise à neuf, joue le projet depuis son début ; le rééchantillonneur l'amène à la
// fréquence voulue. Aucune horloge, aucun fil, aucun hasard qui ne soit semé : le même projet donne
// le même fichier, octet pour octet. La première trame du fichier est la première de la lecture.
#pragma once

#include <cstdint>
#include <functional>
#include <span>
#include <string>
#include <vector>

#include "outils/wav.h"

namespace atelier::outils {

struct Rendu {
    std::uint32_t frequence = 48000;
    FormatWav format = FormatWav::entier24;
    int mesures = 0;            // 0 : un tour du morceau (ConsoleDS::tour)
    bool pistes = false;        // un fichier par piste qui s'entend, dans le dossier « vers »
};

struct Rendus {
    std::vector<std::string> fichiers;
    double secondes = 0;        // la durée d'un fichier
    double crete = 0;           // la plus haute valeur (1 : 0 dB)
    std::uint64_t ecretees = 0;
    int mesures = 0;
};

inline constexpr std::uint32_t FREQUENCE_MIN = 8000, FREQUENCE_MAX = 384000;
// Après la dernière mesure, les notes et l'écho s'éteignent : au plus ce temps, puis un fondu.
inline constexpr double QUEUE_MAX_S = 30;
inline constexpr double FONDU_S = 1;

// Reçoit la part faite, de 0 à 1 ; rend faux pour abandonner (il ne reste alors aucun fichier entamé).
using Avance = std::function<bool(double)>;

// Rend le projet dans « vers ».
bool rendre(std::span<const std::uint8_t> sds, const std::string& vers, const Rendu& quoi, Rendus& faits,
            std::string& pourquoi, const Avance& avance = {});

}  // namespace atelier::outils
