// TakoTakt Atelier : l'effet Porte. Le son passe quand il est au-dessus du seuil ; au-dessous, il baisse de
// la « plage » (tout en bas : le silence).
//
//   - elle s'ouvre au seuil, et ne se referme que sous le seuil moins l'hystérésis : un son qui hésite
//     autour du seuil ne la fait pas battre ;
//   - refermée, elle « tient » d'abord, puis descend en « relâche ». L'attaque et la relâche sont des
//     durées entières : au bout, elle est ouverte, ou fermée (volet.h) ;
//   - « écoute » : elle n'entend pas les graves sous cette fréquence. Le son qui passe les garde.
#include <memory>

#include "effets/dynamique/niveau.h"
#include "effets/dynamique/volet.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::dynamique {

namespace {

constexpr double PLAGE_MIN_DB = -90;        // tout en bas de la course : plus rien ne passe
constexpr double FORME = 0.5;               // la fermeture va vite, puis s'attarde : une fin naturelle

class Porte : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        par_ms_ = 0.001 * ctx.frequence;
        seuil_db_ = plage_db_ = hysteresis_db_ = 1e9;       // à calculer
        niveau_.preparer(ctx.frequence);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] override {
        niveau_.vider();
        volet_.vider();
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* seuil = lot.r[ports::effet(reg::id::porte_seuil)];
        const double* plage = lot.r[ports::effet(reg::id::porte_plage)];
        const double* attaque = lot.r[ports::effet(reg::id::porte_attaque)];
        const double* tient = lot.r[ports::effet(reg::id::porte_tient)];
        const double* relache = lot.r[ports::effet(reg::id::porte_relache)];
        const double* hysteresis = lot.r[ports::effet(reg::id::porte_hysteresis)];
        const double* ecoute = lot.r[ports::effet(reg::id::porte_ecoute)];
        for (int i = 0; i < lot.n; i++) {
            if (seuil[i] != seuil_db_ || hysteresis[i] != hysteresis_db_) {
                seuil_db_ = seuil[i];
                hysteresis_db_ = hysteresis[i];
                haut_ = de_db(seuil_db_);
                bas_ = de_db(seuil_db_ - hysteresis_db_);
            }
            if (plage[i] != plage_db_) {
                plage_db_ = plage[i];
                ferme_ = plage_db_ <= PLAGE_MIN_DB ? 0 : de_db(plage_db_);
            }
            niveau_.ecoute(ecoute[i]);
            const double niveau = niveau_.lire(gauche[i], droite[i]);
            const double p = volet_.avancer(niveau > (volet_.ouvert() ? bas_ : haut_), attaque[i] * par_ms_, tient[i] * par_ms_, relache[i] * par_ms_, FORME);
            const double gain = p >= 1 ? 1 : ferme_ + p * (1 - ferme_);
            gauche[i] *= gain;
            droite[i] *= gain;
            gain_ = gain;
        }
    }
    // Fermée, elle ne laisse rien passer : 90 dB, le bas de l'échelle.
    double reduction_db() const noexcept [[clang::nonblocking]] override { return gain_ > 3.2e-5 ? -vers_db(gain_) : 90; }

private:
    Niveau niveau_;
    Volet volet_;
    double gain_ = 1;               // celui de la dernière trame
    double par_ms_ = 48;
    double seuil_db_ = 1e9, hysteresis_db_ = 1e9, plage_db_ = 1e9;
    double haut_ = 1, bas_ = 1, ferme_ = 0;
};

const fabrique::Inscription inscription(reg::code_module::porte, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Porte>(); });

}  // namespace

}  // namespace atelier::effets::dynamique
