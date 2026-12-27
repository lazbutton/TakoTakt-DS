// TakoTakt Atelier : les mesures communes aux essais de la dynamique (voir outils_dynamique.h).
#include "effets/dynamique/outils_dynamique.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <numbers>
#include <string_view>

#include "noyau/outils.h"

namespace atelier::essais_dynamique {

using namespace atelier::banc;

namespace {

constexpr double PI = std::numbers::pi;

std::uint8_t sorte_de(const std::string& module) {
    const reg::Reglage* r = reg::trouver(std::string_view(module + ".melange"));
    return r != nullptr ? static_cast<std::uint8_t>(r->code >> 8) : 0;
}

}  // namespace

double vraie_crete_db(const Signal& s) {
    typedef double Huit __attribute__((vector_size(64)));
    constexpr int D = 128, POINTS = 32, PAQUETS = POINTS / 8;
    static const std::vector<Huit> h = [] {
        std::vector<Huit> t(static_cast<std::size_t>(2 * D * PAQUETS));
        for (int k = -D + 1; k <= D; k++)
            for (int j = 0; j < POINTS; j++) {
                const double x = k - static_cast<double>(j) / POINTS, u = PI * x / D;
                const double f = 0.355768 + 0.487396 * std::cos(u) + 0.144232 * std::cos(2 * u) + 0.012604 * std::cos(3 * u);
                t[static_cast<std::size_t>((k + D - 1) * PAQUETS + j / 8)][j % 8] = (x == 0 ? 1 : std::sin(PI * x) / (PI * x)) * f;
            }
        return t;
    }();
    // Des zéros avant et après : une crête au bord compte aussi.
    Signal t(D, 0.0);
    t.insert(t.end(), s.begin(), s.end());
    t.insert(t.end(), D + 1, 0.0);
    double haut = 0;
    for (double x : t) haut = std::max(haut, std::fabs(x));
    const double plancher = 0.6 * haut;      // ailleurs, rien ne monte jusqu'à la crête
    for (std::size_t i = D; i + D + 1 < t.size(); i++) {
        if (std::max({std::fabs(t[i - 1]), std::fabs(t[i]), std::fabs(t[i + 1]), std::fabs(t[i + 2])}) < plancher) continue;
        Huit y[PAQUETS] = {};
        for (int k = 0; k < 2 * D; k++)
            for (int p = 0; p < PAQUETS; p++) y[p] += h[static_cast<std::size_t>(k * PAQUETS + p)] * t[i + static_cast<std::size_t>(k) - D + 1];
        for (const Huit& v : y)
            for (int j = 0; j < 8; j++) haut = std::max(haut, std::fabs(v[j]));
    }
    return en_db(haut);
}

Banc::Banc(const std::string& module, const Reglages& reglages, double frequence)
    : frequence_(frequence), moteur_(OptionsAtelier{frequence, 0, 1}) {
    moteur_.projet_debut();
    moteur_.poser_effet(GENERAL, 0, sorte_de(module));
    for (const auto& [id, valeur] : reglages) regler(id, valeur);
    moteur_.projet_fin();
    passer(Signal(TOUR * 16, 0.0));
}

void Banc::regler(const std::string& id, double valeur) {
    if (const reg::Reglage* r = reg::trouver(std::string_view(id))) moteur_.regler(GENERAL, 0, r->code, valeur);
}

Son Banc::passer(const Signal& gauche, const Signal& droite) {
    const std::size_t n = gauche.size() / TOUR * TOUR;
    Signal tampon(2 * n);
    for (std::size_t i = 0; i < n; i++) {
        tampon[2 * i] = gauche[i];
        tampon[2 * i + 1] = droite[i];
    }
    moteur_.ajouter(tampon.data(), n);
    moteur_.ramasser();
    Son s;
    s.frequence = frequence_;
    s.g.resize(n);
    s.d.resize(n);
    for (std::size_t i = 0; i < n; i++) {
        s.g[i] = tampon[2 * i];
        s.d[i] = tampon[2 * i + 1];
    }
    return s;
}

double cassure_en_reglant(const std::string& module, const Reglages& reglages, const std::string& id) {
    constexpr std::size_t PAS = 9600;       // 0,2 s : 22 périodes
    const Signal tout = sinus(110, 0.25, 48000, 5 * PAS);
    auto part = [&](std::size_t k) { return Signal(tout.begin() + static_cast<std::ptrdiff_t>(k * PAS), tout.begin() + static_cast<std::ptrdiff_t>((k + 1) * PAS)); };
    Banc b(module, reglages);
    b.passer(part(0));
    Signal sortie = b.passer(part(1));
    double pire = SILENCE_DB;
    const reg::Reglage* r = id.empty() ? nullptr : reg::trouver(std::string_view(id));
    const double valeurs[3] = {r != nullptr ? r->min : 0, r != nullptr ? r->max : 0, r != nullptr ? r->defaut : 0};
    for (std::size_t k = 0; k < 3; k++) {
        if (r != nullptr) b.regler(id, valeurs[k]);
        const Signal suite = b.passer(part(2 + k));
        pire = std::max(pire, cassure_db(suite) - std::max(niveaux(suite).crete_db, niveaux(sortie).crete_db));
        sortie = suite;
    }
    return pire;
}

std::vector<std::string> reglages_continus(const std::string& module) {
    std::vector<std::string> ids;
    const std::uint8_t sorte = sorte_de(module);
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
        const reg::Reglage& r = reg::REGLAGES[i];
        if ((r.code >> 8) == sorte && r.genre == reg::Genre::continu && !r.retire && std::string(r.id) != module + ".melange") ids.emplace_back(r.id);
    }
    return ids;
}

Signal gain_au_fil_db(const Signal& entree, const Signal& sortie, int retard) {
    const std::size_t n = sortie.size() - static_cast<std::size_t>(retard);
    Signal gain(n, 0.0);
    double la = 0;
    for (std::size_t i = 0; i < n; i++) {
        // La crête des quelques trames d'autour donne l'échelle du moment.
        double haut = 0;
        for (std::size_t k = i > 6 ? i - 6 : 0; k < std::min(n, i + 7); k++) haut = std::max(haut, std::fabs(entree[k]));
        if (haut > 0 && std::fabs(entree[i]) > 0.5 * haut) la = en_db(std::fabs(sortie[i + static_cast<std::size_t>(retard)] / entree[i]));
        gain[i] = la;
    }
    return gain;
}

long passe(const Signal& s, std::size_t de, double valeur, bool monte) {
    for (std::size_t i = de; i < s.size(); i++)
        if (monte ? s[i] >= valeur : s[i] <= valeur) return static_cast<long>(i);
    return -1;
}

Signal kick(double secondes, double bpm, double frequence) {
    Signal s(static_cast<std::size_t>(secondes * frequence));
    const auto pas = static_cast<std::size_t>(60 / bpm * frequence);
    for (std::size_t i = 0; i < s.size(); i++) {
        const double t = static_cast<double>(i % pas) / frequence;
        s[i] = 0.9 * std::sin(2 * PI * (48 * t + 5 * (1 - std::exp(-35 * t)))) * std::exp(-12 * t);
    }
    return s;
}

Signal basse(double hz, double secondes, double frequence) {
    Signal s(static_cast<std::size_t>(secondes * frequence));
    for (int k = 1; k * hz < 4000; k++) {
        const Signal h = sinus(k * hz, 0.35 / k / std::sqrt(1 + std::pow(k * hz / 600, 4)), frequence, s.size());
        for (std::size_t i = 0; i < s.size(); i++) s[i] += h[i];
    }
    return s;
}

Signal bruit_borne(double amplitude, double secondes, double coupure_hz, std::uint64_t graine) {
    constexpr int L = 300;
    const double f = 2 * coupure_hz / 48000;
    Signal h;
    for (int k = -L; k <= L; k++) {
        const double u = PI * k / L, x = PI * f * k;
        h.push_back(f * (k == 0 ? 1 : std::sin(x) / x) * (0.42 + 0.5 * std::cos(u) + 0.08 * std::cos(2 * u)));
    }
    const Signal b = bruit(amplitude, static_cast<std::size_t>(secondes * 48000) + 2 * L, graine);
    Signal s(b.size() - 2 * L);
    for (std::size_t i = 0; i < s.size(); i++)
        for (std::size_t k = 0; k < h.size(); k++) s[i] += h[k] * b[i + k];
    return s;
}

}  // namespace atelier::essais_dynamique
