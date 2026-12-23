// TakoTakt Atelier : le bout du général. Après son fader : le coupe-continu, le limiteur, qui tient le plafond,
// puis les mesures de ce qui sort (l'intensité, la vraie crête).
//
// Le coupe-continu (general.continu) : un passe-haut d'un pôle à 5 Hz, celui de la sortie de la console DS
// (« sortir », source/coeur/rendu.itcm.arm.c). Un son qui n'est pas symétrique (une saturation, une FM, une
// synchro) porte une composante continue tant que la note dure ; sans lui elle mange la marge du limiteur,
// et la note finie la rend en un coup sourd. Coupé (par défaut), le son passe au bit près : la console a déjà
// le sien, et un projet importé s'exporte comme elle le rend.
//
// L'égaliseur et la colle du général sont des effets comme les autres (Égaliseur, Compresseur), dans ses
// emplacements. Le limiteur est ici parce qu'il doit venir en dernier : un volume poussé après lui
// dépasserait le plafond. Coupé (general.limiteur), le son passe tel quel, avec le même retard : le remettre
// ne décale rien.
#pragma once

#include <cstdint>

#include "effets/dynamique/crete.h"
#include "effets/dynamique/limitation.h"
#include "effets/dynamique/niveau.h"
#include "mixage/fader.h"
#include "mixage/intensite.h"
#include "mixage/ligne_retard.h"
#include "noyau/bloc.h"

namespace atelier::mixage {

class Maitre {
public:
    Maitre();
    void preparer(const Contexte& ctx);
    // Traite sur place lot.n trames : ce qui sort du fader du général.
    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    int retard() const noexcept [[clang::nonblocking]] { return limite_.retard(); }
    // De combien il baisse en ce moment, en dB.
    double reduction_db() const noexcept [[clang::nonblocking]] { return tient_ > 0 ? limite_.reduction_db() : 0; }
    // Plus rien n'attend dans son retard.
    bool au_repos() const noexcept [[clang::nonblocking]] { return calme_ > retard(); }

    // Les niveaux de ce qui sort, depuis la dernière fois.
    Niveaux relever() noexcept [[clang::nonblocking]];
    // La vraie crête depuis la dernière fois.
    double relever_crete() noexcept [[clang::nonblocking]] {
        const double c = crete_;
        crete_ = 0;
        return c;
    }
    // La somme de gauche × droite depuis la dernière fois : avec les énergies, ce que les deux voies ont de commun.
    double relever_commun() noexcept [[clang::nonblocking]] {
        const double c = commun_;
        commun_ = 0;
        return c;
    }
    // Le dixième de seconde qui vient de finir, s'il y en a un.
    bool relever_dixieme(DixiemeK& d) noexcept [[clang::nonblocking]] {
        if (!a_un_dixieme_) return false;
        d = dixieme_;
        a_un_dixieme_ = false;
        return true;
    }
    // La lecture commence : l'intensité du morceau et sa vraie crête repartent.
    void recommencer() noexcept [[clang::nonblocking]] {
        mesure_.recommencer();
        crete_ = 0;
    }
    std::uint32_t lecture() const noexcept [[clang::nonblocking]] { return mesure_.lecture(); }
    // Un « pas un nombre » en est sorti (noyau/garde.h) : le limiteur, le coupe-continu et les mesures se vident.
    void assainir() noexcept [[clang::nonblocking]];

private:
    int p_plafond_, p_limiteur_, p_continu_;
    // Le coupe-continu : ce qu'il garde de chaque trame à la suivante, sa mémoire de chaque côté, sa part
    // (de 0, coupé, à 1).
    double continu_r_ = 1, continu_x_[2] = {}, continu_y_[2] = {}, continu_part_ = 0;
    bool continu_neuf_ = true;          // pas encore de lot : sa part part de là où le réglage la veut
    effets::dynamique::Limitation limite_;
    LigneRetard sec_;                   // le son d'avant le limiteur, retardé comme lui
    double tient_ = 1, pas_ = 0;        // de 0 (coupé) à 1
    int chauffe_ = 0;                   // les trames qu'il lui faut encore avant de reprendre la main
    bool dort_ = false;
    int calme_ = 0;                     // les trames de silence reçues
    effets::dynamique::CreteEntre entre_;
    double crete_ = 0, commun_ = 0;
    MesureK mesure_;
    DixiemeK dixieme_;
    bool a_un_dixieme_ = false;
    Niveaux niveaux_;
};

}  // namespace atelier::mixage
