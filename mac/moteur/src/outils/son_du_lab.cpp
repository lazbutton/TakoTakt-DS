// TakoTakt Atelier : écrire un son du Lab (voir son_du_lab.h).
#include "outils/son_du_lab.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <numbers>
#include <utility>

#include "ds/console.h"

extern "C" {
#include "fichier_son.h"
}

namespace atelier::outils {

namespace {

// La fonction de Bessel d'une fenêtre de Kaiser.
double bessel(double x) {
    double somme = 1, terme = 1;
    for (int k = 1; terme > 1e-12 * somme; k++) {
        terme *= (x / 2 / k) * (x / 2 / k);
        somme += terme;
    }
    return somme;
}

}  // namespace

Onde relire(const Onde& o, double debut, std::size_t combien, double vers, bool tourne) {
    Onde r;
    r.frequence = vers;
    const auto n = static_cast<std::ptrdiff_t>(o.trames());
    if (n == 0) return r;
    // Sa coupure : au milieu de ce qui sépare neuf dixièmes de la bande de sa fin.
    const double pas = o.frequence / vers, bande = std::min(1.0, 1 / pas), coupure = 0.95 * bande;
    constexpr double BETA = 9;                  // 90 dB
    const double demi = 60 / bande, sommet = bessel(BETA);
    // La fenêtre et le sinus, tous les 512es de trame : la suite se lit en ligne droite entre deux.
    constexpr int FIN = 512;
    std::vector<double> noyau(static_cast<std::size_t>(std::ceil(demi) * FIN) + 2, 0.0);
    for (std::size_t i = 0; i < noyau.size(); i++) {
        const double x = static_cast<double>(i) / FIN, u = x / demi, y = std::numbers::pi * coupure * x;
        if (u < 1) noyau[i] = coupure * (i == 0 ? 1 : std::sin(y) / y) * bessel(BETA * std::sqrt(1 - u * u)) / sommet;
    }
    const auto coefficient = [&](double x) {
        const double p = std::fabs(x) * FIN;
        const auto i = static_cast<std::size_t>(p);
        return i + 1 < noyau.size() ? noyau[i] + (noyau[i + 1] - noyau[i]) * (p - static_cast<double>(i)) : 0.0;
    };
    for (int c = 0; c < 2; c++) {
        if (o.cotes[c].empty()) continue;
        r.cotes[c].resize(combien);
        for (std::size_t i = 0; i < combien; i++) {
            const double la = debut + static_cast<double>(i) * pas;
            const auto de = static_cast<std::ptrdiff_t>(std::ceil(la - demi)), a = static_cast<std::ptrdiff_t>(std::floor(la + demi));
            double somme = 0;
            for (std::ptrdiff_t k = de; k <= a; k++) {
                const std::ptrdiff_t ou = tourne ? ((k % n) + n) % n : k;
                if (ou < 0 || ou >= n) continue;
                somme += o.cotes[c][static_cast<std::size_t>(ou)] * coefficient(static_cast<double>(k) - la);
            }
            r.cotes[c][i] = somme;
        }
    }
    return r;
}

double crete_de(const Onde& o) {
    double c = 0;
    for (const auto& cote : o.cotes)
        for (const double x : cote) c = std::max(c, std::fabs(x));
    return c;
}

bool a_deux_cotes(const Onde& o) {
    if (o.cotes[1].empty()) return false;
    double somme = 0, difference = 0;
    for (std::size_t i = 0; i < o.trames(); i++) {
        const double m = o.cotes[0][i] + o.cotes[1][i], s = o.cotes[0][i] - o.cotes[1][i];
        somme += m * m;
        difference += s * s;
    }
    return difference > 1e-4 * somme;
}

Onde en_mono(Onde o) {
    if (o.cotes[1].empty()) return o;
    for (std::size_t i = 0; i < o.trames(); i++) o.cotes[0][i] = 0.5 * (o.cotes[0][i] + o.cotes[1][i]);
    o.cotes[1].clear();
    return o;
}

double frequence_du_lab(bool pleine) { return pleine ? ds::FREQUENCE_DS : ds::FREQUENCE_DS / 2; }

std::vector<std::uint8_t> ecrire_son_du_lab(const std::string& nom, const patch_t& patch, std::span<const ZoneDuLab> zones, bool pleine, double gain) {
    if (zones.empty() || zones.size() > FSON_ZONES_MAX) return {};
    fson_sample_t s{};
    s.frequence = pleine ? FSON_FREQ_HAUTE : FSON_FREQ_BASSE;
    s.canaux = zones[0].onde.cotes[1].empty() ? 1 : 2;
    s.nb_zones = static_cast<std::uint8_t>(zones.size());
    std::vector<std::vector<std::int16_t>> ech(zones.size());
    fson_son_t son{};
    son.nom = nom.c_str();
    son.patch = &patch;
    son.sample = &s;
    for (std::size_t z = 0; z < zones.size(); z++) {
        const Onde& o = zones[z].onde;
        for (std::size_t i = 0; i < o.trames(); i++)
            for (int c = 0; c < s.canaux; c++) ech[z].push_back(static_cast<std::int16_t>(std::clamp(std::lround(32767 * gain * o.cotes[c][i]), -32768L, 32767L)));
        const auto note = static_cast<std::uint8_t>(zones[z].note);
        s.zones[z] = {note, 0, z + 1 == zones.size() ? static_cast<std::uint8_t>(127) : note, static_cast<std::uint32_t>(o.trames()), 0};
        son.zones[z] = ech[z].data();
    }
    std::vector<std::uint8_t> r;
    const fson_etat_t etat = fson_ecrire(&son, [](void* ctx, const void* octets, std::uint32_t n) {
        const auto* b = static_cast<const std::uint8_t*>(octets);
        auto& vers = *static_cast<std::vector<std::uint8_t>*>(ctx);
        vers.insert(vers.end(), b, b + n);
        return true;
    }, &r);
    if (etat != FSON_OK) r.clear();
    return r;
}

std::uint32_t poids_du_son_du_lab(std::span<const std::uint8_t> fichier) {
    struct Vue {
        std::span<const std::uint8_t> o;
    } vue{fichier};
    fson_entete_t e;
    const fson_etat_t etat = fson_lire_entete([](void* ctx, std::uint32_t ou, void* vers, std::uint32_t n) {
        const auto& v = *static_cast<const Vue*>(ctx);
        if (ou > v.o.size() || n > v.o.size() - ou) return false;
        std::memcpy(vers, v.o.data() + ou, n);
        return true;
    }, &vue, static_cast<std::uint32_t>(fichier.size()), &e);
    return etat == FSON_OK && e.forme != 0 ? e.poids : 0;
}

}  // namespace atelier::outils
