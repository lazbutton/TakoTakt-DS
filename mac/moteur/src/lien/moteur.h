// TakoTakt Atelier : le moteur vu du protocole. Il reçoit les messages de l'app, les donne à qui les
// fait, et lui dit ce qu'on entend.
//
// Deux côtés jouent : la console DS (ds/), dans son fil, et le moteur Atelier (noyau/), dans le fil du
// son, qui reçoit le son de la console et y mêle ses pistes. piste.cote dit qui joue chaque piste.
//
// Qui mène : pour un projet de l'app (projet_debut … projet_fin), le séquenceur Atelier (sequence/), et
// les deux côtés jouent ce qu'il décide. Pour un .sds seul (l'écoute d'Importer), la console, avec son
// propre séquenceur : c'est la DS, telle quelle.
//
// Ce que le moteur ne sait pas encore faire, il le note par « ignore » : une fiche qui lui apprend un
// message l'ajoute à recu().
#pragma once

#include <array>
#include <atomic>
#include <chrono>
#include <cstdint>
#include <deque>
#include <functional>
#include <future>
#include <map>
#include <memory>
#include <optional>
#include <string>
#include <utility>
#include <vector>

#include "batterie/ondes.h"
#include "ds/fil_console.h"
#include "lien/boucle.h"
#include "lien/claviers.h"
#include "lien/export.h"
#include "lien/gamme.h"
#include "lien/passage.h"
#include "lien/prise.h"
#include "lien/projet.h"
#include "lien/serveur.h"
#include "lien/verrous.h"
#include "materiel/entree.h"
#include "materiel/midi.h"
#include "materiel/sortie.h"
#include "mixage/intensite.h"
#include "mixage/spectre.h"
#include "noyau/atelier.h"
#include "plugins/liste.h"
#include "plugins/places.h"
#include "plugins/rangement.h"
#include "plugins/recherche.h"
#include "protocole_gen.h"
#include "sequence/conducteur.h"

namespace atelier::lien {

// Comment il se lance. Ces valeurs sont celles du programme du Mac.
struct OptionsMoteur {
    bool avec_son = true;           // la carte et les ports MIDI ; sinon (--sans-son), une sortie muette qui avance à la même heure
    // Avec le calcul de l'export, plus fin et trop lent pour jouer ; un essai compare alors ce qu'on entend au fichier, octet
    // pour octet.
    bool comme_l_export = false;
    int facteur = 0;                // la puissance (OptionsAtelier::facteur)
    int fils = 0;                   // ceux qui aident le fil du son, huit au plus ; 0 : quatre, pour un Mac (FILS_DE_PISTE)
    bool a_zero = false;            // la carte s'ouvre, et rien ne s'entend (materiel/rappel.h)
    bool plugins = true;            // non : là où il n'y en a pas (embarque/), rien ne se cherche ni ne se garde
};

class Moteur {
public:
    // « avec_son » : la carte du Mac ; sinon (--sans-son), une sortie muette qui avance à la même heure.
    Moteur(Serveur& serveur, bool avec_son) : Moteur(serveur, avec_son, materiel::creer_sortie(avec_son)) {}
    // Avec cette sortie-là : un essai fait tourner le fil du son lui-même, bloc par bloc.
    Moteur(Serveur& serveur, bool avec_son, std::unique_ptr<materiel::Sortie> sortie)
        : Moteur(serveur, avec_son, std::move(sortie), materiel::creer_midi(avec_son)) {}
    // Et ces ports MIDI-là.
    Moteur(Serveur& serveur, bool avec_son, std::unique_ptr<materiel::Sortie> sortie, std::unique_ptr<materiel::Midi> midi,
           bool comme_l_export = false)
        : Moteur(serveur, OptionsMoteur{avec_son, comme_l_export}, std::move(sortie), std::move(midi), std::make_unique<ExportAPart>()) {}
    // Et cette façon d'exporter.
    Moteur(Serveur& serveur, const OptionsMoteur& options, std::unique_ptr<materiel::Sortie> sortie, std::unique_ptr<materiel::Midi> midi,
           std::unique_ptr<Export> exporte);
    ~Moteur();
    Moteur(const Moteur&) = delete;
    Moteur& operator=(const Moteur&) = delete;

    void recu(const msg::Message& m, std::uint16_t code);
    // Entre deux messages : ce qu'on entend part à l'app, la sortie se surveille. Rend les
    // millisecondes d'ici la prochaine fois (négatif : au prochain message).
    int ronde();

    // Ses pièces, pour les essais.
    Atelier& atelier() { return atelier_; }
    sequence::Conducteur& conducteur() { return conducteur_; }
    ds::FilConsole& console() { return fil_; }
    plugins::Rangement& plugins() { return plugins_; }
    const batterie::Ondes& ondes() const { return ondes_; }
    materiel::Arrivee& arrivee() { return arrivee_; }
    // Une autre entrée que celle de l'appareil : la coque d'un téléphone apporte la sienne, un essai aussi. Avant d'en ouvrir une.
    void entree(std::unique_ptr<materiel::Entree> e) { entree_ = std::move(e); }
    // Et une autre heure que celle de la machine, en tops : un essai fait avancer la sienne.
    void horloge(std::function<std::uint64_t()> h) { horloge_ = std::move(h); }
    // Ce message ôte, pose ou refait un plugin : il ne peut pas se faire pendant que l'un d'eux est sur la pile, au milieu
    // d'un événement de sa fenêtre (plugins/cocoa.h).
    static bool touche_aux_plugins(const msg::Message& m);
    // La place qu'on entend, quand le séquenceur Atelier mène ; et de quoi la mettre à jour.
    const sequence::Place& place() const { return place_; }
    void entendre_la_place();
    void fermer();

    // La veille d'une app de téléphone : la sortie se ferme, plus aucun fil ne tourne, et rien ne la rouvre. Ce qui jouait
    // reprend au réveil, là où il en était. Les messages se font toujours : une lecture demandée attend le réveil.
    void veiller(bool dort);
    bool dort() const { return dort_; }
    // L'app est passée derrière (S452) : ce qui joue joue encore, et dès que plus rien ne s'entend depuis une seconde, la veille
    // vient d'elle-même. Revenue devant, c'est à qui appelle de la réveiller (veiller).
    void derriere(bool oui) { derriere_ = oui; }
    // Lire ou arrêter sans l'app : l'écran verrouillé d'un téléphone, dont la page est figée. Lire refait ce que l'app a lu en
    // dernier : la boucle, ou le morceau d'où il s'est arrêté. Réveille le moteur s'il le faut.
    void transport(bool lire);
    // La lecture tourne, ou va s'entendre ; même quand l'app ne lit plus sa prise.
    bool lit() const { return lit_; }
    // La sortie ouverte ; nulle : fermée.
    const materiel::Ouverte* ouverte() const { return est_ouverte_ ? &ouverte_ : nullptr; }

private:
    using Heure = std::chrono::steady_clock::time_point;

    // Les samples des fûts, par tranche et par fût : ce que joue le moteur, et ce que lit l'onde d'un fût.
    using Echantillons = std::map<std::pair<std::uint8_t, std::uint8_t>, std::shared_ptr<const batterie::Echantillon>>;
    template <typename Sample>
    void echantillonner(const Sample& m);
    // Ranger un long sample, ou le déplier pour l'écran (S731) : dans un fil à part, une minute de son prend quelques dixièmes de seconde.
    void ranger_un_sample(const msg::Message& m);
    int donner_les_ranges(int delai);
    void prendre_un_son(const msg::SonLab& m);

    // Un projet entier, entre projet_debut et projet_fin : son morceau, le .sds qu'il porte, et les
    // réglages que suit la console, partis de leurs valeurs par défaut. Rien ne change à ce qui joue avant
    // la fin.
    struct Chantier {
        std::unique_ptr<sequence::Morceau> morceau = std::make_unique<sequence::Morceau>();
        std::vector<std::uint8_t> sds;
        std::vector<std::function<void(ds::ConsoleDS&)>> reglages;
        ProjetDit dit;
        Verrous verrous;
        Gamme gamme;
        EcouteDesFuts futs;
        plugins::Rangement plugins;
        Echantillons echantillons;
        ds::SonsDuLab sons;
    };
    void finir_projet();
    // Un ordre à la console, tout de suite ; pendant un projet entier, à sa fin.
    void ordonner(std::function<void(ds::ConsoleDS&)> ordre);
    void regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur, std::vector<sequence::Commande>& au_sequenceur);
    void regler(std::uint8_t tranche, const std::vector<msg::Valeur>& valeurs);
    // Un verrou, ou un verrou_frappe : « pas », son numéro dans la tranche (rien : il n'y en a pas de ce rang).
    void verrouiller(std::uint8_t tranche, std::optional<std::uint16_t> pas, std::uint16_t cible_rang, std::uint16_t cible_id, double valeur, bool pose);
    // Une scène retient un réglage, ou n'en dit plus rien.
    void retenir(const msg::VerrouScene& v);
    // Dans la réserve, puis au séquenceur ou au morceau qui se construit.
    void ranger(const Verrous::Adresse& ou, double valeur, bool pose);
    void frapper(std::uint8_t tranche, std::uint8_t fut, std::uint8_t velocite);
    void dire_les_verrous();
    void dire_les_ecarts();
    void au_sequenceur(sequence::Commande::Quoi quoi, int rang = 0);
    // Le son va servir : la sortie s'ouvre si elle ne l'est pas. Faux : elle ne s'ouvre pas (l'app l'a su).
    bool sonner();
    bool ouvrir(const materiel::Choix& choix);
    void dire_place();
    // Le système a pris la sortie (un appel) : la lecture s'arrête où elle en est, la sortie se ferme, et seul un geste la rouvre.
    void interrompre();
    // La carte est fermée, et il n'y en aura pas d'autre pour l'instant : la lecture s'arrête, et l'app le sait.
    void arreter_sans_carte();
    bool deroule_a_dire() const { return atelier_mene_ && place_.deroule != deroule_dit_; }
    void dire_sorties();
    void dire(const std::vector<ds::Instantane>& entendus, Heure maintenant);
    // Ce que l'écran a demandé par « ecoute », et ce que font le mixage et les scènes.
    void dire_ce_qui_joue(std::uint32_t jouent);
    // La variation de chaque piste, et celle qui l'attend (S510).
    void dire_les_variations(const sequence::Place& p);
    static msg::Variations variations_de(const sequence::Place& p);
    // La case qui attend chacune.
    static msg::Cases cases_de(const sequence::Place& p);
    static msg::Tours tours_de(const sequence::Place& p);
    void dire_mixage(const Releve& dernier);
    void dire_spectres(std::uint64_t entendue, bool console);
    void dire_le_spectre_des_effets(std::uint64_t entendue);
    // Les messages d'avant S102 ne portent que huit tranches : la suite (10200 à 10204), pour les pistes de plus.
    void dire_les_niveaux_de_la_suite(const std::array<mixage::Niveaux, TRANCHES>& cumul);
    // Les fûts d'un kit de plus (niveaux_futs, S116).
    void dire_les_futs_des_kits();
    void dire_sondes(std::uint64_t entendue, const Releve& dernier);
    void ecouter(const msg::Ecoute& e);
    // Ce que l'écran demande par « ecoute_mesures » (S812) : les niveaux et les enveloppes d'une tranche, la charge de chacune.
    void mesurer(const msg::EcouteMesures& e);
    void dire_les_etages(const mixage::NiveauxDesEtages& cumul);
    void dire_les_enveloppes(const Tranche::Enveloppes& e);
    void dire_la_charge_des_bras(bool vie);
    void doser(const msg::LiveDose& l, std::uint16_t code);
    void viser(const msg::LiveViser& v, std::uint16_t code);
    void incliner(const msg::LiveAxe& a, std::uint16_t code);
    void attraper(std::uint32_t jeton, int mesures, int tranche);       // tranche −1 : tout ce qui joue
    int donner_la_boucle(int delai);
    void dire_la_largeur(const mixage::Niveaux& general, double commun);
    // Ce que les coupures et la scène laissent jouer, tout ordre envoyé compris.
    std::uint32_t jouent_maintenant();
    void noter_les_places();
    void lancer_export(const msg::Exporter& e, bool deroule);
    void suivre_export();
    void imprimer(std::uint32_t jeton, std::uint8_t tranche, std::uint16_t variations, std::uint32_t impulsions, const std::vector<std::uint8_t>& projet);
    void finir_impression(bool bon, const std::string& texte);
    void abandonner_export(const std::string& pourquoi);
    // L'export d'un morceau qui a une piste du côté de la DS, dans ce programme : la musique s'arrête, il prend la console, et
    // la rend. Entre-temps rien ne se joue.
    bool veut_la_console();
    void preter_la_console(Demande& d);
    void reprendre_la_console();
    // Ce que le moteur Atelier répond à un ordre : rien, « ignore » ou « erreur ».
    void suite(Atelier::Suite s, std::uint8_t quoi, std::uint8_t tranche, std::uint16_t rang, std::uint16_t id);
    void jouer(std::uint8_t tranche, Sorte sorte, std::uint8_t note, std::uint16_t rang, double valeur);

    // Le MIDI (moteur_midi.cpp). Un de ses messages : vrai. Une ronde : ce que les claviers ont fait, la place
    // des notes jouées, l'horloge ; rend les millisecondes d'ici la prochaine, si l'horloge envoyée presse.
    bool recu_midi(const msg::Message& m);
    // Une molette d'un bras (macro.valeur) : la machine qu'il joue la suit.
    void tourner(std::uint8_t tranche, std::uint8_t rang, double valeur);
    int porter_le_midi();
    void accorder_la_gamme(std::uint16_t id, double valeur);

    // L'entrée son (moteur_entree.cpp) : l'écouter, et en faire une prise. Un de ses messages : vrai. Une ronde : où en est la
    // prise, le niveau, un morceau de son ; rend les millisecondes d'ici la prochaine, s'il en faut une plus tôt que « delai ».
    bool recu_entree(const msg::Message& m);
    int suivre_l_entree(int delai);
    void ouvrir_l_entree(const std::string& id);
    void fermer_l_entree(materiel::RefusEntree pourquoi, const std::string& texte = {});
    void ne_plus_ecouter();
    void changer_de_session(bool micro);
    void dire_les_entrees();
    void dire_l_entree(materiel::RefusEntree pourquoi, const std::string& texte = {});
    void suivre_la_prise(bool a_dire);
    double maintenant_s() const;
    double tempo_du_morceau();

    // Les plugins (plugins/LISEZMOI.md). Un message qui change ce que porte un emplacement ; l'état d'un plugin ; la liste
    // de ceux du Mac. Une ronde : ce que la recherche a trouvé, ce que les plugins ont fait ; rend les millisecondes d'ici
    // la prochaine, s'il en faut une plus tôt que « delai ».
    void aux_plugins(const msg::Message& m);
    // « au_chantier » : pour les plugins du projet qui se construit, et non pour ceux qu'on entend.
    plugins::Rangement::Dire vers_l_app(bool au_chantier = false);
    void aux_fenetres(const msg::Message& m);
    void dire_un_plugin(const msg::PluginDit& d);
    void lire_un_etat(const msg::PluginEtatLire& l);
    void ouvrir_la_liste();
    void chercher_les_plugins(bool tout);
    void revoir_les_plugins(bool tous);
    void dire_les_plugins();
    int suivre_les_plugins(int delai);
    int ronde_du_son();
    void dire_les_ondes();
    void suivre_les_machines();
    void noter(std::uint8_t tranche, std::uint8_t note, std::uint8_t velocite);

    Serveur& serveur_;
    bool avec_son_;
    bool dort_ = false, au_reveil_ = false;     // en veille ; et la sortie se rouvrira au réveil
    bool derriere_ = false;                     // l'app est derrière : la veille vient au premier silence
    bool lit_ = false, deroulait_ = false;      // la lecture tourne ; et ce que l'app a lu en dernier est le déroulé
    bool pretee_ = false;                       // la console est à l'export
    ds::FilConsole fil_;
    sequence::Conducteur conducteur_;
    Atelier atelier_;
    Passage passage_;
    Claviers claviers_;
    std::optional<Geste> retenu_;           // un pad relâché, qui attend que se disent les touches d'avant lui
    Gamme gamme_;
    msg::HorlogeMidi horloge_midi_;
    std::uint64_t tops_dits_ = 0;
    bool atelier_au_repos_ = true;
    std::array<std::uint8_t, TRANCHES> voix_atelier_{};
    std::uint8_t voix_atelier_total_ = 0;
    std::array<double, FUTS> futs_atelier_{};
    // Ceux des autres kits, par tranche ; et ceux qui sonnaient la dernière fois que l'app l'a su, un bit par tranche.
    std::array<std::array<float, FUTS>, TRANCHES> futs_des_kits_{};
    std::uint16_t kits_qui_sonnent_ = 0;
    std::unique_ptr<materiel::Sortie> sortie_;
    materiel::Choix choix_;
    materiel::Ouverte ouverte_;
    bool est_ouverte_ = false;
    // Ce qui entre. L'arrivée est toujours là : fermée, elle ne donne que du silence (materiel/entree.h).
    materiel::Arrivee arrivee_;
    std::unique_ptr<materiel::Entree> entree_;
    std::string entree_voulue_;                 // vide : celle du système
    bool ecoute_ = false;
    int retard_dit_ = 0;
    std::optional<Prise> prise_;                // qui se fait ; puis, faite, qui part à l'app un morceau à la fois
    std::optional<PriseFaite> prise_faite_;
    std::uint8_t prise_dite_ = 255;
    Heure entree_dite_{};
    std::function<std::uint64_t()> horloge_;
    // Les bras branchés à elle (moteur_machine.cpp) : ce que le fil du son en lit, et ce que l'app en sait.
    struct VersLesBras final : Dehors {
        explicit VersLesBras(materiel::Arrivee& a) : arrivee(a) {}
        void lire(double* gauche, double* droite, int n) noexcept [[clang::nonblocking]] override { arrivee.lire(gauche, droite, n); }
        materiel::Arrivee& arrivee;
    } vers_les_bras_{arrivee_};
    msg::EntreeDesBras machines_dites_{};
    bool machines_sues_ = false;
    Heure machines_demandees_{};                // la carte, pour les entendre

    // Qui mène. Le séquenceur Atelier : le rang du morceau qu'il joue, sa dernière place entendue, et
    // celles qu'on n'entend pas encore.
    bool atelier_mene_ = true;
    std::uint32_t rang_ = 0;
    sequence::Place place_;
    std::deque<sequence::PlaceDite> a_entendre_;
    // Le projet, tel que l'app l'a dit : ce que rend l'export.
    ProjetDit dit_;
    EcouteDesFuts futs_;
    Echantillons echantillons_;
    ds::SonsDuLab sons_;                    // les sons du Lab du morceau, et ceux du .sds qu'on écoute
    // Ses verrous, et combien l'app en sait sans place.
    Verrous verrous_;
    std::size_t verrous_dits_ = 0;
    // Le garde-fou : quand l'app a appris le dernier écart de chaque tranche.
    std::array<Heure, TRANCHES> ecarts_dits_{};
    // Les coupures : à la dernière place dite, puis celles envoyées depuis, qu'aucune place ne dit encore.
    std::uint32_t jouent_ = sequence::TOUTES;
    struct Coupure {
        std::uint64_t ordre = 0;
        int cible = 0;
        bool coupee = false;
    };
    std::deque<Coupure> coupures_;

    // Ce qui part à l'app.
    ds::Mesures mesures_;
    double calcul_s_ = 0, son_s_ = 0, crete_ = 0;
    std::uint32_t decrochages_dits_ = 0;
    bool silence_dit_ = true, charge_nulle_dite_ = true;
    std::optional<Releve> releve_attend_;       // celui qu'on n'entend pas encore
    mixage::Intensite intensite_;
    std::uint32_t lecture_ = 0;                 // celle que mesurent l'intensité du morceau et sa vraie crête
    double vraie_crete_ = 0;
    // Ce que les deux voies ont de commun, sur un tiers de seconde : leurs énergies, leur produit.
    double commun_ = 0, energies_[2] = {0, 0};
    msg::Largeur largeur_{1};
    std::vector<std::future<msg::Message>> ranges_;     // les samples qu'on range ou qu'on déplie, dans l'ordre des demandes
    std::optional<Boucle> boucle_;              // attrapée, et qui part à l'app un morceau à la fois
    int sondes_ = -1;                           // la tranche que l'app regarde
    bool spectres_ = false, onde_dite_ = false;
    int effets_ = -1;                           // celle dont elle veut le spectre avant ses effets
    bool effets_muets_ = true;
    int mesuree_ = -1;                          // celle dont elle veut les niveaux et les enveloppes
    bool etages_muets_ = true;
    std::optional<msg::Enveloppes> enveloppes_; // telles que l'app les sait ; rien : elle n'en sait rien
    bool charge_des_bras_ = false;
    std::array<std::uint64_t, TRANCHES> tops_des_bras_{};       // à la dernière fois, et la trame où c'était
    std::uint64_t trames_des_bras_ = 0;
    int charges_au_repos_ = 0;                  // celles qui restent à dire une fois que tout s'est tu
    mixage::Spectre spectre_;
    msg::Jouent jouent_dit_;
    msg::Baisses baisses_;
    msg::Modulations modulations_;
    msg::Position position_;
    sequence::Deroule deroule_dit_;
    msg::Voix voix_;
    // La suite, telle que l'app la sait : au silence, sans une voix.
    static constexpr std::size_t DE_PLUS = TRANCHES - PISTE_DE_PLUS;
    msg::VoixSuite voix_suite_{PISTE_DE_PLUS, std::vector<std::uint8_t>(DE_PLUS)};
    msg::JouentSuite jouent_suite_dit_;
    // Telles que l'app les sait : tant que rien n'est dit, la première, et aucune n'attend.
    msg::Variations variations_dites_ = variations_de({});
    msg::Cases cases_dites_ = cases_de({});
    msg::Tours tours_dits_ = tours_de({});
    msg::BaissesSuite baisses_suite_{PISTE_DE_PLUS, std::vector<msg::Courbe>(DE_PLUS, {std::vector<float>(EMPLACEMENTS)})};
    bool niveaux_suite_muets_ = true, spectres_suite_muets_ = true;
    Heure envoi_{}, charge_{}, derniere_vie_{};

    std::optional<Chantier> chantier_;
    std::unique_ptr<Export> export_;
    // L'impression qui se fait dans export_, à sa place : à qui répondre, et le fichier où l'autre processus met ses boucles.
    struct Impression {
        std::uint32_t jeton = 0;
        std::string vers;
    };
    std::optional<Impression> impression_;
    batterie::Ondes ondes_;                 // l'onde d'un fût, calculée dans un fil à elle

    plugins::Lieux lieux_;
    plugins::Liste liste_;
    plugins::Places places_;
    plugins::Rangement plugins_;
    plugins::Recherche recherche_;
    bool liste_ouverte_ = false, liste_a_jour_ = false;     // le fichier est lu ; les dossiers sont parcourus
    bool liste_demandee_ = false, tout_revoir_ = false;
    std::deque<msg::PluginEtatDit> etats_a_dire_;           // ils peuvent peser : un à la fois, quand l'app a lu le reste
};

}  // namespace atelier::lien
