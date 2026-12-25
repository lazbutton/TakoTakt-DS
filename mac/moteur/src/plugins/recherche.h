// TakoTakt Atelier : chercher les plugins du Mac. Un plugin ne dit ce qu'il est qu'une fois chargé, et beaucoup plantent ou
// se figent en se chargeant : chacun se présente donc dans un programme à part, « atelier-moteur --sonder-plugin », qui peut
// tomber sans que rien d'autre ne tombe. Le moteur n'en charge aucun pour cela. Ceux qui portent un moduleinfo.json n'ont
// même pas à se charger.
#pragma once

#include <atomic>
#include <chrono>
#include <cstddef>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#include "plugins/liste.h"

namespace atelier::plugins {

// Un plugin protégé demande parfois sa licence en se chargeant : on lui laisse le temps d'y renoncer.
inline constexpr std::chrono::milliseconds PATIENCE(30000);

// Regarde ce paquet, et remplit ce qu'il porte, ou pourquoi il ne s'est pas présenté.
void regarder(Paquet& p, std::chrono::milliseconds patience, const std::atomic<bool>& arret);

class Recherche {
public:
    Recherche() = default;
    ~Recherche() { abandonner(); }
    Recherche(const Recherche&) = delete;
    Recherche& operator=(const Recherche&) = delete;

    // Regarde ces paquets, trois à la fois, dans des fils à elle. Celle d'avant, s'il y en a une, est abandonnée.
    void lancer(std::vector<Paquet> a_regarder, std::chrono::milliseconds patience = PATIENCE);
    void abandonner();
    bool en_cours() const { return !fils_.empty(); }
    // Ceux qui ont été regardés depuis la dernière fois. Une fois tous rendus, elle n'est plus en cours.
    std::vector<Paquet> prendre();
    std::size_t faits() const { return rendus_; }
    std::size_t total() const { return paquets_.size(); }

private:
    std::vector<Paquet> paquets_;
    std::vector<std::thread> fils_;
    std::atomic<std::size_t> prochain_{0};
    std::atomic<bool> arret_{false};
    std::mutex garde_;
    std::vector<Paquet> regardes_;
    std::size_t rendus_ = 0;
};

// « atelier-moteur --sonder-plugin <x.vst3> » : charge ce paquet et écrit ce qu'il porte. Finit le programme lui-même, sans
// rien fermer : un plugin qui plante en partant a déjà dit ce qu'il avait à dire.
// « atelier-moteur --plugins [dossier…] » : cherche (sans dossier : ceux du Mac) et écrit la liste.
bool commande_plugins(int argc, char** argv, int& code);

}  // namespace atelier::plugins
