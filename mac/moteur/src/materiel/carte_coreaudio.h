// TakoTakt Atelier : lire et régler un objet de Core Audio (une carte, un de ses flux), ce que la sortie (sortie_coreaudio) et
// l'entrée (entree_coreaudio) du Mac font pareil. « portee » : le côté de la carte, sortie ou entrée.
#pragma once

#include <cstddef>
#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include <CoreAudio/CoreAudio.h>
#include <CoreFoundation/CoreFoundation.h>

#include "materiel/sortie.h"

namespace atelier::materiel::carte {

inline AudioObjectPropertyAddress adresse(AudioObjectPropertySelector quoi,
                                   AudioObjectPropertyScope portee = kAudioObjectPropertyScopeGlobal) {
    return {quoi, portee, kAudioObjectPropertyElementMain};
}

template <typename T>
std::optional<T> lire(AudioObjectID objet, const AudioObjectPropertyAddress& a) {
    T v{};
    UInt32 taille = sizeof v;
    if (AudioObjectGetPropertyData(objet, &a, 0, nullptr, &taille, &v) != noErr || taille != sizeof v) return {};
    return v;
}

template <typename T>
std::vector<T> lire_liste(AudioObjectID objet, const AudioObjectPropertyAddress& a) {
    UInt32 taille = 0;
    if (AudioObjectGetPropertyDataSize(objet, &a, 0, nullptr, &taille) != noErr) return {};
    std::vector<T> v(taille / sizeof(T));
    if (v.empty() || AudioObjectGetPropertyData(objet, &a, 0, nullptr, &taille, v.data()) != noErr) return {};
    v.resize(taille / sizeof(T));
    return v;
}

template <typename T>
bool ecrire(AudioObjectID objet, const AudioObjectPropertyAddress& a, const T& v) {
    return AudioObjectSetPropertyData(objet, &a, 0, nullptr, sizeof v, &v) == noErr;
}

inline std::string lire_texte(AudioObjectID objet, AudioObjectPropertySelector quoi) {
    auto t = lire<CFStringRef>(objet, adresse(quoi));
    if (!t || *t == nullptr) return {};
    std::string s(static_cast<std::size_t>(CFStringGetMaximumSizeForEncoding(CFStringGetLength(*t), kCFStringEncodingUTF8)) + 1, 0);
    bool bon = CFStringGetCString(*t, s.data(), static_cast<CFIndex>(s.size()), kCFStringEncodingUTF8);
    CFRelease(*t);
    s.resize(bon ? s.find('\0') : 0);
    return s;
}

// Les canaux d'un côté, tous tampons compris.
inline std::uint32_t canaux_de(AudioObjectID carte, AudioObjectPropertyScope portee) {
    AudioObjectPropertyAddress a = adresse(kAudioDevicePropertyStreamConfiguration, portee);
    // Une AudioBufferList est de longueur variable : lue en octets, dans un tampon aligné.
    std::vector<std::uint64_t> brut;
    UInt32 taille = 0;
    if (AudioObjectGetPropertyDataSize(carte, &a, 0, nullptr, &taille) != noErr || taille < sizeof(UInt32)) return 0;
    brut.assign(taille / sizeof(std::uint64_t) + 1, 0);
    if (AudioObjectGetPropertyData(carte, &a, 0, nullptr, &taille, brut.data()) != noErr) return 0;
    const auto* l = reinterpret_cast<const AudioBufferList*>(brut.data());
    std::uint32_t n = 0;
    for (UInt32 i = 0; i < l->mNumberBuffers; i++) n += l->mBuffers[i].mNumberChannels;
    return n;
}

inline std::vector<Plage> plages_de(AudioObjectID carte) {
    std::vector<Plage> v;
    for (const AudioValueRange& r : lire_liste<AudioValueRange>(carte, adresse(kAudioDevicePropertyAvailableNominalSampleRates)))
        v.push_back({r.mMinimum, r.mMaximum});
    return v;
}

inline AudioObjectID celle_du_systeme(AudioObjectPropertyScope portee) {
    const AudioObjectPropertySelector quoi = portee == kAudioDevicePropertyScopeInput ? kAudioHardwarePropertyDefaultInputDevice : kAudioHardwarePropertyDefaultOutputDevice;
    return lire<AudioObjectID>(kAudioObjectSystemObject, adresse(quoi)).value_or(kAudioObjectUnknown);
}

inline AudioObjectID trouver(const std::string& id, AudioObjectPropertyScope portee) {
    if (id.empty()) return celle_du_systeme(portee);
    for (AudioObjectID c : lire_liste<AudioObjectID>(kAudioObjectSystemObject, adresse(kAudioHardwarePropertyDevices)))
        if (canaux_de(c, portee) > 0 && lire_texte(c, kAudioDevicePropertyDeviceUID) == id) return c;
    return kAudioObjectUnknown;
}

inline double frequence_de(AudioObjectID carte) {
    return lire<Float64>(carte, adresse(kAudioDevicePropertyNominalSampleRate)).value_or(0);
}

inline std::uint32_t bloc_de(AudioObjectID carte) {
    return lire<UInt32>(carte, adresse(kAudioDevicePropertyBufferFrameSize)).value_or(0);
}

// Ce rappel ne se sert pas de ce côté de la carte : on le dit avant de la faire tourner, et elle ne l'ouvre pas pour lui. Faux :
// il resterait ouvert. (Une sortie qui ne le dirait pas ouvrirait les entrées avec elle, et macOS demanderait le micro.)
inline bool sans_ce_cote(AudioObjectID carte, AudioDeviceIOProcID rappel, AudioObjectPropertyScope portee) {
    const AudioObjectPropertyAddress a = adresse(kAudioDevicePropertyIOProcStreamUsage, portee);
    const std::size_t flux =
        lire_liste<AudioObjectID>(carte, adresse(kAudioDevicePropertyStreams, portee)).size();
    if (flux == 0) return true;
    // De longueur variable, comme une AudioBufferList : un nombre par flux.
    const std::size_t taille = offsetof(AudioHardwareIOProcStreamUsage, mStreamIsOn) + flux * sizeof(UInt32);
    std::vector<std::uint64_t> brut(taille / sizeof(std::uint64_t) + 1, 0);
    auto* usage = reinterpret_cast<AudioHardwareIOProcStreamUsage*>(brut.data());
    usage->mIOProc = reinterpret_cast<void*>(rappel);
    usage->mNumberStreams = static_cast<UInt32>(flux);
    return AudioObjectSetPropertyData(carte, &a, 0, nullptr, static_cast<UInt32>(taille), usage) == noErr;
}

// Core Audio parle en 32 bits flottants, sauf une carte prise en exclusivité par une autre app. Ce que ce côté ajoute de retard à
// l'heure qu'il dit : ses convertisseurs, et son premier flux. Rien : il n'est pas en flottants.
inline std::optional<std::uint32_t> retard_de(AudioObjectID carte, AudioObjectPropertyScope portee) {
    const auto flux = lire_liste<AudioObjectID>(carte, adresse(kAudioDevicePropertyStreams, portee));
    std::uint32_t retard = lire<UInt32>(carte, adresse(kAudioDevicePropertyLatency, portee)).value_or(0);
    if (flux.empty()) return retard;
    const auto f = lire<AudioStreamBasicDescription>(flux[0], adresse(kAudioStreamPropertyVirtualFormat));
    if (f && (f->mFormatID != kAudioFormatLinearPCM || (f->mFormatFlags & kAudioFormatFlagIsFloat) == 0 || f->mBitsPerChannel != 32)) return std::nullopt;
    return retard + lire<UInt32>(flux[0], adresse(kAudioStreamPropertyLatency)).value_or(0);
}

}  // namespace atelier::materiel::carte
