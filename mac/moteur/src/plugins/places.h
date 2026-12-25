// TakoTakt Atelier : où étaient les fenêtres des plugins, d'une fois sur l'autre. Un petit fichier à côté de la liste des
// plugins (liste.h) : c'est à ce Mac et à ses écrans, pas au morceau.
#pragma once

#include <map>
#include <optional>
#include <string>

namespace atelier::plugins {

// Le coin en haut à gauche d'une fenêtre, en points, compté comme macOS : depuis le bas à gauche du premier écran. Le haut et
// non le bas : une fenêtre qui a changé de taille garde ainsi sa barre de titre là où elle était.
struct Place {
    int gauche = 0, haut = 0;
    bool operator==(const Place&) const = default;
};

class Places {
public:
    // Celles que garde ce dossier (vide : aucune, et rien ne s'écrira).
    void lire(const std::string& garde);
    // La dernière place d'une fenêtre de ce plugin.
    std::optional<Place> de(const std::string& plugin) const;
    // Elle est là, désormais. S'écrit aussitôt, si c'est neuf.
    void retenir(const std::string& plugin, const Place& place);

private:
    std::string fichier_;
    std::map<std::string, Place> places_;
};

}  // namespace atelier::plugins
