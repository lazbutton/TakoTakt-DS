// TakoTakt Atelier : la molette de hauteur d'un clavier à 128 marches. Adoucie, ses marches ne s'entendent pas, et
// elle arrive juste.
#include <cstddef>
#include <cstdio>
#include <vector>

#include "voix/modulation/outils_modulation.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

// Ce qu'un sinus à 220 Hz qui monte laisse dans les aigus, sous sa raie la plus forte.
double aigus_db(const banc::Signal& s) {
    const banc::Spectre x = banc::spectre(s, 48000);
    return x.pic(4000, 20000) - x.pic(200, 450);
}

}  // namespace

ESSAI(modulation_la_molette_de_hauteur_ne_fait_pas_de_marches) {
    auto jouer = [](int marches, double secondes) {
        banc::Etabli e;
        banc::voix_nue(e, 0);
        e.regler(0, "ampli.molette", 12);
        e.note(0, 57);
        e.rendre(0.2);
        banc::Signal s;
        for (int m = 0; m <= marches; m++) {
            e.moteur().molette(0, reg::molette::hauteur, static_cast<double>(m) / marches);
            const banc::Son x = e.rendre(secondes / marches);
            s.insert(s.end(), x.g.begin(), x.g.end());
        }
        return s;
    };
    // Une course en une seconde : 128 marches, ou autant que de tours du moteur (ce que ferait un geste parfait).
    const double marches = aigus_db(jouer(64, 1)), lisse = aigus_db(jouer(750, 1));
    std::printf("    au-dessus de 4 kHz : %.1f dB en 64 marches montantes, %.1f dB d'un geste lisse\n", marches, lisse);
    VERIFIER(marches < -150 && marches < lisse + 6);

    // Elle arrive : une octave juste, 40 ms après.
    banc::Etabli e;
    banc::voix_nue(e, 0);
    e.regler(0, "ampli.molette", 12);
    e.note(0, 57);
    e.rendre(0.2);
    e.moteur().molette(0, reg::molette::hauteur, 1);
    e.rendre(0.1);
    const banc::Son x = e.rendre(1);
    int n = 0;
    for (std::size_t i = 1; i < x.g.size(); i++) n += x.g[i - 1] < 0 && x.g[i] >= 0;
    VERIFIER_PROCHE(n, 440, 1.01);
}
