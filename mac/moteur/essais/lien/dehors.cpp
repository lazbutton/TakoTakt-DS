// TakoTakt Atelier : un bras joue une machine, dans le moteur entier, par ses messages. Les ports sont écrits d'avance
// (MidiALaMain, regie.h) : aucun essai n'ouvre le MIDI du Mac. Ici, une promesse : rien n'y reste tenu, quoi qu'il arrive.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <map>
#include <memory>
#include <set>
#include <string>
#include <utility>
#include <vector>

#include "lien/claviers.h"
#include "lien/regie.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

constexpr std::uint8_t BASSE = 1, CANAL = 2;

// Une machine au bout de chaque port : ce qu'elle a reçu, dans l'ordre, et ce qui y sonne.
struct Machine {
    std::set<int> sonnent;              // le canal dans les bits du haut
    std::map<int, std::uint64_t> depuis;
    int notes = 0, relachees = 0;       // les notes entendues ; les fois où tout s'y est relâché
    void recevoir(const std::uint8_t* o, std::uint64_t heure) {
        const int canal = o[0] & 15, note = canal << 8 | o[1];
        switch (o[0] & 0xF0) {
            case 0x90:
                notes++;
                sonnent.insert(note);
                depuis[note] = heure;
                break;
            case 0x80:
                // Une fin ne passe jamais devant la note qu'elle finit.
                VERIFIER(heure == 0 || sonnent.count(note) == 0 || heure >= depuis[note]);
                sonnent.erase(note);
                break;
            case 0xB0:
                relachees += o[1] == 123;
                break;
            default: break;
        }
    }
};

struct Scene {
    std::map<std::string, Machine> machines;
    Regie r;
    std::size_t lus = 0, envoyes = 0;

    // Une note tenue quatre mesures, à la machine « synthe » ; « avant » : ce que l'app dit d'autre au départ.
    explicit Scene(bool lire = true) {
        r.midi->vers_ou = {{"synthe", "Synthé", false}, {"autre", "Autre", false}};
        r.dire(msg::MidiLire{});
        r.dire(msg::PistePort{BASSE, "synthe"});
        projet();
        if (!lire) return;
        r.dire(msg::Transport{1, 0});
        r.rendre(40);
        suivre();
        VERIFIER(la("synthe").sonnent == std::set<int>{CANAL << 8 | 36} && la("synthe").relachees == 1);
    }
    void projet() {
        r.dire(msg::ProjetDebut{});
        r.dire(msg::Reglages{BASSE,
                             {{0, reg::id::piste_machine, 1},
                              {0, reg::id::piste_canal, CANAL + 1},
                              {0, reg::id::motif_sens, 5},
                              {0, reg::id::motif_suit, 0},
                              {0, reg::id::motif_longueur, 64},
                              {0, reg::id::pas_actif, 1},
                              {0, reg::id::pas_note, 36},
                              {0, reg::id::pas_duree, 64}}});
        r.dire(msg::ProjetFin{});
    }
    Machine& la(const std::string& port) { return machines[port]; }
    // Ce que les ports ont reçu depuis la dernière fois. Un grand relâchement part par « envois », avant ce qui suit.
    void suivre() {
        for (; envoyes < r.midi->envois.size(); envoyes++) la(r.midi->envois[envoyes].first).recevoir(r.midi->envois[envoyes].second.data(), 0);
        for (; lus < r.midi->partis.size(); lus++)
            if (r.midi->partis[lus].second.octets[0] < 0xF0) la(r.midi->partis[lus].first).recevoir(r.midi->partis[lus].second.octets, r.midi->partis[lus].second.heure);
    }
    void brancher(std::vector<materiel::PortMidi> ports) {
        r.midi->vers_ou = std::move(ports);
        r.midi->vers->ports_changes();
    }
};

}  // namespace

ESSAI(dehors_moteur_rien_ne_reste_tenu_quoi_qu_il_arrive) {
    const std::vector<std::pair<const char*, std::function<void(Scene&)>>> cas = {
        {"arrêt", [](Scene& s) { s.r.dire(msg::Transport{0, 0}); }},
        {"bras coupé", [](Scene& s) { s.r.dire(msg::Reglage{BASSE, 0, reg::id::tranche_muet, 1}); }},
        {"tout relâcher", [](Scene& s) { s.r.dire(msg::ToutRelacher{}); }},
        {"un autre port", [](Scene& s) { s.r.dire(msg::PistePort{BASSE, "autre"}); }},
        {"plus de port", [](Scene& s) { s.r.dire(msg::PistePort{BASSE, ""}); }},
        {"un autre canal", [](Scene& s) { s.r.dire(msg::Reglage{BASSE, 0, reg::id::piste_canal, 7}); }},
        {"ses voix", [](Scene& s) { s.r.dire(msg::Reglage{BASSE, 0, reg::id::piste_machine, 0}); }},
        {"un kit", [](Scene& s) { s.r.dire(msg::Reglage{BASSE, 0, reg::id::piste_sorte, 1}); }},
        {"un autre morceau", [](Scene& s) { s.r.dire(msg::ProjetDebut{}); s.r.dire(msg::ProjetFin{}); }},
        {"le même morceau redit", [](Scene& s) { s.projet(); }},
        {"l'app passe derrière et s'endort", [](Scene& s) { s.r.moteur->veiller(true); }},
    };
    for (const auto& [nom, faire] : cas) {
        Scene s;
        faire(s);
        s.r.rendre(3);
        s.suivre();
        if (!s.la("synthe").sonnent.empty() || !s.la("autre").sonnent.empty()) echec(__FILE__, __LINE__, std::string("une note reste tenue : ") + nom);
    }
}

// La scène qui suit ne la joue pas : elle finit avec la mesure.
ESSAI(dehors_moteur_une_scene_qui_la_fait_taire) {
    Scene s;
    s.r.dire(msg::Reglage{255, 0, reg::id::morceau_nb_scenes, 2});
    s.r.dire(msg::Reglage{255, 1, reg::id::scene_basse, 0});
    s.r.dire(msg::Scene{1});
    s.r.rendre(200);
    s.suivre();
    VERIFIER(s.la("synthe").sonnent.empty() && s.la("synthe").notes == 1);
}

// Le câble tiré pendant qu'elle sonne : rien ne peut la finir. Rebranché, tout s'y relâche avant la note suivante.
ESSAI(dehors_moteur_un_port_debranche_puis_rebranche) {
    Scene s;
    s.brancher({{"autre", "Autre", false}});
    s.r.rendre(10);
    s.suivre();
    VERIFIER(s.la("synthe").sonnent.size() == 1 && s.la("autre").notes == 0);
    s.brancher({{"synthe", "Synthé", false}, {"autre", "Autre", false}});
    s.r.rendre(10);
    s.suivre();
    VERIFIER(s.la("synthe").sonnent.empty() && s.la("synthe").relachees == 2);
}

// Le moteur s'arrête en pleine note : elle finit. Il tombe d'un coup : le suivant relâche tout avant de jouer.
ESSAI(dehors_moteur_le_moteur_s_en_va_et_revient) {
    Scene s;
    Regie& r = s.r;
    // Les ports survivent au moteur : c'est à leur mort qu'on lit ce qu'ils ont reçu.
    struct Temoin {
        std::vector<std::pair<std::string, materiel::MessageMidi>> partis;
    };
    auto apres = std::make_shared<Temoin>();
    r.midi->a_la_fin = [apres](const MidiALaMain& m) { apres->partis = m.partis; };
    const std::size_t avant = r.midi->partis.size();
    r.espion.reset();
    r.moteur.reset();
    VERIFIER(apres->partis.size() == avant + 1);
    VERIFIER(apres->partis.back().first == "synthe" && apres->partis.back().second.octets[0] == (0x80 | CANAL) && apres->partis.back().second.octets[1] == 36);
}

ESSAI(dehors_moteur_un_moteur_neuf_commence_par_tout_relacher) {
    Scene s(false);
    s.suivre();
    VERIFIER(s.la("synthe").relachees == 1 && s.r.midi->envois.size() == 130 && s.r.midi->partis.empty());
    // Une fois : ni un réglage redit, ni le même morceau.
    s.projet();
    s.r.dire(msg::PistePort{BASSE, "synthe"});
    s.r.rendre(2);
    s.suivre();
    VERIFIER(s.la("synthe").relachees == 1);
}

// Une touche de l'écran ou d'un clavier joue la machine aussi ; coupée, elle n'en reçoit rien. La carte qui se ferme la relâche.
ESSAI(dehors_moteur_jouee_a_la_main) {
    Scene s(false);
    s.r.dire(msg::Note{BASSE, 50, 90});
    s.r.rendre(3);
    s.suivre();
    VERIFIER(s.la("synthe").sonnent == std::set<int>{CANAL << 8 | 50});
    s.r.dire(msg::Note{BASSE, 50, 0});
    s.r.dire(msg::MidiPiste{BASSE});
    s.r.midi->jouer("clavier", Regie::tops(s.r.heure), {0x90, 52, 90});
    s.r.rendre(3);
    s.suivre();
    VERIFIER(s.la("synthe").sonnent == std::set<int>{CANAL << 8 | 52});
    s.r.moteur->veiller(true);
    s.r.rendre(0);
    s.suivre();
    VERIFIER(s.la("synthe").sonnent.empty());
    s.r.moteur->veiller(false);
    s.r.dire(msg::Reglage{BASSE, 0, reg::id::tranche_muet, 1});
    const int notes = s.la("synthe").notes;
    s.r.dire(msg::Note{BASSE, 50, 90});
    s.r.rendre(3);
    s.suivre();
    VERIFIER(s.la("synthe").notes == notes && s.la("synthe").sonnent.empty());
}

// Ici, le bras se tait : rien ne sort de ses voix, ni de la console si c'est elle qui le joue.
ESSAI(dehors_moteur_le_bras_se_tait_ici) {
    for (const double cote : {1.0, 0.0}) {
        Scene s(false);
        s.r.dire(msg::Reglage{BASSE, 0, reg::id::piste_cote, cote});
        s.r.dire(msg::Transport{1, 0});
        s.r.rendre(60);
        s.r.dire(msg::Note{BASSE, 50, 90});
        s.r.rendre(20);
        double crete = 0;
        for (const double v : s.r.g) crete = std::max(crete, std::fabs(v));
        VERIFIER(crete == 0);
        s.suivre();
        VERIFIER(s.la("synthe").notes == 2);
    }
}

// Les molettes : un morceau qui s'ouvre ne touche pas au son de la machine ; une molette tournée la suit, carte fermée comprise.
ESSAI(dehors_moteur_les_molettes_suivent) {
    Scene s(false);
    std::vector<std::pair<int, int>> controles;
    const auto lire = [&] {
        controles.clear();
        for (; s.lus < s.r.midi->partis.size(); s.lus++) {
            const auto& m = s.r.midi->partis[s.lus].second;
            if (m.octets[0] == (0xB0 | CANAL)) controles.emplace_back(m.octets[1], m.octets[2]);
        }
        return controles;
    };
    s.r.rendre(3);
    VERIFIER(lire().empty());
    s.r.dire(msg::Reglage{BASSE, 0, reg::id::macro_valeur, 100});
    s.r.rendre(3);
    VERIFIER((lire() == std::vector<std::pair<int, int>>{{74, 127}}));
    s.r.moteur->veiller(true);
    s.r.dire(msg::Reglage{BASSE, 7, reg::id::macro_valeur, 50});
    VERIFIER((lire() == std::vector<std::pair<int, int>>{{91, 64}}));
}

// L'app apprend ce qui y joue, port branché ou pas : ses voix se taisent, et rien d'autre ne ferait vivre son dessin.
ESSAI(dehors_moteur_l_app_apprend_ce_qui_y_joue) {
    for (const char* port : {"synthe", ""}) {
        Scene s(false);
        s.r.dire(msg::PistePort{BASSE, port});
        std::vector<msg::MachineJoue> dites;
        s.r.noter_les(dites);
        s.r.dire(msg::Transport{1, 0});
        s.r.rendre(40);
        VERIFIER((dites == std::vector<msg::MachineJoue>{{BASSE, 36, 100}}));
        s.r.dire(msg::Transport{0, 0});
        s.r.rendre(3);
        VERIFIER(dites.size() == 2 && dites.back().velocite == 0);
    }
}
