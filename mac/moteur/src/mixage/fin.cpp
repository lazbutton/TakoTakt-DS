// TakoTakt Atelier : un effet calculé deux fois plus fin (voir fin.h).
#include "mixage/fin.h"

#include <cstddef>
#include <utility>
#include <vector>

#include "noyau/ports.h"
#include "noyau/surech.h"
#include "registre_gen.h"

namespace atelier::mixage {

namespace {

constexpr int DOUBLE = 2;

class PlusFin : public Effet {
public:
    PlusFin(std::unique_ptr<Effet> effet, std::uint8_t sorte) : effet_(std::move(effet)) {
        for (int n = 0; n < ports::PAR_EMPLACEMENT; n++) {
            const std::uint16_t code = n < ports::PAR_EFFET ? static_cast<std::uint16_t>(sorte * 256 + n)
                                                             : static_cast<std::uint16_t>(reg::code_module::emplacement * 256 + n - ports::PAR_EFFET);
            const reg::Reglage* r = reg::trouver(code);
            glisse_[n] = r != nullptr && r->genre == reg::Genre::continu;
        }
        valeurs_.assign(static_cast<std::size_t>(ports::PAR_EMPLACEMENT) * DOUBLE * LOT_MAX, 0.0);
    }

    void preparer(const Contexte& ctx) override {
        Contexte c = ctx;
        c.regler(DOUBLE * ctx.frequence);
        effet_->preparer(c);
        surech_ = std::make_unique<Surech>(ctx.frequence, DOUBLE, LOT_MAX);
        // Son retard doit tomber sur une trame : au besoin, une demie de plus.
        demie_ = effet_->retard() % DOUBLE != 0;
        retard_ = surech_->retard() + (effet_->retard() + (demie_ ? 1 : 0)) / DOUBLE;
        haut_g_.assign(DOUBLE * LOT_MAX, 0.0);
        haut_d_.assign(DOUBLE * LOT_MAX, 0.0);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] override {
        effet_->vider();
        surech_->vider();
        garde_g_ = garde_d_ = 0;
        neuf_ = true;
    }
    int retard() const noexcept [[clang::nonblocking]] override { return retard_; }
    double reduction_db() const noexcept [[clang::nonblocking]] override { return effet_->reduction_db(); }
    double silence_s() const noexcept [[clang::nonblocking]] override { return effet_->silence_s(); }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        // Les réglages : une valeur par demi-trame, en ligne droite s'ils glissent.
        for (int k = 0; k < ports::PAR_EMPLACEMENT; k++) doubler(lot.r[k], n, avant_[k], glisse_[k], place(k));
        if (lot.hauteur != nullptr) doubler(lot.hauteur, n, hauteur_avant_, true, hauteur_);
        neuf_ = false;
        double* g = haut_g_.data();
        double* d = haut_d_.data();
        surech_->monter(gauche, droite, n, g, d);
        Contexte c = *lot.ctx;
        c.regler(DOUBLE * lot.ctx->frequence);
        c.trame = DOUBLE * lot.ctx->trame;
        for (int a = 0; a < DOUBLE * n;) {
            const int b = a + LOT_MAX < DOUBLE * n ? a + LOT_MAX : DOUBLE * n;
            for (int k = 0; k < ports::PAR_EMPLACEMENT; k++) vue_[k] = place(k) + a;
            Lot le = lot;
            le.ctx = &c;
            le.debut = lot.debut + a / DOUBLE;
            le.n = b - a;
            le.nh = le.n * c.facteur;
            le.r = vue_;
            le.hauteur = lot.hauteur != nullptr ? hauteur_ + a : nullptr;
            effet_->traiter(le, g + a, d + a);
            c.trame += static_cast<std::uint64_t>(le.n);
            if (c.lecture) c.noires += le.n * c.tempo / (60 * c.frequence);
            a = b;
        }
        if (demie_)
            for (int i = 0; i < DOUBLE * n; i++) {
                std::swap(g[i], garde_g_);
                std::swap(d[i], garde_d_);
            }
        surech_->descendre(g, d, n, gauche, droite);
    }

private:
    double* place(int k) noexcept [[clang::nonblocking]] { return &valeurs_[static_cast<std::size_t>(k) * DOUBLE * LOT_MAX]; }
    void doubler(const double* v, int n, double& avant, bool glisse, double* sortie) const noexcept [[clang::nonblocking]] {
        if (neuf_) avant = v[0];
        for (int i = 0; i < n; i++) {
            sortie[2 * i] = glisse ? 0.5 * (avant + v[i]) : v[i];
            sortie[2 * i + 1] = v[i];
            avant = v[i];
        }
    }

    std::unique_ptr<Effet> effet_;
    std::unique_ptr<Surech> surech_;
    std::vector<double> valeurs_, haut_g_, haut_d_;
    const double* vue_[ports::PAR_EMPLACEMENT] = {};
    double avant_[ports::PAR_EMPLACEMENT] = {};
    bool glisse_[ports::PAR_EMPLACEMENT] = {};
    double hauteur_[DOUBLE * LOT_MAX] = {}, hauteur_avant_ = 0;
    double garde_g_ = 0, garde_d_ = 0;
    int retard_ = 0;
    bool demie_ = false, neuf_ = true;
};

}  // namespace

bool gagne_a_etre_fin(std::uint8_t sorte) {
    namespace m = reg::code_module;
    return sorte == m::saturation || sorte == m::distorsion || sorte == m::pli || sorte == m::fx_filtre;
}

std::unique_ptr<Effet> plus_fin(std::unique_ptr<Effet> effet, std::uint8_t sorte) { return std::make_unique<PlusFin>(std::move(effet), sorte); }

}  // namespace atelier::mixage
