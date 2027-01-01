// TakoTakt Atelier : le séquenceur à sa place, dans le moteur.
//
// Le séquenceur et ses commandes ne connaissent ni le moteur ni ses tours. Le conducteur les y branche :
// au début de chaque tour de 64 trames, il fait ce que l'app a demandé, donne au moteur les événements
// du tour, lui dit le tempo et la place, et note où en est la lecture pour l'app.
//
// Deux fils lui parlent, comme au moteur (noyau/atelier.h) : celui des ordres et celui du son. Quand la
// carte est fermée, le second ne tourne pas : a_l_arret() fait son travail.
#pragma once

#include <cstddef>
#include <cstdint>
#include <deque>
#include <memory>
#include <span>
#include <vector>

#include "noyau/atelier.h"
#include "noyau/outils.h"
#include "sequence/commandes.h"
#include "sequence/direct.h"

namespace atelier::sequence {

// Où en était la lecture à cette trame du moteur.
struct PlaceDite {
    std::uint64_t trame = 0;
    std::uint32_t projet = 0;       // le rang du morceau : voir charger()
    Place place;
    std::uint16_t jouent = 0;       // les cibles que laissent jouer les coupures et la scène (Sequenceur::jouent)
    std::uint64_t ordres = 0;       // les ordres déjà faits, dans le compte de Conducteur::ordres
};

class Conducteur final : public Meneur {
public:
    // Un morceau neuf (rang 0), à l'arrêt.
    Conducteur();
    ~Conducteur() override;
    Conducteur(const Conducteur&) = delete;
    Conducteur& operator=(const Conducteur&) = delete;

    // ---- Le fil des ordres.
    // Pris ensemble, au même tour, et dans l'ordre. Rien ne se perd : la file pleine, le reste attend ici.
    void envoyer(std::span<const Commande> c);
    void envoyer(const Commande& c) { envoyer(std::span(&c, 1)); }
    // Un autre morceau : la lecture s'arrête, au début. Rend son rang (1, 2…), celui que portent alors ses
    // places et ses événements.
    std::uint32_t charger(std::unique_ptr<Morceau> m);
    // Le compte des ordres envoyés, celui-ci compris.
    std::uint64_t ordres() const noexcept { return commandes_.envoyees(); }
    // De temps en temps : ce qui attendait repart, les morceaux qui ne servent plus se libèrent.
    void ramasser();
    // Les places depuis la dernière fois, une toutes les dix millisecondes environ.
    bool relever(PlaceDite& p) noexcept { return places_.tirer(p); }

    // ---- Le fil du son arrêté : celui des ordres prend sa place.
    void frequence(double f) { seq_.preparer(f); }
    void a_l_arret();
    Place place() const { return seq_.place(); }
    // Le contrôle MIDI qu'envoie cette molette (piste.cc1 à cc8).
    std::uint8_t controle(std::uint8_t tranche, std::uint8_t rang) const { return seq_.morceau() != nullptr ? seq_.morceau()->controles[tranche][rang] : std::uint8_t{0}; }

    // Ce qui arrive du dehors : les claviers, l'horloge MIDI (voir direct.h).
    Direct& direct() noexcept { return direct_; }

    // ---- Le fil du son (Meneur).
    void voir_les_ordres() noexcept [[clang::nonblocking]] override { vues_ = commandes_.envoyees(); }
    void faire_les_ordres() noexcept [[clang::nonblocking]] override { commandes_.appliquer(seq_, vues_); }
    void tour(Contexte& ctx, FileEvenements& file) noexcept [[clang::nonblocking]] override;
    std::uint32_t jouent() const noexcept [[clang::nonblocking]] override { return seq_.jouent(); }
    std::uint32_t forcent() const noexcept [[clang::nonblocking]] override { return seq_.forcent(); }
    std::uint32_t taisent() const noexcept [[clang::nonblocking]] override { return seq_.taisent(); }
    std::uint32_t projet() const noexcept [[clang::nonblocking]] override { return commandes_.charges(); }
    void retarder(int trames) noexcept [[clang::nonblocking]] override { direct_.retarder(trames); }
    void dire_les_pas(bool oui) noexcept [[clang::nonblocking]] override { seq_.dire_les_pas(oui); }

private:
    static constexpr std::size_t LOT = 4096;
    static constexpr int TOURS_PAR_PLACE = 8;       // 512 trames, comme un relevé du moteur

    Sequenceur seq_;
    Commandes commandes_;
    Direct direct_;
    File<PlaceDite> places_{256};
    // Au fil des ordres : ce que la file n'a pas pris.
    std::deque<std::vector<Commande>> attente_;
    std::uint32_t rang_ = 0;
    // Au fil du son.
    std::uint64_t vues_ = 0;
    int tours_ = 0;
    int lisait_ = 0;        // 1 : le décompte ; 2 : la lecture
    std::uint16_t jouaient_ = 0;
};

}  // namespace atelier::sequence
