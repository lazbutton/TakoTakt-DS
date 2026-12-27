// TakoTakt Atelier : la Largeur. Le son est pris en deux parts : le milieu (ce que les deux côtés ont en
// commun, la somme) et le côté (ce qui les distingue, la différence). Tout se fait sur le côté ; le milieu
// n'est touché que par le pivot, qui le déplace sans rien lui ôter. Écouté en mono, le son est donc celui
// d'avant, quels que soient les réglages. Le mode d'emploi et les mesures : LISEZMOI.md.
//
//   - largeur : le volume du côté, de 0 (mono) à 200 % ;
//   - décalage : un côté fabriqué avec le milieu retardé, pour élargir un son mono. À gauche il s'ajoute, à
//     droite il se retranche : en mono il s'annule exactement ;
//   - phase : le côté tourne par rapport au milieu (à 180°, gauche et droite s'échangent) ;
//   - graves : sous une fréquence, plus de côté (les graves au centre) ;
//   - pivot : le milieu va vers un côté, et l'autre en perd autant.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <memory>

#include "effets/couleur/filtres.h"
#include "effets/espace/lecture.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::espace {

namespace {

constexpr double DECALAGE_MAX_S = 0.030;
constexpr double DECALAGE_PLEIN_MS = 1;     // en dessous, le côté fabriqué arrive peu à peu : rien à 0 ms
constexpr double RETARD_MIN = 9;            // trames : de quoi lire finement juste derrière l'écriture

// Deux chaînes de passe-tout dont les sorties sont à 90° l'une de l'autre (à 1° près de 0,002 à 0,498 fois
// la fréquence : de 96 Hz à 23,9 kHz à 48 kHz). Les coefficients sont ceux d'Olli Niemitalo (domaine public).
class Quadrature {
public:
    void vider() noexcept [[clang::nonblocking]] {
        for (auto& c : e_)
            for (Etage& e : c) e = {};
        avant_ = {};
    }
    // Les deux côtés d'une Paire sont deux signaux à part (ici : le milieu et le côté).
    struct Sorties {
        Paire droit, tourne;       // le même son, et le même à 90°
    };
    Sorties passer(Paire x) noexcept [[clang::nonblocking]] {
        Paire v[2] = {x, x};
        for (int c = 0; c < 2; c++)
            for (int k = 0; k < 4; k++) {
                Etage& e = e_[c][k];
                const Paire y = (A[c][k] * A[c][k]) * (v[c] + e.y2) - e.x2;
                e.x2 = e.x1;
                e.x1 = v[c];
                e.y2 = e.y1;
                e.y1 = y;
                v[c] = y;
            }
        // La première chaîne sort une trame plus tard.
        const Sorties s{avant_, v[1]};
        avant_ = v[0];
        return s;
    }
    void purger() noexcept [[clang::nonblocking]] {
        for (auto& c : e_)
            for (Etage& e : c) {
                couleur::purger(e.y1);
                couleur::purger(e.y2);
            }
    }

private:
    static constexpr double A[2][4] = {{0.6923878, 0.9360654322959, 0.9882295226860, 0.9987488452737},
                                       {0.4021921162426, 0.8561710882420, 0.9722909545651, 0.9952884791278}};
    struct Etage {
        Paire x1{}, x2{}, y1{}, y2{};
    };
    Etage e_[2][4];
    Paire avant_{};
};

class Largeur : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        f_ = ctx.frequence;
        noyaux_ = &Noyaux::communs();
        milieu_.preparer(static_cast<std::size_t>(DECALAGE_MAX_S * f_) + 16);
        graves_.preparer(f_, couleur::Coupe::Sens::bas, 1);
        pas_ = 1 / (couleur::FONDU_CHOIX_S * f_);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        milieu_.vider();
        graves_.vider();
        quadrature_.vider();
        retard_ = -1;
        part_ = 0;
        tourne_ = 0;
        phase_vue_ = -1;
        neuf_ = true;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const double* largeur = lot.r[N_LARGEUR];
        const double* pivot = lot.r[N_PIVOT];
        const double* decalage = lot.r[N_DECALAGE];
        const double* phase = lot.r[N_PHASE];
        double milieu[LOT_MAX], cote[LOT_MAX], rien[LOT_MAX], sous[LOT_MAX];
        for (int i = 0; i < n; i++) {
            milieu[i] = 0.5 * (gauche[i] + droite[i]);
            cote[i] = 0.5 * (gauche[i] - droite[i]);
        }

        // Le côté fabriqué : le milieu, un peu plus tard. Son retard ne bouge pas plus vite qu'une demi-trame
        // par trame : un décalage qu'on tourne glisse, sans claquer.
        if (neuf_) part_ = std::min(1.0, decalage[0] / DECALAGE_PLEIN_MS);
        for (int i = 0; i < n; i++) {
            milieu_.ecrire(milieu[i]);
            part_ = couleur::glisser(part_, std::min(1.0, decalage[i] / DECALAGE_PLEIN_MS), pas_);
            if (part_ <= 0) {
                retard_ = -1;
                continue;
            }
            const double veut = std::max(RETARD_MIN, 0.001 * decalage[i] * f_);
            const bool bouge = retard_ >= 0 && retard_ != veut;
            retard_ = retard_ < 0 ? veut : retard_ + std::clamp(veut - retard_, -0.5, 0.5);
            // La dernière écrite est à un de retard.
            const double entier = std::floor(retard_);
            cote[i] += part_ * (retard_ == entier ? milieu_.lire(static_cast<std::size_t>(entier) + 1)
                                                  : milieu_.lire(retard_ + 1, bouge ? noyaux_->pour(1.5, retard_) : noyaux_->plein()));
        }

        // La phase : le milieu et le côté passent par la même chaîne, le côté tourne. Elle arrive et s'en va
        // en 10 ms ; à 0°, rien n'est calculé et le son est celui d'entrée, au bit près.
        const bool veut_tourner = phase[0] > 0 || phase[n - 1] > 0;
        if (neuf_) tourne_ = veut_tourner ? 1 : 0;
        neuf_ = false;
        if (veut_tourner || tourne_ > 0) {
            if (tourne_ <= 0) quadrature_.vider();
            for (int i = 0; i < n; i++) {
                if (phase[i] != phase_vue_) {
                    phase_vue_ = phase[i];
                    cos_ = std::cos(couleur::PI * phase_vue_ / 180);
                    sin_ = std::sin(couleur::PI * phase_vue_ / 180);
                }
                tourne_ = couleur::glisser(tourne_, phase[i] > 0 ? 1 : 0, pas_);
                const Quadrature::Sorties q = quadrature_.passer(paire(milieu[i], cote[i]));
                milieu[i] += tourne_ * (q.droit[0] - milieu[i]);
                cote[i] += tourne_ * (cos_ * q.droit[1] + sin_ * q.tourne[1] - cote[i]);
            }
            quadrature_.purger();
        }

        // Les graves au centre : un coupe-bas sur le côté seul.
        const bool mono = lot.r[N_GRAVES][0] >= 0.5;
        for (int i = 0; i < n; i++) {
            sous[i] = mono ? lot.r[N_SOUS][i] : 0;
            rien[i] = 0;
        }
        graves_.traiter(sous, cote, rien, n);

        for (int i = 0; i < n; i++) {
            const double v = sortie_(lot.r[N_SORTIE][i]);
            const double c = 0.01 * largeur[i] * cote[i], p = 0.01 * pivot[i];
            gauche[i] = v * (milieu[i] * (1 - p) + c);
            droite[i] = v * (milieu[i] * (1 + p) - c);
        }
    }

private:
    static constexpr int N_LARGEUR = ports::effet(reg::id::largeur_largeur);
    static constexpr int N_PIVOT = ports::effet(reg::id::largeur_pivot);
    static constexpr int N_GRAVES = ports::effet(reg::id::largeur_graves);
    static constexpr int N_SOUS = ports::effet(reg::id::largeur_sous);
    static constexpr int N_DECALAGE = ports::effet(reg::id::largeur_decalage);
    static constexpr int N_PHASE = ports::effet(reg::id::largeur_phase);
    static constexpr int N_SORTIE = ports::effet(reg::id::largeur_sortie);

    double f_ = 48000;
    const Noyaux* noyaux_ = nullptr;
    Tampon<double> milieu_;
    couleur::Coupe graves_;
    couleur::Gain sortie_;
    Quadrature quadrature_;
    double retard_ = -1, part_ = 0, pas_ = 0, tourne_ = 0;
    double phase_vue_ = -1, cos_ = 1, sin_ = 0;
    bool neuf_ = true;
};

const fabrique::Inscription inscription(reg::code_module::largeur, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Largeur>(); });

}  // namespace

}  // namespace atelier::effets::espace
