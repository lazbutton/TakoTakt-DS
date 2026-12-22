// TakoTakt Atelier : de la fréquence de la DS (32 728,498… Hz) à celle de la carte, en 64 bits.
//
// Un sinus cardinal sous une fenêtre de Kaiser, polyphasé : 204 coefficients par échantillon, 512
// phases, et entre deux phases un polynôme de degré 3 sur les coefficients. Les visées, mesurées par
// les essais :
//   - plat à 0,01 dB près jusqu'à 15 kHz ;
//   - les images (ce que le calcul ajouterait au-dessus de 16 364 Hz, la moitié de la fréquence de la
//     DS) sous −120 dB, quel que soit le son qui entre ;
//   - un retard connu : la sortie n tombe exactement à l'instant n / fréquence du son d'entrée. Le
//     calcul doit seulement connaître l'avenir de MARGE trames de la DS (3,1 ms).
// Le rapport des deux fréquences se compte en entiers : rien ne dérive, même en des jours.
#pragma once

#include <cstddef>
#include <cstdint>
#include <vector>

namespace atelier::ds {

class Reechantillonneur {
public:
    // Vers cette fréquence (Hz, au millième près). Sous 32,7 kHz, il coupe plus bas : à la moitié de la
    // fréquence de sortie, pour que rien ne se replie.
    explicit Reechantillonneur(double frequence);

    double frequence() const { return frequence_; }
    // Les trames de la DS qu'il lui faut d'avance.
    int marge() const { return moitie_; }
    // Les sorties qu'au plus « entrees » trames de plus donneront.
    std::size_t sorties_au_plus(std::size_t entrees) const;

    // Repart du silence, à l'instant 0.
    void vider();
    // Prend n trames stéréo entrelacées en 16 bits, et écrit toutes les sorties qu'elles permettent
    // (de −1 à 1) ; rend leur nombre, sorties_au_plus(n) au plus.
    std::size_t passer(const std::int16_t* entree, std::size_t n, double* gauche, double* droite);

private:
    double frequence_;
    std::uint64_t num_, den_;       // trames d'entrée par trame de sortie
    int moitie_;                    // la moitié du filtre, en trames d'entrée
    std::vector<double> filtre_;    // une ligne de 2 × moitie_ coefficients par phase
    std::vector<double> gauche_, droite_;   // les dernières entrées
    std::size_t debut_ = 0;         // l'entrée juste avant l'instant de la prochaine sortie…
    std::uint64_t reste_ = 0;       // … et ce qui l'en sépare, sur den_
};

}  // namespace atelier::ds
