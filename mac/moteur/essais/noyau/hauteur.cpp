// TakoTakt Atelier : la note que suivent les effets d'une piste (lot.hauteur). C'est la hauteur de la dernière
// voix de l'instrument, glissé compris ; elle reste quand la voix se tait ; la batterie n'en donne pas. On la
// lit dans un effet qui la recopie dans sa sortie.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <memory>

#include "essai.h"
#include "mesures/banc.h"
#include "voix/modulation/outils_modulation.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

// Rend la hauteur reçue, au centième : 0,6 pour 60 (C3). Sans hauteur : −0,5.
struct Recopie final : Effet {
    void preparer(const Contexte&) override {}
    void vider() noexcept [[clang::nonblocking]] override {}
    void traiter(const Lot& lot, double* g, double* d) noexcept [[clang::nonblocking]] override {
        for (int i = 0; i < lot.n; i++) g[i] = d[i] = lot.hauteur != nullptr ? 0.01 * lot.hauteur[i] : -0.5;
    }
};

// La recopie à la place de la saturation, le temps d'un essai.
struct Pose {
    fabrique::FaitEffet avant;
    Pose() : avant(fabrique::remplacer_effet(reg::code_module::saturation, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Recopie>(); })) {}
    ~Pose() { fabrique::remplacer_effet(reg::code_module::saturation, avant); }
};

double moyenne(const Signal& s) {
    double somme = 0;
    for (double v : s) somme += v;
    return s.empty() ? 0 : somme / static_cast<double>(s.size());
}

}  // namespace

ESSAI(tranche_ses_effets_suivent_la_note) {
    const Pose pose;
    Etabli e;
    voix_nue(e, 0);
    e.effet(0, 0, "saturation");
    e.regler(0, "saturation.melange", 100);
    e.regler(0, "env_ampli.relache", 20);
    // Une note tenue : l'effet la reçoit, la même d'un bout à l'autre.
    e.note(0, 72, 100);
    e.rendre(0.2);
    const Signal tenue = e.rendre(0.2).g;
    const double do4 = moyenne(tenue);
    VERIFIER(do4 > 0.1);
    VERIFIER(plus_grand_pas(tenue, tenue[0]) < 1e-9);
    // La voix se tait (20 ms de relâche, puis une seconde) : la queue de l'effet garde sa note.
    e.relacher(0, 72);
    e.rendre(1.0);
    const Signal apres = e.rendre(0.2).g;
    VERIFIER_PROCHE(moyenne(apres), do4, 1e-9);
    VERIFIER(plus_grand_pas(apres, apres[0]) < 1e-9);
    // La note suivante glisse d'une octave en 100 ms : l'effet suit le glissé, sans marche, jusqu'à la note.
    e.regler(0, "melange.glisse", 100);
    e.rendre(0.1);
    e.note(0, 60, 100);
    const Signal glisse = e.rendre(0.3).g;
    const double octave = do4 * 12.0 / 72.0;
    VERIFIER(plus_grand_pas(glisse, do4) < 1.5 * octave / (0.1 * 48000));
    VERIFIER_PROCHE(glisse.back(), do4 * 60.0 / 72.0, 1e-9);
    VERIFIER(*std::min_element(glisse.begin(), glisse.end()) > glisse.back() - 1e-9);
    const double milieu = glisse[static_cast<std::size_t>(0.05 * 48000)];
    VERIFIER(milieu < do4 - 0.25 * octave && milieu > glisse.back() + 0.25 * octave);
}

ESSAI(tranche_la_batterie_ne_donne_pas_de_note) {
    const Pose pose;
    Etabli e;
    e.effet(PISTE_BATTERIE, 0, "saturation");
    e.regler(PISTE_BATTERIE, "saturation.melange", 100);
    e.frapper(0);
    const Signal s = e.rendre(0.2).g;
    VERIFIER(*std::min_element(s.begin(), s.end()) < -0.1);
    VERIFIER(*std::max_element(s.begin(), s.end()) <= 0);
}
