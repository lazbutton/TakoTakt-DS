// TakoTakt Atelier : le moteur vu du protocole (voir moteur.h).
#include "lien/moteur.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <memory>
#include <optional>
#include <string>
#include <span>
#include <thread>
#include <type_traits>
#include <utility>
#include <variant>
#include <vector>

#include <mach/mach_time.h>
#include <poll.h>
#include <unistd.h>

#include "impression/serre.h"
#include "materiel/ancre.h"
#include "mixage/etages.h"
#include "noyau/boutons.h"
#include "outils/rendre.h"
#include "plugins/cocoa.h"
#include "plugins/temoin.h"
#include "registre_gen.h"

namespace atelier::lien {

namespace {

using std::chrono::milliseconds;

constexpr milliseconds CADENCE(33);         // ce qu'on voit : trente fois par seconde
constexpr milliseconds CADENCE_CHARGE(500);
// Rien ne sonne depuis ce temps : la carte se ferme (ouverte, elle empêcherait le Mac de dormir).
constexpr std::chrono::seconds REPOS(60);
// Rien n'a sonné depuis ce temps : la veille n'interrompt rien. (Une ronde toutes les 33 ms, bien plus sur une machine chargée.)
constexpr std::chrono::seconds VIENT_DE_SONNER(1);
constexpr double INAUDIBLE = 1e-4;          // −80 dB sous la pleine échelle
constexpr float SILENCE_DB = -200;
constexpr double LARGEUR_S = 0.3;           // ce sur quoi se juge la largeur de ce qui sort

float db(double v) { return v <= 1e-10 ? SILENCE_DB : static_cast<float>(20 * std::log10(v)); }

std::uint8_t octet(int v) { return static_cast<std::uint8_t>(std::clamp(v, 0, 255)); }

// Celle de la console, ou celle du séquenceur Atelier.
template <typename Place>
msg::Position position_de(const Place& p) {
    msg::Position m;
    const int pas = static_cast<int>(p.pas);
    m.lecture = p.lecture ? 1 : 0;
    m.mesure = static_cast<std::uint16_t>(std::min(pas / ds::PAS_PAR_MESURE, 65535));
    m.temps = octet(pas % ds::PAS_PAR_MESURE / 4);
    m.pas = octet(pas % 4);
    m.pas_morceau = p.pas;
    m.accord = octet(p.accord);
    m.scene = octet(p.scene);
    m.scene_suivante = p.scene_suivante < 0 ? 255 : octet(p.scene_suivante);
    m.mesure_scene = static_cast<std::uint16_t>(p.mesure_scene);
    m.tempo = static_cast<float>(p.tempo);
    return m;
}

msg::Deroule deroule_de(const sequence::Deroule& d) {
    msg::Deroule m;
    m.lecture = d.lecture ? 1 : 0;
    m.fini = d.fini ? 1 : 0;
    m.scene = octet(d.scene);
    // À la fin du morceau, la dernière mesure : celle d'après n'existe pas.
    m.mesure = static_cast<std::uint16_t>(std::clamp(static_cast<int>(d.pas) / ds::PAS_PAR_MESURE, 0, std::max(d.mesures - 1, 0)));
    m.mesures = static_cast<std::uint16_t>(d.mesures);
    m.pas_scene = d.pas;
    m.suivante = d.suivante < 0 ? 255 : octet(d.suivante);
    m.demandee = d.demandee ? 1 : 0;
    m.reste = static_cast<std::uint16_t>(d.reste);
    return m;
}

msg::Voix voix_de(const ds::VoixPrises& v) {
    msg::Voix m;
    m.total = octet(v.total);
    for (int n : v.pistes) m.pistes.push_back(octet(n));
    return m;
}

msg::Niveaux niveaux_de(const ds::Mesures& m) {
    msg::Niveaux n;
    auto rms = [&m](double energie) { return m.trames > 0 ? db(std::sqrt(energie / static_cast<double>(m.trames))) : SILENCE_DB; };
    for (const auto& t : m.tranches) n.tranches.push_back({db(t[0].crete), db(t[1].crete), rms(t[0].energie), rms(t[1].energie)});
    for (double f : m.futs) n.futs.push_back(db(f));
    n.intensite = n.intensite_morceau = n.vraie_crete = SILENCE_DB;
    return n;
}

// Ceux d'une tranche que la console ne joue pas : ses énergies et leurs trames sont les siennes.
msg::Niveau niveau_de(const mixage::Niveaux& n) {
    auto rms = [&n](double energie) { return n.trames > 0 ? db(std::sqrt(energie / static_cast<double>(n.trames))) : SILENCE_DB; };
    return {db(n.crete[0]), db(n.crete[1]), rms(n.energie[0]), rms(n.energie[1])};
}

// La baisse de chaque effet d'une tranche. Au centième : un compresseur qui remonte n'en finirait pas de le dire.
msg::Courbe baisses_de(const std::array<float, EMPLACEMENTS>& t) {
    msg::Courbe c;
    for (const float v : t) c.points.push_back(std::round(v * 100) / 100);
    return c;
}

// Les tranches que portent « niveaux », « baisses » et « spectres ».
constexpr int TRANCHES_D_AVANT = GENERAL + 1;
static_assert(TRANCHES_D_AVANT == ds::TRANCHES_DS && TRANCHES_D_AVANT == PISTE_DE_PLUS);

bool silencieux(const ds::Mesures& m) {
    return std::all_of(m.tranches.begin(), m.tranches.end(), [](const auto& t) { return t[0].crete <= 0 && t[1].crete <= 0; });
}

}  // namespace

// Les fils qui aident le fil du son : à cinq en tout, ils se partagent les huit pistes, chacun prenant la suivante dès
// qu'il en a fini une. Pas un par piste : un fil de plus que de cœurs rapides (quatre sur la plus petite puce) irait
// sur un cœur économe, deux à trois fois plus lent, et le fil du son l'attendrait (noyau/LISEZMOI.md, « Les fils »).
// Un téléphone, qui n'a que deux cœurs rapides, en demande un autre nombre au lancement (OptionsMoteur::fils).
constexpr int FILS_DE_PISTE = 4;

Moteur::Moteur(Serveur& serveur, const OptionsMoteur& options, std::unique_ptr<materiel::Sortie> sortie, std::unique_ptr<materiel::Midi> midi,
               std::unique_ptr<Export> exporte)
    : serveur_(serveur),
      avec_son_(options.avec_son),
      atelier_(OptionsAtelier{48000, options.fils > 0 ? std::min(options.fils, PISTES) : FILS_DE_PISTE, 1, true, options.comme_l_export, true, options.facteur}),
      passage_(atelier_, fil_, conducteur_.direct()),
      claviers_(std::move(midi), conducteur_.direct()),
      sortie_(std::move(sortie)),
      entree_(materiel::creer_entree(options.avec_son, *sortie_)),
      export_(std::move(exporte)),
      lieux_(options.plugins ? plugins::lieux(options.avec_son) : plugins::Lieux{}) {
    if (options.plugins) plugins::dire_a_l_export(lieux_);
    // Un moteur neuf : le projet par défaut, vide, que mène déjà le séquenceur Atelier.
    atelier_.mener(&conducteur_);
    atelier_.brancher(&vers_les_bras_);
    fil_.charger_menee(ds::ConsoleDS::projet_neuf(), {}, rang_);
    fil_.rappel().apport(&passage_);
    passage_.entree(arrivee_);
    fil_.rappel().a_zero(options.a_zero);
    serveur_.surveiller_aussi(claviers_.reveil(), [this] { claviers_.vider(); });     // la ronde fait le reste
    // La boucle de Cocoa, seulement tant qu'une fenêtre de plugin la demande ; et de quoi nous servir quand il la retient.
    serveur_.attente = [](std::span<pollfd> f, int delai) {
        return plugins::cocoa::demandee() ? plugins::cocoa::attendre(f, delai) : poll(f.data(), static_cast<nfds_t>(f.size()), delai);
    };
    serveur_.attendra = &Moteur::touche_aux_plugins;
    plugins::cocoa::servir({[this](bool occupe) { return serveur_.a_surveiller(occupe); }, [this](bool occupe) { return serveur_.entretemps(occupe); }});
    plugins::Rangement::quand_on_tourne([this](plugins::Plugin& p) { plugins_.suivre(p, vers_l_app()); });
}

void Moteur::suite(Atelier::Suite s, std::uint8_t quoi, std::uint8_t tranche, std::uint16_t rang, std::uint16_t id) {
    if (s == Atelier::Suite::inconnu) serveur_.envoyer(msg::Ignore{quoi, tranche, rang, id});
    else if (s == Atelier::Suite::hors_portee) serveur_.envoyer(msg::Erreur{msg::erreur::adresse, "hors de sa portée"});
}

// Une note ou une frappe pour une piste du côté Atelier.
void Moteur::jouer(std::uint8_t tranche, Sorte sorte, std::uint8_t note, std::uint16_t rang, double valeur) {
    Evenement e;
    e.sorte = sorte;
    e.tranche = tranche;
    e.note = note;
    e.rang = rang;
    e.valeur = valeur;
    atelier_.jouer(e);
}

Moteur::~Moteur() {
    plugins::Rangement::quand_on_tourne({});
    plugins::cocoa::servir({});
    serveur_.attente = nullptr;
    plugins::Rangement::Dire sans_le_dire;
    sans_le_dire.places = &places_;
    plugins_.fermer_les_fenetres(sans_le_dire);
    serveur_.surveiller_aussi(-1, {});
    serveur_.reveiller_pour(-1);
    ne_plus_ecouter();
    fermer();
    // Avant le fil de la console, qui attend peut-être qu'on la lui rende.
    export_->abandonner();
    if (impression_) unlink(impression_->vers.c_str());
    if (pretee_) fil_.reprendre();
}

void Moteur::recu(const msg::Message& m, std::uint16_t code) {
    // Un autre morceau s'ouvre, et il lui faut la console : l'export qui la tient s'arrête là.
    if (pretee_ && (std::holds_alternative<msg::ProjetDebut>(m) || std::holds_alternative<msg::DsProjet>(m)))
        abandonner_export("The export stopped: another song was opened");
    // Ce qui change le projet se garde tel quel : l'export le redira. (Un .sds, plus bas, s'il est lisible.)
    if (!std::holds_alternative<msg::DsProjet>(m)) (chantier_ ? chantier_->dit : dit_).noter(m);
    if (const auto* r = std::get_if<msg::Reglage>(&m)) {
        regler(r->tranche, {{r->rang, r->id, r->valeur}});
    } else if (const auto* l = std::get_if<msg::Reglages>(&m)) {
        regler(l->tranche, l->valeurs);
    } else if (const auto* ve = std::get_if<msg::Verrou>(&m)) {
        verrouiller(ve->tranche, numero_du_pas(*ve), ve->cible_rang, ve->cible_id, ve->valeur, ve->pose != 0);
    } else if (const auto* vf = std::get_if<msg::VerrouFrappe>(&m)) {
        verrouiller(vf->tranche, numero_du_pas(*vf), vf->cible_rang, vf->cible_id, vf->valeur, vf->pose != 0);
    } else if (const auto* vs = std::get_if<msg::VerrouScene>(&m)) {
        retenir(*vs);
    } else if (std::holds_alternative<msg::ProjetDebut>(m)) {
        chantier_.emplace();
        atelier_.projet_debut();
        // Tout repart des valeurs par défaut du registre, et non de celles du .sds : une piste qu'il
        // coupe, rétablie dans l'Atelier, s'entend.
        pour_chaque_defaut_de_la_console([this](std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double v) { regler(tranche, {{rang, id, v}}); });
    } else if (std::holds_alternative<msg::ProjetFin>(m)) {
        if (chantier_) finir_projet();
    } else if (const auto* p = std::get_if<msg::DsProjet>(&m)) {
        const std::vector<std::uint8_t>& sds = p->sds.octets;
        // La relecture a une mémoire à elle : au fil de la console, seul à appeler le cœur.
        const bool bon = chantier_ ? fil_.demander([&sds](ds::ConsoleDS&) { return ds::ConsoleDS::lisible(sds); }) : fil_.charger(sds, sons_);
        if (!bon) serveur_.envoyer(msg::Erreur{msg::erreur::projet_ds, "le projet de la DS est illisible"});
        else if (chantier_) {
            chantier_->sds = sds;
            chantier_->dit.noter(m);
        }
        else {
            // Le projet tel que la DS le joue : la console le mène elle-même, et ses cinq pistes sont de son
            // côté (remise à neuf par le chargement, elle les joue toutes). Le séquenceur Atelier se tait.
            atelier_mene_ = false;
            claviers_.tout_ici(true);
            au_sequenceur(sequence::Commande::Quoi::arreter);
            // Elles y sont ce qu'elles sont chez elle : le kit que le projet d'avant avait mis sur l'une d'elles s'en va.
            for (std::uint8_t piste = 0; piste < PISTES_DE_LA_DS; piste++) {
                atelier_.regler(piste, 0, reg::id::piste_sorte, 0);
                atelier_.regler(piste, 0, reg::id::piste_cote, 0);
            }
            // Un retour que le projet d'avant écoutait seul ferait taire la console, qu'on écoute.
            for (std::uint8_t retour = RETOUR_ECHO; retour <= RETOUR_REVERBE; retour++) atelier_.regler(retour, 0, reg::id::tranche_solo, 0);
            dire_place();       // au début, à l'arrêt, à son tempo
        }
    } else if (const auto* t = std::get_if<msg::Transport>(&m)) {
        const bool lecture = t->lecture != 0;
        const int mesure = t->mesure;
        if (lecture) deroulait_ = false;
        if (dort_) au_reveil_ = lecture;
        else if (lecture && !sonner()) return;
        if (atelier_mene_) au_sequenceur(lecture ? sequence::Commande::Quoi::lire : sequence::Commande::Quoi::arreter, mesure);
        else {
            if (lecture) atelier_.recommencer_les_mesures();
            fil_.faire([lecture, mesure](ds::ConsoleDS& c) {
                if (lecture) c.lire(mesure);
                else c.arreter();
            });
        }
    } else if (const auto* de = std::get_if<msg::LireDeroule>(&m)) {
        // Pendant l'écoute d'un .sds, c'est la console qui mène : elle n'a pas de déroulé.
        if (!atelier_mene_) serveur_.envoyer(msg::Ignore{1, 0, 0, code});
        else if (dort_ || sonner()) {
            au_reveil_ = dort_;
            deroulait_ = true;
            conducteur_.envoyer({.quoi = sequence::Commande::Quoi::lire_deroule, .pas = de->mesure, .rang = de->scene});
        }
    } else if (const auto* tenue = std::get_if<msg::PartieTenue>(&m)) {
        if (tenue->laquelle <= 2) au_sequenceur(sequence::Commande::Quoi::tenir, tenue->laquelle);
        else serveur_.envoyer(msg::Ignore{1, 0, 0, code});
    } else if (const auto* me = std::get_if<msg::Metronome>(&m)) {
        conducteur_.envoyer({.quoi = sequence::Commande::Quoi::metronome, .pas = me->decompte, .rang = me->clic, .valeur = std::isfinite(me->force) ? me->force : 0});
    } else if (const auto* sd = std::get_if<msg::SceneDeplacer>(&m)) {
        if (sd->de >= reg::nb::scenes || sd->vers >= reg::nb::scenes) return;
        (chantier_ ? chantier_->verrous : verrous_).deplacer_les_scenes([sd](int s) { return glisser(s, sd->de, sd->vers); });
        if (chantier_) {
            if (chantier_->morceau->deplacer_scene(sd->de, sd->vers)) regler(reg::tranche::morceau, {{0, reg::id::morceau_nb_scenes, static_cast<double>(sd->nombre)}});
            return;
        }
        conducteur_.envoyer({.quoi = sequence::Commande::Quoi::deplacer_scene, .pas = sd->vers, .rang = sd->de, .id = sd->nombre});
        // Celle où le morceau s'est arrêté a pu changer de rang.
        if (!est_ouverte_) dire_place();
    } else if (const auto* s = std::get_if<msg::Scene>(&m)) {
        if (atelier_mene_) au_sequenceur(sequence::Commande::Quoi::scene, s->scene);
        else fil_.faire([n = s->scene](ds::ConsoleDS& c) { c.scene(n); });
        // À l'arrêt elle part tout de suite ; sans sortie ouverte, rien d'autre ne le dirait.
        if (!est_ouverte_) dire_place();
    } else if (const auto* se = std::get_if<msg::SectionLancer>(&m)) {
        // Pendant l'écoute d'un .sds, c'est la console qui mène : ses scènes partent comme elle l'entend.
        if (!atelier_mene_) {
            serveur_.envoyer(msg::Ignore{1, 0, 0, code});
            return;
        }
        au_sequenceur(sequence::Commande::Quoi::section, se->scene);
        if (!est_ouverte_) dire_place();
    } else if (const auto* va = std::get_if<msg::PisteVariation>(&m)) {
        // Pendant l'écoute d'un .sds, c'est la console qui mène : elle n'en a pas.
        if (!atelier_mene_ || !est_piste(va->tranche) || (va->variation >= sequence::VARIATIONS && va->variation != 255)) {
            serveur_.envoyer(msg::Ignore{1, va->tranche, va->variation, code});
            return;
        }
        conducteur_.envoyer({.quoi = sequence::Commande::Quoi::variation, .tranche = va->tranche, .rang = va->variation});
        if (!est_ouverte_) dire_place();
    } else if (const auto* ca = std::get_if<msg::PisteCase>(&m)) {
        // Le silence s'est écrit après A à D : E à P viennent après lui.
        constexpr int SILENCE_DIT = 4;
        if (!atelier_mene_ || !est_piste(ca->tranche) || (ca->quoi > sequence::VARIATIONS && ca->quoi != 255)) {
            serveur_.envoyer(msg::Ignore{1, ca->tranche, ca->quoi, code});
            return;
        }
        const auto quoi = static_cast<std::uint16_t>(ca->quoi == 255 || ca->quoi < SILENCE_DIT ? ca->quoi : (ca->quoi == SILENCE_DIT ? sequence::Sequenceur::SILENCE : ca->quoi - 1));
        conducteur_.envoyer({.quoi = sequence::Commande::Quoi::une_case, .tranche = ca->tranche, .rang = quoi});
        if (!est_ouverte_) {
            // Partie tout de suite. La console note ce qui se coupe, comme pour une scène : l'export le suit.
            dire_place();
            fil_.faire([jouent = conducteur_.jouent()](ds::ConsoleDS& c) { c.coupures(jouent); });
        }
    } else if (const auto* n = std::get_if<msg::Note>(&m)) {
        if (n->velocite > 0 && !sonner()) return;
        if (!est_piste(n->tranche) || n->note > 127) return;
        noter(n->tranche, n->note, n->velocite);
        // Une machine la joue, de quelque côté que soit sa piste ; sa fin va aussi à la console, où elle a pu commencer.
        const bool machine = claviers_.est_une_machine(n->tranche);
        if (atelier_.cote_ds(n->tranche) && (!machine || n->velocite == 0)) fil_.faire([x = *n](ds::ConsoleDS& c) { c.note(x.tranche, x.note, x.velocite); });
        if (!atelier_.cote_ds(n->tranche) || machine) jouer(n->tranche, n->velocite > 0 ? Sorte::NoteJouee : Sorte::NoteRelachee, n->note, 0, n->velocite);
    } else if (const auto* f = std::get_if<msg::Frappe>(&m)) {
        frapper(PISTE_BATTERIE, f->fut, f->velocite);
    } else if (const auto* fp = std::get_if<msg::FrappePiste>(&m)) {
        frapper(fp->tranche, fp->fut, fp->velocite);
    } else if (std::holds_alternative<msg::ToutRelacher>(m)) {
        fil_.faire([](ds::ConsoleDS& c) { c.tout_relacher(); });
        for (const std::uint8_t piste : LES_PISTES) jouer(piste, Sorte::Arret, 0, 0, 0);
    } else if (const auto* ef = std::get_if<msg::Effet>(&m)) {
        suite(atelier_.poser_effet(ef->tranche, ef->emplacement, ef->sorte), 2, ef->tranche, ef->emplacement, ef->sorte);
        aux_plugins(m);
    } else if (const auto* ed = std::get_if<msg::EffetDeplacer>(&m)) {
        suite(atelier_.deplacer_effet(ed->tranche, ed->de, ed->vers), 2, ed->tranche, ed->de, 0);
        aux_plugins(m);
    } else if (const auto* sy = std::get_if<msg::PisteSynthe>(&m)) {
        suite(atelier_.poser_synthe(sy->tranche, sy->present != 0), 0, sy->tranche, RANG_DU_SYNTHE, 0);
        aux_plugins(m);
    } else if (std::holds_alternative<msg::Plugin>(m) || std::holds_alternative<msg::PluginEtat>(m) || std::holds_alternative<msg::PluginTenir>(m) ||
               std::holds_alternative<msg::PluginEtatCharger>(m)) {
        aux_plugins(m);
    } else if (const auto* bl = std::get_if<msg::PluginBoutonsLire>(&m)) {
        plugins_.lire_les_boutons(bl->tranche, bl->emplacement);
    } else if (const auto* vl = std::get_if<msg::PluginValeurLire>(&m)) {
        const plugins::cocoa::Pendant ici;
        if (const auto v = plugins_.valeur(vl->tranche, vl->emplacement, vl->bouton, vl->valeur)) serveur_.envoyer(*v);
    } else if (const auto* ee = std::get_if<msg::EcouteEffets>(&m)) {
        effets_ = ee->tranche < TRANCHES ? ee->tranche : -1;
        atelier_.ecouter_les_effets(effets_);
    } else if (const auto* em = std::get_if<msg::EcouteMesures>(&m)) {
        mesurer(*em);
    } else if (std::holds_alternative<msg::PluginOuvrir>(m) || std::holds_alternative<msg::PluginFermer>(m)) {
        aux_fenetres(m);
    } else if (const auto* pe = std::get_if<msg::PluginEtatLire>(&m)) {
        lire_un_etat(*pe);
    } else if (const auto* pl = std::get_if<msg::PluginsLire>(&m)) {
        liste_demandee_ = true;
        ouvrir_la_liste();
        chercher_les_plugins(pl->refaire != 0);
    } else if (const auto* fi = std::get_if<msg::Fil>(&m)) {
        suite(atelier_.poser_fil(fi->tranche, fi->rang, fi->source, fi->cible_rang, fi->cible_id), 0, fi->tranche, fi->rang, fi->cible_id);
    } else if (const auto* ld = std::get_if<msg::LfoDessin>(&m)) {
        // Le dessin d'un LFO : gardé par le moteur Atelier pour le LFO de ce rang (S12 le joue).
        std::vector<Dessin::Point> points;
        for (const msg::Point& pt : ld->points) points.push_back({pt.x, pt.y, pt.courbe});
        const bool trop = points.size() > Dessin::POINTS_MAX;
        suite(trop ? Atelier::Suite::hors_portee : atelier_.dessiner(ld->tranche, ld->lfo, points.data(), static_cast<int>(points.size())), 1,
              ld->tranche, ld->lfo, 0);
    } else if (const auto* mo = std::get_if<msg::Molette>(&m)) {
        // Un « pas un nombre » passerait les bornes, et la piste qui le module n'en reviendrait pas.
        suite(atelier_.molette(mo->tranche, mo->quoi, std::isfinite(mo->valeur) ? mo->valeur : 0), 0, mo->tranche, mo->quoi, 0);
    } else if (std::holds_alternative<msg::SortiesLire>(m)) {
        dire_sorties();
    } else if (const auto* o = std::get_if<msg::Sortie>(&m)) {
        // Ouverte tout de suite : c'est ainsi qu'on sait si elle marche, et à quelle fréquence. Sinon on
        // garde celle d'avant.
        const materiel::Choix avant = choix_;
        const bool sonnait = est_ouverte_;
        choix_ = {o->id, std::isfinite(o->frequence) ? std::max(o->frequence, 0.0) : 0, o->bloc};
        // En veille, ou la console prêtée : c'est à la prochaine ouverture qu'elle se prendra.
        if (!dort_ && !pretee_ && !ouvrir(choix_)) {
            choix_ = avant;
            if (sonnait) ouvrir(choix_);
        }
        dire_sorties();
    } else if (const auto* ec = std::get_if<msg::Ecoute>(&m)) {
        ecouter(*ec);
    } else if (const auto* fo = std::get_if<msg::FutOndeLire>(&m)) {
        const auto son = echantillons_.find({fo->tranche, fo->fut});
        ondes_.demander(*fo, son != echantillons_.end() ? son->second : nullptr);
        serveur_.reveiller_pour(ondes_.reveil());
    } else if (const auto* li = std::get_if<msg::LiveDose>(&m)) {
        doser(*li, code);
    } else if (const auto* vi = std::get_if<msg::LiveViser>(&m)) {
        viser(*vi, code);
    } else if (const auto* ax = std::get_if<msg::LiveAxe>(&m)) {
        incliner(*ax, code);
    } else if (const auto* at = std::get_if<msg::Attraper>(&m)) {
        attraper(at->jeton, at->mesures, -1);
    } else if (const auto* ap = std::get_if<msg::AttraperPiste>(&m)) {
        attraper(ap->jeton, ap->mesures, ap->tranche);
    } else if (const auto* fr = std::get_if<msg::FutRouler>(&m)) {
        // Le lâcher passe toujours ; le prendre ouvre la carte, comme une frappe.
        if (!est_piste(fr->tranche) || fr->fut >= FUTS) return;
        if (fr->pas > 0 && ((futs_.kits() >> fr->tranche & 1) == 0 || !atelier_mene_ || !sonner())) return;
        conducteur_.envoyer({.quoi = sequence::Commande::Quoi::rouler, .tranche = fr->tranche, .pas = fr->pas, .rang = fr->fut,
                             .valeur = static_cast<double>(fr->velocite)});
    } else if (const auto* ech = std::get_if<msg::FutEchantillon>(&m)) {
        echantillonner(*ech);
    } else if (const auto* es = std::get_if<msg::FutEchantillonSerre>(&m)) {
        echantillonner(*es);
    } else if (std::holds_alternative<msg::SampleSerrer>(m) || std::holds_alternative<msg::SampleDeplier>(m)) {
        ranger_un_sample(m);
    } else if (const auto* im = std::get_if<msg::PisteImprimee>(&m)) {
        // Décodée ici : huit secondes en prennent six millièmes.
        auto boucle = boucle_du(*im);
        if (!boucle && !im->octets.octets.empty()) serveur_.envoyer(msg::Erreur{msg::erreur::impression, "une boucle imprimée illisible"});
        else {
            const bool la = boucle != nullptr;
            suite(atelier_.boucle(im->tranche, im->variation, std::move(boucle)), 1, im->tranche, im->variation, 0);
            if (chantier_) chantier_->morceau->imprimer(im->tranche, im->variation, la);
            else conducteur_.envoyer({.quoi = sequence::Commande::Quoi::imprimer, .tranche = im->tranche, .rang = im->variation, .valeur = la ? 1.0 : 0.0});
        }
    } else if (const auto* sl = std::get_if<msg::SonLab>(&m)) {
        prendre_un_son(*sl);
    } else if (const auto* ps = std::get_if<msg::PisteSon>(&m)) {
        suite(atelier_.son_de_piste(ps->tranche, son_de_la_piste(*ps, chantier_ ? chantier_->sons : sons_)), 1, ps->tranche, 0, 0);
    } else if (const auto* e = std::get_if<msg::Exporter>(&m)) {
        lancer_export(*e, false);
    } else if (const auto* xd = std::get_if<msg::ExporterDeroule>(&m)) {
        lancer_export({xd->chemin, xd->quoi, xd->format, xd->frequence, 0}, true);
    } else if (const auto* ip = std::get_if<msg::Imprimer>(&m)) {
        imprimer(ip->jeton, ip->tranche, ip->variations, ip->impulsions, ip->projet.octets);
    } else if (const auto* il = std::get_if<msg::ImprimerLettres>(&m)) {
        imprimer(il->jeton, il->tranche, il->variations, il->impulsions, il->projet.octets);
    } else if (!recu_midi(m) && !recu_entree(m)) {
        // Un message d'une fiche à venir, ou d'un code inconnu : noté, jamais une erreur.
        serveur_.envoyer(msg::Ignore{1, 0, 0, code});
    }
}

// Un son du Lab. Il se relit ici, dans le fil des ordres : un mégaoctet prend quelques millisecondes.
void Moteur::prendre_un_son(const msg::SonLab& m) {
    std::shared_ptr<const ds::SonDuLab> son;
    if (!m.octets.octets.empty()) {
        son = ds::SonDuLab::lire(m.octets.octets);
        if (!son) serveur_.envoyer(msg::Erreur{msg::erreur::son_lab, "un son du Lab illisible : " + m.nom});
    }
    (chantier_ ? chantier_->sons : sons_).poser(m.nom, std::move(son));
}

// Le sample d'un fût. Il se prépare ici, ses copies filtrées comprises : quelques dizaines de millisecondes au plus.
template <typename Sample>
void Moteur::echantillonner(const Sample& m) {
    if (!est_piste(m.tranche) || m.fut >= FUTS) {
        serveur_.envoyer(msg::Erreur{msg::erreur::adresse, "un sample hors d'un kit"});
        return;
    }
    std::shared_ptr<const batterie::Echantillon> son;
    if (!m.octets.octets.empty()) {
        son = echantillon_du(m);
        if (!son) {
            serveur_.envoyer(msg::Erreur{msg::erreur::echantillon, "un sample illisible : " + m.nom});
            return;
        }
    }
    Echantillons& ou = chantier_ ? chantier_->echantillons : echantillons_;
    if (son) ou[{m.tranche, m.fut}] = son;
    else ou.erase({m.tranche, m.fut});
    suite(atelier_.echantillon(m.tranche, m.fut, std::move(son)), 1, m.tranche, m.fut, 0);
}

void Moteur::ranger_un_sample(const msg::Message& m) {
    ranges_.push_back(std::async(std::launch::async, [m]() -> msg::Message {
        if (const auto* s = std::get_if<msg::SampleSerrer>(&m)) {
            impression::Serre r = impression::serrer(s->octets.octets, s->frequence, s->canaux);
            return msg::SampleSerre{s->jeton, r.trames, r.tete, {std::move(r.octets)}};
        }
        const auto& d = std::get<msg::SampleDeplier>(m);
        msg::SampleDeplie r{d.jeton, {}};
        for (const std::int16_t x : impression::deplier(d.octets.octets, d.canaux, d.trames, d.tete)) {
            r.octets.octets.push_back(static_cast<std::uint8_t>(x));
            r.octets.octets.push_back(static_cast<std::uint8_t>(static_cast<std::uint16_t>(x) >> 8));
        }
        return r;
    }));
}

int Moteur::donner_les_ranges(int delai) {
    constexpr int REGARDER = 8;         // en millisecondes
    // Un à la fois : le précédent est parti en entier (ATTENTE_MAX, serveur.cpp).
    while (!ranges_.empty() && serveur_.libre() && ranges_.front().wait_for(milliseconds(0)) == std::future_status::ready) {
        const msg::Message m = ranges_.front().get();
        ranges_.erase(ranges_.begin());
        if (const auto* s = std::get_if<msg::SampleSerre>(&m)) serveur_.envoyer(*s);
        else serveur_.envoyer(std::get<msg::SampleDeplie>(m));
    }
    return ranges_.empty() ? delai : (delai < 0 ? REGARDER : std::min(delai, REGARDER));
}

// Un pad, dans le kit de cette piste. Une piste qui n'en est pas un n'en fait rien, et la carte ne s'ouvre pas pour elle.
void Moteur::frapper(std::uint8_t tranche, std::uint8_t fut, std::uint8_t velocite) {
    if (!est_piste(tranche) || (futs_.kits() >> tranche & 1) == 0) return;
    if (velocite > 0 && !sonner()) return;
    noter(tranche, fut, velocite);
    if (atelier_.cote_ds(tranche) && !claviers_.est_une_machine(tranche)) fil_.faire([fut, velocite](ds::ConsoleDS& c) { c.frapper(fut, velocite); });
    else if (velocite > 0 && fut < FUTS) jouer(tranche, Sorte::Frappe, 0, fut, velocite);
}

// Des réglages reçus ensemble partent ensemble au séquenceur : ils y sont pris au même tour.
void Moteur::regler(std::uint8_t tranche, const std::vector<msg::Valeur>& valeurs) {
    std::vector<sequence::Commande> commandes;
    for (const msg::Valeur& v : valeurs) regler(tranche, v.rang, v.id, v.valeur, commandes);
    conducteur_.envoyer(commandes);
    if (chantier_) return;
    if (!est_ouverte_) {
        // Carte fermée, tout ordre se fait avant qu'on ne lise les coupures : rien à retenir. Mais aucune place
        // ne les dira : l'app l'apprend ici. (Pendant l'écoute d'un .sds, c'est la console qui mène.)
        const bool une_coupure = std::any_of(commandes.begin(), commandes.end(), [](const sequence::Commande& c) {
            return (c.id == reg::id::tranche_muet && est_piste(c.tranche)) || (c.id == reg::id::fut_jeu_muet && c.tranche == PISTE_BATTERIE);
        });
        if (une_coupure && atelier_mene_) dire_ce_qui_joue(jouent_maintenant());
        const bool une_variation = std::any_of(commandes.begin(), commandes.end(), [](const sequence::Commande& c) {
            return c.id == reg::id::motif_depart || (c.id >= reg::id::scene_variation_accords && c.id <= reg::id::scene_variation_piste8);
        });
        if (une_variation && atelier_mene_) {
            conducteur_.a_l_arret();
            dire_les_variations(conducteur_.place());
        }
        return;
    }
    for (const sequence::Commande& c : commandes) {
        // Un retour ou le général coupé ne regarde que le mixage : son rang serait ici celui d'un fût.
        if (c.id == reg::id::tranche_muet && !est_piste(c.tranche)) continue;
        // Ces cibles sont les fûts de la batterie : ceux d'un autre kit ne suivent que leur réglage.
        if (c.id == reg::id::fut_jeu_muet && c.tranche != PISTE_BATTERIE) continue;
        if (c.id == reg::id::tranche_muet) coupures_.push_back({conducteur_.ordres(), cible_de_piste(c.tranche), c.valeur >= 0.5});
        else if (c.id == reg::id::fut_jeu_muet) coupures_.push_back({conducteur_.ordres(), CIBLE_FUT + c.rang, c.valeur >= 0.5});
    }
}

void Moteur::regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur, std::vector<sequence::Commande>& au_sequenceur) {
    const reg::Reglage* r = reg::trouver(id);
    if (r == nullptr) {
        serveur_.envoyer(msg::Ignore{0, tranche, rang, id});
        return;
    }
    if (!reg::adresse_valide(*r, tranche, rang)) {
        serveur_.envoyer(msg::Erreur{msg::erreur::adresse, std::string("hors de sa portée : ") + r->id});
        return;
    }
    // Le moteur Atelier prend tout ce qu'il joue, le séquenceur ce qu'il lit ; la console DS, ce qu'elle
    // sait suivre.
    const double v = reg::borner(*r, valeur);
    const EcouteDesFuts::Prises prises = (chantier_ ? chantier_->futs : futs_).pour_les_pistes(tranche, rang, id, v);
    for (const msg::Valeur& p : prises) atelier_.regler(tranche, p.rang, p.id, p.valeur);
    if (id == reg::id::piste_sorte && !chantier_) claviers_.kits(futs_.kits());
    if (id == reg::id::macro_valeur) tourner(tranche, static_cast<std::uint8_t>(rang), v);
    if (!chantier_ && id == reg::id::piste_machine) claviers_.machine(tranche, v != 0, claviers_.canal(tranche));
    if (!chantier_ && id == reg::id::piste_canal) claviers_.machine(tranche, claviers_.est_une_machine(tranche), static_cast<std::uint8_t>(v - 1));
    if (const int place = place_du_reglage(id); place >= 0) (chantier_ ? chantier_->plugins : plugins_).regler(tranche, static_cast<std::uint8_t>(rang), place, v);
    if (chantier_) chantier_->morceau->regler(tranche, rang, id, v);
    else if (id == reg::id::morceau_horloge) claviers_.suivre(v != 0);
    accorder_la_gamme(id, v);
    if (!chantier_) au_sequenceur.push_back({.quoi = sequence::Commande::Quoi::regler, .tranche = tranche, .rang = rang, .id = id, .valeur = v});
    for (const msg::Valeur& p : prises)
        if (auto ordre = ordre_a_la_console(tranche, p.rang, p.id, p.valeur)) ordonner(std::move(ordre));
}

// Un geste du live. Rien n'en va au projet, ni à l'export ; il n'ouvre pas la carte : seul, il ne fait rien entendre.
void Moteur::doser(const msg::LiveDose& l, std::uint16_t code) {
    if (l.geste >= reg::geste::NOMBRE) {
        serveur_.envoyer(msg::Ignore{1, 0, l.geste, code});
        return;
    }
    // Energy est le seul geste signé.
    const bool energie = l.geste == reg::geste::energie;
    const double dose = std::isfinite(l.dose) ? std::clamp(static_cast<double>(l.dose), energie ? -1.0 : 0.0, 1.0) : 0;
    if (energie || l.geste == reg::geste::break_ || l.geste == reg::geste::roulement || l.geste == reg::geste::relance)
        conducteur_.envoyer({.quoi = sequence::Commande::Quoi::doser, .rang = l.geste, .valeur = dose});
    else atelier_.doser(l.geste, dose);
}

// Les pistes d'un geste, et ce que fait son doigt (S513) : comme sa dose, à qui le fait.
void Moteur::viser(const msg::LiveViser& v, std::uint16_t code) {
    if (v.geste >= reg::geste::NOMBRE || v.geste == reg::geste::relance || v.geste == reg::geste::energie) {
        serveur_.envoyer(msg::Ignore{1, 0, v.geste, code});
        return;
    }
    if (v.geste == reg::geste::break_ || v.geste == reg::geste::roulement)
        conducteur_.envoyer({.quoi = sequence::Commande::Quoi::viser, .pas = v.pistes, .rang = v.geste});
    else atelier_.viser(v.geste, v.pistes);
}

void Moteur::incliner(const msg::LiveAxe& a, std::uint16_t code) {
    if (!live::Live::a_des_axes(a.geste) || a.axe > 1) {
        serveur_.envoyer(msg::Ignore{1, a.axe, a.geste, code});
        return;
    }
    atelier_.incliner(a.geste, a.axe, static_cast<double>(a.valeur));
}

// Ce qui vient de passer (S511). La réponse part tout de suite, et le son après elle, un morceau à chaque ronde.
void Moteur::attraper(std::uint32_t jeton, int mesures, int tranche) {
    const live::Filet* filet = atelier_.filet();
    boucle_.emplace(filet != nullptr ? filet->attraper(mesures, tranche) : live::Attrapee{}, jeton);
    serveur_.envoyer(boucle_->annonce());
    if (const auto mesure = boucle_->mesure()) serveur_.envoyer(*mesure);
}

// Seulement quand l'app a lu ce qui précède, et assez tôt pour qu'elle l'ait lu avant la télémétrie qui vient : celle-ci ne
// l'attend jamais. (Sans app, un essai l'écoute.)
int Moteur::donner_la_boucle(int delai) {
    if (!boucle_) return delai;
    constexpr int PRESSE = 8;           // en millisecondes : une boucle passe en deux dixièmes de seconde
    constexpr milliseconds LE_LIRE(12);
    const bool a_temps = !est_ouverte_ || std::chrono::steady_clock::now() - envoi_ < CADENCE - LE_LIRE;
    if (!serveur_.app_la() || (serveur_.libre() && a_temps)) {
        if (msg::AttrapeeSon m; boucle_->suivant(m)) serveur_.envoyer(m);
        else boucle_.reset();
    }
    return !boucle_ ? delai : (delai < 0 ? PRESSE : std::min(delai, PRESSE));
}

// Un pas verrouille un réglage de sa piste. Celui-ci peut viser un effet qui n'est pas là : il attend. De même un pas de
// l'instrument d'une piste qui est un kit, ou la frappe d'un kit qui n'est qu'un instrument.
void Moteur::verrouiller(std::uint8_t tranche, std::optional<std::uint16_t> numero, std::uint16_t cible_rang, std::uint16_t cible_id, double valeur, bool pose) {
    const reg::Reglage* r = reg::trouver(cible_id);
    if (r == nullptr) {
        serveur_.envoyer(msg::Ignore{0, tranche, cible_rang, cible_id});
        return;
    }
    int voie = 0, pas = 0;
    if (!reg::adresse_valide(*r, tranche, cible_rang) || !numero || !sequence::Morceau::situer(tranche, *numero, voie, pas) ||
        !sequence::Morceau::a_lui(*r, sequence::est_un_fut(voie))) {
        serveur_.envoyer(msg::Erreur{msg::erreur::adresse, std::string("un verrou hors de sa portée : ") + r->id});
        return;
    }
    if (!r->se_verrouille) {
        serveur_.envoyer(msg::Erreur{msg::erreur::adresse, std::string("ce réglage ne se verrouille pas : ") + r->id});
        return;
    }
    ranger({tranche, *numero, cible_rang, cible_id}, valeur, pose);
}

void Moteur::retenir(const msg::VerrouScene& v) {
    const reg::Reglage* r = reg::trouver(v.cible_id);
    if (r == nullptr) {
        serveur_.envoyer(msg::Ignore{0, v.tranche, v.cible_rang, v.cible_id});
        return;
    }
    if (v.scene >= reg::nb::scenes || !est_piste(v.tranche) || !reg::adresse_valide(*r, v.tranche, v.cible_rang) || !r->se_verrouille ||
        (v.tranche == reg::tranche::batterie && !sequence::Morceau::a_lui(*r, true))) {
        serveur_.envoyer(msg::Erreur{msg::erreur::adresse, std::string("une scène ne retient pas ce réglage : ") + r->id});
        return;
    }
    ranger({v.tranche, static_cast<std::uint16_t>(Verrous::SCENE + v.scene), v.cible_rang, v.cible_id}, v.valeur, v.pose != 0);
}

void Moteur::ranger(const Verrous::Adresse& ou, double valeur, bool pose) {
    // Au séquenceur, ou au morceau qui se construit.
    auto donner = [this](bool poser, const Verrous::Adresse& la, double v) {
        const auto& [t, pas_, rang, id] = la;
        if (pas_ >= Verrous::SCENE) {
            const auto scene = static_cast<std::uint16_t>(pas_ - Verrous::SCENE);
            if (!chantier_) {
                conducteur_.envoyer({.quoi = poser ? sequence::Commande::Quoi::retenir : sequence::Commande::Quoi::oublier,
                                     .tranche = t, .pas = scene, .rang = rang, .id = id, .valeur = v});
            } else if (poser) chantier_->morceau->retenir(scene, t, rang, id, v);
            else chantier_->morceau->oublier(scene, t, rang, id);
        } else if (!chantier_) {
            conducteur_.envoyer({.quoi = poser ? sequence::Commande::Quoi::verrouiller : sequence::Commande::Quoi::deverrouiller,
                                 .tranche = t, .pas = pas_, .rang = rang, .id = id, .valeur = v});
        } else if (poser) chantier_->morceau->verrouiller(t, pas_, rang, id, v);
        else chantier_->morceau->deverrouiller(t, pas_, rang, id);
    };
    Verrous& verrous = chantier_ ? chantier_->verrous : verrous_;
    if (pose) {
        if (verrous.poser(ou, valeur)) donner(true, ou, valeur);
        return;
    }
    std::optional<Verrous::Verrou> prochain;
    if (verrous.relacher(ou, prochain)) donner(false, ou, 0);
    if (prochain) donner(true, prochain->ou, prochain->valeur);
}

// Des verrous de plus n'ont pas de place : l'app l'apprend, une fois pour tous ceux d'un même envoi.
void Moteur::dire_les_verrous() {
    const std::size_t n = verrous_.en_attente();
    if (n > verrous_dits_)
        serveur_.envoyer(msg::Erreur{msg::erreur::verrous, std::to_string(n) + " verrous de trop : le morceau en garde " + std::to_string(sequence::Morceau::VERROUS)});
    verrous_dits_ = n;
}

// Le garde-fou (noyau/garde.h) a écarté ce qui n'était pas du son : l'app l'apprend, une fois par seconde au plus pour
// une tranche. Ce qui arrive entre-temps attend son tour.
void Moteur::dire_les_ecarts() {
    const Heure maintenant = std::chrono::steady_clock::now();
    for (int t = 0; t < TRANCHES; t++) {
        Heure& dit = ecarts_dits_[static_cast<std::size_t>(t)];
        if (dit != Heure{} && maintenant - dit < std::chrono::seconds(1)) continue;
        const std::uint8_t ou = atelier_.prendre_pannes(t);
        if (ou == 0) continue;
        dit = maintenant;
        serveur_.envoyer(msg::SonEcarte{static_cast<std::uint8_t>(t), static_cast<std::uint8_t>((ou & garde::INSTRUMENT) != 0 ? 0 : ((ou & garde::EFFETS) != 0 ? 1 : 2))});
    }
}

// Un ordre au séquenceur. La carte fermée, il se fait tout de suite, et la console note les coupures qui
// en viennent (une scène choisie à l'arrêt) : l'export les suit.
void Moteur::au_sequenceur(sequence::Commande::Quoi quoi, int rang) {
    conducteur_.envoyer({.quoi = quoi, .rang = static_cast<std::uint16_t>(rang)});
    if (est_ouverte_) return;
    conducteur_.a_l_arret();
    if (quoi == sequence::Commande::Quoi::scene || quoi == sequence::Commande::Quoi::section) fil_.faire([jouent = conducteur_.jouent()](ds::ConsoleDS& c) { c.coupures(jouent); });
}

void Moteur::ordonner(std::function<void(ds::ConsoleDS&)> ordre) {
    if (chantier_) chantier_->reglages.push_back(std::move(ordre));
    else fil_.faire(std::move(ordre));
}

// Le projet construit à côté prend la place de celui qui jouait. Sans .sds, la console est vide : celui
// du projet d'avant ne doit pas rester. Le morceau part avant les tranches : « lire », qui viendra après
// elles, ne peut alors pas se faire sans elles (Meneur::voir_les_ordres).
void Moteur::finir_projet() {
    Chantier c = std::move(*chantier_);
    chantier_.reset();
    const bool sans_ds = c.sds.empty();
    const double tempo = c.morceau->tempo_de(0);
    sons_ = std::move(c.sons);
    fil_.charger_menee(sans_ds ? ds::ConsoleDS::projet_neuf() : std::move(c.sds), sons_, rang_ + 1);
    for (auto& r : c.reglages) fil_.faire(std::move(r));
    atelier_mene_ = true;
    dit_ = std::move(c.dit);
    futs_ = c.futs;
    echantillons_ = std::move(c.echantillons);
    {
        const plugins::cocoa::Pendant ici;
        plugins_.fermer_les_fenetres(vers_l_app());
        plugins_ = std::move(c.plugins);
    }
    jouent_ = sequence::TOUTES & ~static_cast<std::uint32_t>(c.morceau->muets);
    coupures_.clear();
    verrous_ = std::move(c.verrous);
    verrous_dits_ = 0;
    claviers_.tout_ici(false);
    claviers_.suivre(c.morceau->externe);
    claviers_.gamme(gamme_ = c.gamme);
    claviers_.kits(futs_.kits());
    for (const std::uint8_t t : LES_PISTES) claviers_.machine(t, c.morceau->est_une_machine(t), c.morceau->canaux[t]);
    conducteur_.direct().dehors().morceau_neuf();
    sequence::Place place;
    place.tempo = tempo;
    for (std::size_t i = 0; i < LES_PISTES.size(); i++) place.variations[i].joue = static_cast<std::int8_t>(c.morceau->variation_de(LES_PISTES[i], 0));
    // Une page qui redit son projet a pu oublier ce qu'elle en savait : ce qu'on dira sera neuf.
    if (variations_dites_ != variations_de({})) variations_dites_ = {};
    if (tours_dits_ != tours_de({})) tours_dits_ = {};
    rang_ = conducteur_.charger(std::move(c.morceau));
    atelier_.projet_fin();
    // Le fil du son a pu prendre le morceau avant ses tranches : ce que retient sa scène leur est redit.
    conducteur_.envoyer({.quoi = sequence::Commande::Quoi::redire});
    // Au début, à l'arrêt : c'est ce que le séquenceur dira aussi, au tour qui vient.
    place_ = place;
    a_entendre_.clear();
    dire_place();
    jouent_suite_dit_ = {};
    jouent_dit_ = {};           // un projet : l'app veut le savoir, même si rien n'a changé
    dire_ce_qui_joue(jouent_);
    dire_les_variations(place_);
}

bool Moteur::sonner() {
    if (dort_) return false;
    if (pretee_) {
        serveur_.envoyer(msg::Erreur{msg::erreur::sortie, "Nothing can play while this song is being exported"});
        return false;
    }
    derniere_vie_ = std::chrono::steady_clock::now();
    // Prise par le système depuis la dernière ronde : ce qui jouait s'arrête, avant ce qu'on demande.
    if (est_ouverte_ && sortie_->suspendue()) interrompre();
    return est_ouverte_ || ouvrir(choix_);
}

bool Moteur::ouvrir(const materiel::Choix& choix) {
    fermer();
    std::string pourquoi;
    if (!sortie_->ouvrir(choix, ouverte_, pourquoi)) {
        serveur_.envoyer(msg::Erreur{msg::erreur::sortie, pourquoi});
        return false;
    }
    fil_.ouvrir(ouverte_.frequence, ouverte_.bloc, avec_son_);
    atelier_.console(static_cast<int>(fil_.retard()));      // l'autre côté l'attendra
    // Aucun rappel ne tourne : le moteur Atelier se met à la fréquence de la carte, et ses fils entrent
    // dans son groupe de travail.
    atelier_.a_l_arret();
    conducteur_.a_l_arret();
    atelier_.frequence(ouverte_.frequence);
    conducteur_.frequence(ouverte_.frequence);
    jouent_ = conducteur_.jouent();
    coupures_.clear();
    passage_.repartir(ouverte_);
    arrivee_.sortie(ouverte_);
    conducteur_.direct().repartir(ouverte_.frequence, ouverte_.retard, static_cast<std::uint32_t>(atelier_.retard()));
    atelier_.equipe().rejoindre(sortie_->groupe(), avec_son_ ? ouverte_.bloc / ouverte_.frequence : 0);
    // Un fil resté hors du groupe calcule quand même, mais sans que le système le sache au service de la carte :
    // l'app le dit, plutôt que de laisser un décrochage sans explication.
    if (const int hors = atelier_.equipe().hors_du_groupe(); hors > 0)
        serveur_.envoyer(msg::FilsDuSon{static_cast<std::uint8_t>(atelier_.equipe().fils()), static_cast<std::uint8_t>(hors)});
    if (!sortie_->demarrer(fil_.rappel(), pourquoi)) {
        atelier_.equipe().rejoindre(nullptr, 0);
        fil_.fermer();
        serveur_.envoyer(msg::Erreur{msg::erreur::sortie, pourquoi});
        return false;
    }
    est_ouverte_ = true;
    derniere_vie_ = std::chrono::steady_clock::now();
    return true;
}

void Moteur::fermer() {
    if (!est_ouverte_) return;
    // Le son descend d'abord : fermée d'un coup, la carte claquerait. Partie (débranchée), elle
    // n'appelle plus rien : on ne l'attend pas longtemps.
    fil_.rappel().couper(true);
    for (int i = 0; i < 50 && !fil_.rappel().eteint(); i++) std::this_thread::sleep_for(milliseconds(2));
    sortie_->fermer();
    atelier_.equipe().rejoindre(nullptr, 0);
    fil_.fermer();
    est_ouverte_ = false;
}

void Moteur::veiller(bool dort) {
    if (dort == dort_) return;
    dort_ = dort;
    if (dort) {
        // Quelque chose s'entendait à la dernière ronde, ou vient d'être demandé.
        au_reveil_ = est_ouverte_ && std::chrono::steady_clock::now() - derniere_vie_ < VIENT_DE_SONNER;
        fermer();
        claviers_.carte(false);
        // Endormi, rien n'écoute non plus : l'app le sait, et le rouvrira si elle en veut encore.
        if (ecoute_) fermer_l_entree(materiel::RefusEntree::aucun);
    } else if (std::exchange(au_reveil_, false)) {
        sonner();
    }
}

void Moteur::transport(bool lire) {
    if (!lire) return recu(msg::Transport{0, 0}, 0);
    if (lit_) return;
    veiller(false);
    if (!deroulait_ || !atelier_mene_) return recu(msg::Transport{1, 0}, 0);
    // D'où il s'est arrêté ; du début, s'il était allé au bout.
    const sequence::Deroule& d = place_.deroule;
    msg::LireDeroule de{0, 0};
    if (!d.fini && d.mesures > 0) de = {static_cast<std::uint8_t>(d.scene), static_cast<std::uint16_t>(d.pas / 16)};
    recu(de, 0);
}

void Moteur::interrompre() {
    fermer();
    claviers_.carte(false);
    arreter_sans_carte();
}

void Moteur::arreter_sans_carte() {
    if (atelier_mene_) au_sequenceur(sequence::Commande::Quoi::arreter);
    else fil_.faire([](ds::ConsoleDS& c) { c.arreter(); });
    dire_place();
}

// Où l'on en est, tout de suite, même sans sortie ouverte.
void Moteur::dire_place() {
    if (pretee_ && !atelier_mene_) return;      // la console n'est pas là pour le dire, et elle n'a pas bougé
    if (atelier_mene_) {
        // La carte fermée, tout est fait, et rien d'autre ne le dirait.
        std::uint32_t jouent = 0;
        if (!est_ouverte_) {
            jouent = jouent_maintenant();
            place_ = conducteur_.place();
        }
        position_ = position_de(place_);
        lit_ = place_.lecture;
        serveur_.envoyer(position_);
        if (deroule_a_dire()) serveur_.envoyer(deroule_de(deroule_dit_ = place_.deroule));
        if (!est_ouverte_) {
            dire_ce_qui_joue(jouent);
            dire_les_variations(place_);
        }
        return;
    } else {
        position_ = position_de(fil_.demander([](ds::ConsoleDS& c) { return c.place(); }));
        lit_ = position_.lecture != 0;
    }
    serveur_.envoyer(position_);
}

// Les places que le séquenceur a dites depuis, la dernière des coupures comprise.
void Moteur::noter_les_places() {
    sequence::PlaceDite p;
    while (conducteur_.relever(p)) {
        if (p.projet != rang_) continue;
        a_entendre_.push_back(p);
        jouent_ = p.jouent;
        while (!coupures_.empty() && coupures_.front().ordre <= p.ordres) coupures_.pop_front();
    }
}

std::uint32_t Moteur::jouent_maintenant() {
    if (!est_ouverte_) {
        // Personne d'autre ne lit le séquenceur : tout s'y fait ici.
        conducteur_.a_l_arret();
        coupures_.clear();
        return jouent_ = conducteur_.jouent();
    }
    noter_les_places();
    std::uint32_t j = jouent_;
    for (const Coupure& c : coupures_) j = c.coupee ? j & ~(1u << c.cible) : j | 1u << c.cible;
    return j;
}

void Moteur::entendre_la_place() {
    // Ce que le séquenceur décide à une trame sort du moteur avec son retard, le même des deux côtés ; puis
    // vient celui de la carte.
    noter_les_places();
    const std::uint64_t retard = ouverte_.retard + static_cast<std::uint64_t>(atelier_.retard()), ici = atelier_.trames();
    for (; !a_entendre_.empty() && a_entendre_.front().trame + retard <= ici; a_entendre_.pop_front()) {
        if (a_entendre_.front().projet != rang_) continue;
        place_ = a_entendre_.front().place;
        dire_ce_qui_joue(a_entendre_.front().jouent);
        dire_les_variations(place_);
    }
}

msg::Variations Moteur::variations_de(const sequence::Place& p) {
    msg::Variations m;
    for (const sequence::VariationDite& v : p.variations) {
        m.jouent.push_back(octet(v.joue));
        m.attendent.push_back(v.attend < 0 ? 255 : octet(v.attend));
        m.mesures.push_back(static_cast<std::uint16_t>(std::clamp<std::int64_t>(v.mesure, 0, 65535)));
    }
    return m;
}

msg::Cases Moteur::cases_de(const sequence::Place& p) {
    msg::Cases m;
    for (const sequence::CaseDite& c : p.cases) {
        const bool une = c.attend != sequence::CaseDite::AUCUNE;
        // Après A à D : le silence, ce que dit la scène, puis E à P (messages.json).
        const int dite = c.attend == sequence::Sequenceur::SILENCE ? 4 : (c.attend == sequence::Sequenceur::DE_LA_SCENE ? 5 : (c.attend < 4 ? c.attend : c.attend + 2));
        m.attendent.push_back(une ? octet(dite) : 255);
        m.mesures.push_back(static_cast<std::uint16_t>(std::clamp<std::int64_t>(c.mesure, 0, 65535)));
    }
    return m;
}

// D'où se comptent les tours des pas à condition, et le décompte.
msg::Tours Moteur::tours_de(const sequence::Place& p) {
    const auto mesure = [](std::int64_t m) { return static_cast<std::uint16_t>(std::clamp<std::int64_t>(m, 0, 65535)); };
    msg::Tours m{mesure(p.depuis), p.jusqua == sequence::Place::FIN_INCONNUE ? std::uint16_t{65535} : mesure(p.jusqua), {}, 0};
    for (const std::uint8_t t : LES_PISTES) m.fills.push_back(p.fills >> t & 1);
    // Le temps compté jusqu'au bout : 4 pendant toute la première noire.
    m.decompte = octet(std::min(static_cast<int>(std::ceil(p.decompte / sequence::IMPULSIONS_NOIRE - 1e-6)), 4));
    return m;
}

// Et la case qui attend chacune : ce qu'une variation ne sait pas dire, que la piste se taira.
void Moteur::dire_les_variations(const sequence::Place& p) {
    if (msg::Variations m = variations_de(p); m != variations_dites_) {
        serveur_.envoyer(m);
        variations_dites_ = std::move(m);
    }
    if (msg::Cases m = cases_de(p); m != cases_dites_) {
        serveur_.envoyer(m);
        cases_dites_ = std::move(m);
    }
    if (msg::Tours m = tours_de(p); m != tours_dits_) {
        serveur_.envoyer(m);
        tours_dits_ = std::move(m);
    }
}

void Moteur::dire_ce_qui_joue(std::uint32_t jouent) {
    msg::Jouent m;
    msg::JouentSuite suite{PISTE_DE_PLUS, {}};
    for (const std::uint8_t t : LES_PISTES) (t < PISTE_DE_PLUS ? m.pistes : suite.pistes).push_back(jouent >> cible_de_piste(t) & 1);
    for (int f = 0; f < FUTS; f++) m.futs.push_back(jouent >> (CIBLE_FUT + f) & 1);
    if (m != jouent_dit_) {
        serveur_.envoyer(m);
        jouent_dit_ = std::move(m);
    }
    if (suite != jouent_suite_dit_) {
        serveur_.envoyer(suite);
        jouent_suite_dit_ = std::move(suite);
    }
}

void Moteur::ecouter(const msg::Ecoute& e) {
    sondes_ = e.sondes < TRANCHES ? e.sondes : -1;
    spectres_ = e.spectres != 0;
    atelier_.ecouter(sondes_, spectres_);
    fil_.prise().demander(spectres_);
}

void Moteur::mesurer(const msg::EcouteMesures& e) {
    const int tranche = e.tranche < TRANCHES ? e.tranche : -1;
    if (tranche != mesuree_) {
        etages_muets_ = true;
        enveloppes_.reset();
    }
    mesuree_ = tranche;
    const bool charge = e.charge != 0;
    atelier_.mesurer(mesuree_, charge);
    if (charge && !charge_des_bras_) {
        for (int t = 0; t < TRANCHES; t++) tops_des_bras_[static_cast<std::size_t>(t)] = atelier_.tops_de(t);
        trames_des_bras_ = atelier_.trames();
        charges_au_repos_ = 1;
    }
    charge_des_bras_ = charge;
}

void Moteur::dire_sorties() {
    msg::Sorties s;
    for (const materiel::Description& d : sortie_->lister()) s.liste.push_back({d.id, d.nom, d.frequences});
    const materiel::Ouverte o = est_ouverte_ ? ouverte_ : sortie_->prevue(choix_);
    s.id = o.id;
    s.frequence = o.frequence;
    s.bloc = o.bloc;
    serveur_.envoyer(s);
}

int Moteur::ronde() {
    dire_les_ondes();
    if (const live::Filet* filet = atelier_.filet()) filet->devancer();
    suivre_les_machines();
    return suivre_l_entree(donner_les_ranges(donner_la_boucle(suivre_les_plugins(ronde_du_son()))));
}

// Les ondes des fûts qui sont prêtes. Rien n'en presse : leur fil réveille la prise.
void Moteur::dire_les_ondes() {
    if (ondes_.reveil() < 0) return;
    for (const msg::FutOnde& o : ondes_.prendre()) serveur_.envoyer(o);
}

bool Moteur::touche_aux_plugins(const msg::Message& m) {
    return std::visit([]<typename M>(const M&) {
        return std::is_same_v<M, msg::ProjetDebut> || std::is_same_v<M, msg::ProjetFin> || std::is_same_v<M, msg::Effet> || std::is_same_v<M, msg::EffetDeplacer> || std::is_same_v<M, msg::PisteSynthe> ||
               std::is_same_v<M, msg::Plugin> || std::is_same_v<M, msg::PluginEtat> || std::is_same_v<M, msg::PluginEtatCharger> || std::is_same_v<M, msg::PluginsLire> || std::is_same_v<M, msg::PluginOuvrir> ||
               std::is_same_v<M, msg::PluginFermer> || std::is_same_v<M, msg::Sortie>;
    }, m);
}

plugins::Rangement::Dire Moteur::vers_l_app(bool au_chantier) {
    plugins::Rangement::Dire d;
    d.plugin = [this](const msg::PluginDit& m) { dire_un_plugin(m); };
    d.fenetre = [this](const msg::PluginFenetre& m) { serveur_.envoyer(m); };
    d.change = [this](const msg::PluginChange& m) { serveur_.envoyer(m); };
    d.places = &places_;
    d.tenues = [this](const msg::PluginPlaces& m) { serveur_.envoyer(m); };
    d.tourne = [this](const msg::PluginTourne& m) { serveur_.envoyer(m); };
    // Des milliers de boutons : le morceau suivant attend que l'app ait lu celui-ci. (Sans app, un essai l'écoute.)
    d.boutons = [this](const msg::PluginBoutons& m) {
        if (serveur_.app_la()) return serveur_.envoyer_si_libre(m);
        serveur_.envoyer(m);
        return true;
    };
    d.tenir = [this, au_chantier](std::uint8_t tranche, std::uint8_t emplacement, const BoutonsTenus& b) {
        // Un réglage de plus au projet, comme si l'app l'avait dit : l'export le redira.
        ProjetDit& dit = au_chantier ? chantier_->dit : dit_;
        for (int k = 0; k < PLACES; k++)
            if ((b.poser >> k & 1) != 0) dit.noter(msg::Reglage{tranche, emplacement, reglage_de_la_place(k), b.valeurs[static_cast<std::size_t>(k)]});
        return atelier_.tenir(tranche, emplacement, b, !au_chantier) == Atelier::Suite::fait;
    };
    d.menees = [this, au_chantier](std::uint8_t tranche, std::uint8_t emplacement) { return (au_chantier ? chantier_->dit : dit_).places_menees(tranche, emplacement); };
    return d;
}

// Une fenêtre s'ouvre ou se ferme : au projet qui joue, le seul qu'on voie.
void Moteur::aux_fenetres(const msg::Message& m) {
    const plugins::cocoa::Pendant ici;
    if (const auto* o = std::get_if<msg::PluginOuvrir>(&m)) plugins_.ouvrir_fenetre(*o, avec_son_, vers_l_app());
    else if (const auto* f = std::get_if<msg::PluginFermer>(&m)) plugins_.fermer_fenetre(f->tranche, f->emplacement, vers_l_app());
}

// Ce que l'app dit des plugins, au projet qui joue ou à celui qui se construit.
void Moteur::aux_plugins(const msg::Message& m) {
    const plugins::cocoa::Pendant ici;
    if (const auto* p = std::get_if<msg::Plugin>(&m); p != nullptr && !p->id.empty()) {
        ouvrir_la_liste();
        // Il est peut-être arrivé depuis la dernière recherche.
        if (!liste_a_jour_ && liste_.trouver(p->id) == nullptr && liste_.ecarte(p->id).empty()) chercher_les_plugins(false);
    }
    const std::string rate = (chantier_ ? chantier_->plugins : plugins_).noter(m, liste_, recherche_.en_cours(), vers_l_app(chantier_.has_value()));
    if (!rate.empty()) serveur_.envoyer(msg::Erreur{msg::erreur::plugin, rate});
}

void Moteur::dire_un_plugin(const msg::PluginDit& d) {
    if (d.presence == static_cast<std::uint8_t>(plugins::Presence::la) && liste_.innocenter(d.id)) liste_.ecrire();
    serveur_.envoyer(d);
}

void Moteur::lire_un_etat(const msg::PluginEtatLire& l) {
    const plugins::cocoa::Pendant ici;
    msg::PluginEtatDit etat;
    std::string pourquoi;
    if (!plugins_.lire(l.tranche, l.emplacement, etat, pourquoi, vers_l_app())) return;
    if (!pourquoi.empty()) serveur_.envoyer(msg::Erreur{msg::erreur::plugin, pourquoi});
    etats_a_dire_.push_back(std::move(etat));
}

// La liste de la dernière fois. Et si le moteur d'avant est tombé dans un plugin, celui-là n'est plus chargé (plugins/temoin.h).
void Moteur::ouvrir_la_liste() {
    if (liste_ouverte_) return;
    liste_ouverte_ = true;
    liste_.lire(lieux_.garde);
    places_.lire(lieux_.garde);
    const plugins::temoin::Trace trace = plugins::temoin::ouvrir(lieux_.garde);
    if (trace.id.empty()) return;
    // Arrêté pendant un chargement : l'app l'a cru mort, ou on l'a quittée à ce moment-là. Deux fois de suite, c'est lui.
    if (trace.plante) liste_.ecarter(trace.id, "It crashed the sound engine");
    else if (liste_.soupconner(trace.id)) liste_.ecarter(trace.id, "The sound engine stopped answering while loading it");
    liste_.ecrire();
}

void Moteur::chercher_les_plugins(bool tout) {
    // Une recherche en cours finit d'abord, sauf s'il faut tout refaire.
    if (!recherche_.en_cours() || tout) {
        liste_a_jour_ = true;
        tout_revoir_ = tout_revoir_ || tout;
        recherche_.lancer(liste_.a_regarder(plugins::parcourir(lieux_.dossiers), tout));
        // Dès maintenant, puis à chaque paquet : interrompue, elle reprendra où elle en était, et ce que l'utilisateur a
        // pardonné reste pardonné.
        liste_.ecrire();
        // Rien de neuf à regarder : elle est déjà finie.
        const bool finie = !recherche_.en_cours();
        revoir_les_plugins(finie && std::exchange(tout_revoir_, false));
    }
    dire_les_plugins();
}

void Moteur::revoir_les_plugins(bool tous) {
    const plugins::cocoa::Pendant ici;
    plugins_.revoir(liste_, recherche_.en_cours(), tous, vers_l_app());
    if (chantier_) chantier_->plugins.revoir(liste_, recherche_.en_cours(), tous, vers_l_app(true));
}

void Moteur::dire_les_plugins() {
    if (!liste_demandee_) return;
    msg::Plugins m;
    m.cherche = recherche_.en_cours() ? 1 : 0;
    m.faits = static_cast<std::uint16_t>(std::min<std::size_t>(recherche_.faits(), 65535));
    m.total = static_cast<std::uint16_t>(std::min<std::size_t>(recherche_.total(), 65535));
    m.dossiers = lieux_.dossiers;
    msg::PluginsSynthes s;
    for (const plugins::Trouve& t : liste_.trouves()) {
        const msg::PluginTrouve dit{t.id, t.nom, t.editeur, t.version, t.genres, t.chemin};
        if (plugins::est_un_effet(t.genres)) m.trouves.push_back(dit);
        if (plugins::est_un_synthe(t.genres)) s.trouves.push_back(dit);
    }
    for (const auto& [chemin, p] : liste_.paquets())
        if (!p.pourquoi.empty()) m.refuses.push_back({chemin, p.pourquoi});
    serveur_.envoyer(m);
    serveur_.envoyer(s);
}

int Moteur::suivre_les_plugins(int delai) {
    const plugins::cocoa::Pendant ici;
    // Un plugin trouvé se charge : pas au milieu d'un autre.
    if (recherche_.en_cours() && !plugins::cocoa::retenue()) {
        std::vector<plugins::Paquet> regardes = recherche_.prendre();
        for (plugins::Paquet& p : regardes) liste_.retenir(std::move(p));
        if (!regardes.empty()) {
            liste_.ecrire();
            revoir_les_plugins(!recherche_.en_cours() && std::exchange(tout_revoir_, false));
            dire_les_plugins();
        }
    }
    // Un état pèse parfois plus que tout le reste : il attend que l'app ait lu ce qui précède. (Sans app, un essai l'écoute.)
    if (!etats_a_dire_.empty()) {
        if (!serveur_.app_la()) {
            serveur_.envoyer(etats_a_dire_.front());
            etats_a_dire_.pop_front();
        }
        while (!etats_a_dire_.empty() && serveur_.envoyer_si_libre(etats_a_dire_.front())) etats_a_dire_.pop_front();
    }
    const bool la = plugins_.ronde(vers_l_app());
    // Rien ne réveille le moteur quand un plugin a fait quelque chose : on y retourne voir.
    const int presse = plugins_.a_des_boutons_a_dire() ? 5 : (recherche_.en_cours() || !etats_a_dire_.empty() ? 30 : (la ? 100 : -1));
    return presse < 0 ? delai : (delai < 0 ? presse : std::min(delai, presse));
}

int Moteur::ronde_du_son() {
    const int presse = porter_le_midi();
    dire_les_verrous();
    dire_les_ecarts();
    if (!est_ouverte_) {
        atelier_.a_l_arret();
        conducteur_.a_l_arret();
    }
    atelier_.ramasser();
    conducteur_.ramasser();
    // Un appel, Siri : le morceau s'arrête là, et le système garde le son.
    if (est_ouverte_ && sortie_->suspendue()) interrompre();
    if (!est_ouverte_) {
        if (derriere_) veiller(true);
        return -1;
    }
    const Heure maintenant = std::chrono::steady_clock::now();
    switch (sortie_->changement()) {
        case materiel::Sortie::Change::a_rouvrir: {
            // Débranchée, celle qu'on avait choisie laisse la place à celle du système. À une autre
            // fréquence : on suit la carte.
            choix_.frequence = 0;
            if (!choix_.id.empty() && sortie_->prevue(choix_).id.empty()) choix_.id.clear();
            if (!ouvrir(choix_)) arreter_sans_carte();
            dire_sorties();
            break;
        }
        case materiel::Sortie::Change::liste: dire_sorties(); break;
        case materiel::Sortie::Change::rien: break;
    }
    if (!est_ouverte_) return -1;
    if (maintenant - envoi_ >= CADENCE) dire(fil_.entendus(ouverte_.retard), maintenant);
    // Derrière, on n'attend pas une minute : le téléphone n'a plus rien à dépenser pour nous.
    if (maintenant - derniere_vie_ > (derriere_ ? VIENT_DE_SONNER : REPOS)) {
        fermer();
        // Tout de suite, pas à la prochaine ronde : d'ici là, une touche se croirait entendue et ne la rouvrirait pas.
        claviers_.carte(false);
        // Une coupure du dernier instant n'a pas eu le temps de s'entendre.
        if (atelier_mene_) {
            dire_ce_qui_joue(jouent_maintenant());
            dire_les_variations(conducteur_.place());
        }
        if (derriere_) veiller(true);
        return -1;
    }
    auto reste = std::chrono::duration_cast<milliseconds>(envoi_ + CADENCE - std::chrono::steady_clock::now());
    return static_cast<int>(std::clamp<long long>(reste.count(), 1, presse));
}

void Moteur::dire(const std::vector<ds::Instantane>& entendus, Heure maintenant) {
    envoi_ = maintenant;
    if (entendus.empty()) return;
    double crete_console = 0, son_entendu = 0;
    for (const ds::Instantane& i : entendus) {
        mesures_.ajouter(i.mesures);
        calcul_s_ += i.calcul_s;
        son_s_ += i.son_s;
        son_entendu += i.son_s;
        crete_console = std::max(crete_console, i.son_s > 0 ? i.calcul_s / i.son_s : 0);
    }
    // Ce que joue le moteur Atelier : ses pistes à la place de celles de la console, ses retours avec
    // l'écho de la console, et son général, par où passe aussi le son de la console.
    std::array<mixage::Niveaux, TRANCHES> cumul{};
    Releve dernier;
    mixage::NiveauxDesEtages etages;
    std::optional<Tranche::Enveloppes> enveloppes;
    bool releves = false;
    const std::uint64_t sorties = atelier_.trames(), entendue = sorties - std::min<std::uint64_t>(sorties, ouverte_.retard);
    for (;;) {
        if (!releve_attend_) {
            Releve r;
            if (!atelier_.relever(r)) break;
            releve_attend_ = r;
        }
        if (releve_attend_->trame > entendue) break;        // dans la carte, pas encore dans l'oreille
        const Releve releve = *releve_attend_;
        releve_attend_.reset();
        for (std::size_t t = 0; t < TRANCHES; t++)
            for (std::size_t cote = 0; cote < 2; cote++) {
                cumul[t].crete[cote] = std::max(cumul[t].crete[cote], releve.tranches[t].crete[cote]);
                cumul[t].energie[cote] += releve.tranches[t].energie[cote];
            }
        for (std::size_t t = 0; t < TRANCHES; t++) cumul[t].trames += releve.tranches[t].trames;
        for (std::size_t f = 0; f < FUTS; f++) futs_atelier_[f] = std::max(futs_atelier_[f], releve.futs[f]);
        for (std::size_t t = 0; t < TRANCHES && releve.kits != 0; t++)
            for (std::size_t f = 0; f < FUTS; f++) futs_des_kits_[t][f] = std::max(futs_des_kits_[t][f], releve.futs_des_kits[t][f]);
        voix_atelier_ = releve.voix;
        voix_atelier_total_ = releve.voix_total;
        atelier_au_repos_ = releve.repos;
        if (releve.lecture != lecture_) vraie_crete_ = 0;
        lecture_ = releve.lecture;
        vraie_crete_ = std::max(vraie_crete_, releve.vraie_crete);
        if (mesuree_ >= 0 && releve.mesuree == mesuree_) {
            etages.suivre(releve.etages);
            enveloppes = releve.enveloppes;
        }
        // Les baisses, au plus fort depuis la dernière fois ; le reste, tel qu'il est maintenant.
        Releve r = releve;
        for (std::size_t t = 0; releves && t < TRANCHES; t++)
            for (std::size_t e = 0; e < EMPLACEMENTS; e++) r.baisses[t][e] = std::max(r.baisses[t][e], dernier.baisses[t][e]);
        if (releves) {
            r.baisse_limiteur = std::max(r.baisse_limiteur, dernier.baisse_limiteur);
            r.commun += dernier.commun;
        }
        dernier = r;
        releves = true;
    }
    mixage::DixiemeK dixieme;
    while (atelier_.relever_dixieme(dixieme)) intensite_.ajouter(dixieme);
    for (std::size_t t = 0; releves && t < TRANCHES_D_AVANT; t++) {
        const mixage::Niveaux& n = cumul[t];
        auto& vers = mesures_.tranches[t];
        if (!dernier.console) vers = {};        // un retour, une piste de plus écoutés seuls : ce que joue la console ne s'entend pas
        const bool remplace = t == GENERAL || (t < PISTES_DE_LA_DS && !atelier_.cote_ds(static_cast<std::uint8_t>(t)));
        for (std::size_t cote = 0; cote < 2; cote++) {
            // Les énergies de l'Atelier sont comptées sur ses trames : ramenées à celles de la console.
            const double energie = n.trames > 0 ? n.energie[cote] * static_cast<double>(mesures_.trames) / static_cast<double>(n.trames) : 0;
            if (remplace) vers[cote] = {n.crete[cote], energie};
            else if (t >= PISTES_DE_LA_DS) vers[cote] = {std::max(vers[cote].crete, n.crete[cote]), vers[cote].energie + energie};
        }
    }
    if (!dernier.console) mesures_.futs = {};
    const std::uint64_t tops = passage_.tops();
    mach_timebase_info_data_t base{};
    mach_timebase_info(&base);
    // La charge : le calcul de la console, et le temps que le moteur Atelier a pris dans le fil du son.
    const double atelier_s = static_cast<double>(tops - tops_dits_) * base.numer / base.denom * 1e-9;
    calcul_s_ += atelier_s;
    tops_dits_ = tops;
    crete_ = std::max(crete_, crete_console + (son_entendu > 0 ? atelier_s / son_entendu : 0));

    const ds::Instantane& der = entendus.back();
    entendre_la_place();
    const bool lecture = atelier_mene_ ? place_.lecture || (!a_entendre_.empty() && a_entendre_.back().place.lecture) : der.place.lecture;
    // Derrière, c'est l'oreille qui juge : la queue d'une réverbe met une demi-minute à rejoindre le zéro, et personne ne
    // l'entend plus.
    const auto& sort = cumul[GENERAL].crete;
    const bool sonne = derriere_ ? std::max(sort[0], sort[1]) > INAUDIBLE : !der.repos || !atelier_au_repos_;
    const bool vie = lecture || sonne;
    lit_ = lecture;
    if (vie) derniere_vie_ = maintenant;

    // Au repos, rien ne part : chaque message n'est envoyé que s'il dit du neuf. Une app qui n'a pas
    // encore lu le précédent n'en reçoit pas d'autre ; elle aura le suivant. La fin du projet d'avant,
    // qu'on entend encore un instant après un chargement, n'est plus la place de celui-ci.
    const bool de_ce_projet = der.projet == fil_.projets();
    if (atelier_mene_ || de_ce_projet) {
        const msg::Position p = atelier_mene_ ? position_de(place_) : position_de(der.place);
        if (p != position_ && serveur_.envoyer_si_libre(p)) position_ = p;
    }
    if (deroule_a_dire() && serveur_.envoyer_si_libre(deroule_de(place_.deroule))) deroule_dit_ = place_.deroule;
    if (de_ce_projet) {
        msg::Voix v = voix_de(der.voix);
        v.total = octet(v.total + voix_atelier_total_);
        for (std::size_t t = 0; t < v.pistes.size(); t++) v.pistes[t] = octet(v.pistes[t] + voix_atelier_[t]);
        if (v != voix_ && serveur_.envoyer_si_libre(v)) voix_ = v;
        msg::VoixSuite suite{PISTE_DE_PLUS, {voix_atelier_.begin() + PISTE_DE_PLUS, voix_atelier_.end()}};
        if (suite != voix_suite_ && serveur_.envoyer_si_libre(suite)) voix_suite_ = std::move(suite);
    }
    // L'intensité met trois secondes à redescendre : le dernier message dit le silence partout.
    const double courte = intensite_.courte();
    const bool silence = silencieux(mesures_) && courte <= mixage::SANS_INTENSITE;
    // Sans un seul relevé du moteur Atelier depuis le dernier envoi (le fil des messages a pris du retard, puis
    // revient deux fois de suite), il manque ses pistes, ses retours et son général : rien ne part, et ce que
    // la console a mesuré s'ajoute à l'envoi suivant. Sinon les niveaux diraient le silence le temps d'une image
    // (S41 : c'est ce qui faisait échouer moteur_dit_la_baisse_du_limiteur sur une machine lente).
    if (releves && (!silence || !silence_dit_)) {
        msg::Niveaux niveaux = niveaux_de(mesures_);
        niveaux.intensite = static_cast<float>(courte);
        niveaux.intensite_morceau = static_cast<float>(intensite_.morceau());
        niveaux.vraie_crete = db(vraie_crete_);
        // La batterie du côté Atelier : ses huit fûts, à la place des trois de la console.
        if (!atelier_.cote_ds(PISTE_BATTERIE)) {
            niveaux.futs.clear();
            for (double f : futs_atelier_) niveaux.futs.push_back(db(f));
        }
        if (serveur_.envoyer_si_libre(niveaux)) silence_dit_ = silence;
    }
    if (releves) {
        dire_les_niveaux_de_la_suite(cumul);
        dire_les_futs_des_kits();
    }
    if (releves) {
        mesures_ = {};
        futs_atelier_ = {};
        dire_mixage(dernier);
        dire_la_largeur(cumul[GENERAL], dernier.commun);
        if (spectres_ && (!silence || !niveaux_suite_muets_)) dire_spectres(entendue, dernier.console);
        if (effets_ >= 0 && (!silence || !niveaux_suite_muets_ || !effets_muets_)) dire_le_spectre_des_effets(entendue);
        if (sondes_ >= 0 && dernier.regardee == sondes_) dire_sondes(entendue, dernier);
        if (enveloppes) {
            dire_les_etages(etages);
            dire_les_enveloppes(*enveloppes);
        }
    }

    if (maintenant - charge_ < CADENCE_CHARGE || son_s_ <= 0) return;
    charge_ = maintenant;
    const std::uint32_t decrochages = fil_.rappel().decrochages();
    if (vie || !charge_nulle_dite_ || decrochages != decrochages_dits_) {
        msg::Charge c{static_cast<float>(calcul_s_ / son_s_), static_cast<float>(crete_), decrochages};
        if (serveur_.envoyer_si_libre(c)) {
            decrochages_dits_ = decrochages;
            charge_nulle_dite_ = !vie;
        }
    }
    calcul_s_ = son_s_ = crete_ = 0;
    if (charge_des_bras_) dire_la_charge_des_bras(vie);
}

// Ce que chaque tranche a pris depuis la dernière fois, sur ce que le son a duré. Tout s'est tu : encore deux fois, la seconde ne
// compte plus que du silence, puis plus rien.
void Moteur::dire_la_charge_des_bras(bool vie) {
    const std::uint64_t trames = atelier_.trames();
    const double duree = static_cast<double>(trames - trames_des_bras_) / ouverte_.frequence;
    if (trames <= trames_des_bras_) return;
    msg::ChargeBras m;
    for (int t = 0; t < TRANCHES; t++) {
        const std::uint64_t tops = atelier_.tops_de(t);
        m.parts.push_back(static_cast<float>(static_cast<double>(tops - tops_des_bras_[static_cast<std::size_t>(t)]) * materiel::secondes_par_top() / duree));
        tops_des_bras_[static_cast<std::size_t>(t)] = tops;
    }
    trames_des_bras_ = trames;
    if (vie) charges_au_repos_ = 2;
    if (charges_au_repos_ > 0 && serveur_.envoyer_si_libre(m) && !vie) charges_au_repos_--;
}

// Les étages de la voix dans l'ordre des sondes, jusqu'à ce qui entre dans la chaîne ; puis chaque emplacement.
void Moteur::dire_les_etages(const mixage::NiveauxDesEtages& n) {
    msg::NiveauxEtages m{static_cast<std::uint8_t>(mesuree_), std::vector<msg::Niveau>(reg::sonde::ampli + 1, niveau_de({})), {}};
    m.etapes[reg::sonde::melange] = niveau_de(n.melange);
    m.etapes[reg::sonde::filtres] = niveau_de(n.filtres);
    m.etapes[reg::sonde::ampli] = niveau_de(n.entree);
    bool muets = std::max({n.melange.crete[0], n.melange.crete[1], n.entree.crete[0], n.entree.crete[1]}) <= 0;
    for (const mixage::Niveaux& e : n.effets) {
        m.effets.push_back(niveau_de(e));
        muets = muets && e.crete[0] <= 0 && e.crete[1] <= 0;
    }
    if ((!muets || !etages_muets_) && serveur_.envoyer_si_libre(m)) etages_muets_ = muets;
}

void Moteur::dire_les_enveloppes(const Tranche::Enveloppes& e) {
    msg::Enveloppes m{static_cast<std::uint8_t>(mesuree_), {}, {}, {}};
    for (const OuEnveloppe& une : e.toutes) {
        m.segments.push_back(une.segment);
        m.places.push_back(static_cast<float>(une.place));
        m.niveaux.push_back(static_cast<float>(une.niveau));
    }
    if (m != enveloppes_ && serveur_.envoyer_si_libre(m)) enveloppes_ = std::move(m);
}

// Ce que les deux voies de la sortie ont de commun : 1, les mêmes ; −1, opposées. Au silence, les mêmes.
void Moteur::dire_la_largeur(const mixage::Niveaux& general, double commun) {
    const double garde = std::exp(-static_cast<double>(general.trames) / (LARGEUR_S * ouverte_.frequence));
    commun_ = commun_ * garde + commun;
    for (std::size_t c = 0; c < 2; c++) energies_[c] = energies_[c] * garde + general.energie[c];
    const double les_deux = std::sqrt(energies_[0] * energies_[1]);
    // Une voie muette, l'autre non : rien de commun. Toutes les deux : du silence.
    const bool silence = std::max(energies_[0], energies_[1]) < 1e-9;
    const double v = silence ? 1 : (les_deux > 0 ? std::clamp(commun_ / les_deux, -1.0, 1.0) : 0);
    const msg::Largeur m{static_cast<float>(std::round(v * 100) / 100)};
    if (m != largeur_ && serveur_.envoyer_si_libre(m)) largeur_ = m;
}

void Moteur::dire_les_niveaux_de_la_suite(const std::array<mixage::Niveaux, TRANCHES>& cumul) {
    msg::NiveauxSuite m{PISTE_DE_PLUS, {}};
    bool muets = true;
    for (std::size_t t = PISTE_DE_PLUS; t < TRANCHES; t++) {
        m.tranches.push_back(niveau_de(cumul[t]));
        muets = muets && cumul[t].crete[0] <= 0 && cumul[t].crete[1] <= 0;
    }
    if ((!muets || !niveaux_suite_muets_) && serveur_.envoyer_si_libre(m)) niveaux_suite_muets_ = muets;
}

void Moteur::dire_les_futs_des_kits() {
    for (const std::uint8_t t : LES_PISTES) {
        const auto& cretes = futs_des_kits_[t];
        const bool sonne = std::any_of(cretes.begin(), cretes.end(), [](float v) { return v > 0; });
        if (!sonne && (kits_qui_sonnent_ >> t & 1) == 0) continue;
        msg::NiveauxFuts m{t, {}};
        for (const float v : cretes) m.futs.push_back(db(v));
        if (serveur_.envoyer_si_libre(m)) kits_qui_sonnent_ = static_cast<std::uint16_t>(sonne ? kits_qui_sonnent_ | 1u << t : kits_qui_sonnent_ & ~(1u << t));
    }
    futs_des_kits_ = {};
}

// La baisse des effets de dynamique, et ce que font les modulations de la piste que l'app regarde.
void Moteur::dire_mixage(const Releve& r) {
    msg::Baisses b;
    msg::BaissesSuite suite{PISTE_DE_PLUS, {}};
    for (std::size_t t = 0; t < TRANCHES; t++) (t < TRANCHES_D_AVANT ? b.tranches : suite.tranches).push_back(baisses_de(r.baisses[t]));
    b.limiteur = static_cast<float>(std::round(r.baisse_limiteur * 100) / 100);
    const bool rien = b.limiteur == 0 && std::all_of(b.tranches.begin(), b.tranches.end(), [](const msg::Courbe& c) {
        return std::all_of(c.points.begin(), c.points.end(), [](float v) { return v == 0; });
    });
    if (b != baisses_ && !(rien && baisses_.tranches.empty()) && serveur_.envoyer_si_libre(b)) baisses_ = std::move(b);
    if (suite != baisses_suite_ && serveur_.envoyer_si_libre(suite)) baisses_suite_ = std::move(suite);

    if (!est_piste(r.regardee)) return;
    msg::Modulations m;
    m.tranche = static_cast<std::uint8_t>(r.regardee);
    for (const double p : r.modulations.phases) m.phases.push_back(static_cast<float>(p));
    for (const double v : r.modulations.valeurs) m.valeurs.push_back(static_cast<float>(v));
    m.suiveur = static_cast<float>(r.modulations.suiveur);
    if (m != modulations_ && serveur_.envoyer_si_libre(m)) modulations_ = std::move(m);
}

// Le spectre des tranches, tel qu'on l'entend. Celui d'une piste de la DS vient de la console, qui la
// calcule à sa propre fréquence.
void Moteur::dire_spectres(std::uint64_t entendue, bool console) {
    const std::size_t n = mixage::Spectre::trames(ouverte_.frequence), nds = mixage::Spectre::trames(ds::FREQUENCE_DS);
    std::vector<float> son(2 * std::max(n, nds)), mono(nds);
    // La dernière trame de la DS qu'on entend : les autres attendent dans l'anneau, puis dans la carte.
    const double attend = (static_cast<double>(fil_.attente()) + ouverte_.retard) * ds::FREQUENCE_DS / ouverte_.frequence;
    const std::uint64_t ecrites = fil_.prise().ecrites(), fin = ecrites - std::min(ecrites, static_cast<std::uint64_t>(attend));
    msg::Spectres m;
    msg::SpectresSuite suite{PISTE_DE_PLUS, {}};
    bool muets = true;
    for (int t = 0; t < TRANCHES; t++) {
        std::vector<float> bandes(mixage::Spectre::BANDES, mixage::Spectre::SILENCE);
        const bool par_l_atelier = !atelier_.cote_ds(static_cast<std::uint8_t>(t));
        if (par_l_atelier && atelier_.prise_spectre(t).lire(entendue, son.data(), n)) bandes = spectre_.bandes(son.data(), ouverte_.frequence);
        if (console && (!par_l_atelier || t == RETOUR_ECHO) && fil_.prise().lire(t, fin, mono.data(), nds)) {
            for (std::size_t i = 0; i < nds; i++) son[2 * i] = son[2 * i + 1] = mono[i];
            const std::vector<float> ds_seule = spectre_.bandes(son.data(), ds::FREQUENCE_DS);
            // L'écho de la console et le retour de l'Atelier s'ajoutent.
            for (std::size_t b = 0; b < bandes.size(); b++)
                bandes[b] = static_cast<float>(10 * std::log10(std::pow(10.0, 0.1 * bandes[b]) + std::pow(10.0, 0.1 * ds_seule[b])));
        }
        if (t < TRANCHES_D_AVANT) {
            m.tranches.push_back({std::move(bandes)});
            continue;
        }
        muets = muets && std::all_of(bandes.begin(), bandes.end(), [](float v) { return v <= mixage::Spectre::SILENCE; });
        suite.tranches.push_back({std::move(bandes)});
    }
    serveur_.envoyer_si_libre(m);
    if ((!muets || !spectres_suite_muets_) && serveur_.envoyer_si_libre(suite)) spectres_suite_muets_ = muets;
}

// De chaque côté des effets de la tranche que l'app regarde. Ce qui en sort y est entré plus tôt, de tout leur retard : c'est
// le même son qu'on compare, tant que la prise le garde encore.
void Moteur::dire_le_spectre_des_effets(std::uint64_t entendue) {
    const std::size_t n = mixage::Spectre::trames(ouverte_.frequence);
    std::vector<float> quatre(4 * n), deux(2 * n);
    msg::SpectreEffets m{static_cast<std::uint8_t>(effets_), {}, {}};
    const std::uint64_t retard = std::min(entendue, static_cast<std::uint64_t>(atelier_.retard_des_effets()));
    const auto bandes = [&](std::uint64_t fin, std::size_t cote) {
        if (!atelier_.prise_effets().lire(fin, quatre.data(), n)) return std::vector<float>{};
        for (std::size_t i = 0; i < n; i++)
            for (std::size_t c = 0; c < 2; c++) deux[2 * i + c] = quatre[4 * i + cote + c];
        return spectre_.bandes(deux.data(), ouverte_.frequence);
    };
    m.avant = bandes(entendue - retard, 0);
    if (m.avant.empty()) m.avant = bandes(entendue, 0);
    m.apres = bandes(entendue, 2);
    // Demandé à l'instant : elle n'a pas encore de quoi.
    if (m.avant.empty() || m.apres.empty()) return;
    const auto muet = [](const std::vector<float>& v) { return std::all_of(v.begin(), v.end(), [](float x) { return x <= mixage::Spectre::SILENCE; }); };
    const bool silence = muet(m.avant) && muet(m.apres);
    if ((!silence || !effets_muets_) && serveur_.envoyer_si_libre(m)) effets_muets_ = silence;
}

// L'onde à chaque étage du fil. Les étages de la voix sont au même instant ; les effets et la sortie, plus tard :
// on les montre au même endroit de l'onde.
void Moteur::dire_sondes(std::uint64_t entendue, const Releve& r) {
    constexpr std::size_t N = 8192;
    constexpr int POINTS = 128;
    std::vector<float> tout(N * mixage::NB_ETAGES);
    if (!atelier_.prise_sondes().lire(entendue, tout.data(), N)) return;
    const auto retard = static_cast<std::size_t>(std::clamp(r.retard_effets, 0, static_cast<int>(N / 2)));
    auto etage = [&](int e, std::size_t de, std::size_t n) {
        std::vector<float> v(n);
        for (std::size_t i = 0; i < n; i++) v[i] = tout[(de + i) * mixage::NB_ETAGES + static_cast<std::size_t>(e)];
        return v;
    };
    msg::Sondes m;
    m.tranche = static_cast<std::uint8_t>(r.regardee);
    m.etages.resize(reg::sonde::sortie + 1);
    const double hz = r.modulations.hauteur > 0 ? 440 * std::exp2((r.modulations.hauteur - 69) / 12) : 0;
    double longueur = 0;
    // D'après l'oscillateur ; sans voix (la batterie, un retour, une queue), d'après ce qui sort des effets.
    double debut = mixage::place_de_l_onde(etage(mixage::ETAGE_MELANGE, 0, N - retard), ouverte_.frequence, hz, longueur);
    const bool voix = debut >= 0;
    if (!voix) debut = mixage::place_de_l_onde(etage(mixage::ETAGE_EFFETS, retard, N - retard), ouverte_.frequence, hz, longueur);
    if (debut < 0) {
        // Rien ne sonne : dit une fois.
        if (onde_dite_ && serveur_.envoyer_si_libre(m)) onde_dite_ = false;
        return;
    }
    // La sonde des oscillateurs reste vide : ils s'ajoutent directement à leur mélange.
    for (int e = 0; e < mixage::NB_ETAGES; e++) {
        const bool apres = e == mixage::ETAGE_EFFETS || e == mixage::ETAGE_SORTIE;
        if (!apres && !voix) continue;
        m.etages[static_cast<std::size_t>(e) + 1].points = mixage::onde(etage(e, apres ? retard : 0, N - retard), debut, longueur, POINTS);
    }
    if (serveur_.envoyer_si_libre(m)) onde_dite_ = true;
}

// « deroule » : le morceau entier, scène après scène ; sinon la boucle, tant de mesures.
void Moteur::lancer_export(const msg::Exporter& e, bool deroule) {
    if (pretee_) {          // sans attendre que la console revienne pour le dire
        serveur_.envoyer(msg::ExportFini{0, e.chemin, "un export est déjà en cours"});
        return;
    }
    Demande d;
    d.vers = e.chemin;
    d.pistes = e.quoi == 1;
    d.bits = e.format == 1 ? 32 : (e.format == 2 ? 16 : 24);
    d.frequence = e.frequence > 0 ? e.frequence : 48000;
    d.mesures = e.mesures;
    d.deroule = deroule;
    std::string pourquoi;
    // Le projet tel qu'on l'entend : tout ce que l'app en a dit, et les coupures de la scène qui joue. Le déroulé, lui,
    // passe par toutes ses scènes : les coupures du projet, et rien de celle qui joue. Un .sds seul (l'écoute
    // d'Importer) : celui de la console, comme l'app l'ouvrirait.
    std::vector<std::uint8_t> projet;
    if (!atelier_mene_) projet = ProjetDit::depuis_ds(fil_.demander([](ds::ConsoleDS& c) { return c.projet(); }), dit_.sons()).en_trames();
    else if (deroule) projet = dit_.en_trames();
    else {
        // La carte fermée, le séquenceur ; sinon, ce qu'il a dit en dernier.
        const std::uint32_t jouent = jouent_maintenant();
        const sequence::Place& p = !est_ouverte_ ? conducteur_.place() : (a_entendre_.empty() ? place_ : a_entendre_.back().place);
        ProjetDit::Variations variations{};
        for (std::size_t i = 0; i < variations.size(); i++) variations[i] = octet(p.variations[i].joue);
        projet = dit_.en_trames(jouent, variations, octet(p.scene));
        // Ses accords se comptent d'où elle a commencé, et ses motifs peut-être pas : la boucle part donc de là. Dans le déroulé, où
        // une section finit, elle les reprend à chaque tour ; lue seule, elle les laisse tourner. Un morceau d'avant se compte tout
        // entier de son début, et sa boucle avec.
        if (dit_.se_compte_d_elle_meme(octet(p.scene))) {
            d.depuis = static_cast<int>(std::clamp<std::int64_t>(p.depuis, 0, 65535));
            d.tenue = p.deroule.lecture;
        }
    }
    if (atelier_mene_) plugins_.ajouter_a(projet, vers_l_app());
    if (e.quoi > 1 || e.format > 2) pourquoi = "une sorte d'export inconnue";
    else if (d.frequence < outils::FREQUENCE_EXPORT_MIN || d.frequence > outils::FREQUENCE_EXPORT_MAX) pourquoi = "fréquence hors de 44 100 à 96 000 Hz";
    else {
        if (export_->ici() && !export_->en_cours() && veut_la_console()) preter_la_console(d);
        if (export_->lancer(std::move(projet), d, pourquoi)) {
            serveur_.surveiller(export_->fd(), [this] { suivre_export(); });
            return;
        }
        reprendre_la_console();
    }
    serveur_.envoyer(msg::ExportFini{0, e.chemin, pourquoi});
}

bool Moteur::veut_la_console() {
    if (!atelier_mene_) return true;
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++)
        if (atelier_.cote_ds(t)) return true;
    return false;
}

void Moteur::preter_la_console(Demande& d) {
    if (atelier_mene_) au_sequenceur(sequence::Commande::Quoi::arreter);
    else fil_.faire([](ds::ConsoleDS& c) { c.arreter(); });
    fermer();
    claviers_.carte(false);
    // Ce qui sonnait encore ne reviendra pas sous la première note d'après.
    atelier_.vider();
    dire_place();
    d.console = &fil_.preter();
    pretee_ = true;
}

void Moteur::reprendre_la_console() {
    if (std::exchange(pretee_, false)) fil_.reprendre();
}

void Moteur::abandonner_export(const std::string& pourquoi) {
    if (!export_->en_cours() || impression_) return;
    export_->abandonner();
    serveur_.surveiller(-1, {});
    reprendre_la_console();
    serveur_.envoyer(msg::ExportFini{0, export_->vers(), pourquoi});
}

// Un bras en boucles (S642). Le projet est celui de l'app, tout prêt : celui qui joue ne s'en aperçoit pas.
void Moteur::imprimer(std::uint32_t jeton, std::uint8_t tranche, std::uint16_t variations, std::uint32_t impulsions, const std::vector<std::uint8_t>& projet) {
    if (projet.empty()) {
        if (!impression_ || impression_->jeton != jeton) return;
        export_->abandonner();
        serveur_.surveiller(-1, {});
        finir_impression(false, "printing was stopped");
        return;
    }
    static std::uint32_t rang = 0;
    const char* dossier = std::getenv("TMPDIR");
    std::string vers = std::string(dossier != nullptr && dossier[0] == '/' ? dossier : "/tmp") + "/atelier-impression-" + std::to_string(getpid()) + "-" + std::to_string(rang++);
    std::string pourquoi;
    if (export_->en_cours()) pourquoi = "something else is being rendered";
    else if (export_->imprimer(projet, {vers, tranche, variations, impulsions}, pourquoi)) {
        impression_ = Impression{jeton, std::move(vers)};
        serveur_.surveiller(export_->fd(), [this] { suivre_export(); });
        return;
    }
    serveur_.envoyer(msg::ImpressionFinie{jeton, 0, pourquoi});
}

void Moteur::finir_impression(bool bon, const std::string& texte) {
    const Impression i = std::move(*impression_);
    impression_.reset();
    std::vector<std::uint8_t> o;
    if (std::FILE* f = bon ? std::fopen(i.vers.c_str(), "rb") : nullptr; f != nullptr) {
        std::uint8_t t[1 << 14];
        for (std::size_t n = 0; (n = std::fread(t, 1, sizeof t, f)) > 0;) o.insert(o.end(), t, t + n);
        std::fclose(f);
    }
    unlink(i.vers.c_str());
    msg::Decoupeur decoupeur;
    decoupeur.ajouter(o);
    for (std::vector<std::uint8_t> corps; decoupeur.suivante(corps);) {
        msg::Message m;
        std::uint16_t code = 0;
        if (msg::decoder(corps, m, code) != msg::Lu::ok) break;
        if (auto* b = std::get_if<msg::PisteImprimee>(&m))
            serveur_.envoyer(msg::Imprimee{i.jeton, b->variation, b->impulsions, b->trames, b->tete, b->gain, std::move(b->octets)});
    }
    serveur_.envoyer(msg::ImpressionFinie{i.jeton, static_cast<std::uint8_t>(bon ? 1 : 0), texte});
}

void Moteur::suivre_export() {
    Export::Etat etat = export_->lire();
    if (impression_) {
        if (!etat.fini) {
            serveur_.envoyer_si_libre(msg::ImpressionAvance{impression_->jeton, static_cast<float>(etat.part)});
            return;
        }
        serveur_.surveiller(-1, {});
        return finir_impression(etat.bon, etat.texte);
    }
    if (!etat.fini) {
        serveur_.envoyer_si_libre(msg::ExportAvance{static_cast<float>(etat.part)});
        return;
    }
    serveur_.surveiller(-1, {});
    reprendre_la_console();
    if (etat.bon) {
        serveur_.envoyer(msg::ExportAvance{1});
        for (const outils::FichierMesure& f : etat.mesures) serveur_.envoyer(msg::ExportMesure{f.chemin, static_cast<float>(f.intensite), db(f.vraie_crete)});
    }
    serveur_.envoyer(msg::ExportFini{static_cast<std::uint8_t>(etat.bon ? 1 : 0), export_->vers(), etat.texte});
}

}  // namespace atelier::lien
