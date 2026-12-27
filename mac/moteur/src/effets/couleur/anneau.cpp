// TakoTakt Atelier : l'Anneau. Le son multiplié par une onde : chaque harmonique se dédouble, une au-dessus,
// une au-dessous. Le biais le ramène au trémolo. Le mode d'emploi : LISEZMOI.md.
//
// L'onde et le produit se calculent à la fréquence haute : la somme de deux aigus dépasse ce que la carte
// peut porter. Les sauts de l'onde sont sans repliement (marches.h).
#include <algorithm>
#include <cmath>
#include <memory>

#include "effets/couleur/filtres.h"
#include "effets/couleur/forme.h"
#include "effets/couleur/marches.h"
#include "effets/couleur/surech_partage.h"
#include "noyau/modules.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::effets::couleur {

namespace {

enum Onde { SINUS, TRIANGLE, CARRE, SCIE };
constexpr double HZ_MAX = 20000;            // une porteuse qui suit une note aiguë ne va pas plus haut

// L'onde qui multiplie, d'un côté.
class Porteuse {
public:
    void vider() noexcept [[clang::nonblocking]] {
        marches_.vider();
        avant_[0] = avant_[1] = 0;
        neuve_ = true;
    }
    // La valeur suivante de cette forme ; « p » : où en est son tour, déjà avancé de « pas ».
    double suivante(int onde, double p, double pas) noexcept [[clang::nonblocking]] {
        if (onde == SINUS) return modulation::sinus_tour(p);
        // Ce que l'onde vient de passer depuis l'échantillon d'avant, et depuis quand.
        auto passe = [&](double ou) { return p >= ou ? p - ou < pas : p + 1 - ou < pas; };
        auto depuis = [&](double ou) { return (p >= ou ? p - ou : p + 1 - ou) / pas; };
        double v;
        if (onde == TRIANGLE) {
            v = p < 0.25 ? 4 * p : (p < 0.75 ? 2 - 4 * p : 4 * p - 4);
            if (passe(0.25)) marches_.pencher(depuis(0.25), -8 * pas);
            if (passe(0.75)) marches_.pencher(depuis(0.75), 8 * pas);
        } else if (onde == CARRE) {
            v = p < 0.5 ? 1 : -1;
            if (passe(0)) marches_.sauter(depuis(0), 2);
            if (passe(0.5)) marches_.sauter(depuis(0.5), -2);
        } else {
            v = 2 * p - 1;
            if (passe(0)) marches_.sauter(depuis(0), -2);
        }
        if (neuve_) avant_[0] = avant_[1] = v;
        neuve_ = false;
        const double y = avant_[0] + marches_.suivant();
        avant_[0] = avant_[1];
        avant_[1] = v;
        return y;
    }

private:
    Marches marches_;
    double avant_[2] = {};
    bool neuve_ = true;
};

class Anneau : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        facteur_ = ctx.frequence < 60000 ? 8 : 4;
        surech_ = faire_surech(ctx.frequence, facteur_);
        inv_haute_ = 1 / (ctx.frequence * facteur_);
        pas_fondu_ = 1 / (FONDU_CHOIX_S * ctx.frequence * facteur_);
        coupe_.preparer(ctx.frequence, Coupe::Sens::haut, 20000);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        surech_->vider();
        coupe_.vider();
        for (auto& c : porteuses_)
            for (Porteuse& p : c) p.vider();
        phase_[0] = phase_[1] = 0;
        fondu_ = 1;
        neuf_ = true;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        double haut_g[HAUT_COULEUR], haut_d[HAUT_COULEUR];
        surech_->monter(gauche, droite, n, haut_g, haut_d);

        const int onde = std::clamp(static_cast<int>(lot.r[N_ONDE][0]), 0, 3);
        if (neuf_) onde_ = onde;
        // Une autre onde arrive en fondu, à la même place dans son tour.
        if (onde != onde_ && fondu_ >= 1) {
            ancienne_ = onde_;
            onde_ = onde;
            rang_ = 1 - rang_;
            porteuses_[0][rang_].vider();
            porteuses_[1][rang_].vider();
            fondu_ = 0;
        }
        const bool suit = lot.r[N_SUIVI][0] >= 0.5 && lot.hauteur != nullptr;
        double* cotes[2] = {haut_g, haut_d};
        for (int i = 0; i < n; i++) {
            if (lot.r[N_ECART][i] != ecart_vu_) {
                ecart_vu_ = lot.r[N_ECART][i];
                ecart_ = std::exp2(ecart_vu_ / 2400);
            }
            double hz = lot.r[N_FREQUENCE][i];
            if (suit) {
                // La fréquence réglée est celle du C3.
                if (lot.hauteur[i] != hauteur_vue_) {
                    hauteur_vue_ = lot.hauteur[i];
                    rapport_ = std::exp2((hauteur_vue_ - 60) / 12);
                }
                hz *= rapport_;
            }
            const double b = 0.01 * lot.r[N_BIAIS][i];
            if (neuf_) {
                hz_ = hz;
                biais_ = b;
                neuf_ = false;
            }
            const double dhz = (hz - hz_) / facteur_, db = (b - biais_) / facteur_;
            for (int k = i * facteur_; k < (i + 1) * facteur_; k++) {
                hz_ += dhz;
                biais_ += db;
                for (int c = 0; c < 2; c++) {
                    const double pas = std::min(HZ_MAX, hz_ * (c == 0 ? 1 / ecart_ : ecart_)) * inv_haute_;
                    double p = phase_[c] + pas;
                    p -= p >= 1 ? 1 : 0;
                    phase_[c] = p;
                    double v = porteuses_[c][rang_].suivante(onde_, p, pas);
                    if (fondu_ < 1) {
                        const double w = porteuses_[c][1 - rang_].suivante(ancienne_, p, pas);
                        v = w + fondu_ * (v - w);
                    }
                    // De l'anneau (l'onde seule) au trémolo (l'onde ramenée entre 0 et 1).
                    cotes[c][k] *= v + biais_ * (0.5 - 0.5 * v);
                }
                if (fondu_ < 1) fondu_ = std::min(1.0, fondu_ + pas_fondu_);
            }
            hz_ = hz;
            biais_ = b;
        }
        surech_->descendre(haut_g, haut_d, n, gauche, droite);
        coupe_.traiter(lot.r[N_COUPE], gauche, droite, n);
        sortie_.traiter(lot.r[N_SORTIE], gauche, droite, n);
    }

    int retard() const noexcept [[clang::nonblocking]] override { return surech_->retard(); }

private:
    static constexpr int N_FREQUENCE = ports::effet(reg::id::anneau_frequence), N_ONDE = ports::effet(reg::id::anneau_onde),
                         N_SUIVI = ports::effet(reg::id::anneau_suivi), N_ECART = ports::effet(reg::id::anneau_ecart),
                         N_BIAIS = ports::effet(reg::id::anneau_biais), N_COUPE = ports::effet(reg::id::anneau_coupe_haut),
                         N_SORTIE = ports::effet(reg::id::anneau_sortie);

    std::unique_ptr<Surech> surech_;
    int facteur_ = 8;
    double inv_haute_ = 0, pas_fondu_ = 0;
    Porteuse porteuses_[2][2];              // par côté : celle qui joue, celle qui s'en va
    int rang_ = 0, onde_ = 0, ancienne_ = 0;
    double phase_[2] = {}, fondu_ = 1;
    double hz_ = 0, biais_ = 0, ecart_vu_ = 0, ecart_ = 1, hauteur_vue_ = 60, rapport_ = 1;
    bool neuf_ = true;
    Coupe coupe_;
    Sortie sortie_;
};

const fabrique::Inscription inscription(reg::code_module::anneau, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Anneau>(); });

}  // namespace

}  // namespace atelier::effets::couleur
