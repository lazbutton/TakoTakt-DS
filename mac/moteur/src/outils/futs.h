// TakoTakt Atelier : les 138 sons d'un fût seul (S304), ceux des huit kits et de ses modèles, et leur place sur la carte
// où l'app glisse d'un son à l'autre (app/src/modele/futs/carte.ts).
//
//   --mesurer-futs <sons> [--fils n]      rend chaque son, le mesure, et refait <sons>/futs.json
#pragma once

#include <string>
#include <vector>

#include "outils/importer_son.h"

namespace atelier::outils {

struct SonDeFut {
    int fut = 0;
    std::string nom, kit;               // « Sheet » ; « Béton », ou rien : un modèle
    std::vector<Valeur> reglages;       // ce que pose ce son ; ni sa note, ni son groupe : ils sont au morceau
    double duree = 0;                   // ms : jusqu'à ce qu'il ne lui reste qu'un millième de son énergie
    double brillance = 0;               // Hz : la racine du rapport des énergies de la pente et du son
    double energie = 0;                 // comme fut_onde : la moyenne des deux côtés, en secondes de pleine échelle
    double hauteur = 0;                 // Hz : la note de son corps ; 0 : il n'en a pas
    double x = 0, y = 0;                // sa place, de 0 à 1 : court à gauche, long à droite ; sombre en bas, brillant en haut
};

// Les sons et leurs mesures, fût par fût : ses modèles (neuf, ou dix pour ceux qui ont le Zap), puis les kits. « dossier » : mac/sons, à côté de contrats/, d'où
// viennent les noms des modèles. Faux : un fichier ne se lit pas ; « pourquoi » le nomme.
bool mesurer_les_futs(const std::string& dossier, int fils, std::vector<SonDeFut>& sons, std::string& pourquoi);
std::string futs_json(const std::vector<SonDeFut>& sons);

bool commande_futs(int argc, char** argv, int& code);

}  // namespace atelier::outils
