// TakoTakt Atelier : les deux gestes du live que joue le séquenceur (S63). Ce qu'ils changent à ce qui part, et rien
// d'autre : le séquenceur garde le temps, les voies et la file.
//
//   - Break : ni le kick ni la basse, à toute dose. Ce que le séquenceur décide s'arrête net ; le son des fûts finit. Le
//     kick de tous les kits (S116) : un second qui battrait encore, et il n'y aurait pas de break.
//   - Roulement : la caisse frappée à chaque double croche, de plus en plus fort, même coupée, comme le roulement du Live
//     de la DS (seq_roulement, source/coeur/sequenceur.c) ; appuyé au-delà des trois quarts, à chaque triple croche. Celle
//     de la batterie, et elle seule : deux caisses qui roulent ensemble n'en font pas une plus forte, elles se brouillent.
//     Un autre kit continue son motif.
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
        const int pas = pas_;
        const bool tenu = dose > 0;
        if (geste == reg::geste::break_) {
            casse_ = tenu;
        } else if (geste == reg::geste::roulement) {
            roule_ = tenu;
            pas_ = a_fond_.suivre(dose) ? TRIPLE_CROCHE : DOUBLE_CROCHE;
        }
        return cassait != casse_ || roulait != roule_ || pas != pas_;
    }
    // Cette voie ne lance rien d'elle-même : Break la retient, ou Roulement la joue à la place du motif.
    bool tait(int voie) const noexcept [[clang::nonblocking]] {
        const bool du_break = voie == BASSE || (sequence::est_un_fut(voie) && sequence::fut_de(voie) == KICK - sequence::BATTERIE);
        return (casse_ && du_break) || (roule_ && voie == CAISSE);
    }
    bool roule() const noexcept [[clang::nonblocking]] { return roule_; }
    // Ce que dure un coup du roulement, en impulsions.
    int pas() const noexcept [[clang::nonblocking]] { return pas_; }
    // La force d'un coup, tant d'impulsions après le premier : 50, puis 6 de plus par double croche, comme sur la DS.
    static double force(double depuis) noexcept [[clang::nonblocking]] { return std::min(50 + depuis * 6 / DOUBLE_CROCHE, 127.0); }

private:
    static constexpr int DOUBLE_CROCHE = sequence::IMPULSIONS_NOIRE / 4, TRIPLE_CROCHE = DOUBLE_CROCHE / 2;

    bool casse_ = false, roule_ = false;
    AFond a_fond_;
    int pas_ = DOUBLE_CROCHE;
};

}  // namespace atelier::live
