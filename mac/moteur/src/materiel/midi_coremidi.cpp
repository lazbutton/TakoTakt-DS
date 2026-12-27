// TakoTakt Atelier : les ports MIDI du Mac, par Core MIDI (voir midi_coremidi.h).
#include "materiel/midi_coremidi.h"

#include <cstddef>
#include <cstdint>
#include <span>
#include <string>
#include <vector>

#include <CoreFoundation/CoreFoundation.h>

namespace atelier::materiel {

namespace {

std::string texte(MIDIObjectRef objet, CFStringRef quoi) {
    CFStringRef t = nullptr;
    if (MIDIObjectGetStringProperty(objet, quoi, &t) != noErr || t == nullptr) return {};
    std::string s(static_cast<std::size_t>(CFStringGetMaximumSizeForEncoding(CFStringGetLength(t), kCFStringEncodingUTF8)) + 1, 0);
    const bool bon = CFStringGetCString(t, s.data(), static_cast<CFIndex>(s.size()), kCFStringEncodingUTF8);
    CFRelease(t);
    s.resize(bon ? s.find('\0') : 0);
    return s;
}

// Le numéro que Core MIDI garde à ce port, d'un branchement à l'autre.
std::string id_de(MIDIEndpointRef port) {
    SInt32 n = 0;
    return MIDIObjectGetIntegerProperty(port, kMIDIPropertyUniqueID, &n) == noErr ? std::to_string(n) : std::string{};
}

PortMidi port_de(MIDIEndpointRef p) {
    // Le pilote des sessions réseau d'Apple.
    const bool reseau = texte(p, kMIDIPropertyDriverOwner) == "com.apple.AppleMIDIRTPDriver";
    return {id_de(p), texte(p, kMIDIPropertyDisplayName), reseau};
}

using Compter = ItemCount (*)();
using Prendre = MIDIEndpointRef (*)(ItemCount);

std::vector<PortMidi> lister(Compter compter, Prendre prendre) {
    std::vector<PortMidi> v;
    for (ItemCount i = 0; i < compter(); i++)
        if (PortMidi p = port_de(prendre(i)); !p.id.empty()) v.push_back(p);
    return v;
}

MIDIEndpointRef trouver(const std::string& id, Compter compter, Prendre prendre) {
    for (ItemCount i = 0; i < compter(); i++)
        if (const MIDIEndpointRef p = prendre(i); id_de(p) == id) return p;
    return 0;
}

}  // namespace

MidiCoreMidi::~MidiCoreMidi() {
    // Les ports d'abord : plus aucun message n'arrive à la Reception, qui part après nous.
    if (entree_ != 0) MIDIPortDispose(entree_);
    if (sortie_ != 0) MIDIPortDispose(sortie_);
    if (client_ != 0) MIDIClientDispose(client_);
}

bool MidiCoreMidi::ouvrir(Reception& reception) {
    if (client_ != 0) return true;
    Reception* vers = &reception;
    if (MIDIClientCreateWithBlock(CFSTR("TakoTakt Atelier"), &client_, ^(const MIDINotification* n) {
          if (n->messageID == kMIDIMsgSetupChanged) vers->ports_changes();
        }) != noErr) {
        client_ = 0;
        return false;
    }
    // Core MIDI voudrait que rien n'attende dans son fil, parce qu'il sert peut-être aussi celui du son d'une
    // app qui l'appelle. Ici ce fil n'est qu'à nous : il prend un verrou, tenu le temps de ranger un message.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfunction-effects"
    const OSStatus e = MIDIInputPortCreateWithProtocol(client_, CFSTR("Claviers"), kMIDIProtocol_1_0, &entree_,
                                                       ^(const MIDIEventList* liste, void* qui) {
                                                         const int entree = static_cast<int>(reinterpret_cast<std::intptr_t>(qui));
                                                         const MIDIEventPacket* p = &liste->packet[0];
                                                         for (UInt32 i = 0; i < liste->numPackets; i++) {
                                                             lire_mots(p->words, p->wordCount, p->timeStamp,
                                                                       [&](const MessageMidi& m) { vers->recu(entree, m); },
                                                                       [&](std::uint32_t mot, std::uint32_t suite) {
                                                                           Exclusif& x = exclusifs_[entree];
                                                                           if (x.ajouter(mot, suite)) vers->exclusif(entree, p->timeStamp, x.lu());
                                                                       });
                                                             p = MIDIEventPacketNext(p);
                                                         }
                                                       });
#pragma clang diagnostic pop
    if (e != noErr) entree_ = 0;
    if (MIDIOutputPortCreate(client_, CFSTR("Appareils"), &sortie_) != noErr) sortie_ = 0;
    return entree_ != 0;
}

std::vector<PortMidi> MidiCoreMidi::entrees() {
    if (client_ == 0) return {};
    return lister(MIDIGetNumberOfSources, MIDIGetSource);
}

std::vector<PortMidi> MidiCoreMidi::sorties() {
    if (client_ == 0) return {};
    return lister(MIDIGetNumberOfDestinations, MIDIGetDestination);
}

bool MidiCoreMidi::brancher(const std::string& id, int entree) {
    const MIDIEndpointRef p = entree_ == 0 ? 0 : trouver(id, MIDIGetNumberOfSources, MIDIGetSource);
    if (p == 0 || MIDIPortConnectSource(entree_, p, reinterpret_cast<void*>(static_cast<std::intptr_t>(entree))) != noErr) return false;
    branchees_[id] = p;
    return true;
}

void MidiCoreMidi::debrancher(const std::string& id) {
    const auto i = branchees_.find(id);
    if (i == branchees_.end()) return;
    MIDIPortDisconnectSource(entree_, i->second);
    branchees_.erase(i);
}

void MidiCoreMidi::envoyer(const std::string& sortie, const MessageMidi& m) {
    const MIDIEndpointRef p = sortie_ == 0 ? 0 : trouver(sortie, MIDIGetNumberOfDestinations, MIDIGetDestination);
    if (p == 0) return;
    MIDIEventList liste;
    MIDIEventPacket* paquet = MIDIEventListInit(&liste, kMIDIProtocol_1_0);
    const UInt32 mot = mot_de(m);
    if (MIDIEventListAdd(&liste, sizeof liste, paquet, m.heure, 1, &mot) != nullptr) MIDISendEventList(sortie_, p, &liste);
}

void MidiCoreMidi::envoyer(const std::string& sortie, std::span<const std::uint8_t> octets) {
    const MIDIEndpointRef p = sortie_ == 0 ? 0 : trouver(sortie, MIDIGetNumberOfDestinations, MIDIGetDestination);
    if (p == 0) return;
    // Débranché entre-temps, l'envoi rend une erreur : rien à en faire, les ports changés se disent d'eux-mêmes.
    en_listes(octets, [&](const MIDIEventList* liste) { MIDISendEventList(sortie_, p, liste); });
}

}  // namespace atelier::materiel
