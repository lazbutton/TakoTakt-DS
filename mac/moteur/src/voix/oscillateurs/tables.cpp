// TakoTakt Atelier : la fabrique de la banque de tables d'ondes (voir tables.h).
#include "voix/oscillateurs/tables.h"

#include <algorithm>
#include <bit>
#include <cmath>
#include <complex>
#include <cstddef>
#include <ctime>
#include <memory>
#include <numbers>
#include <utility>
#include <vector>

// Les recettes : mac/sons/tables/usine.h, le seul endroit où une table d'usine se décrit.
#include "../../../../sons/tables/usine.h"

namespace atelier::voix::osc {

namespace {

using Complexe = std::complex<double>;

// La transformée de Fourier inverse, sans mise à l'échelle : x[m] = Σ X[n]·e^(+2πi·n·m / longueur).
// « longueur » est une puissance de 2.
void fourier_inverse(std::vector<Complexe>& x) {
    const std::size_t n = x.size();
    for (std::size_t i = 1, j = 0; i < n; i++) {
        std::size_t bit = n >> 1;
        for (; (j & bit) != 0; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(x[i], x[j]);
    }
    for (std::size_t pas = 2; pas <= n; pas <<= 1) {
        const double angle = 2 * std::numbers::pi / static_cast<double>(pas);
        const Complexe racine(std::cos(angle), std::sin(angle));
        for (std::size_t i = 0; i < n; i += pas) {
            Complexe w(1, 0);
            for (std::size_t k = 0; k < pas / 2; k++) {
                const Complexe a = x[i + k], b = x[i + k + pas / 2] * w;
                x[i + k] = a + b;
                x[i + k + pas / 2] = a - b;
                w *= racine;
            }
        }
    }
}

// Ce que la lecture par la spline laisse d'une harmonique qui fait « nu » tour par échantillon de la
// table (nu ≤ 1/8) : sinc⁶. De 1 à 0,86.
double gain_de_lecture(double nu) {
    const double x = std::numbers::pi * nu;
    const double sinc = x > 1e-9 ? std::sin(x) / x : 1.0;
    return sinc * sinc * sinc * sinc * sinc * sinc;
}

}  // namespace

const Banque& Banque::usine() {
    static const Banque banque(tables_usine::NOMBRE, tables_usine::CADRES, [](int t, int c, std::vector<Complexe>& x) {
        auto cadre = std::make_unique<tables_usine::Cadre>();
        *cadre = {};
        tables_usine::TABLES[t].recette(tables_usine::CADRES > 1 ? static_cast<double>(c) / (tables_usine::CADRES - 1) : 0.0, *cadre);
        // amplitude·sin(2πhx + phase) = Re(C·e^(2πi·h·x)), avec C = amplitude·(sin(phase) − i·cos(phase)).
        for (int h = 1; h <= harmoniques(0); h++) {
            const double a = cadre->amplitude[h], p = cadre->phase[h];
            x[static_cast<std::size_t>(h)] = Complexe(a * std::sin(p), -a * std::cos(p));
        }
    }, true);
    return banque;
}

std::shared_ptr<const Banque> Banque::d_un_son(std::span<const std::int16_t> trames, int canaux, int longueur, int nombre) {
    if (canaux < 1 || longueur < 2) return nullptr;
    const std::size_t n = static_cast<std::size_t>(longueur), c = static_cast<std::size_t>(canaux);
    nombre = static_cast<int>(std::min<std::size_t>(static_cast<std::size_t>(std::max(nombre, 0)), trames.size() / (n * c)));
    if (nombre < 1) return nullptr;
    // Un seul cycle fait deux cadres pareils : une table se lit toujours entre deux.
    const int cadres = std::clamp(nombre, 2, CADRES_MAX);
    std::vector<Complexe> tour(n);
    for (std::size_t i = 0; i < n; i++) tour[i] = std::polar(1.0, -2 * std::numbers::pi * static_cast<double>(i) / longueur);
    return std::shared_ptr<const Banque>(new Banque(1, cadres, [&](int, int cadre, std::vector<Complexe>& x) {
        const std::size_t rang = static_cast<std::size_t>(std::lround(static_cast<double>(cadre) * (nombre - 1) / (cadres - 1)));
        const std::int16_t* onde = trames.data() + rang * n * c;
        const double echelle = 2.0 / (32768.0 * longueur);
        if (std::has_single_bit(n)) {
            std::vector<Complexe> y(n);
            for (std::size_t i = 0; i < n; i++) y[i] = static_cast<double>(onde[i * c]);
            fourier_inverse(y);         // d'une onde réelle : la directe, conjuguée
            for (std::size_t h = 1; h <= static_cast<std::size_t>(harmoniques(0)) && 2 * h < n; h++) x[h] = std::conj(y[h]) * echelle;
            return;
        }
        for (std::size_t h = 1; h <= static_cast<std::size_t>(harmoniques(0)) && 2 * h < n; h++) {
            Complexe somme(0, 0);
            for (std::size_t i = 0, k = 0; i < n; i++) {
                somme += static_cast<double>(onde[i * c]) * tour[k];
                k += h;
                if (k >= n) k -= n;
            }
            x[h] = somme * echelle;
        }
    }, false));
}

Banque::Banque(int tables, int cadres, const Dit& dit, bool a_la_crete) : tables_(tables), cadres_(cadres) {
    const std::clock_t debut = std::clock();
    std::size_t place = 0;
    for (int e = 0; e < ETAGES; e++) {
        debut_[e] = place + AVANT;
        place += static_cast<std::size_t>(longueur(e)) + AVANT + APRES;
    }
    par_cadre_ = place;
    donnees_.assign(static_cast<std::size_t>(tables_) * cadres_ * par_cadre_, 0.0f);
    demi_aires_.assign(static_cast<std::size_t>(tables_) * cadres_, 0.0);

    // La compensation de la lecture, pour chaque harmonique de chaque étage.
    std::vector<double> compense[ETAGES];
    for (int e = 0; e < ETAGES; e++) {
        compense[e].assign(static_cast<std::size_t>(harmoniques(e)) + 1, 1.0);
        for (int h = 1; h <= harmoniques(e); h++) compense[e][static_cast<std::size_t>(h)] = 1 / gain_de_lecture(static_cast<double>(h) / longueur(e));
    }

    std::vector<Complexe> x, harmonique;
    for (int t = 0; t < tables_; t++) {
        for (int c = 0; c < cadres_; c++) {
            harmonique.assign(static_cast<std::size_t>(harmoniques(0)) + 1, Complexe(0, 0));
            dit(t, c, harmonique);
            // La crête du cadre : celle de son onde entière. Tous ses étages sont mis à la même échelle :
            // passer de l'un à l'autre ne change rien à ce qu'on entend.
            // (Une table tirée d'un son garde les niveaux du son.)
            double crete = 0, demi_aire = 0;
            x.assign(static_cast<std::size_t>(longueur(0)), Complexe(0, 0));
            for (int h = 1; h <= harmoniques(0); h++) {
                const Complexe& k = harmonique[static_cast<std::size_t>(h)];
                x[static_cast<std::size_t>(h)] = k;
                if (h % 2 == 1) demi_aire -= k.imag() / (std::numbers::pi * h);
            }
            fourier_inverse(x);
            for (const Complexe& v : x) crete = std::max(crete, std::fabs(v.real()));
            for (int e = 0; e < ETAGES; e++) {
                const int n = longueur(e), harmo = harmoniques(e);
                x.assign(static_cast<std::size_t>(n), Complexe(0, 0));
                for (int h = 1; h <= harmo; h++) x[static_cast<std::size_t>(h)] = harmonique[static_cast<std::size_t>(h)] * compense[e][static_cast<std::size_t>(h)];
                fourier_inverse(x);
                const double echelle = !a_la_crete ? 1 : (crete > 1e-12 ? 1 / crete : 0);
                float* sortie = donnees_.data() + (static_cast<std::size_t>(t) * cadres_ + c) * par_cadre_ + debut_[e];
                for (int m = -AVANT; m < n + APRES; m++)
                    sortie[m] = static_cast<float>(x[static_cast<std::size_t>((m + n) % n)].real() * echelle);
                if (e == 0) demi_aires_[static_cast<std::size_t>(t) * cadres_ + c] = demi_aire * echelle;
            }
        }
    }
    secondes_ = static_cast<double>(std::clock() - debut) / CLOCKS_PER_SEC;
}

}  // namespace atelier::voix::osc
