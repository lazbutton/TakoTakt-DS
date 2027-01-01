// TakoTakt Atelier : ce que fait le fil du son de la carte. Il vide l'anneau dans les tampons de la
// carte, et rien d'autre : ni allocation, ni verrou, ni appel système, ni journal.
//
// La même classe sert la carte (sortie_coreaudio), la sortie muette et les essais : sa logique
// s'essaie sans carte.
#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>

#include "materiel/anneau.h"
#include "materiel/chrono.h"

namespace atelier::materiel {

// Où écrire un côté : une valeur toutes les « saut », et nulle part si « ou » est vide. Les deux côtés
// au même endroit (une carte mono) : leur moyenne.
struct Voie {
    float* ou = nullptr;
    std::size_t saut = 1;
};

// Ce qui passe sur le son de l'anneau avant qu'il parte à la carte : le moteur Atelier, qui y mêle ses
// pistes. Appelé dans le fil du son, par lots de 256 trames au plus.
class Apport {
public:
    virtual ~Apport() = default;
    // Avant les lots d'un appel de la carte : elle demande n trames, à cette heure (en tops de l'horloge de Mach).
    virtual void demande(std::uint64_t, std::size_t) noexcept [[clang::nonblocking]] {}
    // n trames entrelacées (gauche, droite), à traiter sur place.
    virtual void ajouter(double* entrelace, std::size_t n) noexcept [[clang::nonblocking]] = 0;
};

class Rappel {
public:
    explicit Rappel(Anneau& anneau) : anneau_(anneau) {}

    // L'apport (nul : aucun). À poser quand aucun rappel ne tourne.
    void apport(Apport* a) noexcept { apport_ = a; }

    // Le fil du son : n trames, de l'anneau à la carte. L'anneau vide avant l'heure, le son s'éteint en
    // deux millisecondes au lieu de claquer, et revient de même ; ce que l'apport y ajoute continue.
    // « heure » : celle de l'appel (0 : maintenant) ; un essai donne la sienne.
    void remplir(Voie gauche, Voie droite, std::size_t n, std::uint64_t heure = 0) noexcept [[clang::nonblocking]];
    // Le fil du son, avant chaque remplir, si la carte le dit : l'heure où la première trame de cet appel en sortira. Plus juste
    // que celle de l'appel, qui est celle d'un réveil. 0 : elle ne le dit pas.
    void sortira(std::uint64_t heure) noexcept [[clang::nonblocking]] { sortira_ = heure; }
    std::uint64_t sortira() const noexcept [[clang::nonblocking]] { return sortira_; }

    // Les autres fils. Couper : le son descend à zéro, puis l'anneau se vide en silence (avant de
    // fermer une sortie).
    void couper(bool coupe) noexcept { coupe_.store(coupe, std::memory_order_release); }
    bool eteint() const noexcept { return eteint_.load(std::memory_order_acquire); }
    // Les fois où l'anneau n'avait pas ce qu'il fallait, depuis le début.
    std::uint32_t decrochages() const noexcept { return decrochages_.load(std::memory_order_relaxed); }
    // La carte dit qu'elle a manqué un tour (kAudioDeviceProcessorOverload).
    void compter_decrochage() noexcept { decrochages_.fetch_add(1, std::memory_order_relaxed); }
    // Les appels du fil du son : il tourne, tant qu'ils montent.
    std::uint64_t appels() const noexcept { return appels_.load(std::memory_order_relaxed); }
    // Tout se calcule, et rien ne s'entend : ce qui part à la carte est mis à zéro au dernier moment. Pour les essais dans le
    // simulateur d'un iPhone, qui joue sur les haut-parleurs du Mac (embarque/atelier_embarque.h).
    void a_zero(bool oui) noexcept { a_zero_.store(oui, std::memory_order_relaxed); }
    // Chronomètre chaque appel (nul : aucun), pour le banc d'un téléphone.
    void chronometrer(Chrono* c) noexcept { chrono_.store(c, std::memory_order_release); }
    // Une nouvelle sortie s'ouvre : l'anneau s'y remplit avant qu'un manque compte.
    void repartir() noexcept;

    static constexpr double PENTE = 1.0 / 96;       // par trame : 2 ms à 48 kHz

private:
    Anneau& anneau_;
    std::atomic<bool> coupe_{false}, eteint_{false}, a_zero_{false};
    std::atomic<std::uint32_t> decrochages_{0};
    std::atomic<std::uint64_t> appels_{0};
    // Au fil du son seul (à repartir() quand il ne tourne pas).
    bool amorce_ = false;       // l'anneau a donné du son depuis repartir()
    bool manque_ = false;
    double gain_ = 1;           // celui de l'anneau : il descend quand l'anneau manque
    double gain_sortie_ = 1;    // celui de tout : il descend quand on coupe
    Apport* apport_ = nullptr;
    std::atomic<Chrono*> chrono_{nullptr};
    double derniere_[2] = {0, 0};
    std::uint64_t sortira_ = 0;
};

}  // namespace atelier::materiel
