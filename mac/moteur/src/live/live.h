// TakoTakt Atelier : les effets du live (S63). Douze gestes sur tout ce qui sort, chacun une dose de 0 à 1 : quatre qu'on
// dose (Filtre, Écho, Réverbe, Distorsion), huit qu'on tient (Break, Roulement, Gel, Hachoir, Bits, Flanger, Grains,
// Infini). Break et Roulement sont au séquenceur (jeu.h) ; les dix autres sont ici, un étage du général : après son fader,
// devant le coupe-continu et le limiteur. Le son de la console DS y passe aussi.
//
// Un geste a deux axes de plus que sa dose (S513) : ce que fait le doigt en travers, et ce qu'il fait en hauteur. De −1 à
// 1 ; à 0, au repos, il est celui que sa dose seule dit. Les quatre qui en ont : Filtre (le côté, la résonance), Écho (le
// temps, les répétitions), Bits (la fréquence, la finesse), Réverbe (la durée, la quantité).
//
// Un geste prend tout ce qui sort, ou seulement les pistes qu'on vise. Celles-là quittent le mélange après leur fader, à
// l'entrée du général, passent par lui, et y reviennent : un second étage, le même, qui ne se construit que la première
// fois qu'on vise. Les autres pistes ne bougent pas d'un octet, ni ce que toutes envoient aux retours.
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
    // « pistes » : celui des pistes visées ; sinon celui du général.
    explicit Live(bool pistes = false);
    // La carte a changé de fréquence : tout repart de rien, les doses restent.
    void preparer(const Contexte& ctx);

    // Le fil des ordres : la dose d'un geste (reg::geste::…). Celles du séquenceur ne changent rien ici.
    void doser(std::uint8_t geste, double dose) noexcept {
        if (geste < reg::geste::NOMBRE) voulues_[geste].store(std::isfinite(dose) ? std::clamp(dose, 0.0, 1.0) : 0.0, std::memory_order_relaxed);
    }

    // Un axe d'un geste : 0, en travers ; 1, en hauteur. De −1 à 1, 0 au repos.
    void incliner(std::uint8_t geste, std::uint8_t axe, double valeur) noexcept {
        if (geste < reg::geste::NOMBRE && axe < AXES) inclines_[geste][axe].store(std::isfinite(valeur) ? std::clamp(valeur, -1.0, 1.0) : 0.0, std::memory_order_relaxed);
    }
    static constexpr bool a_des_axes(std::uint8_t geste) noexcept {
        return geste == reg::geste::filtre || geste == reg::geste::echo || geste == reg::geste::bits || geste == reg::geste::reverbe;
    }
    // Celui des pistes : lesquelles prend ce geste, un bit chacune (rang_de_piste).
    void viser(std::uint8_t geste, std::uint8_t pistes) noexcept {
        if (geste < reg::geste::NOMBRE) voulus_[geste].store(pistes, std::memory_order_relaxed);
    }

    // ---- Le fil du son.
    // Au début d'un tour. « retard » : de combien de trames le son qui arrive ici suit la place du morceau.
    void tour(int retard) noexcept [[clang::nonblocking]];
    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    // Celui des pistes. Après tour() : celles qui passent par ici, et ne vont donc plus droit au général. Puis, lot par lot,
    // même si aucune n'y passe (deux gestes ont besoin de ce qui vient de passer) : leur son, tel que leur fader le rend ; ce
    // que les gestes en font s'ajoute à « gauche » et « droite ».
    std::uint8_t prises() const noexcept [[clang::nonblocking]] { return prises_; }
    struct Cotes {
        const double* gauche = nullptr;
        const double* droite = nullptr;
    };
    void traiter_les_pistes(const Lot& lot, const Cotes* pistes, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    // Rien n'y sonne ni n'y sonnera de soi-même : un geste tenu sur du silence n'empêche pas la carte de se fermer.
    bool au_repos() const noexcept [[clang::nonblocking]] { return !eveille_ || calme_ > calme_au_plus_; }
    // Depuis ce tour, un geste y change quelque chose, ou finit de sonner.
    bool sonne() const noexcept [[clang::nonblocking]] { return eveille_; }
    // Un échantillon qui n'est pas du son (noyau/garde.h) y est né : tout se vide, et chaque geste tenu reprend. (Un autre
    // projet, lui, n'y change rien : ce qui tourne ou dure passe de l'un à l'autre.)
    void assainir() noexcept [[clang::nonblocking]];

private:
    static constexpr std::size_t GESTES = reg::geste::NOMBRE, AXES = 2;
    static constexpr int INSERES = 8, ETAGES = INSERES + 3;     // dans l'ordre du son : les insérés, l'Écho, l'Infini, la Réverbe
    // Ce qu'un geste a de son doigt : ses deux axes, adoucis comme sa dose.
    struct Doigt {
        modulation::Lisseur l[AXES];
        double v[AXES] = {0, 0};
        void poser(const double* vise) noexcept [[clang::nonblocking]] {
            for (std::size_t a = 0; a < AXES; a++) l[a].poser(v[a] = vise[a]);
        }
        // Une trame de plus. Vrai : il a bougé.
        bool suivre(const double* vise, double part) noexcept [[clang::nonblocking]] {
            bool bouge = false;
            for (std::size_t a = 0; a < AXES; a++) {
                const double avant = v[a];
                v[a] = l[a].passer(vise[a], part);
                bouge = bouge || v[a] != avant;
            }
            return bouge;
        }
    };

    struct Insere {
        // « cote » : ce geste a deux effets, un de chaque côté de son axe en travers ; −1 : tant qu'il n'est pas au-dessus de
        // 0 ; 1 : au-dessus. 0 : il n'en a qu'un.
        Insere(std::uint8_t geste_, std::uint8_t sorte_, int cote_ = 0);
        std::uint8_t geste, sorte;
        int cote = 0;
        std::unique_ptr<Effet> effet;
        Souvenir* souvenir = nullptr;           // le même que « effet », s'il lui faut ce qui vient de passer
        std::unique_ptr<effets::Emplacement> place;
        Valeurs valeurs;
        modulation::Lisseur dose;
        Doigt doigt;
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
        Doigt doigt;
        int a_plat = 0;
        bool dort = true;
        int calme = 0;
    };

    void inserer(Insere& x, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    // Ce que vise la dose de cet effet : celle de son geste, s'il est de ce côté-ci.
    double visee(const Insere& x) const noexcept [[clang::nonblocking]] {
        return x.cote == 0 || (axes_[x.geste][0] > 0) == (x.cote > 0) ? vises_[x.geste] : 0;
    }
    void regler(Insere& x, double dose, double tempo, int n, bool saut) noexcept [[clang::nonblocking]];
    void envoyer(Envoi& e, std::uint8_t geste, double fort, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    void regler(Envoi& e, std::uint8_t geste, int n) noexcept [[clang::nonblocking]];
    void boucler(double vise, const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]];
    void compter_le_calme(Envoi& e, bool nourri, const double* g, const double* d, int n) noexcept [[clang::nonblocking]];

    // Celui des pistes : ce que fait chaque étage, et de qui.
    std::uint8_t geste_de(int etage) const noexcept [[clang::nonblocking]] {
        return etage < INSERES ? inseres_[static_cast<std::size_t>(etage)].geste : (etage == INSERES ? reg::geste::echo : (etage == INSERES + 1 ? reg::geste::infini : reg::geste::reverbe));
    }
    bool vit(int etage) const noexcept [[clang::nonblocking]];
    bool situer_les_pistes() noexcept [[clang::nonblocking]];
    void ecouter_les_pistes(const Cotes* pistes, int n) noexcept [[clang::nonblocking]];
    void juger_du_calme(double crete, int n) noexcept [[clang::nonblocking]];

    std::array<std::atomic<double>, GESTES> voulues_{};
    std::array<double, GESTES> vises_{};
    std::array<std::array<std::atomic<double>, AXES>, GESTES> inclines_{};
    double axes_[GESTES][AXES] = {};

    std::array<Insere, INSERES> inseres_;
    Envoi echo_, reverbe_, infini_;

    // Infini : ce qui entre dans sa boucle s'ouvre avec le geste, le temps d'un tour ; puis elle tourne à 100 %.
    double ouverte_ = 0, pas_ouverte_ = 0, reste_ = 0;
    modulation::Lisseur retour_, direct_;
    effets::couleur::Coupe graves_;
    bool infini_tenu_ = false;

    // Les pistes : ce que prend chaque geste ; et de 0 à 1, où en est chacune entre le mélange et cet étage.
    const bool pistes_;
    std::array<std::atomic<std::uint8_t>, GESTES> voulus_{};
    std::array<std::uint8_t, GESTES> pris_{};
    double entrees_[ETAGES][PISTES] = {};
    std::uint8_t cibles_[ETAGES] = {};
    bool en_route_[ETAGES] = {};
    std::uint8_t prises_ = 0;

    double frequence_ = 48000, part_ = 1;
    int retard_ = 0, calme_ = 0, calme_au_plus_ = 0;
    bool eveille_ = false;
};

}  // namespace atelier::live
