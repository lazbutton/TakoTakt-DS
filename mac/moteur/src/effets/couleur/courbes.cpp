// TakoTakt Atelier : les courbes (voir courbes.h).
#include "effets/couleur/courbes.h"

#include <algorithm>
#include <cmath>
#include <numbers>
#include <vector>

namespace atelier::effets::couleur::courbes {

namespace {

// Un coude plus ou moins serré : x / (1 + |x|^p)^(1/p). p = 4 : rond ; 32 : presque un angle.
double coude(double x, double p) { return x / std::pow(1 + std::pow(std::fabs(x), p), 1 / p); }
// Le même, avec un autre plafond en bas.
double coude_penche(double x, double p, double bas) { return x >= 0 ? coude(x, p) : bas * coude(x / bas, p); }

// La lampe : une tangente hyperbolique prise un peu à côté de son milieu. Elle s'écrase plus tôt d'un côté :
// des harmoniques paires, même sans biais.
double lampe(double x, double decale, double) {
    const double t = std::tanh(decale);
    return (std::tanh(x + decale) - t) / (1 - t * t);
}
// La bande : la courbe d'aimantation de Langevin, qui s'arrondit dès le début et n'arrive jamais tout à fait.
double bande(double x, double, double) {
    const double u = 3 * x;
    if (std::fabs(u) < 1e-2) return x * (1 - u * u / 15);
    return 1 / std::tanh(u) - 1 / u;
}
double diode(double x, double p, double bas) { return coude_penche(x, p, bas); }
double serree(double x, double p, double) { return coude(x, p); }
double douce(double x, double, double) { return std::tanh(x); }

// Un pli : le sinus, arrêté à son dernier sommet.
double plie(double x, double haut, double bas) { return std::sin(std::clamp(x, -(bas + 0.5) * std::numbers::pi, (haut + 0.5) * std::numbers::pi)); }

}  // namespace

const Forme& saturation(int genre) {
    static const Forme formes[GENRES] = {
        Forme(lampe, 0.3, 0, 20, 1.0 / 16),
        Forme(bande, 0, 0, 40, 1.0 / 16),
        Forme(diode, 4, 0.8, 20, 1.0 / 16),
        Forme(serree, 24, 0, 2.5, 1.0 / 128),
    };
    return formes[std::clamp(genre, 0, GENRES - 1)];
}

const Forme& distorsion(int genre, int bout) {
    static const Forme formes[GENRES][2] = {
        {Forme(douce, 0, 0, 20, 1.0 / 16), Forme(serree, 4, 0, 20, 1.0 / 16)},
        {Forme(serree, 6, 0, 8, 1.0 / 32), Forme(serree, 32, 0, 2, 1.0 / 128)},
        {Forme(diode, 5, 0.6, 10, 1.0 / 32), Forme(diode, 10, 0.12, 5, 1.0 / 256)},
        {Forme(serree, 4, 0, 20, 1.0 / 16), Forme(serree, 4, 0, 20, 1.0 / 16)},
    };
    return formes[std::clamp(genre, 0, GENRES - 1)][bout != 0 ? 1 : 0];
}

const Forme& pli(int etages, int cote) {
    static const std::vector<Forme> formes = [] {
        std::vector<Forme> f;
        for (int e = 1; e <= ETAGES; e++) {
            const double bord = (e + 0.5) * std::numbers::pi;
            // Le bord tombe juste sur un nœud : c'est là que la courbe s'arrête.
            const double pas = bord / std::ceil(bord * 16);
            for (int c = 0; c < 3; c++) f.emplace_back(plie, c == 2 ? 0 : e, c == 1 ? 0 : e, bord, pas);
        }
        return f;
    }();
    return formes[static_cast<std::size_t>((std::clamp(etages, 1, ETAGES) - 1) * 3 + std::clamp(cote, 0, 2))];
}

}  // namespace atelier::effets::couleur::courbes
