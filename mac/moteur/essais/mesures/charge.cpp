// TakoTakt Atelier : la charge de l'ossature. « make -C mac banc » : ce que coûte le projet de charge
// (32 voix d'exemple sur 5 pistes, mesures/charge.h), en temps de calcul pour une seconde de son, puis
// pièce par pièce. Le temps est celui du processeur, pas de l'horloge : la machine peut être chargée.
#include <chrono>
#include <cstdio>

#include "essai.h"
#include "mesures/banc.h"
#include "mesures/charge.h"
#include "noyau/surech.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

constexpr double SECONDES = 10;

// Le coût d'un moteur qui tient « voix » notes sur la piste 0, sans rien d'autre.
double cout_de(double frequence, int voix, bool filtre_ouvert = true) {
    Etabli e(options_de_charge(frequence, 0));
    e.regler(0, "melange.osc1", 3);
    if (!filtre_ouvert) e.regler(0, "filtre1.coupure", 2000);
    for (int k = 0; k < voix; k++) e.note(0, 40 + 2 * k, 100);
    e.rendre(0.1);
    return calcul_s([&] { e.rendre(SECONDES); });
}

}  // namespace

BANC(atelier_charge) {
    const GainALaPlaceDeLaSaturation gain;
    std::printf("    Le projet de charge : 32 voix d'exemple (sinus, passe-bas, trois enveloppes, deux fils chacune)\n");
    std::printf("    sur quatre pistes, deux effets d'exemple par piste, la batterie d'exemple, les deux retours.\n");
    for (double f : {48000.0, 44100.0, 96000.0}) {
        std::uint64_t empreintes[2] = {0, 0};
        for (int fils : {0, 4}) {
            Etabli e(options_de_charge(f, fils));
            poser_la_charge(e);
            rendre_la_charge(e, 0.5);
            Son s;
            const auto debut = std::chrono::steady_clock::now();
            const double calcul = calcul_s([&] { s = rendre_la_charge(e, SECONDES); }, true);
            const double horloge = std::chrono::duration<double>(std::chrono::steady_clock::now() - debut).count();
            empreintes[fils == 0 ? 0 : 1] = empreinte(s);
            char quoi[120];
            std::snprintf(quoi, sizeof quoi, "%.0f Hz, %d fois, %s", f, facteur_pour(f), fils == 0 ? "en un fil" : "en un fil par piste (tous comptés)");
            dire_cout(quoi, calcul, SECONDES);
            // À l'horloge : ce qui compte pour tenir le temps réel, mais qui dépend de ce que fait la machine.
            if (fils > 0) std::printf("      à l'horloge (indicatif) : %.1f %% du temps disponible\n", 100 * horloge / SECONDES);
        }
        std::printf("      la même empreinte : %s (%016llx)\n", empreintes[0] == empreintes[1] ? "oui" : "NON", static_cast<unsigned long long>(empreintes[0]));
    }
    std::printf("    Pièce par pièce, à 48 kHz, en un fil :\n");
    const double rien = cout_de(48000, 0), une = cout_de(48000, 1), seize = cout_de(48000, 16), trente_deux = cout_de(48000, 32);
    dire_cout("le moteur au repos (huit tranches, les tours, le mélange)", rien, SECONDES);
    dire_cout("une piste qui sonne : son filtre de retour, sa tranche", une - rien - (trente_deux - seize) / 16, SECONDES);
    dire_cout("une voix d'exemple de plus (de 16 à 32)", (trente_deux - seize) / 16, SECONDES);
    dire_cout("32 voix d'exemple sur une piste", trente_deux, SECONDES);
    {
        // Le filtre de retour seul : dix secondes de bruit à huit fois 48 kHz.
        Descente d(48000, 8, LOT_MAX);
        Signal g = bruit(0.1, LOT_MAX * 8, 1), dr = g, sg(LOT_MAX), sd(LOT_MAX), cg = g, cd = g;
        const int lots = static_cast<int>(SECONDES * 48000 / LOT_MAX);
        dire_cout("le filtre de retour d'une piste, seul", calcul_s([&] {
                      for (int i = 0; i < lots; i++) {
                          cg = g;
                          cd = dr;
                          d.passer(cg.data(), cd.data(), LOT_MAX, sg.data(), sd.data());
                      }
                  }),
                  SECONDES);
    }
    {
        // Huit effets d'exemple sur une piste qui sonne.
        auto avec = [](int effets) {
            Etabli e(options_de_charge(48000, 0));
            for (int k = 0; k < effets; k++) e.effet(0, k, "saturation");
            e.note(0, 60, 100);
            e.rendre(0.1);
            return calcul_s([&] { e.rendre(SECONDES); });
        };
        dire_cout("un emplacement et son effet d'exemple (un gain)", (avec(8) - avec(0)) / 8, SECONDES);
    }
    {
        // La grille : seize fils de plus sur chaque voix.
        auto avec = [](int fils) {
            Etabli e(options_de_charge(48000, 0));
            e.regler(0, "melange.osc1", 3);
            const char* cibles[4] = {"filtre1.coupure", "osc1.fin", "ampli.volume", "filtre1.reso"};
            for (int k = 0; k < fils; k++) e.fil(0, k, k % 2 == 0 ? reg::source::env_mod : reg::source::macro1, cibles[k % 4], 5);
            for (int k = 0; k < 8; k++) e.note(0, 48 + 3 * k, 100);
            e.rendre(0.1);
            return calcul_s([&] { e.rendre(SECONDES); });
        };
        dire_cout("un fil de modulation de plus sur une voix", (avec(16) - avec(0)) / (16 * 8), SECONDES);
    }
}

// À écouter : ce que joue l'ossature avec ses exemples. Rien de beau : un sinus, un passe-bas, une
// enveloppe. De quoi entendre qu'aucun clic ne traîne là où tout le reste viendra se brancher.
ECOUTE(ossature_exemples) {
    const GainALaPlaceDeLaSaturation gain;
    {
        Etabli e(options_de_charge(48000, 0));
        poser_la_charge(e);
        ecouter("ossature", "charge 32 voix", rendre_la_charge(e, 4));
    }
    {
        // Une note, sa coupure menée par une macro qui monte et redescend, puis coupée, relâchée.
        Etabli e(options_de_charge(48000, 0));
        e.regler(0, "filtre1.coupure", 200);
        e.regler(0, "filtre1.reso", 60);
        e.regler(0, "melange.osc1", 50);
        e.fil(0, 0, reg::source::macro1, "filtre1.coupure", 80);
        e.note(0, 45, 110);
        Son tout = e.rendre(0.5);
        auto suite = [&](const Son& s) {
            tout.g.insert(tout.g.end(), s.g.begin(), s.g.end());
            tout.d.insert(tout.d.end(), s.d.begin(), s.d.end());
        };
        for (int v = 0; v <= 100; v += 5) {
            e.regler(0, "macro.valeur", v, 0);
            suite(e.rendre(0.05));
        }
        e.regler(0, "tranche.muet", 1);
        suite(e.rendre(0.3));
        e.regler(0, "tranche.muet", 0);
        suite(e.rendre(0.3));
        e.relacher(0, 45);
        suite(e.rendre(0.5));
        ecouter("ossature", "une note, la coupure, le muet", tout);
    }
    {
        // Les 33 notes : la plus ancienne laisse sa voix sans clic.
        Etabli e(options_de_charge(48000, 0));
        for (int t = 0; t < 4; t++) e.regler(t, "melange.osc1", 4);
        Son tout = e.rendre(0.05);
        for (int k = 0; k < 40; k++) {
            e.note(k % 4, 40 + k, 100);
            const Son s = e.rendre(0.1);
            tout.g.insert(tout.g.end(), s.g.begin(), s.g.end());
            tout.d.insert(tout.d.end(), s.d.begin(), s.d.end());
        }
        ecouter("ossature", "40 notes pour 32 voix", tout);
    }
}
