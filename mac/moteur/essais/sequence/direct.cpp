// TakoTakt Atelier : ce qui arrive du dehors. Les notes d'un clavier à l'échantillon, leur place pour la capture,
// l'horloge reçue tenue cinq minutes, l'horloge envoyée. Tout est simulé : ni port, ni carte, ni attente.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <memory>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "materiel/ancre.h"
#include "noyau/outils.h"
#include "sequence/conducteur.h"
#include "sequence/outils_sequence.h"
#include "sequence/suiveur.h"

using namespace atelier;
using namespace atelier::essais;
using seq::Recu;

namespace {

constexpr int MELODIE = 3;
constexpr double DEBUT = 1000;      // l'heure du Mac à la trame 0

// Une carte simulée devant un conducteur : l'heure avance avec les blocs. Ce que l'essai envoie part quand son
// heure d'arrivée est venue, comme d'un vrai port.
struct Scene {
    double fs;
    std::uint32_t bloc, retard;
    seq::Conducteur c;
    std::vector<Evenement> place = std::vector<Evenement>(4096);
    std::vector<std::pair<std::uint64_t, Evenement>> vus;
    struct Arrivee {
        double quand = 0;       // à partir de là, le moteur peut le savoir
        Recu r;
    };
    std::vector<Arrivee> arrivees;
    std::size_t suivante = 0;
    std::uint64_t trame = 0;
    std::vector<seq::NoteDite> dites;
    std::vector<materiel::MessageMidi> partis;
    double par_top = materiel::secondes_par_top();

    explicit Scene(double frequence = 48000, std::uint32_t b = 512, std::uint32_t d = 600) : fs(frequence), bloc(b), retard(d) {
        c.frequence(fs);
        c.direct().repartir(fs, retard);
    }
    double heure(double t) const { return DEBUT + t / fs; }
    std::uint64_t tops(double s) const { return static_cast<std::uint64_t>(s / par_top + 0.5); }
    // La trame qu'on entend à cette seconde.
    double entendue(double s) const { return (s - DEBUT) * fs - retard; }

    void arrive(double s, Recu r, double apres = 0) {
        r.heure = tops(s);
        arrivees.push_back({s + apres, r});
    }
    void note(double s, std::uint8_t n, std::uint8_t v, std::uint8_t tranche = MELODIE) { arrive(s, {0, Recu::Quoi::note, tranche, n, v, 0}); }
    void regler(std::uint8_t t, std::uint16_t rang, std::uint16_t id, double v) {
        c.envoyer({.quoi = seq::Commande::Quoi::regler, .tranche = t, .rang = rang, .id = id, .valeur = v});
    }
    void lire(int mesure = 0) { c.envoyer({.quoi = seq::Commande::Quoi::lire, .rang = static_cast<std::uint16_t>(mesure)}); }
    void arreter() { c.envoyer({.quoi = seq::Commande::Quoi::arreter}); }
    // Un morceau de trois mesures : une scène de deux, une d'une.
    void lire_deroule(int scene = 0) {
        regler(255, 0, reg::id::morceau_nb_scenes, 2);
        regler(255, 0, reg::id::scene_cycle, 2);
        regler(255, 1, reg::id::scene_cycle, 1);
        c.envoyer({.quoi = seq::Commande::Quoi::lire_deroule, .rang = static_cast<std::uint16_t>(scene)});
    }
    // Une note par pas à la Mélodie : la note 40 + le pas.
    void gamme() {
        regler(MELODIE, 0, reg::id::motif_sens, 5);
        regler(MELODIE, 0, reg::id::motif_suit, 0);
        for (std::uint16_t k = 0; k < 16; k++) {
            regler(MELODIE, k, reg::id::pas_actif, 1);
            regler(MELODIE, k, reg::id::pas_note, 40 + k);
        }
    }

    void jusqu_a(double s) {
        std::stable_sort(arrivees.begin() + static_cast<std::ptrdiff_t>(suivante), arrivees.end(),
                         [](const Arrivee& a, const Arrivee& b) { return a.quand < b.quand; });
        while (heure(static_cast<double>(trame)) < s) {
            const double ici = heure(static_cast<double>(trame));
            for (; suivante < arrivees.size() && arrivees[suivante].quand <= ici; suivante++) VERIFIER(c.direct().recevoir(arrivees[suivante].r));
            c.direct().bloc(tops(ici), trame, bloc);
            for (std::uint32_t i = 0; i < bloc; i += TOUR) {
                Contexte ctx;
                ctx.trame = trame;
                FileEvenements f{place.data(), 4096, 0, 0};
                c.voir_les_ordres();
                c.faire_les_ordres();
                c.tour(ctx, f);
                for (std::uint32_t k = 0; k < f.nombre; k++) {
                    VERIFIER(place[k].quand < TOUR && (k == 0 || place[k - 1].quand <= place[k].quand));
                    vus.emplace_back(trame + place[k].quand, place[k]);
                }
                trame += TOUR;
            }
            seq::NoteDite n;
            while (c.direct().relever(n)) dites.push_back(n);
            materiel::MessageMidi m;
            while (c.direct().relever(m)) partis.push_back(m);
        }
    }
    // Les départs de notes de la gamme, à cette trame ou après.
    std::vector<std::pair<std::uint64_t, int>> departs(std::uint64_t de = 0) const {
        std::vector<std::pair<std::uint64_t, int>> v;
        for (const auto& [t, e] : vus)
            if (t >= de && e.sorte == Fait::NoteJouee && e.tranche == MELODIE) v.emplace_back(t, e.note - 40);
        return v;
    }
};

const Recu HORLOGE{0, Recu::Quoi::horloge, 0, 0, 0, 0}, DEPART{0, Recu::Quoi::depart, 0, 0, 0, 0}, ARRET{0, Recu::Quoi::arret, 0, 0, 0, 0},
    REPRISE{0, Recu::Quoi::reprise, 0, 0, 0, 0};

}  // namespace

// ---- La promesse : une suite de messages datés est jouée à l'échantillon près.

ESSAI(direct_des_notes_datees_se_jouent_a_l_echantillon) {
    for (const auto& [fs, bloc] : {std::pair{48000.0, 512u}, {44100.0, 64u}, {96000.0, 1024u}, {48000.0, 128u}}) {
        Scene s(fs, bloc);
        s.gamme();
        s.lire();       // le séquenceur joue en même temps : il ne dérange rien
        Hasard h(bloc);
        std::vector<std::pair<std::int64_t, int>> attendues;
        double quand = DEBUT + 0.05;
        for (int i = 0; i < 400; i++) {
            quand += 0.0004 + 0.02 * h.unite();
            const int n = 100 + i % 20;
            s.note(quand, static_cast<std::uint8_t>(n), static_cast<std::uint8_t>(i % 2 == 0 ? 100 : 0), 1);
            // Un bloc et une milliseconde après l'heure du message, à la trame entière d'avant.
            const double juste = (static_cast<double>(s.tops(quand)) * s.par_top - DEBUT) * fs + bloc + 0.001 * fs;
            attendues.emplace_back(static_cast<std::int64_t>(std::floor(juste)), n);
        }
        s.jusqu_a(quand + 0.1);
        std::size_t i = 0;
        std::int64_t pire = 0;
        for (const auto& [t, e] : s.vus) {
            if (e.tranche != 1) continue;
            if (i >= attendues.size()) break;
            pire = std::max(pire, std::abs(static_cast<std::int64_t>(t) - attendues[i].first));
            VERIFIER(e.note == attendues[i].second && e.sorte == (i % 2 == 0 ? Fait::NoteJouee : Fait::NoteRelachee));
            i++;
        }
        VERIFIER(i == attendues.size() && s.c.direct().tardives() == 0);
        // L'heure voyage en tops entiers (42 ns) et l'ancre l'ajuste : une date au bord d'une trame peut pencher.
        if (au_banc) std::printf("  %.0f Hz, blocs de %u : %zu notes, %lld échantillon(s) d'écart au pire\n", fs, bloc, i, static_cast<long long>(pire));
        VERIFIER(pire <= 1);
    }
}
SEQUENCE_AU_BANC(direct_des_notes_datees_se_jouent_a_l_echantillon)

ESSAI(direct_le_sequenceur_n_y_change_rien) {
    // Des notes au clavier par-dessus : le séquenceur joue exactement ce qu'il jouait seul.
    Scene seul, avec;
    for (Scene* s : {&seul, &avec}) {
        s->gamme();
        s->lire();
    }
    for (int i = 0; i < 300; i++) avec.note(DEBUT + 0.01 + i * 0.0113, static_cast<std::uint8_t>(20 + i % 50), static_cast<std::uint8_t>(i % 2 == 0 ? 90 : 0), 0);
    seul.jusqu_a(DEBUT + 4);
    avec.jusqu_a(DEBUT + 4);
    VERIFIER(seul.departs().size() > 25 && seul.departs() == avec.departs());
    VERIFIER(avec.vus.size() == seul.vus.size() + 300);
}

ESSAI(direct_une_note_tardive_se_joue_tout_de_suite) {
    Scene s;
    s.arrive(DEBUT + 0.5, {0, Recu::Quoi::note, MELODIE, 60, 100, 0}, 0.2);      // le Mac l'a retenue 200 ms
    s.jusqu_a(DEBUT + 1);
    VERIFIER(s.vus.size() == 1 && s.c.direct().tardives() == 1);
    VERIFIER(s.vus.at(0).first >= 33600 && s.vus.at(0).first < 33600 + 512);
}

ESSAI(direct_une_heure_folle_n_attend_pas) {
    Scene s;
    s.arrivees.push_back({DEBUT + 0.5, {s.tops(DEBUT + 5000), Recu::Quoi::note, MELODIE, 60, 100, 0}});
    s.arrivees.push_back({DEBUT + 0.6, {0, Recu::Quoi::note, MELODIE, 60, 0, 0}});       // sans heure : tout de suite
    s.jusqu_a(DEBUT + 1);
    VERIFIER(s.vus.size() == 2 && s.vus.at(0).first < 24000 + 512 && s.vus.at(1).first < 28800 + 512);
}

ESSAI(direct_un_fut_coupe_se_tait_a_la_main) {
    Scene s;
    s.regler(4, 2, reg::id::fut_jeu_muet, 1);
    for (std::uint8_t f = 0; f < 4; f++) s.arrive(DEBUT + 0.1 + 0.01 * f, {0, Recu::Quoi::frappe, 4, f, 100, 0});
    s.jusqu_a(DEBUT + 0.3);
    VERIFIER(s.vus.size() == 3);
    for (const auto& v : s.vus) VERIFIER(v.second.sorte == Fait::Frappe && v.second.rang != 2);
}

// ---- La capture : chaque note, à la place qu'on entendait en la jouant.

ESSAI(direct_la_place_d_une_note_est_celle_qu_on_entend) {
    for (const std::uint32_t retard : {600u, 9600u}) {       // une carte ordinaire ; un casque sans fil, 200 ms
        Scene s(48000, 512, retard);
        s.lire();
        const double pas = 60.0 / 120 / 4;
        // La lecture part à la trame 0, on l'entend « retard » plus tard ; on joue sur chaque pas qu'on entend.
        const double premier = s.heure(retard);
        for (int k = 0; k < 40; k++) s.note(premier + k * pas + 1e-6, 60, 100);
        s.jusqu_a(premier + 41 * pas);
        VERIFIER(s.dites.size() == 40);
        double pire = 0;
        for (std::size_t k = 0; k < s.dites.size(); k++) {
            VERIFIER(s.dites[k].lecture && s.dites[k].midi && s.dites[k].tranche == MELODIE);
            pire = std::max(pire, std::fabs(s.dites[k].pas - static_cast<double>(k)));
        }
        if (au_banc) std::printf("  retard de %u trames : la place à %.5f pas près\n", retard, pire);
        VERIFIER(pire < 0.001);
    }
    // Le premier temps, joué 15 ms avant de s'entendre : il est dans la lecture, au début.
    Scene s;
    s.jusqu_a(DEBUT + 0.1);
    s.lire();
    const double premier = s.heure(static_cast<double>(s.trame) + s.retard);
    s.note(premier - 0.010, 60, 100);
    s.jusqu_a(DEBUT + 1);
    VERIFIER(s.dites.size() == 1 && s.dites.at(0).lecture && s.dites.at(0).pas == 0);
    // À l'arrêt, elle n'a pas de place.
    s.arreter();
    s.jusqu_a(DEBUT + 1.1);
    s.note(DEBUT + 1.2, 60, 100);
    s.jusqu_a(DEBUT + 1.3);
    VERIFIER(s.dites.size() == 2 && !s.dites.at(1).lecture);
}
SEQUENCE_AU_BANC(direct_la_place_d_une_note_est_celle_qu_on_entend)

ESSAI(direct_pendant_le_decompte) {
    Scene s;
    s.regler(255, 0, reg::id::morceau_envoi_horloge, 1);
    s.c.direct().envoyer(true);
    s.jusqu_a(DEBUT + 0.1);
    s.partis.clear();
    s.c.envoyer({.quoi = seq::Commande::Quoi::metronome, .pas = 1, .rang = 0, .valeur = 1});
    s.lire(2);
    // Une mesure à 120 : le premier temps s'entend deux secondes plus tard. Une double croche dure 0,125 s.
    const double premier = s.heure(static_cast<double>(s.trame) + s.retard) + 2;
    s.note(premier - 1, 60, 100);          // elle ne fait que s'échauffer
    s.note(premier - 0.1, 61, 100);        // moins d'un pas avant : elle est du départ
    s.note(premier + 0.25, 62, 100);
    s.jusqu_a(premier + 1);
    VERIFIER(s.dites.size() == 3 && !s.dites.at(0).lecture && s.dites.at(0).pas == 32);
    VERIFIER(s.dites.at(1).lecture && s.dites.at(1).pas == 32);
    VERIFIER(s.dites.at(2).lecture);
    VERIFIER_PROCHE(s.dites.at(2).pas, 34, 0.001);
    // L'autre machine ne part qu'au premier temps.
    VERIFIER(s.partis.size() > 40 && s.partis.at(0).octets[0] == 0xF2 && s.partis.at(1).octets[0] == 0xFB && s.partis.at(2).octets[0] == 0xF8);
    VERIFIER_PROCHE(static_cast<double>(s.partis.at(1).heure) * s.par_top, premier, 0.0001);
    // Arrêté pendant qu'il compte : rien n'est parti.
    s.arreter();
    s.jusqu_a(premier + 1.1);
    s.partis.clear();
    s.lire();
    s.jusqu_a(premier + 2);
    s.arreter();
    s.jusqu_a(premier + 4);
    VERIFIER(s.partis.empty());
}

// ---- L'horloge reçue.

namespace {

// Ce que donne une horloge à ce tempo, arrivée après « trajet » (en secondes), dont l'heure tremble d'autant.
struct Mesure {
    double ecart_ms = 0;        // la note la plus loin de son impulsion, à l'oreille, passé le départ
    double fenetre = 0;         // le tempo joué sur quatre temps, au pire
    double affiche = 0;         // le tempo dit à l'app, au pire
    double moyen = 0;           // le tempo de toute la durée
    std::size_t notes = 0;
};

Mesure suivre(double tempo, double minutes, const std::function<double(int)>& tremble, std::uint32_t retard = 600) {
    Scene s(48000, 512, retard);
    s.gamme();
    s.regler(255, 0, reg::id::morceau_horloge, 1);
    s.regler(255, 0, reg::id::morceau_tempo, 90);        // celui du morceau ne compte plus
    const double periode = 60 / (tempo * 24), t0 = DEBUT + 0.5;
    const int n = static_cast<int>(minutes * 60 / periode);
    s.arrive(t0 - 0.001, DEPART);
    for (int i = 0; i < n; i++) {
        const double de_trop = tremble(i);
        s.arrive(t0 + i * periode + de_trop, HORLOGE);
    }
    Mesure m;
    for (double t = t0 + 4; t < t0 + n * periode; t += 0.25) {
        s.jusqu_a(t);
        m.affiche = std::max(m.affiche, std::fabs(s.c.place().tempo - tempo));
    }
    const auto notes = s.departs();
    // La note k devait s'entendre avec l'impulsion 6 k. Le tremblement a une moyenne : elle ne compte pas.
    double somme = 0;
    std::vector<double> ecarts;
    for (std::size_t k = 0; k < notes.size(); k++) {
        VERIFIER(notes[k].second == static_cast<int>(k % 16));
        const double e = s.heure(static_cast<double>(notes[k].first) + retard) - (t0 + static_cast<double>(k) * 6 * periode);
        if (k < 16) continue;
        ecarts.push_back(e);
        somme += e;
    }
    const double moyenne = somme / static_cast<double>(std::max<std::size_t>(ecarts.size(), 1));
    for (double e : ecarts) m.ecart_ms = std::max(m.ecart_ms, 1000 * std::fabs(e - moyenne));
    for (std::size_t k = 32; k + 16 < notes.size(); k++) {
        const double duree = static_cast<double>(notes[k + 16].first - notes[k].first) / 48000;
        m.fenetre = std::max(m.fenetre, std::fabs(4 * 60 / duree - tempo));
    }
    m.notes = notes.size();
    if (notes.size() > 100)
        m.moyen = static_cast<double>(notes.size() - 1 - 32) / 4 * 60 / (static_cast<double>(notes.back().first - notes[32].first) / 48000);
    return m;
}

void dire(const char* quoi, double tempo, const Mesure& m) {
    if (au_banc) std::printf("  %-34s %.1f BPM : %.4f en moyenne, %.3f au pire sur quatre temps, %.3f affiché ; %.2f ms au pire (%zu notes)\n", quoi, tempo, m.moyen,
                m.fenetre, m.affiche, m.ecart_ms, m.notes);
}

}  // namespace

// La promesse : le tempo à 0,1 BPM près, cinq minutes durant.
ESSAI(direct_l_horloge_recue_tient_cinq_minutes) {
    for (const double tempo : {124.0, 87.3, 174.0}) {
        Hasard h(static_cast<std::uint64_t>(tempo));
        const Mesure juste = suivre(tempo, 5, [](int) { return 0.0; });
        dire("horloge exacte", tempo, juste);
        VERIFIER(std::fabs(juste.moyen - tempo) < 0.001 && juste.fenetre < 0.01 && juste.ecart_ms < 0.25);     // le reste du rattrapage du départ
        // Un câble USB : une milliseconde de tremblement.
        const Mesure usb = suivre(tempo, 5, [&h](int) { return 0.001 * h.unite(); });
        dire("tremble d'une milliseconde", tempo, usb);
        VERIFIER(std::fabs(usb.moyen - tempo) < 0.01 && usb.fenetre < 0.1 && usb.affiche < 0.1 && usb.ecart_ms < 1);
        VERIFIER(usb.notes >= static_cast<std::size_t>(tempo * 4 * 5) - 2);
    }
}
SEQUENCE_AU_BANC(direct_l_horloge_recue_tient_cinq_minutes)

// Un Wi-Fi : l'heure tremble de trois millisecondes, et des paquets restent en route puis arrivent ensemble.
ESSAI(direct_l_horloge_d_un_wifi) {
    Hasard h(11);
    double retenu = 0;
    const double periode = 60 / (124.0 * 24);
    const Mesure m = suivre(124, 5, [&](int i) {
        // Une hésitation de 150 ms toutes les vingt secondes : ce qui devait arriver pendant arrive à la fin.
        if (i > 200 && i % 1000 == 0) retenu = 0.150;
        const double r = std::max(retenu, 0.0);
        retenu -= periode;
        return r + 0.003 * h.unite();
    });
    dire("tremble de 3 ms, et hésite", 124, m);
    VERIFIER(std::fabs(m.moyen - 124) < 0.01 && m.fenetre < 0.1 && m.affiche < 0.1 && m.ecart_ms < 2);
}
SEQUENCE_AU_BANC(direct_l_horloge_d_un_wifi)

// Le tempo change chez l'autre : on le rejoint, sans perdre ni répéter un pas.
ESSAI(direct_le_tempo_change_en_route) {
    Scene s;
    s.gamme();
    s.regler(255, 0, reg::id::morceau_horloge, 1);
    const double t0 = DEBUT + 0.5;
    double t = t0;
    std::vector<double> impulsions;
    Hasard h(5);
    s.arrive(t0 - 0.001, DEPART);
    for (int i = 0; i < 24 * 64; i++) {
        impulsions.push_back(t);
        s.arrive(t + 0.001 * h.unite(), HORLOGE);
        t += 60 / ((i < 24 * 24 ? 120.0 : 131.0) * 24);
    }
    s.jusqu_a(t);
    const auto notes = s.departs();
    double pendant = 0, apres = 0;
    for (std::size_t k = 0; k < notes.size(); k++) {
        VERIFIER(notes[k].second == static_cast<int>(k % 16));
        if (6 * k >= impulsions.size()) break;
        const double e = 1000 * std::fabs(s.heure(static_cast<double>(notes[k].first) + s.retard) - impulsions[6 * k]);
        if (k >= 16 && k < 24 * 4 + 16) pendant = std::max(pendant, e);
        if (k >= 24 * 4 + 16) apres = std::max(apres, e);
    }
    if (au_banc) std::printf("  de 120 à 131 BPM d'un coup : %.1f ms au pire, %.1f ms quatre temps plus tard ; affiché %.2f\n", pendant, apres, s.c.place().tempo);
    VERIFIER(notes.size() >= 4 * 63 && pendant < 60 && apres < 3);
    VERIFIER_PROCHE(s.c.place().tempo, 131, 0.1);
}
SEQUENCE_AU_BANC(direct_le_tempo_change_en_route)

// Le départ, l'arrêt, la reprise, la place : le morceau est où l'autre machine le veut.
ESSAI(direct_l_horloge_part_s_arrete_et_reprend) {
    Scene s;
    s.gamme();
    s.regler(255, 0, reg::id::morceau_horloge, 1);
    const double periode = 60 / (120.0 * 24), t0 = DEBUT + 1;
    // Elle bat avant de partir, et ne s'arrête jamais de battre.
    for (int i = -40; i < 1200; i++) s.arrive(t0 + i * periode, HORLOGE);
    const auto a = [&](double impulsion) { return t0 + (impulsion - 0.5) * periode; };       // juste avant elle
    s.arrive(a(0), DEPART);
    s.arrive(a(100), ARRET);
    s.arrive(a(200), REPRISE);
    s.arrive(a(290), ARRET);           // deux impulsions avant la mesure : ce qui s'entend avec elle est déjà parti
    Recu place = REPRISE;
    place.quoi = Recu::Quoi::place;
    place.place = 40;                   // le pas 40 : la mesure 3, au milieu
    s.arrive(a(300), place);
    s.arrive(a(400), REPRISE);
    s.arrive(a(500), DEPART);           // déjà en lecture : repart du début
    s.jusqu_a(a(0) - 0.05);
    VERIFIER(s.vus.empty() && s.c.direct().horloge() == seq::Horloge::recue);
    VERIFIER_PROCHE(s.c.place().tempo, 120, 0.05);
    s.jusqu_a(a(150));
    VERIFIER(!s.c.place().lecture);
    // Les impulsions 0 à 99 : les pas 0 à 16.
    auto n = s.departs();
    VERIFIER(n.size() == 17 && n.front().second == 0);
    // La première note vient au plus tôt : un bloc et une milliseconde après l'impulsion, puis la sortie.
    const double premiere = 1000 * (s.heure(static_cast<double>(n.at(0).first) + s.retard) - t0);
    if (au_banc) std::printf("  au départ, la première note s'entend %.1f ms après l'impulsion", premiere);
    VERIFIER(premiere < 1000 * (512 + 48 + 600) / 48000.0 + 0.1);
    const double quatrieme = 1000 * (s.heure(static_cast<double>(n.at(4).first) + s.retard) - (t0 + 24 * periode));
    if (au_banc) std::printf(", celle du temps suivant %.1f ms\n", quatrieme);
    VERIFIER(std::fabs(quatrieme) < 3);

    std::uint64_t ici = s.trame;
    s.jusqu_a(a(299));
    // Reprise à l'impulsion 100, jusqu'à la 189 : les pas 17 à 31.
    n = s.departs(ici);
    VERIFIER(n.size() == 15 && n.front().second == 1 && n.back().second == 15);
    ici = s.trame;
    s.jusqu_a(a(499));
    n = s.departs(ici);
    VERIFIER(!n.empty() && n.front().second == 40 % 16);
    VERIFIER(n.size() == 17);           // les impulsions 240 à 339 : les pas 40 à 56
    ici = s.trame;
    s.jusqu_a(a(700));
    n = s.departs(ici + 2 * 512);
    VERIFIER(!n.empty() && n.front().second == 0);
    VERIFIER(s.c.direct().horloge() == seq::Horloge::suivie);

    // Le câble s'arrache : une seconde plus tard, plus rien ne joue.
    s.arrivees.resize(s.suivante);
    s.jusqu_a(a(700) + 1.2);
    VERIFIER(!s.c.place().lecture && s.c.direct().horloge() == seq::Horloge::aucune);
}
SEQUENCE_AU_BANC(direct_l_horloge_part_s_arrete_et_reprend)

// EXT sans horloge : la touche de lecture joue quand même, au tempo du morceau ; une horloge qui arrive le prend.
ESSAI(direct_ext_sans_horloge_joue_au_tempo_du_morceau) {
    Scene s;
    s.gamme();
    s.regler(255, 0, reg::id::morceau_horloge, 1);
    s.lire();
    s.jusqu_a(DEBUT + 4);
    auto n = s.departs();
    VERIFIER(n.size() == 32 && n.at(8).first == 48000u);
    VERIFIER(s.c.direct().horloge() == seq::Horloge::aucune);
    for (int i = 0; i < 24 * 20; i++) s.arrive(DEBUT + 4.013 + i * 60 / (126.0 * 24), HORLOGE);
    s.jusqu_a(DEBUT + 12);
    VERIFIER(s.c.direct().horloge() == seq::Horloge::suivie && s.c.place().lecture);
    n = s.departs();
    for (std::size_t k = 0; k < n.size(); k++) VERIFIER(n[k].second == static_cast<int>(k % 16));
    VERIFIER_PROCHE(static_cast<double>(n.at(80).first - n.at(64).first), 48000 * 4 * 60 / 126.0, 5);
    // Et en INT, elle ne fait plus rien.
    s.regler(255, 0, reg::id::morceau_horloge, 0);
    s.jusqu_a(DEBUT + 12.1);
    VERIFIER(s.c.place().tempo == 120 && s.c.place().lecture && s.c.direct().horloge() == seq::Horloge::aucune);
}

// ---- L'horloge envoyée.

ESSAI(direct_l_horloge_envoyee_est_celle_qu_on_entend) {
    Scene s;
    s.regler(255, 0, reg::id::morceau_tempo, 124);
    s.regler(255, 0, reg::id::morceau_envoi_horloge, 1);
    s.lire();
    s.jusqu_a(DEBUT + 0.5);
    VERIFIER(s.partis.empty());         // aucune sortie choisie
    s.arreter();
    s.jusqu_a(DEBUT + 1);
    s.c.direct().envoyer(true);
    s.lire();
    const double t0 = s.heure(static_cast<double>(s.trame) + s.retard);
    s.jusqu_a(DEBUT + 61);
    s.arreter();
    s.jusqu_a(DEBUT + 62);
    VERIFIER(s.partis.size() > 2900 && s.partis.front().octets[0] == 0xFA && s.partis.back().octets[0] == 0xFC);
    double pire = 0;
    for (std::size_t i = 0; i < s.partis.size(); i++) {
        const double t = static_cast<double>(s.partis[i].heure) * s.par_top;
        VERIFIER(i == 0 || s.partis[i].heure >= s.partis[i - 1].heure);
        if (i == 0) VERIFIER_PROCHE(t, t0, 1e-6);
        if (s.partis[i].octets[0] == 0xF8) pire = std::max(pire, std::fabs(t - (t0 + static_cast<double>(i - 1) * 60 / (124.0 * 24))));
    }
    if (au_banc) std::printf("  %zu messages en une minute, %.4f ms d'écart au pire\n", s.partis.size(), 1000 * pire);
    VERIFIER(pire < 0.00005);

    // D'ailleurs que du début : la place, puis la reprise.
    s.partis.clear();
    s.lire(3);
    s.jusqu_a(DEBUT + 62.5);
    VERIFIER(s.partis.size() > 10 && s.partis.at(0).octets[0] == 0xF2 && s.partis.at(0).octets[1] == 48 && s.partis.at(0).nombre == 3);
    VERIFIER(s.partis.at(1).octets[0] == 0xFB && s.partis.at(2).octets[0] == 0xF8);
    // Suivre une autre horloge n'en renvoie aucune.
    s.regler(255, 0, reg::id::morceau_horloge, 1);
    s.jusqu_a(DEBUT + 62.6);
    s.partis.clear();
    s.jusqu_a(DEBUT + 64);
    VERIFIER(s.partis.empty());
}
SEQUENCE_AU_BANC(direct_l_horloge_envoyee_est_celle_qu_on_entend)

// ---- Le déroulé, avec une horloge.

ESSAI(deroule_suit_l_horloge_recue_et_finit_sans_elle) {
    // L'horloge bat à 126 BPM, le morceau est à 120. Lu depuis l'app, le déroulé joue à celui de l'horloge, finit de
    // lui-même au bout de ses trois mesures, et ne repart pas, bien qu'elle batte encore.
    Scene s;
    s.gamme();
    s.regler(255, 0, reg::id::morceau_horloge, 1);
    for (int i = 0; i < 24 * 42; i++) s.arrive(DEBUT + 0.013 + i * 60 / (126.0 * 24), HORLOGE);
    s.arrive(DEBUT + 12.0131, DEPART);
    s.arrive(DEBUT + 17, ARRET);
    s.jusqu_a(DEBUT + 1);
    s.lire_deroule();
    const std::uint64_t depart = s.trame;
    s.jusqu_a(DEBUT + 2);
    VERIFIER(s.c.direct().horloge() == seq::Horloge::suivie && s.c.place().deroule.lecture && std::fabs(s.c.place().tempo - 126) < 0.1);
    s.jusqu_a(DEBUT + 11);
    const auto n = s.departs(depart);
    VERIFIER(n.size() == 48);
    for (std::size_t k = 0; k < n.size(); k++) VERIFIER(n[k].second == static_cast<int>(k % 16));
    std::uint64_t arret = 0;
    for (const auto& [t, e] : s.vus)
        if (e.sorte == Fait::Arret) arret = t;
    // Trois mesures à 126 BPM ; en partant, il rejoint l'horloge, à une impulsion près au plus.
    VERIFIER_PROCHE(static_cast<double>(arret - depart) / 48000, 3 * 240 / 126.0, 60 / (126.0 * 24));
    VERIFIER(!s.c.place().lecture && s.c.place().deroule.fini && s.c.direct().horloge() == seq::Horloge::recue);
    // Un départ de l'autre machine lit la boucle, comme avant ; son arrêt l'arrête.
    s.jusqu_a(DEBUT + 16);
    VERIFIER(s.c.place().lecture && !s.c.place().deroule.lecture && s.c.direct().horloge() == seq::Horloge::suivie);
    s.jusqu_a(DEBUT + 18);
    VERIFIER(!s.c.place().lecture);
}

ESSAI(deroule_un_arret_du_dehors_l_arrete) {
    Scene s;
    s.gamme();
    s.regler(255, 0, reg::id::morceau_horloge, 1);
    for (int i = 0; i < 24 * 20; i++) s.arrive(DEBUT + 0.013 + i * 60 / (120.0 * 24), HORLOGE);
    s.arrive(DEBUT + 3.5, ARRET);
    s.jusqu_a(DEBUT + 1);
    s.lire_deroule();
    s.jusqu_a(DEBUT + 5);
    const seq::Deroule d = s.c.place().deroule;
    VERIFIER(!s.c.place().lecture && !d.lecture && !d.fini && d.scene == 0 && d.pas > 16 && d.pas < 24);
}

ESSAI(deroule_l_horloge_envoyee_s_arrete_avec_lui) {
    // Ses 288 impulsions, puis l'arrêt : celle de la fin ferait jouer à l'autre machine la mesure d'après.
    Scene s;
    s.regler(255, 0, reg::id::morceau_tempo, 124);
    s.regler(255, 0, reg::id::morceau_envoi_horloge, 1);
    s.c.direct().envoyer(true);
    s.jusqu_a(DEBUT + 0.1);
    s.partis.clear();
    s.lire_deroule();
    const double t0 = s.heure(static_cast<double>(s.trame) + s.retard), impulsion = 60 / (124.0 * 24);
    s.jusqu_a(DEBUT + 8);
    VERIFIER(s.partis.size() == 290 && s.partis.front().octets[0] == 0xFA && s.partis.back().octets[0] == 0xFC);
    for (std::size_t i = 1; i < 289; i++) VERIFIER(s.partis.at(i).octets[0] == 0xF8);
    VERIFIER_PROCHE(static_cast<double>(s.partis.at(288).heure) * s.par_top, t0 + 287 * impulsion, 0.0001);
    VERIFIER_PROCHE(static_cast<double>(s.partis.back().heure) * s.par_top, t0 + 288 * impulsion, 0.0015);
    // De la deuxième scène : la place, puis la reprise. Une scène demandée pendant la dernière : elle bat encore.
    s.partis.clear();
    s.lire_deroule(1);
    s.jusqu_a(DEBUT + 9);
    VERIFIER(s.partis.at(0).octets[0] == 0xF2 && s.partis.at(0).octets[1] == 32 && s.partis.at(1).octets[0] == 0xFB);
    s.c.envoyer({.quoi = seq::Commande::Quoi::scene, .rang = 1});
    s.jusqu_a(DEBUT + 14);
    VERIFIER(s.partis.size() == 2 + 2 * 96 + 1 && s.partis.back().octets[0] == 0xFC);
}
