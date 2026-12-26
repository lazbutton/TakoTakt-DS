// TakoTakt Atelier : Rumble, le grondement d'un kit (S302). La queue du Kick dans une grande salle, gardée dans le grave,
// salie, qui s'efface sous chaque kick et revient : la basse d'une tekno qui n'en a pas d'autre.
//
//   le Kick → (une trame sur seize) → la salle → deux passe-bas → la saturation → (retour) → la baisse à chaque kick
//
// Tout est sous 300 Hz : la salle se calcule à 3 kHz environ, ce qui la rend presque gratuite et tient en 30 Ko. Au centre,
// comme tout ce qui est grave. Un par kit, dans l'instrument : les effets de la piste viennent après lui, et ses envois
// propres n'en prennent rien.
#pragma once

#include <vector>

#include "noyau/bloc.h"

namespace atelier::batterie {

class Grondement {
public:
    void preparer(const Contexte& ctx);
    // Une frappe du Kick s'entendra dans tant de trames : il s'efface à ce moment-là.
    void frapper(int dans) noexcept [[clang::nonblocking]] { attente_ = dans; }
    // Il reste quelque chose à entendre, ou à faire revenir.
    bool sonne() const noexcept [[clang::nonblocking]] { return sonne_; }
    void vider() noexcept [[clang::nonblocking]];

    struct Reglages {
        const double *quantite, *coupure, *duree, *creux;       // lot.n valeurs chacun
    };
    // Ajoute son son aux deux côtés. « kick » : celui du Kick, lot.n trames. À appeler tant qu'il sonne, et dès que le Kick
    // sonne, « quantite » levée ; jamais autrement.
    void rendre(const Lot& lot, const Reglages& r, const double* kick, double* gauche, double* droite) noexcept [[clang::nonblocking]];

private:
    static constexpr int LIGNES = 16, ETAGES = 3;
    // Un passe-bas de deux pôles, sans retard dans sa boucle.
    struct PasseBas {
        double a1 = 0, a2 = 0, a3 = 0, ic1 = 0, ic2 = 0;
        void regler(double hz, double q, double frequence) noexcept [[clang::nonblocking]];
        double passer(double x) noexcept [[clang::nonblocking]] {
            const double v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
            ic1 = 2 * v1 - ic1;
            ic2 = 2 * v2 - ic2;
            return v2;
        }
    };
    double salle(double x, double duree_ms) noexcept [[clang::nonblocking]];

    double frequence_ = 48000, basse_ = 3000;       // celle de la carte, celle de la salle
    int part_ = 16, phase_ = 0;                     // une trame sur « part_ »
    PasseBas avant_[ETAGES], apres_[ETAGES], bas_[2];
    std::vector<double> memoire_;                   // les lignes, l'une après l'autre
    int debut_[LIGNES] = {}, longueur_[LIGNES] = {}, tete_[LIGNES] = {};
    double retour_[LIGNES] = {}, force_ = 0, duree_vue_ = -1, coupure_vue_ = -1;
    double haut_ = 0, k_haut_ = 0;                  // ce que garde le coupe-bas
    double de_ = 0, vers_ = 0;                      // les deux dernières valeurs de la salle : on va de l'une à l'autre
    int calme_ = 0, repos_ = 0;                     // depuis quand elle se tait ; combien il en faut
    bool sonne_ = false;
    // La baisse.
    int attente_ = -1;                              // les trames avant que le kick s'entende ; −1 : aucun n'attend
    double creuse_ = 0, reste_ = 0, k_creuse_ = 0;  // de 0 à 1 ; combien de trames il le reste
};

}  // namespace atelier::batterie
