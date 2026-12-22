// TakoTakt Atelier : le compresseur contre la théorie. Sa courbe, ses temps, ce qu'il laisse des graves.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <utility>

#include "effets/dynamique/compression.h"
#include "effets/dynamique/outils_dynamique.h"
#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_dynamique;

namespace {

// Ce que la théorie dit, écrit à part du module : une droite de pente 1 / taux au-dessus du seuil, une
// parabole dans le genou.
double theorie_db(double niveau, double seuil, double taux, double genou) {
    const double x = niveau - seuil;
    if (x <= -genou / 2) return niveau;
    if (x >= genou / 2) return seuil + x / taux;
    return niveau + (1 / taux - 1) * (x + genou / 2) * (x + genou / 2) / (2 * genou);
}

// Un sinus qui change de niveau d'un coup, sans couper sa phase : le gain de l'effet au fil du temps.
Signal marche(double hz, double avant_db, double apres_db, double avant_s, double apres_s, double f) {
    const auto na = static_cast<std::size_t>(avant_s * f), n = na + static_cast<std::size_t>(apres_s * f);
    Signal s = sinus(hz, 1, f, n);
    for (std::size_t i = 0; i < n; i++) s[i] *= std::pow(10.0, (i < na ? avant_db : apres_db) / 20);
    return s;
}

}  // namespace

ESSAI(compresseur_suit_sa_courbe) {
    struct Cas {
        double seuil, taux, genou;
    };
    double pire = 0;
    int points = 0;
    for (const Cas& c : {Cas{-18, 4, 6}, Cas{-30, 2, 0}, Cas{-24, 20, 24}, Cas{-40, 1.5, 12}, Cas{-12, 8, 3}})
        for (double hz : {50.0, 220.0, 3000.0, 15000.0}) {
            Banc b("compresseur", {{"compresseur.seuil", c.seuil}, {"compresseur.taux", c.taux}, {"compresseur.genou", c.genou},
                                   {"compresseur.attaque", 1}, {"compresseur.relache", 20}});
            for (double niveau = -54; niveau <= 0; niveau += 9) {
                const Signal s = b.passer(sinus(hz, std::pow(10.0, niveau / 20), 48000, 9600));
                const double sort = raie_db(Signal(s.begin() + 4800, s.end()), 48000, hz);
                // L'écoute coupe un peu à 50 Hz (0,11 dB pour une coupure à 20 Hz) : c'est compté dans l'écart.
                pire = std::max(pire, std::fabs(sort - theorie_db(niveau, c.seuil, c.taux, c.genou)));
                points++;
            }
        }
    std::printf("    la courbe : %.3f dB d'écart au plus à la théorie (%d points, de 50 Hz à 15 kHz)\n", pire, points);
    VERIFIER(pire < 0.2);
}

ESSAI(compresseur_tient_ses_temps) {
    // De −30 à −6 dB, seuil à −20, 4:1, sans genou : 10,5 dB de baisse. 63,2 % du chemin, en dB, au temps réglé.
    double pire = 0;
    for (double f : {44100.0, 48000.0, 96000.0})
        for (const auto& [attaque, relache] : {std::pair{1.0, 20.0}, std::pair{10.0, 120.0}, std::pair{100.0, 600.0}}) {
            const Reglages r = {{"compresseur.seuil", -20}, {"compresseur.genou", 0}, {"compresseur.attaque", attaque}, {"compresseur.relache", relache}};
            const double part = 1 - std::exp(-1.0), but = -10.5;
            {
                Banc b("compresseur", r, f);
                const double avant = 0.05, hz = f / 5.1;
                const Signal e = marche(hz, -30, -6, avant, 8e-3 * attaque + 0.02, f);
                const Signal g = gain_au_fil_db(e, b.passer(e));
                const auto na = static_cast<std::size_t>(avant * f);
                const double ms = static_cast<double>(passe(g, na, but * part, false) - static_cast<long>(na)) / f * 1000;
                pire = std::max(pire, std::fabs(ms / attaque - 1));
                std::printf("    %5.0f Hz : attaque %5.1f ms, mesurée %6.2f", f, attaque, ms);
            }
            {
                Banc b("compresseur", r, f);
                const double avant = 8e-3 * attaque + 0.05, hz = f / 5.1;
                const Signal e = marche(hz, -6, -30, avant, 2e-3 * relache, f);
                const Signal g = gain_au_fil_db(e, b.passer(e));
                const auto na = static_cast<std::size_t>(avant * f);
                const double ms = static_cast<double>(passe(g, na, but * (1 - part), true) - static_cast<long>(na)) / f * 1000;
                pire = std::max(pire, std::fabs(ms / relache - 1));
                std::printf(" ; relâche %5.1f ms, mesurée %6.2f\n", relache, ms);
            }
        }
    std::printf("    les temps : %.1f %% d'écart au plus\n", 100 * pire);
    VERIFIER(pire < 0.05);
}

ESSAI(compresseur_ne_deforme_pas_les_graves) {
    // Réglé au plus rapide, un détecteur ordinaire suivrait l'onde et la déformerait. Ici, 12 dB de baisse.
    for (double hz : {40.0, 60.0, 110.0}) {
        Banc b("compresseur", {{"compresseur.seuil", -20}, {"compresseur.attaque", 0.1}, {"compresseur.relache", 5}, {"compresseur.genou", 0}});
        const Signal s = b.passer(sinus(hz, std::pow(10.0, -4 / 20.0), 48000, 96000));
        const double d = distorsion_db(Signal(s.begin() + 30464, s.end()), 48000, hz);
        std::printf("    %3.0f Hz, attaque 0,1 ms, relâche 5 ms : distorsion %.1f dB\n", hz, d);
        VERIFIER(d < -60);
    }
}

ESSAI(compresseur_ecoute_lien_et_silence) {
    // Sous le seuil, il rend le son au bit près.
    const Signal doux = bruit(0.02, 9600, 4);
    VERIFIER(nul_db(doux, passer_effet("compresseur", {}, {doux, doux, 48000}).g) == SILENCE_DB);
    // Le coupe-bas de l'écoute : un grave de 60 Hz ne le déclenche plus, un aigu si ; le grave reste entier.
    const Signal grave = sinus(60, 0.5, 48000, 48000), aigu = sinus(4000, 0.5, 48000, 48000);
    auto sort = [](const Signal& s, double hz, double ecoute) {
        return raie_db(passer_effet("compresseur", {{"compresseur.ecoute", ecoute}}, {s, s, 48000}).depuis(0.5).g, 48000, hz) - en_db(0.5);
    };
    VERIFIER(sort(grave, 60, 20) < -8);
    VERIFIER_PROCHE(sort(grave, 60, 500), 0, 0.001);
    VERIFIER_PROCHE(sort(aigu, 4000, 500), sort(aigu, 4000, 20), 0.05);
    // Les deux côtés baissent ensemble : l'image ne se déplace pas.
    const Son s = passer_effet("compresseur", {}, {aigu, sinus(1000, 0.05, 48000, 48000), 48000});
    VERIFIER_PROCHE(raie_db(s.depuis(0.5).g, 48000, 4000) - en_db(0.5), raie_db(s.depuis(0.5).d, 48000, 1000) - en_db(0.05), 0.001);
}

ESSAI(compresseur_dans_son_emplacement) {
    const MesuresEffet m = mesurer_effet("compresseur");
    VERIFIER(m.nul_a_zero_db < -120 && m.coupe_db < -120);
    VERIFIER(m.denormaux == 0);
    VERIFIER(m.retard_annonce == 0 && m.retard_mesure == 0);
    std::printf("    coût : %.2f %% d'un cœur\n", 100 * m.cout);
    // Aucun réglage ne clique : le pire (le gain, 24 dB en 10 ms, le lissage de la table) ne casse pas plus le
    // son que ce même gain appliqué à la main.
    Signal rampe = sinus(110, 0.25, 48000, 9600);
    for (std::size_t i = 0; i < rampe.size(); i++) rampe[i] *= std::pow(10.0, std::clamp((static_cast<double>(i) - 4800) / 480, 0.0, 1.0) * 24 / 20);
    const double borne = cassure_db(rampe) - niveaux(rampe).crete_db, repos = cassure_en_reglant("compresseur", {});
    for (const std::string& id : reglages_continus("compresseur")) {
        const double c = cassure_en_reglant("compresseur", {}, id);
        std::printf("    %-22s cassure %.1f dB (au repos %.1f, une rampe de 24 dB %.1f)\n", id.c_str(), c, repos, borne);
        VERIFIER(c < borne + 3);
    }
}

ECOUTE(dynamique_compresseur) {
    const Signal k = kick(4, 124), b = basse(55, 4), n = bruit_borne(0.15, 4, 16000, 2);
    Signal s(k.size());
    for (std::size_t i = 0; i < s.size(); i++) {
        const std::size_t croche = static_cast<std::size_t>(30.0 / 124 * 48000);
        s[i] = 0.4 * k[i] + 0.25 * b[i] + 0.6 * n[i] * std::exp(-static_cast<double>(i % croche) / 1500);
    }
    const Son avant{s, s, 48000};
    ecouter("effets", "compresseur avant", avant);
    ecouter("effets", "compresseur apres", passer_effet("compresseur", {{"compresseur.seuil", -24}, {"compresseur.attaque", 15}, {"compresseur.relache", 90}, {"compresseur.gain", 3}}, avant));
}
