// TakoTakt Atelier : les ports MIDI du Mac, par Core MIDI. Aucun essai ne l'ouvre : ce qu'elle lit
// (lire_mots) et ce qu'on en fait (lien/claviers) s'essaient avec des messages écrits d'avance.
//
// Elle est cliente de Core MIDI, avec un port pour écouter et un pour envoyer. Ni l'un ni l'autre ne se
// voit des autres apps : seules des « sources » et des « destinations » virtuelles se verraient.
#pragma once

#include <cstddef>
#include <cstdint>
#include <map>
#include <span>
#include <string>
#include <vector>

#include <CoreMIDI/CoreMIDI.h>

#include "materiel/midi.h"

namespace atelier::materiel {

// Des messages entiers, bout à bout, rangés dans des listes de Core MIDI, toutes à l'heure zéro : tout de suite.
// « suite » reçoit chaque liste pleine, dans l'ordre. (À part de l'envoi : elle s'essaie sans ouvrir de port.)
template <typename F>
void en_listes(std::span<const std::uint8_t> octets, F suite) {
    alignas(MIDIEventList) std::byte place[4096];
    auto* liste = reinterpret_cast<MIDIEventList*>(place);
    MIDIEventPacket* paquet = MIDIEventListInit(liste, kMIDIProtocol_1_0);
    bool vide = true;
    std::vector<std::uint32_t> mots;
    decouper(octets, [&](std::span<const std::uint8_t> m) {
        mots.clear();
        mots_de(m, mots);
        // Un paquet de l'exclusif fait deux mots, qui ne se séparent pas.
        const std::size_t pas = m[0] == 0xF0 ? 2 : 1;
        for (std::size_t i = 0; i < mots.size(); i += pas) {
            const auto* ici = reinterpret_cast<const UInt32*>(mots.data() + i);
            MIDIEventPacket* apres = MIDIEventListAdd(liste, sizeof place, paquet, 0, pas, ici);
            if (apres == nullptr) {
                suite(liste);
                paquet = MIDIEventListInit(liste, kMIDIProtocol_1_0);
                apres = MIDIEventListAdd(liste, sizeof place, paquet, 0, pas, ici);
            }
            paquet = apres;
            vide = false;
        }
    });
    if (!vide) suite(liste);
}

class MidiCoreMidi final : public Midi {
public:
    MidiCoreMidi() = default;
    ~MidiCoreMidi() override;
    MidiCoreMidi(const MidiCoreMidi&) = delete;
    MidiCoreMidi& operator=(const MidiCoreMidi&) = delete;

    bool ouvrir(Reception& reception) override;
    std::vector<PortMidi> entrees() override;
    std::vector<PortMidi> sorties() override;
    bool brancher(const std::string& id, int entree) override;
    void debrancher(const std::string& id) override;
    void envoyer(const std::string& sortie, const MessageMidi& m) override;
    void envoyer(const std::string& sortie, std::span<const std::uint8_t> octets) override;

private:
    MIDIClientRef client_ = 0;
    MIDIPortRef entree_ = 0, sortie_ = 0;
    std::map<std::string, MIDIEndpointRef> branchees_;
    std::map<int, Exclusif> exclusifs_;         // par entrée ; au fil de Core MIDI, seul à y toucher
};

}  // namespace atelier::materiel
