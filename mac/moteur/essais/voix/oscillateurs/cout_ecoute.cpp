// TakoTakt Atelier : ce que coûtent les oscillateurs (make -C mac banc), et de quoi les écouter
// (make -C mac ecoute : mac/build/ecoute/oscillateurs/).
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <functional>
#include <utility>
#include <vector>

#include "essai.h"
#include "voix/oscillateurs/outils_osc.h"
#include "voix/oscillateurs/tables.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_osc;

namespace {

constexpr double SECONDES = 10;
using Reglages = std::vector<std::pair<const char*, double>>;

// Le module seul, ces réglages tenus sur C3 : le temps de calcul de dix secondes de son.
double cout_de(const Reglages& reglages, double frequence = 48000) {
    Seul s(frequence);
    for (const auto& [id, valeur] : reglages) s.regler(id, valeur);
    s.note(60);
    s.calculer(0.1);
    return s.calculer(SECONDES);
}

void dire(const char* quoi, const Reglages& reglages) { dire_cout(quoi, cout_de(reglages), SECONDES); }

// ---- L'écoute.
// Un son à écouter : 12 dB sous la pleine échelle, 5 ms de fondu à chaque bout.
Son pret(Son s) {
    const auto fondu = static_cast<std::size_t>(0.005 * s.frequence);
    for (std::size_t i = 0; i < s.g.size(); i++) {
        const double bord = static_cast<double>(std::min(i, s.g.size() - 1 - i)) / static_cast<double>(fondu);
        const double g = 0.25 * std::min(1.0, bord);
        s.g[i] *= g;
        s.d[i] *= g;
    }
    return s;
}
void suite(Son& tout, const Son& s) {
    tout.frequence = s.frequence;
    tout.g.insert(tout.g.end(), s.g.begin(), s.g.end());
    tout.d.insert(tout.d.end(), s.d.begin(), s.d.end());
    tout.g.insert(tout.g.end(), 4800, 0.0);
    tout.d.insert(tout.d.end(), 4800, 0.0);
}
// Une note tenue « secondes », avec un geste (le temps va de 0 à 1 sur la durée).
Son jouer(const Reglages& reglages, double note, double secondes, const std::function<void(Seul&, double)>& geste = {}) {
    Seul s;
    for (const auto& [id, valeur] : reglages) s.regler(id, valeur);
    if (geste) geste(s, 0);
    s.note(note, 7);
    return pret(s.rendre(secondes, [&](double t) {
        if (geste) geste(s, t / secondes);
    }));
}
// De 0 à 1 et retour.
double aller_retour(double x) { return 1 - std::fabs(2 * x - 1); }

}  // namespace

BANC(oscillateurs_cout) {
    const voix::osc::Banque& banque = voix::osc::Banque::usine();
    std::printf("    Les tables d'usine : %d tables de %d cadres, %.1f Mo, fabriquées en %.0f ms au lancement.\n", banque.tables(), banque.cadres(),
                static_cast<double>(banque.octets()) / 1e6, 1000 * banque.secondes());
    std::printf("    Le module seul, une voix tenue sur C3, à 48 kHz (huit fois) :\n");
    const double rien = cout_de({{"melange.osc1", 0}});
    dire_cout("aucun oscillateur ne sonne", rien, SECONDES);
    dire("une scie (le son par défaut)", {});
    dire("un carré", {{"osc1.onde", CARRE}});
    dire("un triangle", {{"osc1.onde", TRIANGLE}});
    dire("un sinus", {{"osc1.onde", SINUS}});
    dire("une table", {{"osc1.onde", TABLE}});
    dire("un carré, sa largeur à 60 %", {{"osc1.onde", CARRE}, {"osc1.torsion", LARGEUR}, {"osc1.quantite", 60}});
    dire("une scie pliée à 60 %", {{"osc1.torsion", PLI}, {"osc1.quantite", 60}});
    dire("une table en synchro à 60 %", {{"osc1.onde", TABLE}, {"osc1.torsion", SYNCHRO}, {"osc1.quantite", 60}});
    dire("une scie, unisson de 7", {{"osc1.unisson", 7}, {"osc1.ecart", 15}, {"osc1.stereo", 80}});
    dire("trois scies", {{"melange.osc2", 100}, {"melange.osc3", 100}});
    dire("trois scies à 7 unités (21 scies)", {{"melange.osc2", 100}, {"melange.osc3", 100}, {"osc1.unisson", 7}, {"osc2.unisson", 7}, {"osc3.unisson", 7}, {"osc1.ecart", 15}, {"osc2.ecart", 20}, {"osc3.ecart", 25}});
    dire("trois tables à 7 unités (21 tables)", {{"osc1.onde", TABLE}, {"osc2.onde", TABLE}, {"osc3.onde", TABLE}, {"melange.osc2", 100}, {"melange.osc3", 100}, {"osc1.unisson", 7}, {"osc2.unisson", 7}, {"osc3.unisson", 7}, {"osc1.ecart", 15}});
    dire("Sync : deux scies", {{"melange.mode", SYNC}, {"melange.osc2", 100}, {"osc2.demi_tons", 19}});
    dire("FM : un sinus par un sinus", {{"melange.mode", FM}, {"osc1.onde", SINUS}, {"osc2.onde", SINUS}, {"melange.fm", 40}});
    dire("Anneau : deux scies", {{"melange.mode", ANNEAU}, {"melange.osc2", 100}, {"osc2.demi_tons", 7}});
    dire_cout("le sous-oscillateur (un sinus), en plus", cout_de({{"melange.sub", 50}}) - cout_de({}), SECONDES);
    dire_cout("le bruit blanc, en plus", cout_de({{"melange.bruit", 50}}) - cout_de({}), SECONDES);
    dire_cout("le bruit rose, en plus", cout_de({{"melange.bruit", 50}, {"melange.bruit_sorte", 1}}) - cout_de({}), SECONDES);
    dire_cout("le bruit en bande, en plus", cout_de({{"melange.bruit", 50}, {"melange.bruit_sorte", 2}}) - cout_de({}), SECONDES);
    dire_cout("une scie à 96 kHz (quatre fois)", cout_de({}, 96000), SECONDES);
    // Dans le moteur entier : ce que coûte une voix de plus (de 16 à 32), avec les filtres et les enveloppes
    // qui s'y trouvent (ceux des exemples avant la fusion de S11 et de S12).
    auto moteur = [](int voix, const Reglages& reglages) {
        Etabli e;
        e.regler(0, "melange.osc1", 3);
        for (const auto& [id, valeur] : reglages) e.regler(0, id, valeur);
        for (int k = 0; k < voix; k++) e.note(0, 40 + 2 * k, 100);
        e.rendre(0.1);
        return calcul_s([&] { e.rendre(SECONDES); });
    };
    std::printf("    Dans le moteur entier, une voix de plus (de 16 à 32), filtres et enveloppes compris :\n");
    dire_cout("une scie", (moteur(32, {}) - moteur(16, {})) / 16, SECONDES);
    dire_cout("deux scies à 3 unités, un sous-oscillateur", (moteur(32, {{"melange.osc2", 3}, {"osc1.unisson", 3}, {"osc2.unisson", 3}, {"melange.sub", 2}}) -
                                                        moteur(16, {{"melange.osc2", 3}, {"osc1.unisson", 3}, {"osc2.unisson", 3}, {"melange.sub", 2}})) / 16, SECONDES);
    dire_cout("32 voix d'une scie", moteur(32, {}), SECONDES);
}

ECOUTE(oscillateurs) {
    const char* D = "oscillateurs";
    {
        Son tout;
        for (int onde : {SCIE, CARRE, TRIANGLE, SINUS}) suite(tout, jouer({{"osc1.onde", onde}}, 60, 1.2));
        ecouter(D, "01 scie, carré, triangle, sinus sur C3", tout);
    }
    ecouter(D, "02 scie de C0 à C8", jouer({}, 24, 10, [](Seul& s, double x) { s.hauteur(24 + 96 * x); }));
    ecouter(D, "03 carré, la largeur de 50 à 5 % et retour", jouer({{"osc1.onde", CARRE}, {"osc1.torsion", LARGEUR}}, 48, 6, [](Seul& s, double x) { s.regler("osc1.quantite", 100 * aller_retour(x)); }));
    {
        const char* torsions[6] = {"", "courbure", "pli", "synchro", "miroir", "largeur"};
        const char* ondes[6] = {"scie", "carré", "triangle", "sinus", "", "table Voyelles"};
        int rang = 4;
        for (int torsion : {COURBURE, PLI, SYNCHRO, MIROIR, LARGEUR}) {
            Son tout;
            for (int onde : {SINUS, SCIE, TABLE})
                suite(tout, jouer({{"osc1.onde", onde}, {"osc1.torsion", torsion}}, 48, 5, [](Seul& s, double x) { s.regler("osc1.quantite", 100 * aller_retour(x)); }));
            char nom[120];
            std::snprintf(nom, sizeof nom, "%02d torsion %s de 0 à 100 %% et retour : %s, %s, %s", rang++, torsions[torsion], ondes[SINUS], ondes[SCIE], ondes[TABLE]);
            ecouter(D, nom, tout);
        }
    }
    {
        const reg::Reglage* r = reg::trouver("osc1.table");
        for (int t = 0; t < static_cast<int>(r->nb_choix); t++) {
            Son tout;
            suite(tout, jouer({{"osc1.onde", TABLE}, {"osc1.table", t}}, 45, 6, [](Seul& s, double x) { s.regler("osc1.position", 100 * aller_retour(x)); }));
            suite(tout, jouer({{"osc1.onde", TABLE}, {"osc1.table", t}, {"osc1.unisson", 3}, {"osc1.ecart", 8}, {"osc1.stereo", 100}}, 57, 6,
                              [](Seul& s, double x) { s.regler("osc1.position", 100 * aller_retour(x)); }));
            char nom[120];
            std::snprintf(nom, sizeof nom, "%02d table %s, la position de 0 à 100 %% et retour", 9 + t, r->choix[t]);
            ecouter(D, nom, tout);
        }
    }
    ecouter(D, "17 unisson de 7 scies, l'écart de 0 à 50 centièmes, étalé", jouer({{"osc1.unisson", 7}, {"osc1.stereo", 100}}, 48, 6, [](Seul& s, double x) { s.regler("osc1.ecart", 50 * x); }));
    ecouter(D, "18 unisson de 1 à 7 scies, 15 centièmes", [] {
        Son tout;
        for (int n = 1; n <= 7; n++) suite(tout, jouer({{"osc1.unisson", n}, {"osc1.ecart", 15}, {"osc1.stereo", 70}}, 48, 1.5));
        return tout;
    }());
    {
        Son tout;
        for (int onde : {SCIE, CARRE, SINUS, TABLE})
            suite(tout, jouer({{"melange.mode", SYNC}, {"melange.osc1", 0}, {"melange.osc2", 100}, {"osc2.onde", onde}}, 45, 5, [](Seul& s, double x) { s.regler("osc2.fin", 3600 * aller_retour(x)); }));
        ecouter(D, "19 Sync : l'esclave monte de trois octaves et revient (scie, carré, sinus, table)", tout);
    }
    {
        Son tout;
        for (double demi_tons : {0.0, 12.0, 19.0}) {
            suite(tout, jouer({{"melange.mode", FM}, {"osc1.onde", SINUS}, {"osc2.onde", SINUS}, {"osc1.phase", 1}, {"osc2.phase", 1}, {"osc2.demi_tons", demi_tons}}, 57, 5,
                              [](Seul& s, double x) { s.regler("melange.fm", 100 * aller_retour(x)); }));
        }
        suite(tout, jouer({{"melange.mode", FM}, {"osc1.onde", TABLE}, {"osc1.table", 1}, {"osc2.onde", SINUS}, {"osc1.phase", 1}, {"osc2.phase", 1}}, 57, 5,
                          [](Seul& s, double x) { s.regler("melange.fm", 60 * aller_retour(x)); }));
        ecouter(D, "20 FM : l'indice de 0 à 4π et retour (rapports 1, 2, 3 ; puis une table pour porteuse)", tout);
    }
    {
        Son tout;
        for (int onde : {SINUS, SCIE})
            suite(tout, jouer({{"melange.mode", ANNEAU}, {"melange.osc1", 0}, {"melange.osc2", 100}, {"osc1.onde", onde}, {"osc2.onde", onde}}, 57, 5,
                              [](Seul& s, double x) { s.regler("osc2.fin", 2400 * aller_retour(x)); }));
        ecouter(D, "21 Anneau : l'oscillateur 2 monte de deux octaves et revient (sinus, scies)", tout);
    }
    {
        Son tout;
        for (int onde : {0, 1, 2})
            for (int octave : {0, 1}) suite(tout, jouer({{"melange.osc1", 40}, {"melange.sub", 100}, {"melange.sub_onde", onde}, {"melange.sub_octave", octave}}, 60, 1.5));
        ecouter(D, "22 sous-oscillateur sous une scie : sinus, carré, triangle, à une puis deux octaves", tout);
    }
    {
        Son tout;
        suite(tout, jouer({{"melange.osc1", 0}, {"melange.bruit", 50}}, 60, 3));
        suite(tout, jouer({{"melange.osc1", 0}, {"melange.bruit", 50}, {"melange.bruit_sorte", 1}}, 60, 3));
        suite(tout, jouer({{"melange.osc1", 0}, {"melange.bruit", 50}, {"melange.bruit_sorte", 2}}, 60, 6, [](Seul& s, double x) { s.regler("melange.bruit_frequence", 60 * std::pow(200.0, aller_retour(x))); }));
        ecouter(D, "23 bruit blanc, rose, puis en bande de 60 Hz à 12 kHz et retour", tout);
    }
    ecouter(D, "24 trois oscillateurs : deux scies à 7 unités et une table, un sous-oscillateur", jouer({{"melange.osc1", 60}, {"melange.osc2", 60}, {"melange.osc3", 50}, {"osc1.unisson", 7}, {"osc2.unisson", 7}, {"osc1.ecart", 14}, {"osc2.ecart", 22}, {"osc2.demi_tons", 12}, {"osc1.stereo", 100}, {"osc2.stereo", 100}, {"osc3.onde", TABLE}, {"osc3.table", 3}, {"melange.sub", 50}}, 45, 8, [](Seul& s, double x) { s.regler("osc3.position", 100 * aller_retour(x)); }));
}
