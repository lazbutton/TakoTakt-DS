// TakoTakt Atelier : les petits filtres des effets de couleur, à la fréquence de la carte.
//
// Tous sont sans retard dans leur boucle (ZDF, forme trapézoïdale) : justes, et stables quand leur coupure
// bouge à chaque trame. Chacun ne refait ses coefficients que si son réglage a bougé, et purge ses états à
// la fin d'un lot : une queue de filtre finit à zéro, pas en nombres dénormaux.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <numbers>
#include <vector>

#include "noyau/bloc.h"

namespace atelier::effets::couleur {

inline constexpr double PI = std::numbers::pi;

// Les deux côtés d'un coup : le même calcul, une seule instruction.
using Paire = double __attribute__((vector_size(16)));
inline constexpr Paire paire(double g, double d) noexcept [[clang::nonblocking]] { return Paire{g, d}; }

// En dessous de −400 dB, un état vaut zéro.
inline double purger(double s) noexcept [[clang::nonblocking]] { return std::fabs(s) < 1e-20 ? 0 : s; }
inline void purger(Paire& s) noexcept [[clang::nonblocking]] { s = paire(purger(s[0]), purger(s[1])); }

inline double en_gain(double db) noexcept [[clang::nonblocking]] { return std::pow(10.0, db / 20); }

// Des dB au gain, trame par trame : la puissance n'est refaite que si le réglage a bougé.
class Gain {
public:
    double operator()(double db) noexcept [[clang::nonblocking]] {
        if (db != db_) {
            db_ = db;
            gain_ = en_gain(db);
        }
        return gain_;
    }

private:
    double db_ = 0, gain_ = 1;
};

// Le coefficient d'un filtre trapézoïdal : tan(π f / fréquence).
class Coupure {
public:
    void preparer(double frequence) noexcept {
        inv_ = 1 / frequence;
        hz_ = -1;
    }
    double operator()(double hz) noexcept [[clang::nonblocking]] {
        if (hz != hz_) {
            hz_ = hz;
            g_ = std::tan(PI * std::min(hz * inv_, 0.49));
        }
        return g_;
    }

private:
    double inv_ = 1.0 / 48000, hz_ = -1, g_ = 0;
};

// Ce qui monte ou descend tout droit entre 0 et 1, pour un fondu.
inline double glisser(double v, double vers, double pas) noexcept [[clang::nonblocking]] {
    return v < vers ? std::min(vers, v + pas) : std::max(vers, v - pas);
}
inline constexpr double FONDU_CHOIX_S = 0.010;      // un choix qui change se fond en 10 ms

// Une ligne à retard, des deux côtés. Son retard ne change qu'avec vider().
class Ligne {
public:
    void preparer(int au_plus) {
        t_.assign(static_cast<std::size_t>(std::max(1, au_plus)), Paire{});
        retard_ = au_plus;
        ou_ = 0;
    }
    void vider() noexcept [[clang::nonblocking]] {
        std::fill(t_.begin(), t_.end(), Paire{});
        ou_ = 0;
    }
    // « retard » : au plus celui de preparer().
    void vider(int retard) noexcept [[clang::nonblocking]] {
        vider();
        retard_ = retard;
    }
    Paire passer(Paire x) noexcept [[clang::nonblocking]] {
        if (retard_ <= 0) return x;
        const Paire y = t_[static_cast<std::size_t>(ou_)];
        t_[static_cast<std::size_t>(ou_)] = x;
        if (++ou_ == retard_) ou_ = 0;
        return y;
    }
    void passer(double* g, double* d, int n) noexcept [[clang::nonblocking]] {
        for (int i = 0; i < n; i++) {
            const Paire y = passer(paire(g[i], d[i]));
            g[i] = y[0];
            d[i] = y[1];
        }
    }

private:
    std::vector<Paire> t_;
    int retard_ = 0, ou_ = 0;
};

// Un pôle : 6 dB par octave.
struct UnPole {
    Paire s{};
    Paire bas(Paire x, double g) noexcept [[clang::nonblocking]] {
        const Paire v = (x - s) * (g / (1 + g));
        const Paire y = v + s;
        s = y + v;
        return y;
    }
};

// Deux pôles : 12 dB par octave. k = 1 / Q.
struct DeuxPoles {
    Paire s1{}, s2{};
    struct Sorties {
        Paire bas, bande, haut;
    };
    Sorties passer(Paire x, double g, double k) noexcept [[clang::nonblocking]] {
        const double a1 = 1 / (1 + g * (g + k)), a2 = g * a1;
        const Paire v3 = x - s2;
        const Paire v1 = a1 * s1 + a2 * v3;
        const Paire v2 = s2 + g * v1;
        s1 = 2 * v1 - s1;
        s2 = 2 * v2 - s2;
        return {v2, v1, x - k * v1 - v2};
    }
    void purger_etats() noexcept [[clang::nonblocking]] {
        purger(s1);
        purger(s2);
    }
};

// Retire la composante continue (3 Hz) qu'une forme dissymétrique fabrique.
class SansContinu {
public:
    void preparer(double frequence) noexcept { g_ = std::tan(PI * 3 / frequence); }
    void vider() noexcept [[clang::nonblocking]] { p_ = {}; }
    void traiter(double* g, double* d, int n) noexcept [[clang::nonblocking]] {
        for (int i = 0; i < n; i++) {
            const Paire x = paire(g[i], d[i]), y = x - p_.bas(x, g_);
            g[i] = y[0];
            d[i] = y[1];
        }
        purger(p_.s);
    }

private:
    double g_ = 0;
    UnPole p_;
};

// Un plateau dans les aigus, un pôle, centré sur une fréquence : il y fait la moitié de son gain (en dB),
// et −x dB défont exactement +x dB. « bascule » : moitié en haut, moitié en bas, le centre ne bouge pas.
class Plateau {
public:
    void preparer(double frequence, double centre_hz) noexcept {
        g0_ = std::tan(PI * centre_hz / frequence);
        db_ = 1e9;
    }
    void vider() noexcept [[clang::nonblocking]] { p_ = {}; }
    template <bool BASCULE = false>
    void traiter(const double* db, double echelle, double* g, double* d, int n) noexcept [[clang::nonblocking]] {
        // À zéro il ne change rien, mais son état suit : il peut repartir sans cassure.
        for (int i = 0; i < n; i++) {
            if (db[i] != db_) {
                db_ = db[i];
                const double racine = std::pow(10.0, db_ * echelle / 40);
                haut_ = racine * racine;
                c_ = g0_ * racine;
                tout_ = BASCULE ? 1 / racine : 1;
            }
            const Paire x = paire(g[i], d[i]);
            const Paire bas = p_.bas(x, c_);
            const Paire y = tout_ * (x + (haut_ - 1) * (x - bas));
            g[i] = y[0];
            d[i] = y[1];
        }
        purger(p_.s);
    }

private:
    double g0_ = 0, db_ = 1e9, haut_ = 1, c_ = 0, tout_ = 1;
    UnPole p_;
};

// Un coupe-bas ou un coupe-haut (12 dB par octave, Butterworth) qui, au bout de sa course, s'ouvre tout à
// fait : il se retire en 10 ms, et ne coûte plus rien.
class Coupe {
public:
    enum class Sens { bas, haut };
    // « bout » : la valeur du réglage où il ne coupe plus rien.
    void preparer(double frequence, Sens sens, double bout) noexcept {
        coupure_.preparer(frequence);
        sens_ = sens;
        bout_ = bout;
        pas_ = 1 / (FONDU_CHOIX_S * frequence);
    }
    void vider() noexcept [[clang::nonblocking]] {
        f_ = {};
        present_ = 0;
        neuf_ = true;
    }
    void traiter(const double* hz, double* g, double* d, int n) noexcept [[clang::nonblocking]] {
        if (neuf_) present_ = ouvert(hz[0]) ? 0 : 1;
        neuf_ = false;
        if (present_ <= 0 && ouvert(hz[0]) && ouvert(hz[n - 1])) {
            f_ = {};
            return;
        }
        for (int i = 0; i < n; i++) {
            present_ = glisser(present_, ouvert(hz[i]) ? 0 : 1, pas_);
            const Paire x = paire(g[i], d[i]);
            const DeuxPoles::Sorties s = f_.passer(x, coupure_(hz[i]), std::numbers::sqrt2);
            const Paire y = x + present_ * ((sens_ == Sens::bas ? s.haut : s.bas) - x);
            g[i] = y[0];
            d[i] = y[1];
        }
        f_.purger_etats();
    }

private:
    bool ouvert(double hz) const noexcept [[clang::nonblocking]] { return sens_ == Sens::bas ? hz <= bout_ : hz >= bout_; }
    Coupure coupure_;
    DeuxPoles f_;
    Sens sens_ = Sens::bas;
    double bout_ = 20, present_ = 0, pas_ = 0;
    bool neuf_ = true;
};

// Le gain de sortie, en dB.
class Sortie {
public:
    void traiter(const double* db, double* g, double* d, int n) noexcept [[clang::nonblocking]] {
        for (int i = 0; i < n; i++) {
            const double v = gain_(db[i]);
            g[i] *= v;
            d[i] *= v;
        }
    }

private:
    Gain gain_;
};

}  // namespace atelier::effets::couleur
