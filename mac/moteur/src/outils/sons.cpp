// TakoTakt Atelier : les commandes de la sonothèque (voir sons.h).
#include "outils/sons.h"

#include <algorithm>
#include <array>
#include <atomic>
#include <cerrno>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <string>
#include <string_view>
#include <system_error>
#include <thread>
#include <utility>
#include <vector>

#include "outils/commandes.h"
#include "outils/fabriquer_sons.h"
#include "outils/huit.h"
#include "outils/json.h"
#include "outils/wav.h"

namespace atelier::outils {

namespace {

namespace fs = std::filesystem;

constexpr double SILENCE_S = 0.5;

bool lire_texte(const fs::path& chemin, std::string& t) {
    std::ifstream f(chemin, std::ios::binary);
    if (!f) return false;
    t.assign(std::istreambuf_iterator<char>(f), {});
    return !f.bad();
}

// Écrit à côté, puis prend le nom : un arrêt au milieu n'abîme pas le fichier d'avant.
bool ecrire_texte(const fs::path& chemin, const std::string& t) {
    const fs::path partiel = chemin.string() + ".partiel";
    {
        std::ofstream f(partiel, std::ios::binary | std::ios::trunc);
        f << t;
        f.close();
        if (!f) return false;
    }
    std::error_code e;
    fs::rename(partiel, chemin, e);
    return !e;
}

int rate(const std::string& quoi) {
    std::fprintf(stderr, "atelier-moteur : %s\n", quoi.c_str());
    return 1;
}

double rond(double v, double pas) { return std::round(v / pas) * pas; }

int indexer(const std::string& dossier, int fils) {
    std::vector<SonLu> sons;
    std::string pourquoi;
    if (!lire_les_sons(dossier, sons, pourquoi)) return rate(pourquoi);
    struct Travail {
        const std::vector<SonLu>& sons;
        std::vector<MesuresSon> mesures;
    } t{sons, std::vector<MesuresSon>(sons.size())};
    a_plusieurs(static_cast<int>(sons.size()), fils, [](void* moi, int i) {
        auto& x = *static_cast<Travail*>(moi);
        x.mesures[static_cast<std::size_t>(i)] = mesurer(x.sons[static_cast<std::size_t>(i)].son);
    }, &t);
    int hors = 0;
    for (std::size_t i = 0; i < sons.size(); i++) {
        const MesuresSon& m = t.mesures[i];
        if (m.fini && std::fabs(m.intensite - INTENSITE_VISEE) <= VISEE_INTENSITE_LU && m.crete < 0) continue;
        std::printf("%s : %.1f LUFS, crête %.1f dB%s\n", sons[i].id.c_str(), m.intensite, m.crete, m.fini ? "" : ", des valeurs folles");
        hors++;
    }
    if (!ecrire_texte(fs::path(dossier) / "index.json", index_json(sons, t.mesures))) return rate("index.json ne s'écrit pas");
    std::printf("%zu sons mesurés, %d hors des visées\n", sons.size(), hors);
    return 0;
}

// « noms » : ceux-là seulement (pour régler une règle) ; aucun : tous.
int fabriquer(const std::string& dossier, int fils, const std::vector<std::string>& noms) {
    struct Fait {
        int rang = 0;
        Son ds;
        Pousse pousse;
    };
    // Le dossier d'abord : un fichier illisible se dit tout de suite, pas après un quart d'heure de fabrication.
    std::vector<SonLu> avant;
    std::string pourquoi;
    if (!lire_les_sons(dossier, avant, pourquoi)) return rate(pourquoi);
    std::vector<Fait> faits;
    for (int i = 0; i < nombre_de_sons_ds(); i++)
        if (noms.empty() || std::find(noms.begin(), noms.end(), son_de_la_ds(i, false).nom) != noms.end()) faits.push_back({i, {}, {}});
    a_plusieurs(static_cast<int>(faits.size()), fils, [](void* moi, int i) {
        Fait& f = (*static_cast<std::vector<Fait>*>(moi))[static_cast<std::size_t>(i)];
        f.ds = son_de_la_ds(f.rang);
        f.pousse = pousser(f.ds);
    }, &faits);
    // Ceux d'avant s'en vont, sauf ceux que la DS n'a plus : ils ne se refabriqueraient pas.
    std::error_code e;
    for (const SonLu& s : avant)
        if (!s.son.ds.empty() && est_sur_la_ds(s.son.ds) && noms.empty()) fs::remove(fs::path(dossier) / (s.id + ".json"), e);
    for (const Fait& f : faits) {
        for (const Son* s : {&f.ds, &f.pousse.son}) {
            const fs::path ou = fs::path(dossier) / (identifiant(*s) + ".json");
            fs::create_directories(ou.parent_path(), e);
            if (!ecrire_texte(ou, ecrire_son(*s))) return rate(ou.string() + " ne s'écrit pas");
        }
        std::printf("%-12s", f.ds.nom.c_str());
        for (const Dose& d : f.pousse.doses) std::printf("  %s %.0f %%", d.ingredient.c_str(), 100 * d.part);
        std::printf("\n");
    }
    return indexer(dossier, fils);
}

int niveler_les_sons(int argc, char** argv) {
    for (int i = 2; i < argc; i++) {
        std::string t, pourquoi;
        Son s;
        if (!lire_texte(argv[i], t)) return rate(std::string(argv[i]) + " : " + std::strerror(errno));
        if (!lire_son(t, s, pourquoi)) return rate(std::string(argv[i]) + " : " + pourquoi);
        const double manque = niveler(s);
        if (!ecrire_texte(argv[i], ecrire_son(s))) return rate(std::string(argv[i]) + " ne s'écrit pas");
        std::printf("%s : %s", s.nom.c_str(), std::fabs(manque) < VISEE_INTENSITE_LU ? "à sa place\n" : "");
        if (std::fabs(manque) >= VISEE_INTENSITE_LU) std::printf("il manque %.1f LU : son volume est au bout de sa course\n", manque);
    }
    return 0;
}

// Donne à des sons écrits à la main les huit molettes de tous (huit.h), dans leur fichier. Un son qui les a déjà ne
// bouge pas. Ce que ses macros faisaient et que la règle ne reprend pas est perdu : la commande le dit.
int recabler_les_sons(const std::vector<std::string>& chemins, int fils) {
    struct Fait {
        std::string chemin, pourquoi;
        Son son;
        Recablage dit;
        bool fait = false;
    };
    std::vector<Fait> faits(chemins.size());
    for (std::size_t i = 0; i < chemins.size(); i++) faits[i].chemin = chemins[i];
    a_plusieurs(static_cast<int>(faits.size()), fils, [](void* moi, int i) {
        Fait& f = (*static_cast<std::vector<Fait>*>(moi))[static_cast<std::size_t>(i)];
        std::string t;
        if (!lire_texte(f.chemin, t)) {
            f.pourquoi = "illisible";
            return;
        }
        if (!lire_son(t, f.son, f.pourquoi)) return;
        // Le verdict de l'outil n'a de sens que pour un son qu'il vient de recâbler.
        if (!suit_les_huit(f.son)) f.dit = recabler(f.son), f.fait = true;
        // Ce qu'on va écrire se relit : un fil hors de ses bornes ne part pas dans le fichier.
        Son relu;
        lire_son(ecrire_son(f.son), relu, f.pourquoi);
    }, &faits);
    int code = 0;
    for (const Fait& f : faits) {
        if (!f.pourquoi.empty() || !ecrire_texte(f.chemin, ecrire_son(f.son))) {
            code = rate(f.chemin + " : " + (f.pourquoi.empty() ? "ne s'écrit pas" : f.pourquoi));
            continue;
        }
        std::printf("%s\n", identifiant(f.son).c_str());
        for (const std::string& g : f.dit.gardes) std::printf("  garde  %s\n", g.c_str());
        for (const std::string& p : f.dit.perdus) std::printf("  perd   %s\n", p.c_str());
        for (std::size_t k = 0; k < f.dit.molettes.size() && f.fait; k++) {
            const Jugement& j = f.dit.molettes[k];
            if (!j.fait) std::printf("  MUETTE %s\n", les_huit(f.son.kit())[k]);
            if (!j.tient) std::printf("  FORTE  %s : %+.1f LU et %+.1f dB de crête, %+.1f LU et %+.1f dB\n", les_huit(f.son.kit())[k], j.bouts[0].lu, j.bouts[0].crete, j.bouts[1].lu, j.bouts[1].crete);
        }
    }
    return code;
}

int ecouter_les_sons(const std::string& dossier, const std::string& vers) {
    std::vector<SonLu> sons;
    std::string pourquoi;
    if (!lire_les_sons(dossier, sons, pourquoi)) return rate(pourquoi);
    std::error_code e;
    for (const SonLu& s : sons) {
        if (!s.son.pousse_de.empty()) continue;
        const auto pousse = std::find_if(sons.begin(), sons.end(), [&](const SonLu& x) { return x.son.pousse_de == s.id; });
        const fs::path ou = fs::path(vers) / (s.id + ".wav");
        fs::create_directories(ou.parent_path(), e);
        if (!ecrire_wav(ou.string(), a_ecouter(s.son, pousse != sons.end() ? &pousse->son : nullptr), pourquoi)) return rate(pourquoi);
    }
    return 0;
}

}  // namespace

void a_plusieurs(int n, int fils, void (*faire)(void* moi, int rang), void* moi) {
    std::atomic<int> suivant{0};
    std::vector<std::thread> equipe;
    const auto travailler = [&] {
        for (int i = suivant++; i < n; i = suivant++) faire(moi, i);
    };
    for (int f = 1; f < std::min(fils, n); f++) equipe.emplace_back(travailler);
    travailler();
    for (std::thread& t : equipe) t.join();
}

std::string empreinte_de(const std::string& octets) {
    // FNV-1a, 64 bits : de quoi voir qu'un fichier a changé depuis sa mesure.
    std::uint64_t h = 0xCBF29CE484222325ull;
    for (const char c : octets) h = (h ^ static_cast<unsigned char>(c)) * 0x100000001B3ull;
    char t[20];
    std::snprintf(t, sizeof t, "%016llx", static_cast<unsigned long long>(h));
    return t;
}

bool lire_les_sons(const std::string& dossier, std::vector<SonLu>& sons, std::string& pourquoi) {
    std::error_code e;
    if (!fs::is_directory(dossier, e)) return pourquoi = dossier + " : pas un dossier", false;
    for (const char* famille : FAMILLES) {
        const fs::path la = fs::path(dossier) / famille;
        if (!fs::is_directory(la, e)) continue;
        for (const fs::directory_entry& f : fs::directory_iterator(la, e)) {
            if (f.path().extension() != ".json") continue;
            SonLu s;
            std::string t;
            s.id = std::string(famille) + "/" + f.path().stem().string();
            if (!lire_texte(f.path(), t)) return pourquoi = s.id + " : illisible", false;
            if (!lire_son(t, s.son, pourquoi)) return pourquoi = s.id + " : " + pourquoi, false;
            if (s.son.famille != famille) return pourquoi = s.id + " : il se dit de la famille « " + s.son.famille + " »", false;
            s.empreinte = empreinte_de(t);
            sons.push_back(std::move(s));
        }
    }
    // Par famille, dans leur ordre, puis par nom de fichier.
    const auto rang = [](const SonLu& s) { return std::find(FAMILLES.begin(), FAMILLES.end(), s.son.famille); };
    std::sort(sons.begin(), sons.end(), [&](const SonLu& a, const SonLu& b) { return rang(a) != rang(b) ? rang(a) < rang(b) : a.id < b.id; });
    return true;
}

std::string index_json(const std::vector<SonLu>& sons, const std::vector<MesuresSon>& mesures) {
    Json j = Json::un_objet(), liste = Json::une_liste();
    for (std::size_t i = 0; i < sons.size(); i++) {
        const Son& s = sons[i].son;
        const MesuresSon& m = mesures[i];
        Json x = Json::un_objet(), caracteres = Json::une_liste(), dit = Json::un_objet(), forme = Json::une_liste();
        x.mettre("id", Json::de(sons[i].id));
        x.mettre("nom", Json::de(s.nom));
        x.mettre("famille", Json::de(s.famille));
        for (const std::string& c : s.caracteres) caracteres.ajouter(Json::de(c));
        x.mettre("caracteres", std::move(caracteres));
        x.mettre("description", Json::de(s.description));
        x.mettre("auteur", Json::de(s.auteur));
        x.mettre("note", Json::de(s.note));
        x.mettre("ds", Json::de(s.ds));
        x.mettre("pousse_de", Json::de(s.pousse_de));
        x.mettre("empreinte", Json::de(sons[i].empreinte));
        dit.mettre("attaque", Json::de(rond(m.attaque, 1)));
        dit.mettre("duree", Json::de(rond(m.duree, 1)));
        dit.mettre("brillance", Json::de(rond(m.brillance, 1)));
        dit.mettre("largeur", Json::de(rond(m.largeur, 0.1)));
        dit.mettre("intensite", Json::de(rond(m.intensite, 0.01)));
        dit.mettre("crete", Json::de(rond(m.crete, 0.1)));
        x.mettre("mesures", std::move(dit));
        for (const double v : m.forme) forme.ajouter(Json::de(v));
        x.mettre("forme", std::move(forme));
        liste.ajouter(std::move(x));
    }
    j.mettre("format", Json::de(std::string("takotakt-sons")));
    j.mettre("version", Json::de(1));
    j.mettre("intensite", Json::de(INTENSITE_VISEE));
    j.mettre("sons", std::move(liste));
    return ecrire_json(j);
}

Stereo a_ecouter(const Son& s, const Son* pousse) {
    Stereo r = jouer(s, phrase(s));
    if (pousse == nullptr) return r;
    const Stereo p = jouer(*pousse, phrase(*pousse));
    for (auto [vers, de] : {std::pair{&r.g, &p.g}, std::pair{&r.d, &p.d}}) {
        vers->insert(vers->end(), static_cast<std::size_t>(SILENCE_S * FREQUENCE_MESURE), 0.0);
        vers->insert(vers->end(), de->begin(), de->end());
    }
    return r;
}

bool ecrire_wav(const std::string& chemin, const Stereo& s, std::string& pourquoi) {
    EcritureWav w;
    return w.ouvrir(chemin, static_cast<std::uint32_t>(FREQUENCE_MESURE), FormatWav::entier24, pourquoi) && w.ecrire(s.g.data(), s.d.data(), s.g.size()) && w.terminer(pourquoi);
}

bool commande_sons(int argc, char** argv, int& code) {
    const std::string_view quoi = argv[1];
    if (quoi == "--niveler-sons" && argc > 2) return code = niveler_les_sons(argc, argv), true;
    if (quoi == "--ecouter-sons" && argc == 4) return code = ecouter_les_sons(argv[2], argv[3]), true;
    const bool recable = quoi == "--recabler-sons";
    if (!recable && quoi != "--sons" && quoi != "--mesurer-sons" && quoi != "--niveler-sons" && quoi != "--ecouter-sons") return false;
    int fils = 3;
    std::vector<std::string> noms;
    bool compris = argc > 2 && (recable || quoi == "--sons" || quoi == "--mesurer-sons");
    for (int i = recable ? 2 : 3; i < argc && compris; i++) {
        if (std::string_view(argv[i]) == "--fils" && i + 1 < argc) fils = std::clamp(std::atoi(argv[++i]), 1, 16);
        else if ((recable || quoi == "--sons") && argv[i][0] != '-') noms.emplace_back(argv[i]);
        else compris = false;
    }
    compris = compris && (!recable || !noms.empty());
    if (!compris) {
        std::fputs(AIDE_COMMANDES, stderr);
        return code = 2, true;
    }
    code = recable ? recabler_les_sons(noms, fils) : quoi == "--sons" ? fabriquer(argv[2], fils, noms) : indexer(argv[2], fils);
    return true;
}

}  // namespace atelier::outils
