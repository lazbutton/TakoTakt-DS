// TakoTakt Atelier : chaque effet de mouvement, avant et après (make -C mac ecoute, dans build/ecoute/effets/).
//
// Les sons d'essai sont faits ici, harmonique par harmonique : ils ne dépendent d'aucun autre module.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <initializer_list>
#include <numbers>
#include <string>

#include "effets/mouvement/outils_mouvement.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::mouvement;

namespace {

constexpr double PI = std::numbers::pi, F = 48000;
constexpr double DUREE = 9.6;               // quatre mesures à 100

// Une note tenue, au milieu ; « force(h) » : le niveau de son harmonique h.
template <class Force>
void tenir(Signal& s, double debut_s, double duree_s, int note, Force force) {
    const double f0 = 440 * std::exp2((note - 69) / 12.0);
    const auto a = static_cast<std::size_t>(debut_s * F), n = static_cast<std::size_t>(duree_s * F);
    for (int h = 1; h * f0 < 16000 && h <= 60; h++) {
        const double niveau = force(h);
        if (niveau <= 0) continue;
        for (std::size_t i = 0; i < n && a + i < s.size(); i++) {
            const double t = static_cast<double>(i);
            s[a + i] += niveau * std::sin(2 * PI * h * f0 * t / F) * std::min({1.0, t / 480, static_cast<double>(n - i) / 2400});
        }
    }
}

Son jouer(bool orgue) {
    Signal s(static_cast<std::size_t>(DUREE * F) / TOUR * TOUR, 0.0);
    static constexpr int ACCORDS[4][4] = {{57, 60, 64, 67}, {55, 60, 64, 69}, {53, 57, 60, 64}, {55, 59, 62, 65}};
    for (int m = 0; m < 4; m++)
        for (const int note : ACCORDS[m]) {
            // L'orgue : quatre tirettes. Les accords : une scie adoucie.
            if (orgue) tenir(s, 2.4 * m, 2.35, note, [](int h) { return h == 1 || h == 2 || h == 3 ? 0.09 : (h == 8 ? 0.04 : 0.0); });
            else tenir(s, 2.4 * m, 2.35, note, [](int h) { return 0.11 / h / (1 + 0.1 * h); });
        }
    return des_deux(s, F);
}

// Ramené au volume d'avant : sans cela, le plus fort paraît toujours le meilleur.
void ecrire(const std::string& nom, const Son& avant, Son s) {
    double gain = niveaux(avant.mono()).rms_db - 10 * std::log10(0.5 * (std::pow(10.0, niveaux(s.g).rms_db / 10) + std::pow(10.0, niveaux(s.d).rms_db / 10)));
    gain = std::min(gain, -0.5 - std::max(niveaux(s.g).crete_db, niveaux(s.d).crete_db));
    for (Signal* c : {&s.g, &s.d})
        for (double& v : *c) v *= std::pow(10.0, gain / 20);
    VERIFIER(ecouter("effets", nom, s));
}
void apres(const std::string& nom, const Son& avant, const std::string& module, const Reglages& r) { ecrire(nom, avant, passer_effet(module, r, avant)); }

}  // namespace

ECOUTE(mouvement_ecoute) {
    const Son a = jouer(false), o = jouer(true);
    VERIFIER(ecouter("effets", "mouvement - avant, accords", a) && ecouter("effets", "mouvement - avant, orgue", o));
    apres("chorus - accords", a, "chorus", {});
    apres("chorus - accords, 4 voix, large", a, "chorus", {{"chorus.voix", 4}, {"chorus.profondeur", 4}, {"chorus.melange", 60}, {"chorus.retour", 0}});
    apres("flanger - accords", a, "flanger", {});
    apres("flanger - accords, retour 85, lent", a, "flanger", {{"flanger.retour", 85}, {"flanger.vitesse", 0.12}, {"flanger.retard", 0.3}, {"flanger.profondeur", 4}});
    apres("flanger - accords, retour -80, triangle", a, "flanger", {{"flanger.retour", -80}, {"flanger.forme", 1}});
    apres("phaser - accords, 4 etages", a, "phaser", {});
    apres("phaser - accords, 12 etages, retour 60", a, "phaser", {{"phaser.etages", 4}, {"phaser.retour", 60}, {"phaser.profondeur", 100}, {"phaser.largeur", 3}, {"phaser.vitesse", 0.2}});
    apres("tremolo - accords", a, "tremolo", {});
    apres("tremolo - accords, carre, de gauche a droite", a, "tremolo", {{"tremolo.forme", 2}, {"tremolo.profondeur", 100}, {"tremolo.stereo", 180}, {"tremolo.vitesse", 6.6667}});
    apres("vibrato - accords", a, "vibrato", {});
    apres("vibrato - accords, 50 cents, montee", a, "vibrato", {{"vibrato.profondeur", 50}, {"vibrato.montee", 1500}});
    apres("hachoir - accords, double croche", a, "hachoir", {{"hachoir.synchro", 0}, {"hachoir.vitesse", 6.6667}});
    apres("hachoir - accords, motif 9, swing", a, "hachoir", {{"hachoir.synchro", 0}, {"hachoir.vitesse", 6.6667}, {"hachoir.motif", 9}, {"hachoir.swing", 60}, {"hachoir.largeur", 80}});
    // Le Rotatif accélère à la moitié, puis ralentit.
    for (const double saturation : {0.0, 45.0}) {
        couleur::Passage p("rotatif", {{"rotatif.saturation", saturation}});
        Son s;
        s.frequence = F;
        const std::size_t tiers = o.g.size() / 3 / TOUR * TOUR;
        for (std::size_t k = 0; k < 3; k++) {
            p.regler("rotatif.allure", k == 1 ? 1 : 0);
            const auto de = static_cast<std::ptrdiff_t>(k * tiers), vers = de + static_cast<std::ptrdiff_t>(tiers);
            const Son t = p.passer(des_deux(Signal(o.g.begin() + de, o.g.begin() + vers), F));
            s.g.insert(s.g.end(), t.g.begin(), t.g.end());
            s.d.insert(s.d.end(), t.d.begin(), t.d.end());
        }
        ecrire(saturation > 0 ? "rotatif - orgue, lent rapide lent, sature" : "rotatif - orgue, lent rapide lent", o, s);
    }
}
