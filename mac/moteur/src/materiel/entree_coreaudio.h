// TakoTakt Atelier : l'entrée Core Audio. Un second rappel sur la carte, celle de la sortie ou une autre, qui ne fait qu'écouter :
// celui de la sortie continue de dire qu'il ne veut pas d'entrées, et n'en sait rien.
//
// Aucun essai ne l'ouvre. Ce qu'elle fait d'un tampon est à part (lire_tampons) et s'essaie avec des tampons fabriqués. macOS
// demande le micro au premier demarrer(), à l'app qui a lancé le moteur ; refusé, il ne le dit pas et ne donne que du silence :
// c'est à l'app de regarder sa permission d'abord (principal/micro.ts).
#pragma once

#include <atomic>

#include <CoreAudio/CoreAudio.h>

#include "materiel/entree.h"

namespace atelier::materiel {

// Le fil de l'entrée : les deux premiers canaux d'un côté de la carte, tous ses tampons mis bout à bout. « canaux » : 1 ou 2.
void lire_tampons(const AudioBufferList* tampons, std::uint32_t canaux, std::uint64_t heure, Arrivee& vers) noexcept [[clang::nonblocking]];

class EntreeCoreAudio final : public Entree {
public:
    ~EntreeCoreAudio() override;
    std::vector<DescriptionEntree> lister() override;
    std::string celle_du_systeme() override;
    RefusEntree ouvrir(const std::string& id, EntreeOuverte& ouverte, std::string& pourquoi) override;
    RefusEntree demarrer(Arrivee& arrivee, std::string& pourquoi) override;
    void fermer() override;
    Change changement() override;

private:
    static OSStatus entendre(AudioObjectID, const AudioTimeStamp*, const AudioBufferList* entree, const AudioTimeStamp* quand, AudioBufferList*,
                             const AudioTimeStamp*, void* moi) noexcept [[clang::nonblocking]];
    static OSStatus prevenu(AudioObjectID, UInt32 n, const AudioObjectPropertyAddress* quoi, void* moi);
    void guetter(bool oui);

    std::string id_;                    // celle qu'on a demandée ; vide : celle du système
    EntreeOuverte ouverte_;
    AudioObjectID carte_ = kAudioObjectUnknown;
    AudioDeviceIOProcID rappel_id_ = nullptr;
    std::atomic<Arrivee*> vers_{nullptr};
    std::atomic<bool> liste_changee_{false}, a_regarder_{false};
};

}  // namespace atelier::materiel
