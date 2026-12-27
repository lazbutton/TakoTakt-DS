// TakoTakt Atelier : les sources qui viennent du jeu. La note, telle qu'elle sonne ; la molette et le
// toucher, adoucis. La vélocité et le hasard restent ceux que la voix pose à chaque note
// (voix/synthe.cpp), les macros celles de la table, qui les fait déjà glisser.
#include <algorithm>

#include "noyau/modules.h"
#include "registre_gen.h"
#include "voix/modulation/courbe.h"

namespace atelier::voix {

namespace {

// La note : −1 à C-2 (0), 0 à C3 (60), 1 à C8 (120), en ligne droite. Elle suit la hauteur de la voix : le
// glissé, une note liée et la molette la font bouger d'autant.
class Note : public SourceModulation {
public:
    void preparer(const Contexte&) override {}
    void attaquer(const DebutNote&) noexcept [[clang::nonblocking]] override {}
    void relacher() noexcept [[clang::nonblocking]] override {}
    void rendre(const Lot& lot, double* sortie) noexcept [[clang::nonblocking]] override {
        for (int i = 0; i < lot.n; i++) sortie[i] = lot.hauteur != nullptr ? std::clamp((lot.hauteur[i] - 60) / 60, -1.0, 1.0) : 0;
    }
};

// Un clavier MIDI envoie ses molettes en 128 marches, une toutes les quelques millisecondes : telles
// quelles, elles s'entendraient dans un filtre. La tranche a déjà posé la valeur brute sur le bus, à la
// place où celle-ci s'écrit : elle est lue là, puis adoucie.
class Geste : public SourceModulation {
public:
    explicit Geste(std::uint8_t numero) : numero_(numero) {}
    void preparer(const Contexte& ctx) override {
        part_ = modulation::Lisseur::part(ADOUCI_S * ctx.frequence);
        lisse_.poser(0);
    }
    void attaquer(const DebutNote&) noexcept [[clang::nonblocking]] override {}
    void relacher() noexcept [[clang::nonblocking]] override {}
    void repartir() noexcept [[clang::nonblocking]] override { lisse_.poser(0); }
    void rendre(const Lot& lot, double* sortie) noexcept [[clang::nonblocking]] override {
        const double* brut = lot.bus[numero_];
        for (int i = 0; i < lot.n; i++) sortie[i] = lisse_.passer(brut[i], part_);
    }

private:
    static constexpr double ADOUCI_S = 0.030;
    std::uint8_t numero_;
    modulation::Lisseur lisse_;
    double part_ = 1;
};

std::unique_ptr<SourceModulation> geste(std::uint8_t numero) { return std::make_unique<Geste>(numero); }

const fabrique::Inscription note(fabrique::VRAI, reg::source::note, fabrique::Niveau::voix,
                                 +[](std::uint8_t) -> std::unique_ptr<SourceModulation> { return std::make_unique<Note>(); });
const fabrique::Inscription molette(fabrique::VRAI, reg::source::molette, fabrique::Niveau::piste, geste);
const fabrique::Inscription toucher(fabrique::VRAI, reg::source::toucher, fabrique::Niveau::piste, geste);

}  // namespace

}  // namespace atelier::voix
