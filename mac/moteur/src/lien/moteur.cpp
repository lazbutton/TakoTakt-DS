// TakoTakt Atelier : le moteur vu du protocole (voir moteur.h).
#include "lien/moteur.h"

#include <algorithm>
#include <cmath>
#include <string_view>
#include <thread>
#include <utility>

#include <mach/mach_time.h>

#include "outils/rendre.h"
#include "registre_gen.h"

namespace atelier::lien {

namespace {

using std::chrono::milliseconds;

constexpr milliseconds CADENCE(33);         // ce qu'on voit : trente fois par seconde
constexpr milliseconds CADENCE_CHARGE(500);
// Rien ne sonne depuis ce temps : la carte se ferme (ouverte, elle empêcherait le Mac de dormir).
constexpr std::chrono::seconds REPOS(60);
constexpr float SILENCE_DB = -200;
// La coupure d'un fût dans le morceau. Cherchée par son nom : S04 l'ajoute au registre dans la même
// vague, et le moteur se compile avec ou sans.
constexpr std::string_view FUT_MUET = "fut_jeu.muet";

float db(double v) { return v <= 1e-10 ? SILENCE_DB : static_cast<float>(20 * std::log10(v)); }

std::uint8_t octet(int v) { return static_cast<std::uint8_t>(std::clamp(v, 0, 255)); }

msg::Position position_de(const ds::Place& p) {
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
    // L'intensité et la vraie crête viennent avec le mixage (S19).
    n.intensite = n.intensite_morceau = n.vraie_crete = SILENCE_DB;
    return n;
}

bool silencieux(const ds::Mesures& m) {
    return std::all_of(m.tranches.begin(), m.tranches.end(), [](const auto& t) { return t[0].crete <= 0 && t[1].crete <= 0; });
}

}  // namespace

// Les fils qui aident le fil du son : avec lui, un par piste.
constexpr int FILS_DE_PISTE = PISTES - 1;

Moteur::Moteur(Serveur& serveur, bool avec_son)
    : serveur_(serveur),
      avec_son_(avec_son),
      atelier_(OptionsAtelier{48000, FILS_DE_PISTE, 1}),
      passage_(atelier_),
      sortie_(materiel::creer_sortie(avec_son)) {
    fil_.rappel().apport(&passage_);
}

void Moteur::Passage::ajouter(double* entrelace, std::size_t n) noexcept [[clang::nonblocking]] {
    const std::uint64_t debut = tops_horloge();
    atelier.ajouter(entrelace, n);
    tops.fetch_add(tops_horloge() - debut, std::memory_order_relaxed);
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

Moteur::~Moteur() { fermer(); }

void Moteur::recu(const msg::Message& m, std::uint16_t code) {
    if (const auto* r = std::get_if<msg::Reglage>(&m)) {
        regler(r->tranche, r->rang, r->id, r->valeur);
    } else if (const auto* l = std::get_if<msg::Reglages>(&m)) {
        for (const msg::Valeur& v : l->valeurs) regler(l->tranche, v.rang, v.id, v.valeur);
    } else if (std::holds_alternative<msg::ProjetDebut>(m)) {
        chantier_.emplace();
        atelier_.projet_debut();
        // Tout repart des valeurs par défaut du registre, et non de celles du .sds : une piste qu'il
        // coupe, rétablie dans l'Atelier, s'entend.
        for (std::uint8_t t = 0; t < ds::PISTES_DS; t++)
            for (std::uint16_t id : {reg::id::tranche_muet, reg::id::tranche_solo, reg::id::piste_cote}) regler(t, 0, id, reg::trouver(id)->defaut);
        for (std::uint16_t id : {reg::id::morceau_tempo, reg::id::morceau_swing, reg::id::morceau_depart})
            regler(reg::tranche::morceau, 0, id, reg::trouver(id)->defaut);
        if (const reg::Reglage* fut = reg::trouver(FUT_MUET))
            for (std::uint16_t f = 0; f < ds::FUTS_DS; f++) regler(reg::tranche::batterie, f, fut->code, fut->defaut);
    } else if (std::holds_alternative<msg::ProjetFin>(m)) {
        if (chantier_) finir_projet();
    } else if (const auto* p = std::get_if<msg::DsProjet>(&m)) {
        const std::vector<std::uint8_t>& sds = p->sds.octets;
        // La relecture a une mémoire à elle : au fil de la console, seul à appeler le cœur.
        const bool bon = chantier_ ? fil_.demander([&sds](ds::ConsoleDS&) { return ds::ConsoleDS::lisible(sds); }) : fil_.charger(sds);
        if (!bon) serveur_.envoyer(msg::Erreur{msg::erreur::projet_ds, "le projet de la DS est illisible"});
        else if (chantier_) chantier_->sds = sds;
        else {
            // Le projet tel que la DS le joue : ses cinq pistes sont du côté DS (la console, remise à neuf
            // par le chargement, les joue toutes).
            for (std::uint8_t piste = 0; piste < PISTES; piste++) atelier_.regler(piste, 0, reg::id::piste_cote, 0);
            dire_place();       // au début, à l'arrêt, à son tempo
        }
    } else if (const auto* t = std::get_if<msg::Transport>(&m)) {
        const bool lecture = t->lecture != 0;
        const int mesure = t->mesure;
        if (lecture && !sonner()) return;
        fil_.faire([lecture, mesure](ds::ConsoleDS& c) {
            if (lecture) c.lire(mesure);
            else c.arreter();
        });
    } else if (const auto* s = std::get_if<msg::Scene>(&m)) {
        fil_.faire([n = s->scene](ds::ConsoleDS& c) { c.scene(n); });
        // À l'arrêt elle part tout de suite ; sans sortie ouverte, rien d'autre ne le dirait.
        if (!est_ouverte_) dire_place();
    } else if (const auto* n = std::get_if<msg::Note>(&m)) {
        if (n->velocite > 0 && !sonner()) return;
        if (n->tranche >= PISTES || n->note > 127) return;
        if (atelier_.cote_ds(n->tranche)) fil_.faire([x = *n](ds::ConsoleDS& c) { c.note(x.tranche, x.note, x.velocite); });
        else jouer(n->tranche, n->velocite > 0 ? Sorte::NoteJouee : Sorte::NoteRelachee, n->note, 0, n->velocite);
    } else if (const auto* f = std::get_if<msg::Frappe>(&m)) {
        if (f->velocite > 0 && !sonner()) return;
        if (atelier_.cote_ds(PISTE_BATTERIE)) fil_.faire([x = *f](ds::ConsoleDS& c) { c.frapper(x.fut, x.velocite); });
        else if (f->velocite > 0 && f->fut < FUTS) jouer(PISTE_BATTERIE, Sorte::Frappe, 0, f->fut, f->velocite);
    } else if (std::holds_alternative<msg::ToutRelacher>(m)) {
        fil_.faire([](ds::ConsoleDS& c) { c.tout_relacher(); });
        for (std::uint8_t piste = 0; piste < PISTES; piste++) jouer(piste, Sorte::Arret, 0, 0, 0);
    } else if (const auto* ef = std::get_if<msg::Effet>(&m)) {
        suite(atelier_.poser_effet(ef->tranche, ef->emplacement, ef->sorte), 2, ef->tranche, ef->emplacement, ef->sorte);
    } else if (const auto* ed = std::get_if<msg::EffetDeplacer>(&m)) {
        suite(atelier_.deplacer_effet(ed->tranche, ed->de, ed->vers), 2, ed->tranche, ed->de, 0);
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
        suite(atelier_.molette(mo->tranche, mo->quoi, mo->valeur), 0, mo->tranche, mo->quoi, 0);
    } else if (std::holds_alternative<msg::SortiesLire>(m)) {
        dire_sorties();
    } else if (const auto* o = std::get_if<msg::Sortie>(&m)) {
        // Ouverte tout de suite : c'est ainsi qu'on sait si elle marche, et à quelle fréquence. Sinon on
        // garde celle d'avant.
        const materiel::Choix avant = choix_;
        const bool sonnait = est_ouverte_;
        choix_ = {o->id, std::isfinite(o->frequence) ? std::max(o->frequence, 0.0) : 0, o->bloc};
        if (!ouvrir(choix_)) {
            choix_ = avant;
            if (sonnait) ouvrir(choix_);
        }
        dire_sorties();
    } else if (const auto* e = std::get_if<msg::Exporter>(&m)) {
        lancer_export(*e);
    } else {
        // Un message d'une fiche à venir, ou d'un code inconnu : noté, jamais une erreur.
        serveur_.envoyer(msg::Ignore{1, 0, 0, code});
    }
}

void Moteur::regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) {
    const reg::Reglage* r = reg::trouver(id);
    if (r == nullptr) {
        serveur_.envoyer(msg::Ignore{0, tranche, rang, id});
        return;
    }
    if (!reg::adresse_valide(*r, tranche, rang)) {
        serveur_.envoyer(msg::Erreur{msg::erreur::adresse, std::string("hors de sa portée : ") + r->id});
        return;
    }
    // Le moteur Atelier prend tout ce qu'il joue ; la console DS, ce qu'elle sait suivre.
    const double v = reg::borner(*r, valeur);
    atelier_.regler(tranche, rang, id, v);
    switch (id) {
        case reg::id::piste_cote: ordonner([tranche, v](ds::ConsoleDS& c) { c.cote_atelier(tranche, v >= 0.5); }); break;
        case reg::id::tranche_muet: ordonner([tranche, v](ds::ConsoleDS& c) { c.couper(tranche, v != 0); }); break;
        case reg::id::tranche_solo: ordonner([tranche, v](ds::ConsoleDS& c) { c.ecouter_seule(tranche, v != 0); }); break;
        case reg::id::morceau_tempo: ordonner([v](ds::ConsoleDS& c) { c.tempo(v); }); break;
        case reg::id::morceau_swing: ordonner([v](ds::ConsoleDS& c) { c.swing(v); }); break;
        case reg::id::morceau_depart: ordonner([v](ds::ConsoleDS& c) { c.depart(static_cast<int>(v)); }); break;
        default:
            if (std::string_view(r->id) == FUT_MUET) ordonner([rang, v](ds::ConsoleDS& c) { c.couper_fut(rang, v != 0); });
            break;
    }
}

void Moteur::ordonner(std::function<void(ds::ConsoleDS&)> ordre) {
    if (chantier_) chantier_->reglages.push_back(std::move(ordre));
    else fil_.faire(std::move(ordre));
}

// Le projet construit à côté prend la place de celui qui jouait. Sans .sds, la console est vide : celui
// du projet d'avant ne doit pas rester.
void Moteur::finir_projet() {
    Chantier c = std::move(*chantier_);
    chantier_.reset();
    const bool sans_ds = c.sds.empty();
    fil_.charger(sans_ds ? ds::ConsoleDS::projet_neuf() : std::move(c.sds));
    for (auto& r : c.reglages) fil_.faire(std::move(r));
    atelier_.projet_fin();
    dire_place();
}

bool Moteur::sonner() {
    derniere_vie_ = std::chrono::steady_clock::now();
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
    // Aucun rappel ne tourne : le moteur Atelier se met à la fréquence de la carte, et ses fils entrent
    // dans son groupe de travail.
    atelier_.frequence(ouverte_.frequence);
    atelier_.equipe().rejoindre(sortie_->groupe(), avec_son_ ? ouverte_.bloc / ouverte_.frequence : 0);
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

// Où l'on en est, tout de suite, même sans sortie ouverte.
void Moteur::dire_place() {
    position_ = position_de(fil_.demander([](ds::ConsoleDS& c) { return c.place(); }));
    serveur_.envoyer(position_);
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
    atelier_.ramasser();
    if (!est_ouverte_) return -1;
    const Heure maintenant = std::chrono::steady_clock::now();
    switch (sortie_->changement()) {
        case materiel::Sortie::Change::a_rouvrir: {
            // Débranchée, celle qu'on avait choisie laisse la place à celle du système. À une autre
            // fréquence : on suit la carte.
            choix_.frequence = 0;
            if (!choix_.id.empty() && sortie_->prevue(choix_).id.empty()) choix_.id.clear();
            if (!ouvrir(choix_)) {
                fil_.faire([](ds::ConsoleDS& c) { c.arreter(); });
                dire_place();
            }
            dire_sorties();
            break;
        }
        case materiel::Sortie::Change::liste: dire_sorties(); break;
        case materiel::Sortie::Change::rien: break;
    }
    if (!est_ouverte_) return -1;
    if (maintenant - envoi_ >= CADENCE) dire(fil_.entendus(ouverte_.retard), maintenant);
    if (maintenant - derniere_vie_ > REPOS) {
        fermer();
        return -1;
    }
    auto reste = std::chrono::duration_cast<milliseconds>(envoi_ + CADENCE - std::chrono::steady_clock::now());
    return static_cast<int>(std::clamp<long long>(reste.count(), 1, CADENCE.count()));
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
    Releve releve;
    std::array<mixage::Niveaux, TRANCHES> cumul{};
    bool releves = false;
    while (atelier_.relever(releve)) {
        releves = true;
        for (std::size_t t = 0; t < TRANCHES; t++)
            for (std::size_t cote = 0; cote < 2; cote++) {
                cumul[t].crete[cote] = std::max(cumul[t].crete[cote], releve.tranches[t].crete[cote]);
                cumul[t].energie[cote] += releve.tranches[t].energie[cote];
            }
        for (std::size_t t = 0; t < TRANCHES; t++) cumul[t].trames += releve.tranches[t].trames;
        for (std::size_t f = 0; f < FUTS; f++) futs_atelier_[f] = std::max(futs_atelier_[f], releve.futs[f]);
        voix_atelier_ = releve.voix;
        voix_atelier_total_ = releve.voix_total;
        atelier_au_repos_ = releve.repos;
    }
    for (std::size_t t = 0; releves && t < TRANCHES; t++) {
        const mixage::Niveaux& n = cumul[t];
        auto& vers = mesures_.tranches[t];
        const bool remplace = t == GENERAL || (t < PISTES && !atelier_.cote_ds(static_cast<std::uint8_t>(t)));
        for (std::size_t cote = 0; cote < 2; cote++) {
            // Les énergies de l'Atelier sont comptées sur ses trames : ramenées à celles de la console.
            const double energie = n.trames > 0 ? n.energie[cote] * static_cast<double>(mesures_.trames) / static_cast<double>(n.trames) : 0;
            if (remplace) vers[cote] = {n.crete[cote], energie};
            else if (t >= PISTES) vers[cote] = {std::max(vers[cote].crete, n.crete[cote]), vers[cote].energie + energie};
        }
    }
    const std::uint64_t tops = passage_.tops.load(std::memory_order_relaxed);
    mach_timebase_info_data_t base{};
    mach_timebase_info(&base);
    // La charge : le calcul de la console, et le temps que le moteur Atelier a pris dans le fil du son.
    const double atelier_s = static_cast<double>(tops - tops_dits_) * base.numer / base.denom * 1e-9;
    calcul_s_ += atelier_s;
    tops_dits_ = tops;
    crete_ = std::max(crete_, crete_console + (son_entendu > 0 ? atelier_s / son_entendu : 0));

    const ds::Instantane& der = entendus.back();
    const bool vie = der.place.lecture || !der.repos || !atelier_au_repos_;
    if (vie) derniere_vie_ = maintenant;

    // Au repos, rien ne part : chaque message n'est envoyé que s'il dit du neuf. Une app qui n'a pas
    // encore lu le précédent n'en reçoit pas d'autre ; elle aura le suivant. La fin du projet d'avant,
    // qu'on entend encore un instant après un chargement, n'est plus la place de celui-ci.
    if (der.projet == fil_.projets()) {
        msg::Position p = position_de(der.place);
        if (p != position_ && serveur_.envoyer_si_libre(p)) position_ = p;
        msg::Voix v = voix_de(der.voix);
        v.total = octet(v.total + voix_atelier_total_);
        for (std::size_t t = 0; t < PISTES; t++) v.pistes[t] = octet(v.pistes[t] + voix_atelier_[t]);
        if (v != voix_ && serveur_.envoyer_si_libre(v)) voix_ = v;
    }
    const bool silence = silencieux(mesures_);
    if (!silence || !silence_dit_) {
        msg::Niveaux niveaux = niveaux_de(mesures_);
        // La batterie du côté Atelier : ses huit fûts, à la place des trois de la console.
        if (!atelier_.cote_ds(PISTE_BATTERIE)) {
            niveaux.futs.clear();
            for (double f : futs_atelier_) niveaux.futs.push_back(db(f));
        }
        if (serveur_.envoyer_si_libre(niveaux)) silence_dit_ = silence;
    }
    mesures_ = {};
    futs_atelier_ = {};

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
}

void Moteur::lancer_export(const msg::Exporter& e) {
    Demande d;
    d.vers = e.chemin;
    d.pistes = e.quoi == 1;
    d.flottant = e.format == 1;
    d.frequence = e.frequence > 0 ? e.frequence : 48000;
    d.mesures = e.mesures;
    std::string pourquoi;
    // Le projet tel qu'on l'entend : ses coupures, son écoute seule, son tempo.
    std::vector<std::uint8_t> sds = fil_.demander([](ds::ConsoleDS& c) { return c.projet(); });
    if (e.quoi > 1 || e.format > 1) pourquoi = "une sorte d'export inconnue";
    else if (d.frequence < outils::FREQUENCE_MIN || d.frequence > outils::FREQUENCE_MAX) pourquoi = "fréquence hors de 8 000 à 384 000 Hz";
    else if (export_.lancer(sds, d, pourquoi)) {
        serveur_.surveiller(export_.fd(), [this] { suivre_export(); });
        return;
    }
    serveur_.envoyer(msg::ExportFini{0, e.chemin, pourquoi});
}

void Moteur::suivre_export() {
    Export::Etat etat = export_.lire();
    if (!etat.fini) {
        serveur_.envoyer_si_libre(msg::ExportAvance{static_cast<float>(etat.part)});
        return;
    }
    serveur_.surveiller(-1, {});
    if (etat.bon) serveur_.envoyer(msg::ExportAvance{1});
    serveur_.envoyer(msg::ExportFini{static_cast<std::uint8_t>(etat.bon ? 1 : 0), export_.vers(), etat.texte});
}

}  // namespace atelier::lien
