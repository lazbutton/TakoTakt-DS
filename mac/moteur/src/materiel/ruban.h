// TakoTakt Atelier : ce qui vient d'entrer, une minute et un peu plus. Le fil de l'entrée y écrit et ne fait que tourner ; un autre
// fil y relit une prise une fois faite, et le fil du son de la sortie ce qui vient d'arriver (Arrivee).
//
// Tout est gardé : une prise commence quand on veut, même un peu avant le geste, et rien ne presse de la relire. À côté du son,
// l'heure de la machine toutes les dix millisecondes. Un trou (la carte a sauté un tampon) se remplit de silence, éteint et rallumé
// en deux millisecondes : une trame du ruban reste à sa place dans le temps, et rien ne claque.
#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>

#include "materiel/carnet.h"
#include "materiel/horloge.h"

namespace atelier::materiel {

class Ruban {
public:
    static constexpr double PRISE_S = 60;
    // Une prise entière, ce qui la précède (le premier son d'une barre où le doigt est en retard), et de quoi la relire en retard.
    static constexpr double SECONDES = PRISE_S + 7;

    // Hors du fil du son : prend sa mémoire (48 kHz en stéréo : 26 Mo).
    Ruban(double frequence, int canaux);
    double frequence() const noexcept [[clang::nonblocking]] { return frequence_; }
    int canaux() const noexcept [[clang::nonblocking]] { return canaux_; }
    std::size_t octets() const noexcept { return taille_ * static_cast<std::size_t>(canaux_) * sizeof(float) + sizeof *this; }

    // ---- Le fil de l'entrée. n trames, l'une toutes les « saut » valeurs ; la première à cette heure, en tops.
    void ecrire(const float* gauche, const float* droite, std::size_t saut, std::size_t n, std::uint64_t heure) noexcept [[clang::nonblocking]];

    // ---- Les autres fils.
    // Les trames écrites depuis le début : la prochaine a ce numéro.
    std::uint64_t ecrites() const noexcept [[clang::nonblocking]] { return ecrites_.load(std::memory_order_acquire); }
    // La plus vieille qui y est encore, quelque temps de marge ôté : ce que l'écriture ne rattrapera pas pendant qu'on lit.
    std::uint64_t premiere() const noexcept;
    // Une trame qui y est. Hors du ruban : n'importe quoi, mais jamais hors de la mémoire.
    float lire(int canal, std::uint64_t trame) const noexcept [[clang::nonblocking]] {
        return son_[static_cast<std::size_t>(trame % taille_) * static_cast<std::size_t>(canaux_) + static_cast<std::size_t>(canal < canaux_ ? canal : 0)].load(
            std::memory_order_relaxed);
    }
    // Ce que dit l'heure : la trame, et la seconde de la machine où elle est entrée dans la carte.
    std::vector<PointDHorloge> points() const;
    // Les trous remplis, et les fois où il a fallu tout recommencer (l'heure a sauté loin) ; un changement de série : rien d'avant
    // ne se suit avec ce qui vient.
    std::uint32_t trous() const noexcept { return trous_.load(std::memory_order_relaxed); }
    std::uint64_t serie() const noexcept { return serie_.load(std::memory_order_acquire); }

private:
    void poser(const float* gauche, const float* droite, std::size_t saut, std::size_t n) noexcept [[clang::nonblocking]];

    double frequence_, s_par_top_;
    int canaux_;
    std::size_t taille_;
    std::unique_ptr<std::atomic<float>[]> son_;
    std::atomic<std::uint64_t> ecrites_{0}, serie_{0};
    std::atomic<std::uint32_t> trous_{0};
    // Un point toutes les dix millisecondes au plus : il en faut 6 700.
    Carnet<2, 8192> points_;
    // Au fil de l'entrée.
    double attendue_ = -1, notee_ = -1;
    float derniere_[2] = {0, 0};
    int monte_ = 0;                     // ce qui reste de la montée qui suit un trou, en trames
};

}  // namespace atelier::materiel
