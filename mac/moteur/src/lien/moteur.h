// TakoTakt Atelier : le moteur vu du protocole. Il reçoit les messages de l'app, les donne à qui les
// fait, et lui dit ce qu'on entend.
//
// Deux côtés jouent : la console DS (ds/), dans son fil, et le moteur Atelier (noyau/), dans le fil du
// son, qui reçoit le son de la console et y mêle ses pistes. piste.cote dit qui joue chaque piste. Ce
// que le moteur ne sait pas encore faire, il le note par « ignore » : une fiche qui lui apprend un
// message l'ajoute à recu().
#pragma once

#include <array>
#include <atomic>
#include <chrono>
#include <cstdint>
#include <functional>
#include <memory>
#include <optional>
#include <string>
#include <vector>

#include "ds/fil_console.h"
#include "lien/export.h"
#include "lien/serveur.h"
#include "materiel/sortie.h"
#include "noyau/atelier.h"
#include "protocole_gen.h"

namespace atelier::lien {

class Moteur {
public:
    // « avec_son » : la carte du Mac ; sinon (--sans-son), une sortie muette qui avance à la même heure.
    Moteur(Serveur& serveur, bool avec_son);
    ~Moteur();
    Moteur(const Moteur&) = delete;
    Moteur& operator=(const Moteur&) = delete;

    void recu(const msg::Message& m, std::uint16_t code);
    // Entre deux messages : ce qu'on entend part à l'app, la sortie se surveille. Rend les
    // millisecondes d'ici la prochaine fois (négatif : au prochain message).
    int ronde();

private:
    using Heure = std::chrono::steady_clock::time_point;

    // Un projet entier, entre projet_debut et projet_fin : le .sds qu'il porte, et les réglages que suit
    // la console, partis de leurs valeurs par défaut. Rien ne change à ce qui joue avant la fin.
    struct Chantier {
        std::vector<std::uint8_t> sds;
        std::vector<std::function<void(ds::ConsoleDS&)>> reglages;
    };
    void finir_projet();
    // Un ordre à la console, tout de suite ; pendant un projet entier, à sa fin.
    void ordonner(std::function<void(ds::ConsoleDS&)> ordre);
    void regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur);
    // Le son va servir : la sortie s'ouvre si elle ne l'est pas. Faux : elle ne s'ouvre pas (l'app l'a su).
    bool sonner();
    bool ouvrir(const materiel::Choix& choix);
    void fermer();
    void dire_place();
    void dire_sorties();
    void dire(const std::vector<ds::Instantane>& entendus, Heure maintenant);
    void lancer_export(const msg::Exporter& e);
    void suivre_export();
    // Ce que le moteur Atelier répond à un ordre : rien, « ignore » ou « erreur ».
    void suite(Atelier::Suite s, std::uint8_t quoi, std::uint8_t tranche, std::uint16_t rang, std::uint16_t id);
    void jouer(std::uint8_t tranche, Sorte sorte, std::uint8_t note, std::uint16_t rang, double valeur);

    // Le moteur Atelier dans le fil du son : il passe sur le son de la console, et son temps se compte.
    struct Passage : materiel::Apport {
        explicit Passage(Atelier& a) : atelier(a) {}
        void ajouter(double* entrelace, std::size_t n) noexcept [[clang::nonblocking]] override;
        Atelier& atelier;
        std::atomic<std::uint64_t> tops{0};     // le temps passé à calculer, en tops de l'horloge de Mach
    };

    Serveur& serveur_;
    bool avec_son_;
    ds::FilConsole fil_;
    Atelier atelier_;
    Passage passage_;
    std::uint64_t tops_dits_ = 0;
    bool atelier_au_repos_ = true;
    std::array<std::uint8_t, PISTES> voix_atelier_{};
    std::uint8_t voix_atelier_total_ = 0;
    std::array<double, FUTS> futs_atelier_{};
    std::unique_ptr<materiel::Sortie> sortie_;
    materiel::Choix choix_;
    materiel::Ouverte ouverte_;
    bool est_ouverte_ = false;

    // Ce qui part à l'app.
    ds::Mesures mesures_;
    double calcul_s_ = 0, son_s_ = 0, crete_ = 0;
    std::uint32_t decrochages_dits_ = 0;
    bool silence_dit_ = true, charge_nulle_dite_ = true;
    msg::Position position_;
    msg::Voix voix_;
    Heure envoi_{}, charge_{}, derniere_vie_{};

    std::optional<Chantier> chantier_;
    Export export_;
};

}  // namespace atelier::lien
