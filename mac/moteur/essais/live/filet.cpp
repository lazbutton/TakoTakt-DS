// TakoTakt Atelier : attraper ce qui vient de passer (live/filet.h, lien/boucle.h), le moteur entier mené par ses messages.
// La boucle rejouée est le son d'origine ; elle se coupe sur la grille ; ce qu'on ne peut pas rendre se dit.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <initializer_list>
#include <vector>

#include "essai.h"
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

// Le morceau joue quatre mesures et demie ; on attrape la fin des quatre premières ; un autre moteur la rejoue deux fois, et
// sa seconde fois tombe à la même place.
template <typename Avant>
Aller aller_retour(double tempo, std::uint8_t mesures, Avant avant, double general = GENERAL_DB) {
    Aller a;
    {
        Regie r;
        poser_les_maquettes(r, tempo);
        baisser(r, general);
        avant(r);
        const std::size_t la = lire_jusqu_a(r, tempo, 4.5);
        a.prise = attraper(r, mesures);
        a.origine = extrait(r, la + duree(tempo, 4 - mesures), duree(tempo, mesures));
    }
    if (!a.prise.faite()) return a;
    Regie r;
    poser_la_boucle(r, a.prise, tempo);
    baisser(r, general);
    const std::size_t la = lire_jusqu_a(r, tempo, 4.5);
    a.rejouee = extrait(r, la + duree(tempo, 4 - mesures), duree(tempo, mesures));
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
