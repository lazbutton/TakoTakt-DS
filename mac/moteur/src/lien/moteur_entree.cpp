// TakoTakt Atelier : l'entrée son, vue du protocole (messages 57230 à 57245). L'ouvrir est à materiel/entree.h, la prise à prise.h ;
// ici, qui décide quand, et ce qu'on en dit à l'app.
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <string>
#include <utility>
#include <variant>

#include "lien/moteur.h"
#include "materiel/ancre.h"
#include "materiel/entree.h"

namespace atelier::lien {

namespace {

using std::chrono::milliseconds;

constexpr milliseconds CADENCE(33);         // le niveau, où en est la prise : trente fois par seconde
constexpr int RONDE_MS = 16;
constexpr int PRESSE_MS = 4;                // une prise part à l'app : une minute en trois secondes
constexpr int MORCEAUX = 3;                 // à la fois, quand l'app a tout lu

}  // namespace

double Moteur::maintenant_s() const { return static_cast<double>(horloge_ ? horloge_() : tops_horloge()) * materiel::secondes_par_top(); }

bool Moteur::recu_entree(const msg::Message& m) {
    if (std::holds_alternative<msg::EntreesLire>(m)) {
        dire_les_entrees();
    } else if (const auto* o = std::get_if<msg::EntreeOuvrir>(&m)) {
        // La même, déjà ouverte : on le redit, et la prise en cours continue.
        if (ecoute_ && o->id == entree_voulue_) dire_l_entree(materiel::RefusEntree::aucun);
        else if (!dort_) ouvrir_l_entree(o->id);
        else dire_l_entree(materiel::RefusEntree::ne_s_ouvre_pas, "The engine is asleep");
    } else if (std::holds_alternative<msg::EntreeFermer>(m)) {
        fermer_l_entree(materiel::RefusEntree::aucun);
    } else if (const auto* p = std::get_if<msg::EntreePrendre>(&m)) {
        prise_faite_.reset();
        prise_.reset();
        if (!ecoute_) {
            msg::EntreeSuite s{};
            s.jeton = p->jeton;
            s.etat = static_cast<std::uint8_t>(Prise::Etat::aucune);
            serveur_.envoyer(s);
            return true;
        }
        const materiel::EntreeOuverte& e = arrivee_.entree();
        prise_.emplace(*p, *arrivee_.ruban(), e.retard / e.frequence, atelier_.reperes(), tempo_du_morceau(), maintenant_s());
        prise_dite_ = 255;
        suivre_la_prise(true);
    } else if (const auto* a = std::get_if<msg::EntreeArreter>(&m)) {
        if (prise_ && prise_->jeton() == a->jeton) {
            prise_->arreter(maintenant_s());
            suivre_la_prise(true);
        }
    } else if (const auto* ou = std::get_if<msg::EntreeOublier>(&m)) {
        if (prise_ && prise_->jeton() == ou->jeton) prise_.reset();
        if (prise_faite_ && prise_faite_->annonce().jeton == ou->jeton) prise_faite_.reset();
    } else {
        return false;
    }
    return true;
}

// Le dernier que le séquenceur a pris, même à l'arrêt, même avant que l'écran ne le sache. La sortie fermée, personne d'autre ne
// le lit ; quand la console mène, c'est ce qu'elle a dit.
double Moteur::tempo_du_morceau() {
    if (!atelier_mene_) return static_cast<double>(position_.tempo);
    if (!est_ouverte_) return conducteur_.place().tempo;
    noter_les_places();
    return a_entendre_.empty() ? place_.tempo : a_entendre_.back().place.tempo;
}

void Moteur::dire_les_entrees() {
    msg::Entrees m;
    for (const materiel::DescriptionEntree& d : entree_->lister()) m.liste.push_back({d.id, d.nom, static_cast<std::uint16_t>(std::min(d.canaux, 65535u)), d.frequences});
    m.id = ecoute_ ? arrivee_.entree().id : entree_->celle_du_systeme();
    serveur_.envoyer(m);
}

void Moteur::dire_l_entree(materiel::RefusEntree pourquoi, const std::string& texte) {
    msg::EntreeOuverte m{};
    m.pourquoi = static_cast<std::uint8_t>(pourquoi);
    m.texte = texte;
    if (ecoute_) {
        const materiel::EntreeOuverte& e = arrivee_.entree();
        m.ouverte = 1;
        m.id = e.id;
        m.nom = e.nom;
        m.frequence = e.frequence;
        m.canaux = static_cast<std::uint8_t>(e.canaux);
        retard_dit_ = arrivee_.retard();
        m.retard = static_cast<float>(1000 * (retard_dit_ + atelier_.retard()) / atelier_.contexte().frequence);
    }
    serveur_.envoyer(m);
}

// Un téléphone change de session avant d'ouvrir le micro, et après l'avoir fermé ; la sortie ne survit pas au changement : elle se
// rouvre.
void Moteur::changer_de_session(bool micro) {
    if (sortie_->avec_le_micro(micro) && est_ouverte_ && !ouvrir(choix_)) arreter_sans_carte();
}

// Plus rien n'entre. Une prise en route s'arrête ici, et reste : il faut la relire avant de rendre le ruban.
void Moteur::ne_plus_ecouter() {
    if (!ecoute_) return;
    entree_->fermer();
    if (prise_) {
        prise_->couper();
        suivre_la_prise(true);
    }
    arrivee_.fermer();
    ecoute_ = false;
}

void Moteur::ouvrir_l_entree(const std::string& id) {
    const bool autre = ecoute_;
    ne_plus_ecouter();
    entree_voulue_ = id;
    if (!autre) changer_de_session(true);
    materiel::EntreeOuverte ouverte;
    std::string texte;
    materiel::RefusEntree refus = entree_->ouvrir(id, ouverte, texte);
    if (refus == materiel::RefusEntree::aucun) {
        arrivee_.ouvrir(ouverte);
        atelier_.reperes().ecouter();
        refus = entree_->demarrer(arrivee_, texte);
        if (refus != materiel::RefusEntree::aucun) arrivee_.fermer();
    }
    ecoute_ = refus == materiel::RefusEntree::aucun;
    if (!ecoute_) changer_de_session(false);
    dire_l_entree(refus, texte);
}

void Moteur::fermer_l_entree(materiel::RefusEntree pourquoi, const std::string& texte) {
    if (ecoute_) {
        ne_plus_ecouter();
        changer_de_session(false);
    }
    dire_l_entree(pourquoi, texte);
}

// « a_dire » : même si rien n'a changé (une réponse, ou la cadence).
void Moteur::suivre_la_prise(bool a_dire) {
    const msg::EntreeSuite m = prise_->suivre(maintenant_s());
    if (a_dire || m.etat != prise_dite_) serveur_.envoyer(m);
    prise_dite_ = m.etat;
    if (prise_->etat() == Prise::Etat::faite) {
        prise_faite_ = prise_->rendre();
        serveur_.envoyer(prise_faite_->annonce());
    }
    if (prise_->etat() == Prise::Etat::faite || prise_->etat() == Prise::Etat::aucune) prise_.reset();
}

int Moteur::suivre_l_entree(int delai) {
    const auto plus_tot = [&delai](int ms) { delai = delai < 0 ? ms : std::min(delai, ms); };
    if (ecoute_) {
        switch (entree_->changement()) {
            case materiel::Entree::Change::partie:
                fermer_l_entree(materiel::RefusEntree::partie, "The input was unplugged");
                dire_les_entrees();
                break;
            case materiel::Entree::Change::a_rouvrir: ouvrir_l_entree(entree_voulue_); break;
            case materiel::Entree::Change::liste: dire_les_entrees(); break;
            case materiel::Entree::Change::rien: break;
        }
    }
    if (ecoute_) {
        const Heure maintenant = std::chrono::steady_clock::now();
        const bool heure = maintenant - entree_dite_ >= CADENCE;
        if (heure) {
            entree_dite_ = maintenant;
            const auto crete = arrivee_.prendre_la_crete();
            serveur_.envoyer(msg::EntreeNiveau{std::min(crete[0], 1.f), std::min(crete[1], 1.f)});
            // Le retard a pu s'allonger, ou se préciser : l'écran le montre à la milliseconde.
            if (std::abs(arrivee_.retard() - retard_dit_) > static_cast<int>(atelier_.contexte().frequence / 1000)) dire_l_entree(materiel::RefusEntree::aucun);
        }
        if (prise_) suivre_la_prise(heure);
        plus_tot(RONDE_MS);
    }
    if (prise_faite_) {
        // Quand l'app a lu ce qui précède ; la télémétrie, elle, ne l'attend pas. (Sans app, un essai l'écoute.)
        if (!serveur_.app_la() || serveur_.libre())
            for (int k = 0; k < MORCEAUX && prise_faite_; k++) {
                if (msg::EntreePriseSon m; prise_faite_->suivant(m)) serveur_.envoyer(m);
                else prise_faite_.reset();
            }
        plus_tot(PRESSE_MS);
    }
    return delai;
}

}  // namespace atelier::lien
