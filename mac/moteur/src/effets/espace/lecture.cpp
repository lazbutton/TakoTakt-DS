// TakoTakt Atelier : les noyaux de la lecture fine (voir lecture.h).
#include "effets/espace/lecture.h"

#include <cmath>
#include <cstddef>
#include <numbers>

namespace atelier::effets::espace {

namespace {

constexpr double BETA = 7;      // la fenêtre de Kaiser : ce qui déborde est sous −70 dB

// La fonction de Bessel modifiée d'ordre 0, par sa série.
double bessel0(double x) {
    double somme = 1, terme = 1;
    for (int k = 1; k < 60; k++) {
        terme *= (x / (2 * k)) * (x / (2 * k));
        somme += terme;
        if (terme < 1e-18 * somme) break;
    }
    return somme;
}

// Le noyau à « u » échantillons de son centre : un passe-bas à « coupe » fois la moitié de la fréquence.
double valeur(double u, double coupe, int prises) {
    const double bord = u / (prises / 2.0);
    if (std::fabs(bord) >= 1) return 0;
    // Sur un échantillon, le noyau plein vaut 1 ou 0, exactement : lire à la phase 0 est lire tel quel.
    if (coupe == 1 && u == std::round(u)) return u == 0 ? 1 : 0;
    const double x = std::numbers::pi * coupe * u;
    const double sinc = std::fabs(x) < 1e-9 ? 1 : std::sin(x) / x;
    return coupe * sinc * bessel0(BETA * std::sqrt(1 - bord * bord)) / bessel0(BETA);
}

Noyau faire(int prises, double vitesse) {
    Noyau n;
    n.prises = prises;
    n.vitesse = vitesse;
    n.t.resize(static_cast<std::size_t>(PHASES + 1) * static_cast<std::size_t>(prises));
    const double coupe = 16.0 / prises;
    for (int p = 0; p <= PHASES; p++) {
        double* rangee = &n.t[static_cast<std::size_t>(p) * static_cast<std::size_t>(prises)];
        double somme = 0;
        for (int j = 0; j < prises; j++) {
            rangee[j] = valeur(static_cast<double>(p) / PHASES + prises / 2 - 1 - j, coupe, prises);
            somme += rangee[j];
        }
        // Chaque rangée laisse passer le continu tel quel : le volume ne dépend pas de la phase.
        for (int j = 0; j < prises; j++) rangee[j] /= somme;
    }
    return n;
}

}  // namespace

Noyaux::Noyaux() {
    static constexpr int PRISES[NOMBRE] = {16, 24, 32, 48, 64};
    for (int k = 0; k < NOMBRE; k++) n_[k] = faire(PRISES[k], PRISES[k] / 16.0);
}

const Noyaux& Noyaux::communs() {
    static const Noyaux noyaux;
    return noyaux;
}

}  // namespace atelier::effets::espace
