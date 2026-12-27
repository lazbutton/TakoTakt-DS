// TakoTakt Atelier : ce que coûte la console DS, en temps de calcul (pas à l'horloge : la machine
// peut être chargée), pour une seconde de son.
#include <cmath>
#include <ctime>
#include <functional>

#include "ds/console.h"
#include "ds/niveaux.h"
#include "ds/outils_ds.h"
#include "ds/reechantillonneur.h"
#include "essai.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

double calcul(const std::function<void()>& f) {
    const std::uint64_t t = clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID);
    f();
    return static_cast<double>(clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID) - t) * 1e-9;
}

}  // namespace

BANC(ds_cout_de_la_console) {
    ds::ConsoleDS c;
    c.charger_demo();
    const std::size_t n = blocs_de(8, 124);
    const double secondes = static_cast<double>(n) * ds::BLOC_DS / ds::FREQUENCE_DS;
    auto dire = [secondes](const char* quoi, double s) { std::printf("    %-46s %6.2f %% d'un cœur\n", quoi, 100 * s / secondes); };
    std::vector<std::int16_t> son;
    c.lire(0);
    dire("la démo", calcul([&] { son = blocs(c, n); }));
    ds::NiveauxDS niveaux;
    ds::Mesures m;
    c.lire(0);
    dire("la démo et les niveaux de chaque piste", calcul([&] {
             std::int16_t bloc[2 * ds::BLOC_DS];
             for (std::size_t i = 0; i < n; i++) {
                 c.rendre(bloc);
                 niveaux.mesurer(bloc, m);
             }
         }));
    c.arreter();
    // Le pire : les trente-deux voix tenues, par seize notes de l'arpège, à l'unisson de deux.
    for (int k = 0; k < 16; k++) c.note(2, 40 + 2 * k, 100);
    blocs(c, 100);
    std::printf("    (%d voix tenues)\n", c.voix().total);
    dire("elles seules", calcul([&] { blocs(c, n); }));
    std::printf("    (%d à la fin)\n", c.voix().total);
    for (double f : {48000.0, 192000.0}) {
        ds::Reechantillonneur r(f);
        std::vector<double> g(r.sorties_au_plus(son.size() / 2)), d(g.size());
        std::string quoi = "le rééchantillonneur, vers " + std::to_string(static_cast<int>(f)) + " Hz";
        dire(quoi.c_str(), calcul([&] { r.passer(son.data(), son.size() / 2, g.data(), d.data()); }));
    }
    std::printf("    charger un projet : %.2f ms\n", 1000 * calcul([&] { c.charger_demo(); }));
}
