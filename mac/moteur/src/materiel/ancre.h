// TakoTakt Atelier : l'heure du Mac et les trames de la carte, l'une dans l'autre.
//
// Un message MIDI porte l'heure où il est arrivé (l'horloge de Mach) ; le moteur, lui, compte des trames.
// À chaque bloc, la carte appelle : cette heure et la première trame du bloc font un point. Les réveils
// tremblent de quelques dizaines de microsecondes, et la carte ne tourne pas exactement à sa fréquence :
// une boucle du second ordre passe entre les points. Entre deux blocs, la droite se prolonge.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

#include <mach/mach_time.h>

namespace atelier::materiel {

// Ce que dure un top de l'horloge de Mach, en secondes. Hors du fil du son.
inline double secondes_par_top() {
    mach_timebase_info_data_t base{};
    mach_timebase_info(&base);
    return static_cast<double>(base.numer) / static_cast<double>(base.denom) * 1e-9;
}

class Ancre {
public:
    Ancre() : s_par_top_(secondes_par_top()) {}

    // Une sortie s'ouvre : l'heure du premier bloc fera foi. Hors du fil du son.
    void repartir(double frequence) noexcept {
        frequence_ = frequence;
        pente_ = 1 / frequence;
        connue_ = false;
        bloc_ = 0;
    }

    // Le fil du son : un bloc de n trames est demandé à cette heure ; « trame » est sa première.
    void bloc(std::uint64_t heure, double trame, std::uint32_t n) noexcept [[clang::nonblocking]] {
        const double t = secondes(heure);
        bloc_ = std::max(bloc_, n);
        const double e = t - (s_ + (trame - trame_) * pente_);
        // Le premier bloc, ou un trou (le Mac a dormi, la carte a sauté) : on repart d'ici.
        if (!connue_ || std::fabs(e) > TROU_S) {
            s_ = t;
            trame_ = trame;
            pente_ = 1 / frequence_;
            connue_ = true;
            return;
        }
        const double w = 6.283185307179586 * BANDE_HZ * n / frequence_;
        const double juste = std::clamp(e, -SURSAUT_S, SURSAUT_S);
        s_ += (trame - trame_) * pente_ + 1.4142135623730951 * w * juste;
        trame_ = trame;
        // Une carte s'écarte de sa fréquence de quelques dizaines de millionièmes, jamais d'un millième.
        pente_ = std::clamp(pente_ + w * w * juste / std::max<double>(n, 1), 0.999 / frequence_, 1.001 / frequence_);
    }

    bool connue() const noexcept [[clang::nonblocking]] { return connue_; }
    // Le plus grand bloc vu depuis l'ouverture.
    std::uint32_t plus_grand_bloc() const noexcept [[clang::nonblocking]] { return bloc_; }
    double frequence() const noexcept [[clang::nonblocking]] { return frequence_; }

    double secondes(std::uint64_t heure) const noexcept [[clang::nonblocking]] { return static_cast<double>(heure) * s_par_top_; }
    std::uint64_t heure(double s) const noexcept [[clang::nonblocking]] { return s <= 0 ? 0 : static_cast<std::uint64_t>(s / s_par_top_ + 0.5); }
    // La trame qui était demandée à cette seconde, et l'inverse.
    double trame_a(double s) const noexcept [[clang::nonblocking]] { return trame_ + (s - s_) / pente_; }
    double seconde_a(double trame) const noexcept [[clang::nonblocking]] { return s_ + (trame - trame_) * pente_; }

private:
    static constexpr double BANDE_HZ = 0.2;
    static constexpr double TROU_S = 0.05;
    static constexpr double SURSAUT_S = 0.002;      // un réveil en retard ne tire pas l'heure à lui

    double s_par_top_;
    double frequence_ = 48000, pente_ = 1.0 / 48000;
    double s_ = 0, trame_ = 0;
    std::uint32_t bloc_ = 0;
    bool connue_ = false;
};

}  // namespace atelier::materiel
