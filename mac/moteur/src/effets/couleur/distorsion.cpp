// TakoTakt Atelier : la Distorsion. Jusqu'à +48 dB dans une courbe qui s'arrête net : Douce, Dure, Fuzz (le bas
// s'arrête bien avant le haut), Redresse (l'octave au-dessus). Le mode d'emploi : LISEZMOI.md.
#include <algorithm>
#include <memory>

#include "effets/couleur/courbes.h"
#include "effets/couleur/filtres.h"
#include "effets/couleur/formeur.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::couleur {

namespace {

enum Genre { DOUCE, DURE, FUZZ, REDRESSE };
constexpr double TON_HZ = 900, TON_DB = 0.18;       // le ton bascule autour de 900 Hz, de 9 dB de chaque côté à fond

class Distorsion : public Effet {
public:
    Distorsion() {
        for (int g = 0; g < courbes::GENRES; g++)
            for (int b = 0; b < 2; b++) formes_[g][b] = &courbes::distorsion(g, b);
    }

    void preparer(const Contexte& ctx) override {
        formeur_.preparer(ctx);
        coupe_.preparer(ctx.frequence, Coupe::Sens::bas, 20);
        continu_.preparer(ctx.frequence);
        ton_.preparer(ctx.frequence, TON_HZ);
        vider();
    }

    void vider() noexcept [[clang::nonblocking]] override {
        formeur_.vider();
        coupe_.vider();
        continu_.vider();
        ton_.vider();
    }

    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        const int n = lot.n;
        coupe_.traiter(lot.r[N_COUPE], gauche, droite, n);
        double gain[LOT_MAX], forme[LOT_MAX];
        for (int i = 0; i < n; i++) {
            gain[i] = gain_(lot.r[N_GAIN][i]);
            forme[i] = 0.01 * lot.r[N_FORME][i];
        }
        const int genre = std::clamp(static_cast<int>(lot.r[N_GENRE][0]), 0, courbes::GENRES - 1);
        CheminForme::Recette recette;
        recette.qualite = std::clamp(static_cast<int>(lot.r[N_QUALITE][0]), 0, 3);
        recette.formes[0] = formes_[genre][0];
        recette.fin = true;
        CheminForme::Entrees e;
        e.gauche = gauche;
        e.droite = droite;
        e.gain = gain;
        // « Forme » sert aux deux sortes, chacune ne lit que la sienne. Les deux la reçoivent toujours : quand le
        // genre change, l'ancien s'entend encore 10 ms, et la lui retirer d'un coup claquerait.
        e.redresse = forme;
        e.poids[0] = forme;
        if (genre == REDRESSE) recette.redresse = true;
        else recette.formes[1] = formes_[genre][1];
        formeur_.traiter(recette, e, n, gauche, droite);
        continu_.traiter(gauche, droite, n);
        ton_.traiter<true>(lot.r[N_TON], TON_DB, gauche, droite, n);
        sortie_.traiter(lot.r[N_SORTIE], gauche, droite, n);
    }

    int retard() const noexcept [[clang::nonblocking]] override { return formeur_.chemin().retard(); }

private:
    static constexpr int N_GENRE = ports::effet(reg::id::distorsion_genre), N_GAIN = ports::effet(reg::id::distorsion_gain),
                         N_TON = ports::effet(reg::id::distorsion_ton), N_FORME = ports::effet(reg::id::distorsion_forme),
                         N_COUPE = ports::effet(reg::id::distorsion_coupe_bas), N_SORTIE = ports::effet(reg::id::distorsion_sortie),
                         N_QUALITE = ports::effet(reg::id::distorsion_qualite);

    const Forme* formes_[courbes::GENRES][2] = {};
    Formeur formeur_;
    Coupe coupe_;
    SansContinu continu_;
    Plateau ton_;
    Gain gain_;
    Sortie sortie_;
};

const fabrique::Inscription inscription(reg::code_module::distorsion, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Distorsion>(); });

}  // namespace

}  // namespace atelier::effets::couleur
