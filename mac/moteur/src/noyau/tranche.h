// TakoTakt Atelier : une tranche. Tout ce qu'il faut pour rendre un tour d'une des onze tranches : sa
// table de réglages, son instrument (une piste) ou son entrée (un retour, le général), sa chaîne
// d'effets, son fader, ses fils de modulation.
//
// Un tour se fait en deux temps. D'abord, par un seul fil et dans l'ordre : recevoir() les événements
// du tour. Ensuite rendre(), que chaque piste peut faire dans son propre fil : une tranche ne touche
// alors qu'à elle-même, et ne lit des autres que le tour d'avant (Ecoutes).
#pragma once

#include <cstdint>
#include <memory>
#include <utility>
#include <vector>

#include "effets/chaine.h"
#include "mixage/etages.h"
#include "mixage/fader.h"
#include "mixage/fondu.h"
#include "mixage/ligne_retard.h"
#include "mixage/maitre.h"
#include "mixage/prises.h"
#include "noyau/boutons.h"
#include "noyau/garde.h"
#include "noyau/grille.h"
#include "noyau/modules.h"
#include "noyau/table.h"
#include "voix/modulation/mener.h"

namespace atelier {

namespace live {
class Filet;
class Live;
}
namespace batterie {
struct EchantillonTenu;
}
namespace impression {
class Lecteur;
struct BoucleTenue;
}
namespace voix {
class Machine;
class SynthePlugin;
namespace osc {
struct SonDePisteTenu;
}
}

// Un kit, prêt à jouer une piste : la batterie de la tranche 4, ou celui d'une autre piste (piste.sorte). Il se construit
// et se libère hors du fil du son.
struct Kit {
    Kit(std::unique_ptr<Instrument> fait, const Contexte& ctx);
    ~Kit() { delete attente; }
    Kit(const Kit&) = delete;
    Kit& operator=(const Kit&) = delete;
    std::unique_ptr<Instrument> instrument;
    // Ce qu'un fût envoie de lui-même aux retours saute la chaîne d'effets, et attend ici son retard. La tranche prend
    // cette ligne au premier kit qui arrive, et la garde : ce qui y attend encore sort après lui.
    mixage::LigneRetard* attente = nullptr;
};

class Tranche {
public:
    // L'attente la plus longue d'une tranche : huit effets parmi les plus en retard. Au-delà, plus rien ne s'aligne.
    static constexpr int ATTENTE_MAX = 16384 - TOUR;

    // « instrument » : nul pour un retour ou le général, qui traitent ce qu'on met dans leur entrée. Celui de la tranche 4
    // est un kit, et le reste ; celui d'une autre piste laisse sa place à un kit quand elle en devient un.
    Tranche(int rang, const Contexte& ctx, std::unique_ptr<Instrument> instrument);
    ~Tranche();
    Tranche(const Tranche&) = delete;
    Tranche& operator=(const Tranche&) = delete;

    // La carte a changé de fréquence : tout se prépare à nouveau, les réglages restent.
    void preparer(const Contexte& ctx);
    int rang() const noexcept [[clang::nonblocking]] { return rang_; }
    Table& table() noexcept [[clang::nonblocking]] { return table_; }
    effets::Chaine& chaine() noexcept [[clang::nonblocking]] { return chaine_; }
    // Ce qui la joue en ce moment.
    Instrument* instrument() noexcept [[clang::nonblocking]] { return joue_; }
    bool est_un_kit() const noexcept [[clang::nonblocking]] { return kit_ != nullptr; }
    // Elle devient ce kit, ou redevient un instrument (nul), avant les événements du tour qui vient. Ce qui la jouait
    // finit en 5 ms, sans claquer, par-dessus ce qui le remplace ; il ne tient plus rien. « rien_ne_sonne » : la tranche
    // d'un projet qui se construit à côté. Rend le kit d'avant (ou celui-ci, si elle n'en veut pas), à libérer hors du fil
    // du son.
    Kit* changer_de_sorte(Kit* kit, const Contexte& ctx, const Ecoutes* ecoutes, bool rien_ne_sonne) noexcept [[clang::nonblocking]];
    // Un synthé en plugin (voix/plugin.h) prend sa place, vide encore ; nul : il n'y en a plus. Celui qui jouait finit en 5 ms.
    // Rend celui d'avant (ou celui-ci, si elle n'en veut pas), à libérer hors du fil du son.
    voix::SynthePlugin* poser_synthe(voix::SynthePlugin* synthe, const Contexte& ctx, const Ecoutes* ecoutes, bool rien_ne_sonne) noexcept [[clang::nonblocking]];
    // Au début d'un tour, avant ses événements : le plugin vient d'arriver, ou de s'en aller, et la piste passe de ses voix à
    // lui, ou l'inverse. Ce qui la jouait finit en 5 ms ; les notes tenues ne se rejouent pas.
    void suivre_le_synthe(const Contexte& ctx, const Ecoutes* ecoutes) noexcept [[clang::nonblocking]];
    // Une machine branchée à l'entrée (voix/machine.h) prend sa place, avant ses voix et avant son synthé ; nulle : il n'y en a
    // plus. Rend celle d'avant (ou celle-ci, si elle n'en veut pas), à libérer hors du fil du son. Un kit la garde sans la jouer.
    voix::Machine* poser_machine(voix::Machine* machine, const Contexte& ctx, const Ecoutes* ecoutes, bool rien_ne_sonne) noexcept [[clang::nonblocking]];
    // Celle qui la joue en ce moment ; nulle : aucune.
    voix::Machine* machine() noexcept [[clang::nonblocking]] { return kit_ == nullptr ? machine_ : nullptr; }
    mixage::Fader& fader() noexcept [[clang::nonblocking]] { return fader_; }

    // Avant rendre(), par un seul fil, dans l'ordre : un événement du tour qui vient.
    void recevoir(const Evenement& e) noexcept [[clang::nonblocking]];
    // Ses fils : un nouveau plan (nul : plus aucun). Rend celui d'avant, à libérer hors du fil du son.
    const PlanGrille* brancher(const PlanGrille* plan) noexcept [[clang::nonblocking]];
    ReglagesFil& fil(int place) noexcept [[clang::nonblocking]] { return fils_[place]; }
    // L'app retire un fil en deux ordres : sa quantité à zéro, où il glisse, puis lui. « ramener » : le premier est arrivé ;
    // « descend » : le fil y va encore, et le plan sans lui rendrait le réglage d'un coup.
    void ramener_un_fil(const Contexte& ctx) noexcept [[clang::nonblocking]] { ramene_a_ = ctx.trame; }
    bool un_fil_descend(const Contexte& ctx) const noexcept [[clang::nonblocking]] { return static_cast<double>(ctx.trame - ramene_a_) < DESCENTE_S * ctx.frequence && !au_repos(); }
    // Le dessin d'un LFO (nul : il n'en a plus). Rend celui d'avant, à libérer hors du fil du son.
    const Dessin* dessiner(int lfo, const Dessin* dessin) noexcept [[clang::nonblocking]];
    // Le sample d'un fût (nul : il n'en a plus), que la piste soit un kit ou le devienne. Une frappe qui sonne finit sur
    // celui d'avant : il ne se rend qu'ensuite, par echantillon_rendu(). Rend ce qui se libère tout de suite, hors du fil
    // du son.
    const batterie::EchantillonTenu* poser_echantillon(int fut, const batterie::EchantillonTenu* e) noexcept [[clang::nonblocking]];
    // Un sample que plus aucune frappe ne lit, à libérer hors du fil du son ; nul : aucun.
    const batterie::EchantillonTenu* echantillon_rendu() noexcept [[clang::nonblocking]];
    // Une boucle imprimée d'une de ses variations (nulle : elle n'en a plus). Rend celle d'avant, à libérer hors du fil du son.
    impression::BoucleTenue* poser_boucle(int variation, impression::BoucleTenue* b) noexcept [[clang::nonblocking]];
    // Le son du Lab que jouent ses voix (nul : leur oscillateur). Une note qui sonne y passe au lot suivant, sans claquer :
    // celui d'avant, que cette méthode rend, ne se lit plus. À libérer hors du fil du son.
    const voix::osc::SonDePisteTenu* poser_son(const voix::osc::SonDePisteTenu* son) noexcept [[clang::nonblocking]] { return std::exchange(son_, son); }
    // De combien l'effet de cet emplacement baisse le son, en dB. Rien, si la chaîne ne tourne pas.
    double baisse(int emplacement) const noexcept [[clang::nonblocking]] { return queue_ > 0 ? chaine_.emplacement(emplacement).reduction_db() : 0; }
    // Une molette de la piste bouge (reg::molette::…).
    void molette(int quoi, double valeur) noexcept [[clang::nonblocking]];

    // Rend le tour : TOUR trames. « ctx » : le contexte au début du tour. Un retour ou le général
    // traitent ce qui est dans sortie() en arrivant. « entendue » : ni coupée, ni mise à l'écart ; sinon elle se tait, et
    // n'envoie rien. « directe » : son propre son sort ; sinon elle tourne, et envoie, sans qu'on l'entende elle-même.
    void rendre(const Contexte& ctx, const Ecoutes* ecoutes, bool entendue, bool directe = true) noexcept [[clang::nonblocking]];

    // Avant rendre() : ce que la tranche attend pour tomber avec les autres, en trames (Atelier::aligner).
    // « envois » : pour ce qu'elle envoie aux retours ; « direct » : pour son son.
    void attendre(int direct, int envois) noexcept [[clang::nonblocking]] {
        attente_.viser(direct);
        attente_envois_.viser(envois);
    }
    // Un effet est posé, retiré, déplacé : la chaîne tourne le temps de le faire, même si rien ne sonne ; et la grille
    // regarde lesquels de ses fils visent encore un effet qui est là.
    void reveiller() noexcept [[clang::nonblocking]];
    // Le bout du général, posé une fois pour toutes, hors du fil du son.
    void finir_par(std::unique_ptr<mixage::Maitre> maitre) { maitre_ = std::move(maitre); }
    mixage::Maitre* maitre() noexcept [[clang::nonblocking]] { return maitre_.get(); }
    // Les effets du live (live/live.h), entre son fader et ce bout. Ils ne sont pas à elle : un autre projet les garde.
    void tenir_le_live(live::Live* live) noexcept { live_ = live; }
    // Le filet (live/filet.h), qui écoute juste après eux ; pas à elle non plus.
    void tenir_le_filet(live::Filet* filet) noexcept { filet_ = filet; }
    // L'écran regarde cette tranche : sa prise (nulle : plus personne).
    void regarder(mixage::PriseSondes* prise) noexcept [[clang::nonblocking]] { prise_ = prise; }
    // Et ce qui entre dans ses effets, à côté de ce qui en sort (nulle : plus personne).
    void regarder_les_effets(mixage::PriseEffets* prise) noexcept [[clang::nonblocking]] { prise_effets_ = prise; }
    // Et le niveau à chaque étage de son chemin, qui s'ajoute là (mixage/etages.h ; nul : plus personne).
    void mesurer(mixage::NiveauxDesEtages* niveaux) noexcept [[clang::nonblocking]] { niveaux_ = niveaux; }
    // Où en est chaque enveloppe de sa dernière note, à la fin du dernier tour : volume, filtre, modulation (S812). Celle de la
    // modulation ne tourne que si un fil s'en sert : sans lui, elle est au repos, comme un LFO.
    struct Enveloppes {
        static constexpr int NOMBRE = 3;
        OuEnveloppe toutes[NOMBRE];
    };
    Enveloppes enveloppes() const noexcept [[clang::nonblocking]];
    // Ce que tiennent les places d'un emplacement qui porte un plugin, ou du synthé (RANG_DU_SYNTHE) (noyau/boutons.h), et les réglages qui en changent.
    void tenir(int emplacement, const BoutonsTenus& b) noexcept [[clang::nonblocking]];
    // Ce qu'en montre l'écran Modulation, à la fin du dernier tour : chaque LFO (sa phase, de 0 à 1, négative
    // s'il ne tourne pas ; sa valeur, de −1 à 1), le suiveur, la note de la dernière voix (0 : aucune).
    struct Modulations {
        double phases[DESSINS] = {-1, -1, -1, -1}, valeurs[DESSINS] = {};
        double suiveur = 0, hauteur = 0;
    };
    Modulations modulations() const noexcept [[clang::nonblocking]];

    // Après rendre() : le son de la tranche après son fader, ce qu'elle envoie aux retours (tous deux après leur
    // attente), et son son d'avant le fader (pour les Ecoutes du tour suivant).
    double* sortie(int cote) noexcept [[clang::nonblocking]] { return sortie_[cote]; }
    double* envoi_echo(int cote) noexcept [[clang::nonblocking]] { return echo_[cote]; }
    double* envoi_reverbe(int cote) noexcept [[clang::nonblocking]] { return reverbe_[cote]; }
    const double* ecoute(int cote) const noexcept [[clang::nonblocking]] { return ecoute_[cote]; }
    // Le son de chaque fût pendant le tour (un kit seulement ; ailleurs, il ne dit rien).
    const double* ecoute_fut(int f) const noexcept [[clang::nonblocking]] { return futs_[f]; }
    // Le retard de l'instrument, de la chaîne et du bout du général, en trames, sans son attente.
    int retard() const noexcept [[clang::nonblocking]];
    // Rien ne sonne ni ne sonnera sans événement.
    bool au_repos() const noexcept [[clang::nonblocking]];
    // Le garde-fou (noyau/garde.h) : où elle a rendu autre chose que du son depuis la dernière fois (garde::Etage, un
    // bit chacun ; 0 : nulle part), et combien de lots ont été écartés.
    std::uint8_t prendre_pannes() noexcept [[clang::nonblocking]] {
        const std::uint8_t p = pannes_;
        pannes_ = 0;
        return p;
    }
    std::uint32_t prendre_ecartes() noexcept [[clang::nonblocking]] {
        const std::uint32_t n = ecartes_;
        ecartes_ = 0;
        return n;
    }
    // Les événements du dernier tour qui n'ont pas tenu.
    std::uint32_t perdus() const noexcept [[clang::nonblocking]] { return perdus_; }
    std::uint32_t prendre_perdus() noexcept [[clang::nonblocking]] {
        const std::uint32_t p = perdus_;
        perdus_ = 0;
        return p;
    }

private:
    static constexpr int EVENEMENTS_MAX = 256;

    void appliquer(const Evenement& e) noexcept [[clang::nonblocking]];
    std::uint16_t rang_du_verrou(const Evenement& e, const reg::Reglage& r) const noexcept [[clang::nonblocking]];
    void faire_les_sources(const Lot& lot) noexcept [[clang::nonblocking]];
    void rendre_la_fin(const Contexte& ctx, const Ecoutes* ecoutes) noexcept [[clang::nonblocking]];
    void passer_a(Instrument* i) noexcept [[clang::nonblocking]];
    void suivre_la_grille(int n) noexcept [[clang::nonblocking]];
    void preparer_attentes(const Contexte& ctx);
    bool est_du_son(int a, int n, bool envois) const noexcept [[clang::nonblocking]];
    bool ecarter(garde::Etage etage, double frequence) noexcept [[clang::nonblocking]];
    void assainir_les_sources() noexcept [[clang::nonblocking]];
    void noter_etages(int a, int n, bool voix) noexcept [[clang::nonblocking]];

    int rang_;
    Table table_;
    std::unique_ptr<Instrument> instrument_;    // celui d'une piste, à elle pour toujours ; nul pour la batterie
    Kit* kit_ = nullptr;                        // elle est un kit ; à elle aussi
    voix::SynthePlugin* synthe_ = nullptr;      // son synthé en plugin ; à elle aussi
    voix::Machine* machine_ = nullptr;          // la machine branchée à l'entrée ; à elle aussi
    Instrument* joue_ = nullptr;                // l'un des quatre
    impression::Lecteur* imprime_ = nullptr;    // ses boucles imprimées, par-dessus ce que joue le clavier ; nul : jamais eu
    effets::Chaine chaine_;
    mixage::Fader fader_;
    const PlanGrille* plan_ = nullptr;
    const Dessin* dessins_[DESSINS] = {};
    // Les samples de ses fûts, et ceux qu'une frappe lit encore. Dix-sept en quelques secondes : le plus vieux se coupe.
    static constexpr int PARTIS_MAX = 16;
    const batterie::EchantillonTenu* echantillons_[FUTS] = {};
    const batterie::EchantillonTenu* partis_[PARTIS_MAX] = {};
    int nb_partis_ = 0;
    const voix::osc::SonDePisteTenu* son_ = nullptr;
    ReglagesFil fils_[FILS];
    static constexpr double DESCENTE_S = 0.03;  // dix fois GLISSE_S (mener.cpp) : il n'en reste rien
    std::uint64_t ramene_a_ = std::uint64_t{1} << 63;       // la trame où un fil a été ramené à zéro ; jamais : loin de toutes
    modulation::Menes menes_;               // les réglages de la piste menés par la grille
    int menes_ou_[PlanGrille::CIBLES_MAX] = {};     // où est chaque cible du plan : un effet qu'on range n'est pas encore à sa place
    bool menee_[PlanGrille::CIBLES_MAX] = {};       // cette cible du plan est bien là : son effet est dans son emplacement
    bool grille_neuve_ = false;             // le plan, ou un effet qu'il vise, a changé depuis le dernier lot

    // Les sources de la piste : les macros, la molette, le toucher, et celles qui se sont inscrites.
    std::unique_ptr<SourceModulation> sources_[SOURCES];
    std::unique_ptr<SourceModulation> lfos_[SOURCES];   // les LFO de la piste, pour ses effets, quand aucune voix ne sonne
    modulation::EtatsFils etats_;           // ce que garde chaque fil qui mène un réglage de la piste
    const double* const* de_voix_ = nullptr;
    std::vector<double> bus_;               // SOURCES × LOT_MAX
    const double* bus_vu_[SOURCES] = {};
    const double* sources_vues_[SOURCES] = {};
    double molettes_[3] = {0, 0, 0}, molettes_visees_[3] = {0, 0, 0};
    double flexion_[LOT_MAX] = {};
    // La note que suivent les effets de la piste : la hauteur de la dernière voix, qui reste quand elle se tait.
    double hauteur_[LOT_MAX] = {};
    double hauteur_tenue_ = 60;
    bool a_une_hauteur_ = false;
    double pas_molette_ = 0;
    // La hauteur : un clavier l'envoie par marches, qui s'entendraient. Elle arrive à sa place (99 %) en ce temps,
    // sans angle, comme la molette de modulation et le toucher (voix/modulation/jeu.cpp).
    static constexpr double ADOUCI_HAUTEUR_S = 0.030;
    modulation::Lisseur flechie_;
    double part_hauteur_ = 1;
    int p_macros_ = 0;

    Evenement evenements_[EVENEMENTS_MAX];
    int nb_evenements_ = 0;
    std::uint32_t perdus_ = 0;
    int queue_ = 0;                         // trames de silence avant de croire la chaîne éteinte
    int calme_ = 0;                         // trames de silence entrées dans son attente
    double silence_s_ = 0;                  // Chaine::silence_s, au début du tour
    // Ce qui attend les tranches plus en retard. Les envois des fûts, qui ne passent pas par la chaîne, l'attendent
    // d'abord elle (nul : elle n'a jamais été un kit).
    mixage::LigneRetard attente_, attente_envois_;
    mixage::LigneRetard* attente_futs_ = nullptr;
    // La fin de ce qui jouait la piste avant qu'elle change de sorte : rendue d'un coup à cet instant, avec ses réglages
    // d'alors, éteinte en S, puis jouée par-dessus. Le son, ce qui va à l'écho, à la réverbe, de chaque côté.
    struct Fin {
        static constexpr int CANAUX = 6;
        std::vector<double> son[CANAUX];
        int taille = 0, lu = 0, reste = 0;
    } fin_;
    // Le général coupé se tait ici, après le live : ce que tient un geste (l'Infini, le Gel) se tait avec le reste.
    mixage::Porte bout_;
    std::unique_ptr<mixage::Maitre> maitre_;
    live::Live* live_ = nullptr;
    live::Filet* filet_ = nullptr;
    std::uint8_t pannes_ = 0;
    std::uint32_t ecartes_ = 0;
    int repits_[3] = {};                    // par étage, les trames avant qu'il puisse repartir encore
    mixage::PriseSondes* prise_ = nullptr;
    EtagesVoix etages_;
    double sondes_[mixage::NB_ETAGES][TOUR] = {};
    mixage::PriseEffets* prise_effets_ = nullptr;
    double avant_effets_[2][TOUR] = {};
    mixage::NiveauxDesEtages* niveaux_ = nullptr;
    mixage::NiveauxDesVoix niveaux_des_voix_;       // ceux du lot en cours
    mixage::NiveauxDesEffets niveaux_des_effets_;

    double sortie_[2][TOUR] = {};
    double echo_[2][TOUR] = {};
    double reverbe_[2][TOUR] = {};
    double ecoute_[2][TOUR] = {};
    double futs_[FUTS][TOUR] = {};
};

}  // namespace atelier
