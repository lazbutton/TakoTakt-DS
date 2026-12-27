// TakoTakt Atelier : les huit molettes d'un fût (S302) : Tune, Tone, Drive, Noise, Snap, Decay, Width, Space.
//
// Des écarts autour du son du fût, pas des valeurs : au repos, rien ne change, au bit près. Elles s'appliquent là où les
// réglages d'un fût arrivent à ses frappes, après la grille et les verrous : un verrou d'une des huit suit le son quand il
// change. Un son de la DS joué tel quel les ignore (c'est à l'appelant de lui donner ses réglages d'avant).
//
// La loi est écrite deux fois : ici, et dans app/src/modele/futs/huit.ts, pour que l'écran dise la valeur qui en
// résulte. Les deux lisent les mêmes vecteurs, contrats/vecteurs/futs/huit.json : ce qui change ici s'y reporte.
#pragma once

#include "batterie/coup.h"
#include "noyau/bloc.h"

namespace atelier::batterie {

class Huit {
public:
    // « v » : les réglages d'un fût, dans l'ordre de Cle, n valeurs chacun. Rend ceux que jouent ses frappes : « v »
    // lui-même si les huit sont au repos ; sinon une vue qui vit autant que cet objet, où les réglages menés sont changés.
    const double* const* mener(const double* const* v, int n) noexcept [[clang::nonblocking]];

private:
    // Les réglages menés : leur place ici.
    enum Mene : int {
        CORPS_ACCORD, CORPS_DECLIN, CLAQUE_ACTIF, CLAQUE_HAUTEUR, CLAQUE_DUREE, CLAQUE_NIVEAU, BRUIT_ACTIF, BRUIT_COUPURE,
        BRUIT_DECLIN, BRUIT_STEREO, BRUIT_NIVEAU, BRUIT_ACCORD, COULEUR_ACTIF, SATURATION, ECRASE, GRAVES, AIGUS, REVERBE,
        VOLUME, MENES
    };
    double place_[MENES][LOT_MAX];          // laissées telles quelles : écrites avant d'être lues
    const double* vue_[CLES];
};

}  // namespace atelier::batterie
