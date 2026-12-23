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

// Le coupe-continu : celui de la console, qui retire 1/1024 de sa mémoire à chaque trame, à 32 728,5 Hz.
constexpr double CONTINU_PAR_SECONDE = 33513982.0 / 1024 / 1024;
// Sa queue, sous ce niveau (−180 dB), est finie : le général peut se rendormir.
constexpr double CONTINU_FINI = 1e-9;

}  // namespace

Maitre::Maitre()
    : p_plafond_(ports::piste(reg::id::general_plafond)),
      p_limiteur_(ports::piste(reg::id::general_limiteur)),
      p_continu_(ports::piste(reg::id::general_continu)) {}

void Maitre::preparer(const Contexte& ctx) {
    limite_.preparer(ctx.frequence, ANTICIPATION_MS, false);
    sec_.preparer(2, limite_.retard(), ctx.frequence);
    sec_.viser(limite_.retard());
    pas_ = 1 / (0.005 * ctx.frequence);
    continu_r_ = std::exp(-CONTINU_PAR_SECONDE / ctx.frequence);
    continu_x_[0] = continu_x_[1] = continu_y_[0] = continu_y_[1] = 0;
    continu_part_ = 0;
    continu_neuf_ = true;
    tient_ = 1;
    chauffe_ = 0;
    dort_ = false;
    calme_ = retard() + 1;
    entre_.vider();
    crete_ = commun_ = 0;
    mesure_.preparer(ctx.frequence);
    a_un_dixieme_ = false;
    niveaux_ = {};
}

void Maitre::traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const int n = lot.n;
    // Le coupe-continu, devant le limiteur : le plafond se tient sur ce qui sort. Coupé, et sa part revenue
    // à zéro, le son n'y passe plus du tout.
    const bool coupe = lot.r[p_continu_][0] >= 0.5;
    if (continu_neuf_) continu_part_ = coupe ? 1 : 0;
    continu_neuf_ = false;
    if (coupe || continu_part_ > 0) {
        double* const cotes[2] = {gauche, droite};
        for (int c = 0; c < 2; c++) {
            double x1 = continu_x_[c], y1 = continu_y_[c], part = continu_part_;
            bool nul = true;
            for (int i = 0; i < n; i++) {
                const double x = cotes[c][i];
                nul = nul && x == 0;
                y1 = continu_r_ * (y1 + x - x1);
                x1 = x;
                part = coupe ? std::min(1.0, part + pas_) : std::max(0.0, part - pas_);
                cotes[c][i] = x + part * (y1 - x);
            }
            // Plus rien n'entre et sa queue ne s'entend plus : elle s'arrête, pour que le silence en soit un.
            if (nul && std::fabs(y1) < CONTINU_FINI) {
                y1 = 0;
                if (std::fabs(cotes[c][n - 1]) < CONTINU_FINI) std::fill_n(cotes[c], n, 0.0);
            }
            continu_x_[c] = x1;
            continu_y_[c] = y1;
            if (c == 1) continu_part_ = part;
        }
    }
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
        commun_ += gauche[i] * droite[i];
    }
    niveaux_.trames += static_cast<std::uint64_t>(n);
    if (mesure_.lire(gauche, droite, n, dixieme_)) a_un_dixieme_ = true;
}

void Maitre::assainir() noexcept [[clang::nonblocking]] {
    limite_.vider();
    sec_.vider();
    continu_x_[0] = continu_x_[1] = continu_y_[0] = continu_y_[1] = 0;
    entre_.vider();
    mesure_.assainir();
    a_un_dixieme_ = false;
    crete_ = commun_ = 0;
    niveaux_ = {};
}

Niveaux Maitre::relever() noexcept [[clang::nonblocking]] {
    const Niveaux n = niveaux_;
    niveaux_ = {};
    return n;
}

}  // namespace atelier::mixage
