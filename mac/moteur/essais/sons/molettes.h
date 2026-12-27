// TakoTakt Atelier : ce que les bancs des sons (s32, s33, s34, sons_tous) disent des huit molettes d'un son (S212). Le
// juge est celui de l'outil qui les pose (outils/huit.h) : ici, on l'écrit et on compte.
#pragma once

#include <array>

#include "outils/huit.h"
#include "outils/mesurer_son.h"
#include "outils/son.h"

namespace atelier::essais {

struct HuitJugees {
    std::array<atelier::outils::Jugement, 8> molettes;
    double au_repos = -400;     // dB : ce que les huit changent au repos, sous le son
    double toutes_lu = 0, toutes_crete = -400;  // les huit à fond, ensemble
};
HuitJugees juger_les_huit(const atelier::outils::Son& s);

// Une ligne par molette, puis le repos. Rend le nombre de défauts : une molette muette, une qui sort le son de ses bornes,
// des molettes qui changent le son au repos, ou qui, toutes à fond, le font taire ou saturer la piste.
int dire_les_huit(const atelier::outils::Son& s, const HuitJugees& h);

// Ce qui reste d'un son moins un autre, sous le premier, en dB ; −400 : rien.
double reste_db(const atelier::outils::Stereo& a, const atelier::outils::Stereo& b);

}  // namespace atelier::essais
