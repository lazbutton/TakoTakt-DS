// TakoTakt Atelier : le larsen, sur un Mac (voir larsen.h ; sortie_ios_larsen.mm pour un iPhone).
#include "materiel/larsen.h"

#include <TargetConditionals.h>

#if !TARGET_OS_IPHONE

namespace atelier::materiel {

// Le micro et les haut-parleurs d'un portable ont chacun leur carte ; un casque sur sa prise en est une troisième.
bool ferait_un_larsen(const std::string& entree, const std::string& sortie) {
    return entree == "BuiltInMicrophoneDevice" && sortie == "BuiltInSpeakerDevice";
}

}  // namespace atelier::materiel

#endif
