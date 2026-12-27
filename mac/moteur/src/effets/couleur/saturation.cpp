// TakoTakt Atelier : la Saturation. Quatre genres (Lampe, Bande, Diode, Dure), un biais pour les harmoniques
// paires, des graves gardés propres, un plateau dans les aigus. Le mode d'emploi : LISEZMOI.md.
#include <algorithm>
#include <memory>
#include <numbers>

#include "effets/couleur/courbes.h"
#include "effets/couleur/filtres.h"
#include "effets/couleur/formeur.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::couleur {

namespace {

enum Genre { LAMPE, BANDE, DIODE, DURE };
constexpr double BIAIS_MAX = 0.9;           // à 100 %, le son se promène autour de là sur la courbe
constexpr double AIGUS_HZ = 3000;

class Saturation : public Effet {
public:
    Saturation() {
        for (int g = 0; g < courbes::GENRES; g++) formes_[g] = &courbes::saturation(g);
    }

    void preparer(const Contexte& ctx) override {
        formeur_.preparer(ctx);
        graves_.preparer(formeur_.chemin().retard());
        coupure_.preparer(ctx.frequence);
        pas_ = 1 / (FONDU_CHOIX_S * ctx.frequence);
        continu_.preparer(ctx.frequence);
        aigus_.preparer(ctx.frequence, AIGUS_HZ);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        formeur_.vider();
        graves_.vider();
        separe_ = {};
        continu_.vider();
        aigus_.vider();
        neuf_ = true;
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        // Les graves passent à côté de la forme : ce qui en est retiré ici est ajouté après, à l'identique.
        const double* hz = lot.r[N_GRAVES];
        if (neuf_) present_ = hz[0] > GRAVES_MIN ? 1 : 0;
        neuf_ = false;
        double bas_g[LOT_MAX], bas_d[LOT_MAX], gain[LOT_MAX], biais[LOT_MAX];
        for (int i = 0; i < n; i++) {
            present_ = glisser(present_, hz[i] > GRAVES_MIN ? 1 : 0, pas_);
            Paire bas{};
            if (present_ > 0) {
                // Le reste est coupé à 12 dB par octave, et c'est le complément qui passe à côté : les graves
                // n'atteignent pas la forme, et la somme des deux est le son d'entrée.
                const Paire x = paire(gauche[i], droite[i]);
                bas = present_ * (x - separe_.passer(x, coupure_(hz[i]), std::numbers::sqrt2).haut);
            }
            gauche[i] -= bas[0];
            droite[i] -= bas[1];
            bas_g[i] = bas[0];
            bas_d[i] = bas[1];
            gain[i] = gain_(lot.r[N_GAIN][i]);
            biais[i] = 0.01 * BIAIS_MAX * lot.r[N_BIAIS][i];
        }
        separe_.purger_etats();

        const int genre = std::clamp(static_cast<int>(lot.r[N_GENRE][0]), 0, courbes::GENRES - 1);
        CheminForme::Recette recette;
        recette.qualite = std::clamp(static_cast<int>(lot.r[N_QUALITE][0]), 0, 3);
        recette.formes[0] = formes_[genre];
        recette.accent = genre == BANDE;
        CheminForme::Entrees e;
        e.gauche = gauche;
        e.droite = droite;
        e.gain = gain;
        e.biais = biais;
        formeur_.traiter(recette, e, n, gauche, droite);
        continu_.traiter(gauche, droite, n);

        graves_.passer(bas_g, bas_d, n);
        for (int i = 0; i < n; i++) {
            gauche[i] += bas_g[i];
            droite[i] += bas_d[i];
        }
        aigus_.traiter(lot.r[N_AIGUS], 1, gauche, droite, n);
        sortie_.traiter(lot.r[N_SORTIE], gauche, droite, n);
    }

    int retard() const noexcept [[clang::nonblocking]] override { return formeur_.chemin().retard(); }

private:
    static constexpr int N_GENRE = ports::effet(reg::id::saturation_genre), N_GAIN = ports::effet(reg::id::saturation_gain),
                         N_BIAIS = ports::effet(reg::id::saturation_biais), N_SORTIE = ports::effet(reg::id::saturation_sortie),
                         N_GRAVES = ports::effet(reg::id::saturation_graves), N_AIGUS = ports::effet(reg::id::saturation_aigus),
                         N_QUALITE = ports::effet(reg::id::saturation_qualite);
    static constexpr double GRAVES_MIN = 20;

    const Forme* formes_[courbes::GENRES] = {};
    Formeur formeur_;
    DeuxPoles separe_;
    Coupure coupure_;
    Ligne graves_;
    SansContinu continu_;
    Plateau aigus_;
    Gain gain_;
    Sortie sortie_;
    double present_ = 0, pas_ = 0;
    bool neuf_ = true;
};

const fabrique::Inscription inscription(reg::code_module::saturation, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Saturation>(); });

}  // namespace

}  // namespace atelier::effets::couleur
