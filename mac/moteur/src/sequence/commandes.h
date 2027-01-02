// TakoTakt Atelier : ce qu'un autre fil demande au séquenceur, sans qu'aucun n'attende l'autre.
//
// Un seul fil envoie (celui des messages), un seul applique (celui du son, au début d'un bloc). Un
// envoi se prend en entier ou pas du tout : des réglages changés ensemble le sont au même bloc. Un
// morceau entier se construit à côté, passe par la même file, donc à sa place parmi les réglages, et
// celui d'avant revient par rendu() pour être libéré hors du fil du son.
#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <span>
#include <vector>

#include "sequence/sequenceur.h"

namespace atelier::sequence {

struct Commande {
    enum class Quoi : std::uint8_t {
        regler,         // tranche, rang, id, valeur
        verrouiller,    // tranche, pas, rang et id (le réglage visé), valeur
        deverrouiller,
        lire,           // rang : la mesure
        arreter,
        scene,          // rang : la scène
        section,        // de même, à la prochaine barre (Sequenceur::lancer_section)
        basculer,       // rang : la cible, au premier temps de la mesure
        seule,          // rang : la cible ; valeur : 1 ou 0
        charger,        // morceau
        lire_deroule,   // rang : la scène ; pas : la mesure dans la scène
        lire_section,   // rang : la scène ; pas : la mesure du morceau où elle commence
        deplacer_scene, // rang : la scène ; pas : sa place ; id : combien le morceau en a après
        doser,          // rang : le geste du live (reg::geste::…) ; valeur : sa dose
        viser,          // rang : de même ; pas : les pistes qu'il prend, un bit chacune
        rouler,         // tranche ; rang : le fût ; pas : 1 à 4, 0 : lâché ; valeur : la vélocité
        tenir,          // rang : 0, 1 ou 2 (Sequenceur::tenir)
        variation,      // tranche ; rang : 0 à 7, au-delà : ce que dit sa scène
        une_case,       // tranche ; rang : 0 à 7, une lettre ; 8 : rien ; au-delà : ce que dit sa scène
        retenir,        // pas : la scène ; tranche, rang et id (le réglage retenu), valeur
        oublier,
        redire,         // ce que retient la scène qui joue : les tranches sont neuves
        imprimer,       // tranche ; rang : la variation ; valeur : 1, elle a sa boucle ; 0 : plus
        metronome,      // rang : 1, il bat pendant la lecture ; pas : 1, il compte une mesure avant ; valeur : sa force
    };
    Quoi quoi = Quoi::arreter;
    std::uint8_t tranche = 0;
    std::uint16_t pas = 0, rang = 0, id = 0;
    double valeur = 0;
    Morceau* morceau = nullptr;
};

class Commandes {
public:
    // « place » : une puissance de 2. Un projet entier passe par charger, pas par des milliers de
    // réglages.
    explicit Commandes(std::size_t place = 16384);
    // Les deux fils arrêtés : les morceaux qui attendaient encore sont libérés.
    ~Commandes();
    Commandes(const Commandes&) = delete;
    Commandes& operator=(const Commandes&) = delete;

    // Le fil qui envoie. Faux : pas assez de place, rien n'est parti ; à redemander un bloc plus tard.
    bool envoyer(std::span<const Commande> c);
    bool envoyer(const Commande& c) { return envoyer(std::span(&c, 1)); }
    // Le morceau passe au séquenceur s'il part (rend vrai) ; sinon il reste ici.
    bool charger(std::unique_ptr<Morceau>& m);
    // Un morceau que le séquenceur ne lit plus, ou rien.
    std::unique_ptr<Morceau> rendu();

    // Le fil du son, avant avancer(). Des morceaux que personne ne reprend font attendre la suite.
    void appliquer(Sequenceur& s) noexcept [[clang::nonblocking]] { appliquer(s, envoyees()); }
    // Le même, sans aller plus loin que ce compte de commandes : celles venues depuis attendent.
    void appliquer(Sequenceur& s, std::uint64_t jusqu_a) noexcept [[clang::nonblocking]];
    std::uint64_t envoyees() const noexcept [[clang::nonblocking]] { return ecrites_.load(std::memory_order_acquire); }
    std::uint64_t faites() const noexcept [[clang::nonblocking]] { return lues_.load(std::memory_order_acquire); }
    // Les morceaux que le séquenceur a pris depuis le début : le rang de celui qu'il joue.
    std::uint32_t charges() const noexcept [[clang::nonblocking]] { return charges_; }

private:
    static constexpr std::size_t RENDUS = 16;
    std::vector<Commande> file_;
    std::array<Morceau*, RENDUS> rendus_{};
    std::uint32_t charges_ = 0;     // au fil du son seul
    // Chacun sur sa ligne de cache : les deux fils ne se gênent pas.
    alignas(128) std::atomic<std::uint64_t> ecrites_{0};
    alignas(128) std::atomic<std::uint64_t> lues_{0};
    alignas(128) std::atomic<std::uint64_t> rendus_ecrits_{0};
    alignas(128) std::atomic<std::uint64_t> rendus_lus_{0};
};

}  // namespace atelier::sequence
