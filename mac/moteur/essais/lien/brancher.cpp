// TakoTakt Atelier : le séquenceur Atelier branché au moteur. Un projet envoyé par ses messages joue ce que
// joue le séquenceur seul ; la console DS, menée par lui, rend ce qu'elle rend seule ; ce qu'on change en
// jouant s'entend tout de suite ; et rien ne se perd, ni en changeant de projet, ni la carte fermée.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <initializer_list>
#include <memory>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "ds/reechantillonneur.h"
#include "lien/projet_par_messages.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "outils/lecture.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

// Les événements d'un séquenceur seul, sur ce morceau, depuis « lire ».
std::vector<Evt> seul(const seq::Morceau& m, std::int64_t trames, double frequence = 48000) {
    essais::Atelier a(frequence);
    *a.morceau = m;
    a.charger();
    a.s->lire(0);
    a.jusqua(trames, 480);
    return a.evts;
}

bool pareil(const Evenement& a, const Evenement& b) {
    return a.sorte == b.sorte && a.tranche == b.tranche && a.note == b.note && a.glisse == b.glisse && a.rang == b.rang && a.id == b.id &&
           a.valeur == b.valeur && std::fabs(a.fraction - b.fraction) < 1e-6;
}

// Ce que l'espion a vu depuis cette trame est ce que joue le séquenceur seul, un par un, au même échantillon.
std::string comparer_aux_vus(const Espion& e, std::size_t premier, std::uint64_t depart, const std::vector<Evt>& attendu) {
    std::size_t i = premier;
    for (const Evt& x : attendu) {
        if (i >= e.nombre) return "il manque l'événement " + std::to_string(i - premier);
        const Espion::Vu& v = e.vus[i];
        if (v.trame != depart + static_cast<std::uint64_t>(x.t) || !pareil(v.e, x.e))
            return "l'événement " + std::to_string(i - premier) + " : trame " + std::to_string(v.trame - depart) + " au lieu de " + std::to_string(x.t);
        i++;
    }
    return i == e.nombre ? "" : std::to_string(e.nombre - i) + " événements de trop";
}

// Un projet de l'Atelier au hasard : chaque réglage que lit le séquenceur, où il veut dans ses bornes, et des
// verrous. « dire » reçoit les messages ; le morceau est rempli à la main, sans passer par eux. Un fût écouté seul ferait
// taire presque tout : il n'est pas tiré ici. Un bras qui joue une machine non plus : ses notes partent dehors, pas aux voix
// (essais/sequence/dehors.cpp et lien/dehors.cpp le jugent).
template <typename F>
void projet_atelier_au_hasard(std::uint32_t graine, seq::Morceau& m, F dire) {
    Suite s(graine);
    auto unite = [&s] { return s.entre(0, 10000) / 10000.0; };
    for (const reg::Reglage& r : reg::REGLAGES) {
        if (r.retire || r.code == reg::id::fut_jeu_solo || r.code == reg::id::piste_machine) continue;
        for (int t : {0, 1, 2, 3, 4, 8, 9, 10, 255}) {
            const auto tranche = static_cast<std::uint8_t>(t);
            msg::Reglages lot{tranche, {}};
            for (std::uint16_t rang = 0; reg::adresse_valide(r, tranche, rang); rang++) {
                // Ce que le séquenceur ne lit pas s'arrête là ; ses coupures et écoutes seules, rares.
                if (!m.regler(tranche, rang, r.code, r.defaut)) break;
                const bool coupe = r.code == reg::id::tranche_muet || r.code == reg::id::tranche_solo || r.code == reg::id::fut_jeu_muet;
                if (coupe ? !s.une_sur(8) : s.une_sur(3)) continue;
                double v = coupe ? 1 : reg::de_norme(r, unite());
                if (r.code == reg::id::morceau_tempo) v = 60 + 120 * unite();
                m.regler(tranche, rang, r.code, v);
                lot.valeurs.push_back({rang, r.code, v});
            }
            if (!lot.valeurs.empty()) dire(lot);
        }
    }
    for (int k = 0; k < 40; k++) {
        const auto t = std::array<std::uint8_t, 7>{0, 1, 2, 3, 8, 9, 10}[static_cast<std::size_t>(s.entre(0, 6))];
        const auto pas = static_cast<std::uint16_t>(s.entre(0, 15));
        const double v = 200 + 4000 * unite();
        m.verrouiller(t, pas, 0, reg::id::filtre1_coupure, v);
        dire(msg::Verrou{t, pas, 0, reg::id::filtre1_coupure, v, 1});
        if (!s.une_sur(4)) continue;
        m.deverrouiller(t, pas, 0, reg::id::filtre1_coupure);
        dire(msg::Verrou{t, pas, 0, reg::id::filtre1_coupure, 0, 0});
    }
}

}  // namespace

// ---- La promesse : les mêmes notes, aux mêmes instants, que le séquenceur seul.

ESSAI(brancher_les_messages_jouent_ce_que_joue_le_sequenceur) {
    const std::vector<std::uint8_t> sds = octets_de(DEMO);
    std::size_t total = 0;
    for (std::uint32_t graine = 0; graine <= 12; graine++) {
        // La démo, puis dix projets au hasard, et deux où l'on n'écoute que deux fûts ; à des fréquences et des blocs de toute taille.
        const double frequence = graine % 3 == 1 ? 44100 : (graine % 3 == 2 ? 96000 : 48000);
        const std::uint32_t bloc = std::array<std::uint32_t, 4>{512, 64, 441, 1000}[graine % 4];
        Regie r(frequence, bloc);
        auto m = std::make_unique<seq::Morceau>();
        r.dire(msg::ProjetDebut{});
        auto dire = [&r](const auto& x) { r.dire(x); };
        if (graine == 0) {
            seq::remplir_depuis_ds(projet_de(sds), *m);
            dire_le_projet(sds, dire);
        } else {
            projet_atelier_au_hasard(graine, *m, dire);
            r.dire(msg::Reglage{static_cast<std::uint8_t>(graine % 5), 0, reg::id::piste_cote, 0});
            for (std::uint16_t f = 0; graine > 10 && f < 2; f++) {
                m->regler(reg::tranche::batterie, f, reg::id::fut_jeu_solo, 1);
                r.dire(msg::Reglage{reg::tranche::batterie, f, reg::id::fut_jeu_solo, 1});
            }
        }
        r.dire(msg::ProjetFin{});
        r.rendre(static_cast<int>(1000 / bloc) + 1);        // le projet d'avant laisse sa place en 3 ms : « lire » l'attendrait
        const std::size_t premier = r.espion->nombre;
        r.dire(msg::Transport{1, 0});
        const std::uint64_t depart = r.trames();
        r.rendre(static_cast<int>(6 * frequence / bloc));
        VERIFIER(!r.bloquee);
        const std::vector<Evt> attendu = seul(*m, static_cast<std::int64_t>(r.trames() - depart), frequence);
        const std::string d = comparer_aux_vus(*r.espion, premier, depart, attendu);
        if (!d.empty()) echec(__FILE__, __LINE__, "projet " + std::to_string(graine) + " : " + d);
        VERIFIER(r.moteur->atelier().perdus() == 0 && r.decrochages() == 0);
        total += attendu.size();
    }
    VERIFIER(total > 2000);
}

// ---- La console menée, dans le moteur entier : le son qui sort à la carte est celui de la console seule,
// « retard » trames après l'instant où le séquenceur l'a décidé, plus le retard du général.

namespace {

struct Mesure {
    double nul_db = 0;
    std::uint32_t retard = 0;
};

Mesure la_demo_par_le_moteur(double frequence, std::uint32_t bloc, double secondes) {
    projet_t p = projet_de(octets_de(DEMO));
    for (piste_t& t : p.pistes)
        for (pas_t& s : t.pas) s.prob = 100;
    for (auto& f : p.batterie.pas)
        for (pas_t& s : f) s.prob = 100;
    const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
    const std::vector<std::uint8_t> sds(o, o + sizeof p);
    Mesure mesure;
    std::vector<double> sorti;
    std::uint64_t depart = 0;
    std::uint64_t base = 0;
    std::uint32_t general = 0;
    std::int64_t attente = 0;       // les blocs que la console a rendus à vide avant le départ
    {
        Regie r(frequence, bloc);
        r.dire(msg::ProjetDebut{});
        dire_le_projet(p, sds, [&r](const auto& x) { r.dire(x); });
        r.dire(msg::ProjetFin{});
        mesure.retard = r.moteur->console().retard();
        // Le limiteur du général retarde tout ce qui sort ; rien ici n'approche de son plafond, il rend le son
        // au bit près.
        general = static_cast<std::uint32_t>(r.moteur->atelier().alignement().general);
        // La DS prend les notes au début de ses blocs de 32 trames, et les frappes à leur trame. Pour les
        // comparer, le départ se cherche là où un bloc commence, à un cinquantième de trame près ; ailleurs,
        // c'est le même jeu, chaque note jusqu'à une milliseconde plus tôt.
        base = r.moteur->console().base();
        for (;; r.rendre(1)) {
            const double x = static_cast<double>(r.trames() + mesure.retard - base) * ds::FREQUENCE_DS / frequence;
            attente = static_cast<std::int64_t>(x) / ds::BLOC_DS;
            if (x - static_cast<double>(attente * ds::BLOC_DS) < 0.02) break;
            if (r.bloquee || r.g.size() > 40 * static_cast<std::size_t>(frequence)) {
                echec(__FILE__, __LINE__, "aucun départ ne tombe au début d'un bloc");
                return mesure;
            }
        }
        depart = r.trames();
        r.dire(msg::Transport{1, 0});
        r.rendre(static_cast<int>(secondes * frequence / bloc));
        VERIFIER(!r.bloquee && r.decrochages() == 0);
        VERIFIER(r.moteur->atelier().retard() == static_cast<int>(mesure.retard + general));
        sorti.assign(r.g.begin() + general, r.g.end());
    }
    // La console seule, amenée à la fréquence de la carte depuis le même premier bloc. Elle attend autant que
    // l'autre : au repos aussi, la DS fait avancer la phase où partira chaque note.
    ds::ConsoleDS c;
    c.charger(sds);
    ds::Reechantillonneur reech(frequence);
    std::vector<double> g(reech.sorties_au_plus(ds::BLOC_DS)), d(g.size());
    double reste = 0, tout = 0, avant = 0;
    const std::size_t debut = static_cast<std::size_t>(depart) + mesure.retard;
    std::size_t i = static_cast<std::size_t>(base);
    for (std::int64_t b = 0; i < sorti.size(); b++) {
        if (b == attente) c.lire(0);
        std::int16_t bloc_ds[2 * ds::BLOC_DS];
        c.rendre(bloc_ds);
        const std::size_t n = reech.passer(bloc_ds, ds::BLOC_DS, g.data(), d.data());
        for (std::size_t k = 0; k < n && i < sorti.size(); k++, i++) {
            reste += (sorti[i] - g[k]) * (sorti[i] - g[k]);
            tout += g[k] * g[k];
            // Avant l'instant dit, rien : que ce que le filtre du rééchantillonneur annonce de l'attaque.
            if (i + 8 < debut) avant = std::max(avant, std::fabs(sorti[i]));
        }
    }
    VERIFIER(avant < 0.02);
    mesure.nul_db = 10 * std::log10(reste / tout);
    return mesure;
}

}  // namespace

ESSAI(brancher_la_demo_menee_sonne_comme_la_console_seule) {
    const Mesure m = la_demo_par_le_moteur(48000, 64, 9);
    // Le même son, au retard annoncé près : ce qui reste est une frappe, ici ou là, une trame plus tard.
    VERIFIER(m.nul_db < -38);
}

// ---- Ce qu'on change en jouant.

namespace {

namespace id = reg::id;
constexpr std::uint8_t MELODIE = 3;

// Une mélodie seule, du côté qu'on veut : à chaque pas une note, sauf ceux que « vides » dit ; 120 BPM, donc
// 6 000 trames par pas à 48 kHz.
void une_melodie(Regie& r, double cote, std::initializer_list<int> vides = {}) {
    r.dire(msg::ProjetDebut{});
    for (std::uint8_t t = 0; t < 5; t++) r.dire(msg::Reglage{t, 0, id::piste_cote, cote});
    r.dire(msg::Reglages{MELODIE, {{0, id::motif_sens, 5}, {0, id::motif_suit, 0}}});
    for (std::uint16_t i = 0; i < 16; i++)
        r.dire(msg::Reglages{MELODIE, {{i, id::pas_actif, std::find(vides.begin(), vides.end(), i) == vides.end() ? 1.0 : 0.0}, {i, id::pas_note, 60.0 + i % 7}}});
    r.dire(msg::ProjetFin{});
    r.rendre(4);
}

// Les notes d'une piste depuis cette trame : « instant +note » et « instant -note », en trames.
std::string notes(const Regie& r, std::uint64_t depart, int piste = MELODIE) {
    std::string s;
    for (std::size_t i = 0; i < r.espion->nombre; i++) {
        const Espion::Vu& v = r.espion->vus[i];
        if (v.trame < depart || v.e.tranche != piste || (v.e.sorte != Fait::NoteJouee && v.e.sorte != Fait::NoteRelachee)) continue;
        s += (s.empty() ? "" : ", ") + std::to_string(v.trame - depart) + (v.e.sorte == Fait::NoteJouee ? " +" : " -") + std::to_string(v.e.note);
    }
    return s;
}

}  // namespace

ESSAI(brancher_un_pas_change_en_jouant_s_entend_au_tour_suivant) {
    // Le pas 3, vide, est posé juste avant le tour où il tombe ; le pas 6 est retiré de même. Contre le même
    // morceau, déjà changé avant de partir : les mêmes événements, et le même son, au bit près.
    for (double cote : {1.0, 0.0}) {
        std::string joue[2];
        std::vector<double> son[2];
        for (int change = 0; change < 2; change++) {
            Regie r(48000, 64, true);
            une_melodie(r, cote, change != 0 ? std::initializer_list<int>{3} : std::initializer_list<int>{6});
            r.dire(msg::Transport{1, 0});
            const std::uint64_t depart = r.trames();
            auto jusqu_au_pas = [&](int pas) {
                const std::uint64_t ici = depart + 6000 * static_cast<std::uint64_t>(pas);
                while (r.trames() + 64 <= ici && !r.bloquee) r.rendre(1);
                return ici - r.trames();
            };
            const std::uint64_t reste = jusqu_au_pas(3);
            if (change != 0) r.dire(msg::Reglage{MELODIE, 3, id::pas_actif, 1});
            VERIFIER(reste < 64);
            jusqu_au_pas(6);
            if (change != 0) r.dire(msg::Reglage{MELODIE, 6, id::pas_actif, 0});
            jusqu_au_pas(9);
            VERIFIER(!r.bloquee && r.decrochages() == 0 && r.moteur->atelier().perdus() == 0);
            joue[change] = notes(r, depart);
            son[change] = r.g;
        }
        VERIFIER_TEXTE(joue[1], joue[0]);
        VERIFIER(joue[1].find("18000 +63") != std::string::npos && joue[1].find("36000 +") == std::string::npos);
        VERIFIER(banc::niveaux(son[0]).crete_db > -30);
        VERIFIER(banc::nul_db(son[0], son[1]) == banc::SILENCE_DB);
    }
}

ESSAI(brancher_un_tempo_au_dixieme) {
    // À 124,3 BPM : la dixième noire tombe à sa place, pas à celle de 124. Changé en jouant, il vaut au tour
    // suivant ; la position dit le tempo juste.
    Regie r(48000, 64);
    une_melodie(r, 0);
    r.dire(msg::Reglage{reg::tranche::morceau, 0, id::morceau_tempo, 124.3});
    r.dire(msg::Transport{1, 0});
    const std::uint64_t depart = r.trames();
    r.rendre(static_cast<int>(10.2 * 48000 * 60 / 124.3 / 64));
    const auto dixieme = static_cast<std::uint64_t>(std::ceil(10 * 48000 * 60 / 124.3));
    VERIFIER(notes(r, depart).find(std::to_string(dixieme) + " +") != std::string::npos);
    VERIFIER(r.moteur->place().tempo == 124.3 && r.moteur->place().lecture);
    r.dire(msg::Reglage{reg::tranche::morceau, 0, id::morceau_tempo, 90.7});
    r.rendre(40);
    VERIFIER(r.moteur->place().tempo == 90.7);
}

ESSAI(brancher_la_place_est_celle_qu_on_entend) {
    // La place dite suit le retard du moteur, qui compte celui de la console dès qu'une piste est de son côté.
    for (double cote : {1.0, 0.0}) {
        Regie r(48000, 512);
        une_melodie(r, cote);
        r.dire(msg::Transport{1, 0});
        const std::uint64_t depart = r.trames();
        // Le retard du moteur est le même des deux côtés du général ; la console, elle, met plus de temps.
        VERIFIER((r.moteur->atelier().retard() > static_cast<int>(r.moteur->console().retard())) == (cote == 0));
        const double retard = r.moteur->atelier().retard();
        double pire = 0;
        for (int b = 0; b < 60; b++) {
            r.rendre(1);
            const double entendu = (static_cast<double>(r.trames() - depart) - retard) / 6000;
            // Une place toutes les 512 trames : la dernière entendue a moins de ce pas de retard.
            if (b > 4) pire = std::max(pire, std::fabs(entendu - r.moteur->place().pas - 256.0 / 6000));
        }
        VERIFIER(pire <= 257.0 / 6000);
        VERIFIER(r.moteur->place().lecture);
        // L'arrêt : la place reste où il est tombé.
        r.dire(msg::Transport{0, 0});
        r.rendre(8);
        VERIFIER(!r.moteur->place().lecture && r.moteur->place().pas > 4);
    }
}

ESSAI(brancher_un_autre_projet_puis_lire_ne_perd_rien) {
    // Un projet joue ; un autre arrive, et « lire » dans la foulée. Ses premières notes ne tombent ni dans
    // les tranches de l'ancien, qui s'éteignent, ni dans la console d'avant.
    for (double cote : {1.0, 0.0}) {
        Regie r(48000, 64, true);
        une_melodie(r, cote);
        r.dire(msg::Transport{1, 0});
        r.rendre(200);
        r.dire(msg::ProjetDebut{});
        for (std::uint8_t t = 0; t < 5; t++) r.dire(msg::Reglage{t, 0, id::piste_cote, cote});
        r.dire(msg::Reglages{1, {{0, id::motif_sens, 5}, {0, id::motif_suit, 0}, {0, id::pas_actif, 1}, {0, id::pas_note, 48}, {0, id::pas_duree, 16}}});
        r.dire(msg::ProjetFin{});
        VERIFIER(!r.moteur->place().lecture && r.moteur->place().pas == 0);
        r.dire(msg::Transport{1, 0});
        const std::uint64_t ici = r.trames();
        r.rendre(100);
        // La note part, une fois l'ancien éteint (3 ms), et elle sonne ; de l'ancien, plus rien.
        const std::string basse = notes(r, ici, 1);
        VERIFIER(basse.find("+48") != std::string::npos && std::stoi(basse) <= 256);
        const std::vector<double> fin(r.g.end() - 1024, r.g.end());
        VERIFIER(banc::niveaux(fin).crete_db > -40);
        r.rendre(20);
        VERIFIER(r.moteur->place().lecture && r.decrochages() == 0 && r.moteur->atelier().perdus() == 0);
        VERIFIER(r.releve().voix_total == (cote > 0 ? 1 : 0));
        const ds::VoixPrises ds = r.moteur->console().demander([](ds::ConsoleDS& c) { return c.voix(); });
        VERIFIER(cote > 0 ? ds.total == 0 : (ds.pistes[1] > 0 && ds.pistes[MELODIE] == 0));
        // Arrêtée, la note finit, des deux côtés.
        r.dire(msg::Transport{0, 0});
        r.rendre(3000);
        VERIFIER(r.moteur->console().demander([](ds::ConsoleDS& c) { return c.au_repos(); }));
        VERIFIER(r.releve().voix_total == 0);
    }
}

ESSAI(brancher_une_piste_change_de_cote_sans_note_perdue) {
    // Chaque note va à un côté et un seul ; celle qui sonnait finit, aucune ne reste tenue.
    Regie r(48000, 64, true);
    une_melodie(r, 0);
    auto voix = [&r] {
        const Releve dernier = r.releve();
        const int ds = r.moteur->console().demander([](ds::ConsoleDS& c) { return c.voix().pistes[MELODIE]; });
        return std::pair<int, int>(ds, dernier.voix[MELODIE]);
    };
    r.dire(msg::Transport{1, 0});
    r.rendre(150);
    VERIFIER(voix().first > 0 && voix().second == 0);
    r.dire(msg::Reglage{MELODIE, 0, id::piste_cote, 1});
    r.rendre(3000);
    VERIFIER(voix().first == 0 && voix().second > 0);
    r.dire(msg::Reglage{MELODIE, 0, id::piste_cote, 0});
    r.rendre(3000);
    VERIFIER(voix().first > 0 && voix().second == 0);
    VERIFIER(!r.bloquee && r.moteur->atelier().perdus() == 0);
}

ESSAI(brancher_une_scene_retablit_une_piste_coupee) {
    // Une piste coupée, qu'une scène fait jouer, s'entend : sa tranche suit le séquenceur. Recoupée, elle se tait.
    Regie r(48000, 512, true);
    une_melodie(r, 1);
    r.dire(msg::Reglage{reg::tranche::morceau, 0, id::morceau_nb_scenes, 2});
    r.dire(msg::Reglage{MELODIE, 0, id::tranche_muet, 1});
    r.dire(msg::Transport{1, 0});
    auto crete = [&r](int blocs) {
        const std::size_t d = r.g.size();
        r.rendre(blocs);
        return banc::niveaux({r.g.begin() + static_cast<std::ptrdiff_t>(d), r.g.end()}).crete_db;
    };
    VERIFIER(crete(40) == banc::SILENCE_DB);
    r.dire(msg::Scene{1});      // au premier temps de la mesure suivante : 2 s
    r.rendre(160);
    VERIFIER(crete(40) > -40);
    r.dire(msg::Reglage{MELODIE, 0, id::tranche_muet, 1});
    r.rendre(10);
    VERIFIER(crete(40) == banc::SILENCE_DB);
}

ESSAI(brancher_la_carte_change_en_jouant) {
    // Un casque branché : une autre fréquence, un autre bloc. La lecture continue de là où elle en est.
    Regie r(48000, 512);
    une_melodie(r, 1);
    r.dire(msg::Transport{1, 0});
    r.rendre(100);
    const double avant = r.moteur->conducteur().place().pas;
    r.dire(msg::Sortie{"main", 44100, 128});
    VERIFIER(r.sortie->ouverte.frequence == 44100);
    r.rendre(100);
    VERIFIER_PROCHE(r.moteur->conducteur().place().pas, avant + 100 * 128 / (44100 / 8.0), 1e-6);
    VERIFIER(r.moteur->place().lecture && !r.bloquee);
}

ESSAI(brancher_la_carte_fermee_rien_ne_se_perd) {
    // Carte fermée, personne ne lit les files : trente mille réglages y tiendraient à peine. Le dernier compte.
    Regie r(48000, 512, true);
    une_melodie(r, 1);
    r.dire(msg::Sortie{"main", 48000, 512});
    r.moteur->fermer();
    for (int i = 0; i < 30000; i++) {
        r.dire(msg::Reglage{MELODIE, 0, id::tranche_volume, i % 2 == 0 ? -60.0 : -12.0});
        r.dire(msg::Reglage{MELODIE, 0, id::pas_note, i % 2 == 0 ? 30.0 : 69.0});
        if (i % 500 == 0) r.moteur->ronde();
    }
    r.dire(msg::Scene{0});
    r.dire(msg::Transport{1, 0});
    const std::uint64_t depart = r.trames();
    r.rendre(11);
    VERIFIER_TEXTE(notes(r, depart), "0 +69");
    // Le volume, une fois glissé (10 ms) : −12 dB, et la vélocité 100 au plus en moins.
    VERIFIER_PROCHE(banc::niveaux({r.g.end() - 4096, r.g.end()}).crete_db, -13, 1.5);
    // La carte ouverte, un flot plus grand que la file du séquenceur : tout passe, dans l'ordre.
    msg::Reglages flot{MELODIE, {}};
    for (int i = 0; i < 60000; i++) flot.valeurs.push_back({static_cast<std::uint16_t>(i % 64), id::pas_note, static_cast<double>(40 + i / 1000)});
    r.dire(flot);
    r.rendre(60);
    r.dire(msg::Transport{1, 0});
    const std::uint64_t apres = r.trames();
    r.rendre(2);
    VERIFIER(notes(r, apres).find("0 +99") != std::string::npos);
}

ESSAI(brancher_importer_ecoute_la_ds_telle_quelle) {
    // Un .sds seul, comme l'écoute d'Importer : la console mène, le séquenceur Atelier se tait. Puis le projet
    // ouvert revient, et c'est lui qui mène.
    Regie r(48000, 512);
    une_melodie(r, 1);
    r.dire(msg::DsProjet{{octets_de(DEMO)}});
    r.dire(msg::Transport{1, 0});
    const std::size_t vus = r.espion->nombre;
    r.rendre(150);
    VERIFIER(banc::niveaux(r.g).crete_db > -20);
    VERIFIER(r.espion->nombre == vus);
    const ds::Place p = r.moteur->console().demander([](ds::ConsoleDS& c) { return c.place(); });
    VERIFIER(p.lecture && p.pas > 8 && p.tempo == 124);
    r.dire(msg::Transport{0, 0});
    une_melodie(r, 1);
    r.dire(msg::Transport{1, 0});
    r.rendre(40);
    VERIFIER(r.moteur->place().lecture && r.moteur->place().tempo == 120);
    VERIFIER(!r.moteur->console().demander([](ds::ConsoleDS& c) { return c.lit(); }));
}

// La démo, menée par le séquenceur Atelier, à comparer à build/ecoute/demo.wav (la console seule) ; et des
// notes qui glissent, en Poly, à côté des mêmes sans glisser.
ECOUTE(brancher_la_demo_et_un_glisse) {
    auto garder = [](Regie& r, std::size_t depuis, const std::string& nom) {
        const auto d = static_cast<std::ptrdiff_t>(depuis);
        banc::Son s;
        s.g.assign(r.g.begin() + d, r.g.end());
        s.d.assign(r.d.begin() + d, r.d.end());
        VERIFIER(banc::ecouter("brancher", nom, s));
    };
    {
        Regie r;
        const std::vector<std::uint8_t> sds = octets_de(DEMO);
        r.dire(msg::ProjetDebut{});
        dire_le_projet(sds, [&r](const auto& x) { r.dire(x); });
        r.dire(msg::ProjetFin{});
        r.dire(msg::Transport{1, 0});
        r.rendre(1500);
        garder(r, 0, "demo_menee_par_l_atelier");
    }
    for (int glisse : {0, 1}) {
        Regie r;
        une_melodie(r, 1);
        r.dire(msg::Reglage{MELODIE, 0, id::melange_glisse, 60});
        for (std::uint16_t i = 0; i < 16; i += 2) r.dire(msg::Reglage{MELODIE, static_cast<std::uint16_t>(i + 1), id::pas_glisse, static_cast<double>(glisse)});
        const std::size_t debut = r.g.size();
        r.dire(msg::Transport{1, 0});
        r.rendre(380);
        garder(r, debut, glisse != 0 ? "poly_deux_par_deux_liees" : "poly_detachees");
    }
}
