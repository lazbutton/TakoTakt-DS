// TakoTakt Atelier : regarder un appareil MIDI de près, à la main, sans l'app. Lister les ports, écrire en clair ce
// qui arrive, allumer les pads d'un appareil, lui envoyer des octets.
//
// Il ouvre le vrai MIDI du Mac : aucun essai ne le lance. Ce qu'il fait s'essaie avec des ports écrits d'avance.
#pragma once

#include <atomic>
#include <cstdint>
#include <functional>
#include <mutex>
#include <span>
#include <string>
#include <utility>
#include <vector>

#include "materiel/midi.h"
#include "noyau/outils.h"

namespace atelier::outils {

// Un message en clair, puis ses octets : « canal 10  note 36 (C1) pressée, force 100  [99 24 64] ».
std::string en_clair(std::span<const std::uint8_t> message);

// Ce qui arrive, d'un fil à Core MIDI, en attendant que le nôtre l'écrive.
class Oreille final : public materiel::Reception {
public:
    struct Entendu {
        int entree = 0;
        std::uint64_t heure = 0;
        std::vector<std::uint8_t> octets;
    };
    void recu(int entree, const materiel::MessageMidi& m) override { ranger(entree, m.heure, {m.octets, m.nombre}); }
    void exclusif(int entree, std::uint64_t heure, std::span<const std::uint8_t> octets) override { ranger(entree, heure, octets); }
    void ports_changes() override { changes_.store(true); }

    std::vector<Entendu> prendre() {
        const std::lock_guard garde(verrou_);
        return std::exchange(entendus_, {});
    }
    bool ont_change() { return changes_.exchange(false); }

private:
    void ranger(int entree, std::uint64_t heure, std::span<const std::uint8_t> octets) {
        const std::lock_guard garde(verrou_);
        entendus_.push_back({entree, heure != 0 ? heure : tops_horloge(), {octets.begin(), octets.end()}});
    }
    std::mutex verrou_;
    std::vector<Entendu> entendus_;
    std::atomic<bool> changes_{false};
};

struct EtabliMidi {
    materiel::Midi& midi;
    Oreille& oreille;                                  // vit plus longtemps que les ports, qui l'appellent
    std::function<void(const std::string&)> dire;       // une ligne
    std::function<bool(double)> attendre;               // des secondes. Faux : on veut s'arrêter là
};
// Ce que demandent ces mots se lit-il ? Rien ne s'ouvre pour le savoir.
bool midi_compris(const std::vector<std::string>& mots);
// Le fait. Rend le code de sortie : 0, ou 1 si l'appareil n'est pas là.
int faire_midi(const std::vector<std::string>& mots, EtabliMidi& e);

// La commande « --midi », avec les ports du Mac.
bool commande_midi(int argc, char** argv, int& code);

}  // namespace atelier::outils
