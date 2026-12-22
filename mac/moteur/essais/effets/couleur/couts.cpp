// TakoTakt Atelier : le coût de chaque effet de couleur (make -C mac banc).
#include <algorithm>
#include <cstdio>
#include <string>
#include <utility>

#include "effets/couleur/outils_couleur.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::couleur;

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

BANC(couleur_couts) {
    for (const auto& [module, nom] : {std::pair<const char*, const char*>{"saturation", "Saturation"}, {"distorsion", "Distorsion"}, {"pli", "Pli"}})
        for (int q = 0; q < 4; q++) cout(module, {{std::string(module) + ".qualite", q}}, std::string(nom) + ", x" + std::to_string(1 << q));
    cout("bits", {}, "Bits, sans réduire la fréquence");
    cout("bits", {{"bits.frequence", 8000}, {"bits.lissage", 50}}, "Bits, à 8 kHz, lissés");
    cout("anneau", {}, "Anneau, sinus");
    cout("anneau", {{"anneau.onde", 3}, {"anneau.ecart", 10}}, "Anneau, scie");
    cout("fx_filtre", {}, "Filtre");
    cout("fx_filtre", {{"fx_filtre.type", 5}}, "Filtre, peigne");
    cout("fx_filtre", {{"fx_filtre.saturation", 40}}, "Filtre, saturé");
    cout("fx_filtre", {{"fx_filtre.type", 5}, {"fx_filtre.saturation", 40}}, "Filtre, peigne saturé");
    cout("egaliseur", {}, "Égaliseur, à plat");
    cout("egaliseur", {{"egaliseur.bande1_gain", 3}, {"egaliseur.bande2_gain", 3}, {"egaliseur.bande3_gain", 3}, {"egaliseur.bande4_gain", 3}, {"egaliseur.coupe_bas", 40}},
         "Égaliseur, quatre bandes et le coupe-bas");
    cout("exciteur", {{"exciteur.graves", 30}, {"exciteur.air", 3}}, "Exciteur");
}
