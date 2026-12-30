// TakoTakt Atelier : le séquenceur à sa place, dans le moteur (voir conducteur.h).
#include "sequence/conducteur.h"

#include <memory>

namespace atelier::sequence {

Conducteur::Conducteur() { seq_.charger(std::make_unique<Morceau>().release()); }

Conducteur::~Conducteur() {
    delete seq_.charger(nullptr);
    for (const auto& lot : attente_)
        for (const Commande& c : lot)
            if (c.quoi == Commande::Quoi::charger) delete c.morceau;
}

void Conducteur::envoyer(std::span<const Commande> c) {
    if (c.empty()) return;
    // Un lot plus grand que la file n'y entrerait jamais.
    for (; c.size() > LOT; c = c.subspan(LOT)) envoyer(c.first(LOT));
    // Rien ne passe devant ce qui attend.
    if (!attente_.empty() || !commandes_.envoyer(c)) attente_.emplace_back(c.begin(), c.end());
}

std::uint32_t Conducteur::charger(std::unique_ptr<Morceau> m) {
    Commande c;
    c.quoi = Commande::Quoi::charger;
    c.morceau = m.release();
    envoyer(c);
    return ++rang_;
}

void Conducteur::ramasser() {
    while (commandes_.rendu()) {}
    while (!attente_.empty() && commandes_.envoyer(attente_.front())) attente_.pop_front();
}

void Conducteur::a_l_arret() {
    do {
        commandes_.appliquer(seq_);
        ramasser();
    } while (!attente_.empty() || commandes_.envoyees() != commandes_.faites());
}

void Conducteur::tour(Contexte& ctx, FileEvenements& file) noexcept [[clang::nonblocking]] {
    const Place debut = seq_.place();
    ctx.tempo = debut.tempo;
    ctx.lecture = debut.avance();      // pendant le décompte, pas encore
    ctx.noires = debut.pas / 4;
    direct_.avancer(seq_, ctx.trame, file);
    const int etat = debut.lecture + debut.avance();
    // Un départ, un arrêt et une coupure se disent tout de suite. Personne ne lit : la place se perd plutôt que
    // d'attendre.
    if (++tours_ < TOURS_PAR_PLACE && etat == lisait_ && seq_.jouent() == jouaient_) return;
    tours_ = 0;
    lisait_ = etat;
    jouaient_ = seq_.jouent();
    places_.pousser({ctx.trame + TOUR, commandes_.charges(), seq_.place(), jouaient_, vues_});
}

}  // namespace atelier::sequence
