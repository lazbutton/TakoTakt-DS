// TakoTakt Atelier : le sample d'un fût (voir echantillon.h).
#include "batterie/echantillon.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <numbers>

namespace atelier::batterie {

namespace {

constexpr double PI = std::numbers::pi;
// Le filtre : 32 zéros de chaque côté, 512 places entre deux, −110 dB hors de sa bande.
constexpr int ZEROS = 32, PLACES = 512;
constexpr double KAISER = 11.16;
constexpr std::size_t LARGE = 2 * ZEROS;
// Un son coupé à vif entre en une milliseconde et sort en deux.
constexpr double ENTREE_S = 0.001, SORTIE_S = 0.002;
// Au-dessous de ce niveau (−60 dB), un bord n'a pas besoin de fondu.
constexpr double NET = 1e-3;
constexpr double SOIXANTE = 6.907755278982137;

static_assert(Echantillon::MARGE > 2 * ZEROS + 1);

double bessel(double x) {
    double s = 1, t = 1;
    for (int k = 1; k < 60; k++) {
        t *= x / (2 * k);
        s += t * t;
        if (t * t < 1e-18 * s) break;
    }
    return s;
}
// Le filtre à cette distance de son centre, en trames.
double noyau(double x) {
    const double u = x / ZEROS;
    if (std::fabs(u) >= 1) return 0;
    const double sinc = x == 0 ? 1 : std::sin(PI * x) / (PI * x);
    return sinc * bessel(KAISER * std::sqrt(1 - u * u)) / bessel(KAISER);
}

// Deux rangements du même filtre. D'abord PLACES + 1 rangées de 64 coefficients contigus, pour lire à sa hauteur ou plus
// grave ; puis une moitié d'un trait, pour l'élargir d'un rapport quelconque.
constexpr std::size_t RANGEES = (PLACES + 1) * LARGE;
const std::vector<double>& table() {
    static const std::vector<double> T = [] {
        std::vector<double> t(RANGEES + static_cast<std::size_t>(ZEROS * PLACES) + 2, 0.0);
        for (std::size_t p = 0; p <= PLACES; p++)
            for (std::size_t j = 0; j < LARGE; j++) {
                const double x = static_cast<double>(j) - (ZEROS - 1) - static_cast<double>(p) / PLACES;
                // À une trame entière, un seul coefficient : la trame elle-même, exactement.
                t[p * LARGE + j] = p == 0 ? (x == 0 ? 1 : 0) : p == PLACES ? (x == 0 ? 1 : 0) : noyau(x);
            }
        for (std::size_t k = 0; k <= static_cast<std::size_t>(ZEROS * PLACES); k++) t[RANGEES + k] = noyau(static_cast<double>(k) / PLACES);
        return t;
    }();
    return T;
}

inline double somme_droite(const float* x, const double* a, const double* b, double part) noexcept [[clang::nonblocking]] {
    double s[4] = {};
    for (std::size_t j = 0; j < LARGE; j += 4)
        for (std::size_t k = 0; k < 4; k++) s[k] += static_cast<double>(x[j + k]) * (a[j + k] + part * (b[j + k] - a[j + k]));
    return s[0] + s[1] + s[2] + s[3];
}

}  // namespace

bool echantillon_lisible(std::size_t taille, double frequence, int canaux) {
    if ((canaux != 1 && canaux != 2) || !(frequence >= Echantillon::FREQUENCE_MIN && frequence <= Echantillon::FREQUENCE_MAX)) return false;
    const std::size_t par_trame = 2 * static_cast<std::size_t>(canaux);
    return taille > 0 && taille % par_trame == 0 && static_cast<double>(taille / par_trame) <= Echantillon::SECONDES_MAX * frequence + 0.5;
}

std::shared_ptr<const Echantillon> echantillon_de(const std::uint8_t* octets, std::size_t taille, double frequence, int canaux) {
    if (octets == nullptr || !echantillon_lisible(taille, frequence, canaux)) return nullptr;
    const std::size_t par_trame = 2 * static_cast<std::size_t>(canaux);
    auto e = std::make_shared<Echantillon>();
    e->frequence = frequence;
    e->canaux = canaux;
    e->n = static_cast<int>(taille / par_trame);
    constexpr std::size_t M = Echantillon::MARGE;
    std::size_t n = static_cast<std::size_t>(e->n);
    Echantillon::Octave premiere;
    for (int c = 0; c < canaux; c++) {
        std::vector<float>& x = premiere.cotes[c];
        x.assign(n + 2 * M, 0.0F);
        for (std::size_t i = 0; i < n; i++) {
            const std::uint8_t* o = octets + i * par_trame + 2 * static_cast<std::size_t>(c);
            x[M + i] = static_cast<float>(static_cast<std::int16_t>(static_cast<std::uint16_t>(o[0] | o[1] << 8))) / 32768.0F;
        }
        e->commence_net = e->commence_net || std::fabs(x[M]) > NET;
        e->finit_net = e->finit_net || std::fabs(x[M + n - 1]) > NET;
    }
    e->octaves.push_back(std::move(premiere));
    // Chaque octave : celle d'avant, filtrée à la moitié de sa bande, une trame sur deux.
    const double* demi = table().data() + RANGEES;
    for (int k = 1; k < Echantillon::OCTAVES; k++) {
        const std::size_t avant = n;
        n = (n + 1) / 2;
        Echantillon::Octave o;
        for (int c = 0; c < canaux; c++) {
            const std::vector<float>& de = e->octaves.back().cotes[c];
            std::vector<float>& x = o.cotes[c];
            x.assign(n + 2 * M, 0.0F);
            for (std::size_t i = 0; i < n; i++) {
                const auto milieu = static_cast<std::ptrdiff_t>(M + 2 * i);
                double y = 0.5 * static_cast<double>(de[static_cast<std::size_t>(milieu)]);
                for (std::ptrdiff_t j = 1; j < 2 * ZEROS; j++) {
                    const double w = 0.5 * demi[static_cast<std::size_t>(j) * PLACES / 2];
                    const std::ptrdiff_t a = milieu - j, b = milieu + j;
                    if (a >= 0) y += w * static_cast<double>(de[static_cast<std::size_t>(a)]);
                    if (b < static_cast<std::ptrdiff_t>(avant + 2 * M)) y += w * static_cast<double>(de[static_cast<std::size_t>(b)]);
                }
                x[M + i] = static_cast<float>(y);
            }
        }
        e->octaves.push_back(std::move(o));
    }
    return e;
}

void LectureEchantillon::preparer(double frequence) {
    filtre_ = table().data();
    carte_ = frequence;
    e_ = nullptr;
}

void LectureEchantillon::commencer(const Echantillon* e, double debut, double fin, bool a_l_envers) noexcept [[clang::nonblocking]] {
    e_ = e;
    if (e == nullptr) return;
    base_ = e->frequence / carte_;
    // Des trames entières : à sa hauteur, il est lu tel quel. Le début après la fin ne laisse rien.
    const double a = std::floor(0.01 * std::clamp(debut, 0.0, 100.0) * e->n + 0.5), b = std::floor(0.01 * std::clamp(fin, 0.0, 100.0) * e->n + 0.5);
    longueur_ = b - a;
    if (!(longueur_ >= 1)) {
        e_ = nullptr;
        return;
    }
    sens_ = a_l_envers ? -1 : 1;
    ici_ = a_l_envers ? b - 1 : a;
    bout_ = a_l_envers ? a : b - 1;
    // Un bord qui n'est pas celui du fichier tombe n'importe où dans l'onde. Au départ du fichier, l'attaque reste entière.
    const bool au_debut = a <= 0, a_la_fin = b >= e->n;
    monte_ = a_l_envers ? !a_la_fin || e->finit_net : !au_debut;
    descend_ = a_l_envers ? !au_debut || e->commence_net : !a_la_fin || e->finit_net;
    age_ = eteint_ = 0;
    accord_vu_ = 0;
    rapport_ = base_;
    declin_vu_ = 1;
    perte_ = 0;
}

void LectureEchantillon::lire(const double* accord, const double* declin, double* gauche, double* droite, int n) noexcept [[clang::nonblocking]] {
    std::fill_n(gauche, n, 0.0);
    const bool stereo_la = stereo();
    if (stereo_la) std::fill_n(droite, n, 0.0);
    if (e_ == nullptr) return;
    double* sorties[2] = {gauche, droite};
    for (int i = 0; i < n; i++) {
        if (accord[i] != accord_vu_) {
            accord_vu_ = accord[i];
            rapport_ = base_ * std::exp2(std::clamp(accord_vu_, -48.0, 48.0) / 12);
            if (!std::isfinite(rapport_)) rapport_ = base_;
        }
        const double reste = (bout_ - ici_) * sens_;
        if (!(reste >= 0)) {
            e_ = nullptr;
            return;
        }
        // Decay : à 1, il va jusqu'à son bout ; plus court, il perd 60 dB d'autant plus tôt. Rien ne saute au passage.
        if (declin[i] != declin_vu_) {
            declin_vu_ = declin[i];
            perte_ = declin_vu_ < 1 ? std::pow(std::max(declin_vu_, 0.01), -1.4) - 1 : 0;
        }
        double gain = eteint_ > 0 ? std::exp(-SOIXANTE * eteint_) : 1;
        eteint_ += perte_ * rapport_ / longueur_;
        if (eteint_ > 5.0 / 3) {
            e_ = nullptr;
            return;
        }
        if (monte_) {
            const double t = age_ / (ENTREE_S * carte_);
            if (t < 1) gain *= t;
            else monte_ = false;
        }
        age_ += 1;
        if (descend_) gain *= std::min(1.0, reste / (rapport_ * SORTIE_S * carte_));

        // L'octave où il se lit à deux fois sa vitesse au plus.
        std::size_t o = 0;
        double r = rapport_, ou = ici_;
        while (r > 2 && o + 1 < e_->octaves.size()) {
            r *= 0.5;
            ou *= 0.5;
            o++;
        }
        const double entier = std::floor(ou), f = ou - entier;
        const auto place = static_cast<std::ptrdiff_t>(entier) + Echantillon::MARGE;
        const int cotes = stereo_la ? 2 : 1;
        if (r <= 1) {
            const double p = f * PLACES, pe = std::floor(p);
            const double* a = filtre_ + static_cast<std::size_t>(pe) * LARGE;
            for (int c = 0; c < cotes; c++) sorties[c][i] = gain * somme_droite(e_->octaves[o].cotes[c].data() + place - (ZEROS - 1), a, a + LARGE, p - pe);
        } else {
            // Plus aigu : le filtre s'élargit d'autant, sa bande s'arrête à celle de la carte.
            const double* demi = filtre_ + RANGEES;
            const double pas = PLACES / r;
            const auto portee = std::min(static_cast<std::ptrdiff_t>(ZEROS * r) + 1, static_cast<std::ptrdiff_t>(Echantillon::MARGE) - 1);
            double y[2] = {};
            const float* x[2] = {e_->octaves[o].cotes[0].data() + place, stereo_la ? e_->octaves[o].cotes[1].data() + place : nullptr};
            for (std::ptrdiff_t j = -portee; j <= portee; j++) {
                const double u = std::fabs(static_cast<double>(j) - f) * pas;
                if (u >= ZEROS * PLACES) continue;
                const auto k = static_cast<std::size_t>(u);
                const double w = demi[k] + (u - static_cast<double>(k)) * (demi[k + 1] - demi[k]);
                for (int c = 0; c < cotes; c++) y[c] += w * static_cast<double>(x[c][j]);
            }
            for (int c = 0; c < cotes; c++) sorties[c][i] = gain * y[c] / r;
        }
        ici_ += sens_ * rapport_;
    }
}

}  // namespace atelier::batterie
