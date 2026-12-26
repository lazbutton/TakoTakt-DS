// TakoTakt Atelier : le sample d'un fût (S305).
//
//   echantillon_de(octets, …)   le prépare hors du fil du son : ses copies filtrées, une par octave
//   LectureEchantillon          le lit dans un coup, à la fréquence de la carte, plus vite ou moins vite, dans un sens ou l'autre
//
// Lu par un sinus cardinal sous une fenêtre de Kaiser. À sa hauteur et à la fréquence de la carte, chaque trame tombe sur
// une des siennes : il ressort au bit près. Plus grave, ses images restent sous −100 dB. Plus aigu, sa bande se resserre
// par quarts d'octave jusqu'au double, puis la lecture passe à la copie de l'octave du dessous : rien ne se replie.
#pragma once

#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>

#include "noyau/bloc.h"

namespace atelier::batterie {

struct Echantillon {
    static constexpr double SECONDES_MAX = 4, FREQUENCE_MIN = 8000, FREQUENCE_MAX = 192000;
    static constexpr int MARGE = 72;                    // le silence de chaque côté : ce que lit le filtre au plus large
    static constexpr int OCTAVES = 5;
    struct Octave {
        std::vector<float> cotes[2];                    // MARGE + n + MARGE
    };
    double frequence = 48000;
    int canaux = 1, n = 0;                              // n : ses trames
    bool commence_net = false, finit_net = false;       // il ne part pas, ou ne finit pas, du silence
    std::vector<Octave> octaves;                        // la première est l'original
};

// Tant d'octets, à cette fréquence et sur tant de canaux, font-ils un sample qu'on sait lire ?
bool echantillon_lisible(std::size_t taille, double frequence, int canaux);
// Des entiers de 16 bits, petit-boutistes, les canaux entrelacés. Nul : ce n'est pas un sample qu'on sait lire (aucune
// trame, une fréquence ou un nombre de canaux impossible, plus de quatre secondes).
std::shared_ptr<const Echantillon> echantillon_de(const std::uint8_t* octets, std::size_t taille, double frequence, int canaux);

// Ce que tient le fil du son : on le libère ailleurs, et le sample avec lui si plus personne d'autre ne le garde.
struct EchantillonTenu {
    std::shared_ptr<const Echantillon> son;
};

struct FiltreDeLecture;                                 // les coefficients de la lecture, les mêmes pour tous

// Les mêmes, à la hauteur d'un son ou plus bas, pour qui lit autre chose qu'un fût (voix/oscillateurs/sample.h) : 2 × moitie
// coefficients par place, « places » places d'une trame à la suivante, et une rangée de plus. La trame juste avant la
// place lue est au rang moitie − 1. À demander hors du fil du son.
struct RangeesDeLecture {
    const float* coefficients = nullptr;
    int moitie = 0, places = 0;
};
RangeesDeLecture rangees_de_lecture();

class LectureEchantillon {
public:
    // Hors du fil du son : la table du filtre se calcule la première fois, une pour tout le programme.
    void preparer(double frequence);
    // Une frappe : de « debut » à « fin » (0 à 100 % de sa longueur), ou de « fin » à « debut ».
    void commencer(const Echantillon* e, double debut, double fin, bool a_l_envers) noexcept [[clang::nonblocking]];
    // n trames de plus. « accord » : en demi-tons ; « declin » : la molette Decay (à 1 et au-dessus, il va à son bout ; en
    // dessous, il s'éteint plus tôt). « droite » n'est écrite que s'il est en stéréo.
    void lire(const double* accord, const double* declin, double* gauche, double* droite, int n) noexcept [[clang::nonblocking]];
    bool finie() const noexcept [[clang::nonblocking]] { return e_ == nullptr; }
    bool stereo() const noexcept [[clang::nonblocking]] { return e_ != nullptr && e_->canaux == 2; }
    const Echantillon* echantillon() const noexcept [[clang::nonblocking]] { return e_; }
    void lacher() noexcept [[clang::nonblocking]] { e_ = nullptr; }

private:
    const Echantillon* e_ = nullptr;
    const FiltreDeLecture* filtre_ = nullptr;
    double carte_ = 48000, base_ = 1;                   // ses trames par trame de la carte, à sa hauteur
    double ici_ = 0, bout_ = 0, sens_ = 1, longueur_ = 1;
    double age_ = 0, eteint_ = 0;                       // en trames de la carte ; ce que Decay lui a déjà ôté, en « 60 dB »
    bool monte_ = false, descend_ = false;              // une entrée, une sortie en fondu
    double accord_vu_ = 0, rapport_ = 1, declin_vu_ = 1, perte_ = 0;
};

}  // namespace atelier::batterie
