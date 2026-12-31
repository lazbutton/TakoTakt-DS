// TakoTakt Atelier : de quoi relire, dans les essais, ce que le moteur écrit : un fichier, un WAV, du
// JSON. Exprès à part du code qui les écrit.
#pragma once

#include <climits>
#include <cstdint>
#include <cstdlib>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <iterator>
#include <string>
#include <utility>
#include <vector>

#include <sys/wait.h>
#include <unistd.h>

#include "essai.h"

namespace atelier::essais {

inline std::vector<std::uint8_t> octets_de(const std::string& chemin) {
    std::ifstream f(chemin, std::ios::binary);
    return {std::istreambuf_iterator<char>(f), {}};
}

// Un fichier du dépôt dont l'essai va changer des octets. Illisible ou trop court (un dossier que macOS ne laisse plus lire,
// le 29 décembre 2026), l'essai échoue et le dit ; il finit sur des zéros, au lieu d'écrire dans rien et d'arrêter la passe.
inline std::vector<std::uint8_t> octets_a_changer(const std::string& chemin, std::size_t au_moins = 1000) {
    std::vector<std::uint8_t> o = octets_de(chemin);
    if (o.size() < au_moins) {
        echec(__FILE__, __LINE__, chemin + " : illisible, ou trop court");
        o.resize(au_moins);
    }
    return o;
}

// Un dossier à cet essai, sous build/ à côté du programme des essais ; vidé et retiré à la fin.
struct Dossier {
    std::string chemin;
    Dossier() {
        std::string ici = chemin_moteur().substr(0, chemin_moteur().rfind('/'));
        char entier[PATH_MAX];
        if (realpath(ici.c_str(), entier) == nullptr) return;
        std::string m = std::string(entier) + "/essai-XXXXXX";
        std::vector<char> c(m.begin(), m.end());
        c.push_back(0);
        if (mkdtemp(c.data()) != nullptr) chemin = c.data();
    }
    ~Dossier() {
        if (!chemin.empty()) std::system(("rm -rf '" + chemin + "'").c_str());
    }
    std::string operator/(const std::string& nom) const { return chemin + "/" + nom; }
    // Ses fichiers, triés, séparés par des virgules.
    std::string liste(const std::string& sous = ".") const {
        std::string s;
        FILE* f = popen(("cd '" + chemin + "/" + sous + "' 2>/dev/null && LC_ALL=C ls -1").c_str(), "r");
        char ligne[512];
        while (f != nullptr && std::fgets(ligne, sizeof ligne, f) != nullptr) {
            ligne[std::strcspn(ligne, "\n")] = 0;
            s += (s.empty() ? "" : ",") + std::string(ligne);
        }
        if (f != nullptr) pclose(f);
        return s;
    }
};

struct Wav {
    bool bon = false;
    unsigned format = 0, canaux = 0, frequence = 0, bits = 0;
    std::vector<double> gauche, droite;
};

inline Wav lire_wav(const std::string& chemin) {
    Wav w;
    std::vector<std::uint8_t> o = octets_de(chemin);
    auto u = [&o](std::size_t i, std::size_t n) {
        std::uint32_t v = 0;
        for (std::size_t k = 0; k < n && i + k < o.size(); k++) v |= static_cast<std::uint32_t>(o[i + k]) << (8 * k);
        return v;
    };
    if (o.size() < 12 || std::memcmp(o.data(), "RIFF", 4) != 0 || std::memcmp(&o[8], "WAVE", 4) != 0 || u(4, 4) != o.size() - 8) return w;
    for (std::size_t i = 12; i + 8 <= o.size();) {
        std::size_t n = u(i + 4, 4);
        if (i + 8 + n > o.size()) return w;
        if (std::memcmp(&o[i], "fmt ", 4) == 0) {
            w.format = u(i + 8, 2);
            w.canaux = u(i + 10, 2);
            w.frequence = u(i + 12, 4);
            w.bits = u(i + 22, 2);
            if (u(i + 16, 4) != w.frequence * w.canaux * w.bits / 8 || u(i + 20, 2) != w.canaux * w.bits / 8) return w;
        } else if (std::memcmp(&o[i], "data", 4) == 0) {
            std::size_t octets = w.bits / 8;
            if (w.canaux != 2 || octets < 2) return w;
            for (std::size_t k = i + 8; k + 2 * octets <= i + 8 + n; k += 2 * octets)
                for (std::size_t c = 0; c < 2; c++) {
                    std::uint32_t v = u(k + c * octets, octets);
                    float f = 0;
                    std::memcpy(&f, &v, 4);
                    double x = w.format == 3 ? static_cast<double>(f) : static_cast<std::int32_t>(v << (32 - w.bits)) / 2147483648.0;
                    (c == 0 ? w.gauche : w.droite).push_back(x);
                }
            w.bon = true;
        }
        i += 8 + n + (n & 1);
    }
    return w;
}

// Un JSON lu à la lettre (RFC 8259) : tout écart le rend illisible.
struct Json {
    enum Genre { illisible, rien, nombre, chaine, liste, objet } genre = illisible;
    double n = 0;
    std::string s;
    std::vector<Json> valeurs;
    std::vector<std::string> noms;

    const Json& operator[](const std::string& nom) const {
        static const Json VIDE;
        for (std::size_t i = 0; i < noms.size(); i++)
            if (noms[i] == nom) return valeurs[i];
        return VIDE;
    }
    const Json& operator[](std::size_t i) const { return valeurs.at(i); }
    std::size_t taille() const { return valeurs.size(); }

    static Json lire(const std::string& t) {
        std::size_t i = 0;
        Json j;
        bool bon = valeur(t, i, j);
        blancs(t, i);
        return bon && i == t.size() ? j : Json{};
    }

private:
    static void blancs(const std::string& t, std::size_t& i) {
        while (i < t.size() && (t[i] == ' ' || t[i] == '\n' || t[i] == '\r' || t[i] == '\t')) i++;
    }
    static bool texte(const std::string& t, std::size_t& i, std::string& s) {
        if (i >= t.size() || t[i++] != '"') return false;
        while (i < t.size() && t[i] != '"') {
            auto c = static_cast<unsigned char>(t[i]);
            if (c < 0x20) return false;
            if (c == '\\') {
                if (++i >= t.size()) return false;
                if (t[i] == 'u') {
                    if (i + 4 >= t.size()) return false;
                    s += static_cast<char>(std::strtol(t.substr(i + 1, 4).c_str(), nullptr, 16));
                    i += 4;
                } else if (std::strchr("\"\\/bfnrt", t[i]) != nullptr) s += t[i];
                else return false;
                i++;
                continue;
            }
            // De l'UTF-8 juste : ni coupé, ni trop long, ni moitié de paire.
            std::size_t l = c < 0x80 ? 1 : (c >= 0xC2 && c < 0xE0 ? 2 : (c >= 0xE0 && c < 0xF0 ? 3 : (c >= 0xF0 && c < 0xF5 ? 4 : 0)));
            if (l == 0 || i + l > t.size()) return false;
            for (std::size_t k = 1; k < l; k++)
                if ((static_cast<unsigned char>(t[i + k]) & 0xC0) != 0x80) return false;
            auto second = l > 1 ? static_cast<unsigned char>(t[i + 1]) : 0;
            if ((c == 0xE0 && second < 0xA0) || (c == 0xED && second >= 0xA0) || (c == 0xF0 && second < 0x90) || (c == 0xF4 && second >= 0x90)) return false;
            s.append(t, i, l);
            i += l;
        }
        return i < t.size() && t[i++] == '"';
    }
    static bool valeur(const std::string& t, std::size_t& i, Json& j) {
        blancs(t, i);
        if (i >= t.size()) return false;
        if (t.compare(i, 4, "null") == 0) {
            i += 4;
            j.genre = rien;
            return true;
        }
        if (t[i] == '"') {
            j.genre = chaine;
            return texte(t, i, j.s);
        }
        if (t[i] == '{' || t[i] == '[') {
            const bool o = t[i] == '{';
            const char fin = o ? '}' : ']';
            j.genre = o ? objet : liste;
            i++;
            blancs(t, i);
            if (i < t.size() && t[i] == fin) return ++i, true;
            for (;;) {
                if (o) {
                    std::string nom;
                    blancs(t, i);
                    if (!texte(t, i, nom)) return false;
                    blancs(t, i);
                    if (i >= t.size() || t[i++] != ':') return false;
                    for (const std::string& deja : j.noms)
                        if (deja == nom) return false;
                    j.noms.push_back(nom);
                }
                j.valeurs.emplace_back();
                if (!valeur(t, i, j.valeurs.back())) return false;
                blancs(t, i);
                if (i >= t.size()) return false;
                if (t[i] == fin) return ++i, true;
                if (t[i++] != ',') return false;
            }
        }
        std::size_t d = i;
        if (t[i] == '-') i++;
        if (i >= t.size() || t[i] < '0' || t[i] > '9' || (t[i] == '0' && i + 1 < t.size() && t[i + 1] >= '0' && t[i + 1] <= '9')) return false;
        while (i < t.size() && t[i] >= '0' && t[i] <= '9') i++;
        // Sa virgule et son exposant (le champ « atelier » de l'import a des nombres à virgule).
        auto chiffres = [&] {
            const std::size_t de = i;
            while (i < t.size() && t[i] >= '0' && t[i] <= '9') i++;
            return i > de;
        };
        if (i < t.size() && t[i] == '.') {
            i++;
            if (!chiffres()) return false;
        }
        if (i < t.size() && (t[i] == 'e' || t[i] == 'E')) {
            i++;
            if (i < t.size() && (t[i] == '+' || t[i] == '-')) i++;
            if (!chiffres()) return false;
        }
        j.genre = nombre;
        j.n = std::atof(t.substr(d, i - d).c_str());
        return true;
    }
};

// Lance une commande ; rend sa sortie standard, son code, et ce qu'elle dit de travers.
struct Dit {
    int code = -1;
    std::string sortie, erreur;
};
inline Dit commander(const std::string& commande, const Dossier& d) {
    Dit r;
    r.code = std::system(("(" + commande + ") > '" + (d / "sortie") + "' 2> '" + (d / "erreur") + "'").c_str());
    if (r.code != -1) r.code = WIFEXITED(r.code) ? WEXITSTATUS(r.code) : 128;
    for (auto [nom, ou] : {std::pair{"sortie", &r.sortie}, std::pair{"erreur", &r.erreur}}) {
        std::vector<std::uint8_t> o = octets_de(d / nom);
        ou->assign(o.begin(), o.end());
        std::remove((d / nom).c_str());
    }
    return r;
}

}  // namespace atelier::essais
