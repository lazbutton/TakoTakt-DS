// TakoTakt Atelier : le coût de chaque effet de mouvement (make -C mac banc).
#include <algorithm>
#include <string>

#include "effets/mouvement/outils_mouvement.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::mouvement;

namespace {

// L'effet nu, sur dix secondes de bruit des deux côtés ; le meilleur de trois passages.
void cout(const std::string& module, const Reglages& r, const std::string& quoi) {
    static const Son s = des_deux(bruit(0.25, 480000, 3));
    double calcul = 1e9;
    for (int fois = 0; fois < 3; fois++) {
        EffetNu e(module, r);
        calcul = std::min(calcul, calcul_s([&] { e.passer(s); }));
    }
    dire_cout(quoi, calcul, 10);
}

}  // namespace

BANC(mouvement_couts) {
    for (int v = 2; v <= 4; v++) cout("chorus", {{"chorus.voix", v}}, "Chorus, " + std::to_string(v) + " voix");
    cout("flanger", {}, "Flanger");
    for (int e = 0; e < 5; e++) cout("phaser", {{"phaser.etages", e}}, "Phaser, " + std::to_string(e < 4 ? 2 * e + 2 : 12) + " étages");
    cout("tremolo", {}, "Trémolo, sinus");
    cout("tremolo", {{"tremolo.forme", 1}, {"tremolo.stereo", 90}}, "Trémolo, triangle, stéréo");
    cout("vibrato", {}, "Vibrato, sinus");
    cout("vibrato", {{"vibrato.forme", 1}, {"vibrato.stereo", 90}}, "Vibrato, triangle, stéréo");
    cout("rotatif", {}, "Rotatif");
    cout("rotatif", {{"rotatif.saturation", 40}}, "Rotatif, saturé");
    cout("hachoir", {}, "Hachoir");
}
