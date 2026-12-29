// TakoTakt Atelier : les plugins du Mac. Où les chercher, ceux qui se sont présentés, ceux qui ne l'ont pas fait, ceux
// qu'on a écartés ; et tout cela gardé d'une fois sur l'autre dans un fichier. Rien ici ne charge un plugin.
#pragma once

#include <cstdint>
#include <map>
#include <set>
#include <string>
#include <vector>

namespace atelier::plugins {

struct Trouve {
    std::string id;             // sa classe, en 32 chiffres hexadécimaux : le même sur tous les Mac
    std::string nom, editeur, version;
    std::string genres;         // « Fx|Delay »
    std::string chemin;         // son paquet .vst3
    bool operator==(const Trouve&) const = default;
};

// Un paquet .vst3, tel qu'on l'a vu la dernière fois.
struct Paquet {
    std::string chemin;
    std::int64_t date = 0;              // celle de son contenu, en millisecondes : elle change avec lui
    std::vector<Trouve> plugins;        // ses effets et ses synthés (un paquet peut n'en porter aucun)
    std::string pourquoi;               // il ne s'est pas présenté
};

// Où chercher, et où garder ce qu'on a trouvé (vide : nulle part).
//
// Avec la carte son, comme l'app publiée lance le moteur : les dossiers de VST3 et un dossier de cache. Sans elle
// (--sans-son, tous les essais), rien : AUCUN ESSAI NE PEUT LIRE NI CHARGER UN PLUGIN DU MAC, faute de savoir où ils sont.
// Un essai nomme son dossier à lui par ATELIER_PLUGINS (plusieurs : séparés par « : »), et ATELIER_PLUGINS_GARDE ; l'export,
// un autre processus, reçoit les siens par là aussi (dire_a_l_export).
struct Lieux {
    std::vector<std::string> dossiers;
    std::string garde;
};
Lieux lieux(bool avec_son);
// Ceux de l'environnement, et rien d'autre.
Lieux lieux_dits();
// Les processus que lancera celui-ci cherchent aux mêmes endroits. À dire avant qu'un autre fil ne tourne.
void dire_a_l_export(const Lieux& l);

// Les paquets .vst3 de ces dossiers et de leurs sous-dossiers, sans regarder dedans : leur chemin et leur date.
std::vector<Paquet> parcourir(const std::vector<std::string>& dossiers);
// Ce qu'un paquet dit de lui dans son moduleinfo.json : il n'y a alors rien à charger. Faux : il n'en a pas.
bool lire_ce_qu_il_dit(Paquet& p);
// Le processeur de ce Mac sait-il le lire ? Vide : oui. (On ne regarde que l'en-tête de son programme.)
std::string illisible(const std::string& chemin);

class Liste {
public:
    // Ce qui était gardé. Faux : rien ne l'était.
    bool lire(const std::string& garde);
    void ecrire() const;
    // Le plugin de cette classe, ou nul.
    const Trouve* trouver(const std::string& id) const;
    // Retire ce qui n'est plus là, et rend ce qui est à regarder : ce qui est neuf ou a changé ; « tout » : tout, et plus
    // rien n'est écarté.
    std::vector<Paquet> a_regarder(const std::vector<Paquet>& ici, bool tout);
    void retenir(Paquet p) { paquets_[p.chemin] = std::move(p); }
    void ecarter(const std::string& id, const std::string& pourquoi) { ecartes_[id] = pourquoi; }
    // Pourquoi ce plugin est écarté ; vide : il ne l'est pas.
    std::string ecarte(const std::string& id) const;
    // Le moteur s'est arrêté pendant qu'il se chargeait. Une fois : on lui redonne sa chance. Rend vrai s'il l'avait déjà eue.
    bool soupconner(const std::string& id) { return !soupconnes_.insert(id).second; }
    // Il s'est chargé : vrai si on le soupçonnait.
    bool innocenter(const std::string& id) { return soupconnes_.erase(id) > 0; }

    std::vector<Trouve> trouves() const;            // par éditeur, puis par nom
    const std::map<std::string, Paquet>& paquets() const { return paquets_; }

private:
    std::string fichier_;
    std::map<std::string, Paquet> paquets_;         // par chemin
    std::map<std::string, std::string> ecartes_;    // par classe : pourquoi
    std::set<std::string> soupconnes_;
};

// Cette classe est-elle un plugin de son, d'après sa catégorie ? Les autres (la moitié qui montre) ne se listent pas.
inline bool est_un_plugin(const std::string& categorie) { return categorie == "Audio Module Class"; }
// Ce qu'en disent ses genres : un effet va dans un emplacement, un synthé joue une piste (S641) ; il en est qui se disent les deux.
inline bool est_un_synthe(const std::string& genres) { return genres.find("Instrument") != std::string::npos; }
inline bool est_un_effet(const std::string& genres) { return genres.find("Fx") != std::string::npos || !est_un_synthe(genres); }

}  // namespace atelier::plugins
