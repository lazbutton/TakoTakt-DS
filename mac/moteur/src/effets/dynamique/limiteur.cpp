// TakoTakt Atelier : l'effet Limiteur. Tout est dans limitation.h ; ici, ses réglages et son inscription.
#include <memory>

#include "effets/dynamique/limitation.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::effets::dynamique {

namespace {

class Limiteur : public Effet {
public:
    void preparer(const Contexte& ctx) override { coeur_.preparer(ctx.frequence); }
    void vider() noexcept [[clang::nonblocking]] override { coeur_.vider(); }
    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override {
        ReglagesLimitation r;
        r.gain = lot.r[ports::effet(reg::id::limiteur_gain)];
        r.plafond = lot.r[ports::effet(reg::id::limiteur_plafond)];
        r.anticipation = lot.r[ports::effet(reg::id::limiteur_anticipation)];
        r.relache = lot.r[ports::effet(reg::id::limiteur_relache)];
        r.vraie_crete = lot.r[ports::effet(reg::id::limiteur_vraie_crete)];
        r.lien = lot.r[ports::effet(reg::id::limiteur_lien)];
        r.caractere = lot.r[ports::effet(reg::id::limiteur_caractere)];
        coeur_.traiter(r, lot.n, gauche, droite);
    }
    int retard() const noexcept [[clang::nonblocking]] override { return coeur_.retard(); }
    double reduction_db() const noexcept [[clang::nonblocking]] override { return coeur_.reduction_db(); }

private:
    Limitation coeur_;
};

const fabrique::Inscription inscription(reg::code_module::limiteur, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Limiteur>(); });

}  // namespace

}  // namespace atelier::effets::dynamique
