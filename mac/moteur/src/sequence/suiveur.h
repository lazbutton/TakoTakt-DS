// TakoTakt Atelier : suivre une horloge MIDI reçue, 24 impulsions par noire.
//
// Ses impulsions tremblent (un câble USB : une milliseconde ; un Wi-Fi : bien plus) et rien ne dit le
// tempo. Le suiveur fait passer une droite entre elles : leur période et la place de la dernière. Les
// premières comptent autant les unes que les autres (une droite des moindres carrés, juste dès la
// deuxième) ; passé quatre temps, les anciennes s'oublient. Une impulsion en retard ne tire la
// droite que d'un peu, une très en retard pas du tout ; douze de suite du même côté, c'est le tempo qui a changé : il se reprend.
//
// Tout se compte en secondes de l'horloge du Mac, pas en trames : la carte peut se fermer et se rouvrir.
#pragma once

#include <array>
#include <cstdint>

namespace atelier::sequence {

class Suiveur {
public:
    // Une impulsion arrivée à cette seconde. Après un trou de plus d'une seconde, tout se réapprend,
    // sauf la période, gardée en attendant mieux.
    void impulsion(double s) noexcept [[clang::nonblocking]];
    // La période à prendre tant qu'une seconde impulsion n'a rien appris.
    void supposer(double periode) noexcept [[clang::nonblocking]];

    // Les impulsions reçues depuis le lancement : la première porte le numéro 0.
    std::int64_t recues() const noexcept [[clang::nonblocking]] { return recues_; }
    double derniere() const noexcept [[clang::nonblocking]] { return brute_; }
    // Le numéro d'impulsion, avec sa fraction, qui tombe à cette seconde.
    double place_a(double s) const noexcept [[clang::nonblocking]] { return static_cast<double>(recues_ - 1) + (s - s_) / periode_; }
    double periode() const noexcept [[clang::nonblocking]] { return periode_; }     // en secondes
    double tempo() const noexcept [[clang::nonblocking]] { return 60 / (periode_ * 24); }
    bool sure() const noexcept [[clang::nonblocking]] { return n_ >= 2; }

    static constexpr double TROU_S = 1;

private:
    static constexpr int MEMOIRE = 96;          // quatre temps
    static constexpr int SUITE = 12;            // du même côté : le tempo a changé
    static constexpr int REPRISE = 8;           // les impulsions d'où il se réapprend alors
    // De 20 à 400 BPM : au-delà, ce n'est pas une horloge.
    static constexpr double PERIODE_MIN = 60.0 / (400 * 24), PERIODE_MAX = 60.0 / (20 * 24);

    std::int64_t recues_ = 0;
    double brute_ = 0;                          // la dernière, telle qu'arrivée
    double s_ = 0, periode_ = 60.0 / (120 * 24);
    double tremblement_ = 0;                    // en moyenne, autour de la droite
    int n_ = 0;                                 // les impulsions que compte la droite
    int cote_ = 0;                              // de suite trop tard (+) ou trop tôt (−)
    std::array<double, REPRISE + 1> brutes_{};  // les dernières, en rond
};

}  // namespace atelier::sequence
