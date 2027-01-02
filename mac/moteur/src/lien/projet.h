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
#include <string>
#include <tuple>
#include <utility>
#include <vector>

#include "batterie/echantillon.h"
#include "ds/console.h"
#include "ds/sons.h"
#include "impression/boucle.h"
#include "noyau/atelier.h"
#include "protocole_gen.h"
#include "sequence/morceau.h"

namespace atelier::lien {

// Les sons du Lab d'un projet, tels que l'app les a donnés : leurs octets, par nom (ds::SonsDuLab::cle).
using SonsDits = std::map<std::string, std::vector<std::uint8_t>>;

class ProjetDit {
public:
    // Un projet de la DS, tel que la DS le joue : son .sds, son morceau, ses cinq pistes du côté DS. « sons » : là où
    // prendre ceux du Lab qu'il nomme.
    static ProjetDit depuis_ds(std::span<const std::uint8_t> sds, const SonsDits& sons = {});

    // Un message qui change le projet (un réglage, un effet, un fil, un dessin, un verrou, un .sds) ; les
    // autres ne font rien. Une adresse fausse ou un réglage inconnu s'oublie.
    void noter(const msg::Message& m);
    // Tout le projet, de projet_debut à projet_fin. « jouent » : ce que laissent jouer les coupures et la scène
    // (Sequenceur::jouent) ; les coupures du projet deviennent celles-là.
    // « variations » : de même, celle que joue chaque piste, dans l'ordre de LES_PISTES ; aucune scène n'en dit plus d'autre.
    using Variations = std::array<std::uint8_t, PISTES>;
    // « scene » : de même, celle qu'on entend. La lecture part de la première : son tempo, sa suite d'accords et ce qu'elle retient
    // deviennent ceux-là ; son cycle et son énergie aussi, d'une section qui se compte d'elle-même.
    std::vector<std::uint8_t> en_trames(std::optional<std::uint32_t> jouent = {}, const std::optional<Variations>& variations = {}, std::optional<std::uint8_t> scene = {}) const;
    // Cette scène se compte de la mesure où elle a commencé, et non du début du morceau : elle a sa suite d'accords, ou les
    // sections repartent (S802).
    bool se_compte_d_elle_meme(std::uint8_t scene) const;
    const SonsDits& sons() const { return sons_; }
    // Les places de cet emplacement (plugin.bouton1 à plugin.bouton8) que mène un fil, que verrouille un pas ou que retient une
    // scène : un bit chacune.
    std::uint8_t places_menees(std::uint8_t tranche, std::uint8_t emplacement) const;

private:
    void regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur);
    void remettre(std::uint8_t tranche, std::uint8_t emplacement);
    template <typename Verrou>
    void verrouiller(const Verrou& v);

    std::vector<std::uint8_t> sds_;
    SonsDits sons_;
    std::map<std::uint8_t, msg::PisteSon> sons_des_pistes_;                                 // tranche
    std::array<std::array<std::uint8_t, EMPLACEMENTS>, TRANCHES> effets_{};
    std::array<bool, TRANCHES> synthes_{};                                                  // les pistes que joue un synthé en plugin
    std::map<std::tuple<std::uint8_t, std::uint16_t, std::uint16_t>, double> reglages_;     // tranche, rang, id
    std::map<std::pair<std::uint8_t, std::uint16_t>, msg::Fil> fils_;
    std::map<std::pair<std::uint8_t, std::uint8_t>, msg::LfoDessin> dessins_;
    std::map<std::pair<std::uint8_t, std::uint8_t>, msg::FutEchantillon> echantillons_;     // tranche, fût
    std::map<std::pair<std::uint8_t, std::uint8_t>, msg::FutEchantillonSerre> serres_;      // les longs, tels qu'ils sont venus : un fût en a un ou l'autre
    std::map<std::pair<std::uint8_t, std::uint8_t>, msg::PisteImprimee> imprimees_;         // tranche, variation
    // Tranche, numéro du pas ou de la frappe (sequence::numero_de_la_frappe), puis le rang et l'identifiant du réglage.
    std::map<std::tuple<std::uint8_t, std::uint16_t, std::uint16_t, std::uint16_t>, double> verrous_;
    std::map<std::tuple<std::uint8_t, std::uint8_t, std::uint16_t, std::uint16_t>, double> retenus_;     // scène, tranche, rang, id
};

// Où va ce rang quand « de » va à « vers » : ceux d'entre les deux glissent d'un cran.
int glisser(int rang, int de, int vers);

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
std::shared_ptr<const batterie::Echantillon> echantillon_du(const msg::FutEchantillonSerre& m);

// La boucle imprimée d'un message, prête à jouer ; nulle : il n'en porte pas, ou elle ne se lit pas.
std::shared_ptr<const impression::Boucle> boucle_du(const msg::PisteImprimee& m);

// Les noms des sons du Lab d'un .sds : ceux de ses pistes, puis les seconds de leurs nuages, puis ceux de ses fûts. Un nom n'y
// est qu'une fois.
std::vector<std::string> sons_nommes(std::span<const std::uint8_t> sds);
// Ce que joue une piste d'après ce message ; nul : aucun son, ou pas parmi ceux-là.
std::shared_ptr<const voix::osc::SonDePiste> son_de_la_piste(const msg::PisteSon& m, const ds::SonsDuLab& sons);

// Un projet relu de ses trames, prêt à jouer hors ligne : le moteur Atelier a pris ce qui est à lui (entre
// projet_debut et projet_fin, que cette fonction appelle).
struct ProjetLu {
    std::unique_ptr<sequence::Morceau> morceau = std::make_unique<sequence::Morceau>();
    std::vector<std::uint8_t> sds;
    ds::SonsDuLab sons;
    std::vector<std::function<void(ds::ConsoleDS&)>> reglages;     // à faire à la console, une fois son .sds chargé
};
// Faux : ce ne sont pas des trames.
bool relire(std::span<const std::uint8_t> trames, Atelier& atelier, ProjetLu& lu);

}  // namespace atelier::lien
