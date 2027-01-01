// TakoTakt Atelier : une entrée son, vue du moteur. Le pendant de sortie.h : la carte d'un Mac (entree_coreaudio), le micro d'un
// iPhone, que la coque apporte (entree_ios), et pour les essais un câble de la sortie muette vers l'entrée (entree_essai).
//
// L'entrée et la sortie ne comptent pas ensemble : deux horloges, qui s'écartent. Ce qui les relie est l'heure de la machine :
// chaque tampon qui entre porte la sienne, chaque appel de la sortie aussi. Rien ici ne suppose qu'elles tournent pareil.
//
// Qui écoute :
//   - Arrivee, ce que le fil du son de la sortie lit en direct : un bras qui joue une machine (fil H) ;
//   - la prise (lien/prise.h), qui relit ce qui est entré, à sa place dans le morceau.
// Tant que personne n'ouvre d'entrée, rien de tout cela ne prend de mémoire, et le son du moteur est celui d'avant, à l'octet.
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

#include "materiel/ruban.h"
#include "materiel/sortie.h"

namespace atelier::materiel {

struct DescriptionEntree {
    std::string id;                     // ne change pas d'un branchement à l'autre (l'UID de Core Audio)
    std::string nom;
    std::uint32_t canaux = 0;
    std::vector<double> frequences;     // celles qu'elle propose
};

// Ce que l'on a.
struct EntreeOuverte {
    std::string id, nom;
    double frequence = 0;
    std::uint32_t bloc = 0;             // les trames de chaque tampon
    std::uint32_t canaux = 0;           // ceux qu'on garde : 1 ou 2
    std::uint32_t retard = 0;           // les trames entre la prise de la carte (la membrane du micro) et l'heure dite à Arrivee::recevoir
};

// Pourquoi elle ne s'ouvre pas : les numéros de entree_ouverte.pourquoi.
enum class RefusEntree : std::uint8_t { aucun = 0, permission = 1, absente = 2, partie = 3, ne_s_ouvre_pas = 4 };

// Ce qui entre, lu en direct par le fil du son de la sortie. Toujours là, ouverte ou non : sans entrée, du silence.
//
// UN SEUL lecteur : chaque lecture avance. Deux bras qui jouent la même machine se partagent ce qu'une lecture a donné ; le
// moteur lit donc une fois par tour, dès qu'un bras en veut, et jamais deux.
class Arrivee {
public:
    Arrivee();
    ~Arrivee();
    Arrivee(const Arrivee&) = delete;
    Arrivee& operator=(const Arrivee&) = delete;

    // ---- Le fil du son de la sortie.
    // n trames à la fréquence de la sortie, les deux horloges rattrapées. Un micro d'un seul canal : le même des deux côtés.
    // Rien n'arrive, l'entrée est fermée ou s'en va : du silence, sans claquer.
    void lire(double* gauche, double* droite, int n) noexcept [[clang::nonblocking]];
    // D'un son qui entre au même son qui sort, en trames de la sortie, les deux cartes comprises ; 0 : rien n'est ouvert. Le
    // retard propre du moteur (Atelier::retard) n'y est pas : il s'y ajoute. De tout fil ; il peut changer quand une entrée ou
    // une sortie s'ouvre, et s'allonger d'un tampon si l'un d'eux arrive en retard.
    int retard() const noexcept [[clang::nonblocking]];
    // Sa part à l'entrée : de la carte où le son entre à la trame du moteur qui le lit. C'est ce dont une note envoyée à une machine
    // doit partir en avance, quoi que dise la carte de sortie (lien/moteur_machine.cpp).
    int retard_d_entree() const noexcept [[clang::nonblocking]];
    bool ouverte() const noexcept [[clang::nonblocking]];

    // ---- Le fil de l'entrée.
    // n trames, l'une toutes les « saut » valeurs ; un seul canal : « droite » est « gauche ». « heure » : celle où la première
    // est entrée dans la carte, en tops de l'horloge de Mach. « arrive » : celle où ce tampon arrive ici (0 : maintenant) ; un essai
    // donne la sienne.
    void recevoir(const float* gauche, const float* droite, std::size_t saut, std::size_t n, std::uint64_t heure, std::uint64_t arrive = 0) noexcept
        [[clang::nonblocking]];

    // ---- Le moteur.
    // Le fil du son de la sortie : la carte demande n trames, à cette heure. Avant les lectures de cet appel. « sort » : l'heure où
    // la première sortira, si la carte le dit (Rappel::sortira) : elle ne tremble pas, celle d'un réveil si.
    void demande(std::uint64_t heure, std::size_t n, std::uint64_t sort = 0) noexcept [[clang::nonblocking]];
    // Le fil des ordres. Une entrée va tourner : prend sa mémoire (ruban.h). Elle s'est fermée : la rend, quand plus personne n'y lit.
    void ouvrir(const EntreeOuverte& entree);
    void fermer();
    // Une sortie s'ouvre : aucun fil du son ne tourne.
    void sortie(const Ouverte& sortie);
    // Le son gardé, à relire ; nul : fermée.
    const Ruban* ruban() const noexcept;
    const EntreeOuverte& entree() const noexcept;
    // La crête de chaque côté depuis la dernière fois.
    std::array<float, 2> prendre_la_crete() noexcept;
    // Les fois où la lecture en direct a manqué de son : l'entrée a hoqueté.
    std::uint32_t manques() const noexcept;

private:
    struct Dedans;
    std::unique_ptr<Dedans> d_;
};

class Entree {
public:
    virtual ~Entree() = default;

    // Sans en ouvrir aucune : aucune permission n'est demandée.
    virtual std::vector<DescriptionEntree> lister() = 0;
    // L'id de celle que prendrait ouvrir("") ; vide : aucune.
    virtual std::string celle_du_systeme() = 0;
    // Choisit l'entrée (vide : celle du système) et la règle, sans la faire tourner. « pourquoi » : pour le journal, en anglais.
    virtual RefusEntree ouvrir(const std::string& id, EntreeOuverte& ouverte, std::string& pourquoi) = 0;
    // La fait tourner : « arrivee » reçoit, de son fil, jusqu'à fermer().
    virtual RefusEntree demarrer(Arrivee& arrivee, std::string& pourquoi) = 0;
    // Au retour, plus rien n'est reçu.
    virtual void fermer() = 0;

    enum class Change : std::uint8_t {
        rien,
        liste,          // une entrée branchée ou débranchée : la liste a changé
        a_rouvrir,      // la nôtre a changé de fréquence, ou n'est plus celle du système
        partie          // la nôtre est débranchée, ou le système l'a reprise
    };
    virtual Change changement() = 0;
};

// Le micro de l'appareil ; ou, avec la sortie muette (--sans-son : tous les essais), un câble qui ramène ce qu'elle joue.
std::unique_ptr<Entree> creer_entree(bool avec_son, Sortie& sortie);

}  // namespace atelier::materiel
