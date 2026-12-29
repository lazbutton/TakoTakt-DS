// TakoTakt Atelier : écrire un morceau de la DS (S643), l'import à l'envers. Hors du fil du son.
//
// L'app dit ce qu'elle veut en JSON (mac/contrats/VERS-DS.md) : ce qu'une DS joue (les accords, les pas, les scènes) y est
// déjà à sa mesure ; les sons y sont ceux de l'Atelier. Ici on trouve le patch de chacun (patch_proche.h), on fait un son du
// Lab d'une boucle imprimée ou d'un fût que la DS n'a pas, on met tout à son niveau, et le code du jeu a le dernier mot
// (projet_valider).
//
//   atelier-moteur --vers-ds <x.json | -> <dossier>      écrit <dossier>/projets/<nom>.sds et <dossier>/sons/<nom>.son, et dit
//                                                        sur sa sortie ce qu'il a fait (VERS-DS.md, « La réponse »)
#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace atelier::outils {

struct FichierSonDs {
    std::string nom;                    // sans « .son »
    std::vector<std::uint8_t> octets;
};
struct MorceauDs {
    std::string fichier;                // sans « .sds »
    std::vector<std::uint8_t> sds;      // vide : refusé, et la réponse dit pourquoi
    std::vector<FichierSonDs> sons;
    std::string reponse;                // du JSON
};
MorceauDs vers_ds(const std::string& json);

bool commande_vers_ds(int argc, char** argv, int& code);

}  // namespace atelier::outils
