// TakoTakt Atelier : la part du MIDI dans le moteur (voir moteur.h) : ses messages, et ce qu'une ronde en
// porte. Les claviers sont dans claviers.*, le temps dans sequence/direct.*.
#include <chrono>
#include <cmath>
#include <cstdint>
#include <variant>

#include "lien/moteur.h"
#include "materiel/ancre.h"
#include "registre_gen.h"

namespace atelier::lien {

namespace {

constexpr int RONDE_MS = 33;            // celle de tout le reste (CADENCE)
constexpr int RONDE_NOTE_MS = 2;         // un pad relâché attend la note d'avant lui, au bloc suivant ; ou une note part pour une
                                         // machine, décidée à peine plus tôt qu'on ne l'entend
constexpr int RONDE_HORLOGE_MS = 5;     // l'horloge envoyée part quarante millisecondes d'avance, son départ bien moins

std::uint8_t oui(bool v) { return v ? 1 : 0; }

}  // namespace

bool Moteur::recu_midi(const msg::Message& m) {
    if (std::holds_alternative<msg::MidiLire>(m)) {
        claviers_.ouvrir();
        serveur_.envoyer(claviers_.ports());
    } else if (const auto* e = std::get_if<msg::MidiEntree>(&m)) {
        claviers_.regler(*e);
    } else if (const auto* s = std::get_if<msg::MidiSortie>(&m)) {
        claviers_.sortie(s->id);
    } else if (const auto* po = std::get_if<msg::PistePort>(&m)) {
        if (est_piste(po->tranche)) claviers_.port(po->tranche, po->id);
        else serveur_.envoyer(msg::Erreur{msg::erreur::adresse, "hors de sa portée : piste_port"});
    } else if (const auto* p = std::get_if<msg::MidiPiste>(&m)) {
        claviers_.piste(p->tranche);
    } else if (const auto* su = std::get_if<msg::MidiSurface>(&m)) {
        claviers_.surface(*su);
    } else if (const auto* ga = std::get_if<msg::MidiGamme>(&m)) {
        claviers_.ramener(*ga);
    } else if (const auto* en = std::get_if<msg::MidiEnvoyer>(&m)) {
        if (!claviers_.envoyer(en->id, en->messages.octets)) serveur_.envoyer(msg::Erreur{msg::erreur::protocole, "des messages MIDI illisibles"});
    } else {
        return false;
    }
    return true;
}

// La tonalité change : celle du morceau qui joue, ou de celui qui se construit.
void Moteur::accorder_la_gamme(std::uint16_t id, double valeur) {
    Gamme& g = chantier_ ? chantier_->gamme : gamme_;
    if (id == reg::id::morceau_tonique) g.tonique = static_cast<std::uint8_t>(valeur);
    else if (id == reg::id::morceau_mode) g.mode = static_cast<std::uint8_t>(valeur);
    else return;
    if (!chantier_) claviers_.gamme(gamme_);
}

void Moteur::tourner(std::uint8_t tranche, std::uint8_t rang, double valeur) {
    sequence::Dehors& dehors = conducteur_.direct().dehors();
    if (chantier_) return dehors.molette_du_morceau(tranche, rang, valeur);
    dehors.molette(tranche, rang, valeur);
    if (!est_ouverte_ && claviers_.est_une_machine(tranche)) claviers_.molette(tranche, conducteur_.controle(tranche, rang), valeur);
}

// Une note que l'app fait jouer : le moteur la date pour la capture. Quand la console mène seule, rien ne la
// lirait.
void Moteur::noter(std::uint8_t tranche, std::uint8_t note, std::uint8_t velocite) {
    if (!atelier_mene_ || !est_ouverte_) return;
    sequence::Recu r;
    r.heure = tops_horloge();
    r.tranche = tranche;
    r.note = note;
    r.velocite = velocite;
    conducteur_.direct().noter(r);
}

int Moteur::porter_le_midi() {
    if (claviers_.ports_ont_change()) {
        claviers_.accorder();
        serveur_.envoyer(claviers_.ports());
    }
    if (claviers_.veut_le_son()) sonner();
    claviers_.carte(est_ouverte_);
    sequence::Direct& direct = conducteur_.direct();
    const auto dire_une_note = [&] {
        sequence::NoteDite n;
        if (!direct.relever(n)) return false;
        serveur_.envoyer(msg::NoteJouee{n.tranche, n.note, n.velocite, oui(n.midi), oui(n.lecture), n.pas});
        if (n.midi) claviers_.note_dite();
        return true;
    };
    for (Geste g;;) {
        if (retenu_) {
            g = *retenu_;
            retenu_.reset();
        } else if (!claviers_.tirer(g)) {
            break;
        }
        // Pendant ce temps, ce qui est arrivé après lui attend aussi : l'ordre ne change pas.
        while (claviers_.attend_une_note(g) && dire_une_note()) {}
        if (claviers_.attend_une_note(g)) {
            retenu_ = g;
            break;
        }
        switch (g.quoi) {
            case Geste::Quoi::molette: atelier_.molette(g.tranche, g.numero, g.valeur); break;
            case Geste::Quoi::controle: serveur_.envoyer(msg::ControleMidi{claviers_.nom_de(g.entree), g.canal, g.numero, g.valeur}); break;
            case Geste::Quoi::note: recu(msg::Note{g.tranche, g.numero, static_cast<std::uint8_t>(g.valeur)}, 0); break;
            case Geste::Quoi::surface:
                serveur_.envoyer(msg::SurfaceMidi{claviers_.nom_de(g.entree), static_cast<double>(g.heure) * materiel::secondes_par_top(),
                                                  {{g.message.begin(), g.message.begin() + g.taille}}});
                break;
            case Geste::Quoi::frappe: recu(msg::Frappe{g.numero, static_cast<std::uint8_t>(g.valeur)}, 0); break;
        }
    }
    while (dire_une_note()) {}
    claviers_.porter();
    for (msg::MachineJoue j; claviers_.tirer(j);) serveur_.envoyer(j);
    // Tant qu'une horloge bat, la carte reste ouverte : son départ ne s'annonce pas. Tant qu'une machine sonne aussi.
    if (direct.horloge() != sequence::Horloge::aucune || (est_ouverte_ && claviers_.sonne_dehors())) derniere_vie_ = std::chrono::steady_clock::now();

    msg::HorlogeMidi h;
    h.etat = est_ouverte_ ? static_cast<std::uint8_t>(direct.horloge()) : 0;
    h.tempo = h.etat == 0 ? 0 : static_cast<float>(std::round(direct.tempo() * 100) / 100);
    if (h != horloge_midi_ && serveur_.envoyer_si_libre(h)) horloge_midi_ = h;
    if (retenu_ || (est_ouverte_ && claviers_.une_machine())) return RONDE_NOTE_MS;
    return direct.envoie() ? RONDE_HORLOGE_MS : RONDE_MS;
}

}  // namespace atelier::lien
