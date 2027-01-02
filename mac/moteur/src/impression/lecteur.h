// TakoTakt Atelier : il joue les boucles imprimées d'une piste, à la place où en est le morceau (S642).
//
// Le séquenceur dit la place à chaque double croche. Si le lecteur y est déjà (le tempo de l'impression), il n'y change rien,
// et la boucle passe d'un bout à l'autre telle quelle ; sinon il y va, en 5 ms. Sans nouvelle de lui, il s'éteint de même.
//
// Tout est dans le fil du son, sauf preparer().
#pragma once

#include <array>
#include <memory>

#include "batterie/echantillon.h"
#include "impression/boucle.h"
#include "mixage/ligne_retard.h"
#include "noyau/bloc.h"

namespace atelier::impression {

struct BoucleTenue;

class Lecteur {
public:
    void preparer(double frequence, int retard_max);
    // Prend cette boucle (nulle : plus de boucle pour cette variation), et rend celle d'avant, à libérer ailleurs. Celle qui
    // jouait finit en 5 ms ; la suivante part à la prochaine place.
    const BoucleTenue* poser(int variation, const BoucleTenue* b) noexcept [[clang::nonblocking]];
    // Le morceau est à cette place, en impulsions depuis son début, et la piste joue cette variation (hors de 0 à 15 : elle se
    // tait). Vaut pour une double croche.
    void placer(int variation, double place) noexcept [[clang::nonblocking]];
    void taire() noexcept [[clang::nonblocking]] { couper(); }
    // Ce que retarde l'instrument de la piste : l'imprimé l'attend, pour tomber avec lui.
    void attendre(int retard) noexcept [[clang::nonblocking]] { attente_.viser(retard); }
    // Rien ne sort ni ne sortira avant une autre place.
    bool au_repos() const noexcept [[clang::nonblocking]] { return b_ == nullptr && fin_reste_ == 0 && calme_ > attente_.retard(); }
    // n trames de plus (LOT_MAX au plus), ajoutées à ce qui est là.
    void ajouter(double* gauche, double* droite, int n) noexcept [[clang::nonblocking]];

    // Ce qu'il tient encore, quand sa piste s'en va.
    void vider();

private:
    static constexpr int FONDU_MAX = 1 << 10;           // 5 ms à 192 kHz
    struct Trame {
        double g = 0, d = 0;
    };
    void couper() noexcept [[clang::nonblocking]];
    Trame lire() noexcept [[clang::nonblocking]];

    std::array<const BoucleTenue*, VARIATIONS> boucles_{};
    const Boucle* b_ = nullptr;                         // celle qui joue
    double carte_ = 48000, pas_ = 1;                    // ses trames par trame de la carte
    double ici_ = 0;
    double reste_ = 0;                                  // les trames de la carte avant que la place dite ne vaille plus
    int fondu_ = 240, monte_ = 0;                       // l'entrée, en trames déjà faites
    // Ce qu'on vient de quitter, rendu d'un coup, qui s'éteint par-dessus la suite.
    std::array<Trame, FONDU_MAX> fin_{};
    int fin_lu_ = 0, fin_reste_ = 0;
    int calme_ = 0;                                     // trames de silence entrées dans l'attente
    mixage::LigneRetard attente_;
    batterie::RangeesDeLecture filtre_;
};

// Ce que tient le fil du son : on le libère ailleurs. « lecteur » : la piste le prend au premier qui arrive, et le garde.
struct BoucleTenue {
    std::shared_ptr<const Boucle> boucle;
    Lecteur* lecteur = nullptr;
    ~BoucleTenue() { delete lecteur; }
};

}  // namespace atelier::impression
