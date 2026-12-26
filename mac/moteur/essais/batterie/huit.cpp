// TakoTakt Atelier : les huit molettes d'un fût (S302). La loi est celle des vecteurs que lit aussi l'app
// (contrats/vecteurs/futs/huit.json) ; au repos, rien ne change ; un verrou n'est que pour sa frappe ; tourner ne claque pas.
#include <algorithm>
#include <array>
#include <cmath>
#include <map>
#include <numbers>

#include "batterie/huit.h"
#include "batterie/kits_dusine.h"
#include "mixage/intensite.h"
#include "outils/json.h"

using namespace atelier;
using namespace atelier::banc;
using batterie::Valeurs;
namespace id = reg::id;

namespace {

const char* const NOMS[8] = {"Tune", "Tone", "Drive", "Noise", "Snap", "Decay", "Width", "Space"};
constexpr std::uint16_t HUIT[8] = {id::fut_huit_accord, id::fut_huit_couleur, id::fut_huit_saturation, id::fut_huit_bruit,
                                   id::fut_huit_claque, id::fut_huit_declin, id::fut_huit_largeur,    id::fut_huit_espace};

// Les 64 fûts des kits d'usine.
std::vector<FutDUsine> les_futs() {
    std::vector<FutDUsine> l;
    for (const char* kit : KITS)
        for (FutDUsine& f : futs_du_kit(kit)) l.push_back(std::move(f));
    return l;
}
Valeurs avec(Valeurs v, std::uint16_t quoi, double x) {
    v.push_back({quoi, x});
    return v;
}
void evenement(Etabli& e, Sorte s, int fut, double valeur, std::uint16_t reglage) {
    Evenement x;
    x.sorte = s;
    x.tranche = atelier::PISTE_BATTERIE;
    x.rang = static_cast<std::uint16_t>(fut);
    x.valeur = valeur;
    x.id = reglage;
    e.moteur().jouer(x);
}

// Ce que vaut un son seul : son énergie comme l'oreille l'entend (LU), son centre (Hz), sa durée, sa largeur.
struct Mesure {
    double lu = 0, hz = 0, ms = 0, cote = 0;
};
// Ce qui sépare deux sons, en dB sous le premier.
double ecart_db(const batterie::SonSeul& a, const batterie::SonSeul& b) { return std::max(nul_db(a.g, b.g), nul_db(a.d, b.d)); }
Mesure mesurer(const batterie::SonSeul& s) {
    static const mixage::FiltreK K[2] = {mixage::plateau_k(48000), mixage::coupe_bas_k(48000)};
    Mesure m;
    double e = 0, plein = 0, pente = 0, milieu = 0, cote = 0, avant = 0;
    for (const std::vector<double>* c : {&s.g, &s.d}) {
        double x[2][2] = {}, y[2][2] = {};
        for (double v : *c) {
            for (int k = 0; k < 2; k++) {
                const double r = K[k].b0 * v + K[k].b1 * x[k][0] + K[k].b2 * x[k][1] - K[k].a1 * y[k][0] - K[k].a2 * y[k][1];
                x[k][1] = x[k][0];
                x[k][0] = v;
                y[k][1] = y[k][0];
                y[k][0] = r;
                v = r;
            }
            e += v * v;
        }
    }
    for (std::size_t i = 0; i < s.g.size(); i++) {
        const double a = 0.5 * (s.g[i] + s.d[i]), b = 0.5 * (s.g[i] - s.d[i]);
        milieu += a * a;
        cote += b * b;
        plein += s.g[i] * s.g[i];
        pente += (s.g[i] - avant) * (s.g[i] - avant);
        avant = s.g[i];
    }
    m.lu = 10 * std::log10(e + 1e-30);
    m.hz = 48000 / std::numbers::pi * std::asin(std::min(1.0, 0.5 * std::sqrt(pente / (plein + 1e-30))));
    m.ms = duree_ms(s.g, 48000);
    m.cote = 100 * cote / (milieu + cote + 1e-30);
    return m;
}

}  // namespace

ESSAI(futs_huit_la_loi_des_vecteurs) {
    outils::Json j;
    std::string pourquoi;
    VERIFIER(outils::lire_json(lire_texte(std::string(ATELIER_VECTEURS) + "/futs/huit.json"), j, pourquoi));
    VERIFIER(j["cas"].liste.size() > 50);
    for (const outils::Json& cas : j["cas"].liste) {
        std::vector<double> place(static_cast<std::size_t>(batterie::CLES * LOT_MAX));
        const double* v[batterie::CLES];
        std::map<std::string, double> attendu;
        for (int k = 0; k < batterie::CLES; k++) {
            const reg::Reglage& r = *reg::trouver(batterie::CODES[k]);
            double x = r.defaut;
            if (cas["reglages"].a(r.id)) x = cas["reglages"][r.id].n;
            attendu[r.id] = cas["attendu"].a(r.id) ? cas["attendu"][r.id].n : x;
            v[k] = &place[static_cast<std::size_t>(k * LOT_MAX)];
            std::fill_n(&place[static_cast<std::size_t>(k * LOT_MAX)], LOT_MAX, x);
        }
        // Un son de la DS tel quel les ignore : l'instrument lui donne ses réglages d'avant.
        const bool tel = batterie::est_de_la_ds(v[batterie::K_fut_modele][0]) && v[batterie::K_fut_couches][0] < 0.5 && v[batterie::K_fut_echantillon_actif][0] < 0.5;
        batterie::Huit huit;
        const double* const* m = tel ? v : huit.mener(v, LOT_MAX);
        for (int k = 0; k < batterie::CLES; k++) {
            const std::string nom = reg::trouver(batterie::CODES[k])->id;
            const double veut = attendu[nom];
            for (int i : {0, LOT_MAX - 1})
                if (std::fabs(m[k][i] - veut) > 1e-9 * std::max(1.0, std::fabs(veut)))
                    essais::echec(__FILE__, __LINE__, cas["nom"].s + " : " + nom + " vaut " + std::to_string(m[k][i]) + ", attendu " + std::to_string(veut));
        }
        // Au repos : les mêmes pointeurs, donc les mêmes octets.
        if (cas["nom"].s == "au repos") VERIFIER(huit.mener(v, LOT_MAX) == v);
    }
}

ESSAI(futs_huit_un_verrou_n_est_que_pour_sa_frappe) {
    // Une frappe, une autre avec trois molettes verrouillées, puis la première encore : la même qu'au début, au bit près.
    const Valeurs v = avec(avec(batterie::modele(0, 6), id::fut_claque_hasard, 0), id::fut_bruit_hasard, 0);
    Etabli e;
    poser(e, 0, v);
    e.rendre(0.1);
    auto frappe = [&] {
        e.frapper(0, 110);
        return e.rendre(0.6);
    };
    const Son un = frappe();
    for (auto [r, x] : {std::pair{id::fut_huit_accord, 7.0}, {id::fut_huit_declin, 0.4}, {id::fut_huit_saturation, 40.0}}) evenement(e, Sorte::Reglage, 0, x, r);
    const Son deux = frappe();
    for (auto r : {id::fut_huit_accord, id::fut_huit_declin, id::fut_huit_saturation}) evenement(e, Sorte::ReglageRendu, 0, 0, r);
    const Son trois = frappe();
    VERIFIER(nul_db(un.g, deux.g) > -10);
    VERIFIER(nul_db(un.depuis(0.01).g, trois.depuis(0.01).g) < -200);
}

ESSAI(futs_huit_tourner_ne_claque_pas) {
    // Chaque molette d'un bout à l'autre, pendant la queue d'un son long : la cassure de la rampe de dix millisecondes,
    // jamais celle d'un saut.
    const Valeurs v = {{id::fut_couches, 1}, {id::fut_corps_accord, 110}, {id::fut_corps_chute, 0}, {id::fut_corps_declin, 6000}, {id::fut_corps_niveau, 60},
                       {id::fut_claque_actif, 0}, {id::fut_bruit_actif, 0}, {id::fut_couleur_actif, 0}};
    for (int k = 0; k < 8; k++) {
        const reg::Reglage& x = *reg::trouver(HUIT[k]);
        Etabli e;
        poser(e, 0, v);
        e.frapper(0);
        Son s = e.rendre(0.1);
        // Noise ajoute du bruit, qui casse le son de lui-même : on ne juge que ses retours à zéro.
        for (double vers : {x.max, x.min, x.defaut}) {
            e.regler(atelier::PISTE_BATTERIE, x.id, vers);
            suite(s, e.rendre(0.1));
        }
        const Son apres = k == 3 ? s.depuis(0.25) : s.depuis(0.02);
        const double c = cassure_db(apres.g) - niveaux(apres.g).crete_db;
        std::printf("    %-6s %.1f dB\n", NOMS[k], c);
        VERIFIER(c < -25);
    }
}

BANC(futs_huit_sur_les_kits) {
    // Chaque molette à ses deux bouts, sur les 64 fûts des kits : de combien le volume bouge, et ce que dit la mesure de son
    // nom. Space n'est pas là : il ne change que l'envoi.
    const std::vector<FutDUsine> futs = les_futs();
    std::vector<Mesure> nues;
    std::vector<batterie::SonSeul> sons;
    for (const FutDUsine& f : futs) {
        sons.push_back(batterie::rendre_seul(f.fut, f.v, 1.2));
        nues.push_back(mesurer(sons.back()));
    }
    for (int k = 0; k < 7; k++) {
        const reg::Reglage& r = *reg::trouver(HUIT[k]);
        for (double x : {r.min, r.max}) {
            double bas = 1e9, haut = -1e9;
            std::string ou_bas, ou_haut, sans;
            std::map<int, int> histogramme;
            int rien = 0;
            for (std::size_t i = 0; i < futs.size(); i++) {
                const batterie::SonSeul son = batterie::rendre_seul(futs[i].fut, avec(futs[i].v, HUIT[k], x), 1.2);
                const Mesure a = nues[i], b = mesurer(son);
                const double d = b.lu - a.lu;
                if (d < bas) bas = d, ou_bas = futs[i].nom;
                if (d > haut) haut = d, ou_haut = futs[i].nom;
                histogramme[static_cast<int>(std::lround(d))]++;
                const double sens = x > r.defaut ? 1 : -1;
                const bool bouge = k == 5 ? sens * (b.ms - a.ms) > 1 : k == 6 ? sens * (b.cote - a.cote) > 0.5 : k == 1 ? sens * std::log2(b.hz / a.hz) > 0.05 : ecart_db(sons[i], son) > -30;
                if (!bouge) rien++, sans += (sans.empty() ? "" : ", ") + futs[i].nom;
            }
            std::printf("  %-6s à %6.2f : de %+5.1f LU (%s) à %+5.1f LU (%s) ; sans effet : %d %s\n   ", NOMS[k], x, bas, ou_bas.c_str(), haut, ou_haut.c_str(), rien, rien > 0 && rien < 24 ? sans.c_str() : "");
            for (auto [d, n] : histogramme) std::printf(" %+d:%d", d, n);
            std::printf("\n");
        }
    }
}

ECOUTE(futs_huit_molettes) {
    // Chaque molette sur trois fûts : au repos, à son premier quart, au dernier, à fond d'un côté, à fond de l'autre.
    const std::vector<FutDUsine> l = futs_du_kit("beton");
    for (int f : {0, 1, 3})
        for (int k = 0; k < 7; k++) {
            const reg::Reglage& r = *reg::trouver(HUIT[k]);
            Son s;
            for (double t : {0.5, 0.0, 0.25, 0.5, 0.75, 1.0}) {
                const batterie::SonSeul x = batterie::rendre_seul(f, avec(l[static_cast<std::size_t>(f)].v, HUIT[k], reg::de_norme(r, t)), 0.7);
                suite(s, {x.g, x.d, 48000});
            }
            ecouter("futs", std::string("Molette ") + std::to_string(k + 1) + " " + NOMS[k] + ", " + banc::NOMS_FUTS[f], s);
        }
}
