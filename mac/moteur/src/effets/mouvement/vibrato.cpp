// TakoTakt Atelier : le Vibrato. La hauteur du son monte et descend autour de la note. Le mode d'emploi : LISEZMOI.md.
//
// Lire une ligne à retard qui s'allonge baisse la hauteur, qui se raccourcit la monte. « Forme » dit ce que fait la
// hauteur, et le retard en est la primitive, écrite exactement : un carré fait deux notes tenues. La même
// profondeur demande un retard d'autant plus long que la vitesse est lente : elle s'arrête à ce que « retard »
// permet, de part et d'autre de lui.
#include <algorithm>
#include <cmath>
#include <memory>
#include <numbers>

#include "effets/couleur/filtres.h"
#include "effets/couleur/surech_partage.h"
#include "effets/mouvement/horloge.h"
#include "effets/mouvement/ligne.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::mouvement {

namespace {

constexpr double RETARD_MAX_MS = 20, RETARD_MIN_MS = 0.1;
constexpr double VITESSE_RETARD = 0.25;     // ms par ms
constexpr double VITESSE_ECART = 5;         // cycles par seconde
constexpr double REJOINT_S = 0.1;

class Vibrato : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        table_ = &table_poids();
        facteur_ = facteur_ligne(ctx.frequence);
        surech_ = couleur::faire_surech(ctx.frequence, facteur_);
        par_ms_ = 0.001 * ctx.frequence;
        pas_ecart_ = VITESSE_ECART / ctx.frequence;
        for (LigneMobile& l : lignes_) l.preparer(2 * RETARD_MAX_MS * par_ms_ * facteur_);
        horloge_.preparer(ctx.frequence);
        montee_.preparer(ctx.frequence);
        for (Rattrapage& r : rattrape_) r.preparer(REJOINT_S * ctx.frequence);
        cents_ = lissage_ = -1;
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        surech_->vider();
        for (LigneMobile& l : lignes_) l.vider();
        horloge_.vider();
        montee_.vider();
        centre_.vider();
        course_.vider();
        ecart_.vider();
        for (Rattrapage& r : rattrape_) r.vider();
        forme_ = -1;
        neuf_ = true;
    }

    // « retard », lui, ne s'annonce pas : c'est un réglage, et le retard annoncé ne peut pas changer en jouant.
    int retard() const noexcept [[clang::nonblocking]] override { return surech_->retard(); }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const double* const* r = lot.r;
        double niveau[LOT_MAX], h[2][LOT_MAX * FACTEUR_LIGNE_MAX], x[LOT_MAX];
        for (int i = 0; i < n; i++) niveau[i] = std::max(std::fabs(gauche[i]), std::fabs(droite[i]));
        surech_->monter(gauche, droite, n, h[0], h[1]);
        bool saute = horloge_.avancer(lot, N_VITESSE, N_SYNCHRO, N_DIVISION, x);
        const int forme = forme_de(r[N_FORME][0]);
        saute = saute || forme != forme_;
        forme_ = forme;
        const double inv = 1.0 / facteur_;

        for (int i = 0; i < n; i++) {
            if (r[N_PROFONDEUR][i] != cents_) {
                cents_ = r[N_PROFONDEUR][i];
                // La même part de la fréquence de chaque côté, sinon la note dériverait ; du plus bas au plus haut, deux
                // fois les cents réglés.
                devie_ = std::sinh(cents_ * std::numbers::ln2 / 1200);
            }
            if (r[N_LISSAGE][i] != lissage_) {
                lissage_ = r[N_LISSAGE][i];
                arrondi_ = arrondi_de(lissage_);
            }
            const double centre = centre_.vers(r[N_RETARD][i] * par_ms_, VITESSE_RETARD);
            // L'amplitude du retard, en trames, pour une primitive de 1.
            const double demande = devie_ / std::max(1e-9, horloge_.pas(i));
            const double permis = (centre - RETARD_MIN_MS * par_ms_) / course(forme, arrondi_);
            const double amplitude = course_.vers(std::min(demande, permis), 4 * VITESSE_RETARD) * montee_.avancer(niveau[i], r[N_MONTEE][i]);
            const double ecart = ecart_.vers(r[N_STEREO][i] * (1.0 / 360), pas_ecart_);
            for (int c = 0; c < 2; c++) {
                double v = c == 1 && ecart == 0 ? vu_ : onde(forme, 1, x[i] - c * ecart, arrondi_);
                vu_ = v;
                v = rattrape_[c].passer(v, i == 0 && saute);
                const double vise = std::clamp(centre - amplitude * v, RETARD_MIN_MS * par_ms_, 2 * RETARD_MAX_MS * par_ms_) * facteur_;
                const double avant = neuf_ ? vise : avant_[c], pente = (vise - avant) * inv;
                avant_[c] = vise;
                double* s = h[c] + i * facteur_;
                for (int j = 0; j < facteur_; j++) {
                    Poids w;
                    w.viser(*table_, std::max(RETARD_MIN, avant + (j + 1) * pente));
                    const double lu = lignes_[c].lire(w);
                    lignes_[c].ecrire(s[j]);
                    s[j] = lu;
                }
            }
            neuf_ = false;
        }
        surech_->descendre(h[0], h[1], n, gauche, droite);
    }

private:
    static constexpr int N_VITESSE = ports::effet(reg::id::vibrato_vitesse), N_PROFONDEUR = ports::effet(reg::id::vibrato_profondeur),
                         N_FORME = ports::effet(reg::id::vibrato_forme), N_MONTEE = ports::effet(reg::id::vibrato_montee),
                         N_STEREO = ports::effet(reg::id::vibrato_stereo), N_RETARD = ports::effet(reg::id::vibrato_retard),
                         N_LISSAGE = ports::effet(reg::id::vibrato_lissage), N_SYNCHRO = ports::effet(reg::id::vibrato_synchro),
                         N_DIVISION = ports::effet(reg::id::vibrato_division);

    const TablePoids* table_ = nullptr;
    int facteur_ = 2, forme_ = -1;
    double par_ms_ = 48, pas_ecart_ = 0;
    double cents_ = -1, devie_ = 0, lissage_ = -1, arrondi_ = ARRONDI_MIN, vu_ = 0;
    double avant_[2] = {};
    bool neuf_ = true;
    std::unique_ptr<Surech> surech_;
    LigneMobile lignes_[2];
    Horloge horloge_;
    Montee montee_;
    Pente centre_, course_, ecart_;
    Rattrapage rattrape_[2];
};

const fabrique::Inscription inscription(reg::code_module::vibrato, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Vibrato>(); });

}  // namespace

}  // namespace atelier::effets::mouvement
