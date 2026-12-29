// Poser un morceau dans un dossier que d'autres écrivent aussi (S650) : rien d'inconnu n'est jamais écrasé, même quand un
// autre écrit entre la vérification et l'échange. Ce que l'app en fait : app/essais/unitaires/morceaux.test.ts.
#include "outils/morceaux.h"

#include <atomic>
#include <cerrno>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

#include "essai.h"
#include "outils/lecture.h"

using namespace atelier;
using atelier::essais::Dossier;
using atelier::outils::Pose;

namespace {

void ecrire(const std::string& ou, const std::string& quoi) { std::ofstream(ou, std::ios::binary | std::ios::trunc) << quoi; }
std::string lire(const std::string& ou) {
    std::ostringstream s;
    s << std::ifstream(ou, std::ios::binary).rdbuf();
    return s.str();
}
// Ce qu'écrit un autre entre la vérification et l'échange : comme iCloud, à côté, puis d'un coup.
std::string la_cible;
void un_autre_ecrit() {
    ecrire(la_cible + ".autre", "d'un autre");
    std::rename((la_cible + ".autre").c_str(), la_cible.c_str());
}
void un_autre_retire() { std::remove(la_cible.c_str()); }

}  // namespace

ESSAI(morceaux_poser) {
    Dossier d;
    const std::string cible = d / "Night Bus.atelier", pret = d / "pret";
    int e = 0;
    ecrire(pret, "un");
    VERIFIER(outils::poser(cible, pret, "", e) == Pose::fait);
    VERIFIER(lire(cible) == "un" && d.liste() == "Night Bus.atelier");
    // La place n'est plus libre.
    ecrire(pret, "deux");
    VERIFIER(outils::poser(cible, pret, "", e) == Pose::pris);
    VERIFIER(lire(cible) == "un" && lire(pret) == "deux");
    // On sait ce qu'on remplace, et on le récupère.
    const std::string un = outils::sha256_de(cible);
    VERIFIER(un.size() == 64);
    VERIFIER(outils::poser(cible, pret, un, e) == Pose::fait);
    VERIFIER(lire(cible) == "deux" && lire(pret) == "un");
    // On croyait en remplacer un autre.
    ecrire(pret, "trois");
    VERIFIER(outils::poser(cible, pret, un, e) == Pose::change);
    VERIFIER(lire(cible) == "deux" && lire(pret) == "trois");
    // Il n'y est plus.
    std::remove(cible.c_str());
    VERIFIER(outils::poser(cible, pret, un, e) == Pose::absent);
    VERIFIER(lire(pret) == "trois" && d.liste() == "pret");
    // Le dossier non plus.
    VERIFIER(outils::poser(d / "rien/x.atelier", pret, "", e) == Pose::rate);
    VERIFIER(e == ENOENT && lire(pret) == "trois");
}

ESSAI(morceaux_un_autre_ecrit_entre_temps) {
    Dossier d;
    la_cible = d / "x.atelier";
    const std::string pret = d / "pret";
    int e = 0;
    ecrire(la_cible, "avant");
    const std::string avant = outils::sha256_de(la_cible);
    ecrire(pret, "nous");
    VERIFIER(outils::poser(la_cible, pret, avant, e, un_autre_ecrit) == Pose::change);
    VERIFIER(lire(la_cible) == "d'un autre" && lire(pret) == "nous");
    ecrire(la_cible, "avant");
    VERIFIER(outils::poser(la_cible, pret, avant, e, un_autre_retire) == Pose::absent);
    VERIFIER(lire(pret) == "nous");
}

ESSAI(morceaux_deplacer) {
    Dossier d;
    int e = 0;
    ecrire(d / "a.atelier", "a");
    ecrire(d / "b.atelier", "b");
    VERIFIER(outils::deplacer(d / "a.atelier", d / "b.atelier", e) == Pose::pris);
    VERIFIER(lire(d / "a.atelier") == "a" && lire(d / "b.atelier") == "b");
    VERIFIER(outils::deplacer(d / "a.atelier", d / "c.atelier", e) == Pose::fait);
    // Une capitale de plus : le même fichier.
    VERIFIER(outils::deplacer(d / "c.atelier", d / "C.atelier", e) == Pose::fait);
    VERIFIER(d.liste() == "C.atelier,b.atelier" && lire(d / "C.atelier") == "a");
    VERIFIER(outils::deplacer(d / "z.atelier", d / "y.atelier", e) == Pose::absent);
}

// Huit fils ajoutent chacun leurs lignes au même morceau : chacun repart de ce qu'il vient de lire, et recommence quand un
// autre est passé avant lui. À la fin, toutes les lignes y sont.
ESSAI(morceaux_huit_a_la_fois) {
    Dossier d;
    const std::string cible = d / "x.atelier";
    ecrire(cible, "");
    constexpr int FILS = 8, LIGNES = 40;
    std::atomic<int> refaits{0}, autres{0};
    std::vector<std::thread> fils;
    for (int f = 0; f < FILS; f++)
        fils.emplace_back([&, f] {
            const std::string pret = d / ("pret" + std::to_string(f));
            for (int k = 0; k < LIGNES;) {
                // Ce qu'on lit et son empreinte vont ensemble : une copie d'abord.
                ecrire(pret + ".lu", lire(cible));
                const std::string base = outils::sha256_de(pret + ".lu");
                ecrire(pret, lire(pret + ".lu") + std::to_string(f) + "." + std::to_string(k) + "\n");
                int e = 0;
                const Pose p = outils::poser(cible, pret, base, e);
                if (p == Pose::fait) k++;
                else if (p == Pose::change) refaits++;
                else autres++;
            }
        });
    for (std::thread& t : fils) t.join();
    const std::string tout = lire(cible);
    int manquent = 0;
    for (int f = 0; f < FILS; f++)
        for (int k = 0; k < LIGNES; k++)
            if (tout.find("\n" + std::to_string(f) + "." + std::to_string(k) + "\n") == std::string::npos && tout.rfind(std::to_string(f) + "." + std::to_string(k) + "\n", 0) != 0) manquent++;
    std::printf("    %d écritures, %d refaites après un autre\n", FILS * LIGNES, refaits.load());
    VERIFIER(manquent == 0);
    VERIFIER(autres == 0);
}
