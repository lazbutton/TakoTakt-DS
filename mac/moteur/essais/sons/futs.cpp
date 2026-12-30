// Les 560 sons d'un fût (S304) : le fichier que lit l'app est celui que rend ce moteur.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <fstream>
#include <iterator>
#include <string>
#include <vector>

#include "essai.h"
#include "outils/futs.h"
#include "outils/json.h"

using namespace atelier::outils;

// S'il échoue, un kit, un modèle ou le moteur a changé : relancer « atelier-moteur --mesurer-futs mac/sons », puis committer
// mac/sons/futs.json.
ESSAI(futs_les_sons_sont_ceux_du_moteur) {
    const std::string dossier = std::string(ATELIER_VECTEURS) + "/../../sons";
    std::vector<SonDeFut> sons;
    std::string pourquoi;
    VERIFIER(mesurer_les_futs(dossier, 2, sons, pourquoi));
    VERIFIER_TEXTE(pourquoi, "");
    // Vingt et un kits par fût, et ses modèles : le kick et le tom, puis la caisse, le clap et la percussion, puis les charleys.
    VERIFIER(sons.size() == 8 * 21 + 2 * 65 + 3 * 55 + 3 * 59);
    std::ifstream f(dossier + "/futs.json", std::ios::binary);
    const std::string texte{std::istreambuf_iterator<char>(f), {}};
    Json ecrit, neuf;
    VERIFIER(lire_json(texte, ecrit, pourquoi));
    VERIFIER(lire_json(futs_json(sons), neuf, pourquoi));
    const std::vector<Json>&a = ecrit["sons"].liste, &b = neuf["sons"].liste;
    VERIFIER(a.size() == b.size());
    std::string en_retard;
    for (std::size_t i = 0; i < std::min(a.size(), b.size()); i++) {
        // Un autre compilateur arrondit un peu autrement.
        const auto pres = [&](const char* cle, double part) { return std::fabs(a[i][cle].n - b[i][cle].n) <= part * std::max(std::fabs(b[i][cle].n), 1e-9); };
        bool bon = a[i]["nom"].s == b[i]["nom"].s && a[i]["kit"].s == b[i]["kit"].s && pres("duree", 0.02) && pres("brillance", 0.02) && pres("energie", 0.02) &&
                   std::fabs(a[i]["x"].n - b[i]["x"].n) < 0.02 && std::fabs(a[i]["y"].n - b[i]["y"].n) < 0.02;
        const auto &ra = a[i]["reglages"].objet, &rb = b[i]["reglages"].objet;
        bon = bon && ra.size() == rb.size();
        for (std::size_t k = 0; bon && k < ra.size(); k++) bon = ra[k].first == rb[k].first && std::fabs(ra[k].second.n - rb[k].second.n) <= 1e-4 * std::max(1.0, std::fabs(rb[k].second.n));
        if (!bon) en_retard += " " + b[i]["kit"].s + "/" + b[i]["nom"].s;
    }
    VERIFIER_TEXTE(en_retard, "");
}
