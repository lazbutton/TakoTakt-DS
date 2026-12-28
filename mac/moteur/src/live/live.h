// TakoTakt Atelier : les effets du live (S63). Douze gestes sur tout ce qui sort, chacun une dose de 0 à 1 : quatre qu'on
// dose (Filtre, Écho, Réverbe, Distorsion), huit qu'on tient (Break, Roulement, Gel, Hachoir, Bits, Flanger, Grains,
// Infini). Break et Roulement sont au séquenceur (jeu.h) ; les dix autres sont ici, un étage du général : après son fader,
// devant le coupe-continu et le limiteur. Le son de la console DS y passe aussi.
//
// Rien n'est au projet : ni enregistré, ni annulé, ni exporté (l'export n'a pas cet étage). Au repos l'étage ne touche à
// rien : le son sort au bit près, sans retard. Un geste réveille son effet, le rendre l'endort.
//
//   le son → Gel → Grains → Bits → Distorsion → Flanger → Filtre → Hachoir → + Écho → + Infini → + Réverbe
//
// Ce qui remplace le son d'abord, puis ce qui le colore, puis ce qui le hache, puis ce qui résonne : le Hachoir laisse
// ainsi des trous que l'Écho remplit. Les effets sont ceux de effets/, des exemplaires à lui, chacun mené par sa seule
// dose. Les sept premiers sont insérés : un emplacement (effets/chaine.h) les pose et les retire sans clic. Les trois
// derniers s'ajoutent : le son direct ne bouge pas, et leur queue finit d'elle-même quand le geste est rendu.
#pragma once

#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <memory>

#include "effets/chaine.h"
#include "effets/couleur/filtres.h"
#include "live/jeu.h"
#include "live/souvenir.h"
#include "live/valeurs.h"
#include "noyau/modules.h"
#include "voix/modulation/courbe.h"

namespace atelier::live {

class Live {
public:
    Live();
    // La carte a changé de fréquence : tout repart de rien, les doses restent.
    void preparer(const Contexte& ctx);

    // Le fil des ordres : la dose d'un geste (reg::geste::…). Celles du séquenceur ne changent rien ici.
    void doser(std::uint8_t geste, double dose) noexcept {
        if (geste < reg::geste::NOMBRE) voulues_[geste].store(std::isfinite(dose) ? std::clamp(dose, 0.0, 1.0) : 0.0, std::memory_order_relaxed);
    }

    // ---- Le fil du son.
    // Au début d'un tour. « retard » : de combien de trames le son qui arrive ici suit la place du morceau.
    void tour(int retard) noexcept [[clang::nonblocking]];
    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    // Rien n'y sonne ni n'y sonnera de soi-même : un geste tenu sur du silence n'empêche pas la carte de se fermer.
    bool au_repos() const noexcept [[clang::nonblocking]] { return !eveille_ || calme_ > calme_au_plus_; }
    // Depuis ce tour, un geste y change quelque chose, ou finit de sonner.
    bool sonne() const noexcept [[clang::nonblocking]] { return eveille_; }
    // Un échantillon qui n'est pas du son (noyau/garde.h) y est né : tout se vide, et chaque geste tenu reprend. (Un autre
    // projet, lui, n'y change rien : ce qui tourne ou dure passe de l'un à l'autre.)
    void assainir() noexcept [[clang::nonblocking]];

private:
    static constexpr std::size_t GESTES = reg::geste::NOMBRE;

    struct Insere {
        Insere(std::uint8_t geste_, std::uint8_t sorte_);
        std::uint8_t geste, sorte;
        std::unique_ptr<Effet> effet;
        Souvenir* souvenir = nullptr;           // le même que « effet », s'il lui faut ce qui vient de passer
        std::unique_ptr<effets::Emplacement> place;
        Valeurs valeurs;
        modulation::Lisseur dose;
        double vue = -1, tempo_vu = 0;          // les réglages sont ceux de cette dose et de ce tempo…
        int a_plat = 0;                         // … une fois encore posés tant de lots
        AFond a_fond;
        bool tenu = false;
    };
    // Ce qui s'ajoute au son : un écho, une réverbe.
    struct Envoi {
        explicit Envoi(std::uint8_t sorte);
        std::unique_ptr<Effet> effet;
        Valeurs valeurs;
        modulation::Lisseur dose;
        bool dort = true;
        int calme = 0;
    };

    void inserer(Insere& x, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    void regler(Insere& x, double dose, double tempo, int n, bool saut) noexcept [[clang::nonblocking]];
    void envoyer(Envoi& e, double vise, double fort, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    void boucler(double vise, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    void compter_le_calme(Envoi& e, bool nourri, const double* g, const double* d, int n) noexcept [[clang::nonblocking]];

    std::array<std::atomic<double>, GESTES> voulues_{};
    std::array<double, GESTES> vises_{};

    std::array<Insere, 7> inseres_;
    Envoi echo_, reverbe_, infini_;

    // Infini : ce qui entre dans sa boucle s'ouvre avec le geste, le temps d'un tour ; puis elle tourne à 100 %.
    double ouverte_ = 0, pas_ouverte_ = 0, reste_ = 0;
    modulation::Lisseur retour_, direct_;
    effets::couleur::Coupe graves_;
    bool infini_tenu_ = false;

    double frequence_ = 48000, part_ = 1;
    int retard_ = 0, calme_ = 0, calme_au_plus_ = 0;
    bool eveille_ = false;
};

}  // namespace atelier::live
