// TakoTakt Atelier : le Chorus. Deux à quatre copies du son, dont le retard va et vient, réparties dans le cycle
// et de gauche à droite. Le mode d'emploi : LISEZMOI.md.
//
// Une voix lit les deux côtés au même instant, et penche de l'un à l'autre : ramené en mono, le son garde
// toutes ses voix. Ce qui revient dans la ligne est la moyenne des voix.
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

constexpr int VOIX_MAX = 4;
constexpr double RETARD_MAX_MS = 40, COURSE_MAX_MS = 5, RETARD_MIN_MS = 0.1;
constexpr double RETOUR_MAX = 0.96;
constexpr double VITESSE_RETARD = 0.5;      // un bouton déplace le retard d'une demi-milliseconde par milliseconde, au plus
constexpr double REJOINT_S = 0.08;          // le mouvement rejoint sa place quand la lecture saute
constexpr double FONDU_VOIX_S = 0.03;

class Chorus : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        table_ = &table_poids();
        facteur_ = facteur_ligne(ctx.frequence);
        surech_ = couleur::faire_surech(ctx.frequence, facteur_);
        par_ms_ = 0.001 * ctx.frequence * facteur_;
        pas_retard_ = VITESSE_RETARD * 1000 / ctx.frequence;
        pas_ = pas_de(ctx.frequence);
        pas_voix_ = 1 / (FONDU_VOIX_S * ctx.frequence);
        for (LigneMobile& l : lignes_) l.preparer((RETARD_MAX_MS + COURSE_MAX_MS) * par_ms_);
        coupe_.preparer(ctx.frequence, couleur::Coupe::Sens::bas, 20);
        horloge_.preparer(ctx.frequence);
        for (Voix& v : voix_) v.rattrape.preparer(REJOINT_S * ctx.frequence);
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
        for (Voix& v : voix_) {
            v.rattrape.vider();
            v.part = v.g = v.d = 0;
        }
        nombre_ = 0;
        neuf_ = true;
    }

    int retard() const noexcept [[clang::nonblocking]] override { return surech_->retard(); }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const double* const* r = lot.r;
        coupe_.traiter(r[N_COUPE_BAS], gauche, droite, n);
        double hg[LOT_MAX * FACTEUR_LIGNE_MAX], hd[LOT_MAX * FACTEUR_LIGNE_MAX], x[LOT_MAX];
        surech_->monter(gauche, droite, n, hg, hd);
        const bool saute = horloge_.avancer(lot, N_VITESSE, N_SYNCHRO, N_DIVISION, x);
        const int nombre = std::clamp(static_cast<int>(std::lround(r[N_VOIX][0])), 1, VOIX_MAX);
        const bool autre = nombre != nombre_;
        nombre_ = nombre;
        const double inv = 1.0 / facteur_;

        for (int i = 0; i < n; i++) {
            const double stereo = 0.01 * r[N_STEREO][i], retour = RETOUR_MAX * retour_.vers(0.01 * r[N_RETOUR][i], pas_);
            if (stereo != stereo_ || (autre && i == 0)) ranger(stereo);
            const double ici = retard_.vers(r[N_RETARD][i], pas_retard_), course = course_.vers(r[N_PROFONDEUR][i], pas_retard_);
            const double sortie = std::sqrt(1 - retour * retour);

            int jouent[VOIX_MAX], nb = 0;
            for (int k = 0; k < VOIX_MAX; k++) {
                Voix& v = voix_[k];
                const bool nait = v.part <= 0 && v.g <= 0 && v.d <= 0;
                if (nait && v.vers_part <= 0) continue;
                v.part = neuf_ ? v.vers_part : couleur::glisser(v.part, v.vers_part, pas_voix_);
                v.g = neuf_ ? v.vers_g : couleur::glisser(v.g, v.vers_g, pas_voix_);
                v.d = neuf_ ? v.vers_d : couleur::glisser(v.d, v.vers_d, pas_voix_);
                if (nait) v.rattrape.vider();
                const double lfo = v.rattrape.passer(modulation::sinus_tour(fraction(x[i] + v.phase)), i == 0 && (saute || autre));
                const double vise = std::max(RETARD_MIN, std::max(RETARD_MIN_MS, ici + course * (0.5 + 0.5 * lfo)) * par_ms_);
                v.avant = nait ? vise : v.vise;
                v.vise = vise;
                jouent[nb++] = k;
            }
            neuf_ = false;

            for (int j = 0; j < facteur_; j++) {
                const int m = i * facteur_ + j;
                const double t = (j + 1) * inv;
                double sg = 0, sd = 0, rg = 0, rd = 0;
                for (int q = 0; q < nb; q++) {
                    const Voix& v = voix_[jouent[q]];
                    Poids w;
                    w.viser(*table_, v.avant + t * (v.vise - v.avant));
                    const double a = lignes_[0].lire(w), b = lignes_[1].lire(w);
                    sg += v.g * a;
                    sd += v.d * b;
                    rg += v.part * a;
                    rd += v.part * b;
                }
                lignes_[0].ecrire(hg[m] + retour * rg);
                lignes_[1].ecrire(hd[m] + retour * rd);
                hg[m] = sortie * sg;
                hd[m] = sortie * sd;
            }
        }
        surech_->descendre(hg, hd, n, gauche, droite);
    }

private:
    static constexpr int N_VOIX = ports::effet(reg::id::chorus_voix), N_VITESSE = ports::effet(reg::id::chorus_vitesse),
                         N_PROFONDEUR = ports::effet(reg::id::chorus_profondeur), N_RETARD = ports::effet(reg::id::chorus_retard),
                         N_RETOUR = ports::effet(reg::id::chorus_retour), N_STEREO = ports::effet(reg::id::chorus_stereo),
                         N_COUPE_BAS = ports::effet(reg::id::chorus_coupe_bas), N_SYNCHRO = ports::effet(reg::id::chorus_synchro),
                         N_DIVISION = ports::effet(reg::id::chorus_division);

    struct Voix {
        double phase = 0;                           // sa place dans le cycle
        double part = 0, vers_part = 0;             // ce qu'elle rend à la ligne
        double g = 0, d = 0, vers_g = 0, vers_d = 0;
        double avant = 0, vise = 0;                 // son retard, en échantillons de la ligne
        Rattrapage rattrape;
    };

    // La place de chaque voix : dans le cycle, et de gauche à droite. À elles toutes, elles ont la puissance du
    // son d'entrée de chaque côté.
    void ranger(double stereo) noexcept [[clang::nonblocking]] {
        stereo_ = stereo;
        for (int k = 0; k < VOIX_MAX; k++) {
            Voix& v = voix_[k];
            const bool joue = k < nombre_;
            v.vers_part = joue ? 1.0 / nombre_ : 0;
            if (joue) v.phase = static_cast<double>(k) / nombre_;
            const double pano = joue && nombre_ > 1 ? stereo * (2.0 * k / (nombre_ - 1) - 1) : 0;
            v.vers_g = joue ? std::sqrt((1 - pano) / nombre_) : 0;
            v.vers_d = joue ? std::sqrt((1 + pano) / nombre_) : 0;
        }
    }

    const TablePoids* table_ = nullptr;
    int facteur_ = 2, nombre_ = 0;
    double par_ms_ = 96, pas_ = 0, pas_retard_ = 0, pas_voix_ = 0, stereo_ = -1;
    bool neuf_ = true;
    std::unique_ptr<Surech> surech_;
    LigneMobile lignes_[2];
    couleur::Coupe coupe_;
    Horloge horloge_;
    Pente retard_, course_, retour_;
    Voix voix_[VOIX_MAX];
};

const fabrique::Inscription inscription(reg::code_module::chorus, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Chorus>(); });

}  // namespace

}  // namespace atelier::effets::mouvement
