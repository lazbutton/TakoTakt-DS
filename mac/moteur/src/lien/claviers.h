// TakoTakt Atelier : les claviers MIDI branchés au Mac, et ce que chacun joue.
//
// Deux fils : celui de Core MIDI (recu, ports_changes), message par message, et celui des ordres pour tout
// le reste. Un verrou les sépare ; le fil du son n'y touche jamais : ce qui est pour lui (les notes, l'horloge)
// part daté dans sequence/direct. Le reste (molettes, boutons) attend ici que le fil des ordres le prenne, qu'un
// tuyau réveille.
//
// Un appareil peut être aussi une surface de contrôle (surface) : certains de ses canaux, certains de ses boutons
// ne jouent rien et vont à l'app tels quels, pendant que ses touches jouent. Et l'app peut lui parler (envoyer).
//
// Un clavier jamais vu joue aussitôt : la piste choisie dans l'app, ou, pour une session réseau (la DS), la
// piste de son canal.
#pragma once

#include <array>
#include <atomic>
#include <bitset>
#include <cstddef>
#include <cstdint>
#include <map>
#include <memory>
#include <mutex>
#include <set>
#include <span>
#include <string>
#include <utility>
#include <vector>

#include "lien/gamme.h"
#include "materiel/midi.h"
#include "noyau/bloc.h"
#include "noyau/outils.h"
#include "protocole_gen.h"
#include "sequence/direct.h"

namespace atelier::lien {

// Où vont les notes d'une entrée : une piste (sa tranche), celle de leur canal, ou celle choisie dans l'app.
inline constexpr std::uint8_t VERS_LE_CANAL = 254;
inline constexpr std::uint8_t VERS_LA_CHOISIE = 255;

// Ce que le fil des ordres a à faire.
struct Geste {
    enum class Quoi : std::uint8_t {
        molette,        // tranche, numero : laquelle (reg::molette) ; valeur
        controle,       // entree, canal, numero, valeur (0 à 1) : un bouton, à dire à l'app
        note,           // tranche, numero : la note ; valeur : la vélocité. Seulement si « tout_ici »
        frappe,         // numero : le fût de la batterie ; valeur : la vélocité. De même
        surface,        // entree, heure, message : à dire à l'app tel quel
    };
    Quoi quoi = Quoi::molette;
    std::uint8_t tranche = 0, canal = 0, numero = 0;
    int entree = 0;
    float valeur = 0;
    std::uint64_t heure = 0;                    // en tops
    std::uint64_t apres = 0;                    // une surface qu'on relâche : les notes jouées avant elle
    std::uint8_t taille = 0;
    std::array<std::uint8_t, materiel::Exclusif::PLACE> message{};
};

class Claviers final : public materiel::Reception {
public:
    Claviers(std::unique_ptr<materiel::Midi> midi, sequence::Direct& direct);
    ~Claviers() override;
    Claviers(const Claviers&) = delete;
    Claviers& operator=(const Claviers&) = delete;

    // ---- Le fil des ordres.
    // Ouvre le MIDI du Mac et branche ses claviers. Rien ne s'ouvre avant.
    void ouvrir();
    void regler(const msg::MidiEntree& e);
    void sortie(const std::string& id);
    void surface(const msg::MidiSurface& s);
    void ramener(const msg::MidiGamme& g);
    // La tonalité du morceau.
    void gamme(const Gamme& g);
    // Des messages pour un appareil, bout à bout. Faux : ils ne se lisent pas, et rien n'est parti.
    bool envoyer(const std::string& sortie, std::span<const std::uint8_t> octets);
    static constexpr std::size_t ENVOI_MAX = 4096;
    void piste(std::uint8_t tranche);
    // Les pistes qui sont des kits, une par bit : un clavier y frappe des fûts.
    void kits(std::uint16_t lesquelles);
    // Le morceau est en EXT : l'horloge reçue passe.
    void suivre(bool externe);
    // La carte tourne. Fermée, seul ce qui la fait ouvrir se garde.
    void carte(bool ouverte);
    // La console mène seule (l'écoute d'Importer) : les notes passent par le fil des ordres, l'horloge ne passe pas.
    void tout_ici(bool oui);

    msg::MidiPorts ports();
    std::string nom_de(int entree) const;       // son identifiant, pour l'app
    bool tirer(Geste& g) noexcept { return gestes_.tirer(g); }
    // Un pad relâché se dit après les touches jouées avant lui : elles font le détour du fil du son, lui non. Vrai : il en
    // reste une à dire (note_dite) avant ce geste. Une note qui se perdrait ne le retient pas plus d'un quart de seconde.
    bool attend_une_note(const Geste& g);
    void note_dite();
    // Depuis la dernière fois : une note ou un départ attend que la carte s'ouvre ; les ports ont changé.
    bool veut_le_son() noexcept { return veut_le_son_.exchange(false); }
    bool ports_ont_change() noexcept { return ports_changes_.exchange(false); }
    // Branche ce qui est arrivé, oublie ce qui est parti (ses notes tenues se relâchent).
    void accorder();
    // L'horloge envoyée, à sa sortie ; les notes de chaque bras qui joue une machine, à la sienne.
    void porter();
    // Un bras joue une machine, ou n'en joue plus (piste.machine, piste.canal : de 0 à 15) ; et par quelle sortie.
    void machine(std::uint8_t tranche, bool oui, std::uint8_t canal);
    // Une molette du bras a tourné pendant que la carte est fermée : le fil du son ne le dirait pas.
    void molette(std::uint8_t tranche, std::uint8_t controle, double valeur);
    void port(std::uint8_t tranche, const std::string& sortie);
    // Une note y sonne : tenue à la main, elle garde la carte ouverte, bien qu'ici rien ne s'entende.
    bool sonne_dehors() const;
    // Un bras joue une machine : ses notes attendent d'être portées, la première comprise, que rien n'annonce.
    bool une_machine() const;
    // Ce qu'un bras vient d'y jouer, à dire à l'app. Faux : rien de neuf.
    bool tirer(msg::MachineJoue& m);
    bool est_une_machine(std::uint8_t tranche) const { return tranche < machines_.size() && machines_[tranche].joue; }
    std::uint8_t canal(std::uint8_t tranche) const { return machines_[tranche].canal; }
    // Se lit quand il y a quelque chose à prendre ; « vider » avant de le prendre.
    int reveil() const noexcept { return tuyau_[0]; }
    void vider() noexcept;

    // ---- Le fil de Core MIDI.
    void recu(int entree, const materiel::MessageMidi& m) override;
    void exclusif(int entree, std::uint64_t heure, std::span<const std::uint8_t> octets) override;
    void ports_changes() override;

    // Le fût que frappe une note, dans un kit : les notes General MIDI des fûts ; à partir de C3, une touche blanche par
    // fût, comme au clavier du Mac ; plus bas, comme la DS.
    static std::uint8_t fut_de(std::uint8_t note);

private:
    struct Choix {
        bool active = true, horloge = true;
        std::uint8_t vers = VERS_LA_CHOISIE;
    };
    // Ce qui, d'une entrée, ne joue pas et va à l'app ; et si ce qui joue se ramène dans la gamme.
    struct Role {
        std::uint16_t canaux = 0;
        std::bitset<128> controles;
        bool ramener = false;
        bool surface() const { return canaux != 0 || controles.any(); }
        bool prend(const materiel::MessageMidi& m) const {
            return (canaux >> (m.octets[0] & 15) & 1) != 0 || ((m.octets[0] & 0xF0) == 0xB0 && controles[m.octets[1] & 0x7F]);
        }
    };
    // Une entrée branchée. Son numéro est sa place : il ne resservira pas.
    struct Entree {
        std::string id;
        bool la = false;
        Choix choix;
        Role role;
        // Par canal : la piste où sonne chaque touche tenue (plus un ; 0 : aucune), la note qu'elle y joue, celles
        // que garde la pédale.
        std::array<std::array<std::uint8_t, 128>, 16> tenues{};
        std::array<std::array<std::uint8_t, 128>, 16> jouees{};
        std::array<std::array<bool, 128>, 16> gardees{};
        std::array<bool, 16> pedale{};
    };

    // Un bras qui joue une machine. Ce qui y sonne est noté une seconde fois ici, tel qu'il est parti : le fil du son peut
    // s'être arrêté, le port avoir changé. Ces notes-là finissent alors d'ici (finir_dehors).
    struct Machine {
        bool joue = false;
        std::uint8_t canal = 0;
        std::string port;
        std::bitset<128> sonnent;
        std::uint8_t canal_qui_sonne = 0;
        std::uint64_t derniere = 0;     // l'heure de son dernier message, en tops : elle peut être à venir
        // Ce que l'app en montre, port branché ou pas : les notes qu'elle joue, et ce qu'il y a de neuf à dire.
        std::bitset<128> jouees;
        msg::MachineJoue neuf;
        bool a_dire = false;
    };
    bool la(const std::string& sortie) const;
    static void noter(Machine& x, const sequence::VersUneMachine& v);
    void finir_dehors(Machine& x);
    // Ce qu'un moteur d'avant, ou un câble retiré, a pu y laisser sonner : à chaque machine qu'on n'a pas encore relâchée.
    void relacher_les_machines();

    Choix choix_de(const materiel::PortMidi& p) const;
    std::uint8_t piste_de(const Entree& e, int canal) const;
    void jouer(Entree& e, int canal, const materiel::MessageMidi& m, std::uint64_t heure);
    void relacher(Entree& e, int canal, std::uint8_t note, std::uint64_t heure);
    void finir(std::uint8_t piste, std::uint8_t note, std::uint64_t heure);
    static bool sonne(const Entree& e, int canal, std::uint8_t piste, std::uint8_t note);
    void tenir_ce_role(Entree& e, const Role& r);
    void a_l_app(int entree, std::uint64_t heure, std::span<const std::uint8_t> octets);
    void tout_relacher(Entree& e, int canal, std::uint64_t heure);
    void controler(Entree& e, int entree, int canal, const materiel::MessageMidi& m, std::uint64_t heure);
    void horloge(Entree& e, int entree, const materiel::MessageMidi& m, std::uint64_t heure);
    void pousser(const Geste& g);
    void donner(const sequence::Recu& r);
    // La carte doit s'ouvrir. Une note le redemande à chaque fois ; l'horloge, qui bat sans cesse, non : une carte
    // qui ne s'ouvre pas le dirait cinquante fois par seconde.
    void sonner();
    void sonner_pour_l_horloge(std::uint64_t heure);
    void reveiller() noexcept;

    sequence::Direct& direct_;
    int tuyau_[2] = {-1, -1};
    std::atomic<bool> veut_le_son_{false}, ports_changes_{false}, reveille_{false};
    static constexpr std::size_t GESTES = 1024;
    File<Geste> gestes_{GESTES};

    mutable std::mutex verrou_;
    // Sous le verrou.
    std::vector<std::unique_ptr<Entree>> entrees_;
    std::map<std::string, Choix> choix_;        // ce que l'app a dit, même d'un clavier absent
    std::map<std::string, Role> roles_;         // de même
    Gamme gamme_;
    std::uint8_t piste_ = 0;
    std::uint16_t kits_ = 1u << PISTE_BATTERIE;
    bool externe_ = false, ouverte_ = false, attend_ = false, tout_ici_ = false;
    int meneuse_ = -1;                          // l'entrée dont on suit l'horloge
    std::uint64_t battue_ = 0;                  // sa dernière impulsion
    std::uint64_t demandee_ = 0;                // la dernière fois qu'elle a demandé la carte
    std::uint64_t donnees_ = 0, dites_ = 0;     // les notes données au fil du son, et celles que l'app a apprises

    // Au fil des ordres.
    bool midi_ouvert_ = false;
    std::string sortie_;
    std::array<Machine, TRANCHES> machines_;
    std::vector<std::string> sorties_la_;                       // les sorties branchées
    std::set<std::pair<std::string, std::uint8_t>> relachees_;  // un port et un canal
    std::uint64_t seconde_;                     // en tops
    // En dernier : à sa mort, plus aucun message n'arrive.
    std::unique_ptr<materiel::Midi> midi_;
};

}  // namespace atelier::lien
