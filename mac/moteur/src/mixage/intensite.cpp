// TakoTakt Atelier : l'intensité en LUFS (voir intensite.h).
#include "mixage/intensite.h"

#include <algorithm>
#include <cmath>
#include <numbers>
#include <numeric>

namespace atelier::mixage {

// La norme ne donne le filtre qu'à 48 kHz, par ses coefficients. Voici le filtre analogique dont ils viennent
// (la fréquence, la qualité et le gain qui les redonnent à onze chiffres), à reprendre à toute fréquence.
FiltreK plateau_k(double frequence) {
    constexpr double HZ = 1681.974450955533, GAIN_DB = 3.999843853973347, Q = 0.7071752369554196;
    const double k = std::tan(std::numbers::pi * HZ / frequence), haut = std::pow(10.0, GAIN_DB / 20);
    const double bande = std::pow(haut, 0.4996667741545416), a0 = 1 + k / Q + k * k;
    return {(haut + bande * k / Q + k * k) / a0, 2 * (k * k - haut) / a0, (haut - bande * k / Q + k * k) / a0,
            2 * (k * k - 1) / a0, (1 - k / Q + k * k) / a0};
}

FiltreK coupe_bas_k(double frequence) {
    constexpr double HZ = 38.13547087602444, Q = 0.5003270373238773;
    const double k = std::tan(std::numbers::pi * HZ / frequence), a0 = 1 + k / Q + k * k;
    // Le numérateur n'est pas ramené à un gain de 1 : la norme l'écrit ainsi, à toute fréquence.
    return {1, -2, 1, 2 * (k * k - 1) / a0, (1 - k / Q + k * k) / a0};
}

double lufs(double energie) { return energie > 0 ? -0.691 + 10 * std::log10(energie) : SANS_INTENSITE; }
double energie_de(double v) { return std::pow(10.0, (v + 0.691) / 10); }

void MesureK::preparer(double frequence) {
    plateau_ = plateau_k(frequence);
    coupe_ = coupe_bas_k(frequence);
    par_dixieme_ = std::max(1, static_cast<int>(std::lround(frequence / 10)));
    for (Etat& e : cotes_) e = {};
    somme_ = 0;
    trames_ = 0;
}

bool MesureK::lire(const double* gauche, const double* droite, int n, DixiemeK& fait) noexcept [[clang::nonblocking]] {
    bool acheve = false;
    const double* sons[2] = {gauche, droite};
    for (int i = 0; i < n; i++) {
        for (int c = 0; c < 2; c++) {
            Etat& e = cotes_[c];
            const double x = sons[c][i], m = plateau_.b0 * x + e.x[0];
            e.x[0] = plateau_.b1 * x - plateau_.a1 * m + e.x[1];
            e.x[1] = plateau_.b2 * x - plateau_.a2 * m;
            const double y = coupe_.b0 * m + e.y[0];
            e.y[0] = coupe_.b1 * m - coupe_.a1 * y + e.y[1];
            e.y[1] = coupe_.b2 * m - coupe_.a2 * y;
            somme_ += y * y;
        }
        if (++trames_ < par_dixieme_) continue;
        fait = {somme_ / par_dixieme_, lecture_};
        acheve = true;
        somme_ = 0;
        trames_ = 0;
    }
    return acheve;
}

Intensite::Intensite() : energies_(CASES, 0.0), nombres_(CASES, 0) {}

void Intensite::ajouter(const DixiemeK& d) {
    if (d.lecture != lecture_) {
        lecture_ = d.lecture;
        du_morceau_ = 0;
        std::fill(energies_.begin(), energies_.end(), 0.0);
        std::fill(nombres_.begin(), nombres_.end(), 0);
    }
    derniers_[ou_] = d.energie;
    ou_ = (ou_ + 1) % COURTE;
    // Un bloc de 400 ms finit à chaque dixième, dès qu'il y en a quatre.
    if (++du_morceau_ < PAR_BLOC) return;
    du_morceau_ = PAR_BLOC;
    double bloc = 0;
    for (std::size_t k = 1; k <= PAR_BLOC; k++) bloc += derniers_[(ou_ + COURTE - k) % COURTE];
    bloc /= PAR_BLOC;
    const double v = lufs(bloc);
    if (v <= SEUIL) return;
    const auto place = static_cast<std::size_t>(std::clamp(static_cast<int>((v - SEUIL) * PAR_LU), 0, CASES - 1));
    energies_[place] += bloc;
    nombres_[place]++;
}

double Intensite::courte() const {
    const double somme = std::accumulate(derniers_.begin(), derniers_.end(), 0.0);
    const double v = lufs(somme / COURTE);
    return v > -120 ? v : SANS_INTENSITE;
}

double Intensite::morceau() const {
    auto moyenne = [this](std::size_t de) {
        double e = 0;
        std::uint64_t n = 0;
        for (std::size_t i = de; i < CASES; i++) {
            e += energies_[i];
            n += nombres_[i];
        }
        return n > 0 ? lufs(e / static_cast<double>(n)) : SANS_INTENSITE;
    };
    const double tous = moyenne(0);
    if (tous <= SEUIL) return SANS_INTENSITE;
    // Le seuil relatif, au centième de LU près (la case où il tombe compte).
    return moyenne(static_cast<std::size_t>(std::clamp(static_cast<int>((tous - 10 - SEUIL) * PAR_LU), 0, CASES - 1)));
}

}  // namespace atelier::mixage
