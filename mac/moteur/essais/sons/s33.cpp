// TakoTakt Atelier : les sons d'usine de S33, basses, solos et voix, un par un.
//
// L'essai courant ne fait que lire les fichiers. Le banc joue chaque son et dit ce qu'une oreille chercherait
// d'abord : est-il juste, ses huit macros servent-elles, tient-il en mono, répond-il au jeu, ressemble-t-il à un autre.
//   mac/build/moteur/atelier-essais --banc s33
// SONS_DOSSIER : un autre dossier que mac/sons ; S33_SONS : seulement ceux-là (« basses/bitume,voix/moine ») ;
// SONS_FILS : le nombre de fils (3).
#include <algorithm>
#include <array>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iterator>
#include <memory>
#include <mutex>
#include <numbers>
#include <set>
#include <string>
#include <tuple>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/atelier.h"
#include "outils/fabriquer_sons.h"
#include "outils/json.h"
#include "outils/mesurer_son.h"
#include "outils/son.h"
#include "outils/sons.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::outils;

namespace {

namespace id = reg::id;
namespace src = reg::source;

const std::string SONS = std::getenv("SONS_DOSSIER") != nullptr ? std::getenv("SONS_DOSSIER") : std::string(ATELIER_VECTEURS) + "/../../sons";

// Ce que la fiche demande.
constexpr double VISEE_MACRO_LU = 3;            // une macro d'un bout à l'autre ne sort pas le son de là
constexpr double MACRO_SERT_DB = -30;           // ce qu'elle change, sous le son : moins, elle ne fait rien
constexpr double GRAVES_CENTRE_DB = -20;        // le côté d'une basse sous 110 Hz, sous son milieu
constexpr double HAUTEUR_JUSTE_C = 8;           // au-delà, le son est désaccordé (« exprès », s'il le dit)

const std::vector<SonLu>& tous() {
    static const std::vector<SonLu> sons = [] {
        std::vector<SonLu> s;
        std::string pourquoi;
        if (!lire_les_sons(SONS, s, pourquoi)) essais::echec(__FILE__, __LINE__, pourquoi);
        return s;
    }();
    return sons;
}
bool de_s33(const Son& s) { return s.ds.empty() && s.pousse_de.empty() && (s.famille == "basses" || s.famille == "solos" || s.famille == "voix"); }
bool est(const Son& s, std::uint16_t i, int v) { return std::lround(valeur_de(s.reglages, i)) == v; }
std::string nom_d_effet(std::uint8_t sorte) {
    for (const reg::Reglage& r : reg::REGLAGES)
        if (r.code >> 8 == sorte) return std::string(r.id).substr(0, std::string(r.id).find('.'));
    return "?";
}

// Ce que la console ne sait pas faire, et dont un son se sert.
std::vector<std::string> neuf(const Son& s) {
    std::vector<std::string> n;
    const std::uint16_t actif[3] = {id::osc1_actif, id::osc2_actif, id::osc3_actif}, onde[3] = {id::osc1_onde, id::osc2_onde, id::osc3_onde}, torsion[3] = {id::osc1_torsion, id::osc2_torsion, id::osc3_torsion},
                        niveau[3] = {id::melange_osc1, id::melange_osc2, id::melange_osc3}, table[3] = {id::osc1_table, id::osc2_table, id::osc3_table};
    static const char* const TABLES[] = {"Voyelles", "Verre", "Formes", "Harmoniques", "Résonance", "Orgue", "Impulsion", "Cloche"};
    static const char* const TORSIONS[] = {"", "Courbure", "Pli", "Synchro", "Miroir", ""};
    const bool lies = !est(s, id::melange_mode, 0);
    for (int o = 0; o < 3; o++) {
        if (!est(s, actif[o], 1) || (valeur_de(s.reglages, niveau[o]) <= 0 && !(lies && o < 2))) continue;
        if (est(s, onde[o], 5)) n.push_back(std::string("table ") + TABLES[std::lround(valeur_de(s.reglages, table[o]))]);
        const char* t = TORSIONS[std::lround(valeur_de(s.reglages, torsion[o]))];
        if (*t != 0) n.push_back(std::string("torsion ") + t);
        if (o == 2) n.push_back("troisième oscillateur");
    }
    static const char* const TYPES[] = {"", "Bas 24", "", "", "Coupe", "Peigne", "Formant", "", "", ""};
    if (const char* t = TYPES[std::lround(valeur_de(s.reglages, id::filtre1_type))]; *t != 0) n.push_back(std::string("filtre ") + t);
    if (est(s, id::filtre2_actif, 1)) {
        const char* t = TYPES[std::lround(valeur_de(s.reglages, id::filtre2_type))];
        n.push_back(*t != 0 ? std::string("second filtre ") + t : std::string("second filtre"));
    }
    if (std::any_of(s.dessins.begin(), s.dessins.end(), [](const auto& d) { return !d.empty(); })) n.push_back("LFO dessiné");
    for (const EffetSon& e : s.effets)
        if (e.sorte != 0) n.push_back(nom_d_effet(e.sorte));
    return n;
}

// ---- Jouer une note avec les mains : la molette et le toucher, que la sonothèque laisse au repos.
struct Mains {
    int velocite = 100;
    double molette = 0, toucher = 0;
};
Stereo jouer_a_la_main(const Son& s, const Mains& mains, double tenue_s, double suite_s) {
    static std::mutex verrou;
    std::unique_ptr<Atelier> m;
    {
        const std::lock_guard<std::mutex> garde(verrou);
        m = std::make_unique<Atelier>(OptionsAtelier{FREQUENCE_MESURE, 0, 1});
        m->projet_debut();
        for (std::size_t e = 0; e < s.effets.size(); e++) {
            m->poser_effet(0, static_cast<std::uint8_t>(e), s.effets[e].sorte);
            for (const Valeur& v : s.effets[e].reglages) m->regler(0, static_cast<std::uint16_t>(e), v.id, v.valeur);
        }
        for (std::size_t f = 0; f < s.fils.size(); f++) {
            const auto place = static_cast<std::uint16_t>(f);
            m->poser_fil(0, place, s.fils[f].source, s.fils[f].cible_rang, s.fils[f].cible);
            for (const Valeur& v : s.fils[f].reglages) m->regler(0, place, v.id, v.valeur);
        }
        for (const Valeur& v : s.reglages) m->regler(0, 0, v.id, v.valeur);
        for (std::size_t k = 0; k < s.macros.size(); k++)
            for (const Valeur& v : s.macros[k].reglages) m->regler(0, static_cast<std::uint16_t>(k), v.id, v.valeur);
        for (std::size_t l = 0; l < s.dessins.size(); l++)
            if (!s.dessins[l].empty()) m->dessiner(0, static_cast<std::uint8_t>(l), s.dessins[l].data(), static_cast<int>(s.dessins[l].size()));
        m->projet_fin();
    }
    m->molette(0, reg::molette::modulation, mains.molette);
    m->molette(0, reg::molette::toucher, mains.toucher);
    const auto trames = [](double secondes) { return static_cast<std::size_t>(std::lround(secondes * FREQUENCE_MESURE / TOUR)) * TOUR; };
    // Un quart de seconde de silence : les molettes, adoucies, arrivent où on les a mises.
    const std::size_t avant = trames(0.25), tenue = trames(tenue_s), suite = trames(suite_s);
    Stereo r;
    r.g.assign(avant + tenue + suite, 0.0);
    r.d.assign(r.g.size(), 0.0);
    Evenement e;
    e.note = static_cast<std::uint8_t>(s.note);
    m->rendre(r.g.data(), r.d.data(), avant);
    e.sorte = Sorte::NoteJouee;
    e.valeur = mains.velocite;
    m->jouer(e);
    m->rendre(&r.g[avant], &r.d[avant], tenue);
    e.sorte = Sorte::NoteRelachee;
    m->jouer(e);
    m->rendre(&r.g[avant + tenue], &r.d[avant + tenue], suite);
    return r;
}

// ---- Les mesures que la sonothèque n'a pas.

double db(double p) { return p > 0 ? 10 * std::log10(p) : -200; }

// Ce qui reste d'un son moins un autre, sous le premier.
double reste_db(const Stereo& a, const Stereo& b) {
    double reste = 0, tout = 0;
    for (std::size_t i = 0; i < std::min(a.g.size(), b.g.size()); i++) {
        reste += (a.g[i] - b.g[i]) * (a.g[i] - b.g[i]) + (a.d[i] - b.d[i]) * (a.d[i] - b.d[i]);
        tout += a.g[i] * a.g[i] + a.d[i] * a.d[i];
    }
    return db(reste / std::max(tout, 1e-30));
}

Stereo en_mono(const Stereo& s) {
    Stereo m = s;
    for (std::size_t i = 0; i < s.g.size(); i++) m.g[i] = m.d[i] = 0.5 * (s.g[i] + s.d[i]);
    return m;
}

// Le côté contre le milieu, sous « hz » : un passe-bas de Butterworth du huitième ordre (48 dB par octave).
double cote_grave_db(const Stereo& s, double hz) {
    double pm = 0, pc = 0;
    for (const bool cote : {false, true}) {
        std::vector<double> x(s.g.size());
        for (std::size_t i = 0; i < x.size(); i++) x[i] = cote ? s.g[i] - s.d[i] : s.g[i] + s.d[i];
        const double w = 2 * std::numbers::pi * hz / FREQUENCE_MESURE;
        for (int etage = 0; etage < 4; etage++) {
            const double q = 1 / (2 * std::cos((2 * etage + 1) * std::numbers::pi / 16)), a = std::sin(w) / (2 * q), b = (1 - std::cos(w)) / 2 / (1 + a);
            const double a1 = -2 * std::cos(w) / (1 + a), a2 = (1 - a) / (1 + a);
            double m1 = 0, m2 = 0;
            for (double& v : x) {
                const double y = b * v + m1;
                m1 = 2 * b * v - a1 * y + m2;
                m2 = b * v - a2 * y;
                v = y;
            }
        }
        for (const double v : x) (cote ? pc : pm) += v * v;
    }
    return db(pc / std::max(pm, 1e-30));
}

// La hauteur : le centre de la raie la plus forte parmi les huit premières harmoniques, à 70 centièmes près (un
// vibrato, les voix d'un unisson y tiennent), en centièmes de l'harmonique juste. 999 : aucune raie n'y domine.
double ecart_de_hauteur(const Stereo& s, int note, std::size_t debut, std::size_t n) {
    const double f0 = 440 * std::exp2((note - 69) / 12.0);
    double meilleur = 0, tout = 0, cents = 999;
    for (int h = 1; h <= 8; h++) {
        double poids = 0, somme = 0;
        for (int c = -70; c <= 70; c += 2) {
            const double w = 2 * std::numbers::pi * h * f0 * std::exp2(c / 1200.0) / FREQUENCE_MESURE;
            for (const std::vector<double>* cote : {&s.g, &s.d}) {
                std::complex<double> z = 0, tour = 1;
                const std::complex<double> pas = std::polar(1.0, w);
                for (std::size_t i = 0; i < n; i += 1, tour *= pas) {
                    const double f = 0.5 - 0.5 * std::cos(2 * std::numbers::pi * static_cast<double>(i) / static_cast<double>(n));
                    z += f * (*cote)[debut + i] * tour;
                }
                poids += std::norm(z);
                somme += std::norm(z) * c;
            }
        }
        tout += poids;
        if (poids > meilleur) meilleur = poids, cents = somme / poids;
    }
    return tout > 0 ? cents : 999;
}

struct Macro {
    double lu_bas = 0, lu_haut = 0, reste = -200, timbre = 0, cote = 0;
};
struct Fiche {
    MesuresSon m;
    double hauteur = 999, hauteur_haute = 999, mono_lu = 0, cote_grave = -200, cout = 0, scies = 0;
    std::vector<Macro> macros;
    // Le jeu, la note tenue : ce que changent la vélocité (de 40 à 120), la molette et le toucher à fond.
    std::array<double, 3> jeu_reste{}, jeu_timbre{}, jeu_lu{};
};

Fiche ausculter(const Son& s) {
    Fiche f;
    f.m = mesurer(s);
    // La phrase, moins sa dernière seconde et demie : du silence, que l'intensité ne compte pas.
    Partition ph = phrase(s);
    ph.duree -= 1.5;
    const Stereo repos = jouer(s, ph);
    const double ici = intensite_de(repos), large = largeur_de(repos);
    f.mono_lu = intensite_de(en_mono(repos)) - ici;
    f.cote_grave = cote_grave_db(repos, 110);
    for (std::size_t k = 0; k < s.macros.size(); k++) {
        Macro x;
        for (const double vers : {0.0, 100.0}) {
            if (valeur_de(s.macros[k].reglages, id::macro_valeur) == vers) continue;
            Son autre = s;
            poser(autre.macros[k].reglages, id::macro_valeur, vers);
            const Stereo la = jouer(autre, ph);
            (vers > 0 ? x.lu_haut : x.lu_bas) = intensite_de(la) - ici;
            x.reste = std::max(x.reste, reste_db(repos, la));
            x.timbre = std::max(x.timbre, ecart_de_timbre(repos, la));
            if (const double e = largeur_de(la) - large; std::fabs(e) > std::fabs(x.cote)) x.cote = e;
        }
        f.macros.push_back(x);
    }
    constexpr double TENUE = 2.0;
    Stereo note;
    f.cout = 100 * banc::calcul_s([&] { note = jouer_a_la_main(s, {}, TENUE, 0.5); }) / 2.75;
    // Contre une scie nue jouée au même moment : la part d'un cœur, elle, dépend de ce que fait la machine.
    Son nue;
    nue.note = s.note;
    f.scies = f.cout / (100 * banc::calcul_s([&] { jouer_a_la_main(nue, {}, TENUE, 0.5); }) / 2.75);
    // Un son bref se lit pendant qu'il sonne.
    const auto depuis = static_cast<std::size_t>(0.33 * FREQUENCE_MESURE), n = static_cast<std::size_t>(std::clamp(0.001 * f.m.duree - 0.05, 0.12, 1.4) * FREQUENCE_MESURE);
    f.hauteur = ecart_de_hauteur(note, s.note, depuis, n);
    Son plus_haut = s;
    plus_haut.note = s.famille == "basses" ? 60 : s.note + 12;
    f.hauteur_haute = ecart_de_hauteur(jouer_a_la_main(plus_haut, {}, TENUE, 0.1), plus_haut.note, depuis, n);
    const Mains bas[3] = {{40, 0, 0}, {}, {}}, haut[3] = {{120, 0, 0}, {100, 1, 0}, {100, 0, 1}};
    for (std::size_t j = 0; j < 3; j++) {
        const Stereo a = jouer_a_la_main(s, bas[j], TENUE, 0.5), b = jouer_a_la_main(s, haut[j], TENUE, 0.5);
        f.jeu_reste[j] = reste_db(a, b);
        f.jeu_timbre[j] = ecart_de_timbre(a, b);
        f.jeu_lu[j] = intensite_de(b) - intensite_de(a);
    }
    return f;
}

// ---- La carte : la place d'un son, recopiée de placesSurLaCarte (mac/app/src/modele/sons.ts), d'après l'index.
struct Point {
    std::string id, famille;
    double x = 0, y = 0;
};
std::vector<Point> carte() {
    std::ifstream f(SONS + "/index.json", std::ios::binary);
    Json j;
    std::string pourquoi;
    std::vector<Point> p;
    if (!lire_json({std::istreambuf_iterator<char>(f), {}}, j, pourquoi)) return p;
    const auto borne = [](double v) { return std::clamp(v, 0.0, 1.0); };
    for (const Json& s : j["sons"].liste) {
        const double duree = s["mesures"]["duree"].n, attaque = s["mesures"]["attaque"].n, brillance = s["mesures"]["brillance"].n;
        Point ici{s["id"].s, s["famille"].s, 0, 0};
        ici.x = duree < 950 ? 0.5 * borne(std::log(std::max(duree, 14.0) / 14) / std::log(950.0 / 14))
                            : 0.53 + 0.45 * borne(0.75 * std::log1p(attaque / 12) / std::log1p(70) + 0.5 * std::pow(borne((duree - 1000) / 1700), 0.6));
        ici.y = borne(std::log(brillance / 80) / std::log(9500.0 / 80));
        p.push_back(ici);
    }
    for (double Point::* axe : {&Point::x, &Point::y}) {
        std::vector<std::size_t> ordre(p.size());
        for (std::size_t i = 0; i < p.size(); i++) ordre[i] = i;
        std::sort(ordre.begin(), ordre.end(), [&](std::size_t a, std::size_t b) { return p[a].*axe != p[b].*axe ? p[a].*axe < p[b].*axe : p[a].id < p[b].id; });
        for (std::size_t r = 0; r < ordre.size(); r++) p[ordre[r]].*axe = 0.5 * p[ordre[r]].*axe + 0.5 * static_cast<double>(r) / std::max<double>(1, static_cast<double>(p.size()) - 1);
    }
    return p;
}

}  // namespace

// Ce qui se lit sans rien jouer. Le compte n'y est pas : l'utilisateur garde ou jette.
ESSAI(s33_les_sons_sont_ce_qu_ils_disent) {
    std::set<std::string> noms;
    for (const SonLu& s : tous())
        if (s.son.pousse_de.empty() && !noms.insert(s.son.nom).second) essais::echec(__FILE__, __LINE__, "deux sons s'appellent « " + s.son.nom + " »");
    for (const SonLu& s : tous()) {
        const Son& x = s.son;
        if (!de_s33(x)) continue;
        const auto non = [&](const std::string& quoi) { essais::echec(__FILE__, __LINE__, s.id + " : " + quoi); };
        if (neuf(x).empty()) non("rien que la console ne sache faire");
        // Les enveloppes ne se modulent pas : une macro qui le promettrait mentirait.
        for (const MacroSon& m : x.macros)
            if (m.nom == "Attaque" || m.nom == "Lenteur") non("la macro « " + m.nom + " »");
        if (x.famille == "basses" && (x.note < 28 || x.note > 60)) non("une basse se mesure là où elle se joue");
        if (x.famille != "solos") continue;
        if (est(x, id::melange_jeu, 0)) non("un solo se joue à une voix");
        for (const auto& [source, via, nom] : {std::tuple{src::molette, 10, "la molette"}, std::tuple{src::toucher, 11, "le toucher"}})
            if (std::none_of(x.fils.begin(), x.fils.end(), [&](const FilSon& f) { return f.source == source || std::lround(valeur_de(f.reglages, id::fil_via)) == via; })) non(std::string(nom) + " ne mène rien");
    }
}

BANC(s33_chaque_son) {
    struct Travail {
        std::vector<const SonLu*> sons;
        std::vector<Fiche> fiches;
    } t;
    const char *seulement = std::getenv("S33_SONS"), *fils = std::getenv("SONS_FILS");
    const std::string voulus = seulement != nullptr ? "," + std::string(seulement) + "," : "";
    for (const SonLu& s : tous())
        if (de_s33(s.son) && (voulus.empty() || voulus.find("," + s.id + ",") != std::string::npos)) t.sons.push_back(&s);
    t.fiches.resize(t.sons.size());
    a_plusieurs(static_cast<int>(t.sons.size()), fils != nullptr ? std::atoi(fils) : 3, [](void* moi, int i) {
        auto& x = *static_cast<Travail*>(moi);
        x.fiches[static_cast<std::size_t>(i)] = ausculter(x.sons[static_cast<std::size_t>(i)]->son);
    }, &t);
    const std::vector<Point> places = carte();
    for (std::size_t i = 0; i < t.sons.size(); i++) {
        const SonLu& s = *t.sons[i];
        const Fiche& f = t.fiches[i];
        const auto non = [&](const std::string& quoi) { essais::echec(__FILE__, __LINE__, s.id + " : " + quoi); };
        std::printf("    %s « %s » (%s), note %d\n", s.id.c_str(), s.son.nom.c_str(), s.son.description.c_str(), s.son.note);
        std::string choses;
        for (const std::string& n : neuf(s.son)) choses += (choses.empty() ? "" : ", ") + n;
        std::printf("      neuf : %s\n", choses.c_str());
        std::printf("      attaque %.0f ms  durée %.0f ms  brillance %.0f Hz  largeur %.1f %%  intensité %.1f LUFS  crête %.1f dB  continu %.0f dB  coût %.1f %% (%.1f fois une scie nue)\n", f.m.attaque, f.m.duree, f.m.brillance, f.m.largeur,
                    f.m.intensite, f.m.crete, f.m.continu, f.cout, f.scies);
        std::printf("      hauteur %+.1f c, plus haut %+.1f c  mono %+.1f LU  côté sous 110 Hz %.0f dB\n", f.hauteur, f.hauteur_haute, f.mono_lu, f.cote_grave);
        for (std::size_t k = 0; k < f.macros.size(); k++) {
            const Macro& m = f.macros[k];
            std::printf("      macro %zu %-11s  %+5.1f %+5.1f LU  change %+5.0f dB  timbre %4.1f dB  côté %+5.1f %%\n", k + 1, s.son.macros[k].nom.c_str(), m.lu_bas, m.lu_haut, m.reste, m.timbre, m.cote);
            if (m.reste < MACRO_SERT_DB) non("la macro « " + s.son.macros[k].nom + " » ne change rien");
            if (std::max(std::fabs(m.lu_bas), std::fabs(m.lu_haut)) > VISEE_MACRO_LU) non("la macro « " + s.son.macros[k].nom + " » sort le son de ±3 LU");
        }
        static const char* const MAINS[3] = {"vélocité", "molette", "toucher"};
        for (std::size_t j = 0; j < 3; j++) std::printf("      %-9s %+5.1f LU  change %+5.0f dB  timbre %4.1f dB\n", MAINS[j], f.jeu_lu[j], f.jeu_reste[j], f.jeu_timbre[j]);
        const Point* moi = nullptr;
        for (const Point& p : places)
            if (p.id == s.id) moi = &p;
        double pres = 9;
        std::string qui = "?";
        for (const Point& p : places)
            if (moi != nullptr && p.id != s.id && p.famille == moi->famille)
                if (const double d = std::hypot(p.x - moi->x, p.y - moi->y); d < pres) pres = d, qui = p.id;
        std::printf("      carte : à %.3f de %s\n", pres, qui.c_str());
        if (!f.m.fini || f.m.crete >= 0 || std::fabs(f.m.intensite - INTENSITE_VISEE) > VISEE_INTENSITE_LU) non("hors des visées de la sonothèque");
        if (std::fabs(f.hauteur) > HAUTEUR_JUSTE_C && s.son.description.find("faux") == std::string::npos) non("pas à sa hauteur");
        if (s.son.famille == "basses" && f.cote_grave > GRAVES_CENTRE_DB) non("ses graves ne sont pas au centre");
        if (s.son.famille == "solos")
            for (std::size_t j = 0; j < 3; j++)
                if (f.jeu_reste[j] < MACRO_SERT_DB) non(std::string(MAINS[j]) + " : elle ne mène rien");
    }
}

// Au repos, une macro ne change rien : le son sans elles, ni les fils qu'elles mènent, est le même.
BANC(s33_macros_au_repos) {
    for (const SonLu& s : tous()) {
        if (!de_s33(s.son)) continue;
        Son sans = s.son;
        sans.macros.clear();
        std::erase_if(sans.fils, [](const FilSon& f) {
            const long via = std::lround(valeur_de(f.reglages, id::fil_via));
            return (f.source >= src::macro1 && f.source <= src::macro8) || (via >= 1 && via <= 8);
        });
        const Partition p = une_note(s.son.note, 100, 0.3, 0.2);
        const double reste = reste_db(jouer(s.son, p), jouer(sans, p));
        if (reste > -120) essais::echec(__FILE__, __LINE__, s.id + " : ses macros au repos changent le son (" + std::to_string(reste) + " dB)");
    }
}
