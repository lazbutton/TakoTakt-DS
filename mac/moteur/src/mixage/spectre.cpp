// TakoTakt Atelier : le spectre et l'onde pour l'écran (voir spectre.h).
#include "mixage/spectre.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <numbers>

#include <Accelerate/Accelerate.h>

namespace atelier::mixage {

namespace {

constexpr int PETIT = 12, GRAND = 14;       // des transformées de 4 096 à 16 384 trames

int log_taille(double frequence) { return std::clamp(static_cast<int>(std::lround(std::log2(frequence * 0.17))), PETIT, GRAND); }

}  // namespace

struct Spectre::Calcul {
    FFTSetup fft = vDSP_create_fftsetup(GRAND, FFT_RADIX2);
    std::vector<float> fenetre, reel, imaginaire;
    double somme_carres = 1;
    ~Calcul() { vDSP_destroy_fftsetup(fft); }
    void dimensionner(std::size_t n) {
        if (fenetre.size() == n) return;
        fenetre.resize(n);
        reel.resize(n);
        imaginaire.resize(n);
        somme_carres = 0;
        for (std::size_t i = 0; i < n; i++) {
            const double w = 0.5 - 0.5 * std::cos(2 * std::numbers::pi * static_cast<double>(i) / static_cast<double>(n));
            fenetre[i] = static_cast<float>(w);
            somme_carres += w * w;
        }
    }
};

Spectre::Spectre() : c_(std::make_unique<Calcul>()) {}
Spectre::~Spectre() = default;

std::size_t Spectre::trames(double frequence) { return std::size_t{1} << log_taille(frequence); }

std::vector<float> Spectre::bandes(const float* son, double frequence) {
    const int m = log_taille(frequence);
    const std::size_t n = std::size_t{1} << m;
    Calcul& c = *c_;
    c.dimensionner(n);
    // Les deux côtés d'un seul coup : le gauche en réel, le droit en imaginaire.
    for (std::size_t i = 0; i < n; i++) {
        c.reel[i] = son[2 * i] * c.fenetre[i];
        c.imaginaire[i] = son[2 * i + 1] * c.fenetre[i];
    }
    DSPSplitComplex z{c.reel.data(), c.imaginaire.data()};
    vDSP_fft_zip(c.fft, &z, 1, static_cast<vDSP_Length>(m), FFT_FORWARD);
    // L'énergie d'une case : celle des deux côtés, en moyenne. Un sinus d'amplitude 1 y fait 1 en tout (0 dB),
    // réparti sur les quatre cases que touche la fenêtre.
    const double echelle = 1 / (static_cast<double>(n) * c.somme_carres), pas = frequence / static_cast<double>(n);
    auto energie = [&](std::size_t k) {
        const double ar = c.reel[k], ai = c.imaginaire[k], br = c.reel[n - k], bi = c.imaginaire[n - k];
        return echelle * (ar * ar + ai * ai + br * br + bi * bi);
    };
    std::vector<double> somme(BANDES, 0.0);
    const double par_bande = std::log(A_HZ / DE_HZ) / BANDES;
    auto bord = [&](int b) { return DE_HZ * std::exp(par_bande * b); };
    int b = 0;
    for (std::size_t k = 1; k < n / 2; k++) {
        // La case va d'une demi-case avant à une demi-case après ; chaque bande en prend sa part.
        const double de = (static_cast<double>(k) - 0.5) * pas, a = de + pas;
        if (a <= DE_HZ) continue;
        if (de >= A_HZ) break;
        while (b < BANDES && bord(b + 1) <= de) b++;
        const double e = energie(k);
        for (int j = b; j < BANDES && bord(j) < a; j++)
            somme[static_cast<std::size_t>(j)] += e * (std::min(a, bord(j + 1)) - std::max(de, bord(j))) / pas;
    }
    std::vector<float> r(BANDES);
    std::transform(somme.begin(), somme.end(), r.begin(), [](double e) { return e > 1e-15 ? static_cast<float>(10 * std::log10(e)) : SILENCE; });
    return r;
}

double place_de_l_onde(const std::vector<float>& son, double frequence, double hz, double& longueur) {
    // Deux périodes, entre 2 et 40 ms ; sans note, 20 ms.
    longueur = std::clamp(hz > 0 ? 2 * frequence / hz : 0.02 * frequence, 0.002 * frequence, 0.04 * frequence);
    const auto n = static_cast<std::ptrdiff_t>(son.size());
    const auto dernier = n - 2 - static_cast<std::ptrdiff_t>(std::ceil(longueur));
    if (dernier < 1) return -1;
    float crete = 0;
    for (const float x : son) crete = std::max(crete, std::fabs(x));
    if (crete < 1e-5f) return -1;
    // Le passage par zéro qui monte le plus haut derrière lui : un son riche en a plusieurs par période, celui-ci
    // revient au même endroit d'une image à l'autre.
    const auto cherche = static_cast<std::ptrdiff_t>(std::min<double>(longueur, static_cast<double>(dernier) - 1));
    double ou = static_cast<double>(dernier);
    float haut = -1;
    for (std::ptrdiff_t i = dernier; i > dernier - cherche; i--) {
        const float a = son[static_cast<std::size_t>(i)], b = son[static_cast<std::size_t>(i + 1)];
        if (a > 0 || b <= 0) continue;
        float sommet = 0;
        for (std::ptrdiff_t k = i + 1; k < n && son[static_cast<std::size_t>(k)] > 0; k++) sommet = std::max(sommet, son[static_cast<std::size_t>(k)]);
        if (sommet <= haut * 1.02f) continue;
        haut = sommet;
        ou = static_cast<double>(i) + static_cast<double>(-a / (b - a));
    }
    return ou;
}

std::vector<float> onde(const std::vector<float>& son, double debut, double longueur, int points) {
    std::vector<float> r;
    r.reserve(static_cast<std::size_t>(points));
    for (int p = 0; p < points; p++) {
        const double x = std::max(0.0, debut + longueur * p / (points - 1));
        const auto i = std::min(static_cast<std::size_t>(x), son.size() - 1);
        const float a = son[i], b = son[std::min(i + 1, son.size() - 1)];
        r.push_back(std::clamp(a + static_cast<float>(x - static_cast<double>(i)) * (b - a), -1.0f, 1.0f));
    }
    return r;
}

}  // namespace atelier::mixage
