// TakoTakt Atelier : attraper ce qui vient de passer (live/filet.h, lien/boucle.h), le moteur entier mené par ses messages.
// La boucle rejouée est le son d'origine ; elle se coupe sur la grille ; ce qu'on ne peut pas rendre se dit.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <initializer_list>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/boucle.h"
#include "live/boucle_rejouee.h"
#include "live/filet.h"

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::essais_live;

namespace {

namespace id = reg::id;
namespace geste = reg::geste;

// Sous le plafond, des deux côtés : c'est la boucle qu'on compare, pas ce que le limiteur a gardé d'avant.
constexpr double GENERAL_DB = -12;

void baisser(Regie& r, double db = GENERAL_DB) { r.dire(msg::Reglage{GENERAL, 0, id::tranche_volume, db}); }
std::vector<double> coupes(double tempo, int mesures) {
    std::vector<double> c;
    for (int k = 0; k <= 8; k++) c.push_back(k * mesures * 0.5 * 60 * 48000 / tempo);
    return c;
}
std::size_t duree(double tempo, int mesures) { return static_cast<std::size_t>(mesures * 4 * 60 * 48000 / tempo); }

struct Aller {
    Prise prise;
    banc::Son origine, rejouee;
    Ecart ecart;
};

// Le morceau joue quatre mesures et demie (huit pour plus longue) ; on attrape la fin des quatre premières ; un autre moteur la
// rejoue, et la fois qu'on compare tombe à la même place. « seule » : on n'en attrape, et on n'en compare, que cette piste-là.
template <typename Avant>
Aller aller_retour(double tempo, std::uint8_t mesures, Avant avant, double general = GENERAL_DB, int seule = -1) {
    Aller a;
    const int joue = std::max<int>(4, mesures);
    {
        Regie r;
        poser_les_maquettes(r, tempo);
        baisser(r, general);
        avant(r);
        const std::size_t la = lire_jusqu_a(r, tempo, joue + 0.5);
        a.prise = attraper(r, mesures, 0, seule);
        a.origine = extrait(r, la + duree(tempo, joue - mesures), duree(tempo, mesures));
    }
    if (!a.prise.faite()) return a;
    Regie r;
    poser_la_boucle(r, a.prise, tempo);
    baisser(r, general);
    const std::size_t la = lire_jusqu_a(r, tempo, joue + 0.5);
    a.rejouee = extrait(r, la + duree(tempo, joue - mesures), duree(tempo, mesures));
    a.ecart = comparer(a.origine, a.rejouee, coupes(tempo, mesures));
    return a;
}

}  // namespace

namespace {
void rejouer(std::uint8_t mesures) {
    for (const double tempo : {120.0, 124.0, 173.4}) {
        const Aller a = aller_retour(tempo, mesures, [](Regie&) {});
        VERIFIER(a.prise.faite());
        if (!a.prise.faite()) return;
        std::printf("    %d mesure(s) à %.1f : %u Hz, %d canaux, gain %.1f dB, %.2f Mo en base 64, %zu messages ; écart %.0f dB, %.0f dB sur les coutures, %.0f dB où elle se referme\n",
                    mesures, tempo, a.prise.dite.frequence, a.prise.dite.canaux, static_cast<double>(a.prise.dite.gain), static_cast<double>(a.prise.poids()) / 1e6,
                    a.prise.messages, a.ecart.loin, a.ecart.dessus, a.ecart.fermeture);
        VERIFIER(a.ecart.loin < -55 && a.ecart.dessus < -30);
    }
}
}  // namespace

ESSAI(attraper_puis_rejouer_deux_mesures) { rejouer(2); }
ESSAI(attraper_puis_rejouer_une_mesure) { rejouer(1); }
ESSAI(attraper_puis_rejouer_quatre_mesures) { rejouer(4); }
ESSAI(attraper_puis_rejouer_huit_mesures) { rejouer(8); }

ESSAI(attraper_une_seule_piste) {
    // Tout le morceau joue, avec un effet au général et un geste tenu ; on ne prend qu'une piste. Rejouée seule, elle est ce que
    // rend le même morceau quand on n'écoute qu'elle, ses envois coupés : ses effets, son volume et son côté y sont.
    for (const int piste : {0, 1, 3, 4}) {
        for (const int mesures : {2, 8}) {
            // Huit mesures à 120 font un nombre rond de trames : le second tour tombe pile sur le premier.
            const double tempo = mesures == 8 ? 120 : 124;
            const auto poser = [piste, tempo](Regie& r) {
                poser_les_maquettes(r, tempo);
                const auto t = static_cast<std::uint8_t>(piste);
                r.dire(msg::Effet{t, 0, reg::code_module::limiteur});
                r.dire(msg::Reglage{t, 0, id::tranche_volume, -5});
                r.dire(msg::Reglage{t, 0, id::tranche_pano, 30});
                for (const std::uint8_t e : {std::uint8_t{5}, std::uint8_t{6}}) r.dire(msg::Reglage{e, 0, id::tranche_muet, 1});
                baisser(r);
            };
            const int joue = std::max(4, mesures);
            Prise p;
            {
                Regie r;
                poser(r);
                r.dire(msg::Effet{GENERAL, 0, reg::code_module::limiteur});     // il retarde le général, pas la piste
                r.dire(msg::LiveDose{geste::filtre, 0.6f});
                r.rendre(8);        // le kit est posé : son tout premier coup a déjà ses réglages
                lire_jusqu_a(r, tempo, joue + 0.5);
                p = attraper(r, static_cast<std::uint8_t>(mesures), 0, piste);
            }
            VERIFIER(p.faite() && p.dite.mesures == mesures);
            if (!p.faite()) return;
            // « tours » : la boucle se juge une fois qu'elle tourne. Au premier, rien ne se croise encore avec son début.
            const auto rendre = [&](auto preparer, int tours = 0) {
                Regie r;
                preparer(r);
                const int fin = joue + tours * mesures;
                const std::size_t la = lire_jusqu_a(r, tempo, fin + 0.5);
                return extrait(r, la + duree(tempo, fin - mesures), duree(tempo, mesures));
            };
            const banc::Son seule = rendre([&](Regie& r) {
                poser(r);
                r.dire(msg::Reglage{static_cast<std::uint8_t>(piste), 0, id::tranche_solo, 1});
                r.rendre(8);
            });
            const banc::Son rejouee = rendre([&](Regie& r) {
                poser_la_boucle(r, p, tempo);
                baisser(r);
                r.rendre(8);        // comme l'autre : le volume du général est descendu avant la première note
            }, mesures == 8 ? 1 : 0);
            const Ecart e = comparer(seule, rejouee, coupes(tempo, mesures));
            std::printf("    la piste %d, %d mesures : écart %.0f dB, %.0f dB sur les coutures, %.0f dB où elle se referme\n", piste, mesures, e.loin, e.dessus, e.fermeture);
            VERIFIER(e.loin < -55 && e.dessus < -30);
        }
    }
}

ESSAI(attraper_une_piste_qui_ne_joue_pas) {
    // Elle se tait : huit tranches de silence, à leur longueur. Ce qui n'est pas une piste : rien. Et l'on dit ce qui manque, comme
    // pour tout.
    Regie r;
    poser_les_maquettes(r, 124);
    lire_jusqu_a(r, 124, 1.5);
    VERIFIER(attraper(r, 8, 0, 0).dite.suite == 2);
    lire_jusqu_a(r, 124, 2.5);
    const Prise p = attraper(r, 2, 0, 10);
    VERIFIER(p.faite());
    for (const auto& o : p.octets) VERIFIER(std::all_of(o.begin(), o.end(), [](std::uint8_t x) { return x == 0; }));
    VERIFIER(attraper(r, 2, 0, GENERAL).dite.suite == 1 && attraper(r, 2, 0, 200).dite.suite == 1);
    // Une autre série : ce qu'une piste a laissé au tempo d'avant ne revient pas, même là où elle s'est tue depuis.
    r.dire(msg::Reglage{0, 0, id::tranche_muet, 1});
    r.dire(msg::Reglage{MORCEAU, 0, id::morceau_tempo, 150});
    lire_jusqu_a(r, 150, 9.5);
    const Prise muette = attraper(r, 8, 0, 0);
    VERIFIER(muette.faite());
    double reste = 0;
    for (std::size_t k = 0; k < 8 && muette.faite(); k++)
        for (std::size_t i = 0; i < muette.dite.trames[k]; i++) reste = std::max(reste, std::fabs(muette.lire(k, i, 0)));
    VERIFIER(reste == 0);
}

ESSAI(attraper_coupe_sur_la_grille) {
    // Un coup sur chaque noire, et une piste que des effets retardent : la coupe tombe sur l'attaque, à une trame près.
    for (const double tempo : {97.3, 120.0, 124.0}) {
        Regie r;
        r.dire(msg::ProjetDebut{});
        r.dire(msg::Reglage{MORCEAU, 0, id::morceau_tempo, tempo});
        for (std::uint16_t k = 0; k < 64; k += 4) r.dire(msg::Reglage{KIT, static_cast<std::uint16_t>(64 + k), id::frappe_actif, 1});
        r.dire(msg::Effet{1, 0, reg::code_module::limiteur});
        r.dire(msg::ProjetFin{});
        r.rendre(4);
        lire_jusqu_a(r, tempo, 2.4);
        const Prise p = attraper(r);
        VERIFIER(p.faite());
        if (!p.faite()) return;
        std::size_t pire = 0;
        for (std::size_t k = 0; k < 8; k++) {
            // Le seuil, d'après la crête de la tranche ; sa couture étouffe la première milliseconde, elle se défait.
            std::size_t i = 0;
            double crete = 0;
            for (std::size_t j = 0; j < p.dite.trames[k]; j++) crete = std::max(crete, std::fabs(p.lire(k, j, 0)));
            while (i < p.dite.trames[k] && std::fabs(p.lire(k, i, 0)) < 0.0005 * crete) i++;
            pire = std::max(pire, i);
        }
        std::printf("    à %.1f, l'attaque de chaque tranche est à %zu trame(s) de sa coupe, au pire\n", tempo, pire);
        VERIFIER(pire <= 12);
    }
}

ESSAI(attraper_a_toute_frequence) {
    // Une boucle de deux sinus, à la fréquence de la carte. Ses samples, croisés à leur place, sont ces sinus ; ce que 32 kHz
    // ne porte pas s'en va, au lieu de se replier.
    struct Cas {
        double carte, tempo;
        std::uint32_t rendue;
    };
    for (const Cas& c : {Cas{48000, 124, 48000}, Cas{48000, 60, 32000}, Cas{44100, 60, 32000}, Cas{44100, 124, 44100}, Cas{96000, 124, 48000}, Cas{96000, 120, 48000}, Cas{96000, 50, 32000}}) {
        const double noire = 60 * c.carte / c.tempo;
        const auto onde = [&c](double t, bool haute) { return 0.3 * std::sin(2 * std::numbers::pi * 997 * t / c.carte) + (haute ? 0.2 * std::sin(2 * std::numbers::pi * 19000 * t / c.carte) : 0); };
        live::Attrapee a;
        a.suite = live::Attrapee::Suite::faite;
        a.mesures = 2;
        a.tempo = c.tempo;
        a.frequence = c.carte;
        constexpr auto MARGE = static_cast<std::size_t>(live::Attrapee::MARGE);
        for (std::size_t k = 0; k <= 8; k++) a.coupes[k] = MARGE + static_cast<std::size_t>(std::ceil(static_cast<double>(k) * noire));
        const std::array<std::size_t, 9> ou = a.coupes;
        for (std::size_t i = 0; i < ou[8] + MARGE; i++) {
            a.cotes[0].push_back(static_cast<float>(onde(static_cast<double>(i), true)));
            a.cotes[1].push_back(static_cast<float>(onde(static_cast<double>(i), false)));
        }
        lien::Boucle b(std::move(a), 3);
        Prise p;
        p.dite = b.annonce();
        for (msg::AttrapeeSon m; b.suivant(m);) {
            VERIFIER(m.jeton == 3 && m.octets.octets.size() <= lien::Boucle::MORCEAU);
            p.octets[m.tranche].insert(p.octets[m.tranche].end(), m.octets.octets.begin(), m.octets.octets.end());
        }
        VERIFIER(p.dite.frequence == c.rendue && p.dite.canaux == 2);
        const double pas = c.carte / c.rendue, gain = std::pow(10.0, static_cast<double>(p.dite.gain) / 20) * 0.7;
        const std::size_t couture = c.rendue / 1000;
        const bool passe = c.rendue > 40000;
        double son = 0, ecart[2] = {0, 0};
        for (std::size_t k = 0; k < 8; k++) {
            const std::size_t n = p.dite.trames[k] - couture;
            VERIFIER(p.octets[k].size() == std::size_t{4} * p.dite.trames[k]);
            for (std::size_t i = 0; i < n; i++)
                for (std::size_t cote = 0; cote < 2; cote++) {
                    double y = p.lire(k, i, cote);
                    // Celle d'avant finit par-dessus, sur ses trames à elle : on n'en juge que quand elles tombent sur celles-ci.
                    // (Le kit, lui, les joue chacune à son heure. Et une boucle n'a rien avant sa première.)
                    const double reste = k > 0 ? std::fmod(static_cast<double>(ou[k] - ou[k - 1]), pas) : 0;
                    const bool pile = k > 0 && std::min(reste, pas - reste) < 1e-6;
                    const std::size_t avant = k > 0 ? p.dite.trames[k - 1] - couture + i : 0;
                    if (k > 0 && avant < p.dite.trames[k - 1]) y += p.lire(k - 1, avant, cote);
                    if (i < couture && !pile) continue;
                    const double voulu = onde(static_cast<double>(ou[k]) + static_cast<double>(i) * pas, cote == 0 && passe);
                    son += voulu * voulu;
                    ecart[cote] += (gain * y - voulu) * (gain * y - voulu);
                }
        }
        const auto db = [son](double e) { return 10 * std::log10(std::max(e, 1e-30) / son); };
        std::printf("    une carte à %.0f, à %.0f : rendue à %u Hz ; à %.0f dB du sinus, et de l'autre côté à %.0f dB\n", c.carte, c.tempo, p.dite.frequence, db(ecart[1]), db(ecart[0]));
        VERIFIER(db(ecart[1]) < -60 && db(ecart[0]) < -60);
    }
}

ESSAI(attraper_dit_pourquoi_il_ne_peut_pas) {
    constexpr double TEMPO = 120;
    const double par_bloc = 512 * TEMPO / (60 * 48000);
    Regie r;
    poser_les_maquettes(r, TEMPO);
    // Rien n'a joué.
    Prise p = attraper(r);
    VERIFIER(p.dite.suite == 1 && p.dite.manque == 8 && p.dite.trames.empty() && p.dite.jeton == 7);
    // Une mesure et quart : il en manque les trois quarts d'une ; une seule, elle est là.
    lire_jusqu_a(r, TEMPO, 1.25);
    p = attraper(r);
    VERIFIER(p.dite.suite == 2 && std::fabs(static_cast<double>(p.dite.manque) - 3) < 2 * par_bloc);
    VERIFIER(attraper(r, 1).faite());
    // Ce qu'il dit manquer est ce qui manque.
    const double manque = p.dite.manque;
    r.rendre(static_cast<int>(manque / par_bloc) - 1);
    VERIFIER(attraper(r).dite.suite == 2);
    r.rendre(3);
    VERIFIER(attraper(r).faite());
    // Un autre tempo, au milieu d'une mesure : à recommencer, depuis la barre qui vient. L'ancienne ne se rend plus.
    r.dire(msg::Reglage{MORCEAU, 0, id::morceau_tempo, 130});
    r.rendre(4);
    p = attraper(r);
    VERIFIER(p.dite.suite == 2 && p.dite.manque > 8 && p.dite.manque < 12.1f && p.dite.tempo == 130);
    r.rendre(static_cast<int>(static_cast<double>(p.dite.manque) * 60 * 48000 / 130 / 512) + 2);
    p = attraper(r);
    VERIFIER(p.faite() && p.dite.tempo == 130);
    // Un effet qui retarde tout, posé en jouant : ce n'est pas un saut.
    r.dire(msg::Effet{0, 7, reg::code_module::limiteur});
    r.rendre(8);
    VERIFIER(attraper(r).faite());
    // L'arrêt : ce qui a joué reste à prendre, longtemps après.
    r.dire(msg::Transport{0, 0});
    r.rendre(400);
    p = attraper(r);
    VERIFIER(p.faite());
    // Le même départ, à une autre mesure : rien de l'ancienne lecture ne s'y mêle.
    r.dire(msg::Transport{1, 0});
    r.rendre(8);
    p = attraper(r);
    VERIFIER(p.dite.suite == 2 && p.dite.manque > 7);
    VERIFIER(!r.bloquee && r.moteur->atelier().perdus() == 0);
}

ESSAI(attraper_dit_sa_mesure) {
    // Celle que compte « position » : d'où qu'on parte, à travers les scènes du déroulé, un effet qui retarde tout posé en
    // jouant. On la compare à ce que l'app entendait quand elle a demandé.
    constexpr double TEMPO = 132;
    Regie r;
    poser_les_maquettes(r, TEMPO);
    const auto verifier = [&](std::uint8_t mesures) {
        // La place qu'on entend, celle que dit « position ». Demandée loin d'une barre : les dernières entières y finissent.
        const int entendue = static_cast<int>(r.moteur->place().pas) / 16;
        const Prise p = attraper(r, mesures);
        VERIFIER(p.faite());
        if (p.mesure != entendue - mesures) echec(__FILE__, __LINE__, "elle commence à " + std::to_string(p.mesure) + ", et l'on entend la mesure " + std::to_string(entendue));
        return p.mesure;
    };
    const auto jusqu_a = [&](double mesures) { r.rendre(static_cast<int>(mesures * 4 * 60 * 48000 / TEMPO / 512)); };
    r.dire(msg::Transport{1, 5});
    jusqu_a(2.5);
    VERIFIER(verifier(2) == 5 && verifier(1) == 6);
    r.dire(msg::Effet{0, 7, reg::code_module::limiteur});
    jusqu_a(1);
    VERIFIER(verifier(2) == 6);
    // Le déroulé, depuis la deuxième mesure de la deuxième scène : la première en dure huit.
    r.dire(msg::LireDeroule{1, 1});
    jusqu_a(3.5);
    VERIFIER(verifier(2) == SCENES_MAQUETTES[0] + 1 + 1);
    r.dire(msg::Transport{0, 0});
    r.rendre(40);
    VERIFIER(attraper(r).mesure == SCENES_MAQUETTES[0] + 2);
}

ESSAI(attraper_garde_les_gestes_et_pas_les_effets_du_general) {
    // Un geste tenu : il est dans la boucle, qui le rejoue sans qu'on y touche.
    const Aller tenu = aller_retour(120, 2, [](Regie& r) { r.dire(msg::LiveDose{geste::filtre, 0.8f}); });
    const auto aigus = [](const banc::Son& s) { return banc::spectre({s.g.end() - 65536, s.g.end()}, 48000).pic(5000, 16000); };
    const Aller libre = aller_retour(120, 2, [](Regie&) {});
    std::printf("    Filtre tenu : écart %.0f dB, %.0f dB sur les coutures ; au-dessus de 5 kHz %.0f dB, sans lui %.0f dB\n", tenu.ecart.loin, tenu.ecart.dessus,
                aigus(tenu.rejouee), aigus(libre.rejouee));
    VERIFIER(tenu.ecart.loin < -60 && aigus(tenu.rejouee) < aigus(libre.rejouee) - 30);
}

ESSAI(attraper_ne_prend_rien_dans_le_fil_du_son) {
    // Tout le chemin, sous RealtimeSanitizer : jouer, attraper pendant que cela joue, prendre les morceaux.
    Regie r;
    poser_les_maquettes(r, 174);
    lire_jusqu_a(r, 174, 2.2);
    r.dire(msg::LiveDose{geste::echo, 0.5f});
    const Prise p = attraper(r, 2, 1);
    VERIFIER(p.faite() && p.poids() > 100000);
    r.dire(msg::Transport{0, 0});
    r.rendre(120);
}
