// TakoTakt Atelier : le limiteur. Rien ne dépasse le plafond, mesuré en vraie crête par une mesure qui n'est
// pas la sienne ; ses temps ; ce qu'il laisse d'un son qu'il ne touche pas, et d'une basse qu'il tient.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <utility>
#include <vector>

#include "effets/dynamique/compression.h"
#include "effets/dynamique/limitation.h"
#include "effets/dynamique/outils_dynamique.h"
#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_dynamique;

namespace {

struct Epreuve {
    const char* nom;
    Signal son;
};

// De quoi le prendre en défaut : des crêtes entre les échantillons, des fronts, des coups, du bruit.
std::vector<Epreuve> epreuves() {
    constexpr std::size_t N = 12800;
    Signal impulsions(N, 0.0), carre(N), balaye(N);
    double phase = 0;
    for (std::size_t i = 0; i < N; i++) {
        if (i % 997 == 500) impulsions[i] = i % 2 == 0 ? 1 : -1;
        carre[i] = (i / 53) % 2 == 0 ? 1 : -1;
        phase += 2 * 3.14159265358979 * 30 * std::pow(700.0, static_cast<double>(i) / N) / 48000;
        balaye[i] = std::sin(phase);
    }
    std::vector<Epreuve> tout = {{"bruit blanc", bruit(1, N, 3)},
            {"un autre bruit blanc", bruit(1, N, 12)},
            {"bruit sous 20 kHz", bruit_borne(1, 0.27, 20000, 4)},
            {"12 kHz entre les trames", sinus(12000, 1, 48000, N, 0.785398)},
            {"19 kHz", sinus(19000, 1, 48000, N)},
            {"kick", kick(0.8, 150)},
            {"basse", basse(55, 0.3)},
            {"impulsions", impulsions},
            {"carré", carre},
            {"balayage", balaye}};
    // Du silence à la fin, plus long que son retard : tout ressort, la coupure nette comprise.
    for (Epreuve& e : tout) e.son.resize((e.son.size() + 1280) / TOUR * TOUR, 0.0);
    return tout;
}

}  // namespace

ESSAI(limiteur_rien_ne_depasse_le_plafond) {
    double pire = SILENCE_DB, sans = SILENCE_DB;
    std::string ou;
    const std::vector<Epreuve> tout = epreuves();
    const std::vector<Reglages> reglages = {
        {{"limiteur.gain", 12}},
        {{"limiteur.gain", 24}, {"limiteur.plafond", -1}},
        {{"limiteur.gain", 12}, {"limiteur.anticipation", 0}, {"limiteur.relache", 1}, {"limiteur.lien", 0}},
        {{"limiteur.gain", 12}, {"limiteur.anticipation", 10}, {"limiteur.relache", 1}},
        {{"limiteur.gain", 12}, {"limiteur.caractere", 100}, {"limiteur.anticipation", 1}, {"limiteur.relache", 10}},
    };
    for (const Reglages& r : reglages)
        for (const Epreuve& e : tout) {
            const double plafond = r.size() > 1 && r[1].first == "limiteur.plafond" ? r[1].second : -0.3;
            // Un côté fort, l'autre pas : le lien compte.
            Signal faible = e.son;
            for (double& x : faible) x *= -0.4;
            Banc b("limiteur", r);
            const Son s = b.passer(e.son, faible);
            const double depasse = std::max(vraie_crete_db(s.g), vraie_crete_db(s.d)) - plafond;
            if (depasse > pire) {
                pire = depasse;
                ou = e.nom;
            }
        }
    // Aux autres fréquences de carte.
    for (double f : {44100.0, 96000.0})
        for (const Epreuve& e : tout) {
            Banc b("limiteur", {{"limiteur.gain", 12}, {"limiteur.anticipation", 2}}, f);
            pire = std::max(pire, vraie_crete_db(b.passer(e.son)) + 0.3);
        }
    std::printf("    la vraie crête la plus haute : %+.3f dB par rapport au plafond (%s)\n", pire, ou.c_str());
    VERIFIER(pire <= 0);
    // Un autre témoin : sans la vraie crête, les échantillons tiennent le plafond, pas l'onde.
    Banc b("limiteur", {{"limiteur.gain", 12}, {"limiteur.vraie_crete", 0}});
    const Signal s = b.passer(tout[3].son);
    sans = vraie_crete_db(s) + 0.3;
    std::printf("    vraie crête coupée, sur 12 kHz : %+.2f dB (et %+.2f sur les échantillons)\n", sans, niveaux(s).crete_db + 0.3);
    VERIFIER(niveaux(s).crete_db <= -0.3 && sans > 2);
}

ESSAI(limiteur_tient_pendant_qu_on_le_regle) {
    // L'anticipation, la relâche, le gain, le lien et le caractère bougent sans cesse sous un son trop fort.
    Banc b("limiteur", {{"limiteur.gain", 6}});
    Hasard h(11);
    const Signal k = kick(3, 180), n = bruit_borne(0.6, 3, 20000, 9);
    Signal tout_g, tout_d;
    for (std::size_t i = 0; i + 1920 <= k.size(); i += 1920) {
        b.regler("limiteur.anticipation", 10 * h.unite());
        b.regler("limiteur.relache", 1 + 100 * h.unite());
        b.regler("limiteur.gain", 18 * h.unite());
        b.regler("limiteur.lien", 100 * h.unite());
        b.regler("limiteur.caractere", h.unite() < 0.5 ? 0 : 100 * h.unite());
        Signal g(1920), d(1920);
        for (std::size_t j = 0; j < 1920; j++) {
            g[j] = k[i + j] + 0.3 * n[i + j];
            d[j] = n[i + j];
        }
        const Son s = b.passer(g, d);
        tout_g.insert(tout_g.end(), s.g.begin(), s.g.end());
        tout_d.insert(tout_d.end(), s.d.begin(), s.d.end());
    }
    const double haut = std::max(vraie_crete_db(tout_g), vraie_crete_db(tout_d)) + 0.3;
    std::printf("    réglé sans cesse : %+.3f dB par rapport au plafond\n", haut);
    VERIFIER(haut <= 0);
}

ESSAI(limiteur_transparent_sous_le_plafond) {
    // Rien n'approche du plafond : le son au bit près, retardé. À toutes les fréquences de carte.
    for (double f : {44100.0, 48000.0, 96000.0}) {
        effets::dynamique::Limitation l;
        l.preparer(f);
        Banc b("limiteur", {}, f);
        const Signal s = bruit(0.3, 19200, 6);
        const Signal sort = b.passer(s);
        VERIFIER(retard_de(s, sort, 4000) == l.retard());
        VERIFIER(nul_db(s, sort, l.retard()) == SILENCE_DB);
        std::printf("    %5.0f Hz : un retard de %d trames (%.1f ms)\n", f, l.retard(), 1000 * l.retard() / f);
    }
}

ESSAI(limiteur_tient_ses_temps) {
    // 12 dB de trop, puis plus rien de trop : la baisse remonte, 63 % du chemin en dB au temps réglé.
    double pire = 0;
    effets::dynamique::Limitation l;
    l.preparer(48000);
    for (const auto& [anticipation, relache] : {std::pair{5.0, 20.0}, std::pair{5.0, 100.0}, std::pair{1.0, 300.0}, std::pair{10.0, 1000.0}}) {
        constexpr std::size_t NA = 9600;
        const auto n = NA + static_cast<std::size_t>(2.5 * relache * 48) + 1920;
        Signal e = sinus(48000 / 5.1, 1, 48000, n);
        for (std::size_t i = 0; i < n; i++) e[i] *= std::pow(10.0, (i < NA ? 11.55 : -12) / 20);
        Banc b("limiteur", {{"limiteur.anticipation", anticipation}, {"limiteur.relache", relache}});
        const Signal g = gain_au_fil_db(e, b.passer(e), l.retard());
        const double baisse = g[NA - 100];
        const double ms = static_cast<double>(passe(g, NA, baisse * std::exp(-1.0), true) - static_cast<long>(NA)) / 48;
        // L'anticipation : la baisse commence avant la crête, et y est entière. (Un second son, qui arrive d'un coup.)
        Signal coup = sinus(48000 / 5.1, 1, 48000, NA);
        for (std::size_t i = 0; i < NA; i++) coup[i] *= std::pow(10.0, (i < NA / 2 ? -12 : 11.55) / 20);
        Banc c("limiteur", {{"limiteur.anticipation", anticipation}, {"limiteur.relache", relache}});
        const Signal gc = gain_au_fil_db(coup, c.passer(coup), l.retard());
        const double milieu = static_cast<double>(static_cast<long>(NA / 2) - passe(gc, 1000, 0.5 * gc[NA / 2 + 200], false)) / 48;
        std::printf("    anticipation %4.1f ms : la moitié de la baisse %.2f ms avant la crête ; relâche %6.1f ms, mesurée %7.2f (%.1f dB)\n", anticipation, milieu, relache, ms, baisse);
        pire = std::max({pire, std::fabs(ms / relache - 1), std::fabs(2 * milieu / anticipation - 1)});
    }
    std::printf("    les temps : %.1f %% d'écart au plus\n", 100 * pire);
    VERIFIER(pire < 0.05);
}

ESSAI(limiteur_garde_les_basses_propres) {
    // 6 dB de trop sur un grave tenu, à la relâche par défaut : le volume ne remonte pas entre deux crêtes.
    for (double hz : {41.0, 55.0, 110.0}) {
        Banc b("limiteur", {{"limiteur.gain", 6}});
        const Signal s = b.passer(sinus(hz, 1, 48000, 96000));
        const double d = distorsion_db(Signal(s.begin() + 30464, s.end()), 48000, hz);
        std::printf("    %3.0f Hz, 6 dB de trop : distorsion %.1f dB\n", hz, d);
        VERIFIER(d < -80);
    }
    // Le lien : à 100 %, l'image ne bouge pas ; à 0 %, chaque côté pour soi.
    for (double lien : {0.0, 100.0}) {
        Banc b("limiteur", {{"limiteur.gain", 12}, {"limiteur.lien", lien}});
        const Son s = b.passer(sinus(1000, 0.9, 48000, 48000), sinus(3000, 0.1, 48000, 48000)).depuis(0.5);
        const double g = raie_db(s.g, 48000, 1000) - en_db(0.9) - 12, d = raie_db(s.d, 48000, 3000) - en_db(0.1) - 12;
        VERIFIER(g < -11);
        VERIFIER_PROCHE(d, lien > 0 ? g : 0, 0.01);
    }
}

ESSAI(limiteur_caractere) {
    // L'arrondi ajoute des harmoniques, et presque rien d'autre : le repliement, à 6 dB de trop.
    Banc b("limiteur", {{"limiteur.gain", 6}, {"limiteur.caractere", 100}});
    const Signal e = sinus(2793.83, 1, 48000, 72000);
    const Signal s = b.passer(e);
    const Signal tenu(s.begin() + 24000, s.end());
    const Repliement r = repliement(tenu, 48000, 2793.83);
    std::printf("    à 100 %%, 6 dB de trop : distorsion %.1f dB, repliement %.1f dB\n", distorsion_db(tenu, 48000, 2793.83), r.pire_db);
    VERIFIER(distorsion_db(tenu, 48000, 2793.83) > -30);
    VERIFIER(r.pire_db < -90);
    // Remis à zéro, il redevient transparent au bit près ; réveillé, sans clic.
    Banc c("limiteur");
    c.regler("limiteur.caractere", 80);
    const Signal doux = bruit(0.3, 9600, 8);
    c.passer(doux);
    c.regler("limiteur.caractere", 0);
    c.passer(doux);
    const Signal apres = c.passer(doux);
    effets::dynamique::Limitation l;
    l.preparer(48000);
    VERIFIER(nul_db(doux, apres, l.retard()) == SILENCE_DB);
}

ESSAI(limiteur_dans_son_emplacement) {
    for (double gain : {0.0, 12.0}) {
        const MesuresEffet m = mesurer_effet("limiteur", {{"limiteur.gain", gain}});
        VERIFIER(m.nul_a_zero_db < -120 && m.coupe_db < -120);
        VERIFIER(m.denormaux == 0);
        if (gain == 0) VERIFIER(m.retard_annonce == m.retard_mesure);
        std::printf("    gain %2.0f dB : coût %.2f %% d'un cœur, retard %d trames\n", gain, 100 * m.cout, m.retard_annonce);
    }
    const MesuresEffet m = mesurer_effet("limiteur", {{"limiteur.gain", 12}, {"limiteur.caractere", 100}});
    VERIFIER(m.nul_a_zero_db < -120 && m.denormaux == 0);
    std::printf("    caractère à 100 %% : coût %.2f %%\n", 100 * m.cout);
    // Aucun réglage ne clique : au pire comme la rampe de 24 dB en 10 ms que fait la table pour le gain.
    Signal rampe = sinus(110, 0.25, 48000, 9600);
    for (std::size_t i = 0; i < rampe.size(); i++) rampe[i] *= std::pow(10.0, std::clamp((static_cast<double>(i) - 4800) / 480, 0.0, 1.0) * 24 / 20);
    const double borne = cassure_db(rampe) - niveaux(rampe).crete_db, repos = cassure_en_reglant("limiteur", {{"limiteur.gain", 18}});
    for (const std::string& id : reglages_continus("limiteur")) {
        const double c = cassure_en_reglant("limiteur", {{"limiteur.gain", 18}}, id);
        std::printf("    %-22s cassure %.1f dB (au repos %.1f, une rampe de 24 dB %.1f)\n", id.c_str(), c, repos, borne);
        VERIFIER(c < borne + 3);
    }
}

ESSAI(limiteur_et_compression_poses_sans_la_table) {
    // Comme le fera le mixage sur le général : les deux cœurs, avec des réglages à eux. Le même son que les
    // effets, au dernier chiffre près (le mélange de l'emplacement arrondit) ; et un limiteur sans caractère ni longue anticipation, qui retarde moins.
    using namespace atelier::effets::dynamique;
    const Signal e = kick(0.4, 150);
    const Constante seuil(-24), taux(2), dix(10), cent(100), genou(6), zero(0), vingt(20), douze(12), plafond(-0.3), un(1), trois(3);
    ReglagesCompression rc{seuil.v, taux.v, dix.v, cent.v, genou.v, zero.v, vingt.v};
    ReglagesLimitation rl{douze.v, plafond.v, trois.v, cent.v, un.v, cent.v, zero.v};
    Compression colle;
    Limitation bout;
    colle.preparer(48000);
    bout.preparer(48000, 3, false);
    VERIFIER(bout.retard() == 144 + CreteEntre::DEMI);
    Signal g = e, d = e;
    double baisse = 0;
    for (std::size_t i = 0; i + 16 <= g.size(); i += 16) {
        colle.traiter(rc, 16, &g[i], &d[i]);
        baisse = std::max(baisse, colle.reduction_db());
    }
    VERIFIER(baisse > 6 && baisse < 14);
    const Reglages memes = {{"compresseur.seuil", -24}, {"compresseur.taux", 2}, {"compresseur.attaque", 10}, {"compresseur.relache", 100}};
    VERIFIER(nul_db(g, passer_effet("compresseur", memes, {e, e, 48000}).g) < -280);
    for (std::size_t i = 0; i + 16 <= g.size(); i += 16) bout.traiter(rl, 16, &g[i], &d[i]);
    VERIFIER(vraie_crete_db(g) <= -0.3);
    VERIFIER(bout.reduction_db() >= 0);
}

ECOUTE(dynamique_limiteur) {
    const Signal k = kick(4, 124), b = basse(55, 4), n = bruit_borne(0.25, 4, 16000, 2);
    Signal s(k.size());
    for (std::size_t i = 0; i < s.size(); i++) {
        const std::size_t croche = static_cast<std::size_t>(30.0 / 124 * 48000);
        s[i] = 0.5 * (0.8 * k[i] + 0.4 * b[i] + n[i] * std::exp(-static_cast<double>(i % croche) / 1500));
    }
    const Son avant{s, s, 48000};
    ecouter("effets", "limiteur avant", avant);
    ecouter("effets", "limiteur apres", passer_effet("limiteur", {{"limiteur.gain", 9}}, avant));
    ecouter("effets", "limiteur apres, caractere 100", passer_effet("limiteur", {{"limiteur.gain", 9}, {"limiteur.caractere", 100}}, avant));
}
