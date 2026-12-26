// TakoTakt Atelier : le projet tel que l'app l'a dit. Le moteur ne garde un projet que sous la forme où il le
// joue ; pour le rendre ailleurs (l'export, dans un autre processus), il en tient ici un double, message après
// message, et le redit d'un trait dans la langue du protocole.
//
// Le même fichier d'octets sert de projet à « atelier-moteur --rendre - x.wav --messages ».
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <map>
#include <memory>
#include <optional>
#include <span>
#include <tuple>
#include <utility>
#include <vector>

#include "batterie/echantillon.h"
#include "ds/console.h"
#include "noyau/atelier.h"
#include "protocole_gen.h"
#include "sequence/morceau.h"

namespace atelier::lien {

class ProjetDit {
public:
    // Un projet de la DS, tel que la DS le joue : son .sds, son morceau, ses cinq pistes du côté DS.
    static ProjetDit depuis_ds(std::span<const std::uint8_t> sds);

    // Un message qui change le projet (un réglage, un effet, un fil, un dessin, un verrou, un .sds) ; les
    // autres ne font rien. Une adresse fausse ou un réglage inconnu s'oublie.
    void noter(const msg::Message& m);
    // Tout le projet, de projet_debut à projet_fin. « jouent » : ce que laissent jouer les coupures et la scène
    // (Sequenceur::jouent) ; les coupures du projet deviennent celles-là.
    std::vector<std::uint8_t> en_trames(std::optional<std::uint32_t> jouent = {}) const;

private:
    void regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur);
    template <typename Verrou>
    void verrouiller(const Verrou& v);

    std::vector<std::uint8_t> sds_;
    std::array<std::array<std::uint8_t, EMPLACEMENTS>, TRANCHES> effets_{};
    std::map<std::tuple<std::uint8_t, std::uint16_t, std::uint16_t>, double> reglages_;     // tranche, rang, id
    std::map<std::pair<std::uint8_t, std::uint16_t>, msg::Fil> fils_;
    std::map<std::pair<std::uint8_t, std::uint8_t>, msg::LfoDessin> dessins_;
    std::map<std::pair<std::uint8_t, std::uint8_t>, msg::FutEchantillon> echantillons_;     // tranche, fût
    // Tranche, numéro du pas ou de la frappe (sequence::numero_de_la_frappe), puis le rang et l'identifiant du réglage.
    std::map<std::tuple<std::uint8_t, std::uint16_t, std::uint16_t, std::uint16_t>, double> verrous_;
};

// Le numéro du pas d'un message « verrou », ou de la frappe d'un « verrou_frappe », dans sa tranche ; rien si elle n'en a
// pas de ce rang.
std::optional<std::uint16_t> numero_du_pas(const msg::Verrou& v);
std::optional<std::uint16_t> numero_du_pas(const msg::VerrouFrappe& v);

// Un fût écouté seul (fut_jeu.solo) : le séquenceur ne joue que lui. Le mixage et la console DS, eux, ne connaissent
// que l'écoute seule d'une piste : pour eux, un kit l'est dès qu'un de ses fûts l'est.
class EcouteDesFuts {
public:
    // Ce qu'ils prennent d'un réglage : lui-même, ou tranche.solo de son kit. Une piste qui change de sorte dit les deux :
    // les fûts qu'elle écoutait seuls ne comptent que si elle est un kit.
    struct Prises {
        std::array<msg::Valeur, 2> valeurs{};
        std::size_t nombre = 0;
        const msg::Valeur* begin() const { return valeurs.data(); }
        const msg::Valeur* end() const { return valeurs.data() + nombre; }
    };
    Prises pour_les_pistes(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur);
    // Les pistes qui sont des kits, une par bit ; la batterie toujours.
    std::uint16_t kits() const { return kits_; }

private:
    std::uint16_t kits_ = 1u << reg::tranche::batterie;
    std::uint16_t pistes_ = 0;                              // leur propre réglage, tranche.solo
    std::array<std::uint8_t, TRANCHES> futs_{};
};

// Ce que la console DS suit des réglages de l'Atelier : les coupures, l'écoute seule, le côté des pistes, le
// tempo, le swing, le départ des scènes. Rend l'ordre à lui donner, ou rien.
std::function<void(ds::ConsoleDS&)> ordre_a_la_console(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur);
// Les mêmes à leurs valeurs par défaut : un projet part de celles du registre, non de celles de son .sds.
void pour_chaque_defaut_de_la_console(const std::function<void(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur)>& dire);

// Le sample d'un message, prêt à jouer ; nul : il n'en porte pas, ou ne se lit pas.
std::shared_ptr<const batterie::Echantillon> echantillon_du(const msg::FutEchantillon& m);

// Un projet relu de ses trames, prêt à jouer hors ligne : le moteur Atelier a pris ce qui est à lui (entre
// projet_debut et projet_fin, que cette fonction appelle).
struct ProjetLu {
    std::unique_ptr<sequence::Morceau> morceau = std::make_unique<sequence::Morceau>();
    std::vector<std::uint8_t> sds;
    std::vector<std::function<void(ds::ConsoleDS&)>> reglages;     // à faire à la console, une fois son .sds chargé
};
// Faux : ce ne sont pas des trames.
bool relire(std::span<const std::uint8_t> trames, Atelier& atelier, ProjetLu& lu);

}  // namespace atelier::lien
