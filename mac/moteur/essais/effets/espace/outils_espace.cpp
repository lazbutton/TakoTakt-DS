// TakoTakt Atelier : ce que les essais des effets d'espace ont en commun (voir outils_espace.h).
#include "effets/espace/outils_espace.h"

#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

namespace atelier::banc::espace {

Son impulsion(double secondes, double gauche, double droite, double frequence) {
    Son s;
    s.frequence = frequence;
    s.g.assign(static_cast<std::size_t>(secondes * frequence), 0.0);
    s.d = s.g;
    s.g[0] = gauche;
    s.d[0] = droite;
    return s;
}

Raie raie(const Signal& s, std::size_t debut, std::size_t n, double hz, double frequence) {
    double c = 0, q = 0;
    for (std::size_t i = 0; i < n && debut + i < s.size(); i++) {
        const double a = 2 * PI * hz * static_cast<double>(i) / frequence;
        c += s[debut + i] * std::cos(a);
        q += s[debut + i] * std::sin(a);
    }
    return {std::hypot(c, q), std::atan2(q, c) / (2 * PI)};
}

std::size_t plus_fort(const Signal& s, std::size_t debut) {
    std::size_t ou = debut;
    for (std::size_t i = debut; i < s.size(); i++)
        if (std::fabs(s[i]) > std::fabs(s[ou])) ou = i;
    return ou;
}

namespace {

// Un réglage passe par ces valeurs dans un effet déjà posé (un moteur coûte cher à faire : un seul sert pour
// tous les réglages), sous un sinus grave qui continue d'un appel à l'autre.
Clic passer_par(couleur::Passage& p, std::size_t& phase, const std::string& id, const std::vector<double>& valeurs) {
    constexpr std::size_t TENU = 150 * TOUR, FENETRE = 40 * TOUR;
    Signal sortie;
    for (std::size_t e = 0; e <= valeurs.size(); e++) {
        p.regler(id, valeurs[e == 0 ? 0 : e - 1]);
        Signal morceau(TENU);
        for (double& v : morceau) v = 0.25 * std::sin(2 * PI * 110 * static_cast<double>(phase++ % 48000) / 48000);
        const Signal g = p.passer(des_deux(morceau)).g;
        sortie.insert(sortie.end(), g.begin(), g.end());
    }
    auto bout = [&](std::size_t de, std::size_t a) { return Signal(sortie.begin() + static_cast<std::ptrdiff_t>(de), sortie.begin() + static_cast<std::ptrdiff_t>(a)); };
    Clic pire{id};
    for (std::size_t e = 2; e <= valeurs.size(); e++) {
        const std::size_t ou = e * TENU;
        const double crete = niveaux(bout(ou - FENETRE, ou + TENU)).crete_db;
        const double pendant = cassure_db(bout(ou, ou + FENETRE)) - crete;
        const double etabli = std::max(cassure_db(bout(ou - FENETRE, ou)), cassure_db(bout(ou + TENU - FENETRE, ou + TENU))) - crete;
        // Le pire : le changement qui ajoute le plus à ce que les états établis ont déjà.
        if (e == 2 || (pendant > etabli + 6 && pendant > pire.pendant_db) || (pire.pendant_db <= pire.etabli_db + 6 && pendant - etabli > pire.pendant_db - pire.etabli_db)) {
            pire.pendant_db = pendant;
            pire.etabli_db = etabli;
            pire.de = valeurs[e - 2];
            pire.vers = valeurs[e - 1];
        }
    }
    return pire;
}

}  // namespace

Clic clic_en_passant_par(const std::string& module, const Reglages& reglages, const std::string& id, const std::vector<double>& valeurs) {
    couleur::Passage p(module, reglages);
    std::size_t phase = 0;
    return passer_par(p, phase, id, valeurs);
}

Clic pire_clic(const std::string& module, const Reglages& reglages, const std::string& sauf) {
    // Comme clics() de la couleur : un réglage continu va d'un bout à l'autre de sa course et revient, un choix
    // ou une bascule passe par toutes ses valeurs. Celui qu'on ne compte pas n'est pas joué.
    Clic pire;
    couleur::Passage p(module, reglages);
    std::size_t phase = 0;
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
        const reg::Reglage& r = reg::REGLAGES[i];
        if (!std::string_view(r.id).starts_with(module + ".") || r.retire || sauf == r.id) continue;
        std::vector<double> valeurs;
        if (r.genre == reg::Genre::continu) valeurs = {r.min, r.max, r.defaut, r.min};
        else
            for (double v = r.min; v <= r.max; v++) {
                valeurs.push_back(v);
                valeurs.push_back(r.max + r.min - v);
            }
        const Clic c = passer_par(p, phase, r.id, valeurs);
        if (c.pendant_db > c.etabli_db + 6 && c.pendant_db > pire.pendant_db) pire = c;
        // Il reprend sa valeur de départ pour la suite.
        double depart = r.defaut;
        for (const auto& [id, valeur] : reglages)
            if (id == r.id) depart = valeur;
        p.regler(r.id, depart);
    }
    return pire;
}

double commun(const std::string& module, const Reglages& reglages, double clic_db, const std::string& sauf) {
    const MesuresEffet m = mesurer_effet(module, reglages);
    VERIFIER(m.nul_a_zero_db < -120);
    VERIFIER(m.coupe_db < -120);
    VERIFIER(m.denormaux == 0);
    VERIFIER(m.retard_annonce == EffetNu(module, reglages).retard());
    const Clic pire = pire_clic(module, reglages, sauf);
    VERIFIER(pire.pendant_db < clic_db);
    if (pire.reglage.empty())
        std::printf("    %-10s nul %.0f dB, retard %d, aucun changement ne casse le son plus que lui-même, coût %.2f %%\n", module.c_str(), m.nul_a_zero_db, m.retard_annonce,
                    100 * m.cout);
    else
        std::printf("    %-10s nul %.0f dB, retard %d, pire cassure %.0f dB (%s, établi %.0f), coût %.2f %%\n", module.c_str(), m.nul_a_zero_db, m.retard_annonce, pire.pendant_db,
                    pire.reglage.c_str(), pire.etabli_db, 100 * m.cout);
    return m.cout;
}

void secouer(const std::string& module, double plafond) {
    std::uint64_t premiere = 0;
    for (int fois = 0; fois < 2; fois++) {
        couleur::Passage p(module);
        Hasard h(99);
        Empreinte e;
        double crete = 0;
        for (int tour = 0; tour < 90; tour++) {
            for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
                const reg::Reglage& r = reg::REGLAGES[i];
                if (!std::string(r.id).starts_with(module + ".") || h.unite() < 0.5) continue;
                const double u = h.unite();
                p.regler(r.id, reg::de_norme(r, u < 0.15 ? 0 : (u > 0.85 ? 1 : u)));
            }
            const Son s = p.passer(des_deux(tour % 7 == 6 ? silence(2048) : bruit(tour % 5 == 0 ? 8 : 0.7, 2048, static_cast<std::uint64_t>(tour))));
            for (const Signal* c : {&s.g, &s.d})
                for (const double v : *c) crete = std::isfinite(v) ? std::max(crete, std::fabs(v)) : 1e300;
            e.ajouter(s.g.data(), s.g.size());
            e.ajouter(s.d.data(), s.d.size());
        }
        VERIFIER(crete < plafond);
        if (fois == 0) premiere = e.valeur();
        else VERIFIER(e.valeur() == premiere);
    }
}


namespace {

using Complexe = std::complex<double>;

// Une transformée de Fourier sur place ; « sens » : −1 à l'aller, +1 au retour (sans la division).
void fourier(std::vector<Complexe>& x, int sens) {
    const std::size_t n = x.size();
    for (std::size_t i = 1, j = 0; i < n; i++) {
        std::size_t bit = n >> 1;
        for (; (j & bit) != 0; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(x[i], x[j]);
    }
    for (std::size_t pas = 2; pas <= n; pas <<= 1) {
        const Complexe w1 = std::polar(1.0, sens * 2 * PI / static_cast<double>(pas));
        for (std::size_t i = 0; i < n; i += pas) {
            Complexe w = 1;
            for (std::size_t k = 0; k < pas / 2; k++) {
                const Complexe a = x[i + k], b = x[i + k + pas / 2] * w;
                x[i + k] = a + b;
                x[i + k + pas / 2] = a - b;
                w *= w1;
            }
        }
    }
}

// Les deux points où une décroissance passe ces niveaux.
std::pair<std::size_t, std::size_t> entre(const Signal& d, double haut_db, double bas_db) {
    std::size_t a = 0, b = d.size() - 1;
    while (a < d.size() && d[a] > haut_db) a++;
    b = a;
    while (b + 1 < d.size() && d[b] > bas_db) b++;
    return {a, b};
}

// La droite qui résume un morceau d'une décroissance : sa pente (par trame) et sa valeur au début.
std::pair<double, double> droite(const Signal& d, std::size_t a, std::size_t b) {
    double sx = 0, sy = 0, sxx = 0, sxy = 0;
    const auto n = static_cast<double>(b - a);
    for (std::size_t i = a; i < b; i++) {
        const auto x = static_cast<double>(i - a);
        sx += x;
        sy += d[i];
        sxx += x * x;
        sxy += x * d[i];
    }
    const double pente = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    return {pente, (sy - pente * sx) / n};
}

}  // namespace

double poids_bande(double hz, double de_hz, double a_hz) {
    const double bord = 0.1 * (a_hz - de_hz);
    if (hz <= de_hz - bord || hz >= a_hz + bord) return 0;
    double p = 1;
    if (hz < de_hz + bord) p = 0.5 - 0.5 * std::cos(PI * (hz - (de_hz - bord)) / (2 * bord));
    if (hz > a_hz - bord) p = 0.5 - 0.5 * std::cos(PI * ((a_hz + bord) - hz) / (2 * bord));
    return p * p;
}

Signal bande(const Signal& s, double de_hz, double a_hz, double frequence) {
    // Deux fois la longueur : une bande étroite sonne longtemps, et ce qui déborderait de la fin reviendrait au début.
    std::size_t n = 1;
    while (n < 2 * s.size()) n <<= 1;
    std::vector<Complexe> x(n);
    for (std::size_t i = 0; i < s.size(); i++) x[i] = s[i];
    fourier(x, -1);
    for (std::size_t k = 0; k <= n / 2; k++) {
        const double p = std::sqrt(poids_bande(static_cast<double>(k) * frequence / static_cast<double>(n), de_hz, a_hz));
        x[k] *= p;
        if (k > 0 && k < n / 2) x[n - k] *= p;
    }
    fourier(x, 1);
    Signal r(s.size());
    for (std::size_t i = 0; i < r.size(); i++) r[i] = x[i].real() / static_cast<double>(n);
    return r;
}

Signal reste_db(const Signal& s) {
    Signal r(s.size());
    double somme = 0;
    for (std::size_t i = s.size(); i-- > 0;) {
        somme += s[i] * s[i];
        r[i] = somme;
    }
    const double tout = r.empty() || r[0] <= 0 ? 1 : r[0];
    for (double& v : r) v = v > 0 ? 10 * std::log10(v / tout) : SILENCE_DB;
    return r;
}

double duree_de(const Signal& d, double frequence, double haut_db, double bas_db) {
    const auto [a, b] = entre(d, haut_db, bas_db);
    if (b < a + 8) return 0;
    return -60 / (droite(d, a, b).first * frequence);
}

double ecart_a_la_droite(const Signal& d, double haut_db, double bas_db) {
    const auto [a, b] = entre(d, haut_db, bas_db);
    if (b < a + 8) return 0;
    const auto [pente, depart] = droite(d, a, b);
    double pire = 0;
    for (std::size_t i = a; i < b; i++) pire = std::max(pire, std::fabs(d[i] - (depart + pente * static_cast<double>(i - a))));
    return pire;
}

}  // namespace atelier::banc::espace
