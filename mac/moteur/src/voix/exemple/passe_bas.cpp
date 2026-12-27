// TakoTakt Atelier : un passe-bas à 12 dB par octave, l'exemple de filtres de l'ossature. S11 écrit les
// vrais dans voix/filtres/ et s'inscrit au rang VRAI.
//
// Sans retard dans sa boucle (ZDF, la forme « TPT » à variables d'état) : juste dans les aigus, stable
// quand la coupure bouge vite. Il ne lit que filtre1.coupure et filtre1.reso.
#include <algorithm>
#include <cmath>
#include <numbers>

#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::voix {

namespace {

class PasseBas : public Filtre {
public:
    PasseBas() : p_coupure_(ports::piste(reg::id::filtre1_coupure)), p_reso_(ports::piste(reg::id::filtre1_reso)) {}
    static constexpr double COURSE_MIN = 20, COURSE_MAX = 20000;       // la course de filtre1.coupure dans le registre

    void preparer(const Contexte&) override {
        e_[0] = e_[1] = {};
        g_ = k_ = 0;
        neuf_ = true;
    }

    void attaquer(const DebutNote& note) noexcept [[clang::nonblocking]] override {
        if (note.liee || note.reprise) return;
        e_[0] = e_[1] = {};
        neuf_ = true;
    }

    void rendre(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const double* coupure = lot.r[p_coupure_];
        const double* reso = lot.r[p_reso_];
        const int facteur = lot.ctx->facteur;
        for (int i = 0; i < lot.n; i++) {
            // Les coefficients une fois par trame (une tangente), menés en ligne droite entre deux trames.
            // La coupure menée par un fil peut sortir de sa course (S35 : un filtre de type DS la borne après
            // son enveloppe) ; celui-ci la ramène d'abord dans la sienne, 20 Hz à 20 kHz, comme la grille le faisait.
            const double f = std::min(std::clamp(coupure[i], COURSE_MIN, COURSE_MAX), 0.45 * lot.ctx->frequence_haute);
            const double g = std::tan(std::numbers::pi * f / lot.ctx->frequence_haute);
            // L'amortissement : de √2 (aucune bosse : la réponse la plus plate) à presque 0.
            const double k = std::numbers::sqrt2 * (1 - 0.99 * 0.01 * reso[i]);
            if (neuf_) {
                g_ = g;
                k_ = k;
                neuf_ = false;
            }
            const double dg = (g - g_) * lot.ctx->inv_facteur, dk = (k - k_) * lot.ctx->inv_facteur;
            for (int j = i * facteur; j < (i + 1) * facteur; j++) {
                g_ += dg;
                k_ += dk;
                const double a = 1 / (1 + g_ * (g_ + k_));
                gauche[j] = passer(e_[0], gauche[j], a);
                droite[j] = passer(e_[1], droite[j], a);
            }
            g_ = g;
            k_ = k;
        }
    }

private:
    struct Memoire {
        double bande = 0, bas = 0;
    };
    double passer(Memoire& m, double x, double a) noexcept [[clang::nonblocking]] {
        const double haut = (x - (g_ + k_) * m.bande - m.bas) * a;
        const double bande = g_ * haut + m.bande;
        const double bas = g_ * bande + m.bas;
        m.bande = g_ * haut + bande;
        m.bas = g_ * bande + bas;
        return bas;
    }

    int p_coupure_, p_reso_;
    Memoire e_[2];
    double g_ = 0, k_ = 0;
    bool neuf_ = true;
};

const fabrique::Inscription inscription(fabrique::EXEMPLE, +[]() -> std::unique_ptr<Filtre> { return std::make_unique<PasseBas>(); });

}  // namespace

}  // namespace atelier::voix
