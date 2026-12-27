// TakoTakt Atelier : la fenêtre d'un plugin. Le moteur tient le plugin, donc c'est lui qui ouvre sa fenêtre : une fenêtre de
// macOS à part, au nom du plugin et de sa piste, où le plugin met la vue qu'il dessine lui-même. Au fil principal ; le fil du
// son ne la connaît pas.
#pragma once

#include <memory>
#include <optional>
#include <string>
#include <vector>

#include "plugins/places.h"
#include "plugins/temoin.h"
#include "plugins/vst3.h"

namespace atelier::plugins {

// Une fenêtre à ouvrir.
struct Ouverture {
    std::string titre;
    std::optional<Place> place;         // où elle était ; sinon au milieu de l'écran
    std::vector<Place> prises;          // celles des autres : elle ne se pose pas pile sur l'une d'elles
    // Faux : elle existe, son plugin s'y dessine, et elle n'est jamais mise à l'écran. C'est ce que fait le moteur avec
    // --sans-son, donc dans tous les essais.
    bool visible = false;
};

class Fenetre {
public:
    // Demande sa vue au plugin et lui ouvre une fenêtre ; nulle, et pourquoi (en anglais, pour l'écran). « qui » : le plugin,
    // pour le témoin.
    static std::unique_ptr<Fenetre> ouvrir(vst::IEditController& controle, const Ouverture& o, temoin::Passage& qui, std::string& pourquoi);
    // La vue rend ce qu'elle a pris, puis la fenêtre disparaît. Jamais pendant qu'elle traite un événement (cocoa.h, retenue).
    ~Fenetre();
    Fenetre(const Fenetre&) = delete;
    Fenetre& operator=(const Fenetre&) = delete;

    void nommer(const std::string& titre);
    // Devant tout, celle de l'app comprise, et c'est à elle que va le clavier.
    void devant();
    // L'utilisateur l'a fermée : à celui qui la tient de la faire disparaître, dès que rien d'elle n'est sur la pile.
    bool a_fermer() const;
    Place place() const;

    // Pour les essais : la NSWindow.
    void* cocoa() const;

private:
    struct Dedans;
    explicit Fenetre(std::unique_ptr<Dedans> d);
    std::unique_ptr<Dedans> d_;
};

}  // namespace atelier::plugins
