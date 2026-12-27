// TakoTakt Atelier : le cœur du limiteur, sans rien de la table des réglages : l'effet Limiteur le pose
// dans un emplacement (limiteur.cpp), le mixage peut poser le même au bout du général.
//
//   Limitation l;
//   l.preparer(frequence);                        // hors du fil du son ; ou preparer(frequence, 3, false) :
//                                                 // 3 ms d'anticipation au plus, sans « caractère »
//   ReglagesLimitation r;                         // une valeur par trame pour chacun, dans son unité
//   const Constante anticipation(3), …;           // ou ce qui ne bouge pas (niveau.h)
//   r.plafond = lot.r[port_du_plafond]; …
//   l.traiter(r, n, gauche, droite);              // sur place, de 1 à LOT_MAX trames
//   l.retard();                                   // trames : ne dépend que de preparer()
//
// Il n'alloue rien dans traiter() ; reduction_db() dit de combien il baisse, pour un afficheur. Tant que
// rien n'approche du plafond (et sans caractère), il rend le son au bit près, retardé.
#pragma once

#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>

#include "effets/dynamique/crete.h"
#include "effets/dynamique/niveau.h"
#include "noyau/bloc.h"
#include "noyau/surech.h"

namespace atelier::effets::dynamique {

struct ReglagesLimitation {
    const double* gain = nullptr;           // dB, à l'entrée
    const double* plafond = nullptr;        // dB
    const double* anticipation = nullptr;   // ms
    const double* relache = nullptr;        // ms
    const double* vraie_crete = nullptr;    // 0 ou 1
    const double* lien = nullptr;           // %
    const double* caractere = nullptr;      // % (lu seulement si preparer() l'a demandé)
};

// Sous le plafond demandé, ce qu'on garde pour ce que la mesure ne voit pas : une crête entre deux des huit
// points (0,03 dB à 20 kHz), et ce que le gain, en bougeant, déplace tout près de la moitié de la
// fréquence. Plus la relâche est courte, plus il bouge : à 1 ms, la marge double.
inline constexpr double MARGE_DB = 0.15, MARGE_VITE_DB = 0.15;
// L'anticipation ne descend pas plus bas : un volume qui saute ferait de lui-même des crêtes entre les
// trames, et un clic.
inline constexpr double ANTICIPATION_MIN_MS = 1;
inline constexpr double ANTICIPATION_MAX_MS = 10;

// Une moyenne glissante. Sa somme est refaite de zéro à chaque tour : elle ne dérive pas en une nuit.
class Moyenne {
public:
    void preparer(int taille_max) { t_.assign(static_cast<std::size_t>(taille_max), 0.0); }
    void vider(int taille) noexcept [[clang::nonblocking]];
    double passer(double x) noexcept [[clang::nonblocking]] {
        double& place = t_[static_cast<std::size_t>(ou_)];
        somme_ += x - place;
        neuve_ += x;
        place = x;
        if (++ou_ == taille_) {
            ou_ = 0;
            somme_ = neuve_;
            neuve_ = 0;
        }
        return somme_ / taille_;
    }

private:
    std::vector<double> t_;
    int taille_ = 1, ou_ = 0;
    double somme_ = 0, neuve_ = 0;
};

// Le plus grand des derniers, en un temps constant (une file qui ne garde que ceux qui comptent encore).
class PlusGrand {
public:
    void preparer(int taille_max);
    void vider() noexcept [[clang::nonblocking]] { debut_ = fin_ = 0; }
    double passer(double x, int taille) noexcept [[clang::nonblocking]] {
        maintenant_++;
        while (fin_ != debut_ && file_[(fin_ - 1) & masque_].x <= x) fin_--;
        file_[fin_++ & masque_] = {x, maintenant_};
        while (maintenant_ - file_[debut_ & masque_].quand >= static_cast<std::uint64_t>(taille)) debut_++;
        return file_[debut_ & masque_].x;
    }

private:
    struct Case {
        double x;
        std::uint64_t quand;
    };
    std::vector<Case> file_;
    std::uint64_t debut_ = 0, fin_ = 0, masque_ = 0, maintenant_ = 0;
};

class Limitation {
public:
    void preparer(double frequence, double anticipation_max_ms = ANTICIPATION_MAX_MS, bool caractere = true);
    void vider() noexcept [[clang::nonblocking]];
    void traiter(const ReglagesLimitation& r, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    int retard() const noexcept [[clang::nonblocking]] { return retard_caractere_ + CreteEntre::DEMI + anticipation_max_; }
    double reduction_db() const noexcept [[clang::nonblocking]] { return baisse_; }

private:
    // De ce qu'il faudrait baisser à chaque trame, à la baisse sans angle qui y arrive à temps : le plus
    // grand de ce qui vient (sur l'anticipation, et la tenue après), la relâche, puis deux moyennes.
    struct Pente {
        PlusGrand plus_grand;
        Moyenne premiere, seconde;
        double baisse = 0;
        double passer(double x, int fenetre, double part) noexcept [[clang::nonblocking]] {
            const double m = plus_grand.passer(x, fenetre);
            baisse = m >= baisse ? m : baisse + part * (m - baisse);
            if (baisse < 1e-9) baisse = 0;
            return seconde.passer(premiere.passer(baisse));
        }
    };
    // Une anticipation : les pentes des deux côtés.
    struct Jeu {
        Pente cote[2];
        int anticipation = 1;       // trames
        void vider(int trames, const double* baisses) noexcept [[clang::nonblocking]];
    };
    void arrondir(const ReglagesLimitation& r, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    void regler_relache(double ms) noexcept [[clang::nonblocking]];
    int trames_d_anticipation(double ms) const noexcept [[clang::nonblocking]];

    double frequence_ = 48000, par_ms_ = 48;
    int anticipation_max_ = 480, retard_caractere_ = 0;
    // Le caractère.
    std::unique_ptr<Surech> surech_;
    std::vector<double> haut_g_, haut_d_, delta_g_, delta_d_;
    int reveil_ = 0;            // les trames encore à passer dans Surech après la fin du caractère
    // Le son, et ce qu'il faudrait baisser, en attendant.
    std::vector<double> son_[2], attente_[2], entree_[2];
    std::size_t masque_ = 0, ecrit_ = 0;
    CreteEntre crete_;
    double avant_[2] = {};      // la crête de l'intervalle d'avant
    Jeu jeux_[2];
    int joue_ = 0;              // le jeu en place ; l'autre se prépare quand l'anticipation change
    int prepare_ = 0;           // trames avant que l'autre soit prêt ; 0 : il ne se prépare pas
    double fondu_ = 0, pas_fondu_ = 0;
    // Ce qui ne se recalcule que s'il bouge.
    double gain_db_ = 0, gain_ = 1, plafond_db_ = 1e9, plafond_ = 1, relache_ms_ = -1;
    double part_ = 1, marge_ = MARGE_DB;
    int tenue_ = 0;
    double baisse_ = 0;
};

}  // namespace atelier::effets::dynamique
