// TakoTakt Atelier : les ports MIDI du Mac, vus du moteur. Deux existent : Core MIDI (midi_coremidi) et
// aucun (--sans-son : tous les essais). Un essai met à leur place une source écrite d'avance.
//
// Un port d'entrée appelle sa Reception depuis le fil de Core MIDI, message par message, chacun avec
// l'heure où il est arrivé. Le moteur ne crée aucun port visible des autres apps.
#pragma once

#include <cstddef>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace atelier::materiel {

// Un message d'un à trois octets (jamais de système exclusif), et son heure en tops de l'horloge de Mach.
struct MessageMidi {
    std::uint64_t heure = 0;
    std::uint8_t octets[3] = {0, 0, 0};
    std::uint8_t nombre = 0;
};

struct PortMidi {
    std::string id;             // ne change pas d'un branchement à l'autre
    std::string nom;
    bool reseau = false;        // une session MIDI réseau : la DS, un autre Mac, un iPad
};

class Reception {
public:
    virtual ~Reception() = default;
    // D'un fil à Core MIDI. « entree » : le numéro donné à brancher().
    virtual void recu(int entree, const MessageMidi& m) = 0;
    // Un port est arrivé ou parti.
    virtual void ports_changes() = 0;
};

class Midi {
public:
    virtual ~Midi() = default;
    // Rien ne s'ouvre avant. Faux : le Mac n'a pas de MIDI.
    virtual bool ouvrir(Reception& reception) = 0;
    virtual std::vector<PortMidi> entrees() = 0;
    virtual std::vector<PortMidi> sorties() = 0;
    // Écoute cette entrée, sous ce numéro ; ou ne l'écoute plus.
    virtual bool brancher(const std::string& id, int entree) = 0;
    virtual void debrancher(const std::string& id) = 0;
    // Le message part à son heure (elle peut être à venir).
    virtual void envoyer(const std::string& sortie, const MessageMidi& m) = 0;
};

// Les messages d'une suite de mots « Universal MIDI Packet », ce que donne Core MIDI. Ce qui n'est ni une
// note, ni un contrôle, ni l'horloge (l'exclusif, le MIDI 2) est sauté. « suite » reçoit chacun.
template <typename F>
void lire_mots(const std::uint32_t* mots, std::size_t n, std::uint64_t heure, F suite) {
    // La longueur d'un paquet, en mots, selon ses quatre premiers bits.
    static constexpr std::uint8_t LONGUEURS[16] = {1, 1, 1, 2, 2, 4, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4};
    for (std::size_t i = 0; i < n; i += LONGUEURS[mots[i] >> 28]) {
        const std::uint32_t mot = mots[i], sorte = mot >> 28;
        if (sorte != 1 && sorte != 2) continue;
        MessageMidi m;
        m.heure = heure;
        m.octets[0] = static_cast<std::uint8_t>(mot >> 16);
        m.octets[1] = static_cast<std::uint8_t>(mot >> 8 & 0x7F);
        m.octets[2] = static_cast<std::uint8_t>(mot & 0x7F);
        const int etat = m.octets[0];
        if (sorte == 1) {
            if (etat < 0xF1) continue;
            m.nombre = etat == 0xF2 ? 3 : (etat == 0xF1 || etat == 0xF3 ? 2 : 1);
        } else {
            if (etat < 0x80 || etat >= 0xF0) continue;
            m.nombre = (etat & 0xF0) == 0xC0 || (etat & 0xF0) == 0xD0 ? 2 : 3;
        }
        suite(m);
    }
}
// L'inverse : le mot d'un message.
std::uint32_t mot_de(const MessageMidi& m);

// Les ports du Mac, ou aucun (--sans-son).
std::unique_ptr<Midi> creer_midi(bool avec_son);

}  // namespace atelier::materiel
