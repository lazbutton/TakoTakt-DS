// TakoTakt Atelier : le Trémolo. Le volume va et vient, de tout à « tout moins la profondeur ». Le mode d'emploi :
// LISEZMOI.md.
//
// Même en carré, le volume ne saute jamais : il passe toujours par un lissage de 3 ms, qui avale aussi les sauts
// d'un réglage, d'une forme ou de la lecture. L'effet ne retarde rien.
#include <algorithm>
#include <cmath>
#include <memory>

#include "effets/mouvement/horloge.h"
#include "noyau/modules.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::effets::mouvement {

namespace {

constexpr double LISSE_S = 0.003;

class Tremolo : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        horloge_.preparer(ctx.frequence);
        montee_.preparer(ctx.frequence);
        part_ = modulation::Lisseur::part(LISSE_S * ctx.frequence);
        pas_ = pas_de(ctx.frequence);
        lissage_ = -1;
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] override {
        horloge_.vider();
        montee_.vider();
        creux_.vider();
        neuf_ = true;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* const* r = lot.r;
        double x[LOT_MAX];
        horloge_.avancer(lot, N_VITESSE, N_SYNCHRO, N_DIVISION, x);
        const int forme = forme_de(r[N_FORME][0]);
        for (int i = 0; i < lot.n; i++) {
            if (r[N_LISSAGE][i] != lissage_) {
                lissage_ = r[N_LISSAGE][i];
                arrondi_ = arrondi_de(lissage_);
            }
            const double ou = x[i] + r[N_PHASE][i] * (1.0 / 360), ecart = r[N_STEREO][i] * (1.0 / 360);
            double g = onde(forme, 0, ou, arrondi_), d = ecart == 0 ? g : onde(forme, 0, ou - ecart, arrondi_);
            if (neuf_) {
                lisse_[0].poser(g);
                lisse_[1].poser(d);
                neuf_ = false;
            }
            g = lisse_[0].passer(g, part_);
            d = lisse_[1].passer(d, part_);
            const double creux = 0.5 * creux_.vers(0.01 * r[N_PROFONDEUR][i], pas_) * montee_.avancer(std::max(std::fabs(gauche[i]), std::fabs(droite[i])), r[N_MONTEE][i]);
            gauche[i] *= 1 - creux * (1 - g);
            droite[i] *= 1 - creux * (1 - d);
        }
    }

private:
    static constexpr int N_VITESSE = ports::effet(reg::id::tremolo_vitesse), N_PROFONDEUR = ports::effet(reg::id::tremolo_profondeur),
                         N_FORME = ports::effet(reg::id::tremolo_forme), N_LISSAGE = ports::effet(reg::id::tremolo_lissage),
                         N_STEREO = ports::effet(reg::id::tremolo_stereo), N_MONTEE = ports::effet(reg::id::tremolo_montee),
                         N_PHASE = ports::effet(reg::id::tremolo_phase), N_SYNCHRO = ports::effet(reg::id::tremolo_synchro),
                         N_DIVISION = ports::effet(reg::id::tremolo_division);

    Horloge horloge_;
    Montee montee_;
    modulation::Lisseur lisse_[2];
    Pente creux_;
    double pas_ = 0, part_ = 0, lissage_ = -1, arrondi_ = ARRONDI_MIN;
    bool neuf_ = true;
};

const fabrique::Inscription inscription(reg::code_module::tremolo, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Tremolo>(); });

}  // namespace

}  // namespace atelier::effets::mouvement
