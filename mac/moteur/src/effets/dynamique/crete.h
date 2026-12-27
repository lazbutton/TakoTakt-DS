// TakoTakt Atelier : la vraie crête. Entre deux échantillons, l'onde que rendra le convertisseur peut
// monter plus haut que l'un et l'autre (jusqu'à 3 dB sur un sinus au quart de la fréquence, davantage sur
// du bruit). On la calcule en huit points par trame.
//
// Pourquoi pas Surech : ses filtres descendent dès 20 kHz, il lirait trop bas ce qui reste au-dessus (6 dB
// de moins à la moitié de la fréquence). Celui-ci est un sinus cardinal de 128 points sous une fenêtre de
// Kaiser : juste à 0,03 dB près jusqu'à 23 kHz à 48 kHz. Il n'a qu'à lire : rien de ce qu'il calcule ne
// s'entend.
#pragma once

#include <vector>

namespace atelier::effets::dynamique {

class CreteEntre {
public:
    static constexpr int DEMI = 64;         // son retard, en trames
    static constexpr int POINTS = 8;        // par trame, celle-ci comprise

    CreteEntre();
    void vider() noexcept [[clang::nonblocking]];
    // Prend une trame n, et rend pour chaque côté la crête entre les trames n − DEMI et n − DEMI + 1 (la
    // première comprise). « entre » faux : la seule trame n − DEMI.
    void lire(double gauche, double droite, bool entre, double& crete_g, double& crete_d) noexcept [[clang::nonblocking]];

private:
    static constexpr int TAILLE = 2 * DEMI;
    typedef double Points __attribute__((vector_size(POINTS * sizeof(double))));

    std::vector<Points> h_;             // h_[k][j] : la part de la trame k de la fenêtre dans le point j
    std::vector<double> g_, d_;         // les TAILLE dernières trames, écrites deux fois : toujours d'un seul tenant
    int ou_ = 0;
};

}  // namespace atelier::effets::dynamique
