// TakoTakt Atelier : ce que le séquenceur Atelier fait jouer à la console DS (voir partition.h).
#include "ds/partition.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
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
    return static_cast<double>(connues - 1) * rapport_ >= static_cast<double>(bloc_ + BLOC_DS + EN_AVANCE);
}

double Partition::instant_exact(const AJouer& a) const {
    return (static_cast<double>(static_cast<std::int64_t>(a.trame - depart_)) - a.evenement.fraction) * rapport_;
}

// Les règles de son séquenceur (seq_bloc, traiter_impulsion, frapper). Une impulsion est du bloc où tombe son
// instant exact, à la première trame qui le suit. Un pas que le swing met entre deux impulsions se compte
// en trames entières depuis celle d'avant, et son bloc est celui de cette trame.
Partition::Quand Partition::quand(const AJouer& a) const {
    constexpr double RIEN = 1e-6;       // le bruit du calcul
    const Evenement& e = a.evenement;
    const double dans_le_pas = e.coup > 0 ? e.depuis_le_pas * rapport_ : 0;
    const double exact = instant_exact(a) - dans_le_pas, plus_loin = e.impulsion * rapport_;
    const auto trame = static_cast<std::int64_t>(std::ceil(exact - plus_loin - RIEN)) + static_cast<std::int64_t>(std::floor(plus_loin + RIEN));
    if (e.coup > 0) {
        // Le pas dure des trames entières, que ses frappes se partagent ; chacune est du bloc de sa trame.
        const auto pas = static_cast<std::int64_t>(std::floor(dans_le_pas * e.coups / e.coup + RIEN));
        const std::int64_t frappe = trame + pas * e.coup / e.coups;
        // Une impulsion emmène les frappes qui attendent sa trame : celle qui tombe pile au bord d'un bloc part avec
        // l'impulsion, qui est du bloc d'avant (frappes_dues, dans traiter_impulsion).
        const auto au_plus_tard = static_cast<double>(frappe);
        const double impulsion = instant_exact(a) - e.depuis_l_impulsion * rapport_;
        const bool emmenee = impulsion > au_plus_tard - 1 && impulsion < au_plus_tard - RIEN;
        return {emmenee ? impulsion : au_plus_tard, frappe};
    }
    return {plus_loin > 0 ? static_cast<double>(trame) : exact, trame};
}

bool Partition::jouer_avant(ConsoleDS& c, const AJouer& a, double fin) const {
    if (a.projet != projet_) return true;       // oublié
    const Quand q = quand(a);
    if (q.instant >= fin) return false;
    c.jouer(a.evenement, static_cast<int>(std::max<std::int64_t>(q.trame - bloc_, 0)));
    return true;
}

void Partition::jouer_bloc(ConsoleDS& c) {
    const auto fin = static_cast<double>(bloc_ + BLOC_DS);
    std::size_t restent = 0;
    for (std::size_t i = 0; i < nb_tires_; i++)
        if (!jouer_avant(c, tires_[i], fin)) tires_[restent++] = tires_[i];
    nb_tires_ = restent;
    // On regarde un peu plus loin que le bloc : une frappe d'après peut y tomber (EN_AVANCE).
    while (nb_tires_ < tires_.size() && (nb_tires_ == 0 || instant_exact(tires_[nb_tires_ - 1]) < fin + EN_AVANCE)) {
        AJouer& a = tires_[nb_tires_];
        if (!file_.tirer(a)) break;
        if (!jouer_avant(c, a, fin)) nb_tires_++;
    }
    bloc_ += BLOC_DS;
}

}  // namespace atelier::ds
