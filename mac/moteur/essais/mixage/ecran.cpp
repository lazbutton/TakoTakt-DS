// TakoTakt Atelier : ce que l'écran montre du son. Le spectre contre des signaux connus ; l'onde du fil ; et les
// messages que l'app en reçoit, du moteur lancé pour de vrai.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <numbers>
#include <string>
#include <vector>

#include "effets/exemple/gain.h"
#include "essai.h"
#include "lien/projet_par_messages.h"
#include "mesures/banc.h"
#include "mixage/prises.h"
#include "mixage/spectre.h"
#include "moteur_lance.h"
#include "outils/lecture.h"

using namespace atelier;
using mixage::Spectre;

namespace {

namespace id = reg::id;
const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

std::vector<float> stereo(const banc::Signal& g, const banc::Signal& d) {
    std::vector<float> s;
    for (std::size_t i = 0; i < g.size(); i++) {
        s.push_back(static_cast<float>(g[i]));
        s.push_back(static_cast<float>(d[i]));
    }
    return s;
}

int bande_de(double hz) { return static_cast<int>(Spectre::BANDES * std::log(hz / Spectre::DE_HZ) / std::log(Spectre::A_HZ / Spectre::DE_HZ)); }

double total_db(const std::vector<float>& b) {
    double e = 0;
    for (const float v : b) e += std::pow(10.0, 0.1 * v);
    return 10 * std::log10(e);
}

// Ce qu'une onde de 128 points a d'un sinus de deux périodes parti de zéro en montant : son amplitude, ce
// qui est en avance ou en retard sur lui (la part du cosinus), et ce qui n'est pas lui (l'écart efficace).
// Compter les passages par zéro ne le dit pas : aux deux bouts l'onde vaut zéro à un millionième près, d'un
// côté ou de l'autre selon l'instant où elle est prise, et le compte va de un à trois pour la même onde.
struct DeuxPeriodes {
    double amplitude = 0, cosinus = 0, reste = 0;
};

DeuxPeriodes deux_periodes(const std::vector<float>& p) {
    const double pas = 4 * std::numbers::pi / static_cast<double>(p.size() - 1);
    double ss = 0, sc = 0, cc = 0, ys = 0, yc = 0;
    for (std::size_t i = 0; i < p.size(); i++) {
        const double s = std::sin(pas * static_cast<double>(i)), c = std::cos(pas * static_cast<double>(i));
        ss += s * s;
        sc += s * c;
        cc += c * c;
        ys += p[i] * s;
        yc += p[i] * c;
    }
    const double det = ss * cc - sc * sc;
    DeuxPeriodes r;
    r.amplitude = (ys * cc - yc * sc) / det;
    r.cosinus = (yc * ss - ys * sc) / det;
    for (std::size_t i = 0; i < p.size(); i++) {
        const double e = p[i] - r.amplitude * std::sin(pas * static_cast<double>(i)) - r.cosinus * std::cos(pas * static_cast<double>(i));
        r.reste += e * e;
    }
    r.reste = std::sqrt(r.reste / static_cast<double>(p.size()));
    return r;
}

struct Scene {
    essais::Moteur moteur;
    essais::App app;
    bool prete = false;
    Scene() { prete = moteur.lancer() && app.connecter(moteur.chemin) && app.saluer(); }
};

}  // namespace

ESSAI(ecran_le_spectre_dit_le_niveau_et_la_place) {
    Spectre spectre;
    for (double f : {44100.0, 48000.0, 96000.0, 32728.5}) {
        const std::size_t n = Spectre::trames(f);
        for (double hz : {60.0, 440.0, 1000.0, 9000.0}) {
            const banc::Signal s = banc::sinus(hz, 0.5, f, n), rien = banc::silence(n);
            const std::vector<float> b = spectre.bandes(stereo(s, s).data(), f);
            VERIFIER(b.size() == Spectre::BANDES);
            // Le niveau du sinus en tout ; et le plus haut, à sa place, à une bande près dans les graves.
            VERIFIER_PROCHE(total_db(b), -6.02, 0.1);
            const auto ou = static_cast<int>(std::max_element(b.begin(), b.end()) - b.begin());
            VERIFIER(std::abs(ou - bande_de(hz)) <= (hz < 100 ? 2 : 1));
            // D'un seul côté : 3 dB de moins. En opposition : le même niveau, rien ne s'annule.
            VERIFIER_PROCHE(total_db(spectre.bandes(stereo(s, rien).data(), f)), -9.03, 0.1);
            banc::Signal inverse = s;
            for (double& x : inverse) x = -x;
            VERIFIER_PROCHE(total_db(spectre.bandes(stereo(s, inverse).data(), f)), -6.02, 0.1);
        }
        const std::vector<float> muet = spectre.bandes(stereo(banc::silence(n), banc::silence(n)).data(), f);
        VERIFIER(std::all_of(muet.begin(), muet.end(), [](float v) { return v == Spectre::SILENCE; }));
    }
}

ESSAI(ecran_l_onde_ne_court_pas) {
    // Une scie de 220 Hz prise à des instants quelconques : la même image à chaque fois, deux périodes.
    std::vector<std::vector<float>> images;
    for (int depart : {0, 37, 111, 1003}) {
        std::vector<float> s;
        for (int i = 0; i < 8192; i++) s.push_back(static_cast<float>(std::fmod((i + depart) * 220 / 48000.0, 1.0) * 1.6 - 0.8));
        double longueur = 0;
        const double debut = mixage::place_de_l_onde(s, 48000, 220, longueur);
        VERIFIER(debut > 0);
        VERIFIER_PROCHE(longueur, 2 * 48000 / 220.0, 1e-9);
        images.push_back(mixage::onde(s, debut, longueur, 128));
    }
    for (const auto& im : images)
        for (std::size_t p = 2; p < 60; p++) VERIFIER_PROCHE(im[p], images[0][p], 0.03);
    double longueur = 0;
    VERIFIER(mixage::place_de_l_onde(std::vector<float>(8192, 0.0f), 48000, 220, longueur) < 0);
}

ESSAI(ecran_l_onde_d_un_sinus_a_chaque_bloc) {
    // Le moteur prend l'onde à la fin d'un bloc de la carte, n'importe lequel : la phase du son n'y est jamais la
    // même, et l'image doit l'être. Un A3 en sinus, pris à chacun de 120 blocs : toujours deux périodes d'un
    // sinus, parties de zéro. Le triangle, l'onde la plus proche, s'en écarte de 0,07 ; la scie, de 0,35.
    constexpr std::size_t N = 8192;
    for (int onde : {3, 2, 0}) {
        banc::Etabli e({48000, 0, false, 1});
        e.regler(0, "osc1.onde", onde);
        e.moteur().ecouter(0, true);
        e.note(0, 69, 127);
        int prises = 0;
        for (int bloc = 0; bloc < 120; bloc++) {
            e.rendre(512 / 48000.0);
            std::vector<float> tout(N * mixage::NB_ETAGES), melange(N);
            if (!e.moteur().prise_sondes().lire(e.moteur().prise_sondes().fin(), tout.data(), N)) continue;
            for (std::size_t i = 0; i < N; i++) melange[i] = tout[i * mixage::NB_ETAGES + mixage::ETAGE_MELANGE];
            double longueur = 0;
            const double debut = mixage::place_de_l_onde(melange, 48000, 440, longueur);
            VERIFIER(debut > 0);
            const DeuxPeriodes d = deux_periodes(mixage::onde(melange, debut, longueur, 128));
            VERIFIER(std::fabs(d.cosinus) < 0.01);
            if (onde == 3) {
                VERIFIER_PROCHE(d.amplitude, 1, 0.01);
                VERIFIER(d.reste < 0.01);
            } else {
                VERIFIER(d.reste > 0.05);
            }
            prises++;
        }
        VERIFIER(prises > 100);
    }
}

ESSAI(ecran_les_sondes_ne_changent_rien_au_son) {
    // Le même jeu, regardé ou non : le même son, au bit près. Et les étages d'un sinus sont ce sinus.
    banc::Son sons[2];
    for (int k = 0; k < 2; k++) {
        banc::Etabli e({48000, 0, true, 1});
        e.regler(0, "ampli.volume", 50);
        if (k == 1) e.moteur().ecouter(0, true);
        e.note(0, 69, 127);
        sons[k] = e.rendre(0.5);
        if (k == 0) continue;
        const std::uint64_t fin = e.moteur().prise_sondes().fin();
        std::vector<float> t(4096 * mixage::NB_ETAGES);
        VERIFIER(e.moteur().prise_sondes().lire(fin, t.data(), 4096));
        float cretes[mixage::NB_ETAGES] = {};
        for (std::size_t i = 0; i < t.size(); i++) cretes[i % mixage::NB_ETAGES] = std::max(cretes[i % mixage::NB_ETAGES], std::fabs(t[i]));
        VERIFIER_PROCHE(cretes[mixage::ETAGE_MELANGE], 1, 0.01);
        VERIFIER_PROCHE(cretes[mixage::ETAGE_AMPLI], 0.5, 0.01);
        VERIFIER_PROCHE(cretes[mixage::ETAGE_EFFETS], 0.5, 0.01);
        VERIFIER_PROCHE(cretes[mixage::ETAGE_SORTIE], 0.5, 0.01);
    }
    VERIFIER(banc::nul_db(sons[0].g, sons[1].g) == banc::SILENCE_DB);
}

ESSAI(moteur_dit_ce_que_l_ecran_regarde) {
    Scene s;
    s.app.envoyer(msg::ProjetDebut{});
    s.app.envoyer(msg::Reglage{0, 0, id::osc1_onde, 3});
    s.app.envoyer(msg::Effet{0, 0, reg::code_module::compresseur});
    s.app.envoyer(msg::Fil{0, 0, reg::source::lfo1, 0, id::filtre1_coupure});
    s.app.envoyer(msg::Reglages{0, {{0, id::fil_quantite, 5}, {0, id::lfo1_vitesse, 3}}});
    s.app.envoyer(msg::ProjetFin{});
    s.app.envoyer(msg::Note{0, 69, 127});
    // Le compresseur du premier emplacement baisse ce sinus à pleine échelle, et le dit. En premier : sur
    // un son tenu, elle ne change plus, et ne se redit pas.
    msg::Baisses ba;
    VERIFIER(s.prete && s.app.guetter(ba, [](const msg::Baisses& x) { return x.tranches.size() == 8 && x.tranches[0].points[0] > 1; }));
    VERIFIER(ba.tranches[0].points[1] == 0 && ba.tranches[1].points[0] == 0);
    // L'écran ne regarde qu'une fois le son là : tout ce que les sondes gardent est alors de cette note, et
    // le premier message qui en vient doit déjà être le bon, quel que soit le temps que la machine a mis.
    s.app.envoyer(msg::Ecoute{0, 1});
    // Les sondes : six étages dans l'ordre d'adresses.json, celui des oscillateurs vide ; deux périodes d'un
    // sinus à pleine échelle, parties de zéro en montant (à la sortie du mélange, avant le filtre et le
    // compresseur).
    msg::Sondes o;
    VERIFIER(s.prete && s.app.guetter(o));
    const bool six = o.tranche == 0 && o.etages.size() == 6;
    VERIFIER(six && o.etages[0].points.empty() && o.etages[1].points.size() == 128 && o.etages[5].points.size() == 128);
    if (six && o.etages[1].points.size() == 128) {
        const DeuxPeriodes d = deux_periodes(o.etages[1].points);
        VERIFIER_PROCHE(d.amplitude, 1, 0.01);
        VERIFIER(std::fabs(d.cosinus) < 0.01);
        VERIFIER(d.reste < 0.01);
    }
    // Les spectres : huit tranches ; l'A3 dans la sienne et dans le général, rien ailleurs.
    msg::Spectres sp;
    VERIFIER(s.app.guetter(sp, [](const msg::Spectres& x) { return x.tranches.size() == 8 && total_db(x.tranches[0].points) > -20; }));
    const auto& b = sp.tranches[0].points;
    VERIFIER(std::abs(static_cast<int>(std::max_element(b.begin(), b.end()) - b.begin()) - bande_de(440)) <= 1);
    VERIFIER(total_db(sp.tranches[7].points) > -20 && total_db(sp.tranches[1].points) < -150);
    // Les modulations de la piste regardée : quatre LFO, le premier tourne et vaut quelque chose.
    msg::Modulations m;
    VERIFIER(s.app.guetter(m, [](const msg::Modulations& x) { return x.valeurs.size() == 4 && x.valeurs[0] != 0 && x.phases.size() == 4 && x.phases[0] > 0; }));
    VERIFIER(m.tranche == 0 && m.phases[0] < 1 && m.phases[1] == -1 && m.valeurs[1] == 0 && m.suiveur == 0);
    // Plus rien à regarder : plus rien ne part.
    s.app.envoyer(msg::Note{0, 69, 0});
    s.app.envoyer(msg::Ecoute{255, 0});
    s.app.envoyer(msg::AuRevoir{});
    VERIFIER(s.moteur.attendre_fin() == 0);
}

ESSAI(moteur_dit_la_baisse_du_limiteur) {
    // Une scie à fond, le général poussé, le plafond à −12 dB : il baisse de plusieurs dB, et le dit.
    Scene s;
    s.app.envoyer(msg::ProjetDebut{});
    s.app.envoyer(msg::Reglage{GENERAL, 0, id::general_plafond, -12});
    s.app.envoyer(msg::ProjetFin{});
    s.app.envoyer(msg::Note{0, 57, 127});
    msg::Baisses b;
    VERIFIER(s.prete && s.app.guetter(b, [](const msg::Baisses& x) { return x.limiteur > 3; }));
    VERIFIER(b.tranches.size() == 8 && b.tranches[0].points.size() == 8 && b.tranches[7].points[0] == 0);
    msg::Niveaux n;
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.vraie_crete > -20; }));
    VERIFIER(n.vraie_crete < -12 && n.tranches[7].crete_g < -12 && n.tranches[0].crete_g > -10);
}

ESSAI(moteur_dit_la_console_muette_sous_un_retour_seul) {
    // La démo, toute à la DS : un retour écouté seul la fait taire (S88), et ses niveaux le disent, ceux de son écho aussi.
    Scene s;
    s.app.envoyer(msg::ProjetDebut{});
    essais::dire_le_projet(essais::octets_de(DEMO), [&s](const auto& m) { s.app.envoyer(m); });
    s.app.envoyer(msg::ProjetFin{});
    s.app.envoyer(msg::Transport{1, 0});
    const auto pistes = [](const msg::Niveaux& x) {
        float haut = -200;
        for (std::size_t t = 0; t < GENERAL; t++) haut = std::max(haut, x.tranches[t].crete_g);
        for (const float f : x.futs) haut = std::max(haut, f);
        return haut;
    };
    msg::Niveaux n;
    VERIFIER(s.prete && s.app.guetter(n, [&](const msg::Niveaux& x) { return pistes(x) > -40 && x.tranches[GENERAL].crete_g > -40; }));
    s.app.envoyer(msg::Reglage{RETOUR_REVERBE, 0, id::tranche_solo, 1});
    VERIFIER(s.app.guetter(n, [&](const msg::Niveaux& x) { return pistes(x) < -150 && x.tranches[GENERAL].crete_g < -150; }));
    s.app.envoyer(msg::Reglage{RETOUR_REVERBE, 0, id::tranche_solo, 0});
    VERIFIER(s.app.guetter(n, [&](const msg::Niveaux& x) { return pistes(x) > -40 && x.tranches[GENERAL].crete_g > -40; }));
}

ESSAI(moteur_dit_ce_que_la_scene_laisse_jouer) {
    // La démo, sa mélodie coupée. Une scène, à l'arrêt puis en lecture, dit ce qu'elle joue.
    Scene s;
    s.app.envoyer(msg::ProjetDebut{});
    essais::dire_le_projet(essais::octets_de(DEMO), [&s](const auto& m) { s.app.envoyer(m); });
    s.app.envoyer(msg::Reglage{3, 0, id::tranche_muet, 1});
    s.app.envoyer(msg::ProjetFin{});
    msg::Jouent j;
    VERIFIER(s.prete && s.app.guetter(j));
    VERIFIER(j.pistes == (std::vector<std::uint8_t>{1, 1, 1, 0, 1}) && j.futs == std::vector<std::uint8_t>(8, 1));
    const projet_t p = essais::projet_de(essais::octets_de(DEMO));
    auto de_la_scene = [&p](int n, const msg::Jouent& x) {
        for (std::size_t t = 0; t < 5; t++)
            if (x.pistes[t] != (p.scenes[n].jouent >> t & 1)) return false;
        return true;
    };
    s.app.envoyer(msg::Scene{0});
    VERIFIER(s.app.guetter(j, [&](const msg::Jouent& x) { return de_la_scene(0, x); }));
    s.app.envoyer(msg::Transport{1, 0});
    s.app.envoyer(msg::Scene{2});
    VERIFIER(s.app.guetter(j, [&](const msg::Jouent& x) { return de_la_scene(2, x); }));
}
