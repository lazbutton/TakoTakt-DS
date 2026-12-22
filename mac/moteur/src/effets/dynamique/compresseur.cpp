// TakoTakt Atelier : l'effet Compresseur. Tout est dans compression.h ; ici, ses réglages et son inscription.
#include <memory>

#include "effets/dynamique/compression.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::dynamique {

namespace {

class Compresseur : public Effet {
public:
    void preparer(const Contexte& ctx) override { coeur_.preparer(ctx.frequence); }
    void vider() noexcept [[clang::nonblocking]] override { coeur_.vider(); }
    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        ReglagesCompression r;
        r.seuil = lot.r[ports::effet(reg::id::compresseur_seuil)];
        r.taux = lot.r[ports::effet(reg::id::compresseur_taux)];
        r.attaque = lot.r[ports::effet(reg::id::compresseur_attaque)];
        r.relache = lot.r[ports::effet(reg::id::compresseur_relache)];
        r.genou = lot.r[ports::effet(reg::id::compresseur_genou)];
        r.gain = lot.r[ports::effet(reg::id::compresseur_gain)];
        r.ecoute = lot.r[ports::effet(reg::id::compresseur_ecoute)];
        coeur_.traiter(r, lot.n, gauche, droite);
    }
    double reduction_db() const noexcept [[clang::nonblocking]] override { return coeur_.reduction_db(); }

private:
    Compression coeur_;
};

const fabrique::Inscription inscription(reg::code_module::compresseur,
                                        +[]() -> std::unique_ptr<Effet> { return std::make_unique<Compresseur>(); });

}  // namespace

}  // namespace atelier::effets::dynamique
