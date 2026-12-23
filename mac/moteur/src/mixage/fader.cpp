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
      p_reverbe_(ports::piste(reg::id::tranche_envoi_reverbe)),
      p_avant_(ports::piste(reg::id::tranche_envois_avant)) {}

void Fader::preparer(const Contexte& ctx) {
    pas_ = 1.0 / (0.005 * ctx.frequence);
    pas_verrou_ = 1.0 / (0.002 * ctx.frequence);
    db_ = 1e9;
    neuf_ = true;
    niveaux_ = {};
    directe_.preparer(ctx.frequence);
}

void Fader::traiter(const Lot& lot, bool entendue, double* gauche, double* droite, const Envois& envois) noexcept [[clang::nonblocking]] {
    const double* volume = lot.r[p_volume_];
    const double* pano = lot.r[p_pano_];
    const double* largeur = lot.r[p_largeur_];
    const double* echo = lot.r[p_echo_];
    const double* reverbe = lot.r[p_reverbe_];
    const double* avant = lot.r[p_avant_];
    const double pas = neuf_ ? 1e9 : pas_verrou_;
    neuf_ = false;
    const bool taire = !directe_.ouverte();
    for (int i = 0; i < lot.n; i++) {
        if (volume[i] != db_) {
            // Tout en bas de sa course (−90 dB), le volume est fermé.
            db_ = volume[i];
            vise_ = db_ <= -90 ? 0 : std::pow(10.0, db_ / 20);
        }
        ouverte_ = entendue ? std::min(1.0, ouverte_ + pas_) : std::max(0.0, ouverte_ - pas_);
        // La largeur : le milieu tel quel, les côtés plus ou moins. Le pano : une balance, qui baisse un côté.
        const double p = 0.01 * pano[i], a = gain_.vers(vise_, pas) * ouverte_;
        const double milieu = 0.5 * (gauche[i] + droite[i]), cote = 0.5 * (gauche[i] - droite[i]) * cotes_.vers(0.01 * largeur[i], pas);
        const double pg = gauche_.vers(p > 0 ? 1 - p : 1, pas), pd = droite_.vers(p < 0 ? 1 + p : 1, pas);
        const double sg = (milieu + cote) * a, sd = (milieu - cote) * a;
        double g = sg * pg, d = sd * pd;
        if (taire) {
            const double k = directe_.suivant();
            g *= k;
            d *= k;
        }
        // Ce qui part aux retours : après le pano, ou avant.
        const double v = avant_.vers(avant[i] >= 0.5 ? 1 : 0, pas), eg = sg * (pg + v * (1 - pg)), ed = sd * (pd + v * (1 - pd));
        const double e = echo_.vers(0.01 * echo[i], pas), r = reverbe_.vers(0.01 * reverbe[i], pas);
        gauche[i] = g;
        droite[i] = d;
        niveaux_.crete[0] = std::max(niveaux_.crete[0], std::fabs(g));
        niveaux_.crete[1] = std::max(niveaux_.crete[1], std::fabs(d));
        niveaux_.energie[0] += g * g;
        niveaux_.energie[1] += d * d;
        if (envois.echo[0] != nullptr) {
            envois.echo[0][i] = envois.echo[0][i] * a + eg * e;
            envois.echo[1][i] = envois.echo[1][i] * a + ed * e;
        }
        if (envois.reverbe[0] != nullptr) {
            envois.reverbe[0][i] = envois.reverbe[0][i] * a + eg * r;
            envois.reverbe[1][i] = envois.reverbe[1][i] * a + ed * r;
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
