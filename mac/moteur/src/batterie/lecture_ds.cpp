// TakoTakt Atelier : relire un son de la DS (voir lecture_ds.h).
#include "batterie/lecture_ds.h"

#include <algorithm>
#include <cmath>
#include <numbers>
#include <vector>

#include "ds/console.h"

namespace atelier::batterie {

namespace {

constexpr int PHASES = 512, LIGNES = PHASES + 3;        // de la phase −1 à PHASES + 1, pour le degré 3
constexpr int MOITIE = 102, TAILLE = 2 * MOITIE;
constexpr double REJET_DB = 130, PLAT_HZ = 15000;
static_assert(MOITIE + 50 < TamponDs::MARGE);

double kaiser(double b, double x) {
    const double q = b * b * (1 - x * x) / 4;
    double terme = 1, somme = 1;
    for (int k = 1; k < 200; k++) {
        terme *= q / (static_cast<double>(k) * k);
        somme += terme;
        if (std::fabs(terme) < 1e-20 * std::fabs(somme)) break;
    }
    return somme;
}

std::vector<double> concevoir() {
    std::vector<double> f(static_cast<std::size_t>(LIGNES * TAILLE));
    const double coupure = 0.5 * (0.5 + PLAT_HZ / ds::FREQUENCE_DS), beta = 0.1102 * (REJET_DB - 8.7);
    for (int p = 0; p < LIGNES; p++) {
        double* ligne = &f[static_cast<std::size_t>(p * TAILLE)];
        double somme = 0;
        for (int i = 0; i < TAILLE; i++) {
            const double x = i + 1 - MOITIE - static_cast<double>(p - 1) / PHASES, a = 2 * coupure * x * std::numbers::pi;
            ligne[i] = (std::fabs(a) < 1e-12 ? 1 : std::sin(a) / a) * kaiser(beta, x / MOITIE);
            somme += ligne[i];
        }
        for (int i = 0; i < TAILLE; i++) ligne[i] /= somme * 32768;
    }
    return f;
}

// La même table pour tous : elle ne dépend que de la fréquence de la DS, et ne change plus une fois faite.
const std::vector<double>& table() {
    static const std::vector<double> t = concevoir();
    return t;
}

}  // namespace

void TamponDs::finir(int longueur) noexcept [[clang::nonblocking]] {
    n = longueur;
    std::fill(debut() + n, place + sizeof place / sizeof place[0], static_cast<std::int16_t>(0));
}

void LectureDs::preparer(double frequence) {
    filtre_ = table().data();
    pas_ = ds::FREQUENCE_DS / frequence;
    tampon_ = nullptr;
}

void LectureDs::commencer(const TamponDs* t, int avant) noexcept [[clang::nonblocking]] {
    tampon_ = t;
    const double debut = -avant * pas_;
    ici_ = static_cast<int>(std::floor(debut));
    reste_ = debut - ici_;
}

void LectureDs::lire(double* sortie, int n) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < n; i++) {
        if (finie()) {
            sortie[i] = 0;
            continue;
        }
        const double phase = reste_ * PHASES;
        const int p = std::min(static_cast<int>(phase), PHASES - 1);
        const double t = phase - p;
        // Le polynôme de Lagrange par les phases p − 1, p, p + 1 et p + 2.
        const double c0 = -t * (t - 1) * (t - 2) / 6, c1 = (t + 1) * (t - 1) * (t - 2) / 2, c2 = -(t + 1) * t * (t - 2) / 2,
                     c3 = (t + 1) * t * (t - 1) / 6;
        const double* f0 = filtre_ + static_cast<std::ptrdiff_t>(p) * TAILLE;
        const double *f1 = f0 + TAILLE, *f2 = f1 + TAILLE, *f3 = f2 + TAILLE;
        // Avant le son et après lui : le silence. Au bout de la marge, plus rien à lire.
        const int de = ici_ + 1 - MOITIE;
        const std::int16_t* x = tampon_->debut() + de;
        const int fin = std::min(TAILLE, tampon_->n + TamponDs::MARGE - de);
        double s = 0;
        {
#pragma clang fp reassociate(on)
            for (int k = 0; k < fin; k++) s += (c0 * f0[k] + c1 * f1[k] + c2 * f2[k] + c3 * f3[k]) * x[k];
        }
        sortie[i] = s;
        reste_ += pas_;
        const int saute = static_cast<int>(reste_);
        ici_ += saute;
        reste_ -= saute;
    }
}

}  // namespace atelier::batterie
