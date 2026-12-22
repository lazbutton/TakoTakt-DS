// TakoTakt Atelier : une enveloppe, l'exemple de source de modulation de l'ossature. S12 écrit les
// vraies dans voix/enveloppes/ et s'inscrit au rang VRAI.
//
// Délai, attaque, palier, déclin, maintien, relâche, en segments droits. Sans la courbe ni la boucle.
// Elle sert aux trois enveloppes : son numéro de source dit dans quel module lire ses réglages.
#include <algorithm>

#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::voix {

namespace {

class Enveloppe : public SourceModulation {
public:
    explicit Enveloppe(std::uint8_t numero) {
        const std::uint16_t module = numero == reg::source::env_ampli ? reg::code_module::env_ampli
                                     : numero == reg::source::env_filtre ? reg::code_module::env_filtre : reg::code_module::env_mod;
        // Les trois modules ont les mêmes réglages : celui de l'ampli donne leurs « n ».
        const std::uint16_t base = static_cast<std::uint16_t>(module * 256);
        p_delai_ = ports::piste(static_cast<std::uint16_t>(base + (reg::id::env_ampli_delai & 255)));
        p_attaque_ = ports::piste(static_cast<std::uint16_t>(base + (reg::id::env_ampli_attaque & 255)));
        p_palier_ = ports::piste(static_cast<std::uint16_t>(base + (reg::id::env_ampli_palier & 255)));
        p_declin_ = ports::piste(static_cast<std::uint16_t>(base + (reg::id::env_ampli_declin & 255)));
        p_maintien_ = ports::piste(static_cast<std::uint16_t>(base + (reg::id::env_ampli_maintien & 255)));
        p_relache_ = ports::piste(static_cast<std::uint16_t>(base + (reg::id::env_ampli_relache & 255)));
    }

    void preparer(const Contexte&) override {
        etape_ = Etape::finie;
        valeur_ = 0;
    }

    void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] override {
        if (note.liee) return;
        // Une note reprise repart de la valeur où elle en est : pas de saut, donc pas de clic.
        if (!note.reprise) valeur_ = 0;
        etape_ = Etape::delai;
        temps_ = 0;
    }

    void relacher() noexcept [[clang::nonblocking]] override {
        if (etape_ == Etape::finie) return;
        etape_ = Etape::relache;
        depart_ = valeur_;
    }

    void rendre(const Lot& lot, double* sortie) noexcept [[clang::nonblocking]] override {
        const double par_ms = lot.ctx->frequence * 0.001;       // trames par milliseconde
        for (int i = 0; i < lot.n; i++) {
            switch (etape_) {
                case Etape::delai:
                    if (++temps_ >= lot.r[p_delai_][i] * par_ms) suivre(Etape::attaque);
                    break;
                case Etape::attaque:
                    valeur_ += 1 / std::max(1.0, lot.r[p_attaque_][i] * par_ms);
                    if (valeur_ >= 1) {
                        valeur_ = 1;
                        suivre(Etape::palier);
                    }
                    break;
                case Etape::palier:
                    if (++temps_ >= lot.r[p_palier_][i] * par_ms) suivre(Etape::declin);
                    break;
                case Etape::declin: {
                    const double maintien = 0.01 * lot.r[p_maintien_][i];
                    valeur_ -= (1 - maintien) / std::max(1.0, lot.r[p_declin_][i] * par_ms);
                    if (valeur_ <= maintien) {
                        valeur_ = maintien;
                        suivre(Etape::maintien);
                    }
                    break;
                }
                case Etape::maintien: valeur_ = 0.01 * lot.r[p_maintien_][i]; break;
                case Etape::relache:
                    valeur_ -= depart_ / std::max(1.0, lot.r[p_relache_][i] * par_ms);
                    if (valeur_ <= 0) {
                        valeur_ = 0;
                        etape_ = Etape::finie;
                    }
                    break;
                case Etape::finie: break;
            }
            sortie[i] = valeur_;
        }
    }

    bool finie() const noexcept [[clang::nonblocking]] override { return etape_ == Etape::finie; }

private:
    enum class Etape : std::uint8_t { delai, attaque, palier, declin, maintien, relache, finie };
    void suivre(Etape e) noexcept [[clang::nonblocking]] {
        etape_ = e;
        temps_ = 0;
    }

    int p_delai_, p_attaque_, p_palier_, p_declin_, p_maintien_, p_relache_;
    Etape etape_ = Etape::finie;
    double valeur_ = 0, depart_ = 0, temps_ = 0;
};

std::unique_ptr<SourceModulation> faire(std::uint8_t numero) { return std::make_unique<Enveloppe>(numero); }

const fabrique::Inscription ampli(fabrique::EXEMPLE, reg::source::env_ampli, fabrique::Niveau::voix, faire);
const fabrique::Inscription filtre(fabrique::EXEMPLE, reg::source::env_filtre, fabrique::Niveau::voix, faire);
const fabrique::Inscription mod(fabrique::EXEMPLE, reg::source::env_mod, fabrique::Niveau::voix, faire);

}  // namespace

}  // namespace atelier::voix
