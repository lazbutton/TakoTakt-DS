// TakoTakt Atelier : les nappes, les claviers et les cloches de l'Atelier (S32), jugés à la mesure. Personne ne les a
// entendus en les écrivant : ce banc dit, son par son, ce que les mesures de la sonothèque (sons.cpp) ne disent pas.
//
//   atelier-essais --banc s32        la hauteur, le mono, le coût, le voisin le plus proche, et chaque macro à fond
//
// S32_SONS=givre,nef : seulement ceux-là. S32_JSON=x.json : les mêmes nombres, à lire par un programme.
// S32_COURT=1 : sans les macros, cinq fois plus vite, pour chercher un son. S32_MACROS=givre:35,nef:8 : seulement ces
// macros-là (3 et 5 de Givre, 8 de Nef), pour en régler une.
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iterator>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "outils/json.h"
#include "outils/mesurer_son.h"
#include "outils/son.h"
#include "outils/sons.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::outils;

namespace {

namespace id = reg::id;

const std::string SONS = std::getenv("SONS_DOSSIER") != nullptr ? std::getenv("SONS_DOSSIER") : std::string(ATELIER_VECTEURS) + "/../../sons";
constexpr const char* FAMILLES_S32[] = {"nappes", "claviers", "cloches"};

// Un son de l'Atelier dans ces trois familles : ni venu de la DS, ni poussé d'un autre.
bool d_ici(const Son& s) {
    return s.ds.empty() && s.pousse_de.empty() && std::any_of(std::begin(FAMILLES_S32), std::end(FAMILLES_S32), [&](const char* f) { return s.famille == f; });
}
bool demande(const std::string& nom) {
    const char* liste = std::getenv("S32_SONS");
    return liste == nullptr || ("," + std::string(liste) + ",").find("," + nom.substr(nom.find('/') + 1) + ",") != std::string::npos;
}
// Cette macro (de 0 à 7) est-elle à jouer ? Toutes, si on n'en a pas nommé.
bool macro_demandee(const Son& s, std::size_t m) {
    const char* liste = std::getenv("S32_MACROS");
    if (liste == nullptr) return true;
    const std::string tout = "," + std::string(liste) + ",", moi = "," + nom_de_fichier(s.nom) + ":";
    const std::size_t ou = tout.find(moi);
    if (ou == std::string::npos) return false;
    const std::size_t de = ou + moi.size();
    return tout.substr(de, tout.find(',', de) - de).find(static_cast<char>('1' + m)) != std::string::npos;
}
std::vector<SonLu> les_sons() {
    std::vector<SonLu> tous, r;
    std::string pourquoi;
    if (!lire_les_sons(SONS, tous, pourquoi)) essais::echec(__FILE__, __LINE__, pourquoi);
    for (SonLu& s : tous)
        if (d_ici(s.son)) r.push_back(std::move(s));
    return r;
}

double en_db(double puissance) { return puissance > 0 ? 10 * std::log10(puissance) : -400; }

// Ce que la console ne sait pas faire et dont le son se sert : au moins une chose, sinon il n'a rien à faire ici.
std::vector<std::string> au_dela_de_la_ds(const Son& s) {
    std::vector<std::string> r;
    const auto v = [&](std::uint16_t i) { return valeur_de(s.reglages, i); };
    const struct { std::uint16_t onde, table, torsion, quantite, niveau; } osc[3] = {
        {id::osc1_onde, id::osc1_table, id::osc1_torsion, id::osc1_quantite, id::melange_osc1},
        {id::osc2_onde, id::osc2_table, id::osc2_torsion, id::osc2_quantite, id::melange_osc2},
        {id::osc3_onde, id::osc3_table, id::osc3_torsion, id::osc3_quantite, id::melange_osc3}};
    bool table = false, torsion = false;
    for (int i = 0; i < 3; i++) {
        // L'oscillateur 2 compte aussi quand il module : son niveau peut être nul.
        if (v(osc[i].niveau) <= 0 && !(i == 1 && v(id::melange_mode) > 0)) continue;
        table = table || v(osc[i].onde) == 5;
        const bool menee = std::any_of(s.fils.begin(), s.fils.end(), [&](const FilSon& f) { return f.cible == osc[i].quantite; });
        torsion = torsion || (v(osc[i].torsion) > 0 && v(osc[i].torsion) < 5 && (v(osc[i].quantite) > 0 || menee));
    }
    if (table) r.emplace_back("table");
    if (torsion) r.emplace_back("torsion");
    if (v(id::melange_osc3) > 0) r.emplace_back("osc 3");
    if (v(id::filtre2_actif) != 0) r.emplace_back("filtre 2");
    if (v(id::filtre1_type) < 7 && v(id::filtre1_type) > 3) r.emplace_back("peigne, coupe ou formant");
    for (const auto& d : s.dessins)
        if (!d.empty()) r.emplace_back("LFO dessiné");
    if (!s.effets.empty()) r.emplace_back("effets");
    return r;
}

// ---- La hauteur : le centre de la plus forte des premières harmoniques de la note, à 70 centièmes près.
struct Hauteur {
    double cents = SANS_MESURE;
    int harmonique = 0;
    double part = 0;        // en dB : cette raie, sous tout le son
};
Hauteur hauteur_de(const Stereo& s, int note) {
    const double f0 = 440 * std::exp2((note - 69) / 12.0);
    constexpr std::size_t N = 24000;        // une demi-seconde : ±4 Hz
    const std::size_t debut = 4800;
    Hauteur h;
    if (s.g.size() < debut + N) return h;
    std::vector<double> fenetre(N);
    double poids_f = 0, tout = 0;
    for (std::size_t i = 0; i < N; i++) {
        const double w = 0.5 - 0.5 * std::cos(2 * std::numbers::pi * static_cast<double>(i) / static_cast<double>(N));
        fenetre[i] = w * w;
        poids_f += fenetre[i];
        tout += fenetre[i] * (s.g[debut + i] * s.g[debut + i] + s.d[debut + i] * s.d[debut + i]);
    }
    double fort = 0;
    for (int k = 1; k <= 4; k++) {
        double poids = 0, somme = 0, haut = 0;
        for (int c = -70; c <= 70; c += 5) {
            const double w = 2 * std::numbers::pi * k * f0 * std::exp2(c / 1200.0) / FREQUENCE_MESURE;
            const std::complex<double> pas = std::polar(1.0, -w);
            std::complex<double> t(1), g, d;
            for (std::size_t i = 0; i < N; i++) {
                g += fenetre[i] * s.g[debut + i] * t;
                d += fenetre[i] * s.d[debut + i] * t;
                t *= pas;
            }
            const double p = std::norm(g) + std::norm(d);
            haut = std::max(haut, p);
            poids += p;
            somme += p * c;
        }
        if (haut <= fort || poids <= 0) continue;
        fort = haut;
        h.harmonique = k;
        h.cents = somme / poids;
    }
    // Un sinus d'amplitude A fait (A·Σw / 2)² dans la raie, A² / 2·Σw dans la puissance.
    h.part = en_db(fort * 4 / (poids_f * poids_f)) - en_db(2 * tout / poids_f);
    return h;
}

// Ce que l'écoute en mono retire, en LU : l'intensité de la somme des côtés contre celle du son.
double perte_en_mono(const Stereo& s) {
    Stereo m = s;
    for (std::size_t i = 0; i < m.g.size(); i++) m.g[i] = m.d[i] = 0.5 * (s.g[i] + s.d[i]);
    return intensite_de(m) - intensite_de(s);
}

// ---- Ce qui sépare deux rendus de la même phrase.
struct Change {
    double lu = 0;              // l'intensité
    double timbre = 0;          // la moyenne des écarts par tiers d'octave, dB, à niveau égal
    double cote = 0;            // la largeur, en points
    double mouvement = 0;       // la moyenne des écarts du volume, par tranches de 50 ms, dB, à niveau égal
    double reste = -400;        // la différence des deux, dB sous le premier
    double crete = 0;
    // Quelque chose s'entend : le timbre, le côté ou le volume ont bougé, ou l'onde elle-même (un vibrato, un battement).
    bool sensible() const { return timbre >= 0.5 || std::fabs(cote) >= 2 || mouvement >= 0.5 || std::fabs(lu) >= 0.8 || reste > -9; }
};
std::vector<double> volumes(const Stereo& s) {
    constexpr std::size_t F = 2400;
    std::vector<double> v;
    for (std::size_t de = 0; de + F <= s.g.size(); de += F) {
        double p = 0;
        for (std::size_t i = de; i < de + F; i++) p += s.g[i] * s.g[i] + s.d[i] * s.d[i];
        v.push_back(p);
    }
    return v;
}
Change comparer_phrases(const Stereo& a, const Stereo& b) {
    Change c;
    c.lu = intensite_de(b, &c.crete) - intensite_de(a);
    c.timbre = ecart_de_timbre(a, b);
    c.cote = largeur_de(b) - largeur_de(a);
    const std::vector<double> x = volumes(a), y = volumes(b);
    double sx = 0, sy = 0, somme = 0, reste = 0, tout = 0;
    for (std::size_t i = 0; i < x.size(); i++) sx += x[i], sy += y[i];
    int combien = 0;
    for (std::size_t i = 0; i < x.size(); i++) {
        // À moins de 40 dB du tout : ce qui s'entend encore.
        if (sx <= 0 || sy <= 0 || std::max(x[i] / sx, y[i] / sy) < 1e-4) continue;
        somme += std::fabs(en_db(std::max(y[i] / sy, 1e-6)) - en_db(std::max(x[i] / sx, 1e-6)));
        combien++;
    }
    c.mouvement = combien > 0 ? somme / combien : 0;
    for (std::size_t i = 0; i < a.g.size(); i++) {
        reste += (a.g[i] - b.g[i]) * (a.g[i] - b.g[i]) + (a.d[i] - b.d[i]) * (a.d[i] - b.d[i]);
        tout += a.g[i] * a.g[i] + a.d[i] * a.d[i];
    }
    c.reste = en_db(tout > 0 ? reste / tout : 0);
    return c;
}

struct Releve_ {
    MesuresSon m;
    Hauteur hauteur;
    double mono = 0, grave = 0, aigu = 0, cout = 0, macros_au_repos = 0;
    Change macro[8][2];                 // à 0 % (si elle n'y est pas déjà), à 100 %
    bool a_zero[8] = {};
    std::size_t macros = 0;             // celles qu'on a jouées
    Change toutes;                      // les huit à fond, ensemble
};

// Le coût : quatre notes tenues, moteur et effets compris, en part d'un cœur (le temps de calcul, pas l'horloge).
double cout_de(const Son& s) {
    Partition accord;
    for (const int n : {0, 3, 7, 12}) accord.gestes.push_back({0, s.note + n, 100});
    Partition court = accord;
    accord.duree = 4;
    court.duree = 1;
    // Fabriquer le moteur et ses filtres n'est pas jouer : la différence des deux ne compte que le son.
    const double debut = banc::calcul_s([&] { jouer(s, court); });
    return 100 * (banc::calcul_s([&] { jouer(s, accord); }) - debut) / (accord.duree - court.duree);
}

Releve_ relever_tout(const Son& s) {
    Releve_ r;
    r.m = mesurer(s);
    const Stereo ph = jouer(s, phrase(s));
    r.mono = perte_en_mono(ph);
    const Stereo tenue = jouer(s, une_note(s.note, 100, 1, 0.2));
    // La hauteur se lit sur le son direct : un écho qui retombe sur la note qui s'éteint fausse la raie.
    Jouer direct;
    direct.sans_espace = true;
    r.hauteur = hauteur_de(jouer(s, une_note(s.note, 100, 1, 0), direct), s.note);
    // À une octave de part et d'autre : le son tient-il son niveau ?
    const double ici = intensite_de(tenue);
    r.grave = intensite_de(jouer(s, une_note(s.note - 12, 100, 1, 0.2))) - ici;
    r.aigu = intensite_de(jouer(s, une_note(std::min(127, s.note + 12), 100, 1, 0.2))) - ici;
    if (std::getenv("S32_COURT") != nullptr) return r;
    r.cout = cout_de(s);
    // Sans ses macros, le même son.
    Son sans = s;
    sans.macros.clear();
    std::erase_if(sans.fils, [](const FilSon& f) { return (f.source >= reg::source::macro1 && f.source <= reg::source::macro8) || (valeur_de(f.reglages, id::fil_via) >= 1 && valeur_de(f.reglages, id::fil_via) <= 8); });
    r.macros_au_repos = comparer_phrases(ph, jouer(sans, phrase(s))).reste;
    r.macros = std::min<std::size_t>(8, s.macros.size());
    for (std::size_t m = 0; m < r.macros; m++) {
        const double repos = valeur_de(s.macros[m].reglages, id::macro_valeur);
        r.a_zero[m] = repos > 0;
        if (!macro_demandee(s, m)) continue;
        for (int bout = repos > 0 ? 0 : 1; bout < 2; bout++) {
            Son x = s;
            poser(x.macros[m].reglages, id::macro_valeur, bout * 100.0);
            r.macro[m][bout] = comparer_phrases(ph, jouer(x, phrase(s)));
        }
    }
    Son x = s;
    for (MacroSon& m : x.macros) poser(m.reglages, id::macro_valeur, 100);
    r.toutes = comparer_phrases(ph, jouer(x, phrase(s)));
    return r;
}

// ---- La carte : placesSurLaCarte (app/src/modele/sons.ts), refaite d'après l'index.
struct Place {
    std::string id, famille;
    bool pousse = false;
    double x = 0, y = 0;
};
std::vector<Place> la_carte() {
    std::ifstream f(SONS + "/index.json", std::ios::binary);
    const std::string texte{std::istreambuf_iterator<char>(f), {}};
    Json j;
    std::string pourquoi;
    if (texte.empty() || !lire_json(texte, j, pourquoi)) return {};
    const std::vector<Json>& sons = j["sons"].liste;
    const auto borne = [](double v) { return std::clamp(v, 0.0, 1.0); };
    std::vector<Place> r;
    for (const Json& s : sons) {
        const double attaque = s["mesures"]["attaque"].n, duree = s["mesures"]["duree"].n, brillance = s["mesures"]["brillance"].n;
        constexpr double TENU = 1000;
        const double x = duree < TENU ? 0.5 * borne(std::log(std::max(duree, 14.0) / 14) / std::log(TENU / 14))
                                      : 0.53 + 0.45 * borne(0.75 * std::log1p(attaque / 12) / std::log1p(70) + 0.5 * std::pow(borne((duree - 1000) / 1700), 0.6));
        r.push_back({s["id"].s, s["famille"].s, s.a("pousse_de"), x, borne(std::log(brillance / 80) / std::log(9500.0 / 80))});
    }
    for (double Place::*axe : {&Place::x, &Place::y}) {
        std::vector<std::size_t> ordre(r.size());
        for (std::size_t i = 0; i < ordre.size(); i++) ordre[i] = i;
        std::sort(ordre.begin(), ordre.end(), [&](std::size_t a, std::size_t b) { return r[a].*axe != r[b].*axe ? r[a].*axe < r[b].*axe : r[a].id < r[b].id; });
        for (std::size_t i = 0; i < ordre.size(); i++) r[ordre[i]].*axe = 0.5 * (r[ordre[i]].*axe) + 0.5 * static_cast<double>(i) / static_cast<double>(std::max<std::size_t>(1, r.size() - 1));
    }
    return r;
}
// Le plus proche de sa famille (les versions poussées de la DS sont une ligne de plus du même son : pas comptées).
std::pair<std::string, double> voisin(const std::vector<Place>& carte, const std::string& nom) {
    const auto moi = std::find_if(carte.begin(), carte.end(), [&](const Place& p) { return p.id == nom; });
    std::pair<std::string, double> r{"", 1e9};
    if (moi == carte.end()) return r;
    for (const Place& p : carte) {
        if (p.id == nom || p.pousse || p.famille != moi->famille) continue;
        const double d = std::hypot(p.x - moi->x, p.y - moi->y);
        if (d < r.second) r = {p.id, d};
    }
    return r;
}

}  // namespace

// Sans rien rendre : chaque son se sert de ce que la DS n'a pas, et ne promet pas ce qu'une macro ne peut pas faire.
ESSAI(s32_chaque_son_va_plus_loin_que_la_ds) {
    for (const SonLu& s : les_sons()) {
        if (au_dela_de_la_ds(s.son).empty()) essais::echec(__FILE__, __LINE__, s.id + " : rien que la DS ne sache faire");
        for (const MacroSon& m : s.son.macros)
            if (m.nom == "Attaque" || m.nom == "Lenteur") essais::echec(__FILE__, __LINE__, s.id + " : une enveloppe ne se module pas, la macro « " + m.nom + " » ne peut rien");
        // Une macro qui ne mène qu'un envoi ne s'entend que si le retour a sa réverbe : ces sons ont la leur.
        for (const FilSon& f : s.son.fils) VERIFIER(f.cible != id::tranche_envoi_reverbe);
    }
}

BANC(s32_nappes_claviers_cloches) {
    const std::vector<SonLu> sons = [] {
        std::vector<SonLu> r = les_sons();
        std::erase_if(r, [](const SonLu& s) { return !demande(s.id); });
        return r;
    }();
    struct Travail {
        const std::vector<SonLu>& sons;
        std::vector<Releve_> r;
    } t{sons, std::vector<Releve_>(sons.size())};
    const char* fils = std::getenv("SONS_FILS");
    a_plusieurs(static_cast<int>(sons.size()), fils != nullptr ? std::atoi(fils) : 3, [](void* moi, int i) {
        auto& x = *static_cast<Travail*>(moi);
        x.r[static_cast<std::size_t>(i)] = relever_tout(x.sons[static_cast<std::size_t>(i)].son);
    }, &t);

    const std::vector<Place> carte = la_carte();
    std::string json;
    char ligne[600];
    int defauts = 0;
    for (std::size_t i = 0; i < sons.size(); i++) {
        const Son& s = sons[i].son;
        const Releve_& r = t.r[i];
        const auto [proche, distance] = voisin(carte, sons[i].id);
        std::string avec;
        for (const std::string& x : au_dela_de_la_ds(s)) avec += (avec.empty() ? "" : ", ") + x;
        std::printf("    %s : %s\n", sons[i].id.c_str(), s.description.c_str());
        std::printf("      %+5.1f c (harmonique %d, %.0f dB sous le tout)  mono %+.1f LU  octave grave %+.1f LU, aiguë %+.1f  coût %.1f %% à 4 voix\n", r.hauteur.cents, r.hauteur.harmonique, r.hauteur.part, r.mono,
                    r.grave, r.aigu, r.cout);
        std::printf("      attaque %.0f ms, durée %.0f, brillance %.0f Hz, largeur %.0f %%, %.1f LUFS, crête %.1f dB ; %s ; %s\n", r.m.attaque, r.m.duree, r.m.brillance, r.m.largeur, r.m.intensite, r.m.crete, avec.c_str(),
                    proche.empty() ? "pas dans l'index" : (proche + " à " + std::to_string(distance).substr(0, 5)).c_str());
        // Les huit à fond : ce n'est plus le même son, mais il ne se tait pas et ne sature pas la piste.
        if (r.macros > 0) {
            const bool vit = r.toutes.lu > -12 && r.toutes.crete < 6;
            std::printf("      les huit macros à fond : %+.1f LU, crête %.1f dB%s\n", r.toutes.lu, r.toutes.crete, vit ? "" : "  DÉFAUT");
            defauts += vit ? 0 : 1;
        }
        if (r.macros_au_repos > -120 && r.macros > 0) std::printf("      DÉFAUT : ses macros au repos changent le son (%.0f dB)\n", r.macros_au_repos), defauts++;
        std::snprintf(ligne, sizeof ligne,
                      "%s\n  {\"id\": \"%s\", \"attaque\": %.0f, \"duree\": %.0f, \"brillance\": %.0f, \"largeur\": %.1f, \"intensite\": %.2f, \"crete\": %.2f, \"continu\": %.1f, \"cents\": %.2f, \"harmonique\": %d, \"part\": %.1f, "
                      "\"mono\": %.2f, \"grave\": %.2f, \"aigu\": %.2f, \"cout\": %.2f, \"repos\": %.1f, \"avec\": \"%s\", \"macros\": [",
                      json.empty() ? "[" : ",", sons[i].id.c_str(), r.m.attaque, r.m.duree, r.m.brillance, r.m.largeur, r.m.intensite, r.m.crete, r.m.continu, r.hauteur.cents, r.hauteur.harmonique, r.hauteur.part, r.mono, r.grave, r.aigu,
                      r.cout, r.macros_au_repos, avec.c_str());
        json += ligne;
        for (std::size_t m = 0; m < r.macros; m++) {
            if (!macro_demandee(s, m)) {
                json += m == 0 ? "null" : ", null";
                continue;
            }
            bool sensible = false, tient = true;
            std::printf("        %-14s", s.macros[m].nom.c_str());
            json += m == 0 ? "[" : ", [";
            for (int bout = r.a_zero[m] ? 0 : 1; bout < 2; bout++) {
                const Change& c = r.macro[m][bout];
                std::printf("  à %3d %% : %+5.1f LU, timbre %4.1f dB, côté %+5.1f, volume %4.1f dB, reste %+4.0f dB", bout * 100, c.lu, c.timbre, c.cote, c.mouvement, c.reste);
                std::snprintf(ligne, sizeof ligne, "%s[%.2f, %.2f, %.2f, %.2f, %.1f, %.2f]", bout == 1 && r.a_zero[m] ? ", " : "", c.lu, c.timbre, c.cote, c.mouvement, c.reste, c.crete);
                json += ligne;
                sensible = sensible || c.sensible();
                tient = tient && std::fabs(c.lu) <= 3 && c.crete < 0;
            }
            json += "]";
            if (!sensible) std::printf("  DÉFAUT : ne change rien");
            if (!tient) std::printf("  DÉFAUT : sort de ±3 LU");
            defauts += (sensible ? 0 : 1) + (tient ? 0 : 1);
            std::printf("\n");
        }
        std::snprintf(ligne, sizeof ligne, "], \"toutes\": [%.2f, %.2f]}", r.toutes.lu, r.toutes.crete);
        json += ligne;
    }
    if (const char* ou = std::getenv("S32_JSON")) {
        std::ofstream f(ou, std::ios::binary);
        f << (json.empty() ? "[" : json) << "\n]\n";
    }
    // De quoi lire les coûts : trois sons poussés de la DS, mesurés pareil, sur la même machine.
    std::vector<SonLu> tous;
    std::string pourquoi;
    if (lire_les_sons(SONS, tous, pourquoi))
        for (const SonLu& s : tous)
            if (s.id == "nappes/choeur_pousse" || s.id == "claviers/piano_elec_pousse" || s.id == "cloches/bol_pousse") std::printf("    pour comparer, %s : %.1f %% à 4 voix\n", s.id.c_str(), cout_de(s.son));
    for (const char* f : FAMILLES_S32) std::printf("    %s : %td sons\n", f, std::count_if(sons.begin(), sons.end(), [&](const SonLu& s) { return s.son.famille == f; }));
    std::printf("    %d défauts\n", defauts);
    VERIFIER(defauts == 0);
}
