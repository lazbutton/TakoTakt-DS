// TakoTakt Atelier : une boucle attrapée, en huit samples (voir boucle.h).
#include "lien/boucle.h"

#include <algorithm>
#include <cmath>
#include <numbers>
#include <utility>

#include "batterie/coup.h"
#include "mixage/fondu.h"
#include "registre_gen.h"

namespace atelier::lien {

namespace {

constexpr std::size_t z(int i) noexcept { return static_cast<std::size_t>(i); }

// Pour descendre à une autre fréquence : un sinus cardinal, arrêté sous la moitié de la nouvelle, à −90 dB.
constexpr int PLACES = 512, ZEROS = 32;
constexpr double BANDE = 0.92, KAISER = 9;

double bessel(double x) {
    double s = 1, t = 1;
    for (int k = 1; k < 60; k++) {
        t *= x / (2 * k);
        s += t * t;
        if (t * t < 1e-18 * s) break;
    }
    return s;
}

}  // namespace

Boucle::Boucle(live::Attrapee&& a, std::uint32_t jeton) : a_(std::move(a)) {
    annonce_.jeton = jeton;
    annonce_.suite = static_cast<std::uint8_t>(a_.suite);
    annonce_.manque = static_cast<float>(a_.manque);
    annonce_.mesures = static_cast<std::uint8_t>(a_.mesures);
    annonce_.tempo = a_.tempo;
    if (a_.suite != live::Attrapee::Suite::faite) return;

    // Les deux côtés pareils : un seul suffit, au bit près.
    double crete = 0;
    bool deux = false;
    for (std::size_t i = 0; i < a_.cotes[0].size(); i++) {
        const auto g = static_cast<double>(a_.cotes[0][i]), d = static_cast<double>(a_.cotes[1][i]);
        crete = std::max(crete, std::max(std::fabs(g), std::fabs(d)));
        deux = deux || g != d;
    }
    annonce_.canaux = deux ? 2 : 1;
    // À la fréquence de la carte ; à la moitié d'une carte rapide ; plus bas si elle pèse trop.
    double frequence = a_.frequence;
    while (frequence > 50000) frequence /= 2;
    const double secondes = static_cast<double>(a_.coupes[TRANCHES] - a_.coupes[0]) / a_.frequence;
    if (secondes * frequence * 2 * annonce_.canaux * 4 / 3 > POIDS * std::max(a_.mesures / 2.0, 1.0)) frequence = std::min(frequence, 32000.0);
    annonce_.frequence = static_cast<std::uint32_t>(std::lround(frequence));
    pas_ = a_.frequence / annonce_.frequence;
    couture_ = static_cast<int>(std::lround(COUTURE_S * annonce_.frequence));
    if (pas_ != 1) {
        moitie_ = static_cast<int>(std::ceil(ZEROS * pas_));
        filtre_.resize(z((PLACES + 1) * 2 * moitie_));
        const double bande = BANDE / pas_;
        for (int p = 0; p <= PLACES; p++)
            for (int j = 0; j < 2 * moitie_; j++) {
                const double x = j - (moitie_ - 1) - static_cast<double>(p) / PLACES, u = x / moitie_;
                const double sinc = x == 0 ? 1 : std::sin(std::numbers::pi * bande * x) / (std::numbers::pi * bande * x);
                filtre_[z(p * 2 * moitie_ + j)] = static_cast<float>(std::fabs(u) >= 1 ? 0 : bande * sinc * bessel(KAISER * std::sqrt(1 - u * u)) / bessel(KAISER));
            }
    }
    for (int k = 0; k < TRANCHES; k++)
        annonce_.trames.push_back(static_cast<std::uint32_t>(std::lround(static_cast<double>(a_.coupes[z(k + 1)] - a_.coupes[z(k)]) / pas_) + couture_));

    // Elle emplit ses seize bits, et le gain du sample lui rend son niveau ; un mélange si doux qu'il lui en faudrait moins
    // que rien s'écrit plus bas, le fader de sa piste reste à 0.
    constexpr double PLEINE = 0.98;
    gain_ = std::min(crete > 0 ? PLEINE / crete : 1, 1 / batterie::PLEIN);
    annonce_.gain = static_cast<float>(reg::borner(*reg::trouver(reg::id::fut_echantillon_gain), -20 * std::log10(gain_ * batterie::PLEIN)));
}

double Boucle::lire(int cote, double ou) const {
    const std::vector<float>& x = a_.cotes[cote];
    if (filtre_.empty()) return static_cast<double>(x[static_cast<std::size_t>(ou)]);
    const double entier = std::floor(ou), p = (ou - entier) * PLACES, pe = std::floor(p), part = p - pe;
    const float* w = &filtre_[static_cast<std::size_t>(pe) * z(2 * moitie_)];
    const float* s = &x[static_cast<std::size_t>(entier) - z(moitie_ - 1)];
    double y = 0;
    for (int j = 0; j < 2 * moitie_; j++) {
        const auto a = static_cast<double>(w[j]), b = static_cast<double>(w[j + 2 * moitie_]);
        y += static_cast<double>(s[j]) * (a + part * (b - a));
    }
    return y;
}

bool Boucle::suivant(msg::AttrapeeSon& m) {
    if (a_.suite != live::Attrapee::Suite::faite || tranche_ >= TRANCHES) return false;
    const std::uint32_t toutes = annonce_.trames[z(tranche_)], par_trame = 2u * annonce_.canaux;
    const auto n = std::min(static_cast<std::uint32_t>(MORCEAU) / par_trame, toutes - trame_);
    m.jeton = annonce_.jeton;
    m.tranche = static_cast<std::uint8_t>(tranche_);
    m.octets.octets.resize(static_cast<std::size_t>(n) * par_trame);
    std::uint8_t* o = m.octets.octets.data();
    const auto debut = static_cast<double>(a_.coupes[z(tranche_)]);
    for (std::uint32_t i = trame_; i < trame_ + n; i++) {
        // Elle entre pendant que celle d'avant sort ; les deux font un, à chaque trame.
        double k = 1;
        if (i < static_cast<std::uint32_t>(couture_)) k = mixage::doux(static_cast<double>(i + 1) / couture_);
        else if (toutes - i <= static_cast<std::uint32_t>(couture_)) k = 1 - mixage::doux(1 - static_cast<double>(toutes - i - 1) / couture_);
        for (int c = 0; c < annonce_.canaux; c++) {
            const double y = std::clamp(lire(c, debut + i * pas_) * gain_ * k, -1.0, 1.0);
            const auto v = static_cast<std::uint16_t>(static_cast<std::int16_t>(std::min(std::lround(y * 32768), 32767L)));
            *o++ = static_cast<std::uint8_t>(v & 0xFF);
            *o++ = static_cast<std::uint8_t>(v >> 8);
        }
    }
    trame_ += n;
    if (trame_ >= toutes) {
        tranche_++;
        trame_ = 0;
    }
    return true;
}

}  // namespace atelier::lien
