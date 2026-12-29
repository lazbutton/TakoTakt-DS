// TakoTakt Atelier : le fichier d'un son (voir son.h et mac/contrats/SON.md).
#include "outils/son.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdlib>
#include <cstring>
#include <initializer_list>
#include <iterator>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

#include "outils/json.h"
#include "registre_gen.h"

namespace atelier::outils {

namespace {

constexpr const char* NOMS_SOURCES[] = {"env_filtre", "env_mod", "lfo1", "lfo2", "lfo3", "suiveur", "velocite", "note", "molette", "toucher", "hasard", "lfo4", "env_ampli",
                                        nullptr, nullptr, nullptr, "macro1", "macro2", "macro3", "macro4", "macro5", "macro6", "macro7", "macro8"};
constexpr std::size_t MACROS_MAX = 8;
constexpr const char* NOMS_LFO[DESSINS] = {"lfo1", "lfo2", "lfo3", "lfo4"};

std::string module_du_code(std::uint8_t code) {
    for (const reg::Reglage& r : reg::REGLAGES)
        if (r.code >> 8 == code) return std::string(r.id, std::strchr(r.id, '.'));
    return "";
}

Json reglages_json(const std::vector<Valeur>& v) {
    std::vector<std::pair<std::string, double>> paires;
    for (const Valeur& x : v) {
        const reg::Reglage* r = reg::trouver(x.id);
        if (r == nullptr || x.valeur == r->defaut) continue;
        paires.emplace_back(r->id, r->genre == reg::Genre::continu ? x.valeur : std::round(x.valeur));
    }
    std::sort(paires.begin(), paires.end());
    Json j = Json::un_objet();
    for (const auto& [id, valeur] : paires) j.mettre(id.c_str(), Json::de(valeur));
    return j;
}

struct Lecture {
    std::string pourquoi;
    bool dans_ses_bornes = true;
    bool non(const std::string& quoi) {
        if (pourquoi.empty()) pourquoi = quoi;
        return false;
    }
    bool texte(const Json& j, const char* cle, std::string& s) {
        const Json& v = j[cle];
        if (v.genre == Json::Genre::rien) return true;
        if (v.genre != Json::Genre::texte) return non(std::string(cle) + " : un texte est attendu");
        s = v.s;
        return true;
    }
    // « portees » : celles qui ont leur place ici.
    bool reglages(const Json& j, std::vector<Valeur>& v, std::initializer_list<reg::Portee> portees) {
        if (j.genre == Json::Genre::rien) return true;
        if (j.genre != Json::Genre::objet) return non("des réglages sont attendus");
        for (const auto& [id, x] : j.objet) {
            const reg::Reglage* r = reg::trouver(std::string_view(id));
            if (r == nullptr) return non(id + " : réglage inconnu");
            // Le suiveur est une source de la grille : il va avec le son, quoique sa portée soit la piste.
            const bool ici = std::find(portees.begin(), portees.end(), r->portee) != portees.end() || (id.starts_with("suiveur.") && *portees.begin() == reg::Portee::son);
            if (!ici) return non(id + " : pas à sa place");
            if (x.genre != Json::Genre::nombre) return non(id + " : un nombre est attendu");
            if (dans_ses_bornes && (x.n < r->min || x.n > r->max)) return non(id + " : hors de ses bornes");
            v.push_back({r->code, x.n});
        }
        return true;
    }
    bool liste(const Json& j, const char* quoi, std::size_t au_plus) {
        if (j.genre == Json::Genre::rien) return true;
        if (j.genre != Json::Genre::liste) return non(std::string(quoi) + " : une liste est attendue");
        return j.liste.size() <= au_plus || non(std::string(quoi) + " : trop d'éléments");
    }
};

bool lire_fil(const Json& j, FilSon& f, Lecture& l) {
    if (j.genre == Json::Genre::rien) return true;
    std::string source, cible;
    if (!l.texte(j, "source", source) || !l.texte(j, "cible", cible)) return false;
    for (std::size_t s = 0; s < std::size(NOMS_SOURCES); s++)
        if (NOMS_SOURCES[s] != nullptr && source == NOMS_SOURCES[s]) f.source = static_cast<std::uint8_t>(s);
    if (f.source == 255) return l.non("fil : source inconnue « " + source + " »");
    const std::size_t arobase = cible.find('@');
    if (arobase != std::string::npos) f.cible_rang = static_cast<std::uint16_t>(std::atoi(cible.c_str() + arobase + 1));
    const reg::Reglage* r = reg::trouver(std::string_view(cible).substr(0, arobase));
    if (r == nullptr || !r->se_module) return l.non("fil : « " + cible + " » ne se module pas");
    f.cible = r->code;
    return l.reglages(j["reglages"], f.reglages, {reg::Portee::fil});
}

}  // namespace

double valeur_de(const std::vector<Valeur>& v, std::uint16_t id) {
    for (const Valeur& x : v)
        if (x.id == id) return x.valeur;
    const reg::Reglage* r = reg::trouver(id);
    return r != nullptr ? r->defaut : 0;
}

void poser(std::vector<Valeur>& v, std::uint16_t id, double valeur) {
    const reg::Reglage* r = reg::trouver(id);
    const double x = r != nullptr ? reg::borner(*r, valeur) : valeur;
    for (Valeur& y : v)
        if (y.id == id) {
            y.valeur = x;
            return;
        }
    v.push_back({id, x});
}

std::uint8_t module_nomme(const std::string& nom) {
    const std::string debut = nom + ".";
    for (const reg::Reglage& r : reg::REGLAGES)
        if (std::string_view(r.id).starts_with(debut)) return static_cast<std::uint8_t>(r.code >> 8);
    return 0;
}

bool lire_son(const std::string& texte, Son& son, std::string& pourquoi, bool dans_ses_bornes) {
    Json j;
    if (!lire_json(texte, j, pourquoi)) return false;
    Lecture l;
    l.dans_ses_bornes = dans_ses_bornes;
    auto lire = [&] {
        if (j["format"].s != FORMAT_SON) return l.non("ce n'est pas un son de TakoTakt Atelier");
        // Une version de plus : la relecture de l'ancienne se met ici, comme dans app/src/modele/sons.ts.
        if (j["version"].n != VERSION_SON) return l.non("version du son inconnue");
        if (!l.texte(j, "nom", son.nom) || !l.texte(j, "famille", son.famille) || !l.texte(j, "description", son.description) || !l.texte(j, "auteur", son.auteur) ||
            !l.texte(j, "ds", son.ds) || !l.texte(j, "pousse_de", son.pousse_de))
            return false;
        if (son.nom.empty()) return l.non("il manque le nom");
        if (std::find(FAMILLES.begin(), FAMILLES.end(), son.famille) == FAMILLES.end()) return l.non("famille inconnue « " + son.famille + " »");
        if (!l.liste(j["caracteres"], "caracteres", CARACTERES.size())) return false;
        for (const Json& c : j["caracteres"].liste) {
            if (std::find(CARACTERES.begin(), CARACTERES.end(), c.s) == CARACTERES.end()) return l.non("caractère inconnu « " + c.s + " »");
            son.caracteres.push_back(c.s);
        }
        // Jugée avant d'être un entier : 1e98 n'en est pas un.
        if (const Json& note = j["note"]; note.genre != Json::Genre::rien) {
            if (note.genre != Json::Genre::nombre || !(note.n >= 0 && note.n <= 115)) return l.non("note hors de ses bornes");
            son.note = static_cast<int>(note.n);
        }
        const Json& s = j["son"];
        if (!l.reglages(s["reglages"], son.reglages, {reg::Portee::son})) return false;
        if (!l.liste(s["fils"], "fils", 256) || !l.liste(s["macros"], "macros", MACROS_MAX) || !l.liste(j["futs"], "futs", FUTS) || !l.liste(j["effets"], "effets", EMPLACEMENTS)) return false;
        for (const Json& f : s["fils"].liste)
            if (!lire_fil(f, son.fils.emplace_back(), l)) return false;
        // Les règles de l'app (fauteDuDessin, app/src/modele/lire.ts) : des points de 0 à 1, dans l'ordre.
        for (int i = 0; i < DESSINS; i++) {
            const Json& points = s["dessins"][NOMS_LFO[i]];
            if (!l.liste(points, NOMS_LFO[i], static_cast<std::size_t>(Dessin::POINTS_MAX))) return false;
            double avant = 0;
            for (const Json& p : points.liste) {
                if (p.liste.size() != 3 || std::any_of(p.liste.begin(), p.liste.end(), [](const Json& v) { return v.genre != Json::Genre::nombre; }))
                    return l.non("un point de dessin a trois nombres");
                const double x = p.liste[0].n, y = p.liste[1].n, courbe = p.liste[2].n;
                if (!(x >= avant && x <= 1 && y >= 0 && y <= 1 && std::fabs(courbe) <= 1)) return l.non("un point de dessin sort de ses bornes");
                avant = x;
                son.dessins[static_cast<std::size_t>(i)].push_back({static_cast<float>(p.liste[0].n), static_cast<float>(p.liste[1].n), static_cast<float>(p.liste[2].n)});
            }
        }
        for (const Json& m : s["macros"].liste) {
            MacroSon& macro = son.macros.emplace_back();
            if (!l.texte(m, "nom", macro.nom) || !l.reglages(m["reglages"], macro.reglages, {reg::Portee::macro})) return false;
        }
        for (const Json& f : j["futs"].liste)
            if (!l.reglages(f["reglages"], son.futs.emplace_back(), {reg::Portee::fut})) return false;
        for (const Json& e : j["effets"].liste) {
            EffetSon& effet = son.effets.emplace_back();
            if (e.genre == Json::Genre::rien) continue;
            std::string sorte;
            if (!l.texte(e, "sorte", sorte)) return false;
            effet.sorte = module_nomme(sorte);
            if (effet.sorte == 0) return l.non("effet inconnu « " + sorte + " »");
            if (!l.reglages(e["reglages"], effet.reglages, {reg::Portee::effet})) return false;
        }
        if (!l.reglages(j["tranche"], son.tranche, {reg::Portee::tranche})) return false;
        for (const Valeur& v : son.tranche)
            if (v.id != reg::id::tranche_envoi_echo && v.id != reg::id::tranche_envoi_reverbe) return l.non("la tranche d'un son n'a que ses deux envois");
        return true;
    };
    if (lire()) return true;
    pourquoi = l.pourquoi;
    return false;
}

std::string ecrire_son(const Son& son) {
    Json j = Json::un_objet(), s = Json::un_objet();
    j.mettre("format", Json::de(std::string(FORMAT_SON)));
    j.mettre("version", Json::de(VERSION_SON));
    j.mettre("nom", Json::de(son.nom));
    j.mettre("famille", Json::de(son.famille));
    Json caracteres = Json::une_liste();
    for (const std::string& c : son.caracteres) caracteres.ajouter(Json::de(c));
    j.mettre("caracteres", std::move(caracteres));
    j.mettre("description", Json::de(son.description));
    j.mettre("auteur", Json::de(son.auteur));
    j.mettre("note", Json::de(son.note));
    j.mettre("ds", Json::de(son.ds));
    j.mettre("pousse_de", Json::de(son.pousse_de));

    s.mettre("reglages", reglages_json(son.reglages));
    Json fils = Json::une_liste(), dessins = Json::un_objet(), macros = Json::une_liste();
    for (const FilSon& f : son.fils) {
        Json x;
        if (f.source != 255) {
            x = Json::un_objet();
            x.mettre("source", Json::de(std::string(NOMS_SOURCES[f.source])));
            x.mettre("cible", Json::de(std::string(reg::trouver(f.cible)->id) + (f.cible_rang > 0 ? "@" + std::to_string(f.cible_rang) : "")));
            x.mettre("reglages", reglages_json(f.reglages));
        }
        fils.ajouter(std::move(x));
    }
    for (std::size_t i = 0; i < son.dessins.size(); i++) {
        Json points = Json::une_liste();
        for (const Dessin::Point& p : son.dessins[i]) {
            Json un = Json::une_liste();
            for (const float v : {p.x, p.y, p.courbe}) un.ajouter(Json::de(static_cast<double>(v)));
            points.ajouter(std::move(un));
        }
        dessins.mettre(NOMS_LFO[i], std::move(points));
    }
    for (const MacroSon& m : son.macros) {
        Json x = Json::un_objet();
        x.mettre("nom", Json::de(m.nom));
        x.mettre("reglages", reglages_json(m.reglages));
        macros.ajouter(std::move(x));
    }
    s.mettre("fils", std::move(fils));
    s.mettre("dessins", std::move(dessins));
    s.mettre("macros", std::move(macros));
    j.mettre("son", std::move(s));

    Json futs = Json::une_liste(), effets = Json::une_liste();
    for (const auto& f : son.futs) {
        Json x = Json::un_objet();
        x.mettre("reglages", reglages_json(f));
        futs.ajouter(std::move(x));
    }
    for (const EffetSon& e : son.effets) {
        Json x;
        if (e.sorte != 0) {
            x = Json::un_objet();
            x.mettre("sorte", Json::de(module_du_code(e.sorte)));
            x.mettre("reglages", reglages_json(e.reglages));
        }
        effets.ajouter(std::move(x));
    }
    j.mettre("futs", std::move(futs));
    j.mettre("effets", std::move(effets));
    j.mettre("tranche", reglages_json(son.tranche));
    return ecrire_json(j);
}

std::string nom_de_fichier(const std::string& nom) {
    static constexpr std::pair<std::string_view, std::string_view> SANS_ACCENT[] = {
        {"é", "e"}, {"è", "e"}, {"ê", "e"}, {"ë", "e"}, {"à", "a"}, {"â", "a"}, {"î", "i"}, {"ï", "i"}, {"ô", "o"}, {"û", "u"}, {"ù", "u"}, {"ç", "c"}, {"œ", "oe"}, {"É", "e"}};
    std::string r;
    for (std::size_t i = 0; i < nom.size();) {
        bool trouve = false;
        for (const auto& [de, vers] : SANS_ACCENT)
            if (nom.compare(i, de.size(), de) == 0) {
                r += vers;
                i += de.size();
                trouve = true;
                break;
            }
        if (trouve) continue;
        const char c = nom[i++];
        if (c >= 'A' && c <= 'Z') r += static_cast<char>(c + 32);
        else if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) r += c;
        else if (!r.empty() && r.back() != '_') r += '_';
    }
    while (!r.empty() && r.back() == '_') r.pop_back();
    return r;
}

}  // namespace atelier::outils
