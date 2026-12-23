// TakoTakt Atelier : la comparaison entière (S14). Les 57 sons d'usine et 200 sons au hasard (cent tels
// qu'ils tombent, cent dépouillés de ce qui ne se traduit pas tel quel), sur trois notes et deux vélocités, la console DS d'un côté, le moteur Atelier de l'autre :
//
//   mac/build/moteur/atelier-essais --banc tels_quels_tableau
//
// écrit mac/build/tels-quels.html (le tableau des écarts, et pour chaque son hors des visées ce qui
// l'explique) et, dans mac/build/tels-quels/, les deux WAV de chaque son (C3, vélocité 110).
// TELS_QUELS_SONS=usine : les sons d'usine seulement. TELS_QUELS_FILS : les processus à la fois (3).
#include <sys/wait.h>
#include <unistd.h>

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

#include "essai.h"
#include "outils/wav.h"
#include "tels_quels/comparaison.h"

using namespace atelier;
using namespace atelier::tels_quels;

namespace {

// Trois notes (E1, C3, C5), deux vélocités.
const Jeu JEUX[] = {{40, 110}, {40, 50}, {60, 110}, {60, 50}, {84, 110}, {84, 50}};
constexpr int NB_JEUX = 6, JEU_ECOUTE = 2;
// Deux cents sons au hasard : cent tels qu'ils tombent, cent dépouillés de ce qui ne se traduit pas.
constexpr int AU_HASARD = 100, DEPOUILLES = 100;

struct Ligne {
    int rang = 0;
    std::string nom;
    patch_t son{};
    Ecarts pire;
    int jeu = 0;                // celui du plus grand écart
    std::string raisons;        // « ; » entre deux ; vide : dans les visées, ou inexpliqué
    bool dans_les_visees = true, explique = true;
};

// De combien un jeu sort des visées : le plus grand écart, en parts de sa visée.
double depassement(const Ecarts& e) {
    auto part = [](double v, double visee) { return v == SANS ? 0 : std::fabs(v) / visee; };
    return std::max({part(e.hauteur, VISEE_HAUTEUR), part(e.niveau, VISEE_NIVEAU), part(e.enveloppe, VISEE_ENVELOPPE), part(e.harmoniques, VISEE_HARMONIQUES)});
}

// Ce qui explique qu'un son sorte des visées sur ce jeu : la première raison dont le retrait l'y ramène ;
// sinon celles qu'il faut ôter ensemble, dans l'ordre. Rien : inexpliqué.
std::vector<std::string> expliquer(const patch_t& son, const Jeu& jeu) {
    auto sans = [](const Raison& r, patch_t& p, Options& o) {
        r.oter(p);
        if (r.autrement != nullptr) r.autrement(o);
    };
    // Une seule raison suffit-elle ? (Quand le son en a peu : chaque retrait est un rendu de plus.)
    int concernent = 0;
    for (const Raison& r : raisons()) concernent += r.concerne(son);
    // D'abord celle qui ne retire rien au son (la console réglée comme la DS elle-même), puis les autres.
    for (const bool au_son : {false, true})
        for (const Raison& r : raisons()) {
            if (!r.concerne(son) || (r.autrement == nullptr) != au_son || (au_son && concernent > 5)) continue;
            patch_t p = son;
            Options o;
            sans(r, p, o);
            if (tient(comparer(p, jeu, o))) return {r.nom};
        }
    // Un son surtout fait de bruit : lui ôter son bruit ne laisse rien à mesurer.
    if (part_de_bruit(son) >= 0.5) return {"bruit"};
    std::vector<std::string> noms;
    patch_t p = son;
    Options o;
    for (const Raison& r : raisons()) {
        if (!r.concerne(p)) continue;
        sans(r, p, o);
        noms.emplace_back(r.nom);
        if (tient(comparer(p, jeu, o))) return noms;
    }
    return {};
}

std::string sans_espace(std::string s) {
    for (char& c : s)
        if (c == ' ' || c == '/' || c == '.') c = '_';
    return s;
}

bool ecrire_wav(const std::string& chemin, const banc::Son& s) {
    outils::EcritureWav w;
    std::string pourquoi;
    return w.ouvrir(chemin, 48000, outils::FormatWav::entier24, pourquoi) && w.ecrire(s.g.data(), s.d.data(), std::min(s.g.size(), s.d.size())) && w.terminer(pourquoi);
}

Ligne comparer_un_son(int rang, const std::string& nom, const patch_t& son, const std::string& dossier) {
    Ligne l;
    l.rang = rang;
    l.nom = nom;
    l.son = son;
    double pire = -1;
    for (int j = 0; j < NB_JEUX; j++) {
        const Ecarts e = comparer(son, JEUX[j]);
        if (j == JEU_ECOUTE && !dossier.empty()) {
            const Rendus r = rendre(son, JEUX[j]);
            char debut[16];
            std::snprintf(debut, sizeof debut, "%03d ", rang + 1);
            ecrire_wav(dossier + "/" + debut + sans_espace(nom) + " console.wav", r.console);
            ecrire_wav(dossier + "/" + debut + sans_espace(nom) + " atelier.wav", r.atelier);
        }
        l.pire = j == 0 ? e : atelier::tels_quels::pire(l.pire, e);
        if (depassement(e) > pire) pire = depassement(e), l.jeu = j;
        if (!tient(e)) l.dans_les_visees = false;
    }
    if (l.dans_les_visees) return l;
    // Ce qui l'explique, sur son pire jeu.
    const std::vector<std::string> pourquoi = expliquer(son, JEUX[l.jeu]);
    l.explique = !pourquoi.empty();
    for (std::size_t i = 0; i < pourquoi.size(); i++) l.raisons += (i > 0 ? ";" : "") + pourquoi[i];
    return l;
}

// Une ligne, d'un processus à l'autre : des champs séparés par des tabulations.
std::string en_texte(const Ligne& l) {
    std::ostringstream s;
    s.precision(10);
    s << l.rang << '\t' << l.nom << '\t' << l.dans_les_visees << '\t' << l.explique << '\t' << l.jeu << '\t' << l.pire.hauteur << '\t' << l.pire.niveau << '\t'
      << l.pire.enveloppe << '\t' << l.pire.harmoniques << '\t' << l.pire.en_plus << '\t' << l.pire.raies << '\t' << l.pire.en_bandes << '\t' << l.pire.muet << '\t'
      << (l.raisons.empty() ? "-" : l.raisons);
    for (int i = 0; i < NB_PARAMS; i++) s << '\t' << static_cast<int>(l.son.p[i]);
    return s.str();
}

Ligne de_texte(const std::string& texte) {
    std::vector<std::string> c;
    std::stringstream s(texte);
    for (std::string champ; std::getline(s, champ, '\t');) c.push_back(champ);
    Ligne l;
    if (c.size() < 14 + NB_PARAMS) return l;
    l.rang = std::atoi(c[0].c_str());
    l.nom = c[1];
    l.dans_les_visees = c[2] == "1";
    l.explique = c[3] == "1";
    l.jeu = std::atoi(c[4].c_str());
    l.pire.hauteur = std::atof(c[5].c_str());
    l.pire.niveau = std::atof(c[6].c_str());
    l.pire.enveloppe = std::atof(c[7].c_str());
    l.pire.harmoniques = std::atof(c[8].c_str());
    l.pire.en_plus = std::atof(c[9].c_str());
    l.pire.raies = std::atoi(c[10].c_str());
    l.pire.en_bandes = c[11] == "1";
    l.pire.muet = c[12] == "1";
    l.raisons = c[13] == "-" ? "" : c[13];
    for (int i = 0; i < NB_PARAMS; i++) l.son.p[i] = static_cast<std::uint8_t>(std::atoi(c[static_cast<std::size_t>(14 + i)].c_str()));
    return l;
}

// Un nombre à la française, ou un tiret s'il ne se mesure pas.
std::string nombre(double v, int decimales = 2) {
    if (v == SANS) return "–";
    char t[32];
    std::snprintf(t, sizeof t, "%+.*f", decimales, v);
    std::string s = t;
    std::replace(s.begin(), s.end(), '.', ',');
    if (s[0] == '-') s.replace(0, 1, "−");
    return s;
}

std::string cellule(double v, double visee) {
    const bool hors = v != SANS && std::fabs(v) > visee;
    return std::string("<td class=\"n") + (hors ? " hors" : "") + "\">" + nombre(v) + "</td>";
}

std::string note_de(int note) {
    static const char* const NOMS[12] = {"C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"};
    return std::string(NOMS[note % 12]) + std::to_string(note / 12 - 2);
}

void ecrire_html(const std::string& chemin, const std::vector<Ligne>& lignes, int usine, int hasard) {
    auto famille = [&](const Ligne& l) { return l.rang < usine ? 0 : (l.rang < hasard ? 1 : 2); };
    std::ofstream f(chemin);
    int dans[3] = {}, expliques[3] = {}, inexpliques[3] = {}, total[3] = {};
    std::map<std::string, int> par_raison;
    for (const Ligne& l : lignes) {
        const int k = famille(l);
        total[k]++;
        if (l.dans_les_visees) dans[k]++;
        else if (l.explique) expliques[k]++;
        else inexpliques[k]++;
        std::stringstream s(l.raisons);
        for (std::string r; std::getline(s, r, ';');) par_raison[r]++;
    }
    f << "<!doctype html>\n<html lang=\"fr\"><meta charset=\"utf-8\"><title>Tels quels : les sons de la DS dans le moteur Atelier</title>\n"
         "<style>body{font:14px/1.45 -apple-system,Inter,sans-serif;margin:32px;color:#1c1c1e;background:#fafafa}h1{font-size:22px}h2{font-size:16px;margin-top:28px}"
         "table{border-collapse:collapse;margin:12px 0}td,th{padding:3px 10px;border-bottom:1px solid #e3e3e6;text-align:left;vertical-align:top}"
         "th{font-weight:600;background:#f0f0f2;position:sticky;top:0}td.n{text-align:right;font-variant-numeric:tabular-nums}"
         "td.hors{background:#ffe1dc;font-weight:600}tr.hors td:first-child{border-left:3px solid #e0533d}small{color:#6b6b70}p{max-width:900px}</style>\n";
    f << "<h1>Tels quels : les sons de la DS dans le moteur Atelier</h1>\n<p>Chaque son est joué par la console DS (le cœur de la DS, tel que le moteur le fait "
         "entendre : 32 voix, oscillateurs fins, ramené à 48 kHz), puis par le moteur Atelier réglé par <code>importer_son</code>, sans son écho. Trois notes "
         "(E1, C3, C5), deux vélocités (110, 50), une seconde tenue puis relâchée. Chaque colonne donne le plus grand écart des six jeux : l'Atelier moins la "
         "console. Les visées : hauteur ±"
      << nombre(VISEE_HAUTEUR, 0).substr(1) << " centièmes, niveau ±" << nombre(VISEE_NIVEAU, 1).substr(1) << " dB, enveloppe ±" << nombre(VISEE_ENVELOPPE, 0).substr(1)
      << " dB, harmoniques ±" << nombre(VISEE_HARMONIQUES, 1).substr(1)
      << " dB. Ce qui est mesuré, et comment : <code>mac/moteur/essais/tels_quels/LISEZMOI.md</code>.</p>\n";
    f << "<table><tr><th></th><th>Sons</th><th>Dans les visées</th><th>Hors, expliqués</th><th>Hors, inexpliqués</th></tr>\n";
    const char* const QUI[3] = {"Sons d'usine", "Sons au hasard, tels qu'ils tombent", "Sons au hasard, sans ce qui ne se traduit pas"};
    for (int k = 0; k < 3; k++)
        if (total[k] > 0)
            f << "<tr><td>" << QUI[k] << "</td><td class=\"n\">" << total[k] << "</td><td class=\"n\">" << dans[k] << "</td><td class=\"n\">" << expliques[k]
              << "</td><td class=\"n\">" << inexpliques[k] << "</td></tr>\n";
    f << "</table>\n<h2>Ce qui écarte un son</h2>\n<p>Un son hors des visées est rejoué sans ce qu'il a qui ne se traduit pas tel quel, une chose à la fois : "
         "ce dont le retrait le ramène dans les visées est sa raison. La première essayée n'ôte rien au son : elle règle la console comme la DS elle-même, "
         "sans ses oscillateurs fins.</p>\n<table><tr><th>Raison</th><th>Sons</th><th>Ce que c'est</th></tr>\n";
    for (const Raison& r : raisons())
        if (par_raison.count(r.nom) != 0) f << "<tr><td>" << r.nom << "</td><td class=\"n\">" << par_raison[r.nom] << "</td><td>" << r.quoi << "</td></tr>\n";
    f << "</table>\n";
    for (int k = 0; k < 3; k++) {
        if (total[k] == 0) continue;
        f << "<h2>" << QUI[k] << "</h2>\n";
        if (k == 1)
            f << "<p>Chaque réglage tiré sur toute sa course (le volume dans sa moitié haute). Presque tous ont à la fois un unisson, une saturation, un "
                 "sous-oscillateur et du bruit.</p>\n";
        if (k == 2)
            f << "<p>Les cent tirages suivants, dont on a ôté ce que S14 ne traduisait pas (l'unisson, la saturation, le bruit, le LFO au hasard, la coupure "
                 "sous 40 ou menée hors de sa course, la synchro aux extrêmes) : ce qui reste éprouve les conversions sur toute leur course.</p>\n";
        f << "<table><tr><th>Son</th><th>Hauteur (c)</th><th>Niveau (dB)</th><th>Enveloppe (dB)</th><th>Harmoniques (dB)</th>"
             "<th>Comparées</th><th>En plus dans la console (dB)</th><th>Pire jeu</th><th>Pourquoi</th></tr>\n";
        for (const Ligne& l : lignes) {
            if (famille(l) != k) continue;
            f << "<tr" << (l.dans_les_visees ? "" : " class=\"hors\"") << "><td>" << l.nom;
            if (k >= 1) {
                f << "<br><small>";
                for (int i = 0; i < NB_PARAMS; i++) f << (i > 0 ? (i % 8 == 0 ? " · " : " ") : "") << static_cast<int>(l.son.p[i]);
                f << "</small>";
            }
            f << "</td>";
            if (l.pire.muet) {
                f << "<td colspan=\"8\">muet : rien à mesurer</td></tr>\n";
                continue;
            }
            f << cellule(l.pire.hauteur, VISEE_HAUTEUR) << cellule(l.pire.niveau, VISEE_NIVEAU) << cellule(l.pire.enveloppe, VISEE_ENVELOPPE)
              << cellule(l.pire.harmoniques, VISEE_HARMONIQUES) << "<td class=\"n\">" << l.pire.raies << (l.pire.en_bandes ? " bandes" : " raies") << "</td><td class=\"n\">"
              << nombre(l.pire.en_plus, 0) << "</td><td>" << note_de(JEUX[l.jeu].note) << ", " << JEUX[l.jeu].velocite << "</td><td>";
            if (!l.dans_les_visees) {
                std::string r = l.raisons;
                for (std::size_t i = r.find(';'); i != std::string::npos; i = r.find(';', i)) r.replace(i, 1, ", ");
                f << (r.empty() ? "inexpliqué" : r) << (l.explique || r.empty() ? "" : " ; le reste inexpliqué");
            }
            f << "</td></tr>\n";
        }
        f << "</table>\n";
    }
    f << "</html>\n";
}

}  // namespace

BANC(tels_quels_tableau) {
    namespace fs = std::filesystem;
    const fs::path build = fs::path(essais::chemin_moteur()).parent_path().parent_path();
    const std::string dossier = (build / "tels-quels").string();
    fs::create_directories(dossier);
    const char* lesquels = std::getenv("TELS_QUELS_SONS");
    const char* fils_voulus = std::getenv("TELS_QUELS_FILS");
    const bool usine_seule = lesquels != nullptr && std::string(lesquels) == "usine";
    const int au_hasard = usine_seule ? 0 : AU_HASARD, depouilles = usine_seule ? 0 : DEPOUILLES;
    const int sons = NB_PREREGLAGES + au_hasard + depouilles, fils = std::clamp(fils_voulus != nullptr ? std::atoi(fils_voulus) : 3, 1, 8);
    auto son_de = [&](int rang, std::string& nom) {
        if (rang < NB_PREREGLAGES) {
            nom = PREREGLAGES[rang].nom;
            return PREREGLAGES[rang].patch;
        }
        const int tirage = rang - NB_PREREGLAGES + 1;
        nom = (tirage > au_hasard ? "Dépouillé " : "Hasard ") + std::to_string(tirage);
        const patch_t son = son_au_hasard(static_cast<std::uint64_t>(tirage));
        return tirage > au_hasard ? son_depouille(son) : son;
    };
    // La console DS garde son état dans des variables globales : un processus par part du travail.
    std::fflush(stdout);
    std::vector<pid_t> enfants;
    for (int k = 0; k < fils; k++) {
        const pid_t pid = fork();
        if (pid == 0) {
            std::ofstream sortie(dossier + "/lignes-" + std::to_string(k) + ".txt");
            for (int rang = k; rang < sons; rang += fils) {
                std::string nom;
                const patch_t son = son_de(rang, nom);
                sortie << en_texte(comparer_un_son(rang, nom, son, dossier)) << std::endl;
            }
            sortie.close();
            _exit(0);
        }
        enfants.push_back(pid);
    }
    for (pid_t pid : enfants) {
        int etat = 0;
        waitpid(pid, &etat, 0);
    }
    std::vector<Ligne> lignes;
    for (int k = 0; k < fils; k++) {
        const std::string chemin = dossier + "/lignes-" + std::to_string(k) + ".txt";
        std::ifstream entree(chemin);
        for (std::string texte; std::getline(entree, texte);) lignes.push_back(de_texte(texte));
        entree.close();
        fs::remove(chemin);
    }
    std::sort(lignes.begin(), lignes.end(), [](const Ligne& a, const Ligne& b) { return a.rang < b.rang; });
    ecrire_html((build / "tels-quels.html").string(), lignes, NB_PREREGLAGES, NB_PREREGLAGES + au_hasard);

    int dans = 0, expliques = 0, inexpliques = 0;
    std::map<std::string, int> par_raison;
    for (const Ligne& l : lignes) {
        if (l.dans_les_visees) dans++;
        else if (l.explique) expliques++;
        else inexpliques++;
        std::stringstream s(l.raisons);
        for (std::string r; std::getline(s, r, ';');) par_raison[r]++;
        if (!l.dans_les_visees)
            std::printf("    %-14s %7s c %7s dB %7s dB %7s dB  %s %d  %s%s\n", l.nom.c_str(), nombre(l.pire.hauteur).c_str(), nombre(l.pire.niveau).c_str(),
                        nombre(l.pire.enveloppe).c_str(), nombre(l.pire.harmoniques).c_str(), note_de(JEUX[l.jeu].note).c_str(), JEUX[l.jeu].velocite,
                        l.raisons.empty() ? "INEXPLIQUÉ" : l.raisons.c_str(), l.explique || l.raisons.empty() ? "" : " ; LE RESTE INEXPLIQUÉ");
    }
    std::printf("    %zu sons : %d dans les visées, %d hors et expliqués, %d inexpliqués\n", lignes.size(), dans, expliques, inexpliques);
    for (const auto& [raison, n] : par_raison) std::printf("      %-34s %d\n", raison.c_str(), n);
    std::printf("    %s\n", (build / "tels-quels.html").string().c_str());
}
