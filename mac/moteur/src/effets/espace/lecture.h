// TakoTakt Atelier : lire une ligne à retard entre deux échantillons, sans rien y perdre.
//
// Un retard qui ne bouge pas tombe sur un échantillon : il se lit tel quel, et une répétition est la copie
// exacte de ce qui est entré. Un retard qui bouge (un temps qu'on tourne, une dérive, une ondulation, un
// grain transposé) se lit entre les échantillons, par un sinus cardinal sous une fenêtre de Kaiser :
//   - à vitesse 1 ou moins, 16 points : plat à 0,003 dB près jusqu'à 0,7 fois la moitié de la fréquence
//     (17 kHz à 48 kHz), ce qu'il ajoute est sous −70 dB ;
//   - plus vite (un grain transposé vers le haut, un temps qui raccourcit), le noyau s'élargit d'autant :
//     ce qui dépasserait la moitié de la fréquence est retiré avant de se replier.
// À la phase 0, le noyau est un seul point qui vaut 1 : passer de la lecture exacte à la lecture fine ne
// change pas le son.
//
// Les tables sont faites une fois, au premier preparer(), et ne changent plus : tous les effets se les
// partagent (Noyaux::communs() ne s'appelle pas depuis le fil du son, la référence qu'il rend, si).
#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <vector>

#include "effets/couleur/filtres.h"

namespace atelier::effets::espace {

using couleur::Paire;
using couleur::paire;

inline constexpr int PHASES = 256;          // entre deux échantillons ; entre deux phases, en ligne droite
inline constexpr int PRISES_MAX = 64;       // le noyau le plus large (quatre fois la vitesse)
inline constexpr int MARGE = PRISES_MAX / 2 + 2;     // ce qu'une lecture fine demande de chaque côté

// Un noyau : (PHASES + 1) rangées de « prises » coefficients. La rangée p, le coefficient j : ce que pèse
// l'échantillon de rang (bas − prises / 2 + 1 + j) quand on lit à (bas + p / PHASES).
struct Noyau {
    int prises = 16;
    double vitesse = 1;         // la plus grande vitesse de lecture qu'il sert sans repliement
    std::vector<double> t;
};

class Noyaux {
public:
    // Hors du fil du son (elle fait les tables à son premier appel).
    static const Noyaux& communs();
    const Noyau& plein() const noexcept [[clang::nonblocking]] { return n_[0]; }
    // Celui qu'il faut pour lire à cette vitesse (en échantillons lus par échantillon rendu, sans signe).
    const Noyau& pour(double vitesse) const noexcept [[clang::nonblocking]] {
        for (int k = 0; k < NOMBRE - 1; k++)
            if (vitesse <= n_[k].vitesse) return n_[k];
        return n_[NOMBRE - 1];
    }
    // Le même, pour lire à « retard » trames derrière l'écriture : jamais un noyau plus large que ce qui est
    // déjà écrit (tout près de l'écriture, un noyau étroit ; il laisse se replier un peu d'aigus, le temps de
    // s'éloigner).
    const Noyau& pour(double vitesse, double retard) const noexcept [[clang::nonblocking]] {
        int k = 0;
        while (k < NOMBRE - 1 && vitesse > n_[k].vitesse && n_[k + 1].prises / 2 + 1 <= retard) k++;
        return n_[k];
    }

private:
    Noyaux();
    static constexpr int NOMBRE = 5;
    Noyau n_[NOMBRE];
};

// La valeur à « position » (un rang du tampon, avec sa fraction ; positive). Le tampon fait masque + 1.
template <class T>
inline T lire_fin(const T* tampon, std::size_t masque, double position, const Noyau& k) noexcept [[clang::nonblocking]] {
    const double bas = std::floor(position);
    const double phase = (position - bas) * PHASES;
    const int p = static_cast<int>(phase);
    const double m = phase - p;
    const double* a = &k.t[static_cast<std::size_t>(p) * static_cast<std::size_t>(k.prises)];
    const double* b = a + k.prises;
    const std::size_t i = (static_cast<std::size_t>(bas) + masque + 2 - static_cast<std::size_t>(k.prises / 2)) & masque;
    T s{};
    if (i + static_cast<std::size_t>(k.prises) <= masque + 1) {
        const T* x = tampon + i;
        for (int j = 0; j < k.prises; j++) s += x[j] * (a[j] + m * (b[j] - a[j]));
    } else {
        for (int j = 0; j < k.prises; j++) s += tampon[(i + static_cast<std::size_t>(j)) & masque] * (a[j] + m * (b[j] - a[j]));
    }
    return s;
}

// Un tampon qui tourne : on y écrit trame après trame, on y lit ce qui a été écrit il y a « retard » trames
// (1 : la dernière écrite). T : double (un côté) ou Paire (les deux).
template <class T>
class Tampon {
public:
    // De quoi lire jusqu'à « au_plus » trames en arrière, même finement.
    void preparer(std::size_t au_plus) {
        std::size_t taille = 64;
        while (taille < au_plus + 2 * MARGE) taille *= 2;
        t_.assign(taille, T{});
        masque_ = taille - 1;
        ecrit_ = 0;
    }
    void vider() noexcept [[clang::nonblocking]] {
        std::fill(t_.begin(), t_.end(), T{});
        ecrit_ = 0;
    }
    std::size_t taille() const noexcept [[clang::nonblocking]] { return masque_ + 1; }
    // Le plus long retard qu'on peut y lire finement.
    double au_plus() const noexcept [[clang::nonblocking]] { return static_cast<double>(masque_ + 1 - MARGE); }

    void ecrire(T x) noexcept [[clang::nonblocking]] {
        t_[ecrit_] = x;
        ecrit_ = (ecrit_ + 1) & masque_;
    }
    T lire(std::size_t retard) const noexcept [[clang::nonblocking]] { return t_[(ecrit_ - retard) & masque_]; }
    // Un retard avec sa fraction : au moins la moitié du noyau plus un, au plus au_plus().
    T lire(double retard, const Noyau& k) const noexcept [[clang::nonblocking]] {
        return lire_fin(t_.data(), masque_, static_cast<double>(ecrit_ + masque_ + 1) - retard, k);
    }
    // Le rang où tombera la prochaine écriture, et une lecture à un rang donné (pour un grain, qui avance seul).
    std::size_t tete() const noexcept [[clang::nonblocking]] { return ecrit_; }
    T en(double position, const Noyau& k) const noexcept [[clang::nonblocking]] { return lire_fin(t_.data(), masque_, position, k); }

private:
    std::vector<T> t_;
    std::size_t masque_ = 63, ecrit_ = 0;
};

// Un retard qui va vers sa cible comme une bande qu'on ralentit ou qu'on accélère : la hauteur glisse, rien
// ne claque. Il s'en approche en « tau » trames, jamais plus vite que les bornes (en trames de retard par
// trame : +0,75 lit quatre fois moins vite, −3 quatre fois plus vite), et finit exactement dessus.
struct Glisseur {
    double retard = 0, cible = 0;
    double vitesse = 1;         // la vitesse de lecture du moment
    bool neuf = true;

    void vider() noexcept [[clang::nonblocking]] { neuf = true; }
    bool arrive() const noexcept [[clang::nonblocking]] { return retard == cible; }
    void viser(double c) noexcept [[clang::nonblocking]] {
        cible = c;
        if (neuf) {
            retard = c;
            neuf = false;
        }
    }
    // Une trame de plus. « part » : 1 / tau.
    void avancer(double part, double ralentit, double accelere) noexcept [[clang::nonblocking]] {
        if (retard == cible) {
            vitesse = 1;
            return;
        }
        const double pas = std::clamp((cible - retard) * part, -accelere, ralentit);
        if (std::fabs(cible - retard) < 1e-4) {
            retard = cible;
            vitesse = 1;
        } else {
            retard += pas;
            vitesse = 1 - pas;
        }
    }
};

// Lit un tampon au retard d'un glisseur, plus un écart (une dérive, une ondulation) : tel quel s'il tombe
// sur un échantillon, finement sinon.
template <class T>
inline T lire_au(const Tampon<T>& t, const Glisseur& g, double ecart, const Noyaux& noyaux) noexcept [[clang::nonblocking]] {
    const double retard = g.retard + ecart;
    const double entier = std::floor(retard);
    if (retard == entier) return t.lire(static_cast<std::size_t>(entier));
    return t.lire(retard, g.vitesse > 1 ? noyaux.pour(g.vitesse, retard) : noyaux.plein());
}

}  // namespace atelier::effets::espace
