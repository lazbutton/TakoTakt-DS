// TakoTakt Atelier : les sons neufs des percussions, des bruitages, des textures, et les kits (S34).
//
// L'essai courant relit leurs fichiers et vérifie leur compte et leur forme. Le banc les rend et dit de chacun ce
// que personne n'a encore écouté : ce que fait chaque macro d'un bout à l'autre de sa course, ce qu'il perd en mono,
// le son dont il est le plus près, sa hauteur s'il est accordé, sa vie sur une note de dix secondes, son coût.
//
//   atelier-essais --banc s34                     tout
//   S34_SONS=pluie,impact atelier-essais --banc s34    seulement ceux-là (une part de l'identifiant suffit)
//   SONS_DOSSIER=… , SONS_FILS=5                   comme pour « sons_tous »
#include <algorithm>
#include <array>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <numbers>
#include <set>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "outils/fabriquer_sons.h"
#include "outils/mesurer_son.h"
#include "outils/son.h"
#include "outils/sons.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::outils;

namespace {

namespace id = reg::id;

const std::string SONS = std::getenv("SONS_DOSSIER") != nullptr ? std::getenv("SONS_DOSSIER") : std::string(ATELIER_VECTEURS) + "/../../sons";

const std::vector<SonLu>& tous() {
    static const std::vector<SonLu> sons = [] {
        std::vector<SonLu> s;
        std::string pourquoi;
        if (!lire_les_sons(SONS, s, pourquoi)) essais::echec(__FILE__, __LINE__, pourquoi);
        return s;
    }();
    return sons;
}
bool est_a_nous(const SonLu& s) {
    return s.son.ds.empty() && s.son.pousse_de.empty() && (s.son.famille == "percussions" || s.son.famille == "bruitages" || s.son.famille == "textures" || s.son.famille == "kits");
}

// Ceux dont la hauteur se joue : leur fondamentale doit tomber sur la note. L'autre nombre : l'harmonique qui la porte.
const std::map<std::string, int> ACCORDES = {{"percussions/acier", 1}, {"bruitages/sonar", 1},   {"textures/eole", 1},   {"textures/tuyaux", 1}, {"textures/mosaique", 1},
                                             {"textures/abysse", 1},   {"textures/boreale", 1}, {"textures/essaim", 1}, {"textures/lave", 1}};

double db(double p) { return p > 0 ? 10 * std::log10(p) : -200; }

// Le son vu par l'oreille : un tiers d'octave par ligne, vingt-cinq millisecondes par colonne, en dB. Les fenêtres se
// recouvrent : une frappe au début de l'une, où elle ne pèse rien, est au milieu de celle d'avant ou d'après.
constexpr int BANDES = 26;
constexpr std::size_t N = 2048, PAS = 1200, PAR_QUART = 10;
using Image = std::vector<std::array<double, BANDES>>;
Image image_de(const Stereo& s) {
    using C = std::complex<double>;
    static const std::vector<C> tours = [] {
        std::vector<C> w(N / 2);
        for (std::size_t k = 0; k < N / 2; k++) w[k] = std::polar(1.0, -2 * std::numbers::pi * static_cast<double>(k) / static_cast<double>(N));
        return w;
    }();
    Image im;
    std::vector<C> x(N);
    for (std::size_t de = 0; de + N <= s.g.size() + N / 2; de += PAS) {
        // La première fenêtre est centrée sur l'instant 0 : une attaque y pèse autant que le reste.
        // Les deux côtés d'un coup : l'un réel, l'autre imaginaire ; leur puissance s'ajoute case par case.
        for (std::size_t i = 0; i < N; i++) {
            const double w = 0.5 - 0.5 * std::cos(2 * std::numbers::pi * static_cast<double>(i) / static_cast<double>(N));
            const std::size_t ou = de + i - N / 2;
            x[i] = de + i >= N / 2 && ou < s.g.size() ? C(w * s.g[ou], w * s.d[ou]) : C{};
        }
        for (std::size_t i = 1, j = 0; i < N; i++) {
            std::size_t bit = N >> 1;
            for (; (j & bit) != 0; bit >>= 1) j ^= bit;
            j ^= bit;
            if (i < j) std::swap(x[i], x[j]);
        }
        for (std::size_t l = 2; l <= N; l <<= 1)
            for (std::size_t i = 0; i < N; i += l)
                for (std::size_t k = 0; k < l / 2; k++) {
                    const C u = x[i + k], v = x[i + k + l / 2] * tours[k * (N / l)];
                    x[i + k] = u + v;
                    x[i + k + l / 2] = u - v;
                }
        std::array<double, BANDES> b{};
        double f = 45;
        for (double& p : b) {
            const double jusque = f * std::cbrt(2.0);
            const auto a = std::max<std::size_t>(1, static_cast<std::size_t>(std::lround(f * N / FREQUENCE_MESURE)));
            const auto z = std::max(a + 1, static_cast<std::size_t>(std::lround(jusque * N / FREQUENCE_MESURE)));
            for (std::size_t k = a; k < std::min(z, N / 2); k++) p += 0.5 * (std::norm(x[k]) + std::norm(x[N - k]));
            p = db(p);
            f = jusque;
        }
        im.push_back(b);
    }
    return im;
}
// Ce qui sépare deux images, en dB : la moyenne des écarts là où l'un des deux s'entend (à moins de 45 dB du plus fort).
// « pointe » : celle du vingtième le plus changé. Une claque de dix millisecondes ne touche presque aucune case, et
// se voit là.
double distance(const Image& a, const Image& b, double* pointe = nullptr) {
    double fort = -200, somme = 0;
    int combien = 0;
    std::vector<double> ecarts;
    for (const Image* im : {&a, &b})
        for (const auto& t : *im)
            for (const double v : t) fort = std::max(fort, v);
    const double sol = fort - 45;
    for (std::size_t t = 0; t < std::min(a.size(), b.size()); t++)
        for (std::size_t k = 0; k < BANDES; k++) {
            if (std::max(a[t][k], b[t][k]) < sol) continue;
            ecarts.push_back(std::fabs(std::max(a[t][k], sol) - std::max(b[t][k], sol)));
            somme += ecarts.back();
            combien++;
        }
    if (pointe != nullptr) {
        const auto n = static_cast<std::ptrdiff_t>(ecarts.size() / 20 + 1);
        *pointe = 0;
        if (!ecarts.empty()) {
            std::partial_sort(ecarts.begin(), ecarts.begin() + std::min<std::ptrdiff_t>(n, static_cast<std::ptrdiff_t>(ecarts.size())), ecarts.end(), [](double x, double y) { return x > y; });
            for (std::ptrdiff_t i = 0; i < std::min<std::ptrdiff_t>(n, static_cast<std::ptrdiff_t>(ecarts.size())); i++) *pointe += ecarts[static_cast<std::size_t>(i)] / static_cast<double>(n);
        }
    }
    return combien > 0 ? somme / combien : 0;
}

// Ce qui reste d'un son moins un autre, sous le niveau du premier.
double nul(const Stereo& a, const Stereo& b) {
    double reste = 0, tout = 0;
    for (std::size_t i = 0; i < a.g.size(); i++) {
        reste += (a.g[i] - b.g[i]) * (a.g[i] - b.g[i]) + (a.d[i] - b.d[i]) * (a.d[i] - b.d[i]);
        tout += a.g[i] * a.g[i] + a.d[i] * a.d[i];
    }
    return reste > 0 ? db(reste / tout) : -400;
}

Stereo en_mono(const Stereo& s) {
    Stereo m = s;
    for (std::size_t i = 0; i < s.g.size(); i++) m.g[i] = m.d[i] = 0.5 * (s.g[i] + s.d[i]);
    return m;
}

// La place d'un son sur la carte, sans la part de son rang (« placesSurLaCarte », app/src/modele/sons.ts).
std::pair<double, double> place(const MesuresSon& m) {
    const auto borne = [](double v) { return std::clamp(v, 0.0, 1.0); };
    const double x = m.duree < 950 ? 0.5 * borne(std::log(std::max(m.duree, 14.0) / 14) / std::log(950.0 / 14))
                                   : 0.53 + 0.45 * borne(0.75 * std::log1p(m.attaque / 12) / std::log1p(70) + 0.5 * std::pow(borne((m.duree - 1000) / 1700), 0.6));
    return {x, borne(std::log(m.brillance / 80) / std::log(9500.0 / 80))};
}

// Une note de dix secondes, puis six pour s'éteindre : ce qu'une note d'une seconde ne dit pas d'une texture.
constexpr double LONGUE_S = 10, SUITE_LONGUE_S = 6;
struct Vie {
    double plein_s = 0;         // le temps d'arriver à 3 dB de son plus fort
    double volume_db = 0;       // l'écart type de son niveau, seconde à seconde passée la première, par quarts de seconde
    double couleur_oct = 0;     // celui du centre de son spectre
    double renouveau_db = 0;    // ce qui sépare deux de ses instants, à deux secondes d'écart
    double queue_s = 0;         // jusqu'à 30 dB sous son niveau, la note lâchée
};
Vie vie_de(const Stereo& s) {
    const Image im = image_de(s);
    const auto par_quart = [&](std::size_t q) {
        std::array<double, BANDES> somme{};
        for (std::size_t t = PAR_QUART * q; t < std::min(PAR_QUART * (q + 1), im.size()); t++)
            for (std::size_t k = 0; k < BANDES; k++) somme[k] += std::pow(10, im[t][k] / 10) / static_cast<double>(PAR_QUART);
        return somme;
    };
    std::vector<std::array<double, BANDES>> quarts;
    for (std::size_t q = 0; PAR_QUART * (q + 1) <= im.size(); q++) quarts.push_back(par_quart(q));
    std::vector<double> niveau, centre;
    double fort = 0;
    for (const auto& q : quarts) {
        double p = 0, poids = 0, c = 0;
        for (std::size_t k = 0; k < BANDES; k++) {
            p += q[k];
            poids += std::sqrt(q[k]);
            c += std::sqrt(q[k]) * static_cast<double>(k) / 3;
        }
        niveau.push_back(p);
        centre.push_back(poids > 0 ? c / poids : 0);
        fort = std::max(fort, p);
    }
    Vie v;
    std::size_t plein = 0;
    while (plein + 1 < niveau.size() && niveau[plein] < 0.5 * fort) plein++;
    v.plein_s = 0.25 * static_cast<double>(plein);
    const auto tenue = static_cast<std::size_t>(4 * LONGUE_S);
    const auto ecart_type = [&](auto valeur) {
        double m = 0, m2 = 0, n = 0;
        for (std::size_t q = 4; q < std::min(tenue, niveau.size()); q++) {
            const double x = valeur(q);
            m += x;
            m2 += x * x;
            n++;
        }
        return n > 0 ? std::sqrt(std::max(0.0, m2 / n - m * m / (n * n))) : 0;
    };
    v.volume_db = ecart_type([&](std::size_t q) { return std::max(db(niveau[q]), db(fort) - 45); });
    v.couleur_oct = ecart_type([&](std::size_t q) { return centre[q]; });
    double somme = 0;
    int combien = 0;
    for (std::size_t q = 4; q + 8 < std::min(tenue, quarts.size()); q++)
        for (std::size_t k = 0; k < BANDES; k++) {
            const double a = db(quarts[q][k]), b = db(quarts[q + 8][k]), sol = db(fort) - 40;
            if (std::max(a, b) < sol) continue;
            somme += std::fabs(std::max(a, sol) - std::max(b, sol));
            combien++;
        }
    v.renouveau_db = combien > 0 ? somme / combien : 0;
    std::size_t fin = niveau.size();
    while (fin > tenue && niveau[fin - 1] < 1e-3 * fort) fin--;
    v.queue_s = 0.25 * static_cast<double>(fin - tenue);
    return v;
}

struct EffetMacro {
    double ecart = 0;           // dB, l'image de la phrase contre celle du repos
    double pointe = 0;          // dB, le même là où il est le plus fort
    double intensite = 0;       // LU
    double largeur = 0;         // points
    double duree = 0;           // fois celle du repos
};
struct Releve34 {
    MesuresSon m;
    std::vector<std::array<EffetMacro, 2>> macros;      // à 0, à 100 %
    double mono = 0;            // LU perdues, les deux côtés réunis
    double hauteur = 1e9;       // cents, autour de sa note
    Vie vie;
    double cout = 0;            // part d'un cœur, sur la phrase
    double au_repos = -400;     // dB : ce que ses macros changent au repos, sous le son
    Image phrase_;
    std::array<double, FUTS> niveau{}, duree{};     // un kit, fût par fût : LUFS frappé chaque demi-seconde, ms
};

double duree_de(const Stereo& s) {
    double fort = 0;
    std::vector<double> e;
    for (std::size_t de = 0; de + 480 <= s.g.size(); de += 480) {
        double p = 0;
        for (std::size_t i = de; i < de + 480; i++) p += s.g[i] * s.g[i] + s.d[i] * s.d[i];
        e.push_back(p);
        fort = std::max(fort, p);
    }
    std::size_t fin = e.size();
    while (fin > 1 && e[fin - 1] < 1e-3 * fort) fin--;
    return static_cast<double>(fin);
}

Releve34 relever(const SonLu& lu) {
    const Son& s = lu.son;
    Releve34 r;
    r.m = mesurer(s);
    Stereo repos;
    const Partition ph = phrase(s);
    // Le moteur vide compte à part : ce coût est celui du son, ses notes et ses effets.
    static const double vide = banc::calcul_s([] { jouer(Son{}, {{}, 8}); }) / 8;
    r.cout = std::max(0.0, banc::calcul_s([&] { repos = jouer(s, ph); }) / ph.duree - vide);
    r.phrase_ = image_de(repos);
    Son sans = s;
    sans.macros.clear();
    std::erase_if(sans.fils, [](const FilSon& f) { return (f.source >= reg::source::macro1 && f.source <= reg::source::macro8) || (valeur_de(f.reglages, id::fil_via) >= 1 && valeur_de(f.reglages, id::fil_via) <= 8); });
    r.au_repos = nul(repos, jouer(sans, ph));
    r.mono = intensite_de(en_mono(repos)) - intensite_de(repos);
    const Partition une = s.kit() ? ph : une_note(s.note, 100, 1, 2);
    const double duree = duree_de(s.kit() ? repos : jouer(s, une));
    for (std::size_t k = 0; k < s.macros.size(); k++) {
        std::array<EffetMacro, 2> e;
        for (int bout = 0; bout < 2; bout++) {
            if (valeur_de(s.macros[k].reglages, id::macro_valeur) == 100.0 * bout) continue;
            Son t = s;
            poser(t.macros[k].reglages, id::macro_valeur, 100.0 * bout);
            const Stereo x = jouer(t, ph);
            EffetMacro& f = e[static_cast<std::size_t>(bout)];
            f.ecart = distance(r.phrase_, image_de(x), &f.pointe);
            f.intensite = intensite_de(x) - r.m.intensite;
            f.largeur = largeur_de(x) - r.m.largeur;
            f.duree = duree_de(s.kit() ? x : jouer(t, une)) / duree;
        }
        r.macros.push_back(e);
    }
    const auto accorde = ACCORDES.find(lu.id);
    if (accorde != ACCORDES.end()) {
        const Stereo x = jouer(s, une_note(s.note, 100, 1.5, 0));
        const double attendu = 440 * std::exp2((s.note - 69) / 12.0) * accorde->second;
        const std::size_t de = 2400;
        banc::Signal m;
        for (std::size_t i = de; i < x.g.size(); i++) m.push_back(0.5 * (x.g[i] + x.d[i]));
        r.hauteur = banc::cents(banc::hauteur_hz(m, FREQUENCE_MESURE, attendu), attendu);
    }
    for (int f = 0; s.kit() && f < FUTS; f++) {
        const auto k = static_cast<std::size_t>(f);
        Partition huit;
        for (int n = 0; n < 8; n++) huit.gestes.push_back({0.5 * n, f, 110});
        huit.duree = 4;
        r.niveau[k] = intensite_de(jouer(s, huit));
        r.duree[k] = 10 * duree_de(jouer(s, {{{0, f, 110}}, 4}));
    }
    if (s.famille == "textures") r.vie = vie_de(jouer(s, une_note(s.note, 100, LONGUE_S, SUITE_LONGUE_S)));
    return r;
}

bool demande(const SonLu& s) {
    const char* noms = std::getenv("S34_SONS");
    if (noms == nullptr) return true;
    std::string reste = noms;
    while (!reste.empty()) {
        const std::size_t v = reste.find(',');
        const std::string un = reste.substr(0, v);
        if (!un.empty() && s.id.find(un) != std::string::npos) return true;
        reste = v == std::string::npos ? "" : reste.substr(v + 1);
    }
    return false;
}

}  // namespace

// Ce que la fiche demande : le compte de chaque famille, des noms à eux, huit fûts par kit et deux charleys qui
// s'étouffent. Le reste (la forme d'un fichier, ses macros, l'index) est dans sons.cpp, pour tous les sons.
// Un son que l'utilisateur jette après l'avoir écouté : baisser son compte ici.
ESSAI(s34_le_compte_y_est) {
    std::map<std::string, int> compte;
    std::map<std::string, std::string> noms;
    for (const SonLu& s : tous()) {
        if (s.son.pousse_de.empty()) VERIFIER(noms.emplace(s.son.nom, s.id).second);
        if (est_a_nous(s)) compte[s.son.famille]++;
    }
    VERIFIER(compte["percussions"] == 10);
    VERIFIER(compte["bruitages"] == 6);
    VERIFIER(compte["textures"] == 16);
    VERIFIER(compte["kits"] == 8);
    for (const SonLu& s : tous()) {
        if (!s.son.kit()) continue;
        VERIFIER_TEXTE(s.son.famille, "kits");
        VERIFIER(s.son.futs.size() == FUTS);
        const double ferme = valeur_de(s.son.futs[2], id::fut_groupe), ouvert = valeur_de(s.son.futs[3], id::fut_groupe);
        VERIFIER(ferme > 0 && ferme == ouvert);
        for (std::size_t f = 0; f < s.son.futs.size(); f++) {
            VERIFIER(valeur_de(s.son.futs[f], id::fut_modele) >= 4);
            // La note MIDI d'un fût est au projet, pas au kit.
            VERIFIER(std::none_of(s.son.futs[f].begin(), s.son.futs[f].end(), [](const Valeur& v) { return v.id == id::fut_note; }));
        }
    }
}

// L'intensité de chaque fût d'un kit, frappé seul.
static std::array<double, FUTS> futs_seuls(const Son& kit) {
    std::array<double, FUTS> r{};
    for (int f = 0; f < FUTS; f++) {
        Partition p;
        for (int n = 0; n < 4; n++) p.gestes.push_back({0.5 * n, f, 110});
        p.duree = 2;
        r[static_cast<std::size_t>(f)] = intensite_de(jouer(kit, p));
    }
    return r;
}

// Un kit trop faible dont un fût est presque au bout de sa course : il monte sans que l'équilibre de ses fûts bouge.
ESSAI(s34_niveler_garde_l_equilibre_d_un_kit) {
    Son kit;
    kit.nom = "Kit d'essai";
    kit.famille = "kits";
    for (int f = 0; f < FUTS; f++) kit.futs.push_back({{id::fut_modele, 4}, {id::fut_corps_niveau, 25}, {id::fut_couleur_volume, f == 6 ? 40.0 : 10.0}});
    const double manque = niveler(kit);
    VERIFIER(manque > 1);
    VERIFIER_PROCHE(valeur_de(kit.futs[6], id::fut_couleur_volume), 100, 0.01);
    for (std::size_t f = 0; f < kit.futs.size(); f++)
        if (f != 6) VERIFIER_PROCHE(valeur_de(kit.futs[f], id::fut_couleur_volume), 25, 0.01);
}

// Des sons de la DS tels quels, qui portent la couleur de leurs couches (on ne l'entend pas), parmi des fûts de l'Atelier :
// le kit va à sa place, chaque fût baisse d'autant, et aucune couleur ne se réveille.
ESSAI(s34_niveler_un_kit_qui_a_des_sons_de_la_ds) {
    Son kit;
    kit.nom = "Kit d'essai";
    kit.famille = "kits";
    for (int f = 0; f < FUTS; f++) {
        if (f % 2 == 0) kit.futs.push_back({{id::fut_modele, f / 2.0}, {id::fut_couleur_saturation, 60}, {id::fut_couleur_aigus, -6}, {id::fut_couleur_volume, 55}});
        else kit.futs.push_back({{id::fut_modele, 4}, {id::fut_couleur_volume, 95}});
    }
    const Son depart = kit;
    const auto avant = futs_seuls(kit);
    VERIFIER(std::fabs(niveler(kit)) < 0.2);
    VERIFIER_PROCHE(intensite_de(jouer(kit, phrase(kit))), INTENSITE_VISEE, 0.2);
    const auto apres = futs_seuls(kit);
    VERIFIER(apres[0] < avant[0] - 1);
    for (std::size_t f = 1; f < apres.size(); f++) VERIFIER_PROCHE(apres[f] - avant[f], apres[0] - avant[0], 0.02);
    // Le son de la console, à un gain près : pas un timbre de plus.
    Partition p;
    p.gestes.push_back({0, 0, 110});
    p.duree = 1;
    const Stereo a = jouer(depart, p);
    Stereo b = jouer(kit, p);
    const double gain = std::pow(10, (avant[0] - apres[0]) / 20);
    for (std::vector<double>* cote : {&b.g, &b.d})
        for (double& x : *cote) x *= gain;
    const double reste = nul(a, b);
    std::printf("    un fût de la DS nivelé : %+.2f LU, à %.0f dB du son de la console\n", apres[0] - avant[0], reste);
    VERIFIER(reste < -60);
    VERIFIER(valeur_de(kit.futs[0], id::fut_couleur_saturation) == 60 && valeur_de(kit.futs[0], id::fut_couleur_aigus) == -6);
    // Une seconde fois : il est déjà à sa place.
    const Son une_fois = kit;
    VERIFIER(std::fabs(niveler(kit)) < 0.2);
    for (std::size_t f = 0; f < kit.futs.size(); f++) VERIFIER_PROCHE(valeur_de(kit.futs[f], id::fut_couleur_volume), valeur_de(une_fois.futs[f], id::fut_couleur_volume), 0.3);
}

// Des sons de la DS trop faibles : la console n'a rien au-dessus, ils restent tels quels et la commande dit ce qui manque.
ESSAI(s34_niveler_laisse_la_console_au_bout_de_sa_course) {
    Son kit;
    kit.nom = "Kit d'essai";
    kit.famille = "kits";
    for (int f = 0; f < FUTS; f++) kit.futs.push_back({{id::fut_modele, 0}, {id::fut_ds_volume, 30}});
    const std::string depart = ecrire_son(kit);
    VERIFIER(niveler(kit) > 1);
    VERIFIER_TEXTE(ecrire_son(kit), depart);
}

// L'attaque et la durée d'un kit sont celles de ses fûts, pas celles de sa phrase : sur la carte, il est parmi les
// sons percutés, même si sa caisse, au deuxième temps, est plus forte que son kick.
ESSAI(s34_un_kit_dure_ce_que_durent_ses_futs) {
    Son kit;
    kit.nom = "Kit d'essai";
    kit.famille = "kits";
    for (int f = 0; f < FUTS; f++) kit.futs.push_back({{id::fut_modele, 4}, {id::fut_corps_declin, 200}, {id::fut_bruit_actif, 0}, {id::fut_couleur_volume, f == 1 ? 80.0 : 40.0}});
    const MesuresSon m = mesurer(kit);
    VERIFIER(m.attaque < 20);
    const double court = m.duree;
    VERIFIER(court > 50 && court < 200);
    for (auto& f : kit.futs) poser(f, id::fut_corps_declin, 800);
    VERIFIER(mesurer(kit).duree > 2.5 * court);
}

BANC(s34_chaque_son_et_ses_macros) {
    std::vector<std::size_t> rangs;
    for (std::size_t i = 0; i < tous().size(); i++)
        if (est_a_nous(tous()[i]) && demande(tous()[i])) rangs.push_back(i);
    struct Travail {
        const std::vector<std::size_t>& rangs;
        std::vector<Releve34> r;
    } t{rangs, std::vector<Releve34>(rangs.size())};
    const char* fils = std::getenv("SONS_FILS");
    a_plusieurs(static_cast<int>(rangs.size()), fils != nullptr ? std::atoi(fils) : 3, [](void* moi, int i) {
        auto& x = *static_cast<Travail*>(moi);
        x.r[static_cast<std::size_t>(i)] = relever(tous()[x.rangs[static_cast<std::size_t>(i)]]);
    }, &t);
    int muettes = 0, fortes = 0;
    for (std::size_t i = 0; i < rangs.size(); i++) {
        const SonLu& s = tous()[rangs[i]];
        const Releve34& r = t.r[i];
        std::printf("\n    %s « %s » : attaque %.0f ms, durée %.0f ms, brillance %.0f Hz, largeur %.1f %%, %.2f LUFS, crête %.1f dB ; continu %.0f dB ; coût %.1f %%\n", s.id.c_str(),
                    s.son.description.c_str(), r.m.attaque, r.m.duree, r.m.brillance, r.m.largeur, r.m.intensite, r.m.crete, r.m.continu, 100 * r.cout);
        std::printf("      en mono : %+.1f LU ; macros au repos : %.0f dB", r.mono, r.au_repos);
        VERIFIER(r.au_repos < -100);
        if (r.hauteur < 1e8) std::printf(" ; hauteur : %+.1f c", r.hauteur);
        if (s.son.famille == "textures")
            std::printf(" ; dix secondes : pleine en %.2f s, volume ±%.1f dB, couleur ±%.2f oct., renouveau %.1f dB, queue %.2f s", r.vie.plein_s, r.vie.volume_db, r.vie.couleur_oct, r.vie.renouveau_db,
                        r.vie.queue_s);
        if (s.son.kit()) {
            static constexpr const char* NOMS[FUTS] = {"Kick", "Caisse", "Charley", "Ouvert", "Clap", "Tom", "Perc", "Ride"};
            std::printf("\n     ");
            for (std::size_t f = 0; f < FUTS; f++) std::printf(" %s A%.0f %+.1f LU %.0f ms ;", NOMS[f], valeur_de(s.son.futs[f], id::fut_modele) - 3, r.niveau[f] - r.niveau[0], r.duree[f]);
        }
        // Le plus proche de sa famille : parmi ceux de ce tour, et sur la carte.
        double pres = 1e9, carte = 1e9;
        std::string qui, qui_carte;
        const auto ici = place(r.m);
        for (std::size_t j = 0; j < rangs.size(); j++) {
            const SonLu& o = tous()[rangs[j]];
            if (j == i || o.son.famille != s.son.famille) continue;
            const double d = distance(r.phrase_, t.r[j].phrase_);
            if (d < pres) pres = d, qui = o.id;
            const auto la = place(t.r[j].m);
            const double c = std::hypot(ici.first - la.first, ici.second - la.second);
            if (c < carte) carte = c, qui_carte = o.id;
        }
        if (!qui.empty()) std::printf("\n      le plus proche : %s à %.1f dB ; sur la carte : %s à %.3f", qui.c_str(), pres, qui_carte.c_str(), carte);
        std::printf("\n");
        for (std::size_t k = 0; k < r.macros.size(); k++) {
            const auto& [bas, haut] = r.macros[k];
            const bool muette = std::max(bas.ecart, haut.ecart) < 1 && std::max(bas.pointe, haut.pointe) < 6;
            const bool forte = std::max(std::fabs(bas.intensite), std::fabs(haut.intensite)) > 3;
            muettes += muette ? 1 : 0;
            fortes += forte ? 1 : 0;
            std::printf("      %-13s", s.son.macros[k].nom.c_str());
            if (valeur_de(s.son.macros[k].reglages, id::macro_valeur) > 0) std::printf("  à 0 : %4.1f dB (%.0f) %+5.1f LU %+6.1f pt ×%.2f", bas.ecart, bas.pointe, bas.intensite, bas.largeur, bas.duree);
            std::printf("  à 100 : %4.1f dB (%.0f) %+5.1f LU %+6.1f pt ×%.2f%s%s\n", haut.ecart, haut.pointe, haut.intensite, haut.largeur, haut.duree, muette ? "   NE FAIT RIEN" : "", forte ? "   SORT DE ±3 LU" : "");
        }
    }
    std::printf("\n    %zu sons ; %d macros sans effet, %d qui sortent de ±3 LU\n", rangs.size(), muettes, fortes);
    VERIFIER(muettes == 0);
    VERIFIER(fortes == 0);
}
