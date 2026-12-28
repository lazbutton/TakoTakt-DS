// TakoTakt Atelier : les gestes du live que joue le séquenceur (S63, S301). Ce qu'ils changent à ce qui part, et rien
// d'autre : le séquenceur garde le temps, les voies et la file.
//
//   - Break : ni le kick ni la basse, à toute dose. Ce que le séquenceur décide s'arrête net ; le son des fûts finit. Le
//     kick de tous les kits (S116) : un second qui battrait encore, et il n'y aurait pas de break.
//   - Roulement : la caisse frappée à chaque double croche, de plus en plus fort, même coupée, comme le roulement du Live
//     de la DS (seq_roulement, source/coeur/sequenceur.c) ; appuyé au-delà des trois quarts, à chaque triple croche. Celle
//     de la batterie, et elle seule : deux caisses qui roulent ensemble n'en font pas une plus forte, elles se brouillent.
//     Un autre kit continue son motif.
//   - Fill (relance) : la batterie redit la demi-mesure d'un fill, du pas suivant à ce qu'on lâche. Sa dose dit lequel des
//     quatre : jusqu'à un quart le premier, jusqu'à la moitié le deuxième… (sequence/futs.h).
//   - Energy : ce que la main ajoute à l'énergie de la batterie, de −1 à 1. Le seul geste signé.
//
// Break et Roulement se visent aussi (S513) : Break ne retient que les pistes visées ; Roulement ne roule que si la batterie
// en est.
//
// Ces doses ne sont pas au morceau : un autre projet, un arrêt, un départ ne les rendent pas. Seul le doigt le fait.
#pragma once

#include <algorithm>
#include <cstdint>

#include "sequence/morceau.h"

namespace atelier::live {

// Un pad appuyé à fond : au-delà des trois quarts, et jusqu'à ce qu'il redescende sous 65 %. Deux seuils : un doigt qui
// tremble entre les deux ne fait hésiter ni la caisse ni le hachoir.
struct AFond {
    bool oui = false;
    bool suivre(double dose) noexcept [[clang::nonblocking]] { return oui = dose > (oui ? 0.65 : 0.75); }
};

class Jeu {
public:
    static constexpr int BASSE = reg::tranche::basse, KICK = sequence::BATTERIE, CAISSE = sequence::BATTERIE + 1;      // des voies

    // Vrai : ce qui part n'est plus le même (un geste pris, rendu, ou un roulement qui change de pas).
    bool doser(std::uint8_t geste, double dose) noexcept [[clang::nonblocking]] {
        const bool cassait = casse_, roulait = roule_;
        const int pas = pas_, fill = fill_;
        const double energie = energie_;
        const bool tenu = dose > 0;
        if (geste == reg::geste::break_) {
            casse_ = tenu;
        } else if (geste == reg::geste::roulement) {
            roule_tenu_ = tenu;
            roule_ = tenu && visee(roule_pistes_, reg::tranche::batterie);
            pas_ = a_fond_.suivre(dose) ? TRIPLE_CROCHE : DOUBLE_CROCHE;
        } else if (geste == reg::geste::relance) {
            fill_ = tenu ? std::min(static_cast<int>(std::min(dose, 1.0) * FILLS - 1e-6), FILLS - 1) : -1;
        } else if (geste == reg::geste::energie) {
            energie_ = std::clamp(dose, -1.0, 1.0);
        }
        return cassait != casse_ || roulait != roule_ || pas != pas_ || fill != fill_ || energie != energie_;
    }
    // Les pistes que prend Break ou Roulement, un bit chacune (rang_de_piste). De même : vrai, ce qui part a changé.
    bool viser(std::uint8_t geste, std::uint8_t pistes) noexcept [[clang::nonblocking]] {
        std::uint8_t* siennes = geste == reg::geste::break_ ? &casse_pistes_ : (geste == reg::geste::roulement ? &roule_pistes_ : nullptr);
        if (siennes == nullptr || *siennes == pistes) return false;
        *siennes = pistes;
        roule_ = roule_tenu_ && visee(roule_pistes_, reg::tranche::batterie);
        return casse_ || roule_tenu_;
    }
    // Cette voie ne lance rien d'elle-même : Break la retient, ou Roulement la joue à la place du motif.
    bool tait(int voie) const noexcept [[clang::nonblocking]] {
        const bool du_break = voie == BASSE || (sequence::est_un_fut(voie) && sequence::fut_de(voie) == KICK - sequence::BATTERIE);
        return (casse_ && du_break && visee(casse_pistes_, sequence::piste_de(voie))) || (roule_ && voie == CAISSE);
    }
    bool roule() const noexcept [[clang::nonblocking]] { return roule_; }
    // Le fill tenu, de 0 à 3 ; −1 : aucun.
    int fill() const noexcept [[clang::nonblocking]] { return fill_; }
    // Ce que la main ajoute à l'énergie de la batterie, de −1 à 1.
    double energie() const noexcept [[clang::nonblocking]] { return energie_; }
    // Ce que dure un coup du roulement, en impulsions.
    int pas() const noexcept [[clang::nonblocking]] { return pas_; }
    // La force d'un coup, tant d'impulsions après le premier : 50, puis 6 de plus par double croche, comme sur la DS.
    static double force(double depuis) noexcept [[clang::nonblocking]] { return std::min(50 + depuis * 6 / DOUBLE_CROCHE, 127.0); }

private:
    static constexpr int DOUBLE_CROCHE = sequence::IMPULSIONS_NOIRE / 4, TRIPLE_CROCHE = DOUBLE_CROCHE / 2;
    static constexpr int FILLS = 4;

    static bool visee(std::uint8_t pistes, int tranche) noexcept [[clang::nonblocking]] { return (pistes >> rang_de_piste(tranche) & 1) != 0; }

    bool casse_ = false, roule_ = false, roule_tenu_ = false;
    std::uint8_t casse_pistes_ = 255, roule_pistes_ = 255;
    AFond a_fond_;
    int pas_ = DOUBLE_CROCHE;
    int fill_ = -1;
    double energie_ = 0;
};

}  // namespace atelier::live
