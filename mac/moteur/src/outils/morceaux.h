// TakoTakt Atelier : poser un morceau dans un dossier que d'autres écrivent aussi (S650) : une autre app, ou iCloud Drive,
// qui y pose ce qu'un autre appareil a changé. Node n'a ni l'échange de deux fichiers d'un coup (renamex_np), ni la
// coordination que demande iCloud (NSFileCoordinator) : l'app lance donc le moteur, un instant, pour ces quelques gestes.
// Il ne lit rien du morceau. Ce que l'app fait de chaque réponse : app/src/principal/morceaux.ts.
#pragma once

#include <string>

namespace atelier::outils {

enum class Pose {
    fait,       // le morceau est à sa place ; « pret » tient ce qu'il a remplacé, ou n'est plus là si la place était libre
    change,     // un autre l'a changé : rien n'a bougé
    absent,     // il n'est plus à sa place : rien n'a bougé
    pris,       // la place qu'on croyait libre ne l'est pas : rien n'a bougé
    tiers,      // un troisième a écrit pendant l'échange : « pret » tient ce qu'il a écrit, et la cible n'est pas à nous
    rate,       // le système a refusé (errno) ; « pret » est intact
};

// Met « pret », un fichier entier du même volume, à la place de « cible ». « empreinte » : ce qu'on croit y trouver
// (sha256, en hexadécimal) ; vide : rien, la place doit être libre. Jamais une version inconnue n'est perdue.
// « entre » : ce qu'un essai fait entre la vérification et l'échange.
Pose poser(const std::string& cible, const std::string& pret, const std::string& empreinte, int& erreur, void (*entre)() = nullptr);

// Donne un autre nom à un morceau ; jamais par-dessus un autre.
Pose deplacer(const std::string& de, const std::string& vers, int& erreur);

// sha256 d'un fichier, en hexadécimal ; vide : il ne se lit pas (errno).
std::string sha256_de(const std::string& chemin);

// Fait la commande que nomme argv[1], si c'en est une d'ici : rend vrai, et son code de sortie.
//   --poser <cible> <pret> [empreinte]      écrit la réponse, un mot de Pose ; « rate » suit de son errno
//   --deplacer <de> <vers>                  de même
//   --conflits <dossier> <travail>          ce qu'iCloud a mis de côté : une ligne de JSON par version, copiée dans « travail »
//   --resolus <morceau> <empreinte>…        ces versions-là sont rangées : iCloud peut les oublier
bool commande_morceaux(int argc, char** argv, int& code);

}  // namespace atelier::outils
