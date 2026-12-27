// TakoTakt Atelier : l'étage du live (live/live.h) seul. Au repos il ne touche à rien ; pris ou rendu, aucun geste ne
// claque ; ce qui est calé tombe sur le morceau ; tout à fond, le plafond du limiteur tient ; un geste sur du silence
// laisse la carte se fermer.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <numbers>
#include <string>
#include <vector>

#include "effets/dynamique/outils_dynamique.h"
#include "essai.h"
#include "live/outils_live.h"
#include "mesures/banc.h"
#include "noyau/atelier.h"
#include "noyau/garde.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_live;

namespace {

namespace geste = reg::geste;

constexpr double VISEE_DB = -70;

// Un sinus sans fin, à prendre par morceaux.
struct Source {
    double hz = 208, amplitude = 0.5, frequence = 48000;
    std::size_t t = 0;
    Son suite(std::size_t n) {
        Signal s(n);
        for (double& x : s) x = amplitude * std::sin(2 * std::numbers::pi * hz * static_cast<double>(t++) / frequence);
        return des_deux_cotes(s, frequence);
    }
};

// Le plus haut qu'on voie entre 3,5 et 20 kHz, par fenêtres de 43 ms, entre ces deux trames.
double la_haut(const Son& s, std::size_t de, std::size_t a) {
    constexpr std::size_t N = 2048, PAS = 512;
    double pire = SILENCE_DB;
    for (const Signal* c : {&s.g, &s.d})
        for (std::size_t i = de; i + N <= std::min(a, c->size()); i += PAS) {
            const Signal bout(c->begin() + static_cast<std::ptrdiff_t>(i), c->begin() + static_cast<std::ptrdiff_t>(i + N));
            pire = std::max(pire, spectre(bout, s.frequence).pic(3500, 20000));
        }
    return pire;
}

struct Claque {
    double pris = SILENCE_DB, rendu = SILENCE_DB;       // là-haut, autour du geste
    double tenu = SILENCE_DB;                           // là-haut, tant qu'on ne touche à rien : ce que l'effet y met de lui-même
    double pire() const { return std::max(pris, rendu); }
};

// Le geste pris puis rendu « fois » fois sous un sinus, à une autre place de l'onde à chaque fois.
Claque mesurer(std::uint8_t g, double dose, int fois, double hz = 208, double amplitude = 0.5) {
    Etage e;
    Source source{hz, amplitude};
    Claque c;
    e.passer(source.suite(trames(0.2)));
    const std::size_t avant = trames(0.05), tient = trames(0.3), apres = trames(0.3);
    for (int k = 0; k < fois; k++) {
        // Le pas de la suite n'est pas un nombre entier de périodes : la phase change à chaque tour.
        Son s = e.passer(source.suite(avant + TOUR * static_cast<std::size_t>(k % 3)));
        const std::size_t la = s.g.size();
        e.live.doser(g, dose);
        ajouter(s, e.passer(source.suite(tient)));
        const std::size_t ici = s.g.size();
        e.live.doser(g, 0);
        ajouter(s, e.passer(source.suite(apres)));
        c.pris = std::max(c.pris, la_haut(s, la - 1024, la + trames(0.1)));
        c.tenu = std::max(c.tenu, la_haut(s, la + trames(0.12), ici));
        c.rendu = std::max(c.rendu, la_haut(s, ici - 1024, s.g.size()));
    }
    return c;
}

bool identiques(const Son& a, const Son& b) { return a.g == b.g && a.d == b.d; }

Son du_bruit(double secondes, double amplitude = 0.3, std::uint64_t graine = 5) {
    return {bruit(amplitude, trames(secondes), graine), bruit(amplitude, trames(secondes), graine + 1), 48000};
}

}  // namespace

ESSAI(live_au_repos_ne_touche_a_rien) {
    Etage e;
    const Son s = du_bruit(1);
    VERIFIER(identiques(e.passer(s), s));
    // Chaque geste pris, tenu, rendu : une fois sa queue finie, le son passe de nouveau au bit près.
    for (const std::uint8_t g : DE_L_ETAGE) {
        e.live.doser(g, 1);
        VERIFIER(!identiques(e.passer(s), s));
        e.live.doser(g, 0);
        int secondes = 0;
        while (secondes < 40 && !identiques(e.passer(s), s)) secondes++;
        if (secondes >= 40) std::printf("    %s ne se rendort pas\n", NOMS[g]);
        VERIFIER(secondes < 40);
    }
    // Break et Roulement sont au séquenceur : ici, rien.
    e.live.doser(geste::break_, 1);
    e.live.doser(geste::roulement, 1);
    VERIFIER(identiques(e.passer(s), s));
}

ESSAI(live_un_geste_ne_claque_pas) {
    // Trente fois chacun, au pad tenu sans appuyer. Trois effets mettent d'eux-mêmes de l'aigu dans un sinus (ils
    // écrasent, ils hachent) : le geste ne doit alors rien y ajouter.
    const int fois = sous_sanitaire() ? 4 : 30;
    double pire = SILENCE_DB;
    for (const std::uint8_t g : DE_L_ETAGE) {
        const Claque c = mesurer(g, 0.5, fois);
        const bool pur = c.tenu < VISEE_DB - 10;
        std::printf("    %-10s pris %.0f dB, rendu %.0f dB ; tenu, de lui-même %.0f dB\n", NOMS[g], c.pris, c.rendu, c.tenu);
        VERIFIER(c.pire() < std::max(VISEE_DB, c.tenu + 1));
        if (pur) pire = std::max(pire, c.pire());
    }
    // La Distorsion, sous un son trop faible pour qu'elle l'écrase : le geste seul.
    const Claque d = mesurer(geste::distorsion, 0.5, fois, 208, 0.02);
    std::printf("    la distorsion sans rien écraser : pris %.0f dB, rendu %.0f dB\n", d.pris - en_db(0.02 / 0.5), d.rendu - en_db(0.02 / 0.5));
    VERIFIER(d.pire() - en_db(0.02 / 0.5) < VISEE_DB);
    std::printf("    le pire des autres : %.0f dB\n", pire);
    VERIFIER(pire < VISEE_DB);
}

ESSAI(live_une_dose_qui_bouge_ne_claque_pas) {
    // Un fader jeté d'un bout à l'autre, une pression qui tremble par marches de 1/127, dix fois par dixième de seconde.
    for (const std::uint8_t g : {geste::filtre, geste::echo, geste::reverbe, geste::infini, geste::gel}) {
        Etage e;
        Source source;
        e.live.doser(g, 0.5);
        e.passer(source.suite(trames(1)));
        Son s = e.passer(source.suite(trames(0.1)));
        const double tenu = la_haut(s, 0, s.g.size());
        for (const double dose : {1.0, 0.5, 0.9, 0.4, 1.0, 0.6}) {
            e.live.doser(g, dose);
            ajouter(s, e.passer(source.suite(trames(0.05))));
        }
        for (int k = 0; k < 40; k++) {
            e.live.doser(g, (64 + k % 5) / 127.0);
            ajouter(s, e.passer(source.suite(TOUR * 7)));
        }
        const double c = la_haut(s, 0, s.g.size());
        std::printf("    %-10s %.0f dB (tenu : %.0f)\n", NOMS[g], c, tenu);
        VERIFIER(c < std::max(VISEE_DB, tenu + 1));
    }
}

ESSAI(live_les_gestes_se_bousculent) {
    // Pris et rendus plus vite que leurs fondus, plusieurs à la fois, au hasard : que du son, et le repos revient.
    Etage e;
    Hasard h(3);
    const Son s = du_bruit(0.004);
    double crete = 0;
    for (int k = 0; k < 4000; k++) {
        if (h.unite() < 0.3) e.live.doser(static_cast<std::uint8_t>(h.unite() * 12), h.unite() < 0.5 ? 0 : h.unite());
        const Son x = e.passer(s);
        VERIFIER(garde::est_du_son(x.g.data(), static_cast<int>(x.g.size())) && garde::est_du_son(x.d.data(), static_cast<int>(x.d.size())));
        crete = std::max({crete, niveaux(x.g).crete_db, niveaux(x.d).crete_db});
    }
    std::printf("    la plus haute crête : %.1f dB, pour un bruit à %.1f\n", crete, en_db(0.3));
    VERIFIER(crete < 24);
    for (std::uint8_t g = 0; g < 12; g++) e.live.doser(g, 0);
    e.passer(du_bruit(20));
    const Son fin = du_bruit(1);
    VERIFIER(identiques(e.passer(fin), fin));
}

ESSAI(live_tout_a_fond_le_plafond_tient) {
    // Les dix ensemble, un son qui touche déjà le plafond, le général entier.
    for (const double dose : {0.5, 1.0}) {
        Atelier m(OptionsAtelier{48000, 0, 1, true, false, true});
        m.regler(GENERAL, 0, reg::id::general_plafond, -0.3);
        for (const std::uint8_t g : DE_L_ETAGE) m.doser(g, dose);
        const Signal fort = somme(sinus(55, 0.7, 48000, trames(6)), bruit(0.5, trames(6), 8));
        Signal t(2 * fort.size());
        for (std::size_t i = 0; i < fort.size(); i++) {
            // Un coup toutes les demi-secondes, et une seconde de silence au milieu.
            const double x = i / 48000 == 3 ? 0 : fort[i] + (i % 24000 < 40 ? 1.5 : 0);
            t[2 * i] = x;
            t[2 * i + 1] = 0.8 * x;
        }
        m.ajouter(t.data(), fort.size());
        Signal g(fort.size()), d(fort.size());
        for (std::size_t i = 0; i < fort.size(); i++) {
            g[i] = t[2 * i];
            d[i] = t[2 * i + 1];
        }
        const double crete = std::max(essais_dynamique::vraie_crete_db(g), essais_dynamique::vraie_crete_db(d));
        std::printf("    à %.0f %% : vraie crête %.2f dB\n", 100 * dose, crete);
        VERIFIER(crete < -0.3 && crete > -6 && m.ecartes() == 0);
    }
}

// ---- Calé sur le morceau.

ESSAI(live_le_hachoir_tombe_sur_les_doubles_croches) {
    // Une minute : l'instant où il s'ouvre, contre la double croche qu'on entend. Le son arrive au général bien après sa
    // décision (ici 700 trames) : il s'ouvre avec le son.
    constexpr int RETARD = 700;
    for (const double tempo : {87.3, 124.0, 174.0})
        for (const double dose : {0.5, 1.0}) {
            Etage e(48000, tempo);
            e.ctx.lecture = true;
            e.live.doser(geste::hachoir, dose);
            const Son s = e.passer(des_deux_cotes(Signal(trames(60), 0.5)), RETARD);
            const double pas = 60 * 48000 / tempo / (dose < 0.7 ? 4 : 8);
            double pire = 0;
            int ouvertures = 0;
            for (std::size_t i = 4800; i < s.g.size(); i++) {
                if (!(s.g[i - 1] < 0.25 && s.g[i] >= 0.25)) continue;
                const double la = (static_cast<double>(i) - RETARD) / pas;
                // Le volet s'ouvre en trois millisecondes : sa moitié est à une et demie du temps.
                pire = std::max(pire, std::fabs((la - std::round(la)) * pas / 48 - 1.5));
                ouvertures++;
            }
            const int attendues = static_cast<int>((60 * 48000 - 4800) / pas);
            std::printf("    %.1f BPM, 1/%d : %d ouvertures, à %.2f ms au pire\n", tempo, dose < 0.7 ? 16 : 32, ouvertures, pire);
            VERIFIER(std::abs(ouvertures - attendues) <= 1 && pire < 0.1);
        }
}

ESSAI(live_l_echo_et_l_infini_durent_trois_doubles_croches) {
    for (const double tempo : {87.3, 124.0, 174.0})
        for (const std::uint8_t g : {geste::echo, geste::infini}) {
            Etage e(48000, tempo);
            e.live.doser(g, 0.5);
            e.passer(des_deux_cotes(silence(trames(0.1))));
            Signal x(trames(4));
            x[1000] = 0.5;
            const Son s = e.passer(des_deux_cotes(x));
            // Les trois premières répétitions, d'un côté puis de l'autre.
            const auto t = static_cast<std::size_t>(std::round(3 * 15 / tempo * 48000));
            for (std::size_t k = 1; k <= 3; k++) {
                const Signal& cote = k % 2 == 1 ? s.g : s.d;
                std::size_t ou = 1000 + k * t - 200;
                for (std::size_t i = ou; i < 1000 + k * t + 200; i++)
                    if (std::fabs(cote[i]) > std::fabs(cote[ou])) ou = i;
                VERIFIER(ou >= 1000 + k * t && ou <= 1000 + k * t + 3 && std::fabs(cote[ou]) > 0.005);
            }
        }
}

ESSAI(live_l_infini_ne_finit_pas_et_s_en_va) {
    Etage e;
    Source source{440, 0.3};
    e.live.doser(geste::infini, 0.5);
    e.passer(source.suite(trames(1)));
    const Son rien = des_deux_cotes(silence(trames(1)));
    e.passer(rien);
    const double tot = niveaux(e.passer(rien).mono()).rms_db;
    for (int k = 0; k < 60; k++) e.passer(rien);
    const double tard = niveaux(e.passer(rien).mono()).rms_db;
    std::printf("    tenu : %.2f dB, une minute après : %.2f dB\n", tot, tard);
    VERIFIER_PROCHE(tot, tard, 0.3);
    VERIFIER(!e.live.au_repos());
    // Appuyé à fond, le son direct s'efface : un son neuf ne s'entend plus.
    e.live.doser(geste::infini, 1);
    e.passer(source.suite(trames(0.2)));
    Source autre{1500, 0.3};
    VERIFIER(raie_db(e.passer(autre.suite(trames(0.5))).g, 48000, 1500) < -100);
    e.live.doser(geste::infini, 0);
    for (int k = 0; k < 12; k++) e.passer(rien);
    VERIFIER(e.live.au_repos());
    const Son s = du_bruit(1);
    VERIFIER(identiques(e.passer(s), s));
}

ESSAI(live_le_gel_retient_ce_qui_vient_de_passer) {
    // Le geste vient au moment où le son s'arrête : c'est bien lui qui dure, et le même niveau.
    Etage e;
    Source source{330, 0.4};
    const double avant = niveaux(e.passer(source.suite(trames(1))).g).rms_db;
    e.live.doser(geste::gel, 0.5);
    const Son rien = des_deux_cotes(silence(trames(1)));
    e.passer(rien);
    const Son fige = e.passer(rien);
    const double apres = niveaux(fige.g).rms_db;
    std::printf("    avant le gel %.1f dB, figé %.1f dB\n", avant, apres);
    VERIFIER(std::fabs(avant - apres) < 3 && raie_db(fige.g, 48000, 330) > avant - 6);
    // Les Grains aussi relisent ce qui a précédé.
    Etage g;
    g.passer(source.suite(trames(1)));
    g.live.doser(geste::grains, 0.5);
    VERIFIER(niveaux(g.passer(des_deux_cotes(silence(trames(0.2)))).g).rms_db > -30);
}

ESSAI(live_un_geste_sur_du_silence_laisse_la_carte_se_fermer) {
    Etage e;
    const Son rien = des_deux_cotes(silence(trames(1)));
    VERIFIER(e.live.au_repos());
    for (const std::uint8_t g : DE_L_ETAGE) e.live.doser(g, 0.8);
    for (int k = 0; k < 4; k++) e.passer(rien);
    VERIFIER(e.live.au_repos());
    // Un son y passe : il ne l'est plus. (Le Gel, qui tient du silence, le tiendrait encore.)
    e.live.doser(geste::gel, 0);
    e.live.doser(geste::grains, 0);
    e.passer(du_bruit(0.1));
    VERIFIER(!e.live.au_repos());
}

ESSAI(live_a_toute_frequence_et_toutes_tailles_de_lots) {
    for (const double f : {44100.0, 96000.0}) {
        Etage e(f);
        for (const std::uint8_t g : DE_L_ETAGE) e.live.doser(g, 0.7);
        const Son s = e.passer({bruit(0.3, trames(1, f), 2), bruit(0.3, trames(1, f), 3), f});
        VERIFIER(garde::est_du_son(s.g.data(), static_cast<int>(s.g.size())) && niveaux(s.g).rms_db > -40);
        // La carte change de fréquence, les doses restent : l'étage repart sans rien redemander.
        e.ctx.regler(48000);
        e.live.preparer(e.ctx);
        const Son t = du_bruit(1);
        VERIFIER(!identiques(e.passer(t), t));
    }
}

ESSAI(live_ce_qui_n_est_pas_du_son_ne_reste_pas) {
    // Un « pas un nombre » naît dans l'étage : le garde-fou écarte le lot, tout se vide, et le geste tenu revient.
    struct Poison final : Effet {
        void preparer(const Contexte&) override {}
        void vider() noexcept [[clang::nonblocking]] override { t = 0; }
        void traiter(const Lot& lot, double* g, double*) noexcept [[clang::nonblocking]] override {
            if (!lache && (t += lot.n) > 9600) {
                lache = true;
                g[0] = std::nan("");
            }
        }
        int t = 0;
        bool lache = false;
    };
    const fabrique::FaitEffet avant = fabrique::remplacer_effet(reg::code_module::bits, +[]() -> std::unique_ptr<Effet> { return std::make_unique<Poison>(); });
    {
        Atelier m(OptionsAtelier{48000, 0, 1, true, false, true});
        for (const std::uint8_t g : {geste::bits, geste::echo, geste::reverbe, geste::filtre, geste::gel, geste::infini}) m.doser(g, 0.4);
        Signal t = bruit(0.2, 2 * trames(2), 4);
        m.ajouter(t.data(), t.size() / 2);
        VERIFIER(m.ecartes() == 1);
        VERIFIER(garde::est_du_son(t.data(), static_cast<int>(t.size())));
        VERIFIER(niveaux(Signal(t.end() - 48000, t.end())).rms_db > -40);
    }
    fabrique::remplacer_effet(reg::code_module::bits, avant);
}

// ---- Ce que l'étage coûte : au repos, éveillé, et le lot où un geste se prend.

BANC(live_cout) {
    const Son s = du_bruit(1);
    const auto cout = [&s](std::uint8_t g, double dose) {
        Etage e;
        if (dose > 0) e.live.doser(g, dose);
        e.passer(s);
        double c = 1e9;
        for (int k = 0; k < 5; k++) c = std::min(c, calcul_s([&] { e.passer(s); }));
        return c;
    };
    // Ce que prend l'essai lui-même (une copie du son) est dedans : le repos est la mesure de départ.
    const double repos = cout(0, 0);
    dire_cout("au repos (la copie de l'essai comprise)", repos, 1);
    for (const std::uint8_t g : DE_L_ETAGE) dire_cout(NOMS[g], cout(g, 0.5) - repos, 1);
    Etage tous;
    for (const std::uint8_t g : DE_L_ETAGE) tous.live.doser(g, 1);
    tous.passer(s);
    dire_cout("les dix, à fond", calcul_s([&] { tous.passer(s); }) - repos, 1);
    // Le tour où un geste se prend : vider des mégaoctets, rattraper une seconde.
    for (const std::uint8_t g : {geste::gel, geste::grains, geste::reverbe, geste::infini}) {
        double pire = 0;
        Etage e;
        const Son tour = du_bruit(64.0 / 48000);
        e.passer(s);
        for (int k = 0; k < 10; k++) {
            e.live.doser(g, 0.5);
            pire = std::max(pire, calcul_s([&] { e.passer(tour); }));
            e.live.doser(g, 0);
            for (int j = 0; j < 8; j++) e.passer(s);
        }
        std::printf("    prendre %s : %.0f µs au pire, pour un tour de 1 333\n", NOMS[g], 1e6 * pire);
    }
}
