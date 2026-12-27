// TakoTakt Atelier : le Pli. Au lieu de s'arrêter au plafond, le son se replie vers le bas, puis vers le haut…
// autant de fois qu'il y a d'étages. Le mode d'emploi : LISEZMOI.md.
#include <algorithm>
#include <memory>

#include "effets/couleur/courbes.h"
#include "effets/couleur/filtres.h"
#include "effets/couleur/formeur.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::couleur {

namespace {

constexpr double AIGUS_HZ = 3000;

class Pli : public Effet {
public:
    Pli() {
        for (int e = 0; e < courbes::ETAGES; e++)
            for (int c = 0; c < 3; c++) formes_[e][c] = &courbes::pli(e + 1, c);
    }

    void preparer(const Contexte& ctx) override {
        formeur_.preparer(ctx);
        continu_.preparer(ctx.frequence);
        aigus_.preparer(ctx.frequence, AIGUS_HZ);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        formeur_.vider();
        continu_.vider();
        aigus_.vider();
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        double gain[LOT_MAX], biais[LOT_MAX], haut[LOT_MAX], bas[LOT_MAX];
        for (int i = 0; i < n; i++) {
            gain[i] = gain_(lot.r[N_GAIN][i]);
            // À 100 %, le son part d'un sommet du sinus : il se plie dès qu'il bouge.
            biais[i] = 0.01 * (PI / 2) * lot.r[N_BIAIS][i];
            const double s = 0.01 * lot.r[N_SYMETRIE][i];
            haut[i] = std::max(0.0, s);
            bas[i] = std::max(0.0, -s);
        }
        const int etages = std::clamp(static_cast<int>(lot.r[N_ETAGES][0]), 1, courbes::ETAGES) - 1;
        CheminForme::Recette recette;
        recette.qualite = std::clamp(static_cast<int>(lot.r[N_QUALITE][0]), 0, 3);
        for (int c = 0; c < 3; c++) recette.formes[c] = formes_[etages][c];
        recette.fin = true;
        CheminForme::Entrees e;
        e.gauche = gauche;
        e.droite = droite;
        e.gain = gain;
        e.biais = biais;
        e.poids[0] = haut;
        e.poids[1] = bas;
        formeur_.traiter(recette, e, n, gauche, droite);
        continu_.traiter(gauche, droite, n);
        aigus_.traiter(lot.r[N_AIGUS], 1, gauche, droite, n);
        sortie_.traiter(lot.r[N_SORTIE], gauche, droite, n);
    }

    int retard() const noexcept [[clang::nonblocking]] override { return formeur_.chemin().retard(); }

private:
    static constexpr int N_GAIN = ports::effet(reg::id::pli_gain), N_ETAGES = ports::effet(reg::id::pli_etages),
                         N_SYMETRIE = ports::effet(reg::id::pli_symetrie), N_BIAIS = ports::effet(reg::id::pli_biais),
                         N_AIGUS = ports::effet(reg::id::pli_aigus), N_SORTIE = ports::effet(reg::id::pli_sortie),
                         N_QUALITE = ports::effet(reg::id::pli_qualite);

    const Forme* formes_[courbes::ETAGES][3] = {};
    Formeur formeur_;
    SansContinu continu_;
    Plateau aigus_;
    Gain gain_;
    Sortie sortie_;
};

const fabrique::Inscription inscription(reg::code_module::pli, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Pli>(); });

}  // namespace

}  // namespace atelier::effets::couleur
