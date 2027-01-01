// TakoTakt Atelier : les bras qui jouent une machine (dehors.h), devant une carte simulée. Ni port, ni attente.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <memory>
#include <set>
#include <string>
#include <utility>
#include <vector>

#include "materiel/ancre.h"
#include "materiel/midi.h"
#include "noyau/outils.h"
#include "sequence/conducteur.h"
#include "sequence/dehors.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

constexpr std::uint8_t BASSE = 1, MELODIE = 3, CANAL = 4;
constexpr double DEBUT = 1000;

// Un conducteur, une carte dont les réveils tremblent, et ce qui part vers la machine et vers la sortie de l'horloge.
struct Banc {
    double fs;
    std::uint32_t bloc, retard;
    seq::Conducteur c;
    std::vector<Evenement> place = std::vector<Evenement>(4096);
    std::vector<Evenement> ici;                 // ce que les voix de l'app entendraient
    std::vector<seq::VersUneMachine> dehors;
    std::vector<materiel::MessageMidi> horloge;
    std::uint64_t trame = 0;
    bool relever = true;
    double par_top = materiel::secondes_par_top();
    Hasard h{7};

    explicit Banc(double frequence = 48000, std::uint32_t b = 512, std::uint32_t d = 600) : fs(frequence), bloc(b), retard(d) {
        c.frequence(fs);
        c.direct().repartir(fs, retard);
        regler(BASSE, 0, reg::id::piste_machine, 1);
        regler(BASSE, 0, reg::id::piste_canal, CANAL + 1);
        regler(BASSE, 0, reg::id::motif_sens, 5);
        regler(BASSE, 0, reg::id::motif_suit, 0);
    }
    void regler(std::uint8_t t, std::uint16_t rang, std::uint16_t id, double v) {
        c.envoyer({.quoi = seq::Commande::Quoi::regler, .tranche = t, .rang = rang, .id = id, .valeur = v});
    }
    void pas(std::uint16_t k, int note, double duree = 1, int velocite = 100, bool glisse = false) {
        regler(BASSE, k, reg::id::pas_actif, 1);
        regler(BASSE, k, reg::id::pas_note, note);
        regler(BASSE, k, reg::id::pas_duree, duree);
        regler(BASSE, k, reg::id::pas_velocite, velocite);
        regler(BASSE, k, reg::id::pas_glisse, glisse ? 1 : 0);
    }
    void lire() { c.envoyer({.quoi = seq::Commande::Quoi::lire}); }
    void arreter() { c.envoyer({.quoi = seq::Commande::Quoi::arreter}); }
    double s(const materiel::MessageMidi& m) const { return static_cast<double>(m.heure) * par_top; }
    void secondes(double combien) {
        const auto fin = trame + static_cast<std::uint64_t>(combien * fs);
        while (trame < fin) {
            const double la = DEBUT + static_cast<double>(trame) / fs + 0.0001 * h.unite();
            c.direct().bloc(static_cast<std::uint64_t>(la / par_top + 0.5), trame, bloc);
            for (std::uint32_t i = 0; i < bloc; i += TOUR) {
                Contexte ctx;
                ctx.trame = trame;
                FileEvenements f{place.data(), 4096, 0, 0};
                c.voir_les_ordres();
                c.faire_les_ordres();
                c.tour(ctx, f);
                for (std::uint32_t k = 0; k < f.nombre; k++)
                    if (place[k].tranche < TRANCHES) ici.push_back(place[k]);
                trame += TOUR;
            }
            if (relever)
                for (seq::VersUneMachine v; c.direct().dehors().relever(v);) dehors.push_back(v);
            for (materiel::MessageMidi m; c.direct().relever(m);) horloge.push_back(m);
        }
    }
    // « +36 » commence, « -36 » finit, à la suite.
    std::string dit(std::size_t de = 0) const {
        std::string t;
        for (std::size_t i = de; i < dehors.size(); i++) {
            const auto& m = dehors[i].message;
            const int etat = m.octets[0] & 0xF0;
            if (etat == 0x90) t += "+" + std::to_string(m.octets[1]) + " ";
            if (etat == 0x80) t += "-" + std::to_string(m.octets[1]) + " ";
            if (etat == 0xB0) t += "cc" + std::to_string(m.octets[1]) + "=" + std::to_string(m.octets[2]) + " ";
        }
        return t;
    }
    // Ce qui sonne encore à la machine. En chemin : rien ne part avant ce qui est déjà parti.
    std::set<int> tiennent() const {
        std::set<int> n;
        double avant = 0;
        for (const auto& v : dehors) {
            const int etat = v.message.octets[0] & 0xF0, note = (v.message.octets[0] & 15) << 8 | v.message.octets[1];
            VERIFIER(s(v.message) >= avant - 1e-9);
            avant = std::max(avant, s(v.message));
            if (etat == 0x90) n.insert(note);
            if (etat == 0x80) n.erase(note);
        }
        return n;
    }
};

}  // namespace

// La promesse : dix minutes, et chaque note avec son impulsion, à une milliseconde près.
ESSAI(dehors_les_notes_et_l_horloge_partent_ensemble) {
    for (const auto& [fs, bloc] : {std::pair{48000.0, 512u}, {44100.0, 128u}}) {
        Banc b(fs, bloc);
        b.regler(255, 0, reg::id::morceau_tempo, 137);
        b.regler(255, 0, reg::id::morceau_envoi_horloge, 1);
        b.c.direct().envoyer(true);
        for (std::uint16_t k = 0; k < 16; k++) b.pas(k, 30 + k);
        b.lire();
        b.secondes(600);
        b.arreter();
        b.secondes(0.2);
        std::vector<double> impulsions;
        for (const auto& m : b.horloge)
            if (m.octets[0] == 0xF8) impulsions.push_back(b.s(m));
        std::size_t k = 0;
        double pire = 0, pire_fin = 0;
        for (const auto& v : b.dehors) {
            VERIFIER(v.tranche == BASSE && (v.message.octets[0] & 15) == CANAL);
            if ((v.message.octets[0] & 0xF0) == 0x90) {
                VERIFIER(v.message.octets[1] == 30 + k % 16 && v.message.octets[2] == 100);
                pire = std::max(pire, std::fabs(b.s(v.message) - impulsions[k++ * 6]));
            } else if (k * 6 < impulsions.size()) {
                pire_fin = std::max(pire_fin, std::fabs(b.s(v.message) - impulsions[k * 6]));
            }
        }
        if (au_banc) std::printf("  %zu notes en dix minutes à %.0f Hz : %.4f ms d'écart au pire, leurs fins %.4f ms\n", k, fs, 1000 * pire, 1000 * pire_fin);
        VERIFIER(k > 5400 && pire < 0.0002 && pire_fin < 0.0011);
        VERIFIER(b.tiennent().empty());
        // Ses voix, ici, n'en savent rien : seules des fins leur arrivent, qui ne font rien.
        for (const Evenement& e : b.ici) VERIFIER(e.tranche != BASSE || e.sorte != Fait::NoteJouee);
    }
}
SEQUENCE_AU_BANC(dehors_les_notes_et_l_horloge_partent_ensemble)

// Un pas qui glisse : sa note part pendant que celle d'avant sonne. Un pas ordinaire : celle d'avant a fini.
ESSAI(dehors_un_glisse_lie_deux_notes) {
    Banc b;
    b.pas(0, 36);
    b.pas(1, 48, 1, 127, true);     // on y arrive en glissant ; et c'est un accent
    b.pas(2, 36);
    b.pas(3, 36);                   // la même, rejouée
    b.pas(4, 36, 1, 100, true);     // la même, liée : elle dure
    b.lire();
    b.secondes(0.9);
    b.arreter();
    b.secondes(0.1);
    VERIFIER_TEXTE(b.dit(), "+36 +48 -36 -48 +36 -36 +36 -36 ");
    VERIFIER(b.dehors.at(0).message.octets[2] == 100 && b.dehors.at(1).message.octets[2] == 127);
    // La liaison dure une demi-milliseconde, l'écart d'avant une note ordinaire une entière.
    VERIFIER_PROCHE(b.s(b.dehors.at(2).message) - b.s(b.dehors.at(1).message), 0.0005, 1e-5);
    VERIFIER_PROCHE(b.s(b.dehors.at(4).message) - b.s(b.dehors.at(3).message), 0.001, 1e-5);
}

// Les roulements et les conditions sont ceux du séquenceur : la machine joue ce que les voix auraient joué.
ESSAI(dehors_la_machine_joue_ce_que_les_voix_auraient_joue) {
    auto jouer = [](bool machine) {
        Banc b;
        b.regler(BASSE, 0, reg::id::piste_machine, machine ? 1 : 0);
        b.regler(BASSE, 0, reg::id::motif_swing, 62);
        b.regler(BASSE, 0, reg::id::motif_humain, 40);
        for (std::uint16_t k = 0; k < 16; k++) b.pas(k, 30 + k, 1 + k % 3, 60 + 4 * k, k % 5 == 2);
        b.regler(BASSE, 3, reg::id::pas_roulement, 4);
        b.regler(BASSE, 3, reg::id::pas_elan, 60);
        b.regler(BASSE, 6, reg::id::pas_condition, 6);
        b.regler(BASSE, 9, reg::id::pas_chance, 50);
        b.regler(BASSE, 12, reg::id::pas_part, 35);
        b.lire();
        b.secondes(20);
        b.arreter();
        b.secondes(0.1);
        std::vector<std::pair<int, int>> v;
        if (machine) {
            VERIFIER(b.tiennent().empty());
            for (const auto& x : b.dehors)
                if ((x.message.octets[0] & 0xF0) == 0x90) v.emplace_back(x.message.octets[1], x.message.octets[2]);
        } else {
            for (const Evenement& e : b.ici)
                if (e.sorte == Fait::NoteJouee) v.emplace_back(e.note, static_cast<int>(std::lround(e.valeur)));
        }
        return v;
    };
    const auto ici = jouer(false), dehors = jouer(true);
    VERIFIER(ici.size() > 150 && ici == dehors);
}

// Elle se tait à l'instant où ce qui la fait jouer se tait, pas à la fin de son pas : coupée, une autre écoutée seule,
// arrêt, un autre morceau, un autre canal, plus une machine.
ESSAI(dehors_rien_ne_reste_tenu) {
    const std::vector<std::pair<const char*, std::function<void(Banc&)>>> cas = {
        {"coupée", [](Banc& b) { b.regler(BASSE, 0, reg::id::tranche_muet, 1); }},
        {"une autre seule", [](Banc& b) { b.regler(MELODIE, 0, reg::id::tranche_solo, 1); }},
        {"l'arrêt", [](Banc& b) { b.arreter(); }},
        {"un autre morceau", [](Banc& b) { b.c.charger(std::make_unique<seq::Morceau>()); }},
        {"un autre canal", [](Banc& b) { b.regler(BASSE, 0, reg::id::piste_canal, 9); }},
        {"ses voix", [](Banc& b) { b.regler(BASSE, 0, reg::id::piste_machine, 0); }},
        {"un kit", [](Banc& b) { b.regler(BASSE, 0, reg::id::piste_sorte, 1); }},
    };
    for (const auto& [nom, faire] : cas) {
        Banc b;
        b.pas(0, 36, 16);           // toute la mesure, sans fin
        b.lire();
        b.secondes(0.5);
        VERIFIER(b.tiennent() == std::set<int>{CANAL << 8 | 36});
        faire(b);
        b.secondes(0.02);
        if (!b.tiennent().empty()) echec(__FILE__, __LINE__, std::string("une note reste tenue : ") + nom);
    }
    // Une scène qui ne la joue pas.
    Banc b;
    b.pas(0, 36, 64);
    b.regler(BASSE, 0, reg::id::motif_longueur, 64);
    b.regler(255, 0, reg::id::morceau_nb_scenes, 2);
    b.regler(255, 1, reg::id::scene_basse, 0);
    b.lire();
    b.secondes(0.5);
    b.c.envoyer({.quoi = seq::Commande::Quoi::scene, .rang = 1});
    b.secondes(2.1);
    VERIFIER_TEXTE(b.dit(), "+36 -36 ");
}

// La file pleine (le fil des ordres ne vient pas) : des notes se perdent, jamais une fin.
ESSAI(dehors_une_file_pleine_ne_perd_pas_de_fin) {
    Banc b;
    for (std::uint16_t k = 0; k < 16; k++) b.pas(k, 30 + k);
    for (std::uint16_t k = 0; k < 16; k++) b.regler(BASSE, k, reg::id::pas_roulement, 8);
    b.relever = false;
    b.lire();
    b.secondes(25);                 // de quoi la remplir deux fois
    b.arreter();
    b.secondes(0.1);
    b.relever = true;
    b.secondes(0.1);
    b.lire();
    b.secondes(1);
    b.arreter();
    b.secondes(0.1);
    VERIFIER(b.dehors.size() > 2048);
    VERIFIER(b.tiennent().empty());
}

// Un kit : la note General MIDI de chaque fût, et sa fin avec elle.
ESSAI(dehors_un_kit_joue_une_boite_a_rythmes) {
    Banc b;
    b.regler(seq::BATTERIE, 0, reg::id::piste_machine, 1);
    b.regler(seq::BATTERIE, 0, reg::id::piste_canal, 10);
    for (std::uint16_t f = 0; f < 8; f++) b.regler(seq::BATTERIE, static_cast<std::uint16_t>(f * 64 + f), reg::id::frappe_actif, 1);
    b.lire();
    b.secondes(1.5);
    b.arreter();
    b.secondes(0.1);
    VERIFIER_TEXTE(b.dit(), "+36 -36 +38 -38 +42 -42 +46 -46 +39 -39 +45 -45 +56 -56 +51 -51 ");
    for (const auto& v : b.dehors) VERIFIER(v.tranche == seq::BATTERIE && (v.message.octets[0] & 15) == 9);
    for (const Evenement& e : b.ici) VERIFIER(e.sorte != Fait::Frappe);
}

// Un rendu hors ligne n'a pas d'heure : rien ne part, et le bras est muet.
ESSAI(dehors_hors_ligne_rien_ne_part) {
    Banc b;
    b.pas(0, 36);
    b.lire();
    Contexte ctx;
    for (int i = 0; i < 400; i++, ctx.trame += TOUR) {
        FileEvenements f{b.place.data(), 4096, 0, 0};
        b.c.voir_les_ordres();
        b.c.faire_les_ordres();
        b.c.tour(ctx, f);
        for (std::uint32_t k = 0; k < f.nombre; k++) VERIFIER(b.place[k].sorte != Fait::NoteJouee || b.place[k].tranche != BASSE);
    }
    seq::VersUneMachine v;
    VERIFIER(!b.c.direct().dehors().relever(v));
}

// Une molette part quand elle tourne, par un pas qui la retient juste avant sa note, et quand il la rend. Un morceau neuf,
// une valeur redite, un contrôle à zéro : rien.
ESSAI(dehors_les_molettes_partent_en_controles) {
    Banc b;
    seq::Dehors& d = b.c.direct().dehors();
    b.pas(0, 36);
    b.pas(4, 40);
    b.c.envoyer({.quoi = seq::Commande::Quoi::verrouiller, .tranche = BASSE, .pas = 4, .rang = 0, .id = reg::id::macro_valeur, .valeur = 100});
    d.molette_du_morceau(BASSE, 0, 50);
    d.molette_du_morceau(BASSE, 1, 20);
    d.morceau_neuf();
    b.secondes(0.1);
    VERIFIER(b.dehors.empty());
    d.molette(BASSE, 1, 100);
    b.secondes(0.1);
    d.molette(BASSE, 1, 100);
    b.secondes(0.1);
    VERIFIER_TEXTE(b.dit(), "cc71=127 ");
    b.dehors.clear();
    b.lire();
    b.secondes(0.9);
    b.arreter();
    b.secondes(0.1);
    VERIFIER_TEXTE(b.dit(), "+36 -36 cc74=127 +40 -40 cc74=64 ");
    for (const auto& v : b.dehors) VERIFIER((v.message.octets[0] & 15) == CANAL);
    b.dehors.clear();
    b.regler(BASSE, 0, reg::id::piste_cc2, 0);
    b.regler(BASSE, 0, reg::id::piste_cc3, 19);
    d.molette(BASSE, 1, 10);
    d.molette(BASSE, 2, 10);
    b.secondes(0.1);
    VERIFIER_TEXTE(b.dit(), "cc19=13 ");
    // Tournée pendant qu'il jouait ses voix : rebrancher la machine ne la change pas.
    b.dehors.clear();
    b.regler(BASSE, 0, reg::id::piste_machine, 0);
    b.secondes(0.1);
    d.molette(BASSE, 2, 90);
    b.secondes(0.1);
    b.regler(BASSE, 0, reg::id::piste_machine, 1);
    b.secondes(0.1);
    VERIFIER(b.dehors.empty());
}
