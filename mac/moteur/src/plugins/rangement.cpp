// TakoTakt Atelier : quel plugin est où (voir rangement.h).
#include "plugins/rangement.h"

#include <algorithm>
#include <chrono>
#include <cstddef>
#include <utility>
#include <variant>

#include "plugins/cocoa.h"
#include "plugins/fenetre.h"
#include "plugins/loge.h"
#include "plugins/plugin.h"
#include "registre_gen.h"

namespace atelier::plugins {

namespace {
// plugin_fenetre.etat.
constexpr std::uint8_t FERMEE = 0, OUVERTE = 1, S_OUVRE = 2;
// L'app relit un état à chaque fois qu'on lui dit qu'il a changé, et il peut peser.
constexpr std::chrono::milliseconds ENTRE_DEUX_CHANGEMENTS(250);
}  // namespace

Rangement::Case* Rangement::de(std::uint8_t tranche, std::uint8_t emplacement) {
    if (tranche >= TRANCHES || emplacement >= EMPLACEMENTS) return nullptr;
    Case& c = cases_[tranche][emplacement];
    return c.loge != nullptr ? &c : nullptr;
}

Loge* Rangement::loge(std::uint8_t tranche, std::uint8_t emplacement) const {
    return tranche < TRANCHES && emplacement < EMPLACEMENTS ? cases_[tranche][emplacement].loge.get() : nullptr;
}

bool Rangement::vide() const {
    for (const auto& t : cases_)
        for (const Case& c : t)
            if (c.loge != nullptr) return false;
    return true;
}

void Rangement::dire_d_elle(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire) {
    Case& c = cases_[tranche][emplacement];
    msg::PluginDit d;
    d.tranche = tranche;
    d.emplacement = emplacement;
    d.id = c.id;
    d.presence = static_cast<std::uint8_t>(c.presence);
    d.nom = c.nom;
    d.editeur = c.editeur;
    d.retard = static_cast<std::uint32_t>(c.loge->retard());
    d.pourquoi = c.pourquoi;
    c.dit = d;
    if (dire.plugin) dire.plugin(d);
}

Plugin* Rangement::plugin(std::uint8_t tranche, std::uint8_t emplacement) const {
    const Loge* l = loge(tranche, emplacement);
    return l != nullptr ? l->plugin() : nullptr;
}

void Rangement::ouvrir_fenetre(const msg::PluginOuvrir& o, bool visible, const Dire& dire) {
    msg::PluginFenetre f{o.tranche, o.emplacement, FERMEE, {}};
    const auto le_dire = [&dire, &f](std::uint8_t etat) {
        f.etat = etat;
        if (dire.fenetre) dire.fenetre(f);
    };
    Case* c = de(o.tranche, o.emplacement);
    Plugin* p = plugin(o.tranche, o.emplacement);
    if (p == nullptr) {
        f.pourquoi = c != nullptr && c->presence == Presence::attend ? "This plugin is not loaded yet" : "There is no plugin here to show";
        return le_dire(FERMEE);
    }
    Ouverture ou;
    ou.titre = c->nom + (o.piste.empty() ? "" : " — " + o.piste);
    ou.visible = visible;
    if (Fenetre* la = p->fenetre(); la != nullptr) {
        la->nommer(ou.titre);
        la->devant();
        return le_dire(OUVERTE);
    }
    // Comme avant de charger : l'app sait d'abord que cela peut être long.
    le_dire(S_OUVRE);
    ou.place = c->place;
    if (!ou.place && dire.places != nullptr) ou.place = dire.places->de(c->id);
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++)
            if (const Plugin* autre = plugin(t, e); autre != nullptr && autre->fenetre() != nullptr) ou.prises.push_back(autre->fenetre()->place());
    le_dire(p->ouvrir_fenetre(ou, f.pourquoi) ? OUVERTE : FERMEE);
}

void Rangement::fermer_fenetre(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire) {
    Plugin* p = plugin(tranche, emplacement);
    if (p == nullptr || p->fenetre() == nullptr) return;
    Case& c = cases_[tranche][emplacement];
    c.place = p->fenetre()->place();
    if (dire.places != nullptr) dire.places->retenir(c.id, *c.place);
    p->fermer_fenetre();
    if (dire.fenetre) dire.fenetre({tranche, emplacement, FERMEE, {}});
}

void Rangement::fermer_les_fenetres(const Dire& dire) {
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) fermer_fenetre(t, e, dire);
}

// Tant que cela bouge, l'app l'apprend de temps en temps ; quand cela s'arrête, une dernière fois, et l'état qu'elle lit
// alors est le bon : plus aucun geste n'attend que le plugin le prenne.
void Rangement::suivre_ses_gestes(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire) {
    Case& c = cases_[tranche][emplacement];
    Plugin& p = *c.loge->plugin();
    const bool bouge = p.a_change() || p.gestes_en_attente();
    c.a_change = c.a_change || bouge;
    const auto ici = std::chrono::steady_clock::now();
    if (!c.a_change || ici - c.change_dit < ENTRE_DEUX_CHANGEMENTS) return;
    c.change_dit = ici;
    c.a_change = bouge;
    if (dire.change) dire.change({tranche, emplacement});
}

std::string Rangement::garnir(std::uint8_t tranche, std::uint8_t emplacement, const Liste& liste, bool cherche, const Dire& dire) {
    Case& c = cases_[tranche][emplacement];
    std::string rate;
    std::unique_ptr<Plugin> p;
    fermer_fenetre(tranche, emplacement, dire);
    c.a_change = false;
    c.pourquoi.clear();
    const Trouve* t = c.id.empty() ? nullptr : liste.trouver(c.id);
    if (t != nullptr) {
        c.nom = t->nom;
        c.editeur = t->editeur;
    }
    if (const std::string pourquoi = liste.ecarte(c.id); !pourquoi.empty()) {
        c.presence = Presence::ecarte;
        c.pourquoi = pourquoi;
    } else if (t == nullptr) {
        c.presence = cherche && !c.id.empty() ? Presence::attend : Presence::manque;
    } else {
        // Charger prend du temps, et l'app croit mort un moteur qui se tait (mac/app/src/principal/moteur.ts) : elle sait
        // d'abord ce qu'on fait.
        c.presence = Presence::attend;
        dire_d_elle(tranche, emplacement, dire);
        p = Plugin::charger(*t, c.loge->frequence(), c.loge->hors_ligne(), c.pourquoi);
        c.presence = p != nullptr ? Presence::la : Presence::refuse;
        if (p != nullptr && !c.etat.empty()) {
            p->donner(c.etat, rate);
            if (p->demande_a_repartir()) p->relancer();
        }
    }
    c.loge->installer(std::move(p));
    dire_d_elle(tranche, emplacement, dire);
    return rate;
}

std::string Rangement::noter(const msg::Message& m, const Liste& liste, bool cherche, const Dire& dire) {
    if (const auto* e = std::get_if<msg::Effet>(&m)) {
        auto neuves = Loge::prendre_les_neuves();
        if (e->tranche >= TRANCHES || e->emplacement >= EMPLACEMENTS) return {};
        Case& c = cases_[e->tranche][e->emplacement];
        // Avant tout : le plugin vit encore le temps d'un fondu, mais sa fenêtre n'a plus rien à régler.
        fermer_fenetre(e->tranche, e->emplacement, dire);
        c = {};
        if (e->sorte == reg::code_module::plugin && !neuves.empty()) c.loge = std::move(neuves.back());
    } else if (const auto* d = std::get_if<msg::EffetDeplacer>(&m)) {
        if (d->tranche >= TRANCHES || d->de >= EMPLACEMENTS || d->vers >= EMPLACEMENTS || d->de == d->vers) return {};
        auto& t = cases_[d->tranche];
        const auto de = t.begin() + d->de, vers = t.begin() + d->vers;
        if (de < vers) std::rotate(de, de + 1, vers + 1);
        else std::rotate(vers, de, de + 1);
    } else if (const auto* p = std::get_if<msg::Plugin>(&m)) {
        Case* c = de(p->tranche, p->emplacement);
        if (c == nullptr) return {};
        if (c->id != p->id) {
            c->etat.clear();
            c->nom.clear();
            c->editeur.clear();
            c->place.reset();
        }
        c->id = p->id;
        return garnir(p->tranche, p->emplacement, liste, cherche, dire);
    } else if (const auto* s = std::get_if<msg::PluginEtat>(&m)) {
        Case* c = de(s->tranche, s->emplacement);
        if (c == nullptr || c->id.empty() || s->etat.octets.empty()) return {};
        std::string pourquoi;
        c->loge->porter_les_gestes();
        // Celui qu'il refuse n'est pas gardé : le plugin a toujours le sien.
        if (Plugin* la = c->loge->plugin(); la != nullptr && !la->donner(s->etat.octets, pourquoi)) return pourquoi;
        c->etat = s->etat.octets;
        c->a_change = false;            // ce que l'app en ignorait n'est plus
        // Un état change souvent son retard : tout de suite, pour qu'un morceau qui s'ouvre, ou un export, soit aligné dès sa
        // première note.
        if (c->loge->ronde()) dire_d_elle(s->tranche, s->emplacement, dire);
    }
    return {};
}

void Rangement::revoir(const Liste& liste, bool cherche, bool tous, const Dire& dire) {
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) {
            const Case* c = de(t, e);
            if (c == nullptr || c->id.empty() || c->presence == Presence::la) continue;
            const bool attendait = c->presence == Presence::manque || c->presence == Presence::attend;
            if (attendait ? liste.trouver(c->id) != nullptr || (c->presence == Presence::attend) != cherche : tous) garnir(t, e, liste, cherche, dire);
        }
}

bool Rangement::ronde(const Dire& dire) {
    bool un = false;
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) {
            Case* c = de(t, e);
            if (c == nullptr || c->loge->plugin() == nullptr) continue;
            un = true;
            // Un plugin est sur la pile : la fenêtre attend qu'il ait fini.
            if (const Fenetre* f = c->loge->plugin()->fenetre(); f != nullptr && f->a_fermer() && !cocoa::retenue()) fermer_fenetre(t, e, dire);
            const bool neuf = c->loge->ronde();
            suivre_ses_gestes(t, e, dire);
            if (!neuf) continue;
            if (c->loge->ecarte()) {
                c->presence = Presence::ecarte;
                c->pourquoi = "It kept sending out something that is not sound";
            }
            dire_d_elle(t, e, dire);
        }
    return un;
}

bool Rangement::lire(std::uint8_t tranche, std::uint8_t emplacement, msg::PluginEtatDit& etat, std::string& pourquoi) const {
    if (tranche >= TRANCHES || emplacement >= EMPLACEMENTS) return false;
    const Case& c = cases_[tranche][emplacement];
    if (c.loge == nullptr || c.id.empty()) return false;
    etat = {tranche, emplacement, c.id, {}};
    if (Plugin* p = c.loge->plugin()) p->lire(etat.etat.octets, pourquoi);
    else etat.etat.octets = c.etat;
    return true;
}

void Rangement::ajouter_a(std::vector<std::uint8_t>& trames) const {
    std::vector<std::uint8_t> fin, dites;
    msg::coder(msg::ProjetFin{}, fin);
    if (trames.size() < fin.size() || !std::equal(fin.begin(), fin.end(), trames.end() - static_cast<std::ptrdiff_t>(fin.size()))) return;
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) {
            msg::PluginEtatDit d;
            std::string pourquoi;
            if (cases_[t][e].presence != Presence::la || !lire(t, e, d, pourquoi)) continue;
            msg::coder(msg::Plugin{t, e, d.id}, dites);
            // Un plugin qui ne donne pas son état joue au moins avec le dernier qu'on lui a donné.
            const auto& etat = d.etat.octets.empty() ? cases_[t][e].etat : d.etat.octets;
            if (!etat.empty()) msg::coder(msg::PluginEtat{t, e, {etat}}, dites);
        }
    trames.insert(trames.end() - static_cast<std::ptrdiff_t>(fin.size()), dites.begin(), dites.end());
}

std::string Rangement::en_defaut() const {
    for (const auto& t : cases_)
        for (const Case& c : t)
            if (c.loge != nullptr && !c.id.empty() && c.presence != Presence::la)
                return (c.nom.empty() ? "A plugin" : c.nom) + " did not play in the export: " + (c.pourquoi.empty() ? "it was not found" : c.pourquoi);
    return {};
}

void Rangement::relire(std::span<const std::uint8_t> trames, const Liste& liste) {
    // Ces effets sont déjà posés : leurs loges attendent, dans l'ordre où leurs messages sont passés.
    auto neuves = Loge::prendre_les_neuves();
    std::size_t prises = 0;
    msg::Decoupeur decoupeur;
    decoupeur.ajouter(trames);
    std::vector<std::uint8_t> corps;
    while (decoupeur.suivante(corps)) {
        msg::Message m;
        std::uint16_t code = 0;
        if (msg::decoder(corps, m, code) != msg::Lu::ok) break;
        const auto* e = std::get_if<msg::Effet>(&m);
        if (e == nullptr) {
            noter(m, liste, false, {});
        } else if (e->tranche < TRANCHES && e->emplacement < EMPLACEMENTS) {
            cases_[e->tranche][e->emplacement] = {};
            if (e->sorte == reg::code_module::plugin && prises < neuves.size()) cases_[e->tranche][e->emplacement].loge = neuves[prises++];
        }
    }
}

}  // namespace atelier::plugins
