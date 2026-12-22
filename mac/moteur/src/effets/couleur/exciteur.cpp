// TakoTakt Atelier : l'Exciteur. Il n'écrase rien : il ajoute au son des harmoniques qu'il n'avait pas, tirées de
// ses aigus (la brillance) et de ses graves (de quoi les entendre sur de petites enceintes), et de l'air.
//
// Les harmoniques viennent de polynômes de Tchebychev : T2(cos a) = cos 2a, T3(cos a) = cos 3a… Le son y entre
// ramené à une amplitude de 1 par son propre niveau, et en ressort au même niveau : la quantité s'entend pareil
// sur un son faible et sur un son fort. Un polynôme d'ordre 3 triple au plus la fréquence : à deux fois celle
// de la carte, rien ne peut se replier dans ce qu'on entend. Le mode d'emploi : LISEZMOI.md.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <memory>
#include <numbers>
#include <vector>

#include "effets/couleur/filtres.h"
#include "effets/couleur/surech_partage.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::couleur {

namespace {

constexpr double AIR_HZ = 9000;
constexpr double DOSE = 0.7;                // à 100 %, les harmoniques sont 3 dB sous ce qui les fait naître

// Le niveau d'un son, tel qu'il ne le dépasse jamais « avance » trames plus tard : la plus forte crête d'une
// fenêtre, puis une moyenne aussi longue que cette avance. La fenêtre couvre plusieurs périodes : sous un son
// tenu, le niveau ne bouge pas, et n'ajoute rien de lui-même.
class Niveau {
public:
    void preparer(double frequence, int avance, double fenetre_s, double relache_s) {
        tour_.assign(static_cast<std::size_t>(std::max(1, avance)), 0.0);
        fenetre_ = std::max(avance, static_cast<int>(fenetre_s * frequence));
        chute_ = std::exp(-1 / (relache_s * frequence));
        vider();
    }
    void vider() noexcept [[clang::nonblocking]] {
        std::fill(tour_.begin(), tour_.end(), 0.0);
        ici_ = avant_ = crete_ = somme_ = 0;
        ou_ = passees_ = 0;
        lache_ = false;
    }
    double passer(double x) noexcept [[clang::nonblocking]] {
        // Deux moitiés de fenêtre, l'une qui se remplit, l'autre finie.
        ici_ = std::max(ici_, x);
        const double fenetre = std::max(ici_, avant_);
        // Il monte aussitôt, mais ne redescend que si le son a baissé pour de bon (d'un dixième) : les crêtes d'un son
        // tenu tombent plus ou moins près d'une trame, et le feraient respirer.
        if (fenetre < 0.9 * crete_) lache_ = true;
        if (lache_) crete_ = purger(crete_ * chute_);
        if (fenetre >= crete_) {
            crete_ = purger(fenetre);
            lache_ = false;
        }
        if (++passees_ == fenetre_) {
            passees_ = 0;
            avant_ = ici_;
            ici_ = 0;
        }
        somme_ += crete_ - tour_[static_cast<std::size_t>(ou_)];
        tour_[static_cast<std::size_t>(ou_)] = crete_;
        if (++ou_ == static_cast<int>(tour_.size())) {
            // La somme est refaite à chaque tour : les arrondis ne s'y accumulent pas.
            ou_ = 0;
            somme_ = 0;
            for (const double v : tour_) somme_ += v;
        }
        return somme_ / static_cast<double>(tour_.size());
    }

private:
    std::vector<double> tour_;
    double ici_ = 0, avant_ = 0, crete_ = 0, somme_ = 0, chute_ = 0;
    int ou_ = 0, passees_ = 0, fenetre_ = 1;
    bool lache_ = false;
};

class Exciteur : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        surech_ = faire_surech(ctx.frequence, 2);
        const int avance = surech_->retard() / 2;
        ligne_.preparer(surech_->retard());
        ligne_bas_.preparer(avance);
        niveau_.preparer(ctx.frequence, avance, 0.060, 0.060);
        niveau_bas_.preparer(ctx.frequence, avance, 0.060, 0.120);
        coupure_.preparer(ctx.frequence);
        coupure_bas_.preparer(ctx.frequence);
        air_.preparer(ctx.frequence, AIR_HZ);
        pas_ = 1 / (FONDU_CHOIX_S * ctx.frequence);
        // Les harmoniques des graves sont prêtes avant celles des aigus : elles attendent le reste du chemin.
        ligne_bas_fin_.preparer(surech_->retard() - avance);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        surech_->vider();
        ligne_.vider();
        ligne_bas_.vider();
        ligne_bas_fin_.vider();
        niveau_.vider();
        niveau_bas_.vider();
        for (DeuxPoles* p : {&haut_, &haut_apres_, &bas_[0], &bas_[1], &bas_apres_}) *p = {};
        air_.vider();
        dose_ = -1;
        neuf_ = true;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const int choix = std::clamp(static_cast<int>(lot.r[N_HARMONIQUES][0]), 0, 2);
        const double veut_paires = choix != 1 ? 1 : 0, veut_impaires = choix != 0 ? 1 : 0;
        if (neuf_) {
            paires_ = veut_paires;
            impaires_ = veut_impaires;
        }
        neuf_ = false;
        double pg[LOT_MAX], pd[LOT_MAX], niveau[LOT_MAX], deux[LOT_MAX], trois[LOT_MAX];
        Paire ajout[LOT_MAX];
        for (int i = 0; i < n; i++) {
            paires_ = glisser(paires_, veut_paires, pas_);
            impaires_ = glisser(impaires_, veut_impaires, pas_);
            deux[i] = paires_;
            trois[i] = impaires_;
            const Paire x = paire(gauche[i], droite[i]);

            // Les aigus : ce qui est au-dessus de la fréquence réglée.
            const Paire h = haut_.passer(x, coupure_(lot.r[N_FREQUENCE][i]), std::numbers::sqrt2).haut;
            pg[i] = h[0];
            pd[i] = h[1];
            niveau[i] = niveau_.passer(std::max(std::fabs(h[0]), std::fabs(h[1])));

            // Les graves : rien n'y dépasse quelques centaines de hertz, leurs harmoniques tiennent à la
            // fréquence de la carte.
            const double g = coupure_bas_(lot.r[N_SOUS][i]);
            const Paire b = bas_[1].passer(bas_[0].passer(x, g, 1.8477590650225735).bas, g, 0.7653668647301796).bas;
            const double nb = niveau_bas_.passer(std::max(std::fabs(b[0]), std::fabs(b[1])));
            const Paire u = ligne_bas_.passer(b) * (1 / (nb + 1e-9)), q = u * u;
            const Paire t2 = 2 * q, t3 = u * (4 * q - 3), t4 = 8 * q * (q - 1), t5 = u * (q * (16 * q - 20) + 5);
            const Paire v = nb * (paires_ * (t2 + 0.5 * t4) + impaires_ * (t3 + 0.5 * t5));
            // Un filtre retire la composante continue de T2 et ce qui retomberait sous la bande.
            const Paire w = bas_apres_.passer(v, g, std::numbers::sqrt2).haut;
            ajout[i] = ligne_bas_fin_.passer((0.01 * DOSE * lot.r[N_GRAVES][i]) * w);
        }
        for (DeuxPoles* p : {&haut_, &bas_[0], &bas_[1], &bas_apres_}) p->purger_etats();

        // Les harmoniques des aigus, à deux fois la fréquence. Le son y arrive en retard sur son niveau : il ne le
        // dépasse pas.
        double hg[2 * LOT_MAX], hd[2 * LOT_MAX];
        surech_->monter(pg, pd, n, hg, hd);
        for (int i = 0; i < n; i++) {
            const double dose = niveau[i];
            if (dose_ < 0) dose_ = dose;
            for (int k = 0; k < 2; k++) {
                const double m = dose_ + 0.5 * (k + 1) * (dose - dose_);
                const Paire u = paire(hg[2 * i + k], hd[2 * i + k]) * (1 / (m + 1e-9)), q = u * u;
                const Paire y = m * (deux[i] * 2 * q + trois[i] * u * (4 * q - 3));
                hg[2 * i + k] = y[0];
                hd[2 * i + k] = y[1];
            }
            dose_ = dose;
        }
        surech_->descendre(hg, hd, n, pg, pd);

        for (int i = 0; i < n; i++) {
            const Paire h = haut_apres_.passer(paire(pg[i], pd[i]), coupure_(lot.r[N_FREQUENCE][i]), std::numbers::sqrt2).haut;
            const Paire y = ligne_.passer(paire(gauche[i], droite[i])) + (0.01 * DOSE * lot.r[N_QUANTITE][i]) * h + ajout[i];
            gauche[i] = y[0];
            droite[i] = y[1];
        }
        haut_apres_.purger_etats();
        air_.traiter(lot.r[N_AIR], 1, gauche, droite, n);
        sortie_.traiter(lot.r[N_SORTIE], gauche, droite, n);
    }

    int retard() const noexcept [[clang::nonblocking]] override { return surech_->retard(); }

private:
    static constexpr int N_FREQUENCE = ports::effet(reg::id::exciteur_frequence), N_QUANTITE = ports::effet(reg::id::exciteur_quantite),
                         N_HARMONIQUES = ports::effet(reg::id::exciteur_harmoniques), N_GRAVES = ports::effet(reg::id::exciteur_graves),
                         N_SOUS = ports::effet(reg::id::exciteur_sous), N_AIR = ports::effet(reg::id::exciteur_air),
                         N_SORTIE = ports::effet(reg::id::exciteur_sortie);

    std::unique_ptr<Surech> surech_;
    Ligne ligne_, ligne_bas_, ligne_bas_fin_;
    Niveau niveau_, niveau_bas_;
    Coupure coupure_, coupure_bas_;
    DeuxPoles haut_, haut_apres_, bas_[2], bas_apres_;
    Plateau air_;
    Sortie sortie_;
    double pas_ = 0, paires_ = 1, impaires_ = 0, dose_ = -1;
    bool neuf_ = true;
};

const fabrique::Inscription inscription(reg::code_module::exciteur, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Exciteur>(); });

}  // namespace

}  // namespace atelier::effets::couleur
