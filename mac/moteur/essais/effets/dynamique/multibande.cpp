// TakoTakt Atelier : la compression multibande contre la théorie. Ses trois bandes font le son d'entrée, chacune suit
// sa courbe sans toucher aux autres, et un silence reste un silence.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "effets/couleur/outils_couleur.h"
#include "effets/dynamique/outils_dynamique.h"
#include "essai.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"
#include "sequence/maquettes.h"

using namespace atelier;
using namespace atelier::banc;
using atelier::banc::couleur::des_deux;
using atelier::banc::couleur::EffetNu;
using atelier::essais_dynamique::basse;
using atelier::essais_dynamique::cassure_en_reglant;
using atelier::essais_dynamique::kick;
using atelier::essais_dynamique::passe;
using atelier::essais_dynamique::Reglages;
using atelier::essais_dynamique::reglages_continus;

namespace {

double ampl(double db) { return std::pow(10.0, db / 20); }

// Ce que dit la théorie, écrit à part du module : deux droites de pente 1 / taux, raccordées au son tel quel par une
// parabole de 4 dB, jamais plus de 24 dB, et plus rien à −60.
struct Bande {
    double faible, fort, taux;
};
constexpr Bande GRAVES{-26, -24, 5.7}, MILIEU{-29, -24, 6.5}, AIGUS{-34, -29, 6.5};
double coude(double x) { return x <= -2 ? 0 : (x >= 2 ? x : (x + 2) * (x + 2) / 8); }
double theorie_db(const Bande& b, double niveau) {
    const double pente = 1 - 1 / b.taux, u = std::clamp((niveau + 60) / 12, 0.0, 1.0);
    return std::min(24.0, pente * coude(b.faible - niveau)) * (3 * u * u - 2 * u * u * u) - std::min(24.0, pente * coude(niveau - b.fort));
}

// Du bruit et un kick : de quoi occuper les trois bandes à la fois.
Son melee(double secondes, double f = 48000) {
    const Signal k = kick(secondes, 124, f), b = bruit(0.1, k.size(), 5), c = bruit(0.1, k.size(), 6);
    return {somme(k, b), somme(k, c), f};
}

// L'amplitude d'un sinus de « periode » trames, à chaque trame : sur une période entière, centrée. Sa phase n'y compte pas.
Signal amplitude(const Signal& s, int periode) {
    const int demi = periode / 2;
    const double w = 2 * std::numbers::pi / periode;
    Signal a(s.size(), 0.0);
    for (std::size_t i = demi; i + demi < s.size(); i++) {
        double c = 0, q = 0;
        for (int k = -demi; k <= demi; k++) {
            c += s[i + k] * std::cos(w * k);
            q += s[i + k] * std::sin(w * k);
        }
        a[i] = 2 * std::hypot(c, q) / periode;
    }
    return a;
}

// Le gain d'un traitement à cette fréquence, d'après ce que devient une impulsion.
double gain_de(const Signal& impulsion, double hz) {
    double c = 0, q = 0;
    for (std::size_t i = 0; i < impulsion.size(); i++) {
        const double w = 2 * std::numbers::pi * hz / 48000 * static_cast<double>(i);
        c += impulsion[i] * std::cos(w);
        q += impulsion[i] * std::sin(w);
    }
    return en_db(std::hypot(c, q));
}

double reste_db(const Son& a, const Son& b) { return std::max(nul_db(a.g, b.g), nul_db(a.d, b.d)); }

}  // namespace

ESSAI(multibande_ses_bandes_font_le_son_d_entree) {
    for (double f : {44100.0, 48000.0, 96000.0}) {
        const Son s = melee(2, f);
        for (const auto& [c1, c2] : {std::pair{60.0, 1000.0}, std::pair{120.0, 2500.0}, std::pair{400.0, 6000.0}}) {
            // Depth à 0 : au bit près.
            EffetNu rien("multibande", {{"multibande.quantite", 0}, {"multibande.coupe1", c1}, {"multibande.coupe2", c2}}, f);
            VERIFIER(reste_db(s, rien.passer(s)) == SILENCE_DB);
            VERIFIER(rien.retard() == 0);
            // Les trois bandes au même gain, et la sortie qui le défait : leur somme est l'entrée.
            EffetNu egales("multibande", {{"multibande.quantite", 0}, {"multibande.graves", 7.3}, {"multibande.medium", 7.3}, {"multibande.aigus", 7.3},
                                          {"multibande.sortie", -7.3}, {"multibande.coupe1", c1}, {"multibande.coupe2", c2}}, f);
            const double reste = reste_db(s, egales.passer(s));
            std::printf("    %5.0f Hz, coupé à %3.0f et %4.0f Hz : il reste %.0f dB\n", f, c1, c2, reste);
            VERIFIER(reste < -120);
        }
    }
}

ESSAI(multibande_un_gain_ne_deborde_pas_sur_ses_voisines) {
    // Sans compression, trois gains éloignés : chaque bande a le sien en son milieu, et entre deux la courbe va de l'un
    // à l'autre sans bosse ni creux, MIX à moitié compris.
    using Gains = std::vector<double>;
    for (const Gains& g : {Gains{8, -10, 8}, Gains{-12, 12, -12}, Gains{12, -12, 6}, Gains{-10, 8, 8}}) {
        const Reglages r = {{"multibande.quantite", 0}, {"multibande.graves", g[0]}, {"multibande.medium", g[1]}, {"multibande.aigus", g[2]}};
        for (double melange : {100.0, 50.0}) {
            const std::vector<double> hz = frequences_log(22, 20000, 90);
            Signal coup = silence(32768);
            coup[64] = 1;
            const Signal sort = passer_effet("multibande", banc::couleur::avec(r, {{"multibande.melange", melange}}), des_deux(coup)).g;
            std::vector<double> db;
            for (double x : hz) db.push_back(gain_de(sort, x));
            Gains v;
            for (double x : g) v.push_back(en_db(1 - melange / 100 + melange / 100 * ampl(x)));
            double ecart = 0, retour = 0, hors = 0;
            for (std::size_t i = 0; i < hz.size(); i++) {
                hors = std::max({hors, db[i] - *std::max_element(v.begin(), v.end()), *std::min_element(v.begin(), v.end()) - db[i]});
                if (hz[i] < 30) ecart = std::max(ecart, std::fabs(db[i] - v[0]));
                if (hz[i] > 480 && hz[i] < 620) ecart = std::max(ecart, std::fabs(db[i] - v[1]));
                if (hz[i] > 14000) ecart = std::max(ecart, std::fabs(db[i] - v[2]));
                // D'une bande à la suivante, la courbe va toujours du même côté.
                if (i > 0 && hz[i] < 500) retour = std::max(retour, (v[1] > v[0] ? -1 : 1) * (db[i] - db[i - 1]));
                if (i > 0 && hz[i - 1] > 600) retour = std::max(retour, (v[2] > v[1] ? -1 : 1) * (db[i] - db[i - 1]));
            }
            std::printf("    %+3.0f %+3.0f %+3.0f dB, mélange %3.0f %% : %.2f dB d'écart au milieu des bandes, %.2f dehors, %.2f à rebours\n", g[0], g[1], g[2], melange,
                        ecart, hors, retour);
            VERIFIER(ecart < 1);
            if (melange == 100) VERIFIER(hors < 0.05 && retour < 0.05);
            else VERIFIER(hors < 1);
        }
    }
}

ESSAI(multibande_chaque_bande_suit_sa_courbe) {
    struct Cas {
        const char* nom;
        Bande b;
        double hz, c1, c2;
    };
    double pire = 0;
    for (const Cas& c : {Cas{"les graves", GRAVES, 45, 400, 6000}, Cas{"le milieu", MILIEU, 600, 60, 6000}, Cas{"les aigus", AIGUS, 12000, 60, 1000}})
        for (double f : {44100.0, 48000.0, 96000.0})
            for (double dose : {100.0, 50.0}) {
                double la = 0;
                for (double niveau = -72; niveau <= 6; niveau += 3) {
                    EffetNu e("multibande", {{"multibande.quantite", dose}, {"multibande.coupe1", c.c1}, {"multibande.coupe2", c.c2}, {"multibande.temps", 25}}, f);
                    const Signal s = sinus(c.hz, ampl(niveau), f, static_cast<std::size_t>(1.2 * f));
                    const Signal y = e.passer(des_deux(s, f)).g;
                    const double gain = raie_db(Signal(y.end() - static_cast<long>(0.3 * f), y.end()), f, c.hz) - niveau;
                    la = std::max(la, std::fabs(gain - 0.01 * dose * theorie_db(c.b, niveau)));
                }
                pire = std::max(pire, la);
                if (f == 48000) std::printf("    %s, Depth %3.0f %% : %.2f dB d'écart au plus à la théorie\n", c.nom, dose, la);
            }
    std::printf("    à 44,1, 48 et 96 kHz : %.2f dB au plus\n", pire);
    VERIFIER(pire < 0.5);
}

ESSAI(multibande_un_son_faible_remonte_un_fort_baisse) {
    // Les trois bandes à la fois : un grave fort, un milieu faible, un aigu faible. Chacune fait ce qu'elle ferait seule.
    const Signal grave = sinus(50, ampl(-6), 48000, 96000), milieu = sinus(600, ampl(-45), 48000, 96000), aigu = sinus(11000, ampl(-46), 48000, 96000);
    auto gains = [](const Signal& s, double montee) {
        EffetNu e("multibande", {{"multibande.quantite", 100}, {"multibande.montee", montee}});
        const Son y = e.passer(des_deux(s));
        const Signal fin(y.g.begin() + 62464, y.g.end());
        return std::vector<double>{raie_db(fin, 48000, 50) + 6, raie_db(fin, 48000, 600) + 45, raie_db(fin, 48000, 11000) + 46};
    };
    const std::vector<double> tout = gains(somme(grave, somme(milieu, aigu)), 100), seul = gains(somme(milieu, aigu), 100), sans = gains(somme(grave, somme(milieu, aigu)), 0);
    std::printf("    grave fort %+.1f dB, milieu faible %+.1f, aigu faible %+.1f ; sans le grave : %+.1f et %+.1f ; Upward à 0 : %+.1f, %+.1f, %+.1f\n", tout[0], tout[1], tout[2], seul[1],
                seul[2], sans[0], sans[1], sans[2]);
    VERIFIER(tout[0] < -12 && tout[1] > 10 && tout[2] > 8);
    // Un grave 39 dB plus fort, à une octave et quart de la coupure, ne retient le milieu que de 2 dB.
    VERIFIER_PROCHE(tout[1], seul[1], 2.5);
    VERIFIER_PROCHE(tout[2], seul[2], 0.2);
    VERIFIER(sans[0] < -12 && std::fabs(sans[1]) < 1 && std::fabs(sans[2]) < 0.1);
}

ESSAI(multibande_un_silence_reste_un_silence) {
    const Reglages a_fond = {{"multibande.quantite", 100}, {"multibande.montee", 100}};
    {
        EffetNu e("multibande", a_fond);
        VERIFIER(niveaux(e.passer(des_deux(silence(48000))).g).crete_db == SILENCE_DB);
        // Un souffle à −75 dB n'est pas remonté du tout.
        const Son souffle = des_deux(bruit(ampl(-75), 96000, 9));
        VERIFIER(reste_db(souffle, e.passer(souffle)) < -120);
    }
    {
        // Après un son fort, le silence revient et plus rien ne sort.
        EffetNu e("multibande", a_fond);
        e.passer(melee(2));
        const Son queue = e.passer(des_deux(silence(5 * 48000)));
        const double apres = niveaux(queue.depuis(0.2).g).crete_db;
        std::printf("    0,2 s après un son fort : %.0f dB ; à la fin : %.0f\n", apres, niveaux(queue.depuis(4).g).crete_db);
        VERIFIER(apres < -120 && niveaux(queue.depuis(4).g).crete_db == SILENCE_DB);
    }
    {
        // Un son qui meurt (une queue de réverbe) ne remonte jamais en mourant.
        EffetNu e("multibande", a_fond);
        Signal s = sinus(600, 0.5, 48000, 4 * 48000);
        for (std::size_t i = 0; i < s.size(); i++) s[i] *= ampl(-20.0 * static_cast<double>(i) / 48000);
        const Signal v = enveloppe(e.passer(des_deux(s)).g, 48000, 20);
        double remonte = 0;
        for (std::size_t i = 6; i < v.size(); i++) remonte = std::max(remonte, en_db(v[i]) - en_db(v[i - 1]));
        std::printf("    un son qui meurt de 20 dB par seconde : il remonte de %.2f dB au plus d'un instant à l'autre\n", remonte);
        VERIFIER(remonte < 0.3);
    }
    // Et jamais plus de 24 dB, dans un sens ou dans l'autre.
    double haut = 0, bas = 0;
    for (double niveau = -80; niveau <= 18; niveau += 2) {
        EffetNu e("multibande", a_fond);
        const Signal y = e.passer(des_deux(sinus(600, ampl(niveau), 48000, 96000))).g;
        const double gain = raie_db(Signal(y.begin() + 62464, y.end()), 48000, 600) - niveau;
        haut = std::max(haut, gain);
        bas = std::min(bas, gain);
    }
    std::printf("    de −80 à +18 dB : de %+.1f à %+.1f dB\n", bas, haut);
    VERIFIER(haut < 24.1 && bas > -24.1);
}

ESSAI(multibande_tient_ses_temps) {
    // Le milieu, d'un niveau à un autre : 63 % du chemin, en dB, en 13 ms vers le bas, en 430 ms vers le haut.
    double pire = 0;
    for (double f : {44100.0, 48000.0, 96000.0})
        for (double temps : {50.0, 100.0, 400.0}) {
            constexpr int PERIODE = 51;
            const double part = 1 - std::exp(-1.0), attaque = 0.13 * temps, relache = 4.3 * temps;
            const Reglages r = {{"multibande.quantite", 100}, {"multibande.montee", 0}, {"multibande.temps", temps}, {"multibande.coupe1", 60}, {"multibande.coupe2", 6000}};
            auto mesure = [&](double avant_db, double apres_db, double avant_s, double apres_s) {
                EffetNu e("multibande", r, f);
                const auto na = static_cast<std::size_t>(avant_s * f), n = na + static_cast<std::size_t>(apres_s * f);
                Signal s = sinus(f / PERIODE, 1, f, n);
                for (std::size_t i = 0; i < n; i++) s[i] *= ampl(i < na ? avant_db : apres_db);
                const Signal entre = amplitude(s, PERIODE), sort = amplitude(e.passer(des_deux(s, f)).g, PERIODE);
                Signal g(n, 0.0);
                for (std::size_t i = PERIODE; i + PERIODE < n; i++) g[i] = en_db(sort[i] / entre[i]);
                const double de = g[na - 200], a = g[n - 200];
                return static_cast<double>(passe(g, na + PERIODE, de + part * (a - de), a > de) - static_cast<long>(na)) / f * 1000;
            };
            const double descend = mesure(-26.5, -6, 0.2 + relache / 200, 0.01 * attaque + 0.05), monte = mesure(-6, -26.5, 0.01 * attaque + 0.1, 0.007 * relache);
            std::printf("    %5.0f Hz, Time %3.0f %% : %5.1f ms pour baisser (%.1f), %6.1f pour revenir (%.1f)\n", f, temps, descend, attaque, monte, relache);
            pire = std::max({pire, std::fabs(descend / attaque - 1), std::fabs(monte / relache - 1)});
        }
    std::printf("    les temps : %.1f %% d'écart au plus\n", 100 * pire);
    VERIFIER(pire < 0.05);
}

ESSAI(multibande_ne_deforme_pas_les_graves) {
    for (double hz : {40.0, 60.0, 110.0}) {
        EffetNu e("multibande", {{"multibande.quantite", 100}, {"multibande.temps", 25}});
        const Signal s = e.passer(des_deux(sinus(hz, ampl(-4), 48000, 5 * 48000))).g;
        const double d = distorsion_db(Signal(s.end() - 65536, s.end()), 48000, hz);
        std::printf("    %3.0f Hz, Depth 100 %%, Time 25 %% : distorsion %.1f dB\n", hz, d);
        VERIFIER(d < -60);
    }
}

ESSAI(multibande_toutes_les_tailles_de_lots) {
    const Son s = melee(1);
    const Reglages r = {{"multibande.quantite", 80}, {"multibande.graves", 3}, {"multibande.sortie", -2}};
    EffetNu entier("multibande", r);
    const Son a = entier.passer(s);
    for (int lot : {1, 2, 3, 7, 13, 0}) {
        EffetNu e("multibande", r);
        VERIFIER(reste_db(a, e.passer(s, lot)) < -250);
    }
    // Les deux côtés bougent ensemble : l'image ne se déplace pas.
    EffetNu e("multibande", r);
    const Son y = e.passer({sinus(600, 0.5, 48000, 48000), sinus(600, 0.05, 48000, 48000), 48000});
    VERIFIER_PROCHE(niveaux(y.depuis(0.5).g).rms_db - niveaux(y.depuis(0.5).d).rms_db, 20, 0.001);
}

ESSAI(multibande_dans_son_emplacement) {
    const MesuresEffet m = mesurer_effet("multibande", {{"multibande.quantite", 100}});
    VERIFIER(m.nul_a_zero_db < -120 && m.coupe_db < -120);
    VERIFIER(m.denormaux == 0);
    // Ses coupures tournent la phase : le retard se lit quand elles ne font rien.
    VERIFIER(m.retard_annonce == 0 && mesurer_effet("multibande", {{"multibande.quantite", 0}}).retard_mesure == 0);
    std::printf("    coût : %.2f %% d'un cœur\n", 100 * m.cout);
    // Aucun réglage ne clique : pas plus de cassure que le plus grand d'entre eux (la sortie, 48 dB en 10 ms, le
    // lissage de la table) appliqué à la main.
    Signal rampe = sinus(110, 0.25, 48000, 9600);
    for (std::size_t i = 0; i < rampe.size(); i++) rampe[i] *= ampl(std::clamp((static_cast<double>(i) - 4800) / 480, 0.0, 1.0) * 48 - 24);
    const double borne = cassure_db(rampe) - niveaux(rampe).crete_db, repos = cassure_en_reglant("multibande", {});
    for (const std::string& id : reglages_continus("multibande")) {
        const double c = cassure_en_reglant("multibande", {}, id);
        std::printf("    %-20s cassure %.1f dB (au repos %.1f, une rampe de 48 dB %.1f)\n", id.c_str(), c, repos, borne);
        VERIFIER(c < borne + 3);
    }
}

BANC(multibande_cout) {
    for (const char* module : {"compresseur", "multibande"}) {
        EffetNu e(module);
        const Son s = melee(20);
        dire_cout(module, calcul_s([&] { e.passer(s); }), 20);
    }
}

// Avant et après, au même niveau moyen (la sortie rattrape) : le plus fort paraît toujours meilleur.
ECOUTE(dynamique_multibande) {
    auto comparer = [](const std::string& quoi, const Son& avant) {
        constexpr const char* NOMS[] = {" 1 avant", " 2 apres, Depth 50", " 3 apres, Depth 100"};
        std::vector<Son> sons = {avant};
        for (double dose : {50.0, 100.0}) {
            const double monte = niveaux(passer_effet("multibande", {{"multibande.quantite", dose}}, avant).g).rms_db - niveaux(avant.g).rms_db;
            sons.push_back(passer_effet("multibande", {{"multibande.quantite", dose}, {"multibande.sortie", std::clamp(-monte, -24.0, 24.0)}}, avant));
            std::printf("    %s, Depth %.0f : %+.1f dB rattrapés\n", quoi.c_str(), dose, -monte);
        }
        // Les trois baissés d'autant : aucun ne dépasse −1 dB.
        double haut = 0;
        for (const Son& s : sons)
            for (const Signal* c : {&s.g, &s.d})
                for (double x : *c) haut = std::max(haut, std::fabs(x));
        const double fois = std::min(1.0, ampl(-1) / haut);
        for (std::size_t k = 0; k < sons.size(); k++) {
            for (Signal* c : {&sons[k].g, &sons[k].d})
                for (double& x : *c) x *= fois;
            ecouter("effets", "multi " + quoi + NOMS[k], sons[k]);
        }
    };
    // Le morceau des maquettes, à 145 BPM : entier, puis une piste à la fois.
    auto jouer = [](int seule) {
        lien::ProjetDit p;
        essais::dire_les_maquettes([&p](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { p.noter(msg::Reglage{t, rang, i, v}); });
        p.noter(msg::Reglage{255, 0, reg::id::morceau_tempo, 145});
        constexpr const char* SONS[] = {"nappes/super_scie_pousse", "basses/basse_acide_pousse", "claviers/pluck_pousse", "solos/flute_pousse", "kits/beton"};
        constexpr double VOLUMES[] = {-6, 0, -5, -4, 6};
        for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) poser_le_son(p, t, SONS[t], false);
        for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) p.noter(msg::Reglage{t, 0, reg::id::tranche_volume, seule < 0 || seule == t ? VOLUMES[t] : -90});
        p.noter(msg::Reglage{GENERAL, 0, reg::id::general_continu, 1});
        MorceauJoue m(p, 48000, 0, 1, true);
        Son s;
        m.lire();
        m.rendre(4 * 240 / 145.0, TOUR, &s.g, &s.d);
        return s;
    };
    comparer("morceau", jouer(-1));
    comparer("nappe", jouer(0));
    comparer("basse", jouer(1));
    comparer("batterie", jouer(4));
}
