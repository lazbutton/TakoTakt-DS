// TakoTakt Atelier : une machine branchée à l'entrée, à la place des voix d'une piste (piste.entree). Ce qui arrive du dehors
// passe par les deux filtres de la piste, ses LFO et ses fils, puis par ses effets, son mixage et ses scènes.
//
// C'est une voix tenue pour toujours, dont les oscillateurs sont l'entrée. Ses notes n'y font aucun son : elles font
// repartir l'enveloppe des filtres et les LFO calés, et disent leur force et leur hauteur aux fils. Elle ne prend aucune des
// 32 voix.
//
// Une porte de 5 ms tient lieu de départ et de fin : la scène qui la tait, l'entrée qui se ferme. Derrière elle, les
// effets finissent leur queue. Sans entrée, du silence exact, et la piste dort.
#pragma once

#include <array>
#include <cstdint>
#include <memory>
#include <vector>

#include "mixage/fondu.h"
#include "noyau/modules.h"
#include "noyau/surech.h"
#include "voix/synthe.h"

namespace atelier::voix {

// Ce qui est arrivé du dehors pendant un tour : le même pour toutes les pistes qui s'en servent.
struct SonDuDehors {
    double cotes[2][TOUR] = {};
    bool sonne = false;         // il y a autre chose que du silence exact
};

class Machine final : public Instrument {
public:
    explicit Machine(const SonDuDehors& dehors);
    void preparer(const Contexte& ctx) override;
    void evenement(const Evenement& e) noexcept [[clang::nonblocking]] override;
    void rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] override;
    int voix() const noexcept [[clang::nonblocking]] override { return 0; }
    bool au_repos() const noexcept [[clang::nonblocking]] override { return reste_ <= 0 && nb_ordres_ == 0; }
    // Celui des voix d'une autre piste, pour que rien ne bouge quand elle arrive ; l'aller vers la fréquence haute, lui, va
    // avec le retard de l'entrée (retard_d_entree).
    int retard() const noexcept [[clang::nonblocking]] override { return retard_; }
    int retard_d_entree() const noexcept [[clang::nonblocking]] { return montee_; }
    const double* const* sources() const noexcept [[clang::nonblocking]] override { return voix_.sonne() && reste_ > 0 ? voix_.sources() : nullptr; }
    const double* hauteur() const noexcept [[clang::nonblocking]] override { return a_joue_ ? voix_.hauteur() : nullptr; }
    void fils(const PlanGrille* plan, const ReglagesFil* reglages) noexcept [[clang::nonblocking]] override {
        plan_ = plan;
        fils_ = reglages;
    }
    void sonder(EtagesVoix* etages) noexcept [[clang::nonblocking]] override { etages_ = etages; }
    void mesurer(mixage::NiveauxDesVoix* niveaux) noexcept [[clang::nonblocking]] override { niveaux_ = niveaux; }
    const SourceModulation* source(std::uint8_t numero) const noexcept [[clang::nonblocking]] override { return sources() != nullptr ? voix_.source(numero) : nullptr; }
    void repartir() noexcept [[clang::nonblocking]] override;
    void taire() noexcept [[clang::nonblocking]] override;

    // Au début de chaque tour où elle joue : l'entend-on ? (la scène, les coupures, un larsen)
    void ouvrir(bool entendue) noexcept [[clang::nonblocking]];
    // Un autre prend sa place, et va lui demander sa fin en avance (Tranche::rendre_la_fin) : elle n'a rien reçu de plus. Elle
    // repart en arrière sur le dernier tour, sans une marche, le temps du fondu.
    void finir() noexcept [[clang::nonblocking]] override { en_arriere_ = TOUR - 1; }

private:
    // Les oscillateurs de sa voix : l'entrée, déjà montée à la fréquence haute.
    class Entree final : public Oscillateur {
    public:
        explicit Entree(const Machine& m) : m_(m) {}
        void preparer(const Contexte&) override {}
        void attaquer(const DebutNote&) noexcept [[clang::nonblocking]] override {}
        void rendre(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override;

    private:
        const Machine& m_;
    };
    struct Ordre {
        std::uint32_t quand = 0;
        enum class Quoi : std::uint8_t { part, finit, tout_finit } quoi = Quoi::finit;
        std::uint8_t note = 60;
        double velocite = 1;
        bool liee = false;
    };
    static constexpr int ORDRES_MAX = 128;

    void tenir() noexcept [[clang::nonblocking]];
    void jouer(const Ordre& o) noexcept [[clang::nonblocking]];
    void oublier_les_notes() noexcept [[clang::nonblocking]] {
        tenues_ = {};
        nb_tenues_ = 0;
    }

    const SonDuDehors& dehors_;
    Voix voix_;
    std::unique_ptr<Surech> surech_;
    mixage::Porte porte_;
    const PlanGrille* plan_ = nullptr;
    const ReglagesFil* fils_ = nullptr;
    EtagesVoix* etages_ = nullptr;
    mixage::NiveauxDesVoix* niveaux_ = nullptr;
    mixage::SommeDesVoix des_voix_;
    std::vector<double> haut_[2], somme_[2];    // HAUT_MAX
    Ordre ordres_[ORDRES_MAX];
    int nb_ordres_ = 0;
    std::array<bool, 128> tenues_{};            // ses notes tenues, et combien
    int nb_tenues_ = 0;
    std::uint64_t graine_ = 0, notes_ = 0;
    int piste_ = 0;
    bool a_joue_ = false;
    int en_arriere_ = -1;
    int retard_ = 0, montee_ = 0;
    int veille_ = 0, reste_ = 0;                // les trames de silence avant de la croire éteinte
    int p_cote_, p_gain_;
};

}  // namespace atelier::voix
