// TakoTakt Atelier : les ports MIDI du Mac, par Core MIDI. Aucun essai ne l'ouvre : ce qu'elle lit
// (lire_mots) et ce qu'on en fait (lien/claviers) s'essaient avec des messages écrits d'avance.
//
// Elle est cliente de Core MIDI, avec un port pour écouter et un pour envoyer. Ni l'un ni l'autre ne se
// voit des autres apps : seules des « sources » et des « destinations » virtuelles se verraient.
#pragma once

#include <map>
#include <string>
#include <vector>

#include <CoreMIDI/CoreMIDI.h>

#include "materiel/midi.h"

namespace atelier::materiel {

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

private:
    MIDIClientRef client_ = 0;
    MIDIPortRef entree_ = 0, sortie_ = 0;
    std::map<std::string, MIDIEndpointRef> branchees_;
};

}  // namespace atelier::materiel
