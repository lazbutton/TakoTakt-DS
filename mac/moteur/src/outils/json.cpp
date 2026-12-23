// TakoTakt Atelier : du JSON (voir json.h).
#include "outils/json.h"

#include <algorithm>
#include <charconv>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string_view>
#include <utility>

namespace atelier::outils {

namespace {

constexpr int NIVEAUX_MAX = 64;
constexpr std::size_t LARGEUR = 120, PARTOUT = static_cast<std::size_t>(-1);

class Lecteur {
public:
    explicit Lecteur(const std::string& t) : t_(t) {}
    bool tout(Json& j) {
        if (!valeur(j, 0)) return false;
        blancs();
        return i_ == t_.size();
    }
    std::size_t ici() const { return i_; }

private:
    void blancs() {
        while (i_ < t_.size() && (t_[i_] == ' ' || t_[i_] == '\n' || t_[i_] == '\r' || t_[i_] == '\t')) i_++;
    }
    bool mot(std::string_view m) {
        if (t_.compare(i_, m.size(), m) != 0) return false;
        i_ += m.size();
        return true;
    }
    static void utf8(std::string& s, unsigned c) {
        if (c < 0x80) s += static_cast<char>(c);
        else if (c < 0x800) (s += static_cast<char>(0xC0 | c >> 6)) += static_cast<char>(0x80 | (c & 63));
        else ((s += static_cast<char>(0xE0 | c >> 12)) += static_cast<char>(0x80 | (c >> 6 & 63))) += static_cast<char>(0x80 | (c & 63));
    }
    bool texte(std::string& s) {
        if (i_ >= t_.size() || t_[i_++] != '"') return false;
        while (i_ < t_.size() && t_[i_] != '"') {
            const char c = t_[i_++];
            if (static_cast<unsigned char>(c) < 0x20) return false;
            if (c != '\\') {
                s += c;
                continue;
            }
            if (i_ >= t_.size()) return false;
            const char e = t_[i_++];
            switch (e) {
                case '"': case '\\': case '/': s += e; break;
                case 'b': s += '\b'; break;
                case 'f': s += '\f'; break;
                case 'n': s += '\n'; break;
                case 'r': s += '\r'; break;
                case 't': s += '\t'; break;
                case 'u': {
                    unsigned c16 = 0;
                    if (i_ + 4 > t_.size()) return false;
                    const auto r = std::from_chars(&t_[i_], &t_[i_] + 4, c16, 16);
                    // Une moitié de paire : rien de ce que l'app écrit n'en a besoin.
                    if (r.ptr != &t_[i_] + 4 || (c16 >= 0xD800 && c16 < 0xE000)) return false;
                    utf8(s, c16);
                    i_ += 4;
                    break;
                }
                default: return false;
            }
        }
        return i_ < t_.size() && t_[i_++] == '"';
    }
    bool chiffres() {
        const std::size_t de = i_;
        while (i_ < t_.size() && t_[i_] >= '0' && t_[i_] <= '9') i_++;
        return i_ > de;
    }
    bool nombre(Json& j) {
        const std::size_t de = i_;
        if (t_[i_] == '-') i_++;
        const std::size_t entier = i_;
        if (!chiffres() || (t_[entier] == '0' && i_ > entier + 1)) return false;
        if (i_ < t_.size() && t_[i_] == '.') {
            i_++;
            if (!chiffres()) return false;
        }
        if (i_ < t_.size() && (t_[i_] == 'e' || t_[i_] == 'E')) {
            i_++;
            if (i_ < t_.size() && (t_[i_] == '+' || t_[i_] == '-')) i_++;
            if (!chiffres()) return false;
        }
        // « 1e999 » est du JSON, mais pas un nombre : l'app le refuse aussi (modele/lire.ts), et il s'écrirait « inf ».
        const double v = std::strtod(t_.substr(de, i_ - de).c_str(), nullptr);
        j = Json::de(v);
        return std::isfinite(v);
    }
    bool valeur(Json& j, int niveau) {
        blancs();
        if (i_ >= t_.size() || niveau > NIVEAUX_MAX) return false;
        if (mot("null")) return true;
        if (mot("true")) return j.genre = Json::Genre::vrai, true;
        if (mot("false")) return j.genre = Json::Genre::faux, true;
        if (t_[i_] == '"') {
            j.genre = Json::Genre::texte;
            return texte(j.s);
        }
        if (t_[i_] != '{' && t_[i_] != '[') return nombre(j);
        const bool objet = t_[i_++] == '{';
        const char fin = objet ? '}' : ']';
        j = objet ? Json::un_objet() : Json::une_liste();
        blancs();
        if (i_ < t_.size() && t_[i_] == fin) return i_++, true;
        for (;;) {
            std::string cle;
            Json v;
            if (objet) {
                blancs();
                if (!texte(cle) || j.a(cle.c_str())) return false;
                blancs();
                if (i_ >= t_.size() || t_[i_++] != ':') return false;
            }
            if (!valeur(v, niveau + 1)) return false;
            if (objet) j.objet.emplace_back(std::move(cle), std::move(v));
            else j.liste.push_back(std::move(v));
            blancs();
            if (i_ >= t_.size()) return false;
            if (t_[i_] == fin) return i_++, true;
            if (t_[i_++] != ',') return false;
        }
    }

    const std::string& t_;
    std::size_t i_ = 0;
};

std::string cite(const std::string& s) {
    std::string r = "\"";
    for (const char c : s) {
        if (c == '"' || c == '\\') (r += '\\') += c;
        else if (c == '\n') r += "\\n";
        else if (static_cast<unsigned char>(c) < 0x20) {
            char t[8];
            std::snprintf(t, sizeof t, "\\u%04x", static_cast<unsigned>(c));
            r += t;
        } else r += c;
    }
    return r + '"';
}

// Ce que compte l'app : les caractères, pas les octets.
std::size_t longueur(const std::string& s) {
    return static_cast<std::size_t>(std::count_if(s.begin(), s.end(), [](char c) { return (static_cast<unsigned char>(c) & 0xC0) != 0x80; }));
}

std::string feuille(const Json& j) {
    switch (j.genre) {
        case Json::Genre::vrai: return "true";
        case Json::Genre::faux: return "false";
        case Json::Genre::texte: return cite(j.s);
        case Json::Genre::nombre: {
            // Sept chiffres : plus qu'une oreille n'en demande, et la même écriture partout.
            char t[40];
            std::snprintf(t, sizeof t, "%.7g", j.n == 0 ? 0.0 : j.n);
            // À mi-chemin de deux écritures, macOS laisse un zéro de trop (23062205 : « 2.306220e+07 ») ; relu, il part.
            if (std::strchr(t, 'e') != nullptr) std::snprintf(t, sizeof t, "%.7g", std::strtod(t, nullptr));
            return t;
        }
        default: return "null";
    }
}

bool composee(const Json& j) { return j.genre == Json::Genre::liste || j.genre == Json::Genre::objet; }

// Sur une ligne ; faux dès qu'elle dépasse la place.
bool en_ligne(const Json& j, std::size_t place, std::string& ligne) {
    if (!composee(j)) return ligne = feuille(j), true;
    const bool objet = j.genre == Json::Genre::objet;
    ligne = objet ? "{" : "[";
    std::size_t large = 1;
    const std::size_t n = objet ? j.objet.size() : j.liste.size();
    for (std::size_t i = 0; i < n; i++) {
        std::string plus = i > 0 ? ", " : "", e;
        if (objet) plus += cite(j.objet[i].first) + ": ";
        large += longueur(plus);
        if (!en_ligne(objet ? j.objet[i].second : j.liste[i], place == PARTOUT ? place : place - std::min(place, large), e)) return false;
        large += longueur(e);
        if (large >= place) return false;
        ligne += plus + e;
    }
    ligne += objet ? '}' : ']';
    return true;
}

std::string forme(const Json& j, const std::string& marge, std::size_t place) {
    const bool nombres = j.genre == Json::Genre::liste && std::all_of(j.liste.begin(), j.liste.end(), [](const Json& x) { return x.genre == Json::Genre::nombre; });
    std::string ligne;
    if (en_ligne(j, nombres ? PARTOUT : place, ligne)) return ligne;
    const std::string dedans = marge + "  ";
    const std::size_t reste = LARGEUR - dedans.size() - 1;
    const bool objet = j.genre == Json::Genre::objet;
    std::string r = objet ? "{\n" : "[\n";
    const std::size_t n = objet ? j.objet.size() : j.liste.size();
    for (std::size_t i = 0; i < n; i++) {
        const std::string cle = objet ? cite(j.objet[i].first) + ": " : "";
        r += dedans + cle + forme(objet ? j.objet[i].second : j.liste[i], dedans, reste - std::min(reste, longueur(cle))) + (i + 1 < n ? ",\n" : "\n");
    }
    return r + marge + (objet ? "}" : "]");
}

}  // namespace

Json Json::de(double v) {
    Json j;
    j.genre = Genre::nombre;
    j.n = v;
    return j;
}

Json Json::de(std::string v) {
    Json j;
    j.genre = Genre::texte;
    j.s = std::move(v);
    return j;
}

const Json& Json::operator[](const char* cle) const {
    static const Json RIEN;
    for (const auto& [nom, v] : objet)
        if (nom == cle) return v;
    return RIEN;
}

bool Json::a(const char* cle) const {
    return std::any_of(objet.begin(), objet.end(), [cle](const auto& p) { return p.first == cle; });
}

void Json::mettre(const char* cle, Json v) {
    const bool rien = v.genre == Genre::rien || (v.genre == Genre::texte && v.s.empty()) || (v.genre == Genre::liste && v.liste.empty()) ||
                      (v.genre == Genre::objet && v.objet.empty());
    if (!rien) objet.emplace_back(cle, std::move(v));
}

bool lire_json(const std::string& texte, Json& j, std::string& pourquoi) {
    j = {};
    Lecteur l(texte);
    if (l.tout(j)) return true;
    pourquoi = "le JSON s'arrête à l'octet " + std::to_string(l.ici());
    return false;
}

std::string ecrire_json(const Json& j) { return forme(j, "", 0) + "\n"; }

}  // namespace atelier::outils
