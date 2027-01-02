// TakoTakt Atelier : le synthé à voix, l'instrument des sept pistes autres que la batterie, tant qu'elles ne sont pas un
// kit (piste.sorte).
//
// Une voix : ses sources de modulation écrivent sur son bus ; la grille mène ses réglages ; ses
// oscillateurs puis ses filtres calculent à la fréquence haute ; l'ampli (l'enveloppe, le volume, la
// vélocité, le pano) l'ajoute au son de sa piste. Les voix d'une piste se somment à la fréquence haute
// et reviennent ensemble à celle de la carte, par un seul filtre (noyau/surech.h).
//
// Les 32 voix sont à toutes les pistes (Reserve). Quand il n'en reste pas, l'une d'elles s'éteint en 2 ms, puis
// joue la nouvelle note. Laquelle : la plus ancienne des relâchées, sinon la plus ancienne. Dès qu'une des trois
// pistes de plus (S102) est de la partie, chaque piste a droit à quatre voix que les autres ne lui prennent pas : la
// plus ancienne des relâchées parmi les pistes qui en tiennent davantage, sinon la plus ancienne de la piste qui en
// tient le plus. (Sans elles, la règle d'avant : un projet de cinq pistes sonne au bit près comme il sonnait.)
// Un kit, sur quelque piste qu'il soit, n'en prend aucune : ses fûts ont leurs propres coups (batterie/batterie.h). Il ne
// fait donc pas naître de parts, et laisse les 32 aux instruments.
#pragma once

#include <array>
#include <cstdint>
#include <memory>
#include <vector>

#include "mixage/etages.h"
#include "noyau/grille.h"
#include "noyau/modules.h"
#include "noyau/outils.h"
#include "noyau/surech.h"
#include "voix/enveloppes/longueur.h"
#include "voix/modulation/mener.h"

namespace atelier::voix {

class Voix {
public:
    enum class Etat : std::uint8_t { libre, jouee, relachee };

    Voix();
    // Une voix qui ne finit pas, et dont les oscillateurs sont ceux-là (voix/machine.h) : ni enveloppe du volume ni vélocité
    // sur son niveau ; ses filtres, ses sources et ses fils sont ceux d'une autre.
    explicit Voix(std::unique_ptr<Oscillateur> tenue);
    void preparer(const Contexte& ctx);

    Etat etat() const noexcept [[clang::nonblocking]] { return etat_; }
    int piste() const noexcept [[clang::nonblocking]] { return piste_; }
    // La note qu'elle joue, ou qu'elle va jouer dès qu'elle aura fini de s'éteindre pour une autre.
    int note() const noexcept [[clang::nonblocking]] { return note_cible_; }
    std::uint64_t age() const noexcept [[clang::nonblocking]] { return age_; }

    // Au début d'un tour, par celui qui prend les voix : elle est prise pour cette piste (elle jouera à
    // l'ordre « attaquer »), ou rendue si sa note s'est éteinte au tour d'avant.
    void prendre(int piste, int note, std::uint64_t age) noexcept [[clang::nonblocking]];
    void ramasser() noexcept [[clang::nonblocking]];
    // Elle se tait d'un coup et redevient libre.
    void liberer() noexcept [[clang::nonblocking]];
    // Elle sonne encore pour une autre note : elle s'éteint d'abord.
    bool sonne() const noexcept [[clang::nonblocking]] { return sonne_; }

    // Dans le fil de sa piste, au début d'un lot.
    void attaquer(const DebutNote& note, double glisse_de) noexcept [[clang::nonblocking]];
    void changer_note(int note) noexcept [[clang::nonblocking]];
    // Au début d'un tour : elle ira à cette note (changer_note, à son instant). Une fin de note du même tour
    // ne doit plus la trouver sous l'ancienne.
    void viser(int note) noexcept [[clang::nonblocking]] { note_cible_ = note; }
    void relacher() noexcept [[clang::nonblocking]];
    // Calcule un lot et l'ajoute à « gauche » et « droite » (lot.nh échantillons, à la fréquence haute).
    // « etages » : où noter le son de chaque étage, pour l'écran (nul : nulle part). « somme » : où l'ajouter à celui des autres
    // voix, pour leurs niveaux (nul : nulle part).
    void rendre(const Lot& lot, const PlanGrille* plan, const ReglagesFil* fils, double* gauche, double* droite, EtagesVoix* etages = nullptr,
                mixage::SommeDesVoix* somme = nullptr) noexcept [[clang::nonblocking]];
    // Ce qu'elle garde n'est plus du son : la note tenue repart de son attaque, une note relâchée finit là.
    void repartir() noexcept [[clang::nonblocking]];
    const SourceModulation* source(std::uint8_t k) const noexcept [[clang::nonblocking]] { return sources_[k].get(); }
    const double* const* sources() const noexcept [[clang::nonblocking]] { return src_.data(); }
    // Sa hauteur pendant le dernier lot rendu : lot.n valeurs.
    const double* hauteur() const noexcept [[clang::nonblocking]] { return hauteur_; }

private:
    void demarrer(const DebutNote& note, double glisse_de) noexcept [[clang::nonblocking]];
    double velocite_entendue() const noexcept [[clang::nonblocking]] {
        return velocite_reste_ > 0 ? velocite_ + (velocite_de_ - velocite_) * modulation::doux(velocite_reste_) : velocite_;
    }

    std::unique_ptr<Oscillateur> osc_;
    std::unique_ptr<Filtre> filtre_;
    std::array<std::unique_ptr<SourceModulation>, SOURCES> sources_;
    std::array<const double*, SOURCES> src_{};
    std::vector<double> bus_;           // SOURCES × LOT_MAX
    modulation::Menes menes_;           // les réglages que la grille mène pour elle
    modulation::EtatsFils etats_;       // ce que chaque fil garde pour cette voix
    std::vector<const double*> vue_;    // les réglages tels que les voit cette voix
    Longueur longueur_;                 // ampli.longueur : celle de sa note, que voient ses enveloppes
    const double* longueur_menee_ = nullptr;    // celle de sa piste et de ses fils
    std::vector<double> g_, d_;         // HAUT_MAX
    std::vector<double> etage_;         // 2 × HAUT_MAX : pour l'écran, la somme des voix entières d'un unisson
    double hauteur_[LOT_MAX] = {};

    Etat etat_ = Etat::libre;
    int piste_ = 0, note_ = 60, note_cible_ = -1;
    std::uint64_t age_ = 0;
    double velocite_ = 0;
    double velocite_de_ = 0;            // une note reprise : celle d'où elle part
    double velocite_reste_ = 0;         // ce qui reste du chemin de l'une à l'autre, de 1 à 0
    double hauteur_courante_ = 60;      // elle glisse vers note_
    double trajet_ = 0;                 // l'écart à parcourir, pris quand la note change
    double glisse_vue_ = -1, reste_glisse_ = 0;     // la glisse en exponentielle : sa durée, ce qui reste de l'écart à chaque trame
    double gain_g_ = 0, gain_d_ = 0;    // ceux de la dernière trame : l'ampli va en ligne droite de l'un à l'autre
    double etouffe_ = 1;                // de 1 à 0 quand elle s'éteint pour une autre note
    bool sonne_ = false, eteindre_ = false, attend_ = false, finie_ = false;
    bool tenue_ = false;
    DebutNote debut_, attente_;
    double attente_glisse_ = 0;
    const double* const* vue_de_ = nullptr;
    const PlanGrille* plan_vu_ = nullptr;
    std::uint64_t numero_vu_ = 0;       // et lequel c'était : l'adresse d'un plan libéré peut resservir
    int p_glisse_, p_glisse_loi_, p_molette_, p_volume_, p_pano_, p_velocite_;
};

// Les voix, à partager entre les pistes. Un seul fil y prend et y rend des voix, au début de chaque tour.
class Reserve {
public:
    Reserve() = default;
    void preparer(const Contexte& ctx);
    // Rend les voix dont la note s'est éteinte. À appeler au début de chaque tour, avant les événements.
    void ramasser() noexcept [[clang::nonblocking]];
    // Ce que les autres pistes ne prennent pas à une piste. Sept fois quatre font vingt-huit : quand les 32 sont
    // prises, l'une au moins en tient davantage.
    static constexpr int PART = VOIX / INSTRUMENTS;
    // Une voix pour cette note de cette piste : une libre, sinon celle qui cède (en tête de ce fichier).
    Voix& prendre(int piste, int note) noexcept [[clang::nonblocking]];
    Voix& voix(int i) noexcept [[clang::nonblocking]] { return voix_[static_cast<std::size_t>(i)]; }
    const Voix& voix(int i) const noexcept [[clang::nonblocking]] { return voix_[static_cast<std::size_t>(i)]; }
    // Celles que tient cette piste (−1 : toutes).
    int prises(int piste) const noexcept [[clang::nonblocking]];
    // Tout se tait d'un coup : un autre projet arrive.
    void tout_liberer() noexcept [[clang::nonblocking]];

private:
    Voix& celle_qui_cede(int piste) noexcept [[clang::nonblocking]];

    std::array<Voix, VOIX> voix_;
    std::uint64_t compteur_ = 0;
};

class Synthe : public Instrument {
public:
    Synthe(Reserve& reserve, int piste);
    void preparer(const Contexte& ctx) override;
    void evenement(const Evenement& e) noexcept [[clang::nonblocking]] override;
    void rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] override;
    int voix() const noexcept [[clang::nonblocking]] override { return reserve_.prises(piste_); }
    bool au_repos() const noexcept [[clang::nonblocking]] override;
    int retard() const noexcept [[clang::nonblocking]] override { return descente_ ? descente_->retard() : 0; }
    const double* const* sources() const noexcept [[clang::nonblocking]] override;
    const double* hauteur() const noexcept [[clang::nonblocking]] override;
    void fils(const PlanGrille* plan, const ReglagesFil* reglages) noexcept [[clang::nonblocking]] override {
        plan_ = plan;
        fils_ = reglages;
    }
    void reglages(const double* const* table) noexcept [[clang::nonblocking]] override { table_ = table; }
    void repartir() noexcept [[clang::nonblocking]] override;
    void taire() noexcept [[clang::nonblocking]] override;
    void sonder(EtagesVoix* etages) noexcept [[clang::nonblocking]] override { etages_ = etages; }
    void mesurer(mixage::NiveauxDesVoix* niveaux) noexcept [[clang::nonblocking]] override { niveaux_ = niveaux; }
    const SourceModulation* source(std::uint8_t numero) const noexcept [[clang::nonblocking]] override {
        return sources() != nullptr ? reserve_.voix(derniere_).source(numero) : nullptr;
    }

private:
    enum class Quoi : std::uint8_t { attaquer, relacher, changer };
    struct Ordre {
        std::uint32_t quand = 0;
        Quoi quoi = Quoi::relacher;
        std::uint8_t voix = 0;
        DebutNote note;
        double glisse_de = 0;
    };
    static constexpr int ORDRES_MAX = 128;
    static constexpr int TENUES_MAX = 16;

    void ordonner(const Ordre& o) noexcept [[clang::nonblocking]];
    void jouer(const Evenement& e) noexcept [[clang::nonblocking]];
    void lacher(const Evenement& e) noexcept [[clang::nonblocking]];
    int voix_a_lier(const Evenement& e) noexcept [[clang::nonblocking]];

    Reserve& reserve_;
    int piste_;
    const double* const* table_ = nullptr;
    Contexte ctx_;
    std::unique_ptr<Descente> descente_;
    std::vector<double> g_, d_;
    const PlanGrille* plan_ = nullptr;
    const ReglagesFil* fils_ = nullptr;
    EtagesVoix* etages_ = nullptr;
    mixage::NiveauxDesVoix* niveaux_ = nullptr;
    mixage::SommeDesVoix somme_;
    Ordre ordres_[ORDRES_MAX];
    int nb_ordres_ = 0;
    // Mono et Legato : la voix de la piste, et les notes encore tenues, de la plus ancienne à la dernière.
    int voix_mono_ = -1;
    int tenues_[TENUES_MAX] = {};
    int nb_tenues_ = 0;
    int derniere_ = -1;             // la dernière voix attaquée
    // Poly : les voix qu'une note a prises à cet instant du tour. Un accord qui glisse en prend une par note.
    std::uint32_t instant_ = 0, prises_a_l_instant_ = 0;
    // Un son du Lab qui change de sens à chaque note : le compte des notes de la piste, celles d'un accord ensemble.
    bool rebours_ = true, a_joue_a_l_instant_ = false;
    std::uint32_t instant_du_sens_ = 0;
    std::uint64_t notes_ = 0;       // jouées depuis le début : la graine de chacune en vient
    int queue_ = 0;                 // trames où le filtre de retour rend encore du son après la dernière voix
    int p_jeu_;
};

}  // namespace atelier::voix
