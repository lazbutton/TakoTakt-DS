// TakoTakt Atelier : la sortie Core Audio (voir sortie_coreaudio.h).
#include "materiel/sortie_coreaudio.h"

#include <os/workgroup.h>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <optional>
#include <thread>

#include <CoreFoundation/CoreFoundation.h>

namespace atelier::materiel {

namespace {

AudioObjectPropertyAddress adresse(AudioObjectPropertySelector quoi,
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

std::string lire_texte(AudioObjectID objet, AudioObjectPropertySelector quoi) {
    auto t = lire<CFStringRef>(objet, adresse(quoi));
    if (!t || *t == nullptr) return {};
    std::string s(static_cast<std::size_t>(CFStringGetMaximumSizeForEncoding(CFStringGetLength(*t), kCFStringEncodingUTF8)) + 1, 0);
    bool bon = CFStringGetCString(*t, s.data(), static_cast<CFIndex>(s.size()), kCFStringEncodingUTF8);
    CFRelease(*t);
    s.resize(bon ? s.find('\0') : 0);
    return s;
}

// Les canaux de sortie, tous tampons compris.
std::uint32_t canaux_de(AudioObjectID carte) {
    AudioObjectPropertyAddress a = adresse(kAudioDevicePropertyStreamConfiguration, kAudioDevicePropertyScopeOutput);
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

std::vector<Plage> plages_de(AudioObjectID carte) {
    std::vector<Plage> v;
    for (const AudioValueRange& r : lire_liste<AudioValueRange>(carte, adresse(kAudioDevicePropertyAvailableNominalSampleRates)))
        v.push_back({r.mMinimum, r.mMaximum});
    return v;
}

AudioObjectID celle_du_systeme() {
    return lire<AudioObjectID>(kAudioObjectSystemObject, adresse(kAudioHardwarePropertyDefaultOutputDevice))
        .value_or(kAudioObjectUnknown);
}

AudioObjectID trouver(const std::string& id) {
    if (id.empty()) return celle_du_systeme();
    for (AudioObjectID c : lire_liste<AudioObjectID>(kAudioObjectSystemObject, adresse(kAudioHardwarePropertyDevices)))
        if (canaux_de(c) > 0 && lire_texte(c, kAudioDevicePropertyDeviceUID) == id) return c;
    return kAudioObjectUnknown;
}

double frequence_de(AudioObjectID carte) {
    return lire<Float64>(carte, adresse(kAudioDevicePropertyNominalSampleRate)).value_or(0);
}

std::uint32_t bloc_de(AudioObjectID carte) {
    return lire<UInt32>(carte, adresse(kAudioDevicePropertyBufferFrameSize)).value_or(0);
}

// Une carte qui a aussi des entrées les ouvrirait avec la sortie, et macOS demanderait le micro. On
// ne s'en sert pas : on le dit avant de la faire tourner. Faux : elles resteraient ouvertes.
bool sans_entrees(AudioObjectID carte, AudioDeviceIOProcID rappel) {
    const AudioObjectPropertyAddress a = adresse(kAudioDevicePropertyIOProcStreamUsage, kAudioDevicePropertyScopeInput);
    const std::size_t flux =
        lire_liste<AudioObjectID>(carte, adresse(kAudioDevicePropertyStreams, kAudioDevicePropertyScopeInput)).size();
    if (flux == 0) return true;
    // De longueur variable, comme une AudioBufferList : un nombre par flux.
    const std::size_t taille = offsetof(AudioHardwareIOProcStreamUsage, mStreamIsOn) + flux * sizeof(UInt32);
    std::vector<std::uint64_t> brut(taille / sizeof(std::uint64_t) + 1, 0);
    auto* usage = reinterpret_cast<AudioHardwareIOProcStreamUsage*>(brut.data());
    usage->mIOProc = reinterpret_cast<void*>(rappel);
    usage->mNumberStreams = static_cast<UInt32>(flux);
    return AudioObjectSetPropertyData(carte, &a, 0, nullptr, static_cast<UInt32>(taille), usage) == noErr;
}

constexpr AudioObjectPropertySelector GUETS_SYSTEME[] = {kAudioHardwarePropertyDevices,
                                                         kAudioHardwarePropertyDefaultOutputDevice};
constexpr AudioObjectPropertySelector GUETS_CARTE[] = {kAudioDevicePropertyDeviceIsAlive,
                                                       kAudioDevicePropertyNominalSampleRate, kAudioDeviceProcessorOverload};

}  // namespace

void remplir_tampons(AudioBufferList* tampons, Canaux canaux, Rappel& rappel) noexcept [[clang::nonblocking]] {
    Voie g, d;
    std::size_t trames = 0;
    std::uint32_t avant = 0;
    for (UInt32 i = 0; i < tampons->mNumberBuffers; i++) {
        AudioBuffer& t = tampons->mBuffers[i];
        const std::uint32_t n = t.mNumberChannels;
        auto* son = static_cast<float*>(t.mData);
        if (n == 0 || son == nullptr) continue;
        const std::size_t valeurs = t.mDataByteSize / sizeof(float);
        for (std::size_t k = 0; k < valeurs; k++) son[k] = 0;
        trames = valeurs / n;
        if (canaux.gauche > avant && canaux.gauche <= avant + n) g = {son + (canaux.gauche - avant - 1), n};
        if (canaux.droite > avant && canaux.droite <= avant + n) d = {son + (canaux.droite - avant - 1), n};
        avant += n;
    }
    rappel.remplir(g, d, trames);
}

SortieCoreAudio::SortieCoreAudio() = default;

SortieCoreAudio::~SortieCoreAudio() { fermer(); }

std::vector<Description> SortieCoreAudio::lister() {
    std::vector<Description> v;
    for (AudioObjectID c : lire_liste<AudioObjectID>(kAudioObjectSystemObject, adresse(kAudioHardwarePropertyDevices))) {
        if (canaux_de(c) == 0 || lire<UInt32>(c, adresse(kAudioDevicePropertyIsHidden)).value_or(0) != 0) continue;
        v.push_back({lire_texte(c, kAudioDevicePropertyDeviceUID), lire_texte(c, kAudioObjectPropertyName),
                     frequences_usuelles(plages_de(c))});
    }
    return v;
}

Ouverte SortieCoreAudio::prevue(const Choix& choix) {
    AudioObjectID c = trouver(choix.id);
    if (c == kAudioObjectUnknown) return {};
    double f = choix.frequence > 0 ? frequence_retenue(choix.frequence, plages_de(c)) : frequence_de(c);
    return {lire_texte(c, kAudioDevicePropertyDeviceUID), f, choix.bloc > 0 ? choix.bloc : bloc_de(c), 0};
}

bool SortieCoreAudio::ouvrir(const Choix& choix, Ouverte& ouverte, std::string& pourquoi) {
    fermer();
    choix_ = choix;
    carte_ = trouver(choix.id);
    if (carte_ == kAudioObjectUnknown) {
        pourquoi = choix.id.empty() ? "le Mac n'a aucune sortie son" : "la sortie « " + choix.id + " » n'est pas là";
        return false;
    }
    // La fréquence de la carte ne change que si on la demande : d'autres apps jouent peut-être.
    if (choix.frequence > 0) {
        double f = frequence_retenue(choix.frequence, plages_de(carte_));
        if (f > 0 && std::fabs(frequence_de(carte_) - f) > 0.5) {
            ecrire<Float64>(carte_, adresse(kAudioDevicePropertyNominalSampleRate), f);
            // Elle la prend quand elle peut : deux secondes au plus.
            for (int i = 0; i < 200 && std::fabs(frequence_de(carte_) - f) > 0.5; i++)
                std::this_thread::sleep_for(std::chrono::milliseconds(10));
        }
    }
    if (choix.bloc > 0) {
        auto bornes = lire<AudioValueRange>(carte_, adresse(kAudioDevicePropertyBufferFrameSizeRange));
        UInt32 b = choix.bloc;
        if (bornes) b = std::clamp(b, static_cast<UInt32>(bornes->mMinimum), static_cast<UInt32>(std::max(bornes->mMinimum, bornes->mMaximum)));
        ecrire<UInt32>(carte_, adresse(kAudioDevicePropertyBufferFrameSize), b);
    }
    const std::uint32_t canaux = canaux_de(carte_);
    canaux_ = {1, canaux > 1 ? 2u : 1u};
    auto preferes = lire_liste<UInt32>(carte_, adresse(kAudioDevicePropertyPreferredChannelsForStereo, kAudioDevicePropertyScopeOutput));
    if (preferes.size() == 2 && preferes[0] >= 1 && preferes[0] <= canaux && preferes[1] >= 1 && preferes[1] <= canaux)
        canaux_ = {preferes[0], preferes[1]};

    // Core Audio parle en 32 bits flottants, sauf une carte prise en exclusivité par une autre app.
    auto flux = lire_liste<AudioObjectID>(carte_, adresse(kAudioDevicePropertyStreams, kAudioDevicePropertyScopeOutput));
    std::uint32_t retard_flux = 0;
    if (!flux.empty()) {
        auto f = lire<AudioStreamBasicDescription>(flux[0], adresse(kAudioStreamPropertyVirtualFormat));
        if (f && (f->mFormatID != kAudioFormatLinearPCM || (f->mFormatFlags & kAudioFormatFlagIsFloat) == 0 || f->mBitsPerChannel != 32)) {
            pourquoi = "la sortie n'est pas en 32 bits flottants (une autre app l'a peut-être prise pour elle)";
            return false;
        }
        retard_flux = lire<UInt32>(flux[0], adresse(kAudioStreamPropertyLatency)).value_or(0);
    }
    auto trames = [this](AudioObjectPropertySelector quoi) {
        return lire<UInt32>(carte_, adresse(quoi, kAudioDevicePropertyScopeOutput)).value_or(0);
    };
    ouverte_ = {lire_texte(carte_, kAudioDevicePropertyDeviceUID), frequence_de(carte_), bloc_de(carte_), 0};
    ouverte_.retard = ouverte_.bloc + retard_flux + trames(kAudioDevicePropertyLatency) + trames(kAudioDevicePropertySafetyOffset);
    if (ouverte_.frequence < 8000 || ouverte_.bloc == 0) {
        pourquoi = "la sortie ne dit pas sa fréquence";
        return false;
    }
    // Le groupe de travail de son fil : ceux qui calculent pour elle y entreront.
    {
        os_workgroup_t g = nullptr;
        UInt32 taille = sizeof g;
        const AudioObjectPropertyAddress a = adresse(kAudioDevicePropertyIOThreadOSWorkgroup);
        if (AudioObjectGetPropertyData(carte_, &a, 0, nullptr, &taille, &g) == noErr) groupe_ = g;
    }
    ouverte = ouverte_;
    return true;
}

bool SortieCoreAudio::demarrer(Rappel& rappel, std::string& pourquoi) {
    rappel_.store(&rappel);
    guetter(true);
    OSStatus e = AudioDeviceCreateIOProcID(carte_, rendre, this, &rappel_id_);
    if (e == noErr && !sans_entrees(carte_, rappel_id_)) {
        pourquoi = "les entrées de la carte ne se ferment pas";
        fermer();
        return false;
    }
    if (e == noErr) e = AudioDeviceStart(carte_, rappel_id_);
    if (e == noErr) return true;
    pourquoi = "la sortie ne démarre pas (Core Audio, erreur " + std::to_string(e) + ")";
    fermer();
    return false;
}

void SortieCoreAudio::fermer() {
    if (rappel_id_ != nullptr) {
        // Appelés d'un autre fil que celui du son, ils n'en reviennent qu'une fois le rappel fini.
        AudioDeviceStop(carte_, rappel_id_);
        AudioDeviceDestroyIOProcID(carte_, rappel_id_);
        rappel_id_ = nullptr;
    }
    if (rappel_.load() != nullptr) guetter(false);
    rappel_.store(nullptr);
    a_rouvrir_.store(false);
    if (groupe_ != nullptr) os_release(static_cast<os_workgroup_t>(groupe_));
    groupe_ = nullptr;
}

void SortieCoreAudio::guetter(bool oui) {
    auto poser = [this, oui](AudioObjectID objet, AudioObjectPropertySelector quoi) {
        AudioObjectPropertyAddress a = adresse(quoi);
        if (oui) AudioObjectAddPropertyListener(objet, &a, prevenu, this);
        else AudioObjectRemovePropertyListener(objet, &a, prevenu, this);
    };
    for (AudioObjectPropertySelector q : GUETS_SYSTEME) poser(kAudioObjectSystemObject, q);
    for (AudioObjectPropertySelector q : GUETS_CARTE) poser(carte_, q);
}

// D'un fil de Core Audio, peut-être celui du son : rien que des drapeaux.
OSStatus SortieCoreAudio::prevenu(AudioObjectID, UInt32 n, const AudioObjectPropertyAddress* quoi, void* moi) {
    auto* s = static_cast<SortieCoreAudio*>(moi);
    for (UInt32 i = 0; i < n; i++) {
        if (quoi[i].mSelector == kAudioHardwarePropertyDevices) s->liste_changee_.store(true);
        else if (quoi[i].mSelector != kAudioDeviceProcessorOverload) s->a_rouvrir_.store(true);
        else if (Rappel* r = s->rappel_.load()) r->compter_decrochage();
    }
    return noErr;
}

Sortie::Change SortieCoreAudio::changement() {
    if (a_rouvrir_.exchange(false) && rappel_id_ != nullptr) {
        // Prévenu ne veut pas dire touché : la fréquence qu'on vient de demander prévient aussi.
        bool vivante = lire<UInt32>(carte_, adresse(kAudioDevicePropertyDeviceIsAlive)).value_or(0) != 0;
        bool autre = choix_.id.empty() && celle_du_systeme() != carte_;
        if (!vivante || autre || std::fabs(frequence_de(carte_) - ouverte_.frequence) > 0.5) return Change::a_rouvrir;
    }
    return liste_changee_.exchange(false) ? Change::liste : Change::rien;
}

OSStatus SortieCoreAudio::rendre(AudioObjectID, const AudioTimeStamp*, const AudioBufferList*, const AudioTimeStamp*,
                                 AudioBufferList* sortie, const AudioTimeStamp*, void* moi) noexcept [[clang::nonblocking]] {
    auto* s = static_cast<SortieCoreAudio*>(moi);
    remplir_tampons(sortie, s->canaux_, *s->rappel_.load(std::memory_order_acquire));
    return noErr;
}

}  // namespace atelier::materiel
