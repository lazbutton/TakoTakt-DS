// TakoTakt Atelier : l'Égaliseur. Quatre bandes (cloche, plateaux, coupes) et un coupe-bas, dont la courbe est
// celle qu'on dessine : la théorie à 0,1 dB près jusqu'à 20 kHz (bandes.h). Le mode d'emploi : LISEZMOI.md.
#include <algorithm>
#include <cmath>
#include <iterator>
#include <memory>

#include "effets/couleur/bandes.h"
#include "effets/couleur/filtres.h"
#include "effets/couleur/surech_partage.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::couleur {

namespace {

constexpr int BANDES = 4;
constexpr int FACTEUR_MAX_EQ = 4;
constexpr double COUPE_BAS_MIN = 20;

// Un filtre et ses réglages qui glissent.
class Bande {
public:
    void vider() noexcept [[clang::nonblocking]] {
        f_ = {};
        neuve_ = true;
        reste_ = 0;
    }
    // Où elle va d'ici la fin du lot. « saute » : un choix vient de changer, elle prend 10 ms pour y aller.
    void viser(const FiltreBande& cible, bool saute, int fondu) noexcept [[clang::nonblocking]] {
        cible_ = cible;
        if (saute && !neuve_) reste_ = fondu;
        bouge_ = true;
        if (neuve_) {
            courant_ = cible;
            bouge_ = false;
        }
        neuve_ = false;
    }
    void passer(Paire* x, int nh, int n) noexcept [[clang::nonblocking]] {
        if (!bouge_) {
            const FiltreBande c = courant_;
            if (c.bas == 1 && c.haut == 1 && c.bande == c.k) return;      // plate : le son passe tel quel
            for (int i = 0; i < nh; i++) x[i] = un(x[i], c);
        } else {
            const double part = reste_ > n ? static_cast<double>(n) / reste_ : 1;
            reste_ = std::max(0, reste_ - n);
            FiltreBande c = courant_;
            const double pas = part / nh;
            const FiltreBande d{(cible_.g - c.g) * pas, (cible_.k - c.k) * pas, (cible_.bas - c.bas) * pas, (cible_.bande - c.bande) * pas, (cible_.haut - c.haut) * pas};
            for (int i = 0; i < nh; i++) {
                c.g += d.g;
                c.k += d.k;
                c.bas += d.bas;
                c.bande += d.bande;
                c.haut += d.haut;
                x[i] = un(x[i], c);
            }
            courant_ = c;
            if (reste_ == 0) {
                courant_ = cible_;
                bouge_ = false;
            }
        }
        f_.purger_etats();
    }

private:
    Paire un(Paire x, const FiltreBande& c) noexcept [[clang::nonblocking]] {
        const DeuxPoles::Sorties s = f_.passer(x, c.g, c.k);
        // Écrit autour du son d'entrée : une bande presque plate n'y ajoute presque rien.
        return x + (c.bas - 1) * s.bas + (c.bande - c.k) * s.bande + (c.haut - 1) * s.haut;
    }
    DeuxPoles f_;
    FiltreBande courant_, cible_;
    int reste_ = 0;
    bool bouge_ = false, neuve_ = true;
};

class Egaliseur : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        facteur_ = ctx.frequence < 60000 ? 4 : (ctx.frequence < 120000 ? 2 : 1);
        surech_ = faire_surech(ctx.frequence, facteur_);
        haute_ = ctx.frequence * facteur_;
        fondu_ = static_cast<int>(FONDU_CHOIX_S * ctx.frequence);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        surech_->vider();
        for (Bande& b : bandes_) b.vider();
        for (auto& v : vus_) std::fill(std::begin(v), std::end(v), -1e9);
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n, fin = n - 1, nh = n * facteur_;
        for (int b = 0; b < BANDES; b++) {
            const double* const* r = lot.r + PREMIER + b * PAR_BANDE;
            const double v[4] = {r[0][0], r[1][fin], r[2][fin], r[3][fin]};
            if (std::equal(v, v + 4, vus_[b])) continue;
            const bool saute = v[0] != vus_[b][0];
            std::copy_n(v, 4, vus_[b]);
            const auto sorte = static_cast<SorteBande>(std::clamp(static_cast<int>(v[0]), 0, 4));
            const bool coupe = sorte == SorteBande::coupe_bas || sorte == SorteBande::coupe_haut;
            FiltreBande f = concevoir(sorte, v[1], v[2], v[3], haute_);
            if (!coupe && v[2] == 0) plate(f);
            bandes_[b].viser(f, saute, fondu_);
        }
        const double hz = lot.r[N_COUPE_BAS][fin];
        if (hz != vus_[BANDES][0]) {
            // Au bout de sa course, il se retire.
            const bool ouvert = hz <= COUPE_BAS_MIN, l_etait = vus_[BANDES][0] <= COUPE_BAS_MIN;
            vus_[BANDES][0] = hz;
            FiltreBande f = concevoir(SorteBande::coupe_bas, hz, 0, 1, haute_);
            if (ouvert) plate(f);
            bandes_[BANDES].viser(f, ouvert != l_etait, fondu_);
        }

        double hg[LOT_MAX * FACTEUR_MAX_EQ], hd[LOT_MAX * FACTEUR_MAX_EQ];
        Paire x[LOT_MAX * FACTEUR_MAX_EQ];
        surech_->monter(gauche, droite, n, hg, hd);
        for (int i = 0; i < nh; i++) x[i] = paire(hg[i], hd[i]);
        for (Bande& b : bandes_) b.passer(x, nh, n);
        for (int i = 0; i < nh; i++) {
            hg[i] = x[i][0];
            hd[i] = x[i][1];
        }
        surech_->descendre(hg, hd, n, gauche, droite);
        sortie_.traiter(lot.r[N_SORTIE], gauche, droite, n);
    }

    int retard() const noexcept [[clang::nonblocking]] override { return surech_->retard(); }

private:
    static constexpr int PREMIER = ports::effet(reg::id::egaliseur_bande1_type), PAR_BANDE = 4,
                         N_COUPE_BAS = ports::effet(reg::id::egaliseur_coupe_bas), N_SORTIE = ports::effet(reg::id::egaliseur_sortie);
    static_assert(ports::effet(reg::id::egaliseur_bande4_type) == PREMIER + 3 * PAR_BANDE && ports::effet(reg::id::egaliseur_bande1_frequence) == PREMIER + 1 &&
                  ports::effet(reg::id::egaliseur_bande1_gain) == PREMIER + 2 && ports::effet(reg::id::egaliseur_bande1_largeur) == PREMIER + 3);

    static void plate(FiltreBande& f) noexcept [[clang::nonblocking]] {
        f.bas = f.haut = 1;
        f.bande = f.k;
    }

    std::unique_ptr<Surech> surech_;
    int facteur_ = 4, fondu_ = 480;
    double haute_ = 192000;
    Bande bandes_[BANDES + 1];
    double vus_[BANDES + 1][4] = {};
    Sortie sortie_;
};

const fabrique::Inscription inscription(reg::code_module::egaliseur, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Egaliseur>(); });

}  // namespace

}  // namespace atelier::effets::couleur
