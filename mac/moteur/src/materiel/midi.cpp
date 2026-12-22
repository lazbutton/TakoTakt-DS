// TakoTakt Atelier : les ports MIDI (voir midi.h).
#include "materiel/midi.h"

#include <memory>
#include <string>
#include <vector>

#include "materiel/midi_coremidi.h"

namespace atelier::materiel {

namespace {

// Aucun port : rien ne s'ouvre, rien n'arrive.
class SansMidi final : public Midi {
public:
    bool ouvrir(Reception&) override { return false; }
    std::vector<PortMidi> entrees() override { return {}; }
    std::vector<PortMidi> sorties() override { return {}; }
    bool brancher(const std::string&, int) override { return false; }
    void debrancher(const std::string&) override {}
    void envoyer(const std::string&, const MessageMidi&) override {}
};

}  // namespace

std::uint32_t mot_de(const MessageMidi& m) {
    const std::uint32_t sorte = m.octets[0] >= 0xF0 ? 1u : 2u;
    std::uint32_t mot = sorte << 28 | static_cast<std::uint32_t>(m.octets[0]) << 16;
    if (m.nombre > 1) mot |= static_cast<std::uint32_t>(m.octets[1] & 0x7F) << 8;
    if (m.nombre > 2) mot |= static_cast<std::uint32_t>(m.octets[2] & 0x7F);
    return mot;
}

std::unique_ptr<Midi> creer_midi(bool avec_son) {
    if (avec_son) return std::make_unique<MidiCoreMidi>();
    return std::make_unique<SansMidi>();
}

}  // namespace atelier::materiel
