// TakoTakt Atelier : le repliement en jouant, là où il se fait vraiment : une scie des voix, à travers un effet
// qui sature, dans sa piste. La scie va jusqu'à la moitié de la fréquence de la carte ; ce que les filtres du
// suréchantillonnage laisseraient de travers au-dessus de 20 kHz, la saturation le ramènerait dans ce qu'on
// entend. (`effets/couleur/` mesure les effets seuls, sur une scie coupée à 20 kHz.)
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

using Reglages = std::vector<std::pair<std::string, double>>;

struct Cas {
    const char* nom;
    const char* module;
    Reglages reglages;
};
const std::vector<Cas> CAS = {
    {"Saturation +18", "saturation", {{"saturation.gain", 18}}},
    {"Distorsion +18", "distorsion", {{"distorsion.gain", 18}}},
    {"Pli +18", "pli", {{"pli.gain", 18}}},
    {"Filtre saturé 50 %", "fx_filtre", {{"fx_filtre.saturation", 50}, {"fx_filtre.coupure", 8000}}},
    {"Exciteur 100 %", "exciteur", {{"exciteur.quantite", 100}}},
    {"Limiteur caractère", "limiteur", {{"limiteur.gain", 6}, {"limiteur.caractere", 100}}},
};

// La plus forte raie étrangère sous 20 kHz, par rapport à la plus forte harmonique. « qualite » : −1, celle par
// défaut. « et_puis » : un second effet derrière le premier.
double pire(const Cas& c, double frequence, int note, int qualite = -1, const Cas* et_puis = nullptr) {
    Etabli e({frequence, 0, false, 1});
    int place = 0;
    for (const Cas* x : {&c, et_puis}) {
        if (x == nullptr) continue;
        if (!e.effet(0, place, x->module)) essais::echec(__FILE__, __LINE__, std::string("pas d'effet ") + x->module);
        for (const auto& [id, v] : x->reglages) e.regler(0, id, v, place);
        const std::string q = std::string(x->module) + ".qualite";
        if (qualite >= 0 && reg::trouver(std::string_view(q)) != nullptr) e.regler(0, q, qualite, place);
        place++;
    }
    e.regler(0, "filtre1.actif", 0);
    e.regler(0, "tranche.volume", -12);
    e.note(0, note, 127);
    const Signal s = e.rendre(1.9).depuis(0.5).g;
    return repliement(s, frequence, 440 * std::exp2((note - 69) / 12.0)).pire_db;
}

}  // namespace

ESSAI_DE_MESURE(repliement_d_une_scie_des_voix_dans_un_effet) {
    // À la qualité par défaut, puis à la plus haute. Avant que le dernier étage des filtres ne s'arrête à la moitié
    // de la fréquence de la carte : −68 dB au mieux (Saturation), −35 pour un Pli, −50 pour un Exciteur, et la
    // qualité n'y changeait rien.
    for (const Cas& c : CAS) VERIFIER(pire(c, 48000, 84) < -84);
    VERIFIER(pire(CAS[0], 48000, 84, 3) < -115 && pire(CAS[2], 48000, 84, 3) < -125);
    // Deux effets de suite : le second ne ramène rien de ce que le premier a laissé.
    VERIFIER(pire(CAS[0], 48000, 84, 3, &CAS[2]) < -115);
    // Aux autres fréquences de la carte.
    for (double f : {44100.0, 96000.0}) VERIFIER(pire(CAS[2], f, 84) < -80);
}

BANC(repliement_en_jouant) {
    for (double f : {44100.0, 48000.0, 96000.0})
        for (const Cas& c : CAS) {
            std::printf("    %5.0f Hz, %-20s", f, c.nom);
            for (int note : {60, 84, 96, 108}) std::printf("  %5.0f", pire(c, f, note));
            std::printf("   ; au mieux %5.0f\n", pire(c, f, 84, 3));
        }
    std::printf("    48000 Hz, une Saturation puis un Pli  %5.0f\n", pire(CAS[0], 48000, 84, 3, &CAS[2]));
}
