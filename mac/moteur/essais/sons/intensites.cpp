// TakoTakt Atelier : « --intensites », la mesure des sons que fabriquent Varier et Croiser (S31).
#include <cstdio>
#include <fstream>
#include <iterator>
#include <sstream>
#include <string>

#include "essai.h"
#include "outils/lecture.h"
#include "outils/mesurer_son.h"
#include "outils/son.h"

using namespace atelier;
using namespace atelier::outils;

ESSAI(sons_les_intensites_de_sons_donnes_a_l_entree) {
    std::ifstream f(std::string(ATELIER_VECTEURS) + "/../../sons/percussions/clave.json", std::ios::binary);
    std::string texte(std::istreambuf_iterator<char>(f), {}), pourquoi;
    Son s;
    VERIFIER(lire_son(texte, s, pourquoi));
    // Un son par ligne : ses retours à la ligne ne sont que de la mise en forme.
    for (char& c : texte)
        if (c == '\n') c = ' ';
    const essais::Dossier d;
    {
        std::ofstream e(d / "entree", std::ios::binary);
        e << texte << "\n{\"format\": \"autre\"}\n" << texte << "\n";
    }
    const std::string moteur = "'" + essais::chemin_moteur() + "' --intensites";
    // Un son illisible est dit à sa place, et n'empêche pas les autres.
    const essais::Dit dit = essais::commander(moteur + " --fils 2 < '" + (d / "entree") + "'", d);
    VERIFIER(dit.code == 1);
    double crete = 0;
    const double intensite = intensite_de(jouer(s, phrase(s)), &crete);
    char attendu[64];
    std::snprintf(attendu, sizeof attendu, "%.3f %.3f", intensite, crete);
    std::istringstream r(dit.sortie);
    std::string un, deux, trois, rien;
    VERIFIER(std::getline(r, un) && std::getline(r, deux) && std::getline(r, trois) && !std::getline(r, rien));
    VERIFIER_TEXTE(un, attendu);
    VERIFIER_TEXTE(trois, attendu);
    VERIFIER(deux.starts_with("illisible "));
    VERIFIER(essais::commander(moteur + " --fils < /dev/null", d).code == 2);
    VERIFIER(essais::commander(moteur + " < /dev/null", d).code == 0);
}
