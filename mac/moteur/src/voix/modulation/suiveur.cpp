// TakoTakt Atelier : le suiveur. Une source par piste, qui suit le niveau d'une autre piste ou d'un fût :
// la pompe d'une basse sous le kick.
//
// Il monte à 1 dès que le son suivi atteint le seuil, en « attaque » ; il tient ; puis il redescend, en
// « relâche ». Sous le seuil, il monte d'autant moins haut. La hauteur de la pompe ne dépend donc que de la
// quantité de son fil, pas du volume du kick. Il entend le son d'il y a 64 trames (1,3 ms à 48 kHz).
#include <algorithm>
#include <cmath>

#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::voix {

namespace {

constexpr double PENTE_MIN_MS = 0.25;       // à 0 ms, il ne saute pas : le volume qu'il mène claquerait

class Suiveur : public SourceModulation {
public:
    Suiveur()
        : p_source_(ports::piste(reg::id::suiveur_source)),
          p_attaque_(ports::piste(reg::id::suiveur_attaque)),
          p_tient_(ports::piste(reg::id::suiveur_tient)),
          p_relache_(ports::piste(reg::id::suiveur_relache)),
          p_seuil_(ports::piste(reg::id::suiveur_seuil)) {}

    void preparer(const Contexte& ctx) override {
        par_ms_ = ctx.frequence * 0.001;
        valeur_ = crete_ = tenue_ = 0;
        relache_vue_ = -1;
        seuil_vu_ = 1;      // hors de sa course : à calculer
    }
    void attaquer(const DebutNote&) noexcept [[clang::nonblocking]] override {}
    void relacher() noexcept [[clang::nonblocking]] override {}

    void rendre(const Lot& lot, double* sortie) noexcept [[clang::nonblocking]] override {
        const int source = static_cast<int>(lot.r[p_source_][0]);
        const double* g = nullptr;
        const double* d = nullptr;
        if (lot.ecoutes != nullptr) {
            if (source < PISTES) {
                g = lot.ecoutes->pistes[source][0] + lot.debut;
                d = lot.ecoutes->pistes[source][1] + lot.debut;
            } else if (source < PISTES + FUTS) {
                g = d = lot.ecoutes->futs[source - PISTES] + lot.debut;
            }
        }
        if (lot.r[p_relache_][0] != relache_vue_) {
            // Au bout de la relâche, il en reste un centième.
            relache_vue_ = lot.r[p_relache_][0];
            chute_ = std::exp(-4.605170185988091 / (std::max(PENTE_MIN_MS, relache_vue_) * par_ms_));
        }
        if (lot.r[p_seuil_][0] != seuil_vu_) {
            seuil_vu_ = lot.r[p_seuil_][0];
            inv_seuil_ = std::pow(10.0, -seuil_vu_ / 20);
        }
        const double montee = 1 / (std::max(PENTE_MIN_MS, lot.r[p_attaque_][0]) * par_ms_);
        const double tient = lot.r[p_tient_][0] * par_ms_;
        for (int i = 0; i < lot.n; i++) {
            const double niveau = g != nullptr ? std::min(1.0, std::max(std::fabs(g[i]), std::fabs(d[i])) * inv_seuil_) : 0;
            if (niveau >= crete_) {
                crete_ = niveau;
                tenue_ = tient;
            } else if (tenue_ > 0) {
                tenue_ -= 1;
            } else {
                crete_ = std::max(niveau, crete_ * chute_);
                if (crete_ < 1e-7) crete_ = 0;
            }
            valeur_ = std::min(crete_, valeur_ + montee);
            sortie[i] = valeur_;
        }
    }

private:
    int p_source_, p_attaque_, p_tient_, p_relache_, p_seuil_;
    double par_ms_ = 48;
    double valeur_ = 0;
    double crete_ = 0;          // le plus fort niveau, tenu, puis qui redescend : là où va la valeur
    double tenue_ = 0;          // trames
    double relache_vue_ = -1, chute_ = 0, seuil_vu_ = 1, inv_seuil_ = 1;
};

const fabrique::Inscription inscription(fabrique::VRAI, reg::source::suiveur, fabrique::Niveau::piste,
                                        +[](std::uint8_t) -> std::unique_ptr<SourceModulation> { return std::make_unique<Suiveur>(); });

}  // namespace

}  // namespace atelier::voix
