// TakoTakt Atelier : les sons d'un fût (voir futs.h). La loi des places est celle de la maquette
// (outils/maquettes_batterie/sons.js).
#include "outils/futs.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <string>
#include <string_view>
#include <system_error>
#include <utility>
#include <vector>

#include "batterie/batterie.h"
#include "batterie/modeles.h"
#include "batterie/son_ds.h"
#include "outils/commandes.h"
#include "outils/json.h"
#include "outils/son.h"
#include "outils/sons.h"
#include "registre_gen.h"

namespace atelier::outils {

namespace {

namespace fs = std::filesystem;
namespace id = reg::id;

constexpr int FUTS = 8;
constexpr double FREQUENCE = 48000, SECONDES = 6;
constexpr std::array<const char*, FUTS> NOMS = {"Kick", "Snare", "Hat", "Open", "Clap", "Tom", "Perc", "Ride"};
// Dans l'ordre où l'app les montre.
// Les huit premiers d'abord : ce sont les rangées d'un contrôleur à huit pads. Puis les treize que l'utilisateur a gardés des
// vingt-six faits avec les sons de batterie de la DS.
constexpr std::array<const char*, 21> KITS = {
    "beton", "forge", "neon", "orage", "crypte", "cabane", "velours", "poussiere",
    "909", "707", "trappe", "boule", "transe", "terreur", "amen", "kingston", "sous_sol", "repete", "vinyle", "broyeur", "verglas"};

bool lire_texte(const fs::path& chemin, std::string& t) {
    std::ifstream f(chemin, std::ios::binary);
    if (!f) return false;
    t.assign(std::istreambuf_iterator<char>(f), {});
    return !f.bad();
}

double arrondi(double v, int chiffres) {
    char t[40];
    std::snprintf(t, sizeof t, "%.*g", chiffres, v);
    return std::strtod(t, nullptr);
}

void mesurer_un(SonDeFut& s) {
    batterie::Valeurs v;
    for (const Valeur& x : s.reglages) v.push_back({x.id, x.valeur});
    const batterie::SonSeul r = batterie::rendre_seul(s.fut, v, SECONDES, 1, FREQUENCE);
    const std::size_t n = r.g.size();
    const auto carre = [&](std::size_t i) { return 0.5 * (r.g[i] * r.g[i] + r.d[i] * r.d[i]); };
    double total = 0, pente = 0;
    for (std::size_t i = 0; i < n; i++) total += carre(i);
    for (std::size_t i = 1; i < n; i++) {
        const double g = r.g[i] - r.g[i - 1], d = r.d[i] - r.d[i - 1];
        pente += 0.5 * (g * g + d * d);
    }
    double reste = total;
    std::size_t fin = 0;
    while (fin + 1 < n && (reste -= carre(fin)) >= total * 1e-3) fin++;
    s.energie = total / FREQUENCE;
    s.duree = 1000 * static_cast<double>(fin) / FREQUENCE;
    s.brillance = FREQUENCE / 3.14159265358979323846 * std::asin(std::min(1.0, 0.5 * std::sqrt(pente / std::max(total, 1e-12))));
    s.hauteur = valeur_de(s.reglages, id::fut_corps_actif) >= 0.5 ? valeur_de(s.reglages, id::fut_corps_accord) : 0;
}

// Une moitié vient de la mesure, l'autre de son rang parmi ceux du fût.
std::vector<double> ranges(const std::vector<double>& mesures) {
    std::vector<double> x;
    for (const double m : mesures) x.push_back(std::log(std::max(m, 1e-6)));
    std::vector<double> ordre = x;
    std::sort(ordre.begin(), ordre.end());
    const double etendue = ordre.back() > ordre.front() ? ordre.back() - ordre.front() : 1;
    std::vector<double> r;
    for (const double v : x) {
        const auto rang = static_cast<double>(std::lower_bound(ordre.begin(), ordre.end(), v) - ordre.begin());
        r.push_back(0.5 * (v - ordre.front()) / etendue + 0.5 * rang / static_cast<double>(x.size() - 1));
    }
    return r;
}

// Les voisins trop proches s'écartent : chaque son se vise du doigt.
void placer(SonDeFut* l, std::size_t n) {
    constexpr double ECART = 0.105, COUCHEE = 0.55;
    std::vector<double> durees, brillances;
    // Au hertz près : d'une compilation à l'autre le moteur sonne à un dernier bit près, et l'écartement ci-dessous, qui
    // l'amplifie, rangerait la carte autrement.
    for (std::size_t i = 0; i < n; i++) durees.push_back(l[i].duree), brillances.push_back(std::round(l[i].brillance));
    const std::vector<double> px = ranges(durees), py = ranges(brillances);
    for (std::size_t i = 0; i < n; i++) l[i].x = 0.07 + 0.86 * px[i], l[i].y = 0.09 + 0.82 * py[i];
    for (int tour = 0; tour < 400; tour++)
        for (std::size_t i = 0; i < n; i++)
            for (std::size_t j = 0; j < i; j++) {
                const double dx = l[i].x - l[j].x + 1e-4 * static_cast<double>(i - j), dy = COUCHEE * (l[i].y - l[j].y) + 1e-4;
                const double d = std::hypot(dx, dy);
                if (d < ECART) {
                    const double k = 0.5 * (ECART - d) / d;
                    l[i].x += k * dx, l[j].x -= k * dx;
                    l[i].y += k * dy / COUCHEE, l[j].y -= k * dy / COUCHEE;
                }
                for (SonDeFut* s : {&l[i], &l[j]}) s->x = std::clamp(s->x, 0.05, 0.95), s->y = std::clamp(s->y, 0.08, 0.92);
            }
    for (std::size_t i = 0; i < n; i++) l[i].x = std::round(l[i].x * 1000) / 1000, l[i].y = std::round(l[i].y * 1000) / 1000;
}

}  // namespace

bool mesurer_les_futs(const std::string& dossier, int fils, std::vector<SonDeFut>& sons, std::string& pourquoi) {
    const auto rate = [&](const fs::path& ou, const std::string& quoi) { return pourquoi = ou.string() + " : " + quoi, false; };
    std::string t;
    Json registre;
    const fs::path contrat = fs::path(dossier) / ".." / "contrats" / "reglages" / "batterie.json";
    if (!lire_texte(contrat, t)) return rate(contrat, "illisible");
    if (!lire_json(t, registre, pourquoi)) return rate(contrat, pourquoi);
    if (registre["modules"].liste.empty()) return rate(contrat, "aucun module");
    const Json& noms = registre["modules"].liste[0]["noms_modeles"];
    std::vector<Son> kits(KITS.size());
    for (std::size_t k = 0; k < KITS.size(); k++) {
        const fs::path la = fs::path(dossier) / "kits" / (std::string(KITS[k]) + ".json");
        if (!lire_texte(la, t)) return rate(la, "illisible");
        if (!lire_son(t, kits[k], pourquoi)) return rate(la, pourquoi);
        if (kits[k].futs.size() != FUTS) return rate(la, "pas huit fûts");
    }
    sons.clear();
    for (int f = 0; f < FUTS; f++) {
        const std::vector<Json>& siens = noms[NOMS[static_cast<std::size_t>(f)]].liste;
        const int nombre = batterie::nb_modeles(batterie::famille_de(f));
        if (siens.size() != static_cast<std::size_t>(nombre)) return rate(contrat, "pas un nom par modèle");
        for (int m = 0; m < nombre; m++) {
            SonDeFut s{f, siens[static_cast<std::size_t>(m)].s, "", {}};
            // Comme modeles.json, que lit l'app : six chiffres.
            for (const batterie::Valeur& v : batterie::modele(f, m)) s.reglages.push_back({v.id, arrondi(v.valeur, 6)});
            sons.push_back(std::move(s));
        }
        for (const Son& k : kits) {
            SonDeFut s{f, "", k.nom, {}};
            for (const Valeur& v : k.futs[static_cast<std::size_t>(f)])
                if (v.id != id::fut_note && v.id != id::fut_groupe) s.reglages.push_back(v);
            s.nom = siens[static_cast<std::size_t>(std::clamp(static_cast<int>(valeur_de(s.reglages, id::fut_modele)), 0, nombre - 1))].s;
            sons.push_back(std::move(s));
        }
    }
    a_plusieurs(static_cast<int>(sons.size()), fils, [](void* moi, int i) { mesurer_un((*static_cast<std::vector<SonDeFut>*>(moi))[static_cast<std::size_t>(i)]); }, &sons);
    for (std::size_t de = 0; de < sons.size();) {
        std::size_t a = de;
        while (a < sons.size() && sons[a].fut == sons[de].fut) a++;
        placer(&sons[de], a - de);
        de = a;
    }
    return true;
}

std::string futs_json(const std::vector<SonDeFut>& sons) {
    Json j = Json::un_objet(), liste = Json::une_liste();
    for (const SonDeFut& s : sons) {
        Json x = Json::un_objet(), reglages = Json::un_objet();
        x.mettre("fut", Json::de(s.fut));
        x.mettre("nom", Json::de(s.nom));
        // Les clés que l'app lit toujours sont toujours là : un texte vide ne s'écrirait pas.
        x.objet.emplace_back("kit", Json::de(s.kit));
        x.mettre("duree", Json::de(std::round(s.duree)));
        x.mettre("brillance", Json::de(std::round(s.brillance)));
        x.mettre("energie", Json::de(arrondi(s.energie, 4)));
        x.mettre("hauteur", Json::de(arrondi(s.hauteur, 5)));
        x.mettre("x", Json::de(s.x));
        x.mettre("y", Json::de(s.y));
        std::vector<std::pair<std::string, double>> r;
        for (const Valeur& v : s.reglages) r.emplace_back(reg::trouver(v.id)->id, v.valeur);
        std::sort(r.begin(), r.end());
        for (const auto& [nom, v] : r) reglages.mettre(nom.c_str(), Json::de(v));
        x.objet.emplace_back("reglages", std::move(reglages));
        liste.ajouter(std::move(x));
    }
    j.mettre("format", Json::de(std::string("takotakt-futs")));
    j.mettre("version", Json::de(1));
    j.mettre("sons", std::move(liste));
    return ecrire_json(j);
}

bool commande_futs(int argc, char** argv, int& code) {
    if (std::string_view(argv[1]) != "--mesurer-futs") return false;
    int fils = 3;
    if (argc == 5 && std::string_view(argv[3]) == "--fils") fils = std::clamp(std::atoi(argv[4]), 1, 16);
    else if (argc != 3) {
        std::fputs(AIDE_COMMANDES, stderr);
        return code = 2, true;
    }
    std::vector<SonDeFut> sons;
    std::string pourquoi;
    code = 1;
    if (!mesurer_les_futs(argv[2], fils, sons, pourquoi)) {
        std::fprintf(stderr, "atelier-moteur : %s\n", pourquoi.c_str());
        return true;
    }
    // Écrit à côté, puis prend le nom : un arrêt au milieu n'abîme pas le fichier d'avant.
    const fs::path la = fs::path(argv[2]) / "futs.json", partiel = la.string() + ".partiel";
    std::ofstream f(partiel, std::ios::binary | std::ios::trunc);
    f << futs_json(sons);
    f.close();
    std::error_code e;
    if (f) fs::rename(partiel, la, e);
    if (!f || e) {
        std::fprintf(stderr, "atelier-moteur : %s ne s'écrit pas\n", la.c_str());
        return true;
    }
    std::printf("%zu sons\n", sons.size());
    return code = 0, true;
}

}  // namespace atelier::outils
