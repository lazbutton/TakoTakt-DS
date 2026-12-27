// TakoTakt Atelier : rejouer un journal (atelier-essais --banc garde_rejouer).
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <variant>
#include <vector>

#include "essai.h"
#include "garde/rejouer.h"

using namespace atelier;
using namespace atelier::essais;

// JOURNAL=<messages.txt> : la même suite de messages, chacun à sa trame, sans l'app. Dit la première trame de ce qui sort
// qui n'est pas un nombre, et combien de fois le garde-fou a joué.
BANC(garde_rejouer) {
    const char* ou = std::getenv("JOURNAL");
    if (ou == nullptr) {
        std::printf("    JOURNAL=<fichier> : rien à rejouer\n");
        return;
    }
    const std::vector<Arrivee> tout = lire_journal(ou);
    Regie r(48000, 64);
    for (const Arrivee& a : tout) {
        if (std::holds_alternative<msg::Sortie>(a.message)) continue;
        while (r.trames() < a.arrive && !r.bloquee) r.rendre(1);
        dire(r, a.message);
    }
    r.rendre(1500);
    std::size_t premier = r.g.size();
    for (std::size_t i = 0; i < r.g.size() && premier == r.g.size(); i++)
        if (!std::isfinite(r.g[i]) || !std::isfinite(r.d[i])) premier = i;
    std::printf("    %zu messages, %zu trames ; %s ; %u lots écartés par le garde-fou\n", tout.size(), r.g.size(),
                premier == r.g.size() ? "que des nombres" : ("pas un nombre à la trame " + std::to_string(premier)).c_str(), r.moteur->atelier().ecartes());
}
