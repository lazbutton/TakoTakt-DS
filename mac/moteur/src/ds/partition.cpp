// TakoTakt Atelier : ce que le séquenceur Atelier fait jouer à la console DS (voir partition.h).
#include "ds/partition.h"

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace atelier::ds {

void Partition::repartir(double frequence, std::uint64_t trame) {
    rapport_ = FREQUENCE_DS / frequence;
    depart_ = trame;
    bloc_ = 0;
}

bool Partition::prete() const {
    const auto connues = static_cast<std::int64_t>(connue_.load(std::memory_order_acquire) - depart_);
    // Le premier qui n'est pas dans la file tombe à la trame « connues », et son instant exact est jusqu'à
    // une trame plus tôt.
    return static_cast<double>(connues - 1) * rapport_ >= static_cast<double>(bloc_ + BLOC_DS);
}

// Les règles de son séquenceur (seq_bloc, traiter_impulsion). Une impulsion est du bloc où tombe son
// instant exact, à la première trame qui le suit. Un pas que le swing met entre deux impulsions se compte
// en trames entières depuis celle d'avant, et son bloc est celui de cette trame.
Partition::Quand Partition::quand(const AJouer& a) const {
    constexpr double RIEN = 1e-6;       // le bruit du calcul
    const auto depuis = static_cast<double>(static_cast<std::int64_t>(a.trame - depart_));
    const double exact = (depuis - a.evenement.fraction) * rapport_, plus_loin = a.evenement.impulsion * rapport_;
    const auto trame = static_cast<std::int64_t>(std::ceil(exact - plus_loin - RIEN)) + static_cast<std::int64_t>(std::floor(plus_loin + RIEN));
    return {plus_loin > 0 ? static_cast<double>(trame) : exact, trame};
}

void Partition::jouer_bloc(ConsoleDS& c) {
    while (a_un_suivant_ || file_.tirer(suivant_)) {
        a_un_suivant_ = true;
        if (suivant_.projet == projet_) {
            const Quand q = quand(suivant_);
            if (q.instant >= static_cast<double>(bloc_ + BLOC_DS)) break;
            c.jouer(suivant_.evenement, static_cast<int>(std::max<std::int64_t>(q.trame - bloc_, 0)));
        }
        a_un_suivant_ = false;
    }
    bloc_ += BLOC_DS;
}

}  // namespace atelier::ds
