// TakoTakt Atelier : ce que les sorties ont en commun (voir sortie.h).
#include "materiel/sortie.h"

#include <algorithm>
#include <cmath>

#include "materiel/sortie_coreaudio.h"
#include "materiel/sortie_muette.h"

namespace atelier::materiel {

double frequence_retenue(double voulue, const std::vector<Plage>& plages) {
    double mieux = 0;
    for (const Plage& p : plages) {
        double f = std::clamp(voulue, p.bas, std::max(p.bas, p.haut));
        if (mieux == 0 || std::fabs(f - voulue) < std::fabs(mieux - voulue)) mieux = f;
    }
    return mieux;
}

std::vector<double> frequences_usuelles(const std::vector<Plage>& plages) {
    std::vector<double> v;
    for (double f : {8000.0, 16000.0, 22050.0, 24000.0, 32000.0, 44100.0, 48000.0, 88200.0, 96000.0, 176400.0, 192000.0, 384000.0})
        if (std::any_of(plages.begin(), plages.end(), [f](const Plage& p) { return f >= p.bas - 0.5 && f <= p.haut + 0.5; }))
            v.push_back(f);
    return v;
}

std::unique_ptr<Sortie> creer_sortie(bool avec_son) {
    if (avec_son) return std::make_unique<SortieCoreAudio>();
    return std::make_unique<SortieMuette>();
}

}  // namespace atelier::materiel
