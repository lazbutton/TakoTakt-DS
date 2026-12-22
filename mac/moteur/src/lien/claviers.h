// TakoTakt Atelier : les claviers MIDI branchés au Mac, et ce que chacun joue.
//
// Deux fils : celui de Core MIDI (recu, ports_changes), message par message, et celui des ordres pour tout
// le reste. Un verrou les sépare ; le fil du son n'y touche jamais : ce qui est pour lui (les notes, l'horloge)
// part daté dans sequence/direct. Le reste (molettes, boutons) attend ici que le fil des ordres le prenne, qu'un
// tuyau réveille.
//
// Un clavier jamais vu joue aussitôt : la piste choisie dans l'app, ou, pour une session réseau (la DS), la
// piste de son canal.
#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

#include "materiel/midi.h"
#include "noyau/bloc.h"
#include "noyau/outils.h"
#include "protocole_gen.h"
#include "sequence/direct.h"

namespace atelier::lien {

// Où vont les notes d'une entrée : une piste (0 à 4), celle de leur canal, ou celle choisie dans l'app.
inline constexpr std::uint8_t VERS_LE_CANAL = 254;
inline constexpr std::uint8_t VERS_LA_CHOISIE = 255;

// Ce que le fil des ordres a à faire.
struct Geste {
    enum class Quoi : std::uint8_t {
        molette,        // tranche, numero : laquelle (reg::molette) ; valeur
        controle,       // entree, canal, numero, valeur (0 à 1) : un bouton, à dire à l'app
        note,           // tranche, numero : la note ; valeur : la vélocité. Seulement si « tout_ici »
        frappe,         // numero : le fût ; valeur : la vélocité. De même
    };
    Quoi quoi = Quoi::molette;
    std::uint8_t tranche = 0, canal = 0, numero = 0;
    int entree = 0;
    float valeur = 0;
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
    void piste(std::uint8_t tranche);
    // Le morceau est en EXT : l'horloge reçue passe.
    void suivre(bool externe);
    // La carte tourne. Fermée, seul ce qui la fait ouvrir se garde.
    void carte(bool ouverte);
    // La console mène seule (l'écoute d'Importer) : les notes passent par le fil des ordres, l'horloge ne passe pas.
    void tout_ici(bool oui);

    msg::MidiPorts ports();
    std::string nom_de(int entree) const;       // son identifiant, pour l'app
    bool tirer(Geste& g) noexcept { return gestes_.tirer(g); }
    // Depuis la dernière fois : une note ou un départ attend que la carte s'ouvre ; les ports ont changé.
    bool veut_le_son() noexcept { return veut_le_son_.exchange(false); }
    bool ports_ont_change() noexcept { return ports_changes_.exchange(false); }
    // Branche ce qui est arrivé, oublie ce qui est parti (ses notes tenues se relâchent).
    void accorder();
    // L'horloge envoyée, à sa sortie.
    void porter();
    // Se lit quand il y a quelque chose à prendre ; « vider » avant de le prendre.
    int reveil() const noexcept { return tuyau_[0]; }
    void vider() noexcept;

    // ---- Le fil de Core MIDI.
    void recu(int entree, const materiel::MessageMidi& m) override;
    void ports_changes() override;

    // Le fût que frappe une note : les notes General MIDI des fûts ; à partir de C3, une touche blanche par
    // fût, comme au clavier du Mac ; plus bas, comme la DS.
    static std::uint8_t fut_de(std::uint8_t note);

private:
    struct Choix {
        bool active = true, horloge = true;
        std::uint8_t vers = VERS_LA_CHOISIE;
    };
    // Une entrée branchée. Son numéro est sa place : il ne resservira pas.
    struct Entree {
        std::string id;
        bool la = false;
        Choix choix;
        // Par canal : la piste où sonne chaque note tenue (plus un ; 0 : aucune), celles que garde la pédale.
        std::array<std::array<std::uint8_t, 128>, 16> tenues{};
        std::array<std::array<bool, 128>, 16> gardees{};
        std::array<bool, 16> pedale{};
    };

    Choix choix_de(const materiel::PortMidi& p) const;
    std::uint8_t piste_de(const Entree& e, int canal) const;
    void jouer(Entree& e, int canal, const materiel::MessageMidi& m, std::uint64_t heure);
    void relacher(Entree& e, int canal, std::uint8_t note, std::uint64_t heure);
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
    File<Geste> gestes_{1024};

    mutable std::mutex verrou_;
    // Sous le verrou.
    std::vector<std::unique_ptr<Entree>> entrees_;
    std::map<std::string, Choix> choix_;        // ce que l'app a dit, même d'un clavier absent
    std::uint8_t piste_ = 0;
    bool externe_ = false, ouverte_ = false, attend_ = false, tout_ici_ = false;
    int meneuse_ = -1;                          // l'entrée dont on suit l'horloge
    std::uint64_t battue_ = 0;                  // sa dernière impulsion
    std::uint64_t demandee_ = 0;                // la dernière fois qu'elle a demandé la carte

    // Au fil des ordres.
    bool midi_ouvert_ = false;
    std::string sortie_;
    std::uint64_t seconde_;                     // en tops
    // En dernier : à sa mort, plus aucun message n'arrive.
    std::unique_ptr<materiel::Midi> midi_;
};

}  // namespace atelier::lien
