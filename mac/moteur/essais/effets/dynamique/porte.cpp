// TakoTakt Atelier : la porte. Ses durées, son hystérésis, sa plage.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <initializer_list>
#include <numbers>
#include <string>
#include <utility>

#include "effets/dynamique/outils_dynamique.h"
#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_dynamique;

namespace {

// Un sinus aigu à ces niveaux (dB), chacun pendant ces secondes.
Signal paliers(std::initializer_list<std::pair<double, double>> quoi, double f = 48000) {
    std::size_t n = 0;
    for (const auto& [db, s] : quoi) n += static_cast<std::size_t>(s * f);
    Signal son = sinus(f / 5.1, 1, f, n);
    std::size_t i = 0;
    for (const auto& [db, s] : quoi)
        for (std::size_t k = 0; k < static_cast<std::size_t>(s * f); k++) son[i++] *= std::pow(10.0, db / 20);
    return son;
}

}  // namespace

ESSAI(porte_tient_ses_temps) {
    double pire = 0;
    for (double f : {44100.0, 48000.0, 96000.0})
        for (const auto& [attaque, tient, relache] : {std::array{2.0, 20.0, 30.0}, std::array{20.0, 50.0, 150.0}, std::array{100.0, 200.0, 800.0}}) {
            // Plage de −40 dB : fermée, elle laisse de quoi mesurer. −60 → −10 dB pendant assez longtemps → −60.
            const double avant = 0.05, ouvert = 1.5e-3 * attaque + 0.05;
            const Signal e = paliers({{-60, avant}, {-10, ouvert}, {-60, 1e-3 * (tient + relache) + 0.1}}, f);
            Banc b("porte", {{"porte.attaque", attaque}, {"porte.tient", tient}, {"porte.relache", relache}, {"porte.plage", -40}}, f);
            const Signal g = gain_au_fil_db(e, b.passer(e));
            const auto na = static_cast<std::size_t>(avant * f), nb = na + static_cast<std::size_t>(ouvert * f);
            const double ms = 1000 / f;
            // L'attaque : toute la montée, de fermée à ouverte (0,01 dB près de chaque bout : le demi-cosinus y
            // est plat ; on lit donc la moitié du chemin, qui tombe à la moitié du temps).
            const double moitie = en_db(0.5 * (1 + std::pow(10.0, -40 / 20.0)));
            const double a = 2 * static_cast<double>(passe(g, na, moitie, true) - static_cast<long>(na)) * ms;
            // La relâche : de 90 à 10 % du chemin, ce que la forme de la porte (0,5) fait en 54,6 % du temps
            // réglé. Son départ se lit à part : la tenue, et ce que le détecteur met à voir le son partir.
            auto quand = [&](double p) {
                const double bas = std::pow(10.0, -40 / 20.0);
                return static_cast<double>(passe(g, nb, en_db(bas + p * (1 - bas)), false) - static_cast<long>(nb)) * ms;
            };
            const double re = (quand(0.1) - quand(0.9)) / 0.5459;
            const double debut = static_cast<double>(passe(g, nb, -0.02, false) - static_cast<long>(nb)) * ms;
            const double arrivee = static_cast<double>(passe(g, nb, -39.99, false) - static_cast<long>(nb)) * ms;
            const double ecart = std::max(std::fabs(a / attaque - 1), std::fabs(re / relache - 1));
            pire = std::max(pire, ecart);
            std::printf("    %5.0f Hz : attaque %5.1f → %6.2f ; tient %5.1f → commence à baisser à %6.2f ; relâche %5.1f → %6.2f, fermée à %6.2f ms\n", f,
                        attaque, a, tient, debut, relache, re, arrivee);
            VERIFIER(debut >= tient && debut < tient + 0.1 * relache);
            VERIFIER(arrivee > tient + 0.9 * relache && arrivee < 1.02 * (tient + relache) + 1);
        }
    std::printf("    les temps : %.1f %% d'écart au plus\n", 100 * pire);
    VERIFIER(pire < 0.05);
}

ESSAI(porte_seuil_hysteresis_et_plage) {
    auto fin_db = [](const Reglages& r, const Signal& e) {
        Banc b("porte", r);
        const Signal s = b.passer(e);
        return gain_au_fil_db(e, s).back();
    };
    const Reglages vite = {{"porte.seuil", -30}, {"porte.hysteresis", 6}, {"porte.tient", 0}, {"porte.relache", 10}, {"porte.plage", -50}};
    // Elle s'ouvre au seuil, à 0,2 dB près, sur un son qui arrive en 20 ms. (Sur un front net, le détecteur
    // lit jusqu'à un dB de plus, le temps de quelques trames.)
    auto arrive = [](double db) {
        Signal e = paliers({{db, 0.3}});
        for (std::size_t i = 0; i < 960; i++) e[i] *= static_cast<double>(i) / 960;
        return e;
    };
    VERIFIER_PROCHE(fin_db(vite, arrive(-30.2)), -50, 0.01);
    VERIFIER(fin_db(vite, arrive(-29.8)) == 0);
    // Ouverte, elle le reste jusqu'à 6 dB plus bas (une tenue de 5 ms passe le creux de la marche).
    Reglages tenue = vite;
    tenue[2].second = 5;
    VERIFIER(fin_db(tenue, paliers({{-20, 0.1}, {-35.8, 0.3}})) == 0);
    VERIFIER_PROCHE(fin_db(tenue, paliers({{-20, 0.1}, {-36.2, 0.3}})), -50, 0.01);
    // Tout en bas de la plage : le silence, exactement. Ouverte : le son au bit près.
    Banc b("porte");
    b.passer(Signal(4800, 0.0));
    VERIFIER(niveaux(b.passer(bruit(0.003, 9600, 2))).crete_db == SILENCE_DB);
    const Signal fort = bruit(0.5, 9600, 3);
    b.passer(fort);
    VERIFIER(nul_db(fort, b.passer(fort)) == SILENCE_DB);
    // Un grave tenu juste au-dessus du seuil, sans tenue : elle ne bat pas à chaque période.
    Banc grave("porte", {{"porte.tient", 0}, {"porte.relache", 5}, {"porte.hysteresis", 0}, {"porte.seuil", -21}});
    grave.passer(sinus(41, 0.1, 48000, 48000));
    const Signal g41 = sinus(41, 0.1, 48000, 48000);
    VERIFIER(nul_db(g41, grave.passer(g41)) < -60);
}

ESSAI(porte_dans_son_emplacement) {
    const MesuresEffet m = mesurer_effet("porte");
    VERIFIER(m.nul_a_zero_db < -120 && m.coupe_db < -120);
    VERIFIER(m.denormaux == 0);
    VERIFIER(m.retard_annonce == 0 && m.retard_mesure == 0);
    std::printf("    coût : %.2f %% d'un cœur\n", 100 * m.cout);
    // Aucun réglage ne clique. Le seuil et l'écoute peuvent la fermer puis la rouvrir : c'est alors une
    // ouverture, dont la pente est l'attaque réglée. Le plus qu'elle puisse casser : un demi-cosinus de
    // « attaque » trames sur la crête du son.
    const double attaque = 10, trames = attaque * 48;
    const double borne = en_db(0.5 * std::pow(std::numbers::pi / trames, 2) / 2 + std::pow(2 * std::numbers::pi * 110 / 48000, 2));
    for (const std::string& id : reglages_continus("porte")) {
        const double c = cassure_en_reglant("porte", {{"porte.attaque", attaque}}, id);
        std::printf("    %-18s cassure %.1f dB (la borne d'une ouverture en 10 ms : %.1f)\n", id.c_str(), c, borne);
        VERIFIER(c < borne + 3);
    }
}

ECOUTE(dynamique_porte) {
    // Un charley et un kick dans un souffle : la porte ne garde que les coups.
    const Signal k = kick(4, 124), souffle = bruit(0.02, k.size(), 5), n = bruit_borne(0.3, 4, 16000, 2);
    Signal s(k.size());
    for (std::size_t i = 0; i < s.size(); i++) {
        const std::size_t croche = static_cast<std::size_t>(30.0 / 124 * 48000);
        s[i] = 0.7 * k[i] + souffle[i] + n[i] * std::exp(-static_cast<double>((i + croche / 2) % croche) / 900);
    }
    const Son avant{s, s, 48000};
    ecouter("effets", "porte avant", avant);
    ecouter("effets", "porte apres", passer_effet("porte", {{"porte.seuil", -20}, {"porte.tient", 20}, {"porte.relache", 80}}, avant));
}
