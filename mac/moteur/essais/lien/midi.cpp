// TakoTakt Atelier : les claviers dans le moteur entier, par ses messages. Les ports sont écrits d'avance
// (MidiALaMain, regie.h) : aucun essai n'ouvre le MIDI du Mac.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <initializer_list>
#include <string>
#include <utility>
#include <vector>

#include "lien/claviers.h"
#include "lien/regie.h"
#include "moteur_lance.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

// Ce que les claviers et le séquenceur ont fait jouer depuis « de », écrit : « note 1:60 », « fin 1:60 », « fut 2 ».
std::string joue(const Regie& r, std::size_t de = 0) {
    std::string s;
    for (std::size_t i = de; i < r.espion->nombre; i++) {
        const Evenement& e = r.espion->vus[i].e;
        const std::string ou = std::to_string(e.tranche) + ":" + std::to_string(e.note);
        if (e.sorte == Fait::NoteJouee) s += "note " + ou + ", ";
        else if (e.sorte == Fait::NoteRelachee) s += "fin " + ou + ", ";
        else if (e.sorte == Fait::Frappe) s += "fut " + std::to_string(e.rang) + ", ";
    }
    return s;
}

double cretes(const std::vector<double>& son, std::size_t de) {
    double c = 0;
    for (std::size_t i = de; i < son.size(); i++) c = std::max(c, std::fabs(son[i]));
    return c;
}

}  // namespace

ESSAI(claviers_rien_ne_s_ouvre_sans_qu_on_le_demande) {
    Regie r;
    r.rendre(2);
    VERIFIER(r.midi->vers == nullptr && r.midi->branchees.empty());
    r.dire(msg::MidiLire{});
    VERIFIER(r.midi->vers != nullptr && r.midi->branchees.size() == 2);
}

ESSAI(claviers_la_piste_choisie_et_les_canaux_de_la_ds) {
    Regie r;
    r.dire(msg::MidiLire{});
    r.dire(msg::MidiPiste{1});
    auto t = [&r] { return Regie::tops(r.heure); };
    r.midi->jouer("clavier", t(), {0x95, 48, 90});          // n'importe quel canal
    r.dire(msg::MidiPiste{3});                              // la piste change, la note tenue finit sur la sienne
    r.midi->jouer("clavier", t(), {0x95, 50, 90});
    r.midi->jouer("clavier", t(), {0x85, 48, 0});
    r.midi->jouer("clavier", t(), {0x95, 50, 0});
    // La DS : la piste de chaque canal, et sa batterie sur le dixième (C1, D1, F#1).
    r.midi->jouer("ds", t(), {0x90, 60, 100});
    r.midi->jouer("ds", t(), {0x92, 72, 100});
    r.midi->jouer("ds", t(), {0x99, 36, 100});
    r.midi->jouer("ds", t(), {0x99, 38, 100});
    r.midi->jouer("ds", t(), {0x99, 42, 100});
    r.midi->jouer("ds", t(), {0x89, 42, 0});
    r.midi->jouer("ds", t(), {0x80, 60, 0});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r), "note 1:48, note 3:50, fin 1:48, fin 3:50, note 0:60, note 2:72, fut 0, fut 1, fut 2, fin 0:60, ");
    std::size_t vus = r.espion->nombre;
    // Choisi autrement : le clavier sur la Basse, toujours ; la DS, muette. Sa note tenue finit en la quittant.
    r.dire(msg::MidiEntree{"clavier", 1, 1, 1});
    r.dire(msg::MidiEntree{"ds", 0, 254, 1});
    VERIFIER(r.midi->branchees.size() == 1);
    r.midi->jouer("clavier", t(), {0x90, 40, 90});
    r.midi->jouer("ds", t(), {0x90, 60, 100});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "fin 2:72, note 1:40, ");
    // Débranché en tenant une note : elle finit. Rebranché, il est reconnu.
    vus = r.espion->nombre;
    r.midi->ports.clear();
    r.midi->vers->ports_changes();
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "fin 1:40, ");
    VERIFIER(r.midi->branchees.empty());
    r.midi->ports = {{"clavier", "Clavier", false}};
    r.midi->vers->ports_changes();
    r.rendre(1);
    vus = r.espion->nombre;
    r.midi->jouer("clavier", t(), {0x90, 41, 90});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "note 1:41, ");
}

ESSAI(claviers_la_pedale_garde_les_notes) {
    Regie r;
    r.dire(msg::MidiLire{});
    auto m = [&r](std::initializer_list<int> octets) { r.midi->jouer("clavier", Regie::tops(r.heure), octets); };
    m({0x90, 60, 90});
    m({0xB0, 64, 127});
    m({0x80, 60, 0});
    m({0x90, 64, 90});
    m({0x90, 60, 80});      // rejouée sous la pédale : elle finit, et repart
    m({0x80, 60, 0});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r), "note 0:60, note 0:64, fin 0:60, note 0:60, ");
    std::size_t vus = r.espion->nombre;
    m({0xB0, 64, 0});       // la pédale se lève : celle qu'on tient encore reste
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "fin 0:60, ");
    vus = r.espion->nombre;
    m({0xB0, 123, 0});
    r.rendre(3);
    VERIFIER_TEXTE(joue(r, vus), "fin 0:64, ");
}

ESSAI(claviers_les_futs) {
    const std::vector<std::pair<int, int>> attendus = {{35, 0}, {36, 0}, {38, 1}, {40, 1}, {42, 2}, {44, 2}, {46, 3}, {39, 4}, {45, 5}, {56, 6}, {51, 7},
                                                       {60, 0}, {61, 0}, {62, 1}, {64, 2}, {65, 3}, {67, 4}, {69, 5}, {71, 6}, {72, 7}, {74, 1}, {24, 0}, {26, 1}, {30, 2}};
    for (const auto& [note, fut] : attendus) VERIFIER(lien::Claviers::fut_de(static_cast<std::uint8_t>(note)) == fut);
    for (int n = 0; n < 128; n++) VERIFIER(lien::Claviers::fut_de(static_cast<std::uint8_t>(n)) < FUTS);
}

// La promesse, dans le moteur entier : l'échantillon où une note entre dans la piste, quelle que soit la carte,
// et le même son que si elle venait de ce même échantillon.
ESSAI(claviers_les_notes_datees_dans_le_moteur_entier) {
    for (const auto& [fs, bloc] : {std::pair{48000.0, 512u}, {44100.0, 441u}, {96000.0, 1000u}}) {
        Regie r(fs, bloc);
        r.dire(msg::MidiLire{});
        r.rendre(2);
        const double h0 = r.heure;
        const std::uint64_t t0 = r.trames() + static_cast<std::uint64_t>(r.moteur->atelier().entrees_en_attente());
        // Des réveils toujours un peu en retard : jusqu'à un dixième de milliseconde.
        Hasard h(bloc);
        r.reveil = [&h] { return 0.0001 * h.unite(); };
        std::vector<double> attendues;
        double quand = h0 + 0.001;
        std::int64_t pire = 0;
        for (int b = 0; b < 60; b++) {
            for (; quand < r.heure; quand += 0.0037 + 0.004 * h.unite()) {
                const bool debut = attendues.size() % 2 == 0;
                r.midi->jouer("clavier", Regie::tops(quand), {debut ? 0x90 : 0x80, 60, 100});
                attendues.push_back(static_cast<double>(t0) + (quand - h0) * fs + bloc + 0.001 * fs);
            }
            r.rendre(1);
        }
        r.rendre(3);
        VERIFIER(r.espion->nombre == attendues.size() && attendues.size() > 80);
        for (std::size_t i = 0; i < r.espion->nombre && i < attendues.size(); i++)
            pire = std::max<std::int64_t>(pire, std::llabs(static_cast<std::int64_t>(r.espion->vus[i].trame) - static_cast<std::int64_t>(std::floor(attendues[i]))));
        if (au_banc) std::printf("  %.0f Hz, blocs de %u : %zu messages, %lld trame(s) au pire, la carte tremblant de 0,1 ms\n", fs, bloc, attendues.size(), static_cast<long long>(pire));
        VERIFIER(pire <= static_cast<std::int64_t>(0.0001 * fs) + 1);
        VERIFIER(cretes(r.g, 0) > 0.01 && !r.bloquee);
    }
}
SEQUENCE_AU_BANC(claviers_les_notes_datees_dans_le_moteur_entier)

// Une piste du côté DS joue aussi au clavier, et la batterie coupée se tait.
ESSAI(claviers_les_deux_cotes) {
    Regie r;
    r.dire(msg::MidiLire{});
    r.dire(msg::Reglage{0, 0, reg::id::piste_cote, 0});
    r.rendre(4);
    std::size_t ici = r.g.size();
    r.midi->jouer("clavier", Regie::tops(r.heure), {0x90, 60, 120});
    r.rendre(20);
    VERIFIER(cretes(r.g, ici) > 0.01);
    r.midi->jouer("clavier", Regie::tops(r.heure), {0x80, 60, 0});
    r.rendre(200);
    ici = r.g.size();
    r.rendre(10);
    VERIFIER(cretes(r.g, ici) < 0.001);

    // Un fût coupé : ni au clavier, ni au pad de l'app.
    r.dire(msg::Reglage{4, 1, reg::id::fut_jeu_muet, 1});
    r.rendre(1);
    const std::size_t vus = r.espion->nombre;
    ici = r.g.size();
    r.midi->jouer("ds", Regie::tops(r.heure), {0x99, 38, 127});
    r.dire(msg::Frappe{1, 127});
    r.rendre(10);
    VERIFIER_TEXTE(joue(r, vus), "");
    VERIFIER(cretes(r.g, ici) < 0.001);
    r.dire(msg::Frappe{0, 127});
    r.rendre(10);
    VERIFIER(cretes(r.g, ici) > 0.01);
}

// Une note ouvre la carte ; elle sonne dès qu'elle tourne. L'horloge aussi, si on la suit : le départ la trouve prête.
ESSAI(claviers_la_carte_s_ouvre_pour_eux) {
    Regie r;
    r.dire(msg::MidiLire{});
    r.moteur->fermer();
    VERIFIER(r.sortie->rappel == nullptr);
    auto t = [&r] { return Regie::tops(r.heure); };
    r.moteur->ronde();
    r.midi->jouer("clavier", t(), {0x80, 60, 0});       // une fin de note ne réveille rien
    r.midi->jouer("clavier", t(), {0xFE});              // ni un clavier qui dit qu'il est là
    r.moteur->ronde();
    VERIFIER(r.sortie->rappel == nullptr);
    r.midi->jouer("clavier", t(), {0x90, 60, 90});
    r.moteur->ronde();
    VERIFIER(r.sortie->rappel != nullptr);
    std::size_t vus = r.espion->nombre;
    r.heure += 0.08;                                    // elle a mis ce temps à s'ouvrir
    r.rendre(2);
    VERIFIER_TEXTE(joue(r, vus), "note 0:60, ");

    r.moteur->fermer();
    r.moteur->ronde();
    r.midi->jouer("clavier", t(), {0xF8});              // le morceau est en INT
    r.moteur->ronde();
    VERIFIER(r.sortie->rappel == nullptr);
    r.dire(msg::Reglage{255, 0, reg::id::morceau_horloge, 1});
    r.midi->jouer("clavier", t(), {0xF8});
    r.moteur->ronde();
    VERIFIER(r.sortie->rappel != nullptr);
    for (int i = 0; i < 60; i++) {
        r.rendre(2);
        r.midi->jouer("clavier", t(), {0xF8});
    }
    VERIFIER(!r.moteur->conducteur().place().lecture && r.moteur->conducteur().direct().horloge() == sequence::Horloge::recue);
    r.midi->jouer("clavier", t(), {0xFA});
    r.midi->jouer("clavier", t(), {0xF8});
    r.rendre(4);
    VERIFIER(r.moteur->conducteur().place().lecture);
}

// La DS mène l'Atelier : son horloge et ses notes, par le même port. Une seconde machine qui bat n'y change rien.
ESSAI(claviers_la_ds_mene) {
    Regie r;
    r.dire(msg::MidiLire{});
    r.dire(msg::Reglage{3, 0, reg::id::motif_sens, 5});
    r.dire(msg::Reglage{3, 0, reg::id::motif_suit, 0});
    for (std::uint16_t k = 0; k < 16; k++) r.dire(msg::Reglage{3, k, reg::id::pas_actif, 1});
    r.dire(msg::Reglage{255, 0, reg::id::morceau_horloge, 1});
    r.rendre(4);
    const double t0 = r.heure, periode = 60 / (132.0 * 24);
    int i = 0;
    r.midi->jouer("ds", Regie::tops(t0), {0xFA});
    for (double t = t0; t < t0 + 6;) {
        r.rendre(1);
        for (; t < r.heure; t = t0 + ++i * periode) {
            r.midi->jouer("ds", Regie::tops(t), {0xF8});
            r.midi->jouer("clavier", Regie::tops(t + 0.003), {0xF8});
        }
    }
    r.moteur->entendre_la_place();
    VERIFIER_PROCHE(r.moteur->place().tempo, 132, 0.1);
    VERIFIER(r.moteur->place().lecture);
    // Un pas toutes les six impulsions : entendu avec elles.
    int notes = 0;
    double pire = 0;
    const double retard = r.sortie->ouverte.retard + r.moteur->atelier().retard();
    const double h0 = r.heure - static_cast<double>(r.trames()) / 48000;
    for (std::size_t k = 0; k < r.espion->nombre; k++) {
        if (r.espion->vus[k].e.sorte != Fait::NoteJouee) continue;
        const double s = h0 + (static_cast<double>(r.espion->vus[k].trame) + retard) / 48000;
        if (notes >= 8) pire = std::max(pire, std::fabs(s - (t0 + notes * 6 * periode)));
        notes++;
    }
    if (au_banc) std::printf("  %d pas joués avec l'horloge de la DS, à %.2f ms près passé deux temps\n", notes, 1000 * pire);
    VERIFIER(notes >= 50 && notes <= 54 && pire < 0.002);
}
SEQUENCE_AU_BANC(claviers_la_ds_mene)

// L'horloge du morceau part vers la sortie choisie.
ESSAI(claviers_l_horloge_part) {
    Regie r;
    r.dire(msg::MidiLire{});
    r.dire(msg::Reglage{255, 0, reg::id::morceau_envoi_horloge, 1});
    r.dire(msg::MidiSortie{"sortie"});
    r.dire(msg::Transport{1, 0});
    r.rendre(94);
    r.dire(msg::Transport{0, 0});
    r.rendre(2);
    VERIFIER(r.midi->partis.size() > 48 && r.midi->partis.size() < 56);
    VERIFIER(r.midi->partis.front().second.octets[0] == 0xFA && r.midi->partis.back().second.octets[0] == 0xFC);
    for (const auto& p : r.midi->partis) VERIFIER(p.first == "sortie");
}

// Les molettes et le toucher vont à la piste du clavier ; un exclusif ou un octet perdu, à rien.
ESSAI(claviers_les_molettes) {
    Regie r;
    r.dire(msg::MidiLire{});
    r.dire(msg::Reglage{0, 0, reg::id::osc1_onde, 3});      // un sinus : ses périodes se comptent
    r.dire(msg::Reglage{0, 0, reg::id::ampli_molette, 12});
    auto m = [&r](std::initializer_list<int> octets) { r.midi->jouer("clavier", Regie::tops(r.heure), octets); };
    // Compte les passages par zéro d'une seconde : la hauteur.
    auto hauteur = [&r] {
        r.rendre(20);
        const std::size_t de = r.g.size();
        r.rendre(94);
        int n = 0;
        for (std::size_t i = de + 1; i < r.g.size(); i++) n += r.g[i - 1] < 0 && r.g[i] >= 0;
        return n;
    };
    m({0x90, 60, 100});
    const int milieu = hauteur();
    m({0xE0, 0x7F, 0x7F});
    const int haut = hauteur();
    m({0xE0, 0, 0});
    const int bas = hauteur();
    if (au_banc) std::printf("  la molette : %d, %d et %d périodes\n", bas, milieu, haut);
    VERIFIER_PROCHE(static_cast<double>(haut) / milieu, 2, 0.02);
    VERIFIER_PROCHE(static_cast<double>(bas) / milieu, 0.5, 0.02);
    m({0xB0, 121, 0});
    VERIFIER_PROCHE(hauteur(), milieu, 2);
}
SEQUENCE_AU_BANC(claviers_les_molettes)

// Pendant l'écoute d'un .sds, la console mène : le clavier joue ses pistes, l'horloge ne la touche pas.
ESSAI(claviers_pendant_une_ecoute) {
    Regie r;
    r.dire(msg::MidiLire{});
    const auto sds = ds::ConsoleDS::projet_neuf();
    r.dire(msg::Reglage{255, 0, reg::id::morceau_horloge, 1});
    r.dire(msg::DsProjet{{sds}});
    r.rendre(4);
    const std::size_t ici = r.g.size(), vus = r.espion->nombre;
    r.midi->jouer("clavier", Regie::tops(r.heure), {0xFA});
    r.midi->jouer("clavier", Regie::tops(r.heure), {0xF8});
    r.midi->jouer("clavier", Regie::tops(r.heure), {0x90, 60, 120});
    r.rendre(20);
    VERIFIER(cretes(r.g, ici) > 0.01);
    VERIFIER_TEXTE(joue(r, vus), "");
    VERIFIER(!r.moteur->conducteur().place().lecture);
    r.midi->jouer("clavier", Regie::tops(r.heure), {0x80, 60, 0});
    r.rendre(4);
}

// Le moteur lancé pour de vrai, sans son : il répond, sans aucun port ; et il date les notes de l'app.
ESSAI(claviers_les_messages_du_moteur_lance) {
    essais::Moteur m;
    App app;
    VERIFIER(m.lancer() && app.connecter(m.chemin) && app.saluer());
    app.envoyer(msg::MidiLire{});
    msg::MidiPorts ports;
    VERIFIER(app.guetter(ports) && ports.entrees.empty() && ports.sorties.empty() && ports.sortie.empty());
    app.envoyer(msg::MidiPiste{2});
    app.envoyer(msg::Transport{1, 0});
    msg::Position p;
    // La note est datée de l'heure où le message arrive, ramenée à ce qu'on entendait : sur une machine qui a
    // gardé le moteur en attente (la sortie muette suit l'horloge), elle peut tomber plusieurs pas plus tôt que
    // la dernière position vue. On attend donc d'être loin du début avant de la jouer : six pas, trois quarts de
    // seconde, là où deux n'en laissaient qu'un huitième (S41 : l'essai échouait une fois sur dix en priorité basse).
    VERIFIER(app.guetter(p, [](const msg::Position& x) { return x.pas_morceau > 6; }));
    app.envoyer(msg::Note{2, 64, 90});
    app.envoyer(msg::Note{2, 64, 0});
    msg::NoteJouee debut, fin;
    VERIFIER(app.guetter(debut) && app.guetter(fin));
    VERIFIER(debut.tranche == 2 && debut.note == 64 && debut.velocite == 90 && debut.midi == 0 && debut.lecture == 1 && debut.pas_morceau > 1);
    VERIFIER(fin.velocite == 0 && fin.pas_morceau >= debut.pas_morceau);
}
