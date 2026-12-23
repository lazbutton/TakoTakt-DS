// TakoTakt Atelier : le programme des essais du moteur.
//
//   atelier-essais [filtre]             les essais dont le nom contient le filtre (tous sans filtre)
//   atelier-essais --banc [filtre]      les mesures
//   atelier-essais --ecoute <dossier> [filtre]   les sons à écouter, écrits dans le dossier
//   atelier-essais --court …            ne dit que les échecs et le total
//
// Finit à 0 si rien n'échoue.
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

#include <pthread.h>
#include <sys/qos.h>

#include "essai.h"

namespace atelier::essais {

namespace {

struct Cas {
    Sorte sorte;
    const char* nom;
    void (*f)();
};

// Rangés dans une fonction : prêts avant la première inscription, quel que soit l'ordre des fichiers.
std::vector<Cas>& tous() {
    static std::vector<Cas> v;
    return v;
}

int echecs_du_cas = 0;
const char* cas_en_cours = "";
bool court = false;
std::string moteur, ecoute;

}  // namespace

Inscription::Inscription(Sorte sorte, const char* nom, void (*f)()) { tous().push_back({sorte, nom, f}); }

void echec(const char* fichier, int ligne, const std::string& texte) {
    const char* barre = std::strrchr(fichier, '/');
    if (essais::court && echecs_du_cas == 0) std::printf("  %s\n", cas_en_cours);
    std::printf("    ÉCHEC %s:%d : %s\n", barre != nullptr ? barre + 1 : fichier, ligne, texte.c_str());
    echecs_du_cas++;
}

const std::string& chemin_moteur() { return moteur; }
const std::string& dossier_ecoute() { return ecoute; }

}  // namespace atelier::essais

int main(int argc, char** argv) {
    using namespace atelier::essais;
    Sorte sorte = Sorte::essai;
    std::string filtre;
    std::string ici = argv[0];
    std::size_t barre = ici.rfind('/');
    moteur = (barre == std::string::npos ? std::string(".") : ici.substr(0, barre)) + "/atelier-moteur";
    for (int i = 1; i < argc; i++) {
        if (std::strcmp(argv[i], "--banc") == 0) sorte = Sorte::banc;
        else if (std::strcmp(argv[i], "--court") == 0) court = true;
        else if (std::strcmp(argv[i], "--ecoute") == 0 && i + 1 < argc) {
            sorte = Sorte::ecoute;
            ecoute = argv[++i];
        } else filtre = argv[i];
    }
    // Une mesure sur les cœurs rapides, quand il en reste : sur une machine chargée, le système range sinon le
    // banc sur les cœurs économes, deux à trois fois plus lents, et le temps de calcul n'a plus de sens.
    if (sorte == Sorte::banc) pthread_set_qos_class_self_np(QOS_CLASS_USER_INTERACTIVE, 0);
    int faits = 0, rates = 0;
    for (const auto& c : tous()) {
        if (c.sorte != sorte || std::strstr(c.nom, filtre.c_str()) == nullptr) continue;
        echecs_du_cas = 0;
        cas_en_cours = c.nom;
        if (!court) std::printf("  %s\n", c.nom);
        std::fflush(stdout);
        c.f();
        faits++;
        if (echecs_du_cas > 0) rates++;
    }
    const char* quoi = sorte == Sorte::essai ? "essais" : (sorte == Sorte::banc ? "mesures" : "sons à écouter");
    std::printf("moteur : %d %s, %d échec%s\n", faits, quoi, rates, rates > 1 ? "s" : "");
    return rates == 0 ? 0 : 1;
}
