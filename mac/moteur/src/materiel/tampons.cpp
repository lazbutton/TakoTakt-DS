// TakoTakt Atelier : les tampons d'une carte, dans le fil du son (voir tampons.h).
#include "materiel/tampons.h"

#include <cstddef>
#include <cstdint>

namespace atelier::materiel {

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

}  // namespace atelier::materiel
