// TakoTakt Atelier : les claviers MIDI branchés au Mac (voir claviers.h).
#include "lien/claviers.h"

#include <algorithm>
#include <chrono>
#include <cstddef>
#include <cstdint>
#include <initializer_list>
#include <memory>
#include <mutex>
#include <span>
#include <string>
#include <thread>
#include <utility>
#include <vector>

#include <fcntl.h>
#include <unistd.h>

#include "materiel/ancre.h"
#include "registre_gen.h"

namespace atelier::lien {

namespace {

using sequence::Recu;

constexpr int CANAL_BATTERIE = 9;           // le dixième, comme la DS et General MIDI

// Les contrôles qui ont un sens à eux.
enum Controle : std::uint8_t { MODULATION = 1, PEDALE = 64, TOUT_COUPER = 120, TOUT_REMETTRE = 121, TOUT_RELACHER = 123 };

// Ceux qui ne sont pas des boutons : les banques (0, 32), le choix d'un paramètre caché et sa valeur (6, 38, 96 à
// 101).
bool est_un_bouton(std::uint8_t numero) {
    return numero != 0 && numero != 32 && numero != 6 && numero != 38 && (numero < 96 || numero > 101) && numero < TOUT_COUPER;
}

}  // namespace

Claviers::Claviers(std::unique_ptr<materiel::Midi> midi, sequence::Direct& direct)
    : direct_(direct), seconde_(static_cast<std::uint64_t>(1 / materiel::secondes_par_top())), midi_(std::move(midi)) {
    if (pipe(tuyau_) == 0)
        for (const int fd : tuyau_) {
            fcntl(fd, F_SETFL, O_NONBLOCK);
            fcntl(fd, F_SETFD, FD_CLOEXEC);
        }
}

Claviers::~Claviers() {
    // Rien ne reste à sonner dehors. Une fin datée un peu plus loin part avec nous : on l'attend, avant de fermer.
    std::uint64_t fin = 0;
    for (Machine& x : machines_) {
        if (x.sonnent.none()) continue;
        finir_dehors(x);
        fin = std::max(fin, x.derniere);
    }
    const std::uint64_t ici = tops_horloge();
    if (fin > ici && fin - ici < seconde_) std::this_thread::sleep_for(std::chrono::duration<double>(static_cast<double>(fin - ici) / static_cast<double>(seconde_) + 0.002));
    midi_.reset();
    for (const int fd : tuyau_)
        if (fd >= 0) close(fd);
}

// ---- Le fil des ordres.

void Claviers::ouvrir() {
    if (!midi_ouvert_) midi_ouvert_ = midi_->ouvrir(*this);
    accorder();
}

Claviers::Choix Claviers::choix_de(const materiel::PortMidi& p) const {
    if (const auto i = choix_.find(p.id); i != choix_.end()) return i->second;
    Choix c;
    if (p.reseau) c.vers = VERS_LE_CANAL;
    return c;
}

void Claviers::accorder() {
    if (!midi_ouvert_) return;
    const std::vector<materiel::PortMidi> ports = midi_->entrees();
    // Brancher et débrancher se font sans le verrou : Core MIDI y attend peut-être son propre fil, qui le veut.
    std::vector<std::string> a_oter;
    std::vector<std::pair<std::string, int>> a_brancher;
    {
        const std::lock_guard garde(verrou_);
        for (auto& e : entrees_) {
            const auto p = std::find_if(ports.begin(), ports.end(), [&](const materiel::PortMidi& x) { return x.id == e->id; });
            const Choix c = p != ports.end() ? choix_de(*p) : Choix{};
            if (e->la && (p == ports.end() || !c.active)) {
                for (int canal = 0; canal < 16; canal++) tout_relacher(*e, canal, 0);
                e->la = false;
                a_oter.push_back(e->id);
            }
            e->choix = c;
        }
        for (const materiel::PortMidi& p : ports) {
            const Choix c = choix_de(p);
            if (!c.active) continue;
            auto i = std::find_if(entrees_.begin(), entrees_.end(), [&](const auto& e) { return e->id == p.id; });
            if (i == entrees_.end()) {
                entrees_.push_back(std::make_unique<Entree>());
                i = entrees_.end() - 1;
                (*i)->id = p.id;
                (*i)->choix = c;
                if (const auto r = roles_.find(p.id); r != roles_.end()) (*i)->role = r->second;
            }
            if ((*i)->la) continue;
            (*i)->la = true;
            a_brancher.emplace_back(p.id, static_cast<int>(i - entrees_.begin()));
        }
    }
    for (const std::string& id : a_oter) midi_->debrancher(id);
    for (const auto& [id, numero] : a_brancher)
        if (!midi_->brancher(id, numero)) {
            const std::lock_guard garde(verrou_);
            entrees_[static_cast<std::size_t>(numero)]->la = false;
        }
    relacher_les_machines();
}

void Claviers::regler(const msg::MidiEntree& e) {
    {
        const std::lock_guard garde(verrou_);
        Choix c;
        c.active = e.active != 0;
        c.horloge = e.horloge != 0;
        c.vers = est_piste(e.vers) || e.vers == VERS_LE_CANAL ? e.vers : VERS_LA_CHOISIE;
        choix_[e.id] = c;
    }
    accorder();
}

void Claviers::sortie(const std::string& id) {
    sortie_ = id;
    direct_.envoyer(!id.empty());
}

void Claviers::surface(const msg::MidiSurface& s) {
    const std::lock_guard garde(verrou_);
    Role r = roles_[s.id];
    r.canaux = s.canaux;
    r.controles.reset();
    for (const std::uint8_t c : s.controles)
        if (c < 128) r.controles.set(c);
    roles_[s.id] = r;
    for (auto& e : entrees_)
        if (e->id == s.id) tenir_ce_role(*e, r);
}

void Claviers::ramener(const msg::MidiGamme& g) {
    const std::lock_guard garde(verrou_);
    roles_[g.id].ramener = g.ramener != 0;
    // Une touche tenue finit la note qu'elle a jouée : rien à relâcher.
    for (auto& e : entrees_)
        if (e->id == g.id) e->role.ramener = g.ramener != 0;
}

// Ce qui était tenu et part maintenant à l'app ne se relâcherait jamais : cela finit ici.
void Claviers::tenir_ce_role(Entree& e, const Role& r) {
    const bool sans_pedale = r.controles[PEDALE] && !e.role.controles[PEDALE];
    for (int canal = 0; canal < 16; canal++) {
        const auto c = static_cast<std::size_t>(canal);
        if ((r.canaux >> canal & 1) != 0 || (sans_pedale && e.pedale[c])) tout_relacher(e, canal, 0);
    }
    e.role = r;
}

void Claviers::gamme(const Gamme& g) {
    const std::lock_guard garde(verrou_);
    gamme_ = g;
}

bool Claviers::envoyer(const std::string& sortie, std::span<const std::uint8_t> octets) {
    if (octets.size() > ENVOI_MAX || !materiel::decouper(octets, [](std::span<const std::uint8_t>) {})) return false;
    // Sans le verrou : l'appareil peut disparaître pendant l'envoi, et le dire d'un autre fil.
    if (midi_ouvert_ && !octets.empty()) midi_->envoyer(sortie, octets);
    return true;
}

void Claviers::piste(std::uint8_t tranche) {
    const std::lock_guard garde(verrou_);
    if (est_piste(tranche)) piste_ = tranche;
}

void Claviers::kits(std::uint16_t lesquelles) {
    // Une touche tenue finit la note qu'elle a jouée, sur l'instrument qu'était la piste : rien à relâcher.
    const std::lock_guard garde(verrou_);
    kits_ = static_cast<std::uint16_t>(lesquelles | 1u << PISTE_BATTERIE);
}

void Claviers::suivre(bool externe) {
    const std::lock_guard garde(verrou_);
    externe_ = externe;
}

void Claviers::carte(bool ouverte) {
    // Fermée : ce qui est décidé part, puis tout finit. Plus rien ne le ferait.
    if (!ouverte && std::ranges::any_of(machines_, [](const Machine& x) { return x.joue || x.sonnent.any() || x.jouees.any(); })) {
        porter();
        for (Machine& x : machines_) finir_dehors(x);
        direct_.dehors().oublier();
    }
    const std::lock_guard garde(verrou_);
    // Demandée depuis que cette ronde a regardé (veut_le_son) : la prochaine l'ouvrira, et ce qui l'attend reste.
    if (!ouverte && attend_ && veut_le_son_.load()) return;
    // Elle ne s'est pas ouverte, ou vient de se fermer : ce qui l'attendait ne sonnera pas.
    if (!ouverte && (ouverte_ || attend_)) {
        direct_.oublier();
        dites_ = donnees_;
    }
    ouverte_ = ouverte;
    attend_ = false;
}

bool Claviers::attend_une_note(const Geste& g) {
    const std::lock_guard garde(verrou_);
    if (g.apres <= dites_ || !ouverte_) return false;
    if (tops_horloge() < g.heure + seconde_ / 4) return true;
    dites_ = g.apres;
    return false;
}

void Claviers::note_dite() {
    const std::lock_guard garde(verrou_);
    dites_ = std::min(dites_ + 1, donnees_);
}

void Claviers::tout_ici(bool oui) {
    const std::lock_guard garde(verrou_);
    tout_ici_ = oui;
}

msg::MidiPorts Claviers::ports() {
    msg::MidiPorts m;
    m.sortie = sortie_;
    if (!midi_ouvert_) return m;
    const auto entrees = midi_->entrees();
    for (const materiel::PortMidi& p : midi_->sorties()) m.sorties.push_back({p.id, p.nom});
    const std::lock_guard garde(verrou_);
    for (const materiel::PortMidi& p : entrees) {
        const Choix c = choix_de(p);
        m.entrees.push_back({p.id, p.nom, static_cast<std::uint8_t>(p.reseau), static_cast<std::uint8_t>(c.active), c.vers,
                             static_cast<std::uint8_t>(c.horloge)});
    }
    return m;
}

std::string Claviers::nom_de(int entree) const {
    const std::lock_guard garde(verrou_);
    const auto i = static_cast<std::size_t>(entree);
    return i < entrees_.size() ? entrees_[i]->id : std::string{};
}

void Claviers::porter() {
    materiel::MessageMidi m;
    while (direct_.relever(m)) midi_->envoyer(sortie_, m);
    for (sequence::VersUneMachine v; direct_.dehors().relever(v);) {
        Machine& x = machines_[v.tranche];
        const std::uint8_t etat = v.message.octets[0] & 0xF0, note = v.message.octets[1] & 0x7F;
        noter(x, v);
        // Son port n'est pas là : la note ne part pas. Sa fin, si elle est déjà dite, non plus.
        if (etat == 0x80 ? !x.sonnent[note] : !la(x.port)) continue;
        if (etat == 0x90) x.canal_qui_sonne = v.message.octets[0] & 15;
        if (etat == 0x80 || etat == 0x90) x.sonnent.set(note, etat == 0x90);
        x.derniere = std::max(x.derniere, v.message.heure);
        midi_->envoyer(x.port, v.message);
    }
}

// ---- Les bras qui jouent une machine.

bool Claviers::la(const std::string& sortie) const {
    return !sortie.empty() && std::ranges::find(sorties_la_, sortie) != sorties_la_.end();
}

void Claviers::noter(Machine& x, const sequence::VersUneMachine& v) {
    const std::uint8_t etat = v.message.octets[0] & 0xF0, note = v.message.octets[1] & 0x7F, force = v.message.octets[2];
    if (etat != 0x80 && etat != 0x90) return;
    x.jouees.set(note, etat == 0x90);
    if (etat == 0x80 && x.jouees.any()) return;
    // Une note brève, commencée et finie avant que l'app l'apprenne, se dit quand même ; sa fin juste après (tirer).
    if (etat == 0x80 && x.a_dire && x.neuf.velocite > 0) return;
    if (etat == 0x90 && x.a_dire && x.neuf.velocite >= force) return;
    x.neuf = {v.tranche, note, etat == 0x90 ? force : std::uint8_t{0}};
    x.a_dire = true;
}

bool Claviers::sonne_dehors() const {
    return std::ranges::any_of(machines_, [](const Machine& x) { return x.jouees.any(); });
}

bool Claviers::une_machine() const {
    return sonne_dehors() || std::ranges::any_of(machines_, [](const Machine& x) { return x.joue; });
}

bool Claviers::tirer(msg::MachineJoue& m) {
    for (Machine& x : machines_) {
        if (!x.a_dire) continue;
        m = x.neuf;
        // Dite, et déjà finie : sa fin reste à dire.
        x.a_dire = m.velocite > 0 && x.jouees.none();
        if (x.a_dire) x.neuf.velocite = 0;
        return true;
    }
    return false;
}

void Claviers::machine(std::uint8_t tranche, bool oui, std::uint8_t canal) {
    // Ce qui sonne finit de lui-même : le fil du son apprend la même chose (dehors.h).
    Machine& x = machines_[tranche];
    if (x.joue == oui && x.canal == canal) return;
    x.joue = oui;
    x.canal = canal;
    relacher_les_machines();
}

void Claviers::molette(std::uint8_t tranche, std::uint8_t controle, double valeur) {
    const Machine& x = machines_[tranche];
    if (!x.joue || controle == 0 || !la(x.port)) return;
    materiel::MessageMidi m;
    m.heure = tops_horloge();
    m.octets[0] = static_cast<std::uint8_t>(0xB0 | x.canal);
    m.octets[1] = controle;
    m.octets[2] = sequence::Dehors::sept_bits(valeur);
    m.nombre = 3;
    midi_->envoyer(x.port, m);
}

void Claviers::port(std::uint8_t tranche, const std::string& sortie) {
    Machine& x = machines_[tranche];
    if (x.port != sortie) finir_dehors(x);
    x.port = sortie;
    relacher_les_machines();
}

void Claviers::finir_dehors(Machine& x) {
    if (x.jouees.any()) {
        x.jouees.reset();
        x.neuf = {static_cast<std::uint8_t>(&x - machines_.data()), 0, 0};
        x.a_dire = true;
    }
    if (x.sonnent.none()) return;
    // Après le dernier message parti : une note peut être datée de quelques millièmes plus tard, et sa fin passerait devant.
    x.derniere = std::max(tops_horloge(), x.derniere + 1);
    for (std::uint8_t n = 0; n < 128; n++) {
        if (!x.sonnent[n]) continue;
        materiel::MessageMidi m;
        m.heure = x.derniere;
        m.octets[0] = static_cast<std::uint8_t>(0x80 | x.canal_qui_sonne);
        m.octets[1] = n;
        m.octets[2] = 64;
        m.nombre = 3;
        midi_->envoyer(x.port, m);
    }
    x.sonnent.reset();
}

void Claviers::relacher_les_machines() {
    if (!midi_ouvert_ || std::ranges::none_of(machines_, [](const Machine& x) { return x.joue && !x.port.empty(); })) return;
    sorties_la_.clear();
    for (const materiel::PortMidi& p : midi_->sorties()) sorties_la_.push_back(p.id);
    std::erase_if(relachees_, [this](const auto& r) { return !la(r.first); });
    for (Machine& x : machines_) {
        if (!la(x.port)) {
            x.sonnent.reset();      // parti avec son câble : à son retour, tout s'y relâche
            continue;
        }
        if (!x.joue || !relachees_.insert({x.port, x.canal}).second) continue;
        // La pédale, le contrôle fait pour cela, puis chaque note : certaines machines n'écoutent que les notes.
        std::vector<std::uint8_t> tout;
        const auto dire = [&tout, &x](std::uint8_t etat, std::uint8_t a, std::uint8_t b) {
            for (const std::uint8_t o : {static_cast<std::uint8_t>(etat | x.canal), a, b}) tout.push_back(o);
        };
        dire(0xB0, PEDALE, 0);
        dire(0xB0, TOUT_RELACHER, 0);
        for (std::uint8_t n = 0; n < 128; n++) dire(0x80, n, 64);
        midi_->envoyer(x.port, tout);
    }
}

void Claviers::vider() noexcept {
    // Le tuyau d'abord, le drapeau ensuite : dans l'autre sens, un message arrivé entre les deux laissait le drapeau levé et
    // le tuyau vide, et plus rien ne réveillait. Ici, il est rangé avant que la ronde ne commence.
    char jete[64];
    while (read(tuyau_[0], jete, sizeof jete) > 0) {}
    reveille_.store(false);
}

// ---- Le fil de Core MIDI.

void Claviers::reveiller() noexcept {
    if (reveille_.exchange(true)) return;
    const char un = 1;
    // Le tuyau plein, il est déjà réveillé.
    [[maybe_unused]] const ssize_t n = write(tuyau_[1], &un, 1);
}

void Claviers::ports_changes() {
    ports_changes_.store(true);
    reveiller();
}

void Claviers::pousser(const Geste& g) {
    // Plein, le fil des ordres est à la traîne : le geste se perd, le suivant dira où en est le bouton.
    gestes_.pousser(g);
    reveiller();
}

// À l'app, tel quel. Le fil des ordres à la traîne : on lui épargne d'abord la pression, qui revient sans cesse,
// pour qu'un pad relâché ne se perde pas.
void Claviers::a_l_app(int entree, std::uint64_t heure, std::span<const std::uint8_t> octets) {
    const int sorte = octets[0] & 0xF0;
    if ((sorte == 0xA0 || sorte == 0xD0) && gestes_.attente() > GESTES / 2) return;
    Geste g;
    if (octets.size() > g.message.size()) return;
    g.quoi = Geste::Quoi::surface;
    g.entree = entree;
    g.heure = heure;
    if (sorte == 0x80 || (sorte == 0x90 && octets[2] == 0)) g.apres = donnees_;
    g.taille = static_cast<std::uint8_t>(octets.size());
    std::copy(octets.begin(), octets.end(), g.message.begin());
    pousser(g);
}

// Pour le fil du son. La carte fermée, rien ne l'attend, sauf si quelque chose vient de demander qu'elle s'ouvre.
void Claviers::donner(const Recu& r) {
    if ((ouverte_ || attend_) && direct_.recevoir(r) && (r.quoi == Recu::Quoi::note || r.quoi == Recu::Quoi::frappe)) donnees_++;
}

void Claviers::sonner() {
    if (ouverte_ || attend_) return;
    attend_ = true;
    veut_le_son_.store(true);
    reveiller();
}

void Claviers::sonner_pour_l_horloge(std::uint64_t heure) {
    if (ouverte_ || attend_ || (demandee_ != 0 && heure < demandee_ + 5 * seconde_)) return;
    demandee_ = heure;
    sonner();
}

std::uint8_t Claviers::fut_de(std::uint8_t note) {
    enum : std::uint8_t { KICK, CAISSE, CHARLEY, OUVERT, CLAP, TOM, PERC, RIDE };
    static constexpr std::uint8_t GENERAL[] = {
        KICK, KICK, PERC, CAISSE, CLAP, CAISSE, TOM, CHARLEY, TOM, CHARLEY, TOM, OUVERT,        // 35 à 46
        TOM, TOM, RIDE, TOM, RIDE, RIDE, RIDE, PERC, RIDE, PERC, RIDE, PERC, RIDE};             // 47 à 59
    // La touche blanche où l'on est, ou celle d'en dessous.
    static constexpr std::uint8_t BLANCHES[] = {0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6};
    if (note >= 60) return note == 72 ? RIDE : BLANCHES[note % 12];
    if (note >= 35) return GENERAL[note - 35];
    const int n = note % 12;
    return n < 2 ? KICK : (n < 6 ? CAISSE : CHARLEY);
}

std::uint8_t Claviers::piste_de(const Entree& e, int canal) const {
    if (est_piste(e.choix.vers)) return e.choix.vers;
    if (e.choix.vers == VERS_LE_CANAL) {
        if (canal < PISTE_BATTERIE) return static_cast<std::uint8_t>(canal);
        if (canal == CANAL_BATTERIE) return PISTE_BATTERIE;
    }
    return piste_;
}

void Claviers::recu(int entree, const materiel::MessageMidi& m) {
    const std::lock_guard garde(verrou_);
    if (entree < 0 || static_cast<std::size_t>(entree) >= entrees_.size() || m.nombre == 0) return;
    Entree& e = *entrees_[static_cast<std::size_t>(entree)];
    if (!e.la) return;
    const std::uint64_t heure = m.heure != 0 ? m.heure : tops_horloge();
    if (m.octets[0] >= 0xF0) {
        horloge(e, entree, m, heure);
        return;
    }
    const std::span<const std::uint8_t> octets(m.octets, m.nombre);
    if (e.role.prend(m)) {
        a_l_app(entree, heure, octets);
        return;
    }
    const int canal = m.octets[0] & 15;
    Geste g;
    g.tranche = piste_de(e, canal);
    switch (m.octets[0] & 0xF0) {
        case 0x80:
        case 0x90: jouer(e, canal, m, heure); break;
        case 0xA0:
        case 0xD0:
            g.numero = reg::molette::toucher;
            g.valeur = static_cast<float>(m.octets[(m.octets[0] & 0xF0) == 0xA0 ? 2 : 1]) / 127;
            pousser(g);
            break;
        case 0xB0: controler(e, entree, canal, m, heure); break;
        case 0xE0: {
            const int v = (m.octets[1] | m.octets[2] << 7) - 8192;
            g.numero = reg::molette::hauteur;
            // Le haut a une marche de moins que le bas : les deux vont au bout.
            g.valeur = static_cast<float>(v) / (v > 0 ? 8191 : 8192);
            pousser(g);
            break;
        }
        default:
            // Un changement de programme : un clavier n'en fait rien ici, une surface le dit.
            if (e.role.surface()) a_l_app(entree, heure, octets);
            break;
    }
}

void Claviers::exclusif(int entree, std::uint64_t heure, std::span<const std::uint8_t> octets) {
    const std::lock_guard garde(verrou_);
    if (entree < 0 || static_cast<std::size_t>(entree) >= entrees_.size() || octets.empty()) return;
    const Entree& e = *entrees_[static_cast<std::size_t>(entree)];
    if (e.la && e.role.surface()) a_l_app(entree, heure != 0 ? heure : tops_horloge(), octets);
}

void Claviers::jouer(Entree& e, int canal, const materiel::MessageMidi& m, std::uint64_t heure) {
    const std::uint8_t note = m.octets[1] & 0x7F, velocite = m.octets[2] & 0x7F;
    if ((m.octets[0] & 0xF0) == 0x80 || velocite == 0) {
        auto& gardee = e.gardees[static_cast<std::size_t>(canal)][note];
        if (e.pedale[static_cast<std::size_t>(canal)]) gardee = e.tenues[static_cast<std::size_t>(canal)][note] != 0;
        else relacher(e, canal, note, heure);
        return;
    }
    const std::uint8_t piste = piste_de(e, canal);
    if (!tout_ici_) sonner();
    // Un kit, sur quelque piste qu'il soit, se joue comme la batterie. Pendant l'écoute d'un .sds, les pistes sont celles de
    // la DS : elle n'en a qu'un.
    if (tout_ici_ ? piste == PISTE_BATTERIE : (kits_ >> piste & 1) != 0) {
        const std::uint8_t fut = fut_de(note);
        if (tout_ici_) pousser({Geste::Quoi::frappe, piste, 0, fut, 0, static_cast<float>(velocite)});
        else donner({heure, Recu::Quoi::frappe, piste, fut, velocite, 0});
        return;
    }
    // Rejouée pendant que la pédale la garde : elle finit, puis repart.
    relacher(e, canal, note, heure);
    // (Pendant l'écoute d'un .sds, la tonalité du morceau n'est pas celle qu'on entend.)
    const std::uint8_t jouee = e.role.ramener && !tout_ici_ ? gamme_.ramener(note) : note;
    // Une autre touche tient déjà cette note, ramenées toutes deux au même endroit : elle finit de même.
    if (sonne(e, canal, piste, jouee)) finir(piste, jouee, heure);
    e.tenues[static_cast<std::size_t>(canal)][note] = static_cast<std::uint8_t>(piste + 1);
    e.jouees[static_cast<std::size_t>(canal)][note] = jouee;
    if (tout_ici_) pousser({Geste::Quoi::note, piste, 0, jouee, 0, static_cast<float>(velocite)});
    else donner({heure, Recu::Quoi::note, piste, jouee, velocite, 0});
}

// Une touche de ce canal tient-elle cette note sur cette piste ?
bool Claviers::sonne(const Entree& e, int canal, std::uint8_t piste, std::uint8_t note) {
    const auto& tenues = e.tenues[static_cast<std::size_t>(canal)];
    const auto& jouees = e.jouees[static_cast<std::size_t>(canal)];
    for (std::size_t n = 0; n < tenues.size(); n++)
        if (tenues[n] == piste + 1 && jouees[n] == note) return true;
    return false;
}

void Claviers::finir(std::uint8_t piste, std::uint8_t note, std::uint64_t heure) {
    if (tout_ici_) pousser({Geste::Quoi::note, piste, 0, note, 0, 0});
    else donner({heure, Recu::Quoi::note, piste, note, 0, 0});
}

// Sur la piste où elle a commencé, même si l'on en a choisi une autre depuis. Deux touches ramenées à la même
// note : elle finit avec la dernière.
void Claviers::relacher(Entree& e, int canal, std::uint8_t note, std::uint64_t heure) {
    std::uint8_t& tenue = e.tenues[static_cast<std::size_t>(canal)][note];
    e.gardees[static_cast<std::size_t>(canal)][note] = false;
    if (tenue == 0) return;
    const auto piste = static_cast<std::uint8_t>(tenue - 1);
    tenue = 0;
    const std::uint8_t jouee = e.jouees[static_cast<std::size_t>(canal)][note];
    if (!sonne(e, canal, piste, jouee)) finir(piste, jouee, heure);
}

void Claviers::tout_relacher(Entree& e, int canal, std::uint64_t heure) {
    e.pedale[static_cast<std::size_t>(canal)] = false;
    for (int n = 0; n < 128; n++) relacher(e, canal, static_cast<std::uint8_t>(n), heure);
}

void Claviers::controler(Entree& e, int entree, int canal, const materiel::MessageMidi& m, std::uint64_t heure) {
    const std::uint8_t numero = m.octets[1] & 0x7F, v = m.octets[2] & 0x7F;
    const auto c = static_cast<std::size_t>(canal);
    Geste g;
    g.tranche = piste_de(e, canal);
    if (numero == PEDALE) {
        e.pedale[c] = v >= 64;
        for (int n = 0; n < 128 && !e.pedale[c]; n++)
            if (e.gardees[c][static_cast<std::size_t>(n)]) relacher(e, canal, static_cast<std::uint8_t>(n), heure);
    } else if (numero == TOUT_COUPER || numero >= TOUT_RELACHER) {
        tout_relacher(e, canal, heure);
    } else if (numero == TOUT_REMETTRE) {
        if (e.pedale[c]) tout_relacher(e, canal, heure);
        for (std::uint8_t quoi : {reg::molette::hauteur, reg::molette::modulation, reg::molette::toucher}) {
            g.numero = quoi;
            pousser(g);
        }
    } else if (numero == MODULATION) {
        g.numero = reg::molette::modulation;
        g.valeur = static_cast<float>(v) / 127;
        pousser(g);
    } else if (est_un_bouton(numero)) {
        g.quoi = Geste::Quoi::controle;
        g.entree = entree;
        g.canal = static_cast<std::uint8_t>(canal);
        g.numero = numero;
        g.valeur = static_cast<float>(v) / 127;
        pousser(g);
    }
}

void Claviers::horloge(Entree& e, int entree, const materiel::MessageMidi& m, std::uint64_t heure) {
    if (!externe_ || tout_ici_ || !e.choix.horloge) return;
    Recu r;
    r.heure = heure;
    switch (m.octets[0]) {
        case 0xF8: r.quoi = Recu::Quoi::horloge; break;
        case 0xFA: r.quoi = Recu::Quoi::depart; break;
        case 0xFB: r.quoi = Recu::Quoi::reprise; break;
        case 0xFC: r.quoi = Recu::Quoi::arret; break;
        case 0xF2:
            r.quoi = Recu::Quoi::place;
            r.place = static_cast<std::uint16_t>(m.octets[1] | m.octets[2] << 7);
            break;
        default: return;        // un clavier dit aussi qu'il est là, trois fois par seconde (0xFE)
    }
    // Deux machines qui battent ensemble : la première garde la main tant qu'elle ne se tait pas une seconde.
    if (meneuse_ != entree) {
        if (meneuse_ >= 0 && heure < battue_ + seconde_) return;
        meneuse_ = entree;
    }
    battue_ = heure;
    // Dès qu'elle bat, la carte s'ouvre : au départ, le tempo sera déjà connu, et la première note à l'heure.
    if (r.quoi != Recu::Quoi::arret) sonner_pour_l_horloge(heure);
    donner(r);
}

}  // namespace atelier::lien
