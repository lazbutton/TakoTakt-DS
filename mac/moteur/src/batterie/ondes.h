// TakoTakt Atelier : l'onde d'une frappe d'un fût, pour l'œil (S303). Hors du fil du son.
//
//   onde_du_fut(demande)   ce que répond fut_onde : la frappe rendue seule (rendre_seul), réduite en colonnes
//   Ondes                  les demandes de l'app, calculées dans un fil à elles, à basse priorité
//
// Rien ici ne lit le morceau qui joue : les réglages sont dans la demande.
#pragma once

#include <condition_variable>
#include <cstddef>
#include <cstdint>
#include <deque>
#include <memory>
#include <mutex>
#include <thread>
#include <vector>

#include "batterie/echantillon.h"
#include "protocole_gen.h"

namespace atelier::batterie {

inline constexpr int COLONNES_MAX = 2048;
// Ce qu'une onde peut couvrir : le plus long déclin et sa queue.
inline constexpr double ONDE_MAX_S = 12;

// Une demande impossible (un fût qui n'existe pas, un réglage inconnu) se ramène dans ses bornes : elle a sa réponse.
// « echantillon » : le sample du fût, si ses réglages en allument un.
msg::FutOnde onde_du_fut(const msg::FutOndeLire& demande, const Echantillon* echantillon = nullptr);

class Ondes {
public:
    Ondes() = default;
    ~Ondes();
    Ondes(const Ondes&) = delete;
    Ondes& operator=(const Ondes&) = delete;

    // Remplace celle qui attend encore sous la même clé, à sa place dans la file. Le premier appel lance le fil.
    void demander(msg::FutOndeLire demande, std::shared_ptr<const Echantillon> echantillon = nullptr);
    // Celles qui sont prêtes, dans l'ordre où elles l'ont été.
    std::vector<msg::FutOnde> prendre();
    // Se lit quand il y en a (−1 tant qu'on n'a rien demandé).
    int reveil() const noexcept { return tuyau_[0]; }

    // Pour les essais : combien ont été calculées, et combien remplacées avant de l'être.
    std::size_t calculees() const;
    std::size_t remplacees() const;

private:
    struct Demande {
        msg::FutOndeLire quoi;
        std::shared_ptr<const Echantillon> echantillon;
    };
    void tourner();

    mutable std::mutex verrou_;
    std::condition_variable a_faire_;
    std::deque<Demande> attendent_;
    std::vector<msg::FutOnde> pretes_;
    std::size_t calculees_ = 0, remplacees_ = 0;
    bool fini_ = false;
    int tuyau_[2] = {-1, -1};
    std::thread fil_;
};

}  // namespace atelier::batterie
