// TakoTakt Atelier : l'entrée Core Audio (voir entree_coreaudio.h).
#include "materiel/entree_coreaudio.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <string>
#include <vector>

#include "materiel/carte_coreaudio.h"
#include "noyau/outils.h"

namespace atelier::materiel {

using namespace carte;

namespace {

constexpr AudioObjectPropertyScope SORTIE = kAudioDevicePropertyScopeOutput, ENTREE = kAudioDevicePropertyScopeInput;
// Un micro seul : cinq millisecondes, le retard d'une machine qu'on joue en direct. Une carte qui joue aussi garde le bloc qu'elle
// a, celui de la sortie.
constexpr UInt32 BLOC = 256;
constexpr AudioObjectPropertySelector GUETS_SYSTEME[] = {kAudioHardwarePropertyDevices, kAudioHardwarePropertyDefaultInputDevice};
constexpr AudioObjectPropertySelector GUETS_CARTE[] = {kAudioDevicePropertyDeviceIsAlive, kAudioDevicePropertyNominalSampleRate};

}  // namespace

void lire_tampons(const AudioBufferList* tampons, std::uint32_t canaux, std::uint64_t heure, Arrivee& vers) noexcept [[clang::nonblocking]] {
    struct {
        const float* ou = nullptr;
        std::size_t saut = 1;
    } cotes[2];
    std::size_t trames = 0;
    std::uint32_t avant = 0;
    for (UInt32 i = 0; i < tampons->mNumberBuffers && avant < canaux; i++) {
        const AudioBuffer& t = tampons->mBuffers[i];
        const std::uint32_t n = t.mNumberChannels;
        const auto* son = static_cast<const float*>(t.mData);
        if (n == 0 || son == nullptr) continue;
        trames = t.mDataByteSize / sizeof(float) / n;
        for (std::uint32_t c = 0; c < n && avant + c < canaux; c++) cotes[avant + c] = {son + c, n};
        avant += n;
    }
    if (cotes[0].ou == nullptr) return;
    // Les deux côtés dans deux tampons à un canal (une carte en flux séparés) : le même pas, toujours.
    if (cotes[1].ou == nullptr || cotes[1].saut != cotes[0].saut) cotes[1] = cotes[0];
    vers.recevoir(cotes[0].ou, cotes[1].ou, cotes[0].saut, trames, heure);
}

EntreeCoreAudio::~EntreeCoreAudio() { fermer(); }

std::vector<DescriptionEntree> EntreeCoreAudio::lister() {
    std::vector<DescriptionEntree> v;
    for (AudioObjectID c : lire_liste<AudioObjectID>(kAudioObjectSystemObject, adresse(kAudioHardwarePropertyDevices))) {
        const std::uint32_t canaux = canaux_de(c, ENTREE);
        if (canaux == 0 || lire<UInt32>(c, adresse(kAudioDevicePropertyIsHidden)).value_or(0) != 0) continue;
        v.push_back({lire_texte(c, kAudioDevicePropertyDeviceUID), lire_texte(c, kAudioObjectPropertyName), canaux, frequences_usuelles(plages_de(c))});
    }
    return v;
}

std::string EntreeCoreAudio::celle_du_systeme() {
    const AudioObjectID c = carte::celle_du_systeme(ENTREE);
    return c == kAudioObjectUnknown ? std::string() : lire_texte(c, kAudioDevicePropertyDeviceUID);
}

RefusEntree EntreeCoreAudio::ouvrir(const std::string& id, EntreeOuverte& ouverte, std::string& pourquoi) {
    fermer();
    id_ = id;
    carte_ = trouver(id, ENTREE);
    const std::uint32_t canaux = carte_ == kAudioObjectUnknown ? 0 : canaux_de(carte_, ENTREE);
    if (canaux == 0) {
        pourquoi = id.empty() ? "This Mac has no sound input" : "The input \"" + id + "\" is not here";
        return RefusEntree::absente;
    }
    const auto retard = retard_de(carte_, ENTREE);
    if (!retard) {
        pourquoi = "The input is not in 32-bit float (another app may hold it)";
        return RefusEntree::ne_s_ouvre_pas;
    }
    // Un micro seul, que personne dans ce programme ne fait tourner : un bloc plus court. (Il n'est qu'à ce programme.)
    if (canaux_de(carte_, SORTIE) == 0) {
        UInt32 b = BLOC;
        if (const auto bornes = lire<AudioValueRange>(carte_, adresse(kAudioDevicePropertyBufferFrameSizeRange)))
            b = std::clamp(b, static_cast<UInt32>(bornes->mMinimum), static_cast<UInt32>(std::max(bornes->mMinimum, bornes->mMaximum)));
        ecrire<UInt32>(carte_, adresse(kAudioDevicePropertyBufferFrameSize), b);
    }
    // Sa fréquence est celle qu'elle a : d'autres apps l'écoutent peut-être, et la prise garde la sienne.
    ouverte_ = {lire_texte(carte_, kAudioDevicePropertyDeviceUID), lire_texte(carte_, kAudioObjectPropertyName), frequence_de(carte_), bloc_de(carte_), std::min(canaux, 2u), *retard};
    if (ouverte_.frequence < 8000 || ouverte_.bloc == 0) {
        pourquoi = "The input does not tell its sample rate";
        return RefusEntree::ne_s_ouvre_pas;
    }
    ouverte = ouverte_;
    return RefusEntree::aucun;
}

RefusEntree EntreeCoreAudio::demarrer(Arrivee& arrivee, std::string& pourquoi) {
    vers_.store(&arrivee);
    guetter(true);
    OSStatus e = AudioDeviceCreateIOProcID(carte_, entendre, this, &rappel_id_);
    // Il n'écrit rien dans la sortie de la carte, si elle en a une ; resterait-elle ouverte, elle ne recevrait que du silence.
    if (e == noErr) sans_ce_cote(carte_, rappel_id_, SORTIE);
    if (e == noErr) e = AudioDeviceStart(carte_, rappel_id_);
    if (e == noErr) return RefusEntree::aucun;
    pourquoi = "The input does not start (Core Audio, error " + std::to_string(e) + ")";
    fermer();
    return e == kAudioDevicePermissionsError ? RefusEntree::permission : RefusEntree::ne_s_ouvre_pas;
}

void EntreeCoreAudio::fermer() {
    if (rappel_id_ != nullptr) {
        // D'un autre fil que celui du son, ils n'en reviennent qu'une fois le rappel fini.
        AudioDeviceStop(carte_, rappel_id_);
        AudioDeviceDestroyIOProcID(carte_, rappel_id_);
        rappel_id_ = nullptr;
    }
    if (vers_.load() != nullptr) guetter(false);
    vers_.store(nullptr);
    a_regarder_.store(false);
}

void EntreeCoreAudio::guetter(bool oui) {
    const auto poser = [this, oui](AudioObjectID objet, AudioObjectPropertySelector quoi) {
        const AudioObjectPropertyAddress a = adresse(quoi);
        if (oui) AudioObjectAddPropertyListener(objet, &a, prevenu, this);
        else AudioObjectRemovePropertyListener(objet, &a, prevenu, this);
    };
    for (AudioObjectPropertySelector q : GUETS_SYSTEME) poser(kAudioObjectSystemObject, q);
    for (AudioObjectPropertySelector q : GUETS_CARTE) poser(carte_, q);
}

// D'un fil de Core Audio, peut-être celui du son : rien que des drapeaux.
OSStatus EntreeCoreAudio::prevenu(AudioObjectID, UInt32 n, const AudioObjectPropertyAddress* quoi, void* moi) {
    auto* s = static_cast<EntreeCoreAudio*>(moi);
    for (UInt32 i = 0; i < n; i++) (quoi[i].mSelector == kAudioHardwarePropertyDevices ? s->liste_changee_ : s->a_regarder_).store(true);
    return noErr;
}

Entree::Change EntreeCoreAudio::changement() {
    // Une carte débranchée n'en prévient pas toujours elle-même : la liste, si.
    const bool liste = liste_changee_.exchange(false);
    if (rappel_id_ != nullptr && (a_regarder_.exchange(false) || liste)) {
        if (lire<UInt32>(carte_, adresse(kAudioDevicePropertyDeviceIsAlive)).value_or(0) == 0) return Change::partie;
        const bool autre = id_.empty() && carte::celle_du_systeme(ENTREE) != carte_;
        if (autre || std::fabs(frequence_de(carte_) - ouverte_.frequence) > 0.5) return Change::a_rouvrir;
    }
    return liste ? Change::liste : Change::rien;
}

OSStatus EntreeCoreAudio::entendre(AudioObjectID, const AudioTimeStamp*, const AudioBufferList* entree, const AudioTimeStamp* quand, AudioBufferList*,
                                   const AudioTimeStamp*, void* moi) noexcept [[clang::nonblocking]] {
    auto* s = static_cast<EntreeCoreAudio*>(moi);
    Arrivee* const vers = s->vers_.load(std::memory_order_acquire);
    if (vers == nullptr || entree == nullptr || quand == nullptr) return noErr;
    // Toute carte le dit. Sans elle : ce tampon vient de finir d'entrer.
    const std::uint64_t heure = (quand->mFlags & kAudioTimeStampHostTimeValid) != 0 ? quand->mHostTime : tops_horloge();
    lire_tampons(entree, s->ouverte_.canaux, heure, *vers);
    return noErr;
}

}  // namespace atelier::materiel
