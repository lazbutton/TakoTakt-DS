// TakoTakt Atelier : des Grains gelés, courts et rares (S35). Leur tampon garde une note brève dans cinq
// secondes de silence : un grain de 5 ms par seconde, pris au hasard, tombe rarement dessus. Entre deux qui
// sonnent, plus de huit secondes peuvent passer : la chaîne les croyait éteints, et ils ne revenaient plus.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

// Les instants (en secondes) où le son reprend après s'être tu, et le silence qui les précède.
struct Reprise {
    double quand, silence;
};
std::vector<Reprise> reprises(const Signal& s, double frequence) {
    std::vector<Reprise> r;
    constexpr double AUDIBLE = 1e-5;
    std::size_t dernier = 0;
    bool jamais = true;
    for (std::size_t i = 0; i < s.size(); i++) {
        if (std::fabs(s[i]) < AUDIBLE) continue;
        if (!jamais && static_cast<double>(i - dernier) > 0.5 * frequence) r.push_back({static_cast<double>(i) / frequence, static_cast<double>(i - dernier) / frequence});
        dernier = i;
        jamais = false;
    }
    return r;
}

// Une note brève dans les Grains de la piste 0, gelés une demi-seconde après, la note dans la seconde où ils
// puisent ; puis « secondes » de ce qu'ils rendent.
Signal grains_geles(double secondes, bool geler) {
    Etabli e({48000, 0, false, 7});
    e.regler(0, "osc1.onde", 3);
    e.regler(0, "env_ampli.relache", 5);
    e.effet(0, 0, "grains");
    e.regler(0, "grains.taille", 5, 0);
    e.regler(0, "grains.densite", 1, 0);
    e.regler(0, "grains.position", 0, 0);
    e.regler(0, "grains.ecart", 100, 0);
    e.regler(0, "grains.melange", 100, 0);
    e.note(0, 72, 127);
    e.rendre(0.03);
    e.relacher(0, 72);
    e.rendre(0.5);
    if (geler) e.regler(0, "grains.geler", 1, 0);
    return e.rendre(secondes).g;
}

}  // namespace

ESSAI(grains_geles_ne_s_eteignent_pas) {
    // Deux minutes : assez pour que le hasard (semé) laisse passer plus de huit secondes entre deux grains qui sonnent.
    const double secondes = 120;
    const Signal s = grains_geles(secondes, true);
    const std::vector<Reprise> r = reprises(s, 48000);
    double plus_long = 0, derniere = 0;
    int apres_huit = 0;
    for (const Reprise& x : r) {
        plus_long = std::max(plus_long, x.silence);
        derniere = x.quand;
        if (x.silence > 8) apres_huit++;
    }
    std::printf("    %zu reprises en %.0f s ; le plus long silence : %.1f s ; %d après plus de huit secondes ; la dernière à %.0f s\n", r.size(), secondes,
                plus_long, apres_huit, derniere);
    // Ils sonnent encore après un silence de plus de huit secondes : avant S35, la chaîne s'arrêtait là.
    VERIFIER(apres_huit >= 1);
    VERIFIER(plus_long > 8 && derniere > 30);
}

ESSAI(grains_pas_geles_finissent) {
    // Sans gel, le dernier grain est fini en quatre secondes : la piste se rendort, et rien ne revient.
    const Signal s = grains_geles(20, false);
    const std::vector<Reprise> r = reprises(s, 48000);
    VERIFIER(r.empty() || r.back().quand < 6);
    VERIFIER(niveaux(Signal(s.end() - 48000, s.end())).crete_db == SILENCE_DB);
}
