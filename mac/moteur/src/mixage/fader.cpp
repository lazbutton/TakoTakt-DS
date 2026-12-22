// TakoTakt Atelier : le bout d'une tranche (voir fader.h).
#include "mixage/fader.h"

#include <algorithm>
#include <cmath>

#include "noyau/ports.h"

namespace atelier::mixage {

Fader::Fader()
    : p_volume_(ports::piste(reg::id::tranche_volume)),
      p_pano_(ports::piste(reg::id::tranche_pano)),
      p_largeur_(ports::piste(reg::id::tranche_largeur)),
      p_echo_(ports::piste(reg::id::tranche_envoi_echo)),
      p_reverbe_(ports::piste(reg::id::tranche_envoi_reverbe)) {}

void Fader::preparer(const Contexte& ctx) {
    pas_ = 1.0 / (0.005 * ctx.frequence);
    db_ = 1e9;
    niveaux_ = {};
}

void Fader::traiter(const Lot& lot, bool entendue, double* gauche, double* droite, const Envois& envois) noexcept [[clang::nonblocking]] {
    const double* volume = lot.r[p_volume_];
    const double* pano = lot.r[p_pano_];
    const double* largeur = lot.r[p_largeur_];
    const double* echo = lot.r[p_echo_];
    const double* reverbe = lot.r[p_reverbe_];
    for (int i = 0; i < lot.n; i++) {
        if (volume[i] != db_) {
            // Tout en bas de sa course (−90 dB), le volume est fermé.
            db_ = volume[i];
            gain_ = db_ <= -90 ? 0 : std::pow(10.0, db_ / 20);
        }
        ouverte_ = entendue ? std::min(1.0, ouverte_ + pas_) : std::max(0.0, ouverte_ - pas_);
        // La largeur : le milieu tel quel, les côtés plus ou moins. Le pano : une balance, qui baisse un côté.
        const double milieu = 0.5 * (gauche[i] + droite[i]), cote = 0.5 * (gauche[i] - droite[i]) * 0.01 * largeur[i];
        const double p = 0.01 * pano[i], a = gain_ * ouverte_;
        const double g = (milieu + cote) * a * (p > 0 ? 1 - p : 1), d = (milieu - cote) * a * (p < 0 ? 1 + p : 1);
        gauche[i] = g;
        droite[i] = d;
        niveaux_.crete[0] = std::max(niveaux_.crete[0], std::fabs(g));
        niveaux_.crete[1] = std::max(niveaux_.crete[1], std::fabs(d));
        niveaux_.energie[0] += g * g;
        niveaux_.energie[1] += d * d;
        if (envois.echo[0] != nullptr) {
            envois.echo[0][i] = envois.echo[0][i] * a + g * 0.01 * echo[i];
            envois.echo[1][i] = envois.echo[1][i] * a + d * 0.01 * echo[i];
        }
        if (envois.reverbe[0] != nullptr) {
            envois.reverbe[0][i] = envois.reverbe[0][i] * a + g * 0.01 * reverbe[i];
            envois.reverbe[1][i] = envois.reverbe[1][i] * a + d * 0.01 * reverbe[i];
        }
    }
    niveaux_.trames += static_cast<std::uint64_t>(lot.n);
}

Niveaux Fader::relever() noexcept [[clang::nonblocking]] {
    const Niveaux n = niveaux_;
    niveaux_ = {};
    return n;
}

}  // namespace atelier::mixage
