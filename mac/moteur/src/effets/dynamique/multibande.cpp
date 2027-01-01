// TakoTakt Atelier : l'effet Multi, la compression multibande. Trois bandes, chacune baissée quand elle est forte et
// remontée quand elle est faible. Le mode d'emploi et les mesures : LISEZMOI.md.
//
// Deux chemins, parce qu'une seule coupure ne peut pas tout tenir :
//
//   - L'ÉCOUTE, ce que les trois détecteurs entendent : coupée franchement (24 dB par octave, et 36 sous les médiums,
//     où le kick est à une octave de la coupure). Un kick ne fait pas bouger les médiums.
//   - LE SON : les graves sont un passe-bas, les aigus un passe-haut, le milieu ce qui reste. La somme des trois est
//     le son d'entrée, exactement, sans le moindre retard. Chaque coupure s'écrit « le son, plus ce que la bande a de
//     plus que le milieu » (un plateau), et sa pente suit l'écart des deux gains. Avec des coupures fixes et des
//     bandes prises par simple différence, le son des bandes voisines fuit au milieu de la bande : les médiums baissés
//     de 10 dB entre deux bandes remontées de 8 finissaient à +2 dB vers 900 Hz. Ici, ils sont à −9,5.
//
// Trois bandes au même gain : les plateaux s'effacent, il ne reste que ce gain. À Depth 0, rien, au bit près.
#include <algorithm>
#include <cmath>
#include <memory>
#include <numbers>

#include "effets/couleur/filtres.h"
#include "effets/dynamique/compression.h"
#include "effets/dynamique/niveau.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::dynamique {

namespace {

using couleur::Coupure;
using couleur::DeuxPoles;
using couleur::Paire;

constexpr int BANDES = 3;
// On décide toutes les quatre trames (un douzième de milliseconde), et le son y va en ligne droite : ce qui coûte (les
// logarithmes, les puissances) se fait quatre fois moins. La plus courte attaque en dure 96.
constexpr int PAS = 4;
constexpr int UNE_SUR[BANDES] = {4, 2, 1};
constexpr double K = std::numbers::sqrt2;       // l'amortissement de Butterworth
constexpr double PLANCHER = 1e-9;               // −180 dB : au-dessous, c'est du silence
constexpr double RIEN_DB = 1e-9;
constexpr double GENOU_DB = 4;
constexpr double AU_PLUS_DB = 24;               // une bande ne bouge jamais davantage
// Ce qui est si faible n'est pas remonté : rien à −60 dB, tout à −48. Un silence reste un silence, et le souffle aussi.
constexpr double FOND_DB = -60, FOND_LARGE_DB = 12;

// Ce que fait chaque bande. Les seuils et les taux des graves et du milieu, et les temps du milieu, sont lus sur un
// réglage qu'on voit servir ; le reste est choisi : des graves plus lents à baisser, des aigus plus vifs et plus bas.
struct Loi {
    double faible_db, fort_db;      // remontée au-dessous, baissée au-dessus
    double taux;
    double attaque_ms, relache_ms;  // 63 % du chemin, en dB
};
constexpr Loi LOIS[BANDES] = {{-26, -24, 5.7, 27, 430}, {-29, -24, 6.5, 13, 430}, {-34, -29, 6.5, 8, 200}};

// De combien bouger une bande tenue à ce niveau, en dB : plus, elle monte ; moins, elle baisse.
double a_faire(const Loi& l, double niveau_db, double montee) noexcept [[clang::nonblocking]] {
    const double baisse = std::min(AU_PLUS_DB, reduction_tenue(niveau_db, l.fort_db, l.taux, GENOU_DB));
    if (niveau_db <= FOND_DB) return 0;
    const double la = std::min(1.0, (niveau_db - FOND_DB) / FOND_LARGE_DB);
    // La même courbe, retournée.
    const double remonte = std::min(AU_PLUS_DB, reduction_tenue(-niveau_db, -l.faible_db, l.taux, GENOU_DB));
    return montee * la * la * (3 - 2 * la) * remonte - baisse;
}

// Un filtre de deux pôles (couleur/filtres.h), sa division faite d'avance : cinq des sept ne bougent qu'avec SPLIT.
struct Coupe {
    double g = 0, a1 = 1, a2 = 0;
    void regler(double coupure) noexcept [[clang::nonblocking]] {
        g = coupure;
        a1 = 1 / (1 + g * (g + K));
        a2 = g * a1;
    }
};
struct Parts {
    Paire bas, bande;
};
Parts couper(DeuxPoles& f, Paire x, const Coupe& c) noexcept [[clang::nonblocking]] {
    const Paire bande = c.a1 * f.s1 + c.a2 * (x - f.s2), bas = f.s2 + c.g * bande;
    f.s1 = 2 * bande - f.s1;
    f.s2 = 2 * bas - f.s2;
    return {bas, bande};
}

class Multibande : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        par_ms_ = 0.001 * ctx.frequence;
        coupure1_.preparer(ctx.frequence);
        coupure2_.preparer(ctx.frequence);
        for (int b = 0; b < BANDES; b++) niveaux_[b].preparer(ctx.frequence / UNE_SUR[b]);
        temps_ = hz1_ = hz2_ = -1;
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        for (Niveau& n : niveaux_) n.vider();
        for (DeuxPoles* f : {&cote1_, &haut1_, &cote2_, &bas1_, &bas2_, &plateau1_, &plateau2_}) *f = {};
        for (int b = 0; b < BANDES; b++) fait_[b] = crete_[b] = 0;
        pente_ = {0, 0, 0};
        rang_ = 0;
        neuve_ = true;
        baisse_ = 0;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        const double *hz1 = lot.r[N_COUPE1], *hz2 = lot.r[N_COUPE2];
        Coupe ici1[LOT_MAX], ici2[LOT_MAX];
        Paire entendu[BANDES][LOT_MAX];
        for (int i = 0; i < n; i++) {
            if (hz1[i] != hz1_) ici1_.regler(coupure1_(hz1_ = hz1[i]));
            if (hz2[i] != hz2_) ici2_.regler(coupure2_(hz2_ = hz2[i]));
            ici1[i] = ici1_;
            ici2[i] = ici2_;
            // L'écoute. Le dernier coupe-bas de chaque bande est celui de son détecteur.
            const Paire x = couleur::paire(gauche[i], droite[i]);
            const Parts c1 = couper(cote1_, x, ici1_);
            Paire reste = x - K * c1.bande - c1.bas;
            const Parts encore = couper(haut1_, reste, ici1_);
            reste = reste - K * encore.bande - encore.bas;
            const Parts c2 = couper(cote2_, reste, ici2_);
            entendu[0][i] = couper(bas1_, c1.bas, ici1_).bas;
            entendu[1][i] = couper(bas2_, c2.bas, ici2_).bas;
            entendu[2][i] = reste - K * c2.bande - c2.bas;
        }
        // Les graves se lisent une trame sur quatre, le milieu une sur deux : plus haut, il ne leur reste rien à entendre.
        double niveau[BANDES][LOT_MAX] = {};
        for (int b = 0; b < BANDES; b++)
            for (int i = 0; i < n; i++) {
                if ((rang_ + i + 1) % UNE_SUR[b] != 0) continue;
                if (b > 0) niveaux_[b].ecoute(b == 1 ? hz1[i] : hz2[i]);
                niveau[b][i] = niveaux_[b].lire(entendu[b][i][0], entendu[b][i][1]);
            }

        // Le son.
        if (neuve_) ou_ = va_ = plateaux(lot, 0);
        neuve_ = false;
        for (int i = 0; i < n; i++) {
            for (int b = 0; b < BANDES; b++) crete_[b] = std::max(crete_[b], niveau[b][i]);
            if (++rang_ == PAS) {
                rang_ = 0;
                decider(lot, i);
                ou_ = va_;      // arrivé, exactement
                va_ = plateaux(lot, i);
                pente_ = {(va_.bas - ou_.bas) / PAS, (va_.haut - ou_.haut) / PAS, (va_.gain - ou_.gain) / PAS};
            }
            ou_.bas += pente_.bas;
            ou_.haut += pente_.haut;
            ou_.gain += pente_.gain;
            const double a1 = ou_.bas * ou_.bas, a2 = ou_.haut * ou_.haut;
            Coupe la;
            la.regler(ici1[i].g / ou_.bas);
            const Paire x = couleur::paire(gauche[i], droite[i]);
            const Parts p1 = couper(plateau1_, x, la);
            const Paire y = x + K * (a1 - 1) * p1.bande + (a1 * a1 - 1) * p1.bas;
            la.regler(ici2[i].g * ou_.haut);
            const Parts p2 = couper(plateau2_, y, la);
            const Paire z = ou_.gain * (a2 * a2 * y + K * (1 - a2) * a2 * p2.bande + (1 - a2 * a2) * p2.bas);
            gauche[i] = z[0];
            droite[i] = z[1];
        }
        for (DeuxPoles* f : {&cote1_, &haut1_, &cote2_, &bas1_, &bas2_, &plateau1_, &plateau2_}) f->purger_etats();
        baisse_ = std::max(0.0, -0.01 * lot.r[N_QUANTITE][n - 1] * std::min({fait_[0], fait_[1], fait_[2]}));
    }

    // La bande qui baisse le plus.
    double reduction_db() const noexcept [[clang::nonblocking]] override { return baisse_; }

private:
    static constexpr int N_QUANTITE = ports::effet(reg::id::multibande_quantite), N_GRAVES = ports::effet(reg::id::multibande_graves),
                         N_MEDIUM = ports::effet(reg::id::multibande_medium), N_AIGUS = ports::effet(reg::id::multibande_aigus),
                         N_TEMPS = ports::effet(reg::id::multibande_temps), N_COUPE1 = ports::effet(reg::id::multibande_coupe1),
                         N_COUPE2 = ports::effet(reg::id::multibande_coupe2), N_MONTEE = ports::effet(reg::id::multibande_montee),
                         N_SORTIE = ports::effet(reg::id::multibande_sortie);

    // Ce que le son reçoit : le gain du milieu, et la racine quatrième de ce que les graves et les aigus ont de plus que
    // lui (ce dont un plateau se sert). Sans écart, 1 exactement : le plateau s'efface.
    struct Plateaux {
        double bas = 1, haut = 1, gain = 1;
    };
    Plateaux plateaux(const Lot& lot, int i) const noexcept [[clang::nonblocking]] {
        const double dose = 0.01 * lot.r[N_QUANTITE][i], milieu = dose * fait_[1] + lot.r[N_MEDIUM][i];
        return {de_db(0.25 * (dose * fait_[0] + lot.r[N_GRAVES][i] - milieu)), de_db(0.25 * (dose * fait_[2] + lot.r[N_AIGUS][i] - milieu)),
                de_db(milieu + lot.r[N_SORTIE][i])};
    }

    // Ce que chaque bande a à faire, d'après le plus fort de ses quatre dernières trames, et où elle en est.
    void decider(const Lot& lot, int i) noexcept [[clang::nonblocking]] {
        if (const double temps = lot.r[N_TEMPS][i]; temps != temps_) {
            temps_ = temps;
            for (int b = 0; b < BANDES; b++) {
                part_attaque_[b] = part_par_trame(0.01 * temps * LOIS[b].attaque_ms, par_ms_ / PAS);
                part_relache_[b] = part_par_trame(0.01 * temps * LOIS[b].relache_ms, par_ms_ / PAS);
            }
        }
        for (int b = 0; b < BANDES; b++) {
            const double vise = a_faire(LOIS[b], vers_db(std::max(PLANCHER, crete_[b])), 0.01 * lot.r[N_MONTEE][i]);
            crete_[b] = 0;
            fait_[b] += (vise < fait_[b] ? part_attaque_[b] : part_relache_[b]) * (vise - fait_[b]);
            if (vise == 0 && std::fabs(fait_[b]) < RIEN_DB) fait_[b] = 0;
        }
    }

    Coupure coupure1_, coupure2_;
    Coupe ici1_, ici2_;
    double hz1_ = -1, hz2_ = -1;
    Niveau niveaux_[BANDES];
    DeuxPoles cote1_, haut1_, cote2_, bas1_, bas2_;     // l'écoute
    DeuxPoles plateau1_, plateau2_;             // le son
    double par_ms_ = 48, temps_ = -1;
    double part_attaque_[BANDES] = {}, part_relache_[BANDES] = {};
    double fait_[BANDES] = {};                  // où en est chaque bande, en dB, avant la dose
    double crete_[BANDES] = {};                 // le plus fort depuis la dernière décision
    Plateaux ou_, va_, pente_;                  // où en est le son, où il va, de combien par trame
    int rang_ = 0;                              // dans les quatre trames
    bool neuve_ = true;
    double baisse_ = 0;
};

const fabrique::Inscription inscription(reg::code_module::multibande,
                                        +[]() -> std::unique_ptr<Effet> { return std::make_unique<Multibande>(); });

}  // namespace

}  // namespace atelier::effets::dynamique
