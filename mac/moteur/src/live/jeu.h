// TakoTakt Atelier : les deux gestes du live que joue le séquenceur (S63). Ce qu'ils changent à ce qui part, et rien
// d'autre : le séquenceur garde le temps, les voies et la file.
//
//   - Break : ni le kick ni la basse, à toute dose. Ce que le séquenceur décide s'arrête net ; le son des fûts finit.
//   - Roulement : la caisse frappée à chaque double croche, de plus en plus fort, même coupée, comme le roulement du Live
//     de la DS (seq_roulement, source/coeur/sequenceur.c) ; appuyé au-delà des trois quarts, à chaque triple croche.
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
    static constexpr int BASSE = reg::tranche::basse, KICK = sequence::BATTERIE, CAISSE = sequence::BATTERIE + 1;

    // Vrai : ce qui part n'est plus le même (un geste pris, rendu, ou un roulement qui change de pas).
    bool doser(std::uint8_t geste, double dose) noexcept [[clang::nonblocking]] {
        const std::uint32_t taites = taites_;
        const int pas = pas_;
        const bool tenu = dose > 0;
        if (geste == reg::geste::break_) {
            taites_ = tenu ? taites_ | DU_BREAK : taites_ & ~DU_BREAK;
        } else if (geste == reg::geste::roulement) {
            taites_ = tenu ? taites_ | DU_ROULEMENT : taites_ & ~DU_ROULEMENT;
            pas_ = a_fond_.suivre(dose) ? TRIPLE_CROCHE : DOUBLE_CROCHE;
        }
        return taites != taites_ || pas != pas_;
    }
    // Cette voie ne lance rien d'elle-même : Break la retient, ou Roulement la joue à la place du motif.
    bool tait(int voie) const noexcept [[clang::nonblocking]] { return (taites_ >> voie & 1) != 0; }
    bool roule() const noexcept [[clang::nonblocking]] { return (taites_ & DU_ROULEMENT) != 0; }
    // Ce que dure un coup du roulement, en impulsions.
    int pas() const noexcept [[clang::nonblocking]] { return pas_; }
    // La force d'un coup, tant d'impulsions après le premier : 50, puis 6 de plus par double croche, comme sur la DS.
    static double force(double depuis) noexcept [[clang::nonblocking]] { return std::min(50 + depuis * 6 / DOUBLE_CROCHE, 127.0); }

private:
    static constexpr std::uint32_t DU_BREAK = 1u << BASSE | 1u << KICK, DU_ROULEMENT = 1u << CAISSE;
    static constexpr int DOUBLE_CROCHE = sequence::IMPULSIONS_NOIRE / 4, TRIPLE_CROCHE = DOUBLE_CROCHE / 2;

    std::uint32_t taites_ = 0;
    AFond a_fond_;
    int pas_ = DOUBLE_CROCHE;
};

}  // namespace atelier::live
