// TakoTakt Atelier : les ports MIDI du Mac, vus du moteur. Deux existent : Core MIDI (midi_coremidi) et
// aucun (--sans-son : tous les essais). Un essai met à leur place une source écrite d'avance.
//
// Un port d'entrée appelle sa Reception depuis le fil de Core MIDI, message par message, chacun avec
// l'heure où il est arrivé. Le moteur ne crée aucun port visible des autres apps.
#pragma once

#include <algorithm>
#include <array>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <span>
#include <string>
#include <vector>

namespace atelier::materiel {

// Un message d'un à trois octets (un exclusif passe autrement), et son heure en tops de l'horloge de Mach.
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
    // Un message exclusif entier, de F0 à F7 : ce que disent d'eux-mêmes certains contrôleurs.
    virtual void exclusif(int /*entree*/, std::uint64_t /*heure*/, std::span<const std::uint8_t> /*octets*/) {}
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
    // Des messages entiers, bout à bout (decouper les a lus), qui partent tout de suite et dans l'ordre. L'appareil
    // vient d'être débranché : ils se perdent, sans un mot.
    virtual void envoyer(const std::string& sortie, std::span<const std::uint8_t> octets) = 0;
};

// Ce que prend un message d'après son octet d'état, celui-ci compris. 0 : l'exclusif, qui va jusqu'à F7, ou un
// octet qui ne commence rien.
constexpr std::size_t longueur(std::uint8_t etat) {
    if (etat < 0x80) return 0;
    if (etat < 0xF0) return (etat & 0xF0) == 0xC0 || (etat & 0xF0) == 0xD0 ? 2 : 3;
    constexpr std::uint8_t SYSTEME[16] = {0, 2, 3, 2, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1};
    return SYSTEME[etat & 15];
}

// Des messages bout à bout, un par un : « suite » reçoit les octets de chacun. Faux dès qu'un message ne se lit
// pas (coupé, sans octet d'état, un exclusif sans fin) ; ceux d'avant ont été donnés.
template <typename F>
bool decouper(std::span<const std::uint8_t> octets, F suite) {
    while (!octets.empty()) {
        std::size_t n = longueur(octets[0]);
        const bool exclusif = octets[0] == 0xF0;
        if (exclusif)
            for (n = 1; n <= octets.size() && (n == 1 || octets[n - 1] != 0xF7);) n++;
        if (n == 0 || n > octets.size()) return false;
        const auto donnees = octets.subspan(1, exclusif ? n - 2 : n - 1);
        if (std::any_of(donnees.begin(), donnees.end(), [](std::uint8_t o) { return o > 0x7F; })) return false;
        suite(octets.first(n));
        octets = octets.subspan(n);
    }
    return true;
}

// Un exclusif reçu, que Core MIDI donne par morceaux de six octets au plus. Plus long que la place : perdu.
class Exclusif {
public:
    static constexpr std::size_t PLACE = 128;
    // Un paquet de deux mots. Vrai : l'exclusif est entier, lu() le rend de F0 à F7.
    bool ajouter(std::uint32_t mot, std::uint32_t suite) {
        const std::uint32_t quoi = mot >> 20 & 15;          // 0 : entier ; 1 : le début ; 2 : la suite ; 3 : la fin
        const std::uint32_t combien = std::min(mot >> 16 & 15, 6u);
        if (quoi > 3) return false;
        if (quoi < 2) {
            octets_[0] = 0xF0;
            n_ = 1;
        } else if (n_ == 0) {
            return false;
        }
        for (std::uint32_t i = 0; i < combien; i++) {
            const std::uint32_t o = i < 2 ? mot >> (8 - 8 * i) : suite >> (40 - 8 * i);
            if (n_ >= PLACE - 1) {
                n_ = 0;
                return false;
            }
            octets_[n_++] = static_cast<std::uint8_t>(o & 0x7F);
        }
        if (quoi == 1 || quoi == 2) return false;
        octets_[n_] = 0xF7;
        lu_ = n_ + 1;
        n_ = 0;
        return true;
    }
    std::span<const std::uint8_t> lu() const { return {octets_.data(), lu_}; }

private:
    std::array<std::uint8_t, PLACE> octets_{};
    std::size_t n_ = 0, lu_ = 0;
};

// Les messages d'une suite de mots « Universal MIDI Packet », ce que donne Core MIDI. « suite » reçoit chacun ;
// « exclusif », les paquets d'un message exclusif, deux mots à la fois. Le MIDI 2 et le reste sont sautés.
template <typename F, typename G>
void lire_mots(const std::uint32_t* mots, std::size_t n, std::uint64_t heure, F suite, G exclusif) {
    // La longueur d'un paquet, en mots, selon ses quatre premiers bits.
    static constexpr std::uint8_t LONGUEURS[16] = {1, 1, 1, 2, 2, 4, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4};
    for (std::size_t i = 0; i < n; i += LONGUEURS[mots[i] >> 28]) {
        const std::uint32_t mot = mots[i], sorte = mot >> 28;
        if (sorte == 3 && i + 1 < n) exclusif(mot, mots[i + 1]);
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
template <typename F>
void lire_mots(const std::uint32_t* mots, std::size_t n, std::uint64_t heure, F suite) {
    lire_mots(mots, n, heure, suite, [](std::uint32_t, std::uint32_t) {});
}
// L'inverse : le mot d'un message ; et les mots d'un message quelconque, exclusif compris, ajoutés à « mots ».
std::uint32_t mot_de(const MessageMidi& m);
void mots_de(std::span<const std::uint8_t> message, std::vector<std::uint32_t>& mots);

// Les ports du Mac, ou aucun (--sans-son).
std::unique_ptr<Midi> creer_midi(bool avec_son);

}  // namespace atelier::materiel
