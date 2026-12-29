// TakoTakt Atelier : les plugins du Mac (voir liste.h).
#include "plugins/liste.h"

#include <algorithm>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iterator>
#include <set>
#include <string_view>
#include <tuple>
#include <utility>

#include <CoreFoundation/CoreFoundation.h>
#include <dirent.h>
#include <sys/stat.h>
#include <unistd.h>

#include "outils/json.h"

namespace atelier::plugins {

namespace {

using outils::Json;

constexpr const char* DOSSIERS = "ATELIER_PLUGINS";
constexpr const char* GARDE = "ATELIER_PLUGINS_GARDE";
constexpr const char* FICHIER = "/plugins.json";
constexpr double VERSION = 2;                       // la 1 ne gardait que les effets : ses paquets sont à regarder de nouveau
constexpr int PROFONDEUR = 8;                       // un dossier qui se contient lui-même, par un lien, s'arrête là
constexpr std::size_t DIT_MAX = 4u << 20;           // un moduleinfo.json fait quelques kilo-octets

std::string env(const char* nom) {
    const char* v = std::getenv(nom);
    return v != nullptr ? v : "";
}

bool finit_par(std::string_view s, std::string_view fin) { return s.size() >= fin.size() && s.substr(s.size() - fin.size()) == fin; }

std::int64_t date_de(const std::string& chemin) {
    struct stat s {};
    // Une mise à jour remplace son Info.plist ; le dossier lui-même peut garder sa date.
    if (stat((chemin + "/Contents/Info.plist").c_str(), &s) != 0 && stat(chemin.c_str(), &s) != 0) return 0;
    return static_cast<std::int64_t>(s.st_mtimespec.tv_sec) * 1000 + s.st_mtimespec.tv_nsec / 1000000;
}

void parcourir(const std::string& dossier, int profondeur, std::set<std::pair<dev_t, ino_t>>& vus, std::vector<Paquet>& vers) {
    struct stat s {};
    if (profondeur > PROFONDEUR || stat(dossier.c_str(), &s) != 0 || !S_ISDIR(s.st_mode) || !vus.insert({s.st_dev, s.st_ino}).second) return;
    if (finit_par(dossier, ".vst3")) {
        vers.push_back({dossier, date_de(dossier), {}, {}});
        return;
    }
    DIR* d = opendir(dossier.c_str());
    if (d == nullptr) return;
    std::vector<std::string> noms;
    while (const dirent* e = readdir(d))
        if (e->d_name[0] != '.') noms.emplace_back(e->d_name);
    closedir(d);
    std::sort(noms.begin(), noms.end());
    for (const std::string& nom : noms) parcourir(dossier + "/" + nom, profondeur + 1, vus, vers);
}

// Le JSON d'un moduleinfo.json en est un que JSON ne lit pas : des commentaires, et une virgule après le dernier.
std::string sans_fantaisies(const std::string& s) {
    std::string o;
    for (std::size_t i = 0; i < s.size(); i++) {
        if (s[i] == '"') {
            const std::size_t debut = i++;
            while (i < s.size() && s[i] != '"') i += s[i] == '\\' ? 2 : 1;
            o.append(s, debut, i - debut + 1);
        } else if (s[i] == '/' && i + 1 < s.size() && s[i + 1] == '/') {
            while (i + 1 < s.size() && s[i + 1] != '\n') i++;
        } else if (s[i] == '/' && i + 1 < s.size() && s[i + 1] == '*') {
            const std::size_t fin = s.find("*/", i + 2);
            i = fin == std::string::npos ? s.size() : fin + 1;
        } else if (s[i] == ']' || s[i] == '}') {
            while (!o.empty() && (o.back() == ' ' || o.back() == '\n' || o.back() == '\r' || o.back() == '\t')) o.pop_back();
            if (!o.empty() && o.back() == ',') o.pop_back();
            o += s[i];
        } else {
            o += s[i];
        }
    }
    return o;
}

Json en_json(const Trouve& t) {
    Json j = Json::un_objet();
    j.mettre("id", Json::de(t.id));
    j.mettre("nom", Json::de(t.nom));
    j.mettre("editeur", Json::de(t.editeur));
    j.mettre("version", Json::de(t.version));
    j.mettre("genres", Json::de(t.genres));
    return j;
}

}  // namespace

Lieux lieux_dits() {
    Lieux l;
    const std::string tous = env(DOSSIERS);
    for (std::size_t i = 0; i <= tous.size();) {
        const std::size_t fin = std::min(tous.find(':', i), tous.size());
        if (fin > i) l.dossiers.push_back(tous.substr(i, fin - i));
        i = fin + 1;
    }
    l.garde = env(GARDE);
    return l;
}

Lieux lieux(bool avec_son) {
    if (!avec_son) return lieux_dits();
    const std::string chez_moi = env("HOME");
    Lieux l{{"/Library/Audio/Plug-Ins/VST3"}, {}};
    if (!chez_moi.empty()) {
        l.dossiers.insert(l.dossiers.begin(), chez_moi + "/Library/Audio/Plug-Ins/VST3");
        l.garde = chez_moi + "/Library/Caches/TakoTakt Atelier";
    }
    return l;
}

void dire_a_l_export(const Lieux& l) {
    std::string tous;
    for (const std::string& d : l.dossiers) tous += (tous.empty() ? "" : ":") + d;
    if (!tous.empty()) setenv(DOSSIERS, tous.c_str(), 1);
    if (!l.garde.empty()) setenv(GARDE, l.garde.c_str(), 1);
}

std::vector<Paquet> parcourir(const std::vector<std::string>& dossiers) {
    std::vector<Paquet> vers;
    std::set<std::pair<dev_t, ino_t>> vus;
    for (const std::string& d : dossiers) parcourir(d, 0, vus, vers);
    return vers;
}

bool lire_ce_qu_il_dit(Paquet& p) {
    for (const char* ou : {"/Contents/Resources/moduleinfo.json", "/Contents/moduleinfo.json"}) {
        std::ifstream f(p.chemin + ou, std::ios::binary);
        if (!f) continue;
        const std::string texte{std::istreambuf_iterator<char>(f), {}};
        Json j;
        std::string pourquoi;
        if (texte.size() > DIT_MAX || !outils::lire_json(sans_fantaisies(texte), j, pourquoi)) continue;
        std::vector<Trouve> plugins;
        bool lisible = !j["Classes"].liste.empty();
        for (const Json& c : j["Classes"].liste) {
            std::string genres;
            for (const Json& g : c["Sub Categories"].liste) genres += (genres.empty() ? "" : "|") + g.s;
            if (!est_un_plugin(c["Category"].s)) continue;
            std::string id = c["CID"].s;
            for (char& x : id) x = x >= 'a' && x <= 'f' ? static_cast<char>(x - 'a' + 'A') : x;
            // Une classe sans identifiant lisible : on ne s'y fie pas, il se présentera lui-même.
            lisible = lisible && id.size() == 32 && id.find_first_not_of("0123456789ABCDEF") == std::string::npos;
            plugins.push_back({id, c["Name"].s, c["Vendor"].s.empty() ? j["Factory Info"]["Vendor"].s : c["Vendor"].s, c["Version"].s, genres, p.chemin});
        }
        if (!lisible) continue;
        p.plugins = std::move(plugins);
        return true;
    }
    return false;
}

std::string illisible(const std::string& chemin) {
    CFURLRef url = CFURLCreateFromFileSystemRepresentation(nullptr, reinterpret_cast<const UInt8*>(chemin.data()), static_cast<CFIndex>(chemin.size()), true);
    if (url == nullptr) return "Its path cannot be read";
    CFArrayRef processeurs = CFBundleCopyExecutableArchitecturesForURL(url);
    CFRelease(url);
    if (processeurs == nullptr) return "There is no program inside";
#if defined(__aarch64__)
    constexpr int ICI = kCFBundleExecutableArchitectureARM64;
#else
    constexpr int ICI = kCFBundleExecutableArchitectureX86_64;
#endif
    bool ici = false;
    for (CFIndex i = 0; i < CFArrayGetCount(processeurs); i++) {
        int n = 0;
        CFNumberGetValue(static_cast<CFNumberRef>(CFArrayGetValueAtIndex(processeurs, i)), kCFNumberIntType, &n);
        ici = ici || n == ICI;
    }
    CFRelease(processeurs);
    return ici ? "" : "It is not made for this Mac's processor: look for an update";
}

bool Liste::lire(const std::string& garde) {
    fichier_ = garde.empty() ? "" : garde + FICHIER;
    paquets_.clear();
    ecartes_.clear();
    soupconnes_.clear();
    if (fichier_.empty()) return false;
    std::ifstream f(fichier_, std::ios::binary);
    if (!f) return false;
    Json j;
    std::string pourquoi;
    // Illisible, ou d'une autre version : ce n'est qu'un cache, il se refait.
    if (!outils::lire_json({std::istreambuf_iterator<char>(f), {}}, j, pourquoi) || j["version"].n < 1 || j["version"].n > VERSION) return false;
    // D'une version d'avant, on garde ceux qu'on a écartés : les recharger pourrait refaire tomber le moteur.
    for (const Json& p : j["version"].n == VERSION ? j["paquets"].liste : std::vector<Json>{}) {
        Paquet x{p["chemin"].s, std::atoll(p["date"].s.c_str()), {}, p["pourquoi"].s};
        for (const Json& t : p["plugins"].liste) x.plugins.push_back({t["id"].s, t["nom"].s, t["editeur"].s, t["version"].s, t["genres"].s, x.chemin});
        if (!x.chemin.empty()) retenir(std::move(x));
    }
    for (const Json& e : j["ecartes"].liste)
        if (!e["id"].s.empty()) ecartes_[e["id"].s] = e["pourquoi"].s;
    for (const Json& s : j["soupconnes"].liste) soupconnes_.insert(s.s);
    return true;
}

void Liste::ecrire() const {
    if (fichier_.empty()) return;
    Json j = Json::un_objet(), paquets = Json::une_liste(), ecartes = Json::une_liste(), soupconnes = Json::une_liste();
    j.mettre("version", Json::de(VERSION));
    for (const auto& [chemin, p] : paquets_) {
        Json x = Json::un_objet(), plugins = Json::une_liste();
        x.mettre("chemin", Json::de(chemin));
        x.mettre("date", Json::de(std::to_string(p.date)));       // un texte : un nombre n'y garde que sept chiffres
        for (const Trouve& t : p.plugins) plugins.ajouter(en_json(t));
        x.mettre("plugins", std::move(plugins));
        x.mettre("pourquoi", Json::de(p.pourquoi));
        paquets.ajouter(std::move(x));
    }
    for (const auto& [id, pourquoi] : ecartes_) {
        Json x = Json::un_objet();
        x.mettre("id", Json::de(id));
        x.mettre("pourquoi", Json::de(pourquoi));
        ecartes.ajouter(std::move(x));
    }
    j.mettre("paquets", std::move(paquets));
    for (const std::string& id : soupconnes_) soupconnes.ajouter(Json::de(id));
    j.mettre("ecartes", std::move(ecartes));
    j.mettre("soupconnes", std::move(soupconnes));
    // À côté, puis d'un coup : un moteur tué au milieu ne laisse pas un fichier coupé.
    mkdir(fichier_.substr(0, fichier_.rfind('/')).c_str(), 0755);
    const std::string neuf = fichier_ + "." + std::to_string(getpid());
    {
        std::ofstream f(neuf, std::ios::binary | std::ios::trunc);
        f << outils::ecrire_json(j);
        if (!f.flush()) {
            std::remove(neuf.c_str());
            return;
        }
    }
    if (std::rename(neuf.c_str(), fichier_.c_str()) != 0) std::remove(neuf.c_str());
}

const Trouve* Liste::trouver(const std::string& id) const {
    for (const auto& [chemin, p] : paquets_)
        for (const Trouve& t : p.plugins)
            if (t.id == id) return &t;
    return nullptr;
}

std::vector<Paquet> Liste::a_regarder(const std::vector<Paquet>& ici, bool tout) {
    if (tout) {
        ecartes_.clear();
        soupconnes_.clear();
    }
    std::map<std::string, Paquet> gardes;
    std::vector<Paquet> neufs;
    for (const Paquet& p : ici) {
        const auto i = paquets_.find(p.chemin);
        if (!tout && i != paquets_.end() && i->second.date == p.date) gardes.insert(*i);
        else neufs.push_back(p);
    }
    paquets_ = std::move(gardes);
    return neufs;
}

std::string Liste::ecarte(const std::string& id) const {
    const auto i = ecartes_.find(id);
    return i != ecartes_.end() ? i->second : "";
}

std::vector<Trouve> Liste::trouves() const {
    std::vector<Trouve> tous;
    std::set<std::string> vus;      // le même plugin, dans deux dossiers : le premier
    for (const auto& [chemin, p] : paquets_)
        for (const Trouve& t : p.plugins)
            if (vus.insert(t.id).second) tous.push_back(t);
    std::sort(tous.begin(), tous.end(), [](const Trouve& a, const Trouve& b) { return std::tie(a.editeur, a.nom, a.id) < std::tie(b.editeur, b.nom, b.id); });
    return tous;
}

}  // namespace atelier::plugins
