// TakoTakt Atelier : ce que le séquenceur Atelier fait jouer à la console DS.
//
// Le séquenceur date ses événements à la trame de la carte, dans le fil du son ; la console rend des blocs
// de 32 trames à sa propre fréquence, d'avance, dans le sien. Entre les deux, une file sans attente, et
// deux comptes : jusqu'où tout est décidé (la console ne rend pas un bloc avant), et la trame de la carte
// où tombe le début de son premier bloc. La trame de la DS s'en déduit exactement, sans rien accumuler.
#pragma once

#include <atomic>
#include <cstdint>

#include "ds/console.h"
#include "noyau/evenement.h"
#include "noyau/outils.h"

namespace atelier::ds {

class Partition {
public:
    // ---- Le fil du son.
    // Un événement à cette trame ; ils viennent dans l'ordre. Faux : la file est pleine, il est perdu.
    bool ajouter(std::uint64_t trame, std::uint32_t projet, const Evenement& e) noexcept [[clang::nonblocking]] {
        return file_.pousser({trame, projet, e});
    }
    void connue_jusqu_a(std::uint64_t trame) noexcept [[clang::nonblocking]] { connue_.store(trame, std::memory_order_release); }

    // ---- Le fil de la console.
    // La console repart du silence : son prochain bloc commence à cette trame.
    void repartir(double frequence, std::uint64_t trame);
    std::uint64_t depart() const { return depart_; }
    // Seuls les événements de ce projet se jouent : ceux d'un autre, décidés avant qu'il parte, s'oublient.
    void projet(std::uint32_t rang) { projet_ = rang; }
    // Tout ce qui tombe dans le bloc suivant est connu.
    bool prete() const;
    // Fait jouer ce qui tombe dans le bloc suivant (ou aurait dû l'être avant) : à appeler juste avant de le
    // rendre, une fois par bloc.
    void jouer_bloc(ConsoleDS& c);

private:
    struct AJouer {
        std::uint64_t trame = 0;
        std::uint32_t projet = 0;
        Evenement evenement;
    };
    // Où il tombe, en trames de la DS depuis son premier bloc : l'instant qui dit son bloc, et sa trame.
    struct Quand {
        double instant = 0;
        std::int64_t trame = 0;
    };
    Quand quand(const AJouer& a) const;

    File<AJouer> file_{4096};
    std::atomic<std::uint64_t> connue_{0};
    // Au fil de la console.
    AJouer suivant_;
    bool a_un_suivant_ = false;
    std::uint32_t projet_ = 0;
    double rapport_ = FREQUENCE_DS / 48000;     // trames de la DS par trame de la carte
    std::uint64_t depart_ = 0;
    std::int64_t bloc_ = 0;                     // la première trame du bloc suivant
};

}  // namespace atelier::ds
