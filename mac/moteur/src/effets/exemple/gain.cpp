// TakoTakt Atelier : un gain, l'exemple d'effet de l'ossature (voir gain.h).
//
// Ce qu'il montre, et que tout effet fait de même :
//   - ses réglages sont lot.r[n][i], « n » étant leur rang dans son module (ports::effet(reg::id::…)),
//     une valeur par trame, déjà lissée et menée par la grille : il ne lisse rien lui-même ;
//   - il rend le son traité seul, sur place : le mélange, la coupure et le retard du son d'entrée sont
//     faits par l'emplacement ;
//   - ce qui coûte (ici une puissance pour passer des dB au gain) ne se refait que si le réglage a bougé ;
//   - s'il retarde le son, il l'annonce (retard) et ce retard est exact, à la trame.
#include "effets/exemple/gain.h"

#include <algorithm>
#include <cmath>
#include <vector>

#include "noyau/ports.h"

namespace atelier::effets {

namespace {

class Gain : public Effet {
public:
    Gain(int n_sortie, int retard) : n_(n_sortie), retard_(retard), ligne_(static_cast<std::size_t>(2 * (retard + 1)), 0.0) {}

    void preparer(const Contexte&) override { vider(); }

    void vider() noexcept [[clang::nonblocking]] override {
        std::fill(ligne_.begin(), ligne_.end(), 0.0);
        ou_ = 0;
        db_ = 1e9;      // le gain se recalcule au premier échantillon
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* db = lot.r[n_];
        for (int i = 0; i < lot.n; i++) {
            if (db[i] != db_) {
                db_ = db[i];
                gain_ = std::pow(10.0, db_ / 20);
            }
            double g = gauche[i] * gain_, d = droite[i] * gain_;
            if (retard_ > 0) {
                // Une ligne à retard de « retard » trames : on y lit le plus ancien avant d'y écrire.
                const std::size_t k = static_cast<std::size_t>(2 * ou_);
                const double vg = ligne_[k], vd = ligne_[k + 1];
                ligne_[k] = g;
                ligne_[k + 1] = d;
                ou_ = (ou_ + 1) % retard_;
                g = vg;
                d = vd;
            }
            gauche[i] = g;
            droite[i] = d;
        }
    }

    int retard() const noexcept [[clang::nonblocking]] override { return retard_; }

private:
    int n_, retard_;
    std::vector<double> ligne_;
    int ou_ = 0;
    double db_ = 1e9, gain_ = 1;
};

}  // namespace

std::unique_ptr<Effet> gain_d_exemple(int n_sortie, int retard) { return std::make_unique<Gain>(n_sortie, retard); }
std::unique_ptr<Effet> gain_pour_saturation() { return gain_d_exemple(ports::effet(reg::id::saturation_sortie)); }

}  // namespace atelier::effets
