// TakoTakt Atelier : le bruit d'une voix. Blanc, rose (3 dB de moins par octave), en bande (autour
// d'une fréquence), ou celui de la DS (blanc jusqu'à 16,4 kHz, rien au-dessus).
//
// Il naît à la moitié de la fréquence haute (176 à 192 kHz) et monte à la fréquence haute en ligne
// droite : plat à 0,16 dB près jusqu'à 20 kHz, et rien de lui ne se replie dans ce qu'on entend.
//
// Son niveau : à 100 %, le bruit blanc a dans ce qu'on entend la même densité que celui de la DS (des
// valeurs de −1 à 1 tirées à 32 728,5 Hz). Le rose a, de 20 Hz à 20 kHz, la puissance du blanc ; le
// bruit en bande, celle du bruit de la DS en entier, quelle que soit sa fréquence.
//
// Le bruit « DS » : le blanc, coupé à la moitié de la fréquence de la console par un passe-bas à huit
// pôles. Dans ce qu'on entend c'est le même bruit (−0,01 dB à 12 kHz) ; mais le blanc porte 11,7 fois
// plus de puissance (jusqu'à 192 kHz), que la saturation d'un filtre voit toute : un bruit saturé de la
// DS ne se retrouve qu'avec celui-ci.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <iterator>
#include <numbers>

#include "noyau/outils.h"

namespace atelier::voix::osc {

class Bruit {
public:
    enum Sorte { blanc = 0, rose = 1, bande = 2, ds = 3 };
    inline static constexpr int SORTES = 4;
    inline static constexpr int ETAGES_DS = 4;
    inline static constexpr int ETAGES_ROSE = 7;
    inline static constexpr double Q_BANDE = 3;
    // La moitié de la fréquence de la DS : là où s'arrête son bruit.
    inline static constexpr double BANDE_DS_HZ = 16364.25;

    // Hors du fil du son.
    void preparer(double frequence_haute) {
        fb_ = frequence_haute / 2;
        amplitude_ = std::sqrt(fb_ / 2 / BANDE_DS_HZ);
        // Le filtre rose : sept étages d'un pôle et d'un zéro, de 10 Hz à 40 kHz, à écarts égaux en octaves.
        const double raison = std::pow(40000.0 / 10.0, 1.0 / ETAGES_ROSE);
        for (int k = 0; k < ETAGES_ROSE; k++) {
            const double pole = 10.0 * std::pow(raison, k), zero = pole * std::sqrt(raison);
            a_[k] = std::exp(-2 * std::numbers::pi * pole / fb_);
            b_[k] = std::exp(-2 * std::numbers::pi * zero / fb_);
        }
        // Sa puissance de 20 Hz à 20 kHz, ramenée à celle du blanc.
        double somme = 0, largeur = 0;
        constexpr int POINTS = 2000;
        for (int i = 0; i < POINTS; i++) {
            const double f0 = 20 * std::pow(1000.0, static_cast<double>(i) / POINTS), f1 = 20 * std::pow(1000.0, static_cast<double>(i + 1) / POINTS);
            somme += gain2_rose(0.5 * (f0 + f1)) * (f1 - f0);
            largeur += f1 - f0;
        }
        gain_rose_ = std::sqrt(largeur / somme);
        // Le passe-bas du bruit de la DS : Butterworth, huit pôles en quatre étages, à 16 364 Hz.
        const double g = std::tan(std::numbers::pi * std::min(BANDE_DS_HZ, 0.45 * fb_) / fb_);
        for (int k = 0; k < ETAGES_DS; k++) {
            const double amorti = 2 * std::sin(std::numbers::pi * (2 * k + 1) / (4.0 * ETAGES_DS));
            d1_[k] = 1 / (1 + g * (g + amorti));
            d2_[k] = g * d1_[k];
            d3_[k] = g * d2_[k];
        }
        semer(0);
    }

    // Une note neuve : la même graine donne le même bruit.
    void semer(std::uint64_t graine) noexcept [[clang::nonblocking]] {
        hasard_.semer(graine);
        std::fill(std::begin(x1_), std::end(x1_), 0.0);
        std::fill(std::begin(y1_), std::end(y1_), 0.0);
        ic1_ = ic2_ = 0;
        std::fill(std::begin(e1_), std::end(e1_), 0.0);
        std::fill(std::begin(e2_), std::end(e2_), 0.0);
        avant_ = 0;
        hz_ = -1;
    }

    // Écrit « trames × facteur » échantillons à la fréquence haute (un nombre pair). « hz » : la fréquence
    // du bruit en bande, une valeur par trame (peut être nul pour les autres sortes).
    void rendre(int sorte, const double* hz, int trames, int facteur, double* sortie) noexcept [[clang::nonblocking]] {
        const int par_trame = facteur / 2;
        for (int i = 0; i < trames; i++) {
            if (sorte == bande && hz != nullptr && hz[i] != hz_) regler_bande(hz[i]);
            for (int k = 0; k < par_trame; k++) {
                double v = amplitude_ * hasard_.signe();
                if (sorte == rose) v = gain_rose_ * rosir(v);
                else if (sorte == bande) v = filtrer(gain_bande_ * v);
                else if (sorte == ds) v = borner_ds(v);
                const int j = 2 * (i * par_trame + k);
                sortie[j] = 0.5 * (avant_ + v);
                sortie[j + 1] = v;
                avant_ = v;
            }
        }
    }

    // Le carré du gain du filtre rose à cette fréquence (avant sa mise à niveau).
    double gain2_rose(double hz) const {
        const double w = 2 * std::numbers::pi * hz / fb_, c = std::cos(w);
        double g = 1;
        for (int k = 0; k < ETAGES_ROSE; k++) g *= (1 - 2 * b_[k] * c + b_[k] * b_[k]) / (1 - 2 * a_[k] * c + a_[k] * a_[k]);
        return g;
    }

private:
    double rosir(double x) noexcept [[clang::nonblocking]] {
        for (int k = 0; k < ETAGES_ROSE; k++) {
            const double y = x - b_[k] * x1_[k] + a_[k] * y1_[k];
            x1_[k] = x;
            y1_[k] = y;
            x = y;
        }
        return x;
    }

    // Un passe-bande à deux pôles, sans retard dans sa boucle, de gain 1 à son sommet.
    void regler_bande(double hz) noexcept [[clang::nonblocking]] {
        hz_ = hz;
        const double f = std::clamp(hz, 10.0, 0.4 * fb_);
        const double g = std::tan(std::numbers::pi * f / fb_), k = 1 / Q_BANDE;
        c1_ = 1 / (1 + g * (g + k));
        c2_ = g * c1_;
        c3_ = g * c2_;
        // Sa bande de bruit vaut π·f / (2·Q) : le gain qui lui rend la puissance du bruit de la DS en entier.
        // Il est donné à l'entrée : la mémoire du filtre reste à l'échelle de sa sortie, et une fréquence
        // qui change d'un coup ne fait pas bondir le niveau.
        gain_bande_ = k * std::sqrt(BANDE_DS_HZ * 2 * Q_BANDE / (std::numbers::pi * f));
    }
    double filtrer(double x) noexcept [[clang::nonblocking]] {
        const double v3 = x - ic2_;
        const double v1 = c1_ * ic1_ + c2_ * v3;
        const double v2 = ic2_ + c2_ * ic1_ + c3_ * v3;
        ic1_ = 2 * v1 - ic1_;
        ic2_ = 2 * v2 - ic2_;
        return v1;
    }

    // Quatre passe-bas à deux pôles à la suite, sans retard dans leur boucle.
    double borner_ds(double x) noexcept [[clang::nonblocking]] {
        for (int k = 0; k < ETAGES_DS; k++) {
            const double v3 = x - e2_[k];
            const double v1 = d1_[k] * e1_[k] + d2_[k] * v3;
            const double v2 = e2_[k] + d2_[k] * e1_[k] + d3_[k] * v3;
            e1_[k] = 2 * v1 - e1_[k];
            e2_[k] = 2 * v2 - e2_[k];
            x = v2;
        }
        return x;
    }

    Hasard hasard_;
    double fb_ = 192000, amplitude_ = 1, gain_rose_ = 1, gain_bande_ = 1;
    double a_[ETAGES_ROSE] = {}, b_[ETAGES_ROSE] = {}, x1_[ETAGES_ROSE] = {}, y1_[ETAGES_ROSE] = {};
    double c1_ = 0, c2_ = 0, c3_ = 0, ic1_ = 0, ic2_ = 0, hz_ = -1;
    double d1_[ETAGES_DS] = {}, d2_[ETAGES_DS] = {}, d3_[ETAGES_DS] = {}, e1_[ETAGES_DS] = {}, e2_[ETAGES_DS] = {};
    double avant_ = 0;
};

}  // namespace atelier::voix::osc
