// TakoTakt Atelier : la table des réglages d'une tranche, telle que le fil du son la lit.
//
// Chaque réglage y a son port (noyau/ports.h) et, pour le lot en cours, une valeur par trame. Un
// réglage continu glisse vers sa valeur en dix millisecondes (se_lisse du registre) ; un choix, un
// entier, une bascule sautent. Un verrou (un pas qui fixe un réglage) saute aussi, sauf sur un réglage
// continu d'un effet (VERROU_S, plus bas), et garde la valeur du projet pour la rendre.
//
// Un seul fil y touche à la fois : celui qui construit un projet à côté, puis le fil du son.
#pragma once

#include <cstdint>
#include <vector>

#include "noyau/bloc.h"
#include "noyau/ports.h"

namespace atelier {

inline constexpr double LISSAGE_S = 0.010;
// Un pas qui verrouille un réglage continu d'un effet : l'effet traite un son qui dure, et le multiplier d'un
// coup par une autre valeur claque. Il y va en 4 ms, et en revient de même. Un réglage de la voix, d'un fût
// ou de la tranche, lui, saute : la note qui part avec le verrou doit l'avoir dès son premier échantillon
// (le fader se garde lui-même de ce saut, en 2 ms).
inline constexpr double VERROU_S = 0.004;

class Table {
public:
    // Tout aux valeurs par défaut du registre, les emplacements vides.
    explicit Table(double frequence);

    // La carte a changé de fréquence : un glissement dure autant de temps qu'avant.
    void frequence(double f) noexcept;

    // La valeur du projet (dans son unité, déjà bornée). « saut » : sans glisser.
    void poser(int port, double valeur, bool saut = false) noexcept [[clang::nonblocking]];
    // Un pas verrouille le réglage, puis le rend.
    void verrouiller(int port, double valeur) noexcept [[clang::nonblocking]];
    void rendre(int port) noexcept [[clang::nonblocking]];
    // Ce réglage glisse vers sa valeur, ou y saute : une place de plugin (noyau/boutons.h) qui tient un bouton à crans ne passe
    // pas par ceux d'entre les deux. Vaut jusqu'à ce qu'un autre effet soit posé là.
    void lisser(int port, bool oui) noexcept [[clang::nonblocking]];
    bool verrouille(int port) const noexcept [[clang::nonblocking]] { return port >= 0 && port < total_ && etat_[static_cast<std::size_t>(port)].verrou; }
    // Un effet de cette sorte (0 : aucun) est posé dans l'emplacement : ses réglages reviennent à
    // leurs valeurs par défaut, emplacement.actif compris.
    void sorte(int emplacement, std::uint8_t sorte) noexcept [[clang::nonblocking]];
    std::uint8_t sorte(int emplacement) const noexcept [[clang::nonblocking]] { return sortes_[emplacement]; }
    // L'effet de l'emplacement « de » va à « vers » avec ses réglages ; ceux d'entre les deux glissent d'un cran.
    void deplacer(int de, int vers) noexcept [[clang::nonblocking]];

    // Calcule les n valeurs du lot qui vient.
    void avancer(int n) noexcept [[clang::nonblocking]];
    // Les valeurs du lot : vue()[port][i].
    const double* const* vue() const noexcept [[clang::nonblocking]] { return vue_.data(); }
    // La valeur d'un port à la fin du dernier lot, et celle où il va.
    double valeur(int port) const noexcept [[clang::nonblocking]] { return etat_[port].courant; }
    double cible(int port) const noexcept [[clang::nonblocking]] { return etat_[port].cible; }
    // Celle du projet, qu'un pas la verrouille ou non.
    double projet(int port) const noexcept [[clang::nonblocking]] { return etat_[port].projet; }

    // La grille mène ce port : la vue montre « ailleurs » (n valeurs par lot) au lieu de la table.
    void detourner(int port, const double* ailleurs) noexcept [[clang::nonblocking]] { vue_[port] = ailleurs; }
    void remettre(int port) noexcept [[clang::nonblocking]] { vue_[port] = base(port); }
    // Ce que vaut le port sans la grille.
    const double* base(int port) const noexcept [[clang::nonblocking]] { return &valeurs_[static_cast<std::size_t>(port) * LOT_MAX]; }

private:
    struct Etat {
        double projet = 0, cible = 0, courant = 0, pas = 0;
        int reste = 0;
        bool lisse = false, verrou = false, mobile = false;
    };
    void viser(int port, double valeur, bool saut, int duree) noexcept [[clang::nonblocking]];
    // Un port d'effet : un de ceux des huit emplacements. (Un bouton du synthé n'en est pas : la note qui part avec son verrou
    // doit l'avoir tout de suite, comme avec un réglage de la voix.)
    bool d_effet(int port) const noexcept [[clang::nonblocking]] { return port >= premier_effet_ && port < premier_effet_ + EMPLACEMENTS * ports::PAR_EMPLACEMENT; }
    void definir(int port, const reg::Reglage* r) noexcept [[clang::nonblocking]];
    double* place(int port) noexcept [[clang::nonblocking]] { return &valeurs_[static_cast<std::size_t>(port) * LOT_MAX]; }

    int duree_;                     // les trames d'un glissement
    int duree_verrou_;              // celles d'un verrou sur un réglage d'effet
    int premier_effet_;
    int nb_piste_, total_;
    std::vector<Etat> etat_;
    std::vector<double> valeurs_;
    std::vector<const double*> vue_;
    std::vector<int> mobiles_;      // les ports qui bougent : leur place est prise une fois pour toutes
    int nb_mobiles_ = 0;
    std::uint8_t sortes_[RANGS_D_EFFET] = {};
};

}  // namespace atelier
