// TakoTakt Atelier : les lignes à retard du mouvement. Leur souffle, la justesse de leur retard, leur peigne.
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdio>
#include <numbers>
#include <string>
#include <vector>

#include "effets/mouvement/outils_mouvement.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::mouvement;

namespace {

constexpr double PI = std::numbers::pi;
constexpr double SOUFFLE_DB = -100;         // la visée de la fiche

// Un son ramené sous 16 kHz : la bande qu'un effet garde plate. Au-dessus de 20 kHz, le filtre de retour d'un
// effet qui suréchantillonne ne garde rien de sûr (noyau/surech.h), et à 96 kHz plus de la moitié d'un bruit
// blanc s'y trouve.
Signal sous_16_khz(const Signal& s, double frequence) {
    constexpr int M = 127;
    const double coupe = 16000 / frequence;
    std::vector<double> h(2 * M + 1);
    double somme = 0;
    for (int k = -M; k <= M; k++) {
        const double cardinal = k == 0 ? 2 * coupe : std::sin(2 * PI * coupe * k) / (PI * k);
        const double fenetre = 0.42 + 0.5 * std::cos(PI * k / (M + 1)) + 0.08 * std::cos(2 * PI * k / (M + 1));
        h[static_cast<std::size_t>(k + M)] = cardinal * fenetre;
        somme += cardinal * fenetre;
    }
    const long n = static_cast<long>(s.size());
    Signal r(s.size(), 0.0);
    for (long i = 0; i < n; i++) {
        double v = 0;
        for (int k = -M; k <= M; k++)
            if (i - k >= 0 && i - k < n) v += h[static_cast<std::size_t>(k + M)] * s[static_cast<std::size_t>(i - k)];
        r[static_cast<std::size_t>(i)] = v / somme;
    }
    return r;
}

double pire_souffle(const std::string& module, const Reglages& r, const std::string& quoi) {
    double pire = SILENCE_DB, ou = 0;
    for (const double hz : {110.0, 1000.0, 5000.0, 10000.0, 15000.0}) {
        const double v = souffle_db(module, r, hz);
        if (v > pire) {
            pire = v;
            ou = hz;
        }
    }
    std::printf("    souffle, %-44s %.0f dB (sinus de %.0f Hz)\n", quoi.c_str(), pire, ou);
    return pire;
}

// Ce qui reste entre la sortie d'un effet qui ne bouge plus et le sinus d'entrée, retardé de « trames » et multiplié
// par « gain » : les deux doivent se confondre.
double ecart_db(const std::string& module, const Reglages& r, double hz, double trames, double gain, double f) {
    const auto n = static_cast<std::size_t>(f / 4);
    const Signal s = EffetNu(module, r, f).passer(des_deux(sinus(hz, 0.5, f, n), f)).g;
    double reste = 0, tout = 0;
    for (std::size_t i = n / 2; i < n; i++) {
        const double juste = 0.5 * gain * std::sin(2 * PI * hz * (static_cast<double>(i) - trames) / f);
        reste += (s[i] - juste) * (s[i] - juste);
        tout += juste * juste;
    }
    return 10 * std::log10(reste / tout);
}

}  // namespace

ESSAI(mouvement_souffle_chorus) {
    const Reglages v = {{"chorus.vitesse", VITESSE_SOUFFLE}};
    VERIFIER(pire_souffle("chorus", v, "Chorus") < SOUFFLE_DB);
    VERIFIER(pire_souffle("chorus", couleur::avec(v, {{"chorus.profondeur", 5}, {"chorus.voix", 4}}), "Chorus, 4 voix, 5 ms") < SOUFFLE_DB);
}
ESSAI(mouvement_souffle_flanger) {
    const Reglages v = {{"flanger.vitesse", VITESSE_SOUFFLE}, {"flanger.retour", 0}};
    VERIFIER(pire_souffle("flanger", v, "Flanger") < SOUFFLE_DB);
    VERIFIER(pire_souffle("flanger", couleur::avec(v, {{"flanger.retard", 0.1}}), "Flanger, depuis 0,1 ms") < SOUFFLE_DB);
    VERIFIER(pire_souffle("flanger", couleur::avec(v, {{"flanger.forme", 1}}), "Flanger, triangle") < SOUFFLE_DB);
    VERIFIER(pire_souffle("flanger", couleur::avec(v, {{"flanger.retour", 50}}), "Flanger, retour 50 %") < SOUFFLE_DB);
}
ESSAI(mouvement_souffle_vibrato) {
    const Reglages v = {{"vibrato.vitesse", VITESSE_SOUFFLE}};
    VERIFIER(pire_souffle("vibrato", v, "Vibrato") < SOUFFLE_DB);
    VERIFIER(pire_souffle("vibrato", couleur::avec(v, {{"vibrato.profondeur", 200}}), "Vibrato, 200 cents") < SOUFFLE_DB);
    VERIFIER(pire_souffle("vibrato", couleur::avec(v, {{"vibrato.profondeur", 100}, {"vibrato.forme", 1}}), "Vibrato, triangle, 100 cents") < SOUFFLE_DB);
    // Les angles les plus nets : la hauteur saute, sans lissage.
    VERIFIER(pire_souffle("vibrato", couleur::avec(v, {{"vibrato.profondeur", 50}, {"vibrato.forme", 2}}), "Vibrato, carré, sans lissage") < SOUFFLE_DB);
    VERIFIER(pire_souffle("vibrato", couleur::avec(v, {{"vibrato.profondeur", 50}, {"vibrato.forme", 3}}), "Vibrato, scie, sans lissage") < SOUFFLE_DB);
}
ESSAI(mouvement_souffle_rotatif) {
    // Un rotor à la fois : ils ne tournent pas à la même vitesse. Le tambour tourne à 0,85 de l'allure.
    const Reglages pavillon = {{"rotatif.allure", 1}, {"rotatif.equilibre", 100}, {"rotatif.rapide", VITESSE_SOUFFLE}};
    const Reglages tambour = {{"rotatif.allure", 1}, {"rotatif.equilibre", 0}, {"rotatif.rapide", VITESSE_SOUFFLE / 0.85}};
    VERIFIER(pire_souffle("rotatif", pavillon, "Rotatif, le pavillon") < SOUFFLE_DB);
    VERIFIER(pire_souffle("rotatif", tambour, "Rotatif, le tambour") < SOUFFLE_DB);
}

// Le retard affiché est le vrai, entre deux échantillons aussi, en plus de celui qu'annonce l'effet.
ESSAI(mouvement_retards_justes) {
    double pire = SILENCE_DB;
    for (const double f : {44100.0, 48000.0, 96000.0})
        for (const double hz : {100.0, 1000.0, 7000.0, 15000.0})
            for (const double ms : {0.1, 0.337, 1.0, 9.4321}) {
                const Reglages r = {{"flanger.profondeur", 0}, {"flanger.retour", 0}, {"flanger.retard", ms}};
                pire = std::max(pire, ecart_db("flanger", r, hz, EffetNu("flanger", r, f).retard() + ms * 0.001 * f, 1, f));
            }
    std::printf("    Flanger immobile, contre un retard exact : %.0f dB au pire\n", pire);
    VERIFIER(pire < -100);
    const double base = EffetNu("chorus").retard();
    // Deux voix au même endroit s'ajoutent : √2.
    VERIFIER(ecart_db("chorus", {{"chorus.profondeur", 0}, {"chorus.retour", 0}, {"chorus.stereo", 0}, {"chorus.voix", 2}, {"chorus.retard", 17.77}}, 3000, base + 17.77 * 48, std::numbers::sqrt2, 48000) < -100);
    VERIFIER(ecart_db("vibrato", {{"vibrato.profondeur", 0}, {"vibrato.retard", 3.21}}, 3000, EffetNu("vibrato").retard() + 3.21 * 48, 1, 48000) < -100);
}

// Le peigne du Flanger avec son retour, contre la théorie : √(1 − r²) / |1 − r e^(−iωD)|, r = 0,96 à 100 %.
ESSAI(mouvement_peigne_du_flanger) {
    double pire = 0;
    for (const double retour : {-80.0, 50.0, 90.0})
        for (const double ms : {0.1, 0.5, 2.3}) {
            std::vector<double> hz = frequences_log(30, 18000, 60);
            const std::vector<double> db = couleur::reponse_db("flanger", {{"flanger.profondeur", 0}, {"flanger.retour", retour}, {"flanger.retard", ms}}, hz);
            const double r = 0.0096 * retour;
            for (std::size_t i = 0; i < hz.size(); i++) {
                const double theorie = 10 * std::log10((1 - r * r) / std::norm(1.0 - std::polar(r, -2 * PI * hz[i] * ms * 0.001)));
                pire = std::max(pire, std::fabs(db[i] - theorie));
            }
        }
    std::printf("    peigne du Flanger, contre la théorie : %.4f dB au pire\n", pire);
    VERIFIER(pire < 0.05);
}

// Le retard du Rotatif : celui d'un micro de côté, quand rien ne tourne.
ESSAI(mouvement_retard_du_rotatif) {
    for (const double f : {44100.0, 48000.0, 96000.0})
        for (const double saturation : {0.0, 3.0}) {
            const Reglages arrete = {{"rotatif.allure", 2}, {"rotatif.ecart", 100}, {"rotatif.saturation", saturation}};
            EffetNu e("rotatif", arrete, f);
            const Signal s = bruit(0.05, 16384, 4);
            const Signal t = e.passer(des_deux(s, f)).g;
            VERIFIER(retard_de(s, t, 512) == e.retard());
            // Et ce qui en sort ressemble à ce qui y entre, dans la bande que l'effet garde.
            EffetNu autre("rotatif", arrete, f);
            const Signal grave = sous_16_khz(s, f);
            VERIFIER(nul_db(grave, autre.passer(des_deux(grave, f)).g, autre.retard()) < -6);
        }
    for (const char* m : EFFETS)
        std::printf("    retard de %-8s : %d trames à 44,1 kHz, %d à 48, %d à 96\n", m, EffetNu(m, {}, 44100).retard(), EffetNu(m, {}, 48000).retard(), EffetNu(m, {}, 96000).retard());
}
