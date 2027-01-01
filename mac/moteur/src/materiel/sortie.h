// TakoTakt Atelier : une sortie son, vue du moteur. Trois existent : la carte d'un Mac (sortie_coreaudio), celle d'un iPhone
// (sortie_ios), et une sortie muette qui avance à la même heure sans rien ouvrir (sortie_muette, --sans-son).
#pragma once

#include <cstdint>
#include <memory>
#include <string>
#include <vector>

#include "materiel/rappel.h"

namespace atelier::materiel {

struct Description {
    std::string id;                     // ne change pas d'un branchement à l'autre (l'UID de Core Audio)
    std::string nom;
    std::vector<double> frequences;     // celles qu'elle propose
};

// Ce que l'on demande : vide ou 0, au choix du système et de la carte.
struct Choix {
    std::string id;
    double frequence = 0;
    std::uint32_t bloc = 0;
};

// Ce que l'on a.
struct Ouverte {
    std::string id;
    double frequence = 0;
    std::uint32_t bloc = 0;
    std::uint32_t retard = 0;           // les trames entre le rappel et l'oreille (un casque Bluetooth : beaucoup)
    std::uint32_t apres = 0;            // celles d'après l'heure que dit la carte (Rappel::sortira) : ses convertisseurs, le casque
};

class Cable;

class Sortie {
public:
    virtual ~Sortie() = default;

    virtual std::vector<Description> lister() = 0;
    // Choisit la carte et la règle, sans la faire tourner. Faux : elle ne s'ouvre pas, et pourquoi.
    virtual bool ouvrir(const Choix& choix, Ouverte& ouverte, std::string& pourquoi) = 0;
    // La fait tourner : « rappel » est appelé de son fil jusqu'à fermer().
    virtual bool demarrer(Rappel& rappel, std::string& pourquoi) = 0;
    // Au retour, le rappel n'est plus appelé.
    virtual void fermer() = 0;
    // Le groupe de travail audio de la carte ouverte (un os_workgroup_t, qu'elle garde), ou nul : les
    // fils qui calculent pour elle y entrent (noyau/equipe.h).
    virtual void* groupe() { return nullptr; }
    // Ce qu'elle serait, sans l'ouvrir.
    virtual Ouverte prevue(const Choix& choix) = 0;

    enum class Change {
        rien,
        liste,          // une carte branchée ou débranchée : la liste a changé
        a_rouvrir       // la nôtre est partie, a changé de fréquence, ou n'est plus celle du système
    };
    // Ce qui a changé depuis la dernière fois.
    virtual Change changement() = 0;

    // Le système l'a prise (un appel, Siri) : elle est ouverte, mais rien ne l'appelle plus. Elle ne reprend jamais d'elle-même,
    // même quand il la rend : c'est au moteur de la fermer, et à un geste de la rouvrir (Moteur::interrompre).
    virtual bool suspendue() const { return false; }

    // Une entrée va s'ouvrir, ou vient de se fermer. Vrai : la sortie ouverte doit se rouvrir (un téléphone change de session).
    virtual bool avec_le_micro(bool) { return false; }
    // De quoi ramener ce qu'elle joue vers l'entrée des essais ; nul : une vraie carte.
    virtual std::shared_ptr<Cable> cable() { return nullptr; }
};

// La fréquence à prendre parmi celles qu'une carte propose (des plages : bas, haut) : celle qu'on
// demande si elle y est, sinon la plus proche. 0 si elle n'en propose aucune.
struct Plage {
    double bas = 0, haut = 0;
};
double frequence_retenue(double voulue, const std::vector<Plage>& plages);
// Les fréquences usuelles que couvrent ces plages.
std::vector<double> frequences_usuelles(const std::vector<Plage>& plages);

// La carte de l'appareil, ou la sortie muette (--sans-son : tous les essais).
std::unique_ptr<Sortie> creer_sortie(bool avec_son);

}  // namespace atelier::materiel
