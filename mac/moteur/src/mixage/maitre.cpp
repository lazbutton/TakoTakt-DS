// TakoTakt Atelier : le bout du général (voir maitre.h).
#include "mixage/maitre.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstring>

#include "noyau/ports.h"

namespace atelier::mixage {

namespace {

using effets::dynamique::Constante;

// Ce que le limiteur du général a de fixe. Trois millisecondes d'anticipation : aucune distorsion mesurable
// d'une basse, et 4,3 ms de retard en tout à 48 kHz.
constexpr double ANTICIPATION_MS = 3;
constexpr Constante SANS_GAIN{0}, ANTICIPATION{ANTICIPATION_MS}, RELACHE{100}, OUI{1}, LIES{100};

}  // namespace

Maitre::Maitre() : p_plafond_(ports::piste(reg::id::general_plafond)), p_limiteur_(ports::piste(reg::id::general_limiteur)) {}

void Maitre::preparer(const Contexte& ctx) {
    limite_.preparer(ctx.frequence, ANTICIPATION_MS, false);
    sec_.preparer(2, limite_.retard(), ctx.frequence);
    sec_.viser(limite_.retard());
    pas_ = 1 / (0.005 * ctx.frequence);
    tient_ = 1;
    chauffe_ = 0;
    dort_ = false;
    calme_ = retard() + 1;
    entre_.vider();
    crete_ = 0;
    mesure_.preparer(ctx.frequence);
    a_un_dixieme_ = false;
    niveaux_ = {};
}

void Maitre::traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const int n = lot.n;
    double sg[LOT_MAX], sd[LOT_MAX];
    std::memcpy(sg, gauche, static_cast<std::size_t>(n) * sizeof(double));
    std::memcpy(sd, droite, static_cast<std::size_t>(n) * sizeof(double));
    const bool silence = std::all_of(sg, sg + n, [](double x) { return x == 0; }) && std::all_of(sd, sd + n, [](double x) { return x == 0; });
    calme_ = silence ? std::min(calme_ + n, retard() + 1) : 0;
    double* sec[2] = {sg, sd};
    sec_.passer(sec, n);

    const bool veut = lot.r[p_limiteur_][0] >= 0.5;
    if (veut && dort_) {
        // Il revient : sa mémoire se remplit d'abord, sans qu'on l'entende.
        limite_.vider();
        chauffe_ = 2 * retard();
        dort_ = false;
    }
    if (!dort_) {
        effets::dynamique::ReglagesLimitation r;
        r.gain = SANS_GAIN.v;
        r.plafond = lot.r[p_plafond_];
        r.anticipation = ANTICIPATION.v;
        r.relache = RELACHE.v;
        r.vraie_crete = OUI.v;
        r.lien = LIES.v;
        limite_.traiter(r, n, gauche, droite);
    }
    if (veut && chauffe_ <= 0 && tient_ >= 1) {
        // D'ordinaire : le limiteur, seul.
    } else {
        for (int i = 0; i < n; i++) {
            if (chauffe_ > 0) chauffe_--;
            tient_ = veut && chauffe_ == 0 ? std::min(1.0, tient_ + pas_) : std::max(0.0, tient_ - pas_);
            gauche[i] = tient_ > 0 ? sg[i] + tient_ * (gauche[i] - sg[i]) : sg[i];
            droite[i] = tient_ > 0 ? sd[i] + tient_ * (droite[i] - sd[i]) : sd[i];
        }
        dort_ = !veut && tient_ <= 0;
    }

    for (int i = 0; i < n; i++) {
        double cg = 0, cd = 0;
        entre_.lire(gauche[i], droite[i], true, cg, cd);
        crete_ = std::max(crete_, std::max(cg, cd));
        const double g = std::fabs(gauche[i]), d = std::fabs(droite[i]);
        niveaux_.crete[0] = std::max(niveaux_.crete[0], g);
        niveaux_.crete[1] = std::max(niveaux_.crete[1], d);
        niveaux_.energie[0] += g * g;
        niveaux_.energie[1] += d * d;
    }
    niveaux_.trames += static_cast<std::uint64_t>(n);
    if (mesure_.lire(gauche, droite, n, dixieme_)) a_un_dixieme_ = true;
}

Niveaux Maitre::relever() noexcept [[clang::nonblocking]] {
    const Niveaux n = niveaux_;
    niveaux_ = {};
    return n;
}

}  // namespace atelier::mixage
