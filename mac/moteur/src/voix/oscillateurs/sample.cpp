// TakoTakt Atelier : le son du Lab que joue une voix (voir sample.h).
#include "voix/oscillateurs/sample.h"

#include <algorithm>
#include <cmath>
#include <cstddef>

namespace atelier::voix::osc {

namespace {

constexpr int TAPS_MAX = 2 * SonDePiste::MARGE;

// Une zone, à l'endroit ou à rebours. À rebours avec une boucle, la tête ne s'entend pas : on part de la fin de la boucle, et
// on y tourne (synthe_envers, source/coeur/synthe.h).
SonDePiste::Zone zone_faite(const SonDePiste::Brute& b, int canaux, bool rebours) {
    SonDePiste::Zone z;
    z.racine = b.racine;
    z.derniere = b.derniere;
    const std::size_t c = static_cast<std::size_t>(canaux);
    const std::size_t en_tout = std::min<std::size_t>(static_cast<std::size_t>(b.tete) + b.boucle, b.trames.size() / c);
    const std::size_t boucle = std::min<std::size_t>(b.boucle, en_tout), tete = en_tout - boucle;
    const std::size_t de = rebours && boucle > 0 ? tete : 0, n = en_tout - de;
    z.tete = static_cast<int>(rebours && boucle > 0 ? 0 : tete);
    z.boucle = static_cast<int>(boucle);
    constexpr std::size_t M = SonDePiste::MARGE;
    for (std::size_t k = 0; k < c; k++) {
        std::vector<float>& x = z.cotes[k];
        x.assign(M + n + 2 * M, 0.0F);
        for (std::size_t i = 0; i < n; i++) {
            const std::size_t la = rebours ? en_tout - 1 - i : de + i;
            x[M + i] = static_cast<float>(b.trames[la * c + k]) / 32768.0F;
        }
        // La boucle se suit elle-même : le filtre lit son début après sa fin, sans jamais sentir la couture.
        if (boucle > 0)
            for (std::size_t i = 0; i < 2 * M; i++) x[M + n + i] = x[M + n - boucle + i % boucle];
    }
    return z;
}

}  // namespace

std::shared_ptr<const SonDePiste> SonDePiste::faire(std::span<const Brute> brutes, int canaux, double frequence, bool depuis_la_boucle, int envers) {
    if (brutes.empty() || (canaux != 1 && canaux != 2) || !(frequence > 0)) return nullptr;
    auto s = std::make_shared<SonDePiste>();
    s->frequence = frequence;
    s->canaux = canaux;
    s->depuis_la_boucle = depuis_la_boucle;
    s->envers = std::clamp(envers, 0, 2);
    for (const Brute& b : brutes) {
        if (b.trames.size() < static_cast<std::size_t>(canaux)) return nullptr;
        if (s->envers != 1) s->zones.push_back(zone_faite(b, canaux, false));
        if (s->envers != 0) s->a_l_envers.push_back(zone_faite(b, canaux, true));
    }
    if (s->zones.empty()) s->zones = s->a_l_envers;
    return s;
}

void LectureSample::commencer(const SonDePiste& son, int note, bool rebours, bool sonnait) noexcept [[clang::nonblocking]] {
    const bool suit = sonnait && zone_ != nullptr;
    zone_ = &son.zone_de(note, rebours);
    ici_ = son.depuis_la_boucle && !rebours && zone_->boucle > 0 ? zone_->tete : 0;
    raccord_ = suit ? -1 : 0;
    if (!suit) dernier_[0] = dernier_[1] = 0;
}

// Le bord droit du filtre peut lire deux marges après la boucle : on y revient quand son bord gauche l'a quittée.
void LectureSample::retourner_dans_la_boucle() noexcept [[clang::nonblocking]] {
    const SonDePiste::Zone& z = *zone_;
    if (z.boucle <= 0) return;
    const double bout = z.tete + z.boucle + SonDePiste::MARGE;
    if (ici_ >= bout) ici_ -= z.boucle * (std::floor((ici_ - bout) / z.boucle) + 1);
}

void LectureSample::lire(double vitesse, double par, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const bool deux = stereo();
    std::fill_n(gauche, n, 0.0);
    if (deux) std::fill_n(droite, n, 0.0);
    if (zone_ == nullptr) return;
    const SonDePiste::Zone& z = *zone_;
    const int moitie = filtre_.moitie, taps = 2 * moitie;
    static_assert(SonDePiste::MARGE <= 64);
    double* sorties[2] = {gauche, droite};
    const double fin = z.boucle > 0 ? 1e300 : z.tete + moitie;
    for (int i = 0; i < n; i++) {
        if (ici_ < fin) {
            const double entier = std::floor(ici_), p = (ici_ - entier) * filtre_.places, pe = std::floor(p);
            const float* a = filtre_.coefficients + static_cast<std::ptrdiff_t>(pe) * taps;
            const auto part = static_cast<float>(p - pe);
            float poids[TAPS_MAX];
            for (int j = 0; j < taps; j++) poids[j] = a[j] + part * (a[j + taps] - a[j]);
            const std::ptrdiff_t place = static_cast<std::ptrdiff_t>(entier) + SonDePiste::MARGE - (moitie - 1);
            for (int c = 0; c < (deux ? 2 : 1); c++) {
                const float* x = z.cotes[c].data() + place;
                float s[8] = {};
                for (int j = 0; j < taps; j += 8)
                    for (int k = 0; k < 8; k++) s[k] += x[j + k] * poids[j + k];
                double t = 0;
                for (float v : s) t += static_cast<double>(v);
                sorties[c][i] = t;
            }
        }
        if (raccord_ != 0) {
            // La note repart en pleine voix : l'écart d'avec ce qui s'entendait s'éteint, au lieu d'un saut.
            if (raccord_ < 0) {
                raccord_ = RACCORD;
                for (int c = 0; c < 2; c++) saut_[c] = dernier_[c] - sorties[deux ? c : 0][i];
            }
            const double u = static_cast<double>(raccord_--) / RACCORD, part = u * u * (3 - 2 * u);
            for (int c = 0; c < (deux ? 2 : 1); c++) sorties[c][i] += saut_[c] * part;
        }
        ici_ += vitesse;
        vitesse += par;
        retourner_dans_la_boucle();
    }
    if (n > 0)
        for (int c = 0; c < 2; c++) dernier_[c] = sorties[deux ? c : 0][n - 1];
}

void LectureSample::avancer(double trames) noexcept [[clang::nonblocking]] {
    if (zone_ == nullptr) return;
    ici_ += trames;
    retourner_dans_la_boucle();
    dernier_[0] = dernier_[1] = 0;
    raccord_ = 0;
}

}  // namespace atelier::voix::osc
