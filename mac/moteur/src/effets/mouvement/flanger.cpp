// TakoTakt Atelier : le Flanger. Une copie du son à moins de 20 ms, qui va et vient : mêlée au son d'entrée, elle y
// creuse un peigne qui balaie. Le mode d'emploi : LISEZMOI.md.
//
// La boucle tourne à la fréquence de la ligne : elle descend à 0,1 ms, et son peigne est juste.
#include <algorithm>
#include <cmath>
#include <memory>

#include "effets/couleur/filtres.h"
#include "effets/couleur/surech_partage.h"
#include "effets/mouvement/horloge.h"
#include "effets/mouvement/ligne.h"
#include "noyau/modules.h"
#include "noyau/ports.h"
#include "voix/modulation/courbe.h"

namespace atelier::effets::mouvement {

namespace {

constexpr double RETARD_MAX_MS = 10, COURSE_MAX_MS = 10;
constexpr double RETOUR_MAX = 0.96;
constexpr double VITESSE_RETARD = 0.5;      // ms par ms, comme le Chorus
constexpr double VITESSE_ECART = 5;         // l'écart entre les deux côtés change de cinq cycles par seconde, au plus
constexpr double REJOINT_S = 0.08;
constexpr double ARRONDI = 0.03;            // les pointes du triangle : la hauteur y tourne au lieu de sauter

class Flanger : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        table_ = &table_poids();
        facteur_ = facteur_ligne(ctx.frequence);
        surech_ = couleur::faire_surech(ctx.frequence, facteur_);
        par_ms_ = 0.001 * ctx.frequence * facteur_;
        pas_retard_ = VITESSE_RETARD * 1000 / ctx.frequence;
        pas_ = pas_de(ctx.frequence, 2);
        pas_ecart_ = VITESSE_ECART / ctx.frequence;
        for (LigneMobile& l : lignes_) l.preparer((RETARD_MAX_MS + COURSE_MAX_MS) * par_ms_);
        coupe_.preparer(ctx.frequence, couleur::Coupe::Sens::bas, 20);
        horloge_.preparer(ctx.frequence);
        for (Rattrapage& r : rattrape_) r.preparer(REJOINT_S * ctx.frequence);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        surech_->vider();
        for (LigneMobile& l : lignes_) l.vider();
        coupe_.vider();
        horloge_.vider();
        retard_.vider();
        course_.vider();
        retour_.vider();
        ecart_.vider();
        for (Rattrapage& r : rattrape_) r.vider();
        forme_ = -1;
        neuf_ = true;
    }

    int retard() const noexcept [[clang::nonblocking]] override { return surech_->retard(); }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const double* const* r = lot.r;
        coupe_.traiter(r[N_COUPE_BAS], gauche, droite, n);
        double h[2][LOT_MAX * FACTEUR_LIGNE_MAX], x[LOT_MAX];
        surech_->monter(gauche, droite, n, h[0], h[1]);
        bool saute = horloge_.avancer(lot, N_VITESSE, N_SYNCHRO, N_DIVISION, x);
        const int forme = r[N_FORME][0] >= 0.5 ? TRIANGLE : SINUS;
        saute = saute || forme != forme_;
        forme_ = forme;
        const double inv = 1.0 / facteur_;

        for (int i = 0; i < n; i++) {
            const double retour = RETOUR_MAX * retour_.vers(0.01 * r[N_RETOUR][i], pas_), sortie = std::sqrt(1 - retour * retour);
            const double ici = retard_.vers(r[N_RETARD][i], pas_retard_), course = course_.vers(r[N_PROFONDEUR][i], pas_retard_);
            const double ecart = ecart_.vers(0.005 * r[N_STEREO][i], pas_ecart_);
            for (int c = 0; c < 2; c++) {
                const double p = x[i] - c * ecart;
                const double v = rattrape_[c].passer(forme == SINUS ? modulation::sinus_tour(fraction(p)) : onde(TRIANGLE, 0, p, ARRONDI), i == 0 && saute);
                const double vise = std::max(RETARD_MIN, (ici + course * (0.5 + 0.5 * v)) * par_ms_);
                const double avant = neuf_ ? vise : avant_[c], pente = (vise - avant) * inv;
                avant_[c] = vise;
                double* s = h[c] + i * facteur_;
                for (int j = 0; j < facteur_; j++) {
                    Poids w;
                    w.viser(*table_, avant + (j + 1) * pente);
                    const double lu = lignes_[c].lire(w);
                    lignes_[c].ecrire(s[j] + retour * lu);
                    s[j] = sortie * lu;
                }
            }
            neuf_ = false;
        }
        surech_->descendre(h[0], h[1], n, gauche, droite);
    }

private:
    static constexpr int N_VITESSE = ports::effet(reg::id::flanger_vitesse), N_PROFONDEUR = ports::effet(reg::id::flanger_profondeur),
                         N_RETARD = ports::effet(reg::id::flanger_retard), N_RETOUR = ports::effet(reg::id::flanger_retour),
                         N_STEREO = ports::effet(reg::id::flanger_stereo), N_COUPE_BAS = ports::effet(reg::id::flanger_coupe_bas),
                         N_FORME = ports::effet(reg::id::flanger_forme), N_SYNCHRO = ports::effet(reg::id::flanger_synchro),
                         N_DIVISION = ports::effet(reg::id::flanger_division);

    const TablePoids* table_ = nullptr;
    int facteur_ = 2, forme_ = -1;
    double par_ms_ = 96, pas_ = 0, pas_retard_ = 0, pas_ecart_ = 0;
    double avant_[2] = {};              // le retard de chaque côté, en échantillons de la ligne
    bool neuf_ = true;
    std::unique_ptr<Surech> surech_;
    LigneMobile lignes_[2];
    couleur::Coupe coupe_;
    Horloge horloge_;
    Pente retard_, course_, retour_, ecart_;
    Rattrapage rattrape_[2];
};

const fabrique::Inscription inscription(reg::code_module::flanger, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Flanger>(); });

}  // namespace

}  // namespace atelier::effets::mouvement
