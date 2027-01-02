// TakoTakt Atelier : ce qu'un autre fil demande au séquenceur (voir commandes.h).
#include "sequence/commandes.h"

namespace atelier::sequence {

Commandes::Commandes(std::size_t place) : file_(place) {}

Commandes::~Commandes() {
    for (std::uint64_t i = lues_.load(); i != ecrites_.load(); i++) {
        const Commande& c = file_[static_cast<std::size_t>(i) & (file_.size() - 1)];
        if (c.quoi == Commande::Quoi::charger) delete c.morceau;
    }
    while (rendu()) {}
}

bool Commandes::envoyer(std::span<const Commande> c) {
    const std::uint64_t e = ecrites_.load(std::memory_order_relaxed);
    if (c.size() > file_.size() - static_cast<std::size_t>(e - lues_.load(std::memory_order_acquire))) return false;
    for (std::size_t i = 0; i < c.size(); i++) file_[(static_cast<std::size_t>(e) + i) & (file_.size() - 1)] = c[i];
    ecrites_.store(e + c.size(), std::memory_order_release);
    return true;
}

bool Commandes::charger(std::unique_ptr<Morceau>& m) {
    Commande c;
    c.quoi = Commande::Quoi::charger;
    c.morceau = m.get();
    if (!envoyer(c)) return false;
    static_cast<void>(m.release());
    return true;
}

std::unique_ptr<Morceau> Commandes::rendu() {
    const std::uint64_t l = rendus_lus_.load(std::memory_order_relaxed);
    if (l == rendus_ecrits_.load(std::memory_order_acquire)) return nullptr;
    std::unique_ptr<Morceau> m(rendus_[static_cast<std::size_t>(l) % RENDUS]);
    rendus_lus_.store(l + 1, std::memory_order_release);
    return m;
}

void Commandes::appliquer(Sequenceur& s, std::uint64_t jusqu_a) noexcept [[clang::nonblocking]] {
    std::uint64_t l = lues_.load(std::memory_order_relaxed);
    for (; l < jusqu_a; l++) {
        const Commande& c = file_[static_cast<std::size_t>(l) & (file_.size() - 1)];
        switch (c.quoi) {
            case Commande::Quoi::regler: s.regler(c.tranche, c.rang, c.id, c.valeur); break;
            case Commande::Quoi::verrouiller: s.verrouiller(c.tranche, c.pas, c.rang, c.id, c.valeur); break;
            case Commande::Quoi::deverrouiller: s.deverrouiller(c.tranche, c.pas, c.rang, c.id); break;
            case Commande::Quoi::lire: s.lire(c.rang); break;
            case Commande::Quoi::arreter: s.arreter(); break;
            case Commande::Quoi::lire_deroule: s.lire_deroule(c.rang, c.pas); break;
            case Commande::Quoi::lire_section: s.lire_section(c.rang, c.pas); break;
            case Commande::Quoi::scene: s.lancer_scene(c.rang); break;
            case Commande::Quoi::section: s.lancer_section(c.rang); break;
            case Commande::Quoi::deplacer_scene: s.deplacer_scene(c.rang, c.pas, c.id); break;
            case Commande::Quoi::doser: s.doser(static_cast<std::uint8_t>(c.rang), c.valeur); break;
            case Commande::Quoi::viser: s.viser(static_cast<std::uint8_t>(c.rang), static_cast<std::uint8_t>(c.pas)); break;
            case Commande::Quoi::rouler: s.rouler_un_fut(c.tranche, c.rang, c.pas, c.valeur); break;
            case Commande::Quoi::tenir: s.tenir(c.rang); break;
            case Commande::Quoi::variation: s.lancer_variation(c.tranche, c.rang < VARIATIONS ? c.rang : Sequenceur::DE_LA_SCENE); break;
            case Commande::Quoi::une_case: s.lancer_case(c.tranche, c.rang <= Sequenceur::SILENCE ? c.rang : Sequenceur::DE_LA_SCENE); break;
            case Commande::Quoi::retenir: s.retenir(c.pas, c.tranche, c.rang, c.id, c.valeur); break;
            case Commande::Quoi::oublier: s.oublier(c.pas, c.tranche, c.rang, c.id); break;
            case Commande::Quoi::redire: s.redire_le_son(); break;
            case Commande::Quoi::imprimer: s.imprimer(c.tranche, c.rang, c.valeur != 0); break;
            case Commande::Quoi::metronome: s.metronome(c.rang != 0, c.pas != 0, c.valeur); break;
            case Commande::Quoi::basculer: s.basculer_a_la_mesure(c.rang); break;
            case Commande::Quoi::seule: s.ecouter_seule(c.rang, c.valeur != 0); break;
            case Commande::Quoi::charger: {
                const std::uint64_t r = rendus_ecrits_.load(std::memory_order_relaxed);
                if (r - rendus_lus_.load(std::memory_order_acquire) >= RENDUS) {
                    lues_.store(l, std::memory_order_release);
                    return;
                }
                charges_++;
                if (Morceau* avant = s.charger(c.morceau)) {
                    rendus_[static_cast<std::size_t>(r) % RENDUS] = avant;
                    rendus_ecrits_.store(r + 1, std::memory_order_release);
                }
                break;
            }
        }
    }
    lues_.store(l, std::memory_order_release);
}

}  // namespace atelier::sequence
