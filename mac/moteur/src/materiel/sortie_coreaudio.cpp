// TakoTakt Atelier : la sortie Core Audio (voir sortie_coreaudio.h).
#include "materiel/sortie_coreaudio.h"

#include <os/workgroup.h>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <thread>

#include "materiel/carte_coreaudio.h"

namespace atelier::materiel {

using namespace carte;

namespace {

constexpr AudioObjectPropertyScope SORTIE = kAudioDevicePropertyScopeOutput, ENTREE = kAudioDevicePropertyScopeInput;

constexpr AudioObjectPropertySelector GUETS_SYSTEME[] = {kAudioHardwarePropertyDevices,
                                                         kAudioHardwarePropertyDefaultOutputDevice};
constexpr AudioObjectPropertySelector GUETS_CARTE[] = {kAudioDevicePropertyDeviceIsAlive,
                                                       kAudioDevicePropertyNominalSampleRate, kAudioDeviceProcessorOverload};

}  // namespace

SortieCoreAudio::SortieCoreAudio() = default;

SortieCoreAudio::~SortieCoreAudio() { fermer(); }

std::vector<Description> SortieCoreAudio::lister() {
    std::vector<Description> v;
    for (AudioObjectID c : lire_liste<AudioObjectID>(kAudioObjectSystemObject, adresse(kAudioHardwarePropertyDevices))) {
        if (canaux_de(c, SORTIE) == 0 || lire<UInt32>(c, adresse(kAudioDevicePropertyIsHidden)).value_or(0) != 0) continue;
        v.push_back({lire_texte(c, kAudioDevicePropertyDeviceUID), lire_texte(c, kAudioObjectPropertyName),
                     frequences_usuelles(plages_de(c))});
    }
    return v;
}

Ouverte SortieCoreAudio::prevue(const Choix& choix) {
    AudioObjectID c = trouver(choix.id, SORTIE);
    if (c == kAudioObjectUnknown) return {};
    double f = choix.frequence > 0 ? frequence_retenue(choix.frequence, plages_de(c)) : frequence_de(c);
    return {lire_texte(c, kAudioDevicePropertyDeviceUID), f, choix.bloc > 0 ? choix.bloc : bloc_de(c), 0};
}

bool SortieCoreAudio::ouvrir(const Choix& choix, Ouverte& ouverte, std::string& pourquoi) {
    fermer();
    choix_ = choix;
    carte_ = trouver(choix.id, SORTIE);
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
    const std::uint32_t canaux = canaux_de(carte_, SORTIE);
    canaux_ = {1, canaux > 1 ? 2u : 1u};
    auto preferes = lire_liste<UInt32>(carte_, adresse(kAudioDevicePropertyPreferredChannelsForStereo, kAudioDevicePropertyScopeOutput));
    if (preferes.size() == 2 && preferes[0] >= 1 && preferes[0] <= canaux && preferes[1] >= 1 && preferes[1] <= canaux)
        canaux_ = {preferes[0], preferes[1]};

    const auto retard = retard_de(carte_, SORTIE);
    if (!retard) {
        pourquoi = "la sortie n'est pas en 32 bits flottants (une autre app l'a peut-être prise pour elle)";
        return false;
    }
    ouverte_ = {lire_texte(carte_, kAudioDevicePropertyDeviceUID), frequence_de(carte_), bloc_de(carte_), 0};
    ouverte_.apres = *retard;
    ouverte_.retard = ouverte_.bloc + ouverte_.apres + lire<UInt32>(carte_, adresse(kAudioDevicePropertySafetyOffset, SORTIE)).value_or(0);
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
    if (e == noErr && !sans_ce_cote(carte_, rappel_id_, ENTREE)) {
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
        bool autre = choix_.id.empty() && celle_du_systeme(SORTIE) != carte_;
        if (!vivante || autre || std::fabs(frequence_de(carte_) - ouverte_.frequence) > 0.5) return Change::a_rouvrir;
    }
    return liste_changee_.exchange(false) ? Change::liste : Change::rien;
}

OSStatus SortieCoreAudio::rendre(AudioObjectID, const AudioTimeStamp*, const AudioBufferList*, const AudioTimeStamp*,
                                 AudioBufferList* sortie, const AudioTimeStamp* quand, void* moi) noexcept [[clang::nonblocking]] {
    auto* s = static_cast<SortieCoreAudio*>(moi);
    Rappel& r = *s->rappel_.load(std::memory_order_acquire);
    r.sortira(quand != nullptr && (quand->mFlags & kAudioTimeStampHostTimeValid) != 0 ? quand->mHostTime : 0);
    remplir_tampons(sortie, s->canaux_, r);
    return noErr;
}

}  // namespace atelier::materiel
