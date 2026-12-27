// TakoTakt Atelier : le rééchantillonneur (voir reechantillonneur.h).
#include "ds/reechantillonneur.h"

#include <algorithm>
#include <cmath>
#include <numbers>
#include <numeric>

#include "ds/console.h"

namespace atelier::ds {

namespace {

constexpr int PHASES = 512;
constexpr int LIGNES = PHASES + 3;      // de la phase −1 à la phase PHASES + 1, pour le degré 3
constexpr double REJET_DB = 130;        // du filtre : la visée est 120
constexpr double PLAT_HZ = 15000;       // plat jusque-là, à la fréquence de la DS

// I0(b × racine(1 − x²)), par sa série : elle passe d'elle-même au-delà des bords de la fenêtre
// (|x| > 1), où les lignes des bords débordent d'un cheveu.
double kaiser(double b, double x) {
    double q = b * b * (1 - x * x) / 4, terme = 1, somme = 1;
    for (int k = 1; k < 200; k++) {
        terme *= q / (static_cast<double>(k) * k);
        somme += terme;
        if (std::fabs(terme) < 1e-20 * std::fabs(somme)) break;
    }
    return somme;
}

}  // namespace

Reechantillonneur::Reechantillonneur(double frequence) : frequence_(frequence) {
    // Le rapport en entiers : HORLOGE_DS / DIVISEUR_DS trames par seconde d'un côté, des millièmes de
    // hertz de l'autre.
    num_ = static_cast<std::uint64_t>(HORLOGE_DS) * 1000;
    den_ = static_cast<std::uint64_t>(DIVISEUR_DS) * static_cast<std::uint64_t>(std::llround(frequence * 1000));
    std::uint64_t d = std::gcd(num_, den_);
    num_ /= d;
    den_ /= d;

    // En cycles par trame d'entrée. Le filtre coupe tout dès la moitié de la plus basse des deux
    // fréquences : aucune image, aucun repliement, quel que soit le son.
    double rapport = std::min(1.0, frequence / FREQUENCE_DS);
    double fin = 0.5 * rapport;
    double plat = PLAT_HZ / FREQUENCE_DS * rapport;
    double beta = 0.1102 * (REJET_DB - 8.7);
    double longueur = (REJET_DB - 7.95) / (14.36 * (fin - plat));
    moitie_ = static_cast<int>(std::ceil(longueur / 2));
    double coupure = (fin + plat) / 2;

    // La ligne p : le sinus cardinal pris aux distances k − p / PHASES, k de 1 − moitie_ à moitie_.
    // Chaque ligne est de somme 1 : une valeur constante en sort intacte.
    const int n = 2 * moitie_;
    filtre_.resize(static_cast<std::size_t>(LIGNES * n));
    for (int p = 0; p < LIGNES; p++) {
        double* ligne = &filtre_[static_cast<std::size_t>(p * n)];
        double somme = 0;
        for (int i = 0; i < n; i++) {
            double x = i + 1 - moitie_ - static_cast<double>(p - 1) / PHASES;
            double a = 2 * coupure * x * std::numbers::pi;
            ligne[i] = (std::fabs(a) < 1e-12 ? 1 : std::sin(a) / a) * kaiser(beta, x / moitie_);
            somme += ligne[i];
        }
        for (int i = 0; i < n; i++) ligne[i] /= somme;
    }
    vider();
}

std::size_t Reechantillonneur::sorties_au_plus(std::size_t entrees) const {
    return static_cast<std::size_t>((static_cast<double>(entrees) + 1) * static_cast<double>(den_) /
                                    static_cast<double>(num_)) + 2;
}

void Reechantillonneur::vider() {
    // Avant l'instant 0, le silence.
    gauche_.assign(static_cast<std::size_t>(moitie_ - 1), 0);
    droite_.assign(static_cast<std::size_t>(moitie_ - 1), 0);
    debut_ = static_cast<std::size_t>(moitie_ - 1);
    reste_ = 0;
}

std::size_t Reechantillonneur::passer(const std::int16_t* entree, std::size_t n, double* gauche, double* droite) {
    for (std::size_t i = 0; i < n; i++) {
        gauche_.push_back(entree[2 * i] / 32768.0);
        droite_.push_back(entree[2 * i + 1] / 32768.0);
    }
    const std::size_t m = static_cast<std::size_t>(moitie_), taille = 2 * m;
    std::size_t faites = 0;
    while (debut_ + m < gauche_.size()) {
        double phase = static_cast<double>(reste_) / static_cast<double>(den_) * PHASES;
        int p = std::min(static_cast<int>(phase), PHASES - 1);
        double t = phase - p;
        // Le polynôme de Lagrange par les phases p − 1, p, p + 1 et p + 2.
        const double c0 = -t * (t - 1) * (t - 2) / 6, c1 = (t + 1) * (t - 1) * (t - 2) / 2,
                     c2 = -(t + 1) * t * (t - 2) / 2, c3 = (t + 1) * t * (t - 1) / 6;
        const double* f0 = &filtre_[static_cast<std::size_t>(p) * taille];
        const double *f1 = f0 + taille, *f2 = f1 + taille, *f3 = f2 + taille;
        const double* g = &gauche_[debut_ + 1 - m];
        const double* d = &droite_[debut_ + 1 - m];
        double sg = 0, sd = 0;
        {
            // Les sommes peuvent se faire dans un autre ordre : c'est ce qui les met en parallèle.
#pragma clang fp reassociate(on)
            for (std::size_t i = 0; i < taille; i++) {
                double c = c0 * f0[i] + c1 * f1[i] + c2 * f2[i] + c3 * f3[i];
                sg += c * g[i];
                sd += c * d[i];
            }
        }
        gauche[faites] = sg;
        droite[faites] = sd;
        faites++;
        reste_ += num_;
        debut_ += static_cast<std::size_t>(reste_ / den_);
        reste_ %= den_;
    }
    // Ce qui ne servira plus s'en va, sans rien allouer : la place reste.
    std::size_t vieux = std::min(debut_ + 1 - m, gauche_.size());
    if (vieux > 0) {
        gauche_.erase(gauche_.begin(), gauche_.begin() + static_cast<std::ptrdiff_t>(vieux));
        droite_.erase(droite_.begin(), droite_.begin() + static_cast<std::ptrdiff_t>(vieux));
        debut_ -= vieux;
    }
    return faites;
}

}  // namespace atelier::ds
