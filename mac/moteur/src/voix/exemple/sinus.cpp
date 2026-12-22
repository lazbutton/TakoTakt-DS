// TakoTakt Atelier : un sinus, l'exemple d'oscillateurs de l'ossature. S10 écrit les vrais dans
// voix/oscillateurs/ et s'inscrit au rang VRAI : celui-ci ne sert alors plus qu'aux essais de l'ossature.
//
// Ce qu'il montre, et que tout module d'une voix fait de même :
//   - ses ports, demandés une fois dans le constructeur ;
//   - ses réglages, lus dans lot.r[port][i], une valeur par trame, déjà lissés et menés par la grille ;
//   - ce qui bouge d'une trame à l'autre (ici la fréquence, le niveau) mené en ligne droite sur les
//     « facteur » échantillons de la trame : aucune marche à la fréquence haute ;
//   - aucun état ailleurs que dans ses membres.
#include <cmath>
#include <numbers>

#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::voix {

namespace {

class Sinus : public Oscillateur {
public:
    Sinus()
        : p_demi_tons_(ports::piste(reg::id::osc1_demi_tons)),
          p_fin_(ports::piste(reg::id::osc1_fin)),
          p_niveau_(ports::piste(reg::id::melange_osc1)) {}

    void preparer(const Contexte&) override {
        phase_ = 0;
        pas_ = niveau_ = 0;
        neuve_ = true;
    }

    void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] override {
        // Une note liée ou reprise continue son onde ; une autre repart de zéro : même note, même son.
        if (note.liee || note.reprise) return;
        phase_ = 0;
        neuve_ = true;
    }

    void rendre(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* demi_tons = lot.r[p_demi_tons_];
        const double* fin = lot.r[p_fin_];
        const double* niveau = lot.r[p_niveau_];
        const int facteur = lot.ctx->facteur;
        for (int i = 0; i < lot.n; i++) {
            // La hauteur en demi-tons (69 = A3 = 440 Hz), puis l'avance de la phase par échantillon.
            const double note = lot.hauteur[i] + demi_tons[i] + 0.01 * fin[i];
            const double pas = 440.0 * std::exp2((note - 69) / 12) / lot.ctx->frequence_haute;
            const double vise = 0.01 * niveau[i];
            if (neuve_) {
                // La première trame d'une note n'a pas de trame d'avant d'où partir.
                pas_ = pas;
                niveau_ = vise;
                neuve_ = false;
            }
            const double d_pas = (pas - pas_) * lot.ctx->inv_facteur, d_niveau = (vise - niveau_) * lot.ctx->inv_facteur;
            for (int k = 0; k < facteur; k++) {
                pas_ += d_pas;
                niveau_ += d_niveau;
                phase_ += pas_;
                if (phase_ >= 1) phase_ -= 1;
                const double s = niveau_ * std::sin(2 * std::numbers::pi * phase_);
                gauche[i * facteur + k] = s;
                droite[i * facteur + k] = s;
            }
            pas_ = pas;
            niveau_ = vise;
        }
    }

private:
    int p_demi_tons_, p_fin_, p_niveau_;
    double phase_ = 0, pas_ = 0, niveau_ = 0;
    bool neuve_ = true;
};

const fabrique::Inscription inscription(fabrique::EXEMPLE, +[]() -> std::unique_ptr<Oscillateur> { return std::make_unique<Sinus>(); });

}  // namespace

}  // namespace atelier::voix
