// TakoTakt Atelier : le bout d'une tranche. Le volume, le pano, la largeur, le muet et l'écoute seule,
// les envois vers les deux retours, et ses niveaux.
//
// Les lois. Le volume : des dB, fermé tout en bas. La largeur : le milieu ne bouge pas, les côtés vont de
// rien (0 %, mono) au double (200 %) ; la somme des deux côtés ne change donc jamais. Le pano : une balance,
// qui baisse un côté en ligne droite (à 50 %, −6 dB) et ne touche pas à l'autre ; au centre, le son passe au
// bit près. Les envois : après tout cela, en part du son ; ou avant le pano (tranche.envois_avant), comme sur la
// DS : l'écho d'une piste décentrée garde alors son niveau.
//
// Tout y est sans clic : les réglages arrivent lissés par la table, sauf ceux qu'un pas verrouille, qui
// sautent : le fader y va en 2 ms. Le muet et l'écoute seule montent et descendent en 5 ms.
//
// Une tranche se tait de deux façons. « entendue » : elle, et ce qu'elle envoie (une piste coupée). « directe » : son
// son seulement ; ses envois partent toujours (une piste, quand on écoute seul un retour ; un retour coupé).
#pragma once

#include <cstdint>

#include "mixage/fondu.h"
#include "noyau/bloc.h"

namespace atelier::mixage {

// Des niveaux qui s'accumulent, sur l'échelle de −1 à 1 : la crête et la somme des carrés de chaque côté.
struct Niveaux {
    double crete[2] = {0, 0};
    double energie[2] = {0, 0};
    std::uint64_t trames = 0;
};

// Où part ce que la tranche envoie : n valeurs de chaque côté. Nul : nulle part. En arrivant s'y trouve ce que
// l'instrument envoie de lui-même (un fût) : cela suit le volume et le muet de la tranche, ni son pano ni sa
// largeur.
struct Envois {
    double* echo[2] = {nullptr, nullptr};
    double* reverbe[2] = {nullptr, nullptr};
};

class Fader {
public:
    Fader();
    void preparer(const Contexte& ctx);
    // Avant traiter() : son propre son va-t-il au général ?
    void diriger(bool directe) noexcept [[clang::nonblocking]] { directe_.viser(directe); }
    // Traite sur place lot.n trames. « entendue » : ni coupée, ni mise à l'écart par une écoute seule.
    void traiter(const Lot& lot, bool entendue, double* gauche, double* droite, const Envois& envois) noexcept [[clang::nonblocking]];
    // Ses niveaux depuis la dernière fois, remis à zéro.
    Niveaux relever() noexcept [[clang::nonblocking]];
    // Un « pas un nombre » y est passé : ses niveaux s'oublient, ses gains reprennent les valeurs de la table.
    void assainir() noexcept [[clang::nonblocking]] {
        niveaux_ = {};
        neuf_ = true;
    }
    // Son volume, en gain, à la dernière trame traitée.
    double gain() const noexcept [[clang::nonblocking]] { return gain_.v; }
    bool muette() const noexcept [[clang::nonblocking]] { return ouverte_ <= 0; }

private:
    // Une valeur qui ne va pas plus vite que « pas » par trame : un glissement ordinaire y passe tel quel.
    struct Pente {
        double v = 0;
        double vers(double cible, double pas) noexcept [[clang::nonblocking]] {
            const double ecart = cible - v;
            return v = ecart > pas ? v + pas : (ecart < -pas ? v - pas : cible);
        }
    };

    int p_volume_, p_pano_, p_largeur_, p_echo_, p_reverbe_, p_avant_;
    double ouverte_ = 1, pas_ = 0, pas_verrou_ = 0;
    double db_ = 1e9, vise_ = 1;
    Porte directe_;
    Pente gain_, gauche_, droite_, cotes_, echo_, reverbe_, avant_;
    bool neuf_ = true;              // le premier lot prend ses valeurs telles quelles
    Niveaux niveaux_;
};

}  // namespace atelier::mixage
