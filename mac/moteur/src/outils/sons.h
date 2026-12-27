// TakoTakt Atelier : la sonothèque, d'une ligne de commande (S30). « <sons> » est le dossier mac/sons.
//
//   --sons <sons> [nom…]          refait les sons de la DS (tous, ou ceux-là) et leur version poussée, puis l'index
//   --mesurer-sons <sons>         mesure tous les sons du dossier et refait l'index, sans toucher à un son
//   --niveler-sons <x.json>…      ramène des sons à l'intensité de la sonothèque, dans leur fichier
//   --recabler-sons <x.json>…     donne à des sons écrits à la main les huit molettes de tous (huit.h), dans leur fichier
//   --ecouter-sons <sons> <ou>    un WAV par son, sur la phrase ; un son de la DS y est suivi de sa version poussée
#pragma once

#include <string>
#include <vector>

#include "outils/mesurer_son.h"
#include "outils/son.h"

namespace atelier::outils {

bool commande_sons(int argc, char** argv, int& code);

// Un son du dossier : son identifiant (« nappes/choeur »), son contenu, l'empreinte de ses octets.
struct SonLu {
    std::string id, empreinte;
    Son son;
};
// Tous les sons du dossier, par identifiant. Faux : l'un d'eux ne se lit pas ; « pourquoi » le nomme.
bool lire_les_sons(const std::string& dossier, std::vector<SonLu>& sons, std::string& pourquoi);
std::string empreinte_de(const std::string& octets);
// L'index : ce que l'app sait de chaque son sans l'ouvrir.
std::string index_json(const std::vector<SonLu>& sons, const std::vector<MesuresSon>& mesures);

// Le même travail pour les rangs de 0 à n − 1, sur plusieurs fils.
void a_plusieurs(int n, int fils, void (*faire)(void* moi, int rang), void* moi);

// La phrase d'un son, puis celle de sa version poussée (nul : seule), à un silence près.
Stereo a_ecouter(const Son& s, const Son* pousse);
bool ecrire_wav(const std::string& chemin, const Stereo& s, std::string& pourquoi);

}  // namespace atelier::outils
