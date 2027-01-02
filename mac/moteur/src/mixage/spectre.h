// TakoTakt Atelier : ce que l'écran dessine du son : le spectre de chaque tranche, l'onde à chaque étage du
// fil. Calculé hors du fil du son, sur ce que ses prises ont gardé (prises.h).
#pragma once

#include <cstddef>
#include <memory>
#include <vector>

namespace atelier::mixage {

class Spectre {
public:
    // 64 bandes, larges chacune du sixième d'une octave, de 20 Hz à 20 kHz.
    static constexpr int BANDES = 64;
    static constexpr double DE_HZ = 20, A_HZ = 20000;
    static constexpr float SILENCE = -200;

    Spectre();
    ~Spectre();
    Spectre(const Spectre&) = delete;
    Spectre& operator=(const Spectre&) = delete;

    // Les trames qu'il lit à cette fréquence : 0,17 s au plus.
    static std::size_t trames(double frequence);
    // Des trames stéréo entrelacées. Rend l'énergie de chaque bande en dB : un sinus à pleine échelle des deux
    // côtés y fait 0 dB, dans sa bande ; du bruit rose, une ligne droite.
    std::vector<float> bandes(const float* son, double frequence);

private:
    struct Calcul;
    std::unique_ptr<Calcul> c_;
};

// Où prendre l'onde à dessiner : « periodes » périodes de la note, à partir d'un passage par zéro en montant,
// le dernier possible, pour que l'image ne court pas. Rend sa première trame (−1 : pas de quoi) ; « longueur » reçoit
// sa durée. « hz » : 0 si l'on n'en sait rien.
double place_de_l_onde(const std::vector<float>& son, double frequence, double hz, double& longueur);
// L'onde entre deux instants, en « points » points : 1, la pleine échelle. Un son poussé la dépasse, et cela se voit.
std::vector<float> onde(const std::vector<float>& son, double debut, double longueur, int points);

}  // namespace atelier::mixage
