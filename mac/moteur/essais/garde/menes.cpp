// TakoTakt Atelier : ce que mène la grille quand ses fils changent en plein son (S49).
//
// La grille range ce qu'elle mène dans l'ordre du plan des fils, et le plan change à chaque fil posé. Trois promesses :
// un fil de plus ne change rien à ce que mènent les autres ; un fil vers un effet ne mène que cet effet-là, même le
// temps que l'ordre suivant arrive ; tout réglage que lit un module est dans la course que dit le registre.
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <string>
#include <utility>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/grille.h"
#include "noyau/outils.h"
#include "noyau/ports.h"
#include "noyau/tranche.h"

using namespace atelier;
using atelier::essais::echec;

namespace {

// Un fil dont la source est une macro à fond, vers ce réglage.
void par_la_macro(banc::Etabli& e, int piste, int place, const std::string& cible, double quantite, int rang = 0) {
    e.regler(piste, "macro.valeur", 100, 0);
    e.fil(piste, place, reg::source::macro1, cible, quantite, rang);
}

// Lit tous ses réglages à chaque lot, et retient le premier qui sort de sa course.
class Lecteur final : public Effet {
public:
    explicit Lecteur(std::uint8_t sorte) : sorte_(sorte) {}
    void preparer(const Contexte&) override {}
    void vider() noexcept [[clang::nonblocking]] override {}
    void traiter(const Lot& lot, double*, double*) noexcept [[clang::nonblocking]] override {
        for (int n = 0; n < ports::PAR_EFFET; n++) {
            const reg::Reglage* r = reg::trouver(static_cast<std::uint16_t>(sorte_ * 256 + n));
            if (r == nullptr) continue;
            for (int i = 0; i < lot.n; i++)
                if (!(lot.r[n][i] >= r->min - 1e-9 && lot.r[n][i] <= r->max + 1e-9)) hors++;
        }
        lots++;
    }
    int hors = 0, lots = 0;

private:
    std::uint8_t sorte_;
};

}  // namespace

// Un fil qui n'apporte rien (0 %), posé sur un réglage rangé avant les autres pendant que la batterie sonne : le son est
// celui qu'elle aurait eu sans lui, au bit près. (La caisse de Poussière : une claque de souffle, son hasard mené.)
ESSAI(garde_un_fil_de_plus_ne_change_pas_un_fut) {
    auto rendre = [](bool un_de_plus) {
        banc::Etabli e;
        e.regler(PISTE_BATTERIE, "fut.couches", 1, 1);
        e.regler(PISTE_BATTERIE, "fut_claque.sorte", 3, 1);
        e.regler(PISTE_BATTERIE, "fut_claque.niveau", 80, 1);
        e.regler(PISTE_BATTERIE, "fut_claque.duree", 60, 1);
        e.regler(PISTE_BATTERIE, "fut_bruit.niveau", 60, 1);
        par_la_macro(e, PISTE_BATTERIE, 0, "fut_claque.hasard", 40, 1);
        par_la_macro(e, PISTE_BATTERIE, 1, "fut_bruit.coupure", 20, 1);
        banc::Son son = e.rendre(0.1);
        e.frapper(1, 110);
        for (int k = 0; k < 6; k++) {
            const banc::Son suite = e.rendre(0.004);
            son.g.insert(son.g.end(), suite.g.begin(), suite.g.end());
            son.d.insert(son.d.end(), suite.d.begin(), suite.d.end());
            // Le port de fut_corps.accord est avant ceux de la claque : les autres glissent d'un rang. Puis il s'en va.
            if (un_de_plus) e.fil(PISTE_BATTERIE, 2, k % 2 == 0 ? static_cast<int>(reg::source::macro1) : 255, "fut_corps.accord", 0, 1);
        }
        return son;
    };
    const banc::Son sans = rendre(false), avec = rendre(true);
    VERIFIER(banc::niveaux(sans.g).crete_db > -40);
    VERIFIER(banc::empreinte(sans) == banc::empreinte(avec));
}

// De même pour une voix : la vitesse de son LFO est menée, et il la lit avant que la grille ne la refasse.
ESSAI(garde_un_fil_de_plus_ne_change_pas_une_voix) {
    auto rendre = [](bool un_de_plus) {
        banc::Etabli e;
        par_la_macro(e, 0, 0, "lfo1.vitesse", 30);
        par_la_macro(e, 0, 1, "filtre1.coupure", -30);
        e.fil(0, 3, reg::source::lfo1, "osc1.fin", 60);
        e.note(0, 60);
        banc::Son son = e.rendre(0.2);
        for (int k = 0; k < 6; k++) {
            if (un_de_plus) e.fil(0, 4, k % 2 == 0 ? static_cast<int>(reg::source::macro1) : 255, "osc2.quantite", 0);
            const banc::Son suite = e.rendre(0.05);
            son.g.insert(son.g.end(), suite.g.begin(), suite.g.end());
            son.d.insert(son.d.end(), suite.d.begin(), suite.d.end());
        }
        return son;
    };
    const banc::Son sans = rendre(false), avec = rendre(true);
    VERIFIER(banc::niveaux(sans.g).crete_db > -40);
    VERIFIER(banc::empreinte(sans) == banc::empreinte(avec));
}

// L'app remplace un effet : l'ordre qui le pose, puis celui du plan de ses fils. La machine peut les séparer. Pour chaque
// effet que des fils mènent, remplacé par chaque autre : aucun réglage du nouveau ne sort de sa course.
ESSAI(garde_un_fil_vers_un_effet_ne_mene_que_lui) {
    Contexte ctx;
    ctx.regler(48000);
    Ecoutes ecoutes;
    int couples = 0;
    for (const std::uint8_t avant : reg::EFFETS)
        for (const std::uint8_t apres : reg::EFFETS) {
            if (avant == apres) continue;
            Tranche t(0, ctx, nullptr);
            auto poser = [&](std::uint8_t sorte) {
                auto lecteur = std::make_unique<Lecteur>(sorte);
                Lecteur* l = lecteur.get();
                t.table().sorte(0, sorte);
                t.chaine().emplacement(0).poser(lecteur.release(), sorte);
                while (Effet* f = t.chaine().emplacement(0).retire()) delete f;
                t.reveiller();
                return l;
            };
            // Un fil par réglage de l'ancien qui se module, depuis une macro à fond.
            FilPose fils[FILS];
            std::uint8_t sortes[EMPLACEMENTS] = {avant};
            int places = 0;
            for (int n = 0; n < ports::PAR_EFFET; n++) {
                const auto code = static_cast<std::uint16_t>(avant * 256 + n);
                const reg::Reglage* r = reg::trouver(code);
                if (r == nullptr || !r->se_module) continue;
                t.fil(places).quantite = 100;
                fils[places++] = {static_cast<std::uint8_t>(reg::source::macro1), 0, code};
            }
            if (places == 0) continue;
            t.table().poser(ports::macro(0), 100, true);
            const Lecteur* un = poser(avant);
            t.brancher(compiler_grille(fils, 0, sortes));
            for (int i = 0; i < 20; i++) t.rendre(ctx, &ecoutes, true);
            VERIFIER(un->lots > 0 && un->hors == 0);
            const Lecteur* deux = poser(apres);
            for (int i = 0; i < 40; i++) t.rendre(ctx, &ecoutes, true);     // l'ancien plan est toujours là
            while (Effet* f = t.chaine().emplacement(0).retire()) delete f;
            VERIFIER(deux->lots > 0);
            if (deux->hors > 0) echec(__FILE__, __LINE__, "l'effet " + std::to_string(apres) + " lit les réglages de l'effet " + std::to_string(avant));
            couples++;
        }
    VERIFIER(couples > 400);
}
