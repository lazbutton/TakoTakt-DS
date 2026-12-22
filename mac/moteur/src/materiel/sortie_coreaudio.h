// TakoTakt Atelier : la sortie Core Audio. Branchée directement sur la carte (AudioDevice, sans
// AudioUnit) : le son part à sa fréquence, sans conversion par macOS.
//
// Aucun essai ne l'ouvre. Ce qu'elle calcule dans le fil du son est à part (remplir_tampons, et la
// classe Rappel), et s'essaie avec des tampons fabriqués.
#pragma once

#include <atomic>

#include <CoreAudio/CoreAudio.h>

#include "materiel/sortie.h"

namespace atelier::materiel {

// Les deux canaux où va le stéréo, comptés à partir de 1 dans tous les tampons d'une carte mis bout à
// bout. Une carte à un seul canal : les deux sont le même, qui reçoit la moyenne des côtés.
struct Canaux {
    std::uint32_t gauche = 1, droite = 2;
};

// Le fil du son : tous les tampons à zéro, puis le stéréo dans ses deux canaux.
void remplir_tampons(AudioBufferList* tampons, Canaux canaux, Rappel& rappel) noexcept [[clang::nonblocking]];

class SortieCoreAudio : public Sortie {
public:
    SortieCoreAudio();
    ~SortieCoreAudio() override;
    std::vector<Description> lister() override;
    bool ouvrir(const Choix& choix, Ouverte& ouverte, std::string& pourquoi) override;
    bool demarrer(Rappel& rappel, std::string& pourquoi) override;
    void fermer() override;
    Ouverte prevue(const Choix& choix) override;
    void* groupe() override { return groupe_; }
    Change changement() override;

private:
    static OSStatus rendre(AudioObjectID, const AudioTimeStamp*, const AudioBufferList*, const AudioTimeStamp*,
                           AudioBufferList* sortie, const AudioTimeStamp*, void* moi) noexcept [[clang::nonblocking]];
    static OSStatus prevenu(AudioObjectID, UInt32 n, const AudioObjectPropertyAddress* quoi, void* moi);
    void guetter(bool oui);

    Choix choix_;
    Ouverte ouverte_;
    AudioObjectID carte_ = kAudioObjectUnknown;
    AudioDeviceIOProcID rappel_id_ = nullptr;
    std::atomic<Rappel*> rappel_{nullptr};
    Canaux canaux_;
    void* groupe_ = nullptr;        // l'os_workgroup_t de la carte ouverte
    std::atomic<bool> liste_changee_{false}, a_rouvrir_{false};
};

}  // namespace atelier::materiel
