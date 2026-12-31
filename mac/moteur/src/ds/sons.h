// TakoTakt Atelier : les sons du Lab (.son) que nomme un projet de la DS.
//
// Depuis sa version 8, un projet garde le nom d'un fichier de takotakt/sons/ : le sample que joue une piste à la place de
// ses oscillateurs, le second de son nuage de grains, celui d'un fût. L'app lit ces fichiers sur la carte et les donne au
// moteur ; le code de la DS (source/coeur/fichier_son.c) les relit ici. Ils restent en mémoire tant que quelqu'un les joue :
// la console (console.h), ou les voix de l'Atelier (voix/oscillateurs/sample.h).
//
// Un son qui manque n'est pas une erreur : comme sur une carte qui ne l'a pas, la piste joue ses oscillateurs.
#pragma once

#include <cstdint>
#include <map>
#include <memory>
#include <span>
#include <string>
#include <vector>

namespace atelier::voix::osc {
struct SonDePiste;
}

namespace atelier::ds {

class SonDuLab : public std::enable_shared_from_this<SonDuLab> {
public:
    ~SonDuLab();
    // Nul : ce n'est pas un .son qui se lit (coupé, abîmé, d'une version à venir), ou il n'a pas de sample.
    static std::shared_ptr<const SonDuLab> lire(std::span<const std::uint8_t> octets);
    // Pour les voix de l'Atelier : « boucle » : une note part au début de sa boucle ; « envers » : 0, 1, ou 2 (un sens sur deux).
    std::shared_ptr<const voix::osc::SonDePiste> pour_les_voix(bool boucle, int envers) const;

    // Pour la console seulement (sons.cpp, console.cpp) : le sample tel que le lit son synthé, et le tempo de sa boucle.
    struct Coeur;
    const Coeur& coeur() const { return *c_; }

private:
    SonDuLab();
    std::unique_ptr<Coeur> c_;
};

// Ceux qu'un projet peut nommer, par le nom de leur fichier. La carte de la DS ne distingue pas Aurora d'aurora : ici non plus.
class SonsDuLab {
public:
    void poser(const std::string& nom, std::shared_ptr<const SonDuLab> son);
    // Nul : il manque, ou « nom » est vide.
    std::shared_ptr<const SonDuLab> de(const std::string& nom) const;
    void vider() { sons_.clear(); }
    bool vide() const { return sons_.empty(); }

    static std::string cle(const std::string& nom);

private:
    std::map<std::string, std::shared_ptr<const SonDuLab>> sons_;
};

}  // namespace atelier::ds
