// TakoTakt Atelier : l'écriture d'un fichier WAV stéréo, en 16 ou 24 bits, ou en 32 bits flottants.
//
// Il s'écrit à côté (« nom.wav.partiel ») et ne prend son nom qu'une fois complet : un rendu arrêté
// ou raté n'abîme pas le fichier d'avant.
#pragma once

#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>

#include "noyau/outils.h"

namespace atelier::outils {

enum class FormatWav { entier24, flottant32, entier16 };

class EcritureWav {
public:
    EcritureWav() = default;
    ~EcritureWav();         // pas terminé : rien ne reste
    EcritureWav(const EcritureWav&) = delete;
    EcritureWav& operator=(const EcritureWav&) = delete;

    // « dispersion » (le tramage) : en 16 ou 24 bits, un bruit d'un dernier chiffre (triangulaire, semé : le même
    // fichier à chaque fois) est ajouté avant d'arrondir. L'erreur devient un souffle constant, à −144,5 dB en 24 bits
    // et à −96,3 dB en 16, au lieu de suivre le son : la fin d'une réverbe s'y perd sans grésiller. Le silence, lui,
    // reste le silence.
    bool ouvrir(const std::string& chemin, std::uint32_t frequence, FormatWav format, std::string& pourquoi, bool dispersion = false);
    // De −1 à 1. En 16 et 24 bits, arrondi au plus proche, et ce qui dépasse est écrêté ; en 32 bits
    // flottants, rien n'est touché.
    bool ecrire(const double* gauche, const double* droite, std::size_t n);
    bool terminer(std::string& pourquoi);

    std::uint64_t trames() const { return trames_; }
    std::uint64_t ecretees() const { return ecretees_; }    // valeurs coupées à ±1 (16 et 24 bits)
    double crete() const { return crete_; }                 // la plus haute valeur reçue

private:
    bool entete();

    std::string chemin_, partiel_;
    std::FILE* f_ = nullptr;
    std::uint32_t frequence_ = 0;
    FormatWav format_ = FormatWav::entier24;
    std::uint64_t trames_ = 0, ecretees_ = 0;
    double crete_ = 0;
    bool rate_ = false, dispersion_ = false;
    Hasard hasard_;
    std::vector<std::uint8_t> tampon_;
};

}  // namespace atelier::outils
