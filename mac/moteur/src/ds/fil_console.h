// TakoTakt Atelier : le fil qui fait jouer la console DS.
//
// Il est seul à toucher la console. Il la rend un peu d'avance, l'amène à la fréquence de la carte et
// remplit l'anneau, que vide le rappel de la carte. Les ordres (lire, arrêter, charger…) lui viennent
// par une file et se font entre deux blocs. Le rappel, lui, ne touche que l'anneau.
//
// Ce que montre l'app doit être ce qu'on entend, pas ce qui vient d'être calculé : toutes les dix
// millisecondes de son, le fil note où il en est (Instantane), avec la trame de l'anneau où ce moment
// tombe ; « entendus » ne rend que ceux dont la trame est sortie de la carte.
//
// Qui mène la console : elle-même (charger), avec son propre séquenceur, ou le séquenceur Atelier
// (charger_menee). Celui-ci joue dans le fil du son, à la trame qui sort ; la console, elle, calcule
// d'avance. Ce qu'il lui fait jouer sort donc « retard() » trames plus tard, toujours les mêmes.
#pragma once

#include <array>
#include <atomic>
#include <condition_variable>
#include <cstddef>
#include <cstdint>
#include <deque>
#include <functional>
#include <future>
#include <memory>
#include <mutex>
#include <thread>
#include <utility>
#include <vector>

#include "ds/console.h"
#include "ds/niveaux.h"
#include "ds/partition.h"
#include "ds/reechantillonneur.h"
#include "materiel/anneau.h"
#include "materiel/rappel.h"

namespace atelier::ds {

struct Instantane {
    std::uint64_t trame = 0;        // celle de l'anneau où finit ce moment
    std::uint32_t projet = 0;       // le rang du projet qui jouait (FilConsole::projets)
    Place place;
    VoixPrises voix;
    Mesures mesures;                // depuis l'instantané d'avant
    bool repos = true;              // plus rien ne sonne
    double calcul_s = 0;            // le temps de calcul pris…
    double son_s = 0;               // … pour cette durée de son
};

class FilConsole {
public:
    FilConsole();
    ~FilConsole();
    FilConsole(const FilConsole&) = delete;
    FilConsole& operator=(const FilConsole&) = delete;

    // La sortie est à cette fréquence et demande des blocs de cette taille : le fil remplit l'anneau
    // pour elle. À appeler quand aucun rappel ne tourne. « temps_reel » : la priorité du son.
    void ouvrir(double frequence, std::uint32_t bloc, bool temps_reel);
    // Plus de sortie : le fil dort. La console garde où elle en est.
    void fermer();

    // Un ordre à la console, fait entre deux blocs, dans l'ordre où ils viennent.
    void faire(std::function<void(ConsoleDS&)> ordre);
    // Le même, en attendant sa réponse.
    template <typename F>
    auto demander(F f) -> std::invoke_result_t<F, ConsoleDS&> {
        using R = std::invoke_result_t<F, ConsoleDS&>;
        auto promesse = std::make_shared<std::promise<R>>();
        std::future<R> reponse = promesse->get_future();
        faire([promesse, f = std::move(f)](ConsoleDS& c) { promesse->set_value(f(c)); });
        return reponse.get();
    }
    // Charge un projet : le son d'avant s'éteint d'abord, en quelques millisecondes. Faux : illisible.
    // « sons » : les sons du Lab qu'il nomme.
    bool charger(std::vector<std::uint8_t> sds, SonsDuLab sons = {}) { return charger(std::move(sds), std::move(sons), false, 0); }
    // Le même, joué par le séquenceur Atelier : elle ne prend que les événements de ce rang de projet.
    bool charger_menee(std::vector<std::uint8_t> sds, SonsDuLab sons, std::uint32_t projet) { return charger(std::move(sds), std::move(sons), true, projet); }

    // Prête la console à un autre fil, le temps d'un export du même programme (embarque/export_ici.h) : elle n'a qu'un état, et
    // une seconde l'arrêterait. La sortie est fermée ; ce que jouait la console est mis de côté. Tout ordre donné entre-temps
    // se fait au retour : « demander » attendrait donc jusque-là.
    ConsoleDS& preter();
    // Elle est revenue, comme elle était, à l'arrêt. À appeler avant de défaire le fil.
    void reprendre() { rendue_.set_value(); }

    // Le nombre de projets chargés. Un instantané d'un rang plus petit est encore du projet d'avant.
    std::uint32_t projets() const { return projets_.load(std::memory_order_acquire); }

    materiel::Rappel& rappel() { return rappel_; }
    // Les instantanés entendus depuis la dernière fois, du plus ancien au plus récent ; « retard » : les
    // trames entre le rappel et l'oreille. Pour un seul fil, toujours le même.
    std::vector<Instantane> entendus(std::uint32_t retard);
    // Les trames d'avance que vise l'anneau.
    std::size_t avance() const { return avance_.load(std::memory_order_relaxed); }
    // La trame de l'anneau où commence le premier bloc de la console, depuis la dernière ouverture ou le
    // dernier chargement (pour les essais, quand le fil est au repos).
    std::uint64_t base() { return demander([this](ConsoleDS&) { return partition_.depart(); }); }
    // Le son de chaque piste, pour l'écran.
    PriseDS& prise() { return niveaux_.prise(); }
    // Celles qui attendent dans l'anneau.
    std::size_t attente() const { return anneau_.attente(); }
    // De l'événement, à la trame où il tombe, à son premier échantillon dans l'anneau, en trames. Fixe tant
    // que la sortie est ouverte. (Le moteur Atelier, lui, a le sien : Atelier::retard.)
    std::uint32_t retard() const noexcept [[clang::nonblocking]] { return retard_.load(std::memory_order_relaxed); }

    // ---- Le fil du son, quand la console est menée.
    // La trame de l'anneau qui sort après celles déjà lues.
    std::uint64_t lues() const noexcept [[clang::nonblocking]] { return anneau_.lues(); }
    // Un événement qui tombe à cette trame de l'anneau ; faux : la file est pleine.
    bool programmer(std::uint64_t trame, std::uint32_t projet, const Evenement& e) noexcept [[clang::nonblocking]] {
        return partition_.ajouter(trame + retard(), projet, e);
    }
    // Tout ce qui tombe avant cette trame est programmé.
    void connue_jusqu_a(std::uint64_t trame) noexcept [[clang::nonblocking]] { partition_.connue_jusqu_a(trame + retard()); }

private:
    bool charger(std::vector<std::uint8_t> sds, SonsDuLab sons, bool menee, std::uint32_t projet);
    void tourner();
    bool produire();
    void rendre_un_bloc();
    void noter();
    void eteindre();
    void priorite(bool temps_reel);

    // Au fil de la console.
    ConsoleDS console_;
    NiveauxDS niveaux_;
    std::unique_ptr<Reechantillonneur> reech_;
    std::vector<double> gauche_, droite_;
    Instantane courant_;
    double fondu_ = 1, pente_ = 0;      // pour éteindre le son d'avant un chargement
    bool ouvert_ = false;
    bool menee_ = false;
    Partition partition_;

    materiel::Anneau anneau_;
    materiel::Rappel rappel_;
    std::atomic<std::size_t> avance_{0};
    std::atomic<std::uint32_t> retard_{0};
    std::atomic<std::uint32_t> projets_{0};

    // Les instantanés, du fil de la console à celui de la prise : un écrit, l'autre lit, aucun n'attend.
    static constexpr std::size_t INSTANTANES = 512;
    std::array<Instantane, INSTANTANES> instantanes_;
    std::atomic<std::uint64_t> notes_{0}, vus_{0};

    std::mutex verrou_;
    std::condition_variable reveil_;
    std::deque<std::function<void(ConsoleDS&)>> ordres_;
    std::promise<void> rendue_;
    bool fini_ = false;
    std::thread fil_;
};

}  // namespace atelier::ds
