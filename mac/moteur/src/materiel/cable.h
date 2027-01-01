// TakoTakt Atelier : un câble de la sortie muette vers l'entrée des essais (sortie_muette, entree_essai). Ce que joue le moteur
// lancé par --sans-son y passe, chaque trame à l'heure où elle sortirait d'une carte ; l'entrée l'y relit à la sienne. Aucun de ses
// deux bouts n'est un vrai fil du son : il se ferme à clé.
#pragma once

#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <mutex>
#include <vector>

#include "materiel/ancre.h"
#include "noyau/outils.h"

namespace atelier::materiel {

// Ce qu'il faut ajouter à std::chrono::steady_clock, en secondes, pour avoir l'heure de Mach : l'une compte le sommeil du Mac, pas
// l'autre. Les deux avancent ensuite ensemble.
inline double de_steady_a_mach() {
    const double s_par_top = secondes_par_top();
    double ecart = 0, serre = 1;
    for (int i = 0; i < 16; i++) {
        const double avant = std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
        const double ici = static_cast<double>(tops_horloge()) * s_par_top;
        const double apres = std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
        if (apres - avant < serre) {
            serre = apres - avant;
            ecart = ici - (avant + apres) / 2;
        }
    }
    return ecart;
}

class Cable {
public:
    // Un bloc entrelacé, à cette fréquence ; sa première trame sort à cette seconde de la machine.
    void envoyer(const float* entrelace, std::size_t n, double frequence, double seconde) {
        const std::lock_guard l(verrou_);
        if (frequence != frequence_ || std::fabs(seconde - (seconde0_ + static_cast<double>(ecrites_) / frequence_)) > 1e-4) {
            // La sortie vient de s'ouvrir, ou s'est endormie : ce qui suit ne se raccorde pas.
            frequence_ = frequence;
            son_.assign(2 * static_cast<std::size_t>(2 * frequence), 0);
            ecrites_ = 0;
            seconde0_ = seconde;
        }
        for (std::size_t i = 0; i < n; i++, ecrites_++) {
            const std::size_t p = ecrites_ % (son_.size() / 2);
            son_[2 * p] = entrelace[2 * i];
            son_[2 * p + 1] = entrelace[2 * i + 1];
        }
    }
    // Ce qui y passait à cette seconde, des deux côtés ; rien n'y passait : du silence.
    void lire(double seconde, float* ou) const {
        ou[0] = ou[1] = 0;
        const std::lock_guard l(verrou_);
        const double t = (seconde - seconde0_) * frequence_;
        // Deux cartes à la même fréquence : la trame juste, et non une moyenne de deux voisines.
        const double entier = std::fabs(t - std::round(t)) < 1e-3 ? std::round(t) : std::floor(t), part = t - entier;
        if (entier < 0 || entier + 1 >= static_cast<double>(ecrites_) || entier + static_cast<double>(son_.size() / 2) < static_cast<double>(ecrites_)) return;
        const auto k = static_cast<std::size_t>(entier);
        for (std::size_t c = 0; c < 2; c++) {
            const double a = static_cast<double>(son_[2 * (k % (son_.size() / 2)) + c]), b = static_cast<double>(son_[2 * ((k + 1) % (son_.size() / 2)) + c]);
            ou[c] = static_cast<float>(part <= 1e-3 ? a : a + part * (b - a));
        }
    }

private:
    mutable std::mutex verrou_;
    double frequence_ = 48000, seconde0_ = 0;
    std::size_t ecrites_ = 0;
    std::vector<float> son_;
};

}  // namespace atelier::materiel
