// TakoTakt Atelier : chaque effet de couleur, avant et après (make -C mac ecoute, dans build/ecoute/effets/).
//
// Les sons d'essai sont faits ici : ils ne dépendent ni des oscillateurs, ni de la batterie, ni des filtres.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <numbers>
#include <string>

#include "effets/couleur/outils_couleur.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::couleur;

namespace {

constexpr double PI = std::numbers::pi, F = 48000;

double hz_de(int note) { return 440 * std::exp2((note - 69) / 12.0); }

// Une note : une scie sans repliement (ses harmoniques une à une), dont les aigus s'éteignent les premiers.
void jouer(Son& s, double debut_s, double duree_s, int note, double force, double pano, double clarte) {
    const double f0 = hz_de(note);
    const auto a = static_cast<std::size_t>(debut_s * F), n = static_cast<std::size_t>(duree_s * F);
    for (int h = 1; h * f0 < 18000 && h <= 120; h++) {
        const double pas = 2 * PI * h * f0 / F, baisse = (1 + h * f0 / clarte) / F;
        for (std::size_t i = 0; i < n && a + i < s.g.size(); i++) {
            const double t = static_cast<double>(i);
            const double v = force / h * std::sin(pas * t) * std::exp(-t * baisse) * std::min({1.0, t / 96, static_cast<double>(n - i) / 960});
            s.g[a + i] += v * (1 - std::max(0.0, pano));
            s.d[a + i] += v * (1 + std::min(0.0, pano));
        }
    }
}

Son vide(double secondes) { return des_deux(silence(static_cast<std::size_t>(secondes * F) / TOUR * TOUR), F); }

// Quatre mesures à 100 BPM (une mesure : 2,4 s) : une basse, des accords, une batterie simple.
Son basse() {
    Son s = vide(9.6);
    static constexpr int NOTES[] = {33, 33, 45, 33, 36, 36, 48, 36, 29, 29, 41, 29, 31, 31, 43, 47};
    for (int k = 0; k < 16; k++) jouer(s, 0.6 * k, 0.5, NOTES[k], 0.32, 0, 500);
    return s;
}
Son accords() {
    Son s = vide(9.6);
    static constexpr int ACCORDS[4][4] = {{57, 60, 64, 67}, {55, 60, 64, 69}, {53, 57, 60, 64}, {55, 59, 62, 65}};
    for (int m = 0; m < 4; m++)
        for (int v = 0; v < 4; v++) jouer(s, 2.4 * m, 2.35, ACCORDS[m][v], 0.13, -0.6 + 0.4 * v, 2500);
    return s;
}
Son la_batterie() {
    Son s = vide(9.6);
    Hasard h(21);
    for (int k = 0; k < 32; k++) {
        const auto a = static_cast<std::size_t>(0.3 * k * F);
        double avant = 0;
        for (std::size_t i = 0; i < 14000 && a + i < s.g.size(); i++) {
            const double t = static_cast<double>(i) / F, b = h.signe();
            double v = 0;
            if (k % 4 == 0 || k % 8 == 5) v += 0.7 * std::sin(2 * PI * (48 * t + 5 * (1 - std::exp(-t * 28)))) * std::exp(-t * 9);
            if (k % 4 == 2) v += 0.3 * b * std::exp(-t * 18) + 0.3 * std::sin(2 * PI * 190 * t) * std::exp(-t * 22);
            v += 0.12 * (b - avant) * std::exp(-t * (k % 2 == 0 ? 60 : 22));
            avant = b;
            s.g[a + i] += v;
            s.d[a + i] += v;
        }
    }
    return s;
}

// Le même son dans l'effet, ramené au volume d'avant : sans cela, le plus fort paraît toujours le meilleur.
void apres(const std::string& nom, const Son& avant, const std::string& module, const Reglages& r) {
    Son s = passer_effet(module, r, avant);
    const double ecart = niveaux(avant.mono()).rms_db - niveaux(s.mono()).rms_db;
    double gain = std::pow(10.0, std::min(24.0, ecart) / 20);
    gain = std::min(gain, std::pow(10.0, (-0.5 - std::max(niveaux(s.g).crete_db, niveaux(s.d).crete_db)) / 20));
    for (Signal* c : {&s.g, &s.d})
        for (double& v : *c) v *= gain;
    VERIFIER(ecouter("effets", nom, s));
}

}  // namespace

ECOUTE(couleur_ecoute_saturations) {
    const Son b = basse(), a = accords(), p = la_batterie();
    VERIFIER(ecouter("effets", "couleur - avant, basse", b) && ecouter("effets", "couleur - avant, accords", a) && ecouter("effets", "couleur - avant, batterie", p));
    static const char* GENRES[] = {"lampe", "bande", "diode", "dure"};
    for (int g = 0; g < 4; g++) apres(std::string("saturation - basse, ") + GENRES[g], b, "saturation", {{"saturation.genre", g}, {"saturation.gain", 18}, {"saturation.biais", 15}});
    apres("saturation - accords, bande", a, "saturation", {{"saturation.genre", 1}, {"saturation.gain", 14}});
    apres("saturation - batterie, bande, graves propres", p, "saturation", {{"saturation.genre", 1}, {"saturation.gain", 18}, {"saturation.graves", 120}});
    static const char* DIST[] = {"douce", "dure", "fuzz", "redresse"};
    for (int g = 0; g < 4; g++) apres(std::string("distorsion - basse, ") + DIST[g], b, "distorsion", {{"distorsion.genre", g}, {"distorsion.gain", 32}, {"distorsion.ton", -25}});
    apres("distorsion - basse, dure, qualite x1 (repliement)", b, "distorsion", {{"distorsion.genre", 1}, {"distorsion.gain", 32}, {"distorsion.ton", -25}, {"distorsion.qualite", 0}});
    apres("pli - basse, 2 etages", b, "pli", {{"pli.gain", 18}});
    apres("pli - basse, 6 etages, symetrie", b, "pli", {{"pli.gain", 28}, {"pli.etages", 6}, {"pli.symetrie", 60}});
}

ECOUTE(couleur_ecoute_autres) {
    const Son b = basse(), a = accords(), p = la_batterie();
    apres("bits - batterie, 6 bits a 11 kHz", p, "bits", {{"bits.bits", 6}, {"bits.frequence", 11025}});
    apres("bits - batterie, 12 bits a 26 kHz, lisse", p, "bits", {{"bits.bits", 12}, {"bits.frequence", 26040}, {"bits.lissage", 60}, {"bits.gain", 6}});
    apres("bits - accords, 8 bits a 6 kHz, gigue", a, "bits", {{"bits.bits", 8}, {"bits.frequence", 6000}, {"bits.gigue", 30}, {"bits.lissage", 40}});
    apres("anneau - accords, sinus 220 Hz", a, "anneau", {{"anneau.ecart", 15}, {"anneau.melange", 60}});
    apres("anneau - accords, tremolo", a, "anneau", {{"anneau.frequence", 5}, {"anneau.biais", 100}});
    apres("filtre - accords, bas 24, LFO", a, "fx_filtre", {{"fx_filtre.type", 1}, {"fx_filtre.coupure", 700}, {"fx_filtre.reso", 45}, {"fx_filtre.vitesse", 0.4}, {"fx_filtre.profondeur", 24}});
    apres("filtre - basse, suiveur, sature", b, "fx_filtre", {{"fx_filtre.coupure", 250}, {"fx_filtre.reso", 60}, {"fx_filtre.suiveur", 70}, {"fx_filtre.saturation", 50}});
    apres("filtre - batterie, peigne", p, "fx_filtre", {{"fx_filtre.type", 5}, {"fx_filtre.coupure", 220}, {"fx_filtre.reso", 75}});
    apres("filtre - accords, formant, LFO", a, "fx_filtre", {{"fx_filtre.type", 6}, {"fx_filtre.coupure", 900}, {"fx_filtre.reso", 55}, {"fx_filtre.vitesse", 0.8}, {"fx_filtre.profondeur", 20}});
    apres("egaliseur - batterie", p, "egaliseur", {{"egaliseur.bande1_gain", 5}, {"egaliseur.bande2_gain", -6}, {"egaliseur.bande3_gain", 3}, {"egaliseur.bande4_gain", 6}, {"egaliseur.coupe_bas", 35}});
    apres("exciteur - accords", a, "exciteur", {{"exciteur.quantite", 50}, {"exciteur.air", 4}});
    apres("exciteur - basse, graves", b, "exciteur", {{"exciteur.quantite", 0}, {"exciteur.graves", 70}, {"exciteur.harmoniques", 2}});
}
