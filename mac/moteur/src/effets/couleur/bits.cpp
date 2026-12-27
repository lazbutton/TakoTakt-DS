// TakoTakt Atelier : les Bits. Un convertisseur d'autrefois : moins de bits, moins d'échantillons par seconde,
// une horloge qui tremble. Le mode d'emploi : LISEZMOI.md.
//
// Les images d'un échantillonnage grossier (k fois sa fréquence, plus et moins le son) sont l'effet : elles
// sont calculées à leur place exacte, à des instants qui tombent entre les trames. Ce que la carte y
// ajouterait d'elle-même en les repliant à son tour, non : le son tenu se calcule à la fréquence haute, ses
// marches sans repliement (marches.h).
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <memory>

#include "effets/couleur/filtres.h"
#include "effets/couleur/forme.h"
#include "effets/couleur/marches.h"
#include "effets/couleur/relais.h"
#include "effets/couleur/surech_partage.h"
#include "noyau/modules.h"
#include "noyau/outils.h"
#include "noyau/ports.h"

namespace atelier::effets::couleur {

namespace {

constexpr double SANS_REDUIRE = 48000;      // au bout de sa course, la fréquence n'est plus réduite

class CheminBits {
public:
    struct Recette {
        bool reduit = false;
        bool operator==(const Recette&) const = default;
    };
    struct Entrees {
        const double* gauche = nullptr;
        const double* droite = nullptr;
        const double* pas = nullptr;            // la hauteur d'une marche
        const double* bruit = nullptr;          // celle du bruit de dispersion
        const double* frequence = nullptr;
        const double* gigue = nullptr;          // de 0 à 1 : la part d'une période
        std::uint64_t graine = 0;
    };

    void preparer(const Contexte& ctx) {
        facteur_ = ctx.frequence < 60000 ? 8 : 4;
        surech_ = faire_surech(ctx.frequence, facteur_);
        inv_haute_ = 1 / (ctx.frequence * facteur_);
        // L'interpolation (2), les marches (2), le filtre qui rend les aigus (2) : 6 échantillons hauts, comblés à 8.
        retard_ = surech_->retard() + 8 / facteur_;
        ligne_.preparer(retard_);
        prendre({});
    }
    int retard() const noexcept { return retard_; }
    int chauffe() const noexcept [[clang::nonblocking]] { return 2 * retard_ + 8; }

    void prendre(const Recette& r) noexcept [[clang::nonblocking]] {
        reduit_ = r.reduit;
        surech_->vider();
        ligne_.vider(retard_);
        for (Canal& c : canaux_) c = {};
        phase_ = ecart_ = 0;
        neuf_ = true;
    }

    void rendre(const Entrees& e, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        if (neuf_) {
            hasard_.semer(e.graine);
            neuf_ = false;
        }
        if (!reduit_) {
            // Chaque trame est un échantillon du convertisseur.
            for (int i = 0; i < n; i++) {
                const double g = arrondir(e.gauche[i], e.pas[i], e.bruit[i]), d = arrondir(e.droite[i], e.pas[i], e.bruit[i]);
                const Paire y = ligne_.passer(paire(g, d));
                gauche[i] = y[0];
                droite[i] = y[1];
            }
            return;
        }
        double x[2][HAUT_COULEUR + 5], y[2][HAUT_COULEUR + RESTE];
        surech_->monter(e.gauche, e.droite, n, x[0] + 5, x[1] + 5);
        for (int c = 0; c < 2; c++) {
            std::memcpy(x[c], canaux_[c].x, sizeof canaux_[c].x);
            std::memcpy(y[c], canaux_[c].y, sizeof canaux_[c].y);
        }
        const int nh = n * facteur_;
        for (int k = 0; k < nh; k++) {
            const int i = k / facteur_;
            const double pas = e.frequence[i] * inv_haute_;
            phase_ += pas;
            while (phase_ >= 1 + ecart_) {
                // Le convertisseur prend un échantillon, il y a t échantillon haut.
                const double t = std::clamp((phase_ - 1 - ecart_) / pas, 0.0, 1.0);
                phase_ -= 1;
                ecart_ = 0.5 * e.gigue[i] * hasard_.signe();
                double w[6];
                lagrange(1 - t, w);
                for (int c = 0; c < 2; c++) {
                    const double* p = x[c] + k;
                    const double v = arrondir(w[0] * p[0] + w[1] * p[1] + w[2] * p[2] + w[3] * p[3] + w[4] * p[4] + w[5] * p[5], e.pas[i], e.bruit[i]);
                    canaux_[c].marches.sauter(t, v - canaux_[c].tenu);
                    canaux_[c].tenu = v;
                }
            }
            for (int c = 0; c < 2; c++) {
                Canal& a = canaux_[c];
                y[c][RESTE + k] = a.avant[0] + a.marches.suivant();
                a.avant[0] = a.avant[1];
                a.avant[1] = a.tenu;
            }
        }
        double haut[2][HAUT_COULEUR];
        for (int c = 0; c < 2; c++) {
            std::memcpy(canaux_[c].x, x[c] + nh, sizeof canaux_[c].x);
            std::memcpy(canaux_[c].y, y[c] + nh, sizeof canaux_[c].y);
            const double* m = y[c] + RESTE - 2 - COMBLE;
            for (int k = 0; k < nh; k++) haut[c][k] = RENDU[0] * m[k] + RENDU[1] * (m[k - 1] + m[k + 1]) + RENDU[2] * (m[k - 2] + m[k + 2]);
        }
        surech_->descendre(haut[0], haut[1], n, gauche, droite);
    }

private:
    static constexpr int COMBLE = 2, RESTE = 4 + COMBLE;
    struct Canal {
        double x[5] = {}, y[RESTE] = {};
        double tenu = 0, avant[2] = {};
        Marches marches;
    };

    // Une valeur du convertisseur : la marche la plus proche, dans sa pleine échelle. Le silence reste le silence.
    double arrondir(double x, double pas, double bruit) noexcept [[clang::nonblocking]] {
        // Le bruit de dispersion : deux tirages, une loi en triangle.
        if (bruit > 0) x += bruit * (hasard_.unite() - hasard_.unite());
        return std::clamp(std::round(x / pas) * pas, -1.0, 1.0);
    }
    // Les poids des six points −2 à 3 pour lire à la place u, entre 0 et 1.
    static void lagrange(double u, double* w) noexcept [[clang::nonblocking]] {
        const double a = u + 2, b = u + 1, c = u, d = u - 1, e = u - 2, f = u - 3;
        const double abc = a * b * c, def = d * e * f;
        w[0] = b * c * def * (-1.0 / 120);
        w[1] = a * c * def * (1.0 / 24);
        w[2] = a * b * def * (-1.0 / 12);
        w[3] = abc * e * f * (1.0 / 12);
        w[4] = abc * d * f * (-1.0 / 24);
        w[5] = abc * d * e * (1.0 / 120);
    }

    std::unique_ptr<Surech> surech_;
    Ligne ligne_;
    int facteur_ = 8, retard_ = 0;
    double inv_haute_ = 0;
    bool reduit_ = false, neuf_ = true;
    double phase_ = 0, ecart_ = 0;          // où en est la période ; le décalage de la prochaine prise
    Canal canaux_[2];
    Hasard hasard_;
};

class Bits : public Effet {
public:
    void preparer(const Contexte& ctx) override {
        relais_.preparer(ctx);
        coupure_.preparer(ctx.frequence);
        frequence_ = ctx.frequence;
        pas_fondu_ = 1 / (FONDU_CHOIX_S * ctx.frequence);
        chute_ = std::exp(-1 / (0.1 * ctx.frequence));
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        relais_.vider();
        for (DeuxPoles& p : lisse_) p = {};
        niveau_ = lissage_ = 0;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        double pas[LOT_MAX], bruit[LOT_MAX], gigue[LOT_MAX];
        bool reduit = false;
        for (int i = 0; i < n; i++) {
            const double g = gain_(lot.r[N_GAIN][i]);
            gauche[i] *= g;
            droite[i] *= g;
            if (lot.r[N_BITS][i] != bits_) {
                bits_ = lot.r[N_BITS][i];
                pas_ = std::exp2(1 - bits_);
            }
            pas[i] = pas_;
            // Le bruit de dispersion s'éteint avec le son : il ne souffle pas dans les silences.
            niveau_ = std::max({std::fabs(gauche[i]), std::fabs(droite[i]), niveau_ * chute_});
            bruit[i] = 0.01 * lot.r[N_BRUIT][i] * pas_ * std::min(1.0, niveau_ * 1000);
            gigue[i] = 0.01 * lot.r[N_GIGUE][i];
            reduit = reduit || lot.r[N_FREQUENCE][i] < SANS_REDUIRE;
        }
        niveau_ = purger(niveau_);
        CheminBits::Recette recette;
        recette.reduit = reduit;
        CheminBits::Entrees e;
        e.gauche = gauche;
        e.droite = droite;
        e.pas = pas;
        e.bruit = bruit;
        e.frequence = lot.r[N_FREQUENCE];
        e.gigue = gigue;
        e.graine = graine_de(lot.ctx->graine, 0xB175, static_cast<std::uint64_t>(lot.tranche));
        relais_.traiter(recette, e, n, gauche, droite);
        lisser(lot, gauche, droite);
        sortie_.traiter(lot.r[N_SORTIE], gauche, droite, n);
    }

    int retard() const noexcept [[clang::nonblocking]] override { return relais_.chemin().retard(); }

private:
    // Le filtre de sortie du convertisseur, qui arrondit les marches : 24 dB par octave, de très haut
    // jusqu'à un peu moins de la moitié de la fréquence d'échantillonnage.
    void lisser(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
        const double* p = lot.r[N_LISSAGE];
        if (lissage_ <= 0 && p[0] <= 0 && p[lot.n - 1] <= 0) {
            for (DeuxPoles& f : lisse_) f = {};
            return;
        }
        for (int i = 0; i < lot.n; i++) {
            lissage_ = glisser(lissage_, p[i] > 0 ? 1 : 0, pas_fondu_);
            if (p[i] != part_vue_) {
                part_vue_ = p[i];
                ouverture_ = 0.45 * std::exp2(4 * (1 - 0.01 * part_vue_));
            }
            const double g = coupure_(std::clamp(lot.r[N_FREQUENCE][i] * ouverture_, 20.0, 0.45 * frequence_));
            const Paire x = paire(gauche[i], droite[i]);
            const Paire y = lisse_[1].passer(lisse_[0].passer(x, g, 1.8477590650225735).bas, g, 0.7653668647301796).bas;
            const Paire z = x + lissage_ * (y - x);
            gauche[i] = z[0];
            droite[i] = z[1];
        }
        for (DeuxPoles& f : lisse_) f.purger_etats();
    }

    static constexpr int N_BITS = ports::effet(reg::id::bits_bits), N_FREQUENCE = ports::effet(reg::id::bits_frequence),
                         N_GIGUE = ports::effet(reg::id::bits_gigue), N_LISSAGE = ports::effet(reg::id::bits_lissage),
                         N_BRUIT = ports::effet(reg::id::bits_tremblement), N_GAIN = ports::effet(reg::id::bits_gain),
                         N_SORTIE = ports::effet(reg::id::bits_sortie);

    Relais<CheminBits> relais_;
    Gain gain_;
    Sortie sortie_;
    double frequence_ = 48000, bits_ = 1e9, pas_ = 0, niveau_ = 0, chute_ = 0, pas_fondu_ = 0;
    double lissage_ = 0, part_vue_ = -1, ouverture_ = 1;
    DeuxPoles lisse_[2];
    Coupure coupure_;
};

const fabrique::Inscription inscription(reg::code_module::bits, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Bits>(); });

}  // namespace

}  // namespace atelier::effets::couleur
