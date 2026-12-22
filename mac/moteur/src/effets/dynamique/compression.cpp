// TakoTakt Atelier : le cœur du compresseur (voir compression.h).
//
// Le niveau (niveau.h), en dB, passe par la courbe : ce qu'il faudrait baisser. La baisse y va en
// « attaque » quand elle grandit, en « relâche » quand elle diminue : 63 % du chemin, en dB, au temps
// réglé. Le lissage vient après la courbe : un son qui passe sous le seuil n'attend pas que le détecteur
// redescende.
#include "effets/dynamique/compression.h"

#include <algorithm>
#include <cmath>

namespace atelier::effets::dynamique {

namespace {

constexpr double PLANCHER = 1e-9;       // −180 dB : au-dessous, c'est du silence
constexpr double RIEN_DB = 1e-9;        // une baisse plus petite vaut zéro

}  // namespace

void Compression::preparer(double frequence) {
    par_ms_ = 0.001 * frequence;
    attaque_ = relache_ = -1;
    niveau_.preparer(frequence);
    vider();
}

void Compression::vider() noexcept [[clang::nonblocking]] {
    niveau_.vider();
    baisse_ = 0;
}

void Compression::traiter(const ReglagesCompression& r, int n, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < n; i++) {
        niveau_.ecoute(r.ecoute[i]);
        if (r.attaque[i] != attaque_) part_attaque_ = part_par_trame(attaque_ = r.attaque[i], par_ms_);
        if (r.relache[i] != relache_) part_relache_ = part_par_trame(relache_ = r.relache[i], par_ms_);
        const double niveau = vers_db(std::max(PLANCHER, niveau_.lire(gauche[i], droite[i])));
        const double vise = reduction_tenue(niveau, r.seuil[i], r.taux[i], r.genou[i]);
        baisse_ += (vise > baisse_ ? part_attaque_ : part_relache_) * (vise - baisse_);
        if (baisse_ < RIEN_DB) baisse_ = 0;
        const double db = r.gain[i] - baisse_;
        if (db == 0) continue;      // il ne touche pas au son : le même, au bit près
        const double gain = de_db(db);
        gauche[i] *= gain;
        droite[i] *= gain;
    }
}

}  // namespace atelier::effets::dynamique
