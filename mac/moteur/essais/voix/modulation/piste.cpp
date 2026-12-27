// TakoTakt Atelier : les fils qui mènent un réglage de la piste (un effet, la tranche, un fût) : tout ce que
// règle un fil y vaut aussi, et ils ne sautent ni quand une voix s'éteint, ni quand une autre la remplace.
#include "effets/exemple/gain.h"
#include "mesures/charge.h"
#include "voix/modulation/outils_modulation.h"

using namespace atelier;
using namespace atelier::banc;

ESSAI(modulation_un_fil_vers_la_piste) {
    // Une note tenue, et un fil qui mène le volume de sa tranche : un réglage de la piste, pas de la voix. Une
    // macro à 100 % le pousse d'abord jusqu'en haut.
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "tranche.volume", -20);
    e.fil(0, 0, reg::source::macro1, "tranche.volume", 100);
    e.regler(0, "macro.valeur", 100, 0);
    e.note(0, 69, 127);
    auto niveau = [&] { return niveaux(e.rendre(0.3).depuis(0.15).g).crete_db; };
    auto fil = [&](std::uint16_t id, double v) { e.moteur().regler(0, 0, id, v); };
    const double plein = niveau();
    VERIFIER(plein > -19);
    // Le « via » : la macro 2 est à zéro, le fil ne fait plus rien.
    fil(reg::id::fil_via, 2);
    VERIFIER_PROCHE(niveau(), -20, 0.01);
    e.regler(0, "macro.valeur", 100, 1);
    VERIFIER_PROCHE(niveau(), plein, 0.01);
    fil(reg::id::fil_via, 0);
    // Une borne : le volume ne dépasse pas −12 dB.
    fil(reg::id::fil_maximum, 100 * reg::vers_norme(*reg::trouver(reg::id::tranche_volume), -12));
    VERIFIER_PROCHE(niveau(), -12, 0.01);
    fil(reg::id::fil_maximum, 100);
    niveau();
    // Le lissage : la macro tombe, le volume met le temps réglé.
    fil(reg::id::fil_lissage, 400);
    e.regler(0, "macro.valeur", 0, 0);
    const Signal v = enveloppe(e.rendre(0.6).g, 48000, 10);
    VERIFIER(v[10] > 1.5 * v.back());
    VERIFIER_PROCHE(en_db(v.back()), -20, 0.1);
}

ESSAI(modulation_un_effet_garde_son_lfo_entre_les_notes) {
    // Un LFO libre mène un effet du général de la piste. La note finie, l'effet le suit encore ; la suivante
    // n'y fait aucun saut. On lit le réglage dans un effet qui le recopie.
    struct Recopie : Effet {
        void preparer(const Contexte&) override {}
        void vider() noexcept [[clang::nonblocking]] override {}
        void traiter(const Lot& lot, double* g, double* d) noexcept [[clang::nonblocking]] override {
            const double* v = lot.r[ports::effet(reg::id::saturation_gain)];
            for (int i = 0; i < lot.n; i++) g[i] = d[i] = 0.02 * v[i];
        }
    };
    const fabrique::FaitEffet avant = fabrique::remplacer_effet(reg::code_module::saturation, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Recopie>(); });
    for (int depart : {0, 1}) {
        Etabli e;
        voix_nue(e, 0);
        e.effet(0, 0, "saturation");
        const reg::Reglage& gain = *reg::trouver(reg::id::saturation_gain);
        e.regler(0, "saturation.gain", 0.5 * (gain.min + gain.max), 0);
        e.regler(0, "env_ampli.relache", 20);
        e.regler(0, "lfo1.vitesse", 2);
        e.regler(0, "lfo1.depart", depart);
        e.fil(0, 0, reg::source::lfo1, "saturation.gain", 40);
        e.moteur().regler(0, 0, reg::id::fil_sens, 1);
        Signal s;
        auto suite = [&](double secondes) {
            const Signal k = e.rendre(secondes).g;
            s.insert(s.end(), k.begin(), k.end());
        };
        e.note(0, 60, 100);
        suite(0.33);
        for (int n = 0; n < 3; n++) {
            e.relacher(0, 60);
            suite(0.6);
            e.note(0, 60, 100);
            suite(0.21);
        }
        const double course = 0.02 * 0.4 * (gain.max - gain.min);
        // Pas de saut : au plus le rattrapage de toute la course en 5 ms.
        VERIFIER(plus_grand_pas(Signal(s.begin() + 2000, s.end()), s[2000]) < 2 * course * 1.6 / 240);
        // Et il bouge encore pendant le silence entre deux notes.
        const auto de = s.begin() + 48000 / 2, a = s.begin() + 48000 * 9 / 10;
        VERIFIER(*std::max_element(de, a) - *std::min_element(de, a) > course);
        // Libre : c'est le même sinus d'un bout à l'autre.
        if (depart == 0) VERIFIER(plus_grand_pas(Signal(s.begin() + 2000, s.end()), s[2000]) < 1.2 * course * 2 * 3.1416 * 2 / 48000);
    }
    fabrique::remplacer_effet(reg::code_module::saturation, avant);
}
