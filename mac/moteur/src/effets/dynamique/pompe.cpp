// TakoTakt Atelier : l'effet Pompe. Le son s'efface quand une autre piste, ou un fût, joue : la basse sous
// le kick.
//
//   - dès que la source passe le seuil, le volume descend de la « quantité » (100 % : jusqu'au silence), en
//     « attaque » ; il y reste tant qu'elle est au-dessus, puis « tient », puis remonte en « relâche ». La
//     profondeur ne dépend pas de la force du coup ;
//   - « courbe » penche la remontée : vers −100 % elle est presque toute au début, vers +100 % à la fin ;
//   - elle entend la source d'il y a 64 trames (1,3 ms à 48 kHz), après ses effets et avant son volume :
//     une piste baissée ou coupée la mène encore. Une piste jouée par la console DS, elle, ne s'entend pas
//     ici (lot.ecoutes ne la porte pas).
#include <cmath>
#include <memory>

#include "effets/dynamique/niveau.h"
#include "effets/dynamique/volet.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::dynamique {

namespace {

constexpr double HYSTERESIS_DB = 3;     // la source est partie quand elle est retombée d'autant sous le seuil
constexpr double PENCHE_MAX = 8;        // à +100 %, la moitié du chemin est faite aux 8/9 du temps ; à −100 %, au 1/9
constexpr double ECOUTE_HZ = 20;

class Pompe : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        par_ms_ = 0.001 * ctx.frequence;
        seuil_db_ = courbe_ = 1e9;      // à calculer
        niveau_.preparer(ctx.frequence);
        niveau_.ecoute(ECOUTE_HZ);
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] override {
        niveau_.vider();
        volet_.vider();
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* source = lot.r[ports::effet(reg::id::pompe_source)];
        const double* quantite = lot.r[ports::effet(reg::id::pompe_quantite)];
        const double* attaque = lot.r[ports::effet(reg::id::pompe_attaque)];
        const double* tient = lot.r[ports::effet(reg::id::pompe_tient)];
        const double* relache = lot.r[ports::effet(reg::id::pompe_relache)];
        const double* seuil = lot.r[ports::effet(reg::id::pompe_seuil)];
        const double* courbe = lot.r[ports::effet(reg::id::pompe_courbe)];
        const double* g = nullptr;
        const double* d = nullptr;
        const int quoi = static_cast<int>(source[0]);
        if (lot.ecoutes != nullptr && quoi >= 0) {
            if (quoi < PISTES) {
                g = lot.ecoutes->pistes[quoi][0] + lot.debut;
                d = lot.ecoutes->pistes[quoi][1] + lot.debut;
            } else if (quoi < PISTES + FUTS) {
                g = d = lot.ecoutes->futs[quoi - PISTES] + lot.debut;
            }
        }
        for (int i = 0; i < lot.n; i++) {
            if (seuil[i] != seuil_db_) {
                seuil_db_ = seuil[i];
                haut_ = de_db(seuil_db_);
                bas_ = de_db(seuil_db_ - HYSTERESIS_DB);
            }
            if (courbe[i] != courbe_) {
                courbe_ = courbe[i];
                forme_ = std::pow(PENCHE_MAX, 0.01 * courbe_);
            }
            const double niveau = g != nullptr ? niveau_.lire(g[i], d[i]) : niveau_.lire(0, 0);
            const double p = volet_.avancer(niveau > (volet_.ouvert() ? bas_ : haut_), attaque[i] * par_ms_, tient[i] * par_ms_, relache[i] * par_ms_, forme_);
            const double gain = 1 - 0.01 * quantite[i] * p;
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
    double seuil_db_ = 1e9, courbe_ = 1e9;
    double haut_ = 1, bas_ = 1, forme_ = 1;
};

const fabrique::Inscription inscription(reg::code_module::pompe, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Pompe>(); });

}  // namespace

}  // namespace atelier::effets::dynamique
