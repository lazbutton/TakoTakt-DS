// TakoTakt Atelier : une machine branchée à l'entrée, à la place des voix d'une piste (voix/machine.h, piste.entree). Une fausse
// entrée, écrite d'avance, dont on retrouve le son à la sortie.
#include "voix/machine.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <limits>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

// Ce qui arrive du dehors : un son écrit d'avance, puis du silence exact.
struct FausseMachine final : Dehors {
    std::vector<double> g, d;
    std::size_t lu = 0;
    int lectures = 0;
    void lire(double* gauche, double* droite, int n) noexcept [[clang::nonblocking]] override {
        lectures++;
        for (int i = 0; i < n; i++, lu++) {
            gauche[i] = lu < g.size() ? g[lu] : 0;
            droite[i] = lu < d.size() ? d[lu] : 0;
        }
    }
    void jouer(std::vector<double> x) { jouer(x, x); }
    void jouer(std::vector<double> x, std::vector<double> y) {
        g = std::move(x);
        d = std::move(y);
        lu = 0;
    }
};

// Un établi dont la piste 0 est branchée à l'entrée.
struct Branche : banc::Etabli {
    FausseMachine machine;
    explicit Branche(const banc::OptionsEtabli& o = {}, bool branchee = true) : banc::Etabli(o) {
        moteur().brancher(&machine);
        if (branchee) regler(0, "piste.entree", 1);
    }
};

std::size_t place_de_la_crete(const std::vector<double>& x) {
    return static_cast<std::size_t>(std::max_element(x.begin(), x.end(), [](double a, double b) { return std::fabs(a) < std::fabs(b); }) - x.begin());
}
std::vector<double> impulsion(std::size_t ou, std::size_t n) {
    std::vector<double> x(n, 0.0);
    x[ou] = 0.5;
    return x;
}
double crete(const std::vector<double>& x) {
    double c = 0;
    for (const double v : x) c = std::max(c, std::fabs(v));
    return c;
}

}  // namespace

ESSAI(machine_un_morceau_sans_elle_ne_change_pas) {
    // Une entrée ouverte que personne n'écoute : elle n'est pas lue, et rien ne change, au bit près.
    const auto jouer = [](bool ouverte) {
        banc::Etabli e;
        FausseMachine m;
        m.jouer(banc::bruit(0.5, 96000));
        if (ouverte) e.moteur().brancher(&m);
        e.regler(0, "filtre1.coupure", 900);
        e.note(0, 48);
        const banc::Son s = e.rendre(1);
        VERIFIER(m.lectures == 0);
        return banc::empreinte(s);
    };
    VERIFIER(jouer(false) == jouer(true));
}

ESSAI(machine_passe_telle_quelle) {
    // Aux réglages par défaut : ce qui entre ressort à son niveau, à sa hauteur, sans rien de plus.
    for (const double f : {44100.0, 48000.0, 96000.0}) {
        Branche e({.frequence = f});
        for (const double hz : {55.0, 1000.0, 10000.0}) {
            e.machine.jouer(banc::sinus(hz, 0.5, f, static_cast<std::size_t>(f)));
            const banc::Son s = e.rendre(1).depuis(0.5);
            const double niveau = banc::raie_db(s.g, f, hz) - banc::en_db(0.5);
            std::printf("    %.0f Hz, %.0f : %+.3f dB, distorsion %.0f dB\n", f, hz, niveau, hz < 2000 ? banc::distorsion_db(s.g, f, hz) : 0.0);
            VERIFIER(std::fabs(niveau) < (hz > 5000 ? 0.6 : 0.05));
            if (hz < 2000) VERIFIER(banc::distorsion_db(s.g, f, hz) < -100);
        }
    }
}

ESSAI(machine_le_retard_annonce_est_celui_qu_on_mesure) {
    // Une impulsion, à travers une chaîne qui retarde, pendant qu'une autre piste retarde encore plus : la même trame.
    for (const double f : {44100.0, 48000.0, 96000.0})
        for (int cas = 0; cas < 3; cas++) {
            Branche e({.frequence = f});
            if (cas >= 1) VERIFIER(e.effet(0, 0, "limiteur"));
            if (cas == 2) VERIFIER(e.effet(1, 0, "limiteur") && e.effet(1, 1, "limiteur"));
            e.rendre(0);        // le fondu du projet, que l'établi jette : ce qui y entre aussi
            e.machine.jouer(impulsion(9000, 24000));
            const banc::Son s = e.rendre(24000 / f);
            const int mesure = static_cast<int>(place_de_la_crete(s.g)) - 9000, dit = e.moteur().retard_du_dehors();
            std::printf("    %.0f Hz, cas %d : dit %d, mesuré %d trames\n", f, cas, dit, mesure);
            // Ce qui reste est la phase des deux filtres, grands ouverts à 20 kHz : vingt millionièmes de seconde, à toute fréquence.
            VERIFIER(std::abs(mesure - dit) <= 0.000025 * f);
        }
}

ESSAI(machine_sans_entree_du_silence_exact) {
    // Fermée, débranchée : des zéros, et la piste dort. Une machine qui s'arrête aussi, passé la queue de ses filtres.
    banc::Etabli seul;
    seul.regler(0, "piste.entree", 1);
    seul.note(0, 60);
    VERIFIER(crete(seul.rendre(0.5).g) == 0 && seul.moteur().au_repos());

    Branche e;
    VERIFIER(crete(e.rendre(0.5).g) == 0 && e.moteur().au_repos());
    e.machine.jouer(banc::sinus(220, 0.5, 48000, 24000));
    VERIFIER(crete(e.rendre(0.5).g) > 0.45);
    const banc::Son apres = e.rendre(1);
    VERIFIER(crete(apres.depuis(0.5).g) == 0 && e.moteur().au_repos());
}

ESSAI(machine_ce_qui_n_est_pas_du_son_n_entre_pas) {
    Branche e;
    std::vector<double> x = banc::sinus(220, 0.5, 48000, 48000);
    x[10000] = std::numeric_limits<double>::quiet_NaN();
    x[20000] = std::numeric_limits<double>::infinity();
    x[30000] = 1e30;
    e.machine.jouer(x);
    const banc::Son s = e.rendre(1);
    VERIFIER(std::all_of(s.g.begin(), s.g.end(), [](double v) { return std::isfinite(v) && std::fabs(v) < 0.7; }));
    VERIFIER(crete(s.depuis(0.9).g) > 0.45);
    VERIFIER(e.moteur().ecartes() == 0);
}

ESSAI(machine_les_cotes_et_le_gain) {
    const auto passer = [](double cote, double gain) {
        Branche e;
        e.regler(0, "piste.entree_cote", cote);
        e.regler(0, "piste.entree_gain", gain);
        e.machine.jouer(banc::sinus(400, 0.2, 48000, 48000), banc::sinus(900, 0.2, 48000, 48000));
        return e.rendre(1).depuis(0.5);
    };
    const double a = banc::en_db(0.2);
    const banc::Son deux = passer(0, 0), gauche = passer(1, 0), droite = passer(2, 6);
    VERIFIER(std::fabs(banc::raie_db(deux.g, 48000, 400) - a) < 0.05 && banc::raie_db(deux.g, 48000, 900) < -120);
    VERIFIER(std::fabs(banc::raie_db(deux.d, 48000, 900) - a) < 0.05 && banc::raie_db(deux.d, 48000, 400) < -120);
    // Un seul côté joue au milieu.
    VERIFIER(gauche.g == gauche.d && std::fabs(banc::raie_db(gauche.g, 48000, 400) - a) < 0.05 && banc::raie_db(gauche.g, 48000, 900) < -120);
    VERIFIER(droite.g == droite.d && std::fabs(banc::raie_db(droite.g, 48000, 900) - a - 6) < 0.05 && banc::raie_db(droite.g, 48000, 400) < -120);
}

ESSAI(machine_branchee_et_debranchee_sans_claquer) {
    // Pendant qu'elle joue : on la branche, on la débranche, on la tait (le larsen), on la rend. Débranchée, elle finit en
    // repassant son dernier tour à l'envers : jamais une marche, au pire un angle, celui d'une pente qui se retourne (−40 dB pour
    // ce sinus ; un clic, pour mesurer_effet, c'est −30).
    Branche e({}, false);
    e.machine.jouer(banc::sinus(80, 0.5, 48000, 480000));
    banc::Son tout;
    const auto suite = [&](double s) {
        const banc::Son x = e.rendre(s);
        tout.g.insert(tout.g.end(), x.g.begin(), x.g.end());
    };
    suite(0.101);
    e.regler(0, "piste.entree", 1);
    suite(0.303);
    VERIFIER(crete({tout.g.end() - 4800, tout.g.end()}) > 0.45);
    e.regler(0, "piste.entree", 0);
    suite(0.205);
    VERIFIER(crete({tout.g.end() - 4800, tout.g.end()}) == 0);
    e.regler(0, "piste.entree", 1);
    suite(0.307);
    e.moteur().taire_les_machines(true);
    suite(0.211);
    VERIFIER(crete({tout.g.end() - 1000, tout.g.end()}) < 1e-6);
    e.moteur().taire_les_machines(false);
    suite(0.3);
    VERIFIER(crete({tout.g.end() - 4800, tout.g.end()}) > 0.45);
    std::printf("    cassure : %.0f dB\n", banc::cassure_db(tout.g));
    VERIFIER(banc::cassure_db(tout.g) < -39);
}

ESSAI(machine_le_filtre_et_ses_notes) {
    // Le filtre de la piste passe sur elle ; une note n'y fait aucun son, mais relance l'enveloppe qui l'ouvre.
    Branche e;
    e.regler(0, "filtre1.coupure", 200);
    e.machine.jouer(banc::sinus(3000, 0.5, 48000, 480000));
    const double ferme = banc::niveaux(e.rendre(0.5).depuis(0.3).g).rms_db;
    VERIFIER(ferme < -50);
    e.regler(0, "filtre1.env", 60);
    e.regler(0, "env_filtre.maintien", 100);
    e.rendre(0.3);
    VERIFIER(banc::niveaux(e.rendre(0.3).g).rms_db < ferme + 1);        // au repos tant qu'aucune note n'est venue
    e.note(0, 60, 30);
    const double ouvert = banc::niveaux(e.rendre(0.3).depuis(0.1).g).rms_db;
    e.relacher(0, 60);
    e.rendre(0.6);
    const double referme = banc::niveaux(e.rendre(0.3).g).rms_db;
    std::printf("    fermé %.1f dB, la note tenue %.1f, relâchée %.1f\n", ferme, ouvert, referme);
    VERIFIER(ouvert > ferme + 20 && referme < ferme + 1);

    // Et sans rien à l'entrée, une note reste muette.
    Branche vide;
    vide.note(0, 60);
    VERIFIER(crete(vide.rendre(0.5).g) == 0);
}

ESSAI(machine_ses_effets_finissent_leur_queue) {
    Branche e;
    VERIFIER(e.effet(0, 0, "echo"));
    e.regler(0, "echo.melange", 50);
    e.machine.jouer(banc::sinus(440, 0.5, 48000, 9600));
    e.rendre(0.25);
    e.moteur().taire_les_machines(true);
    VERIFIER(crete(e.rendre(0.6).g) > 0.02);
}

ESSAI(machine_un_kit_la_garde_sans_la_jouer) {
    Branche e;
    e.machine.jouer(banc::sinus(440, 0.5, 48000, 480000));
    VERIFIER(crete(e.rendre(0.2).g) > 0.45);
    e.regler(0, "piste.sorte", 1);
    e.rendre(0.1);
    VERIFIER(crete(e.rendre(0.2).g) == 0);
    e.regler(0, "piste.sorte", 0);
    e.rendre(0.1);
    VERIFIER(crete(e.rendre(0.2).g) > 0.45);
    // La batterie n'en prend pas.
    VERIFIER(e.moteur().regler(PISTE_BATTERIE, 0, reg::id::piste_entree, 1) == Atelier::Suite::pas_pour_lui);
}

ESSAI(machine_deux_pistes_une_lecture) {
    Branche e;
    e.regler(8, "piste.entree", 1);
    e.rendre(0);
    e.machine.jouer(banc::sinus(440, 0.25, 48000, 48000));
    e.machine.lectures = 0;
    const banc::Son s = e.rendre(1).depuis(0.5);
    VERIFIER(e.machine.lectures == 48000 / TOUR);
    VERIFIER(std::fabs(banc::raie_db(s.g, 48000, 440) - banc::en_db(0.5)) < 0.05);
}

BANC(machine_ce_qu_elle_coute) {
    for (const bool filtre : {false, true}) {
        Branche e;
        if (filtre) e.regler(0, "filtre1.coupure", 800);
        e.machine.jouer(banc::bruit(0.3, 480000), banc::bruit(0.3, 480000, 2));
        banc::dire_cout(filtre ? "une machine, son filtre à 800 Hz" : "une machine, rien de réglé", banc::calcul_s([&] { e.rendre(10); }), 10);
    }
}

// Une boucle jouée par une « machine » (un autre établi, son son enregistré d'avance), telle quelle puis à travers un bras : son
// filtre, que mène un LFO, et son écho.
ECOUTE(machine_dans_les_effets) {
    banc::Etabli synthe;
    synthe.regler(0, "filtre1.coupure", 2500);
    synthe.regler(0, "filtre1.reso", 35);
    synthe.regler(0, "env_ampli.maintien", 0);
    banc::Son elle;
    for (int k = 0; k < 64; k++) {
        const int notes[] = {36, 36, 48, 36, 39, 36, 46, 36};
        synthe.note(0, notes[k % 8], k % 4 == 0 ? 127 : 90);
        const banc::Son x = synthe.rendre(60.0 / 138 / 4);
        synthe.relacher(0, notes[k % 8]);
        elle.g.insert(elle.g.end(), x.g.begin(), x.g.end());
        elle.d.insert(elle.d.end(), x.d.begin(), x.d.end());
    }
    banc::ecouter("machine", "la machine, telle quelle", elle);
    Branche e;
    VERIFIER(e.effet(0, 0, "echo"));
    e.regler(0, "echo.melange", 35);
    e.regler(0, "filtre1.coupure", 1200);
    e.regler(0, "filtre1.reso", 45);
    e.regler(0, "lfo1.vitesse", 0.15);
    e.fil(0, 0, reg::source::lfo1, "filtre1.coupure", 60);
    e.rendre(0);
    e.machine.jouer(elle.g, elle.d);
    banc::ecouter("machine", "dans le filtre et l’écho du bras", e.rendre(static_cast<double>(elle.g.size()) / 48000 + 1));
}
