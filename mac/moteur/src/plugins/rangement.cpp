// TakoTakt Atelier : quel plugin est où (voir rangement.h).
#include "plugins/rangement.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <optional>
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
// Un bouton qu'on tourne se suit à l'œil.
constexpr std::chrono::milliseconds ENTRE_DEUX_TOUCHES(33);
constexpr std::uint8_t AUCUNE_PLACE = 255;
// De la liste des boutons, à chaque message : quelques millisecondes de travail, quinze kilo-octets.
constexpr int BOUTONS_PAR_MORCEAU = 256;
}  // namespace

Rangement::Case* Rangement::de(std::uint8_t tranche, std::uint8_t emplacement) {
    if (tranche >= TRANCHES || emplacement >= RANGS_D_EFFET) return nullptr;
    Case& c = cases_[tranche][emplacement];
    return c.loge != nullptr ? &c : nullptr;
}

Loge* Rangement::loge(std::uint8_t tranche, std::uint8_t emplacement) const {
    return tranche < TRANCHES && emplacement < RANGS_D_EFFET ? cases_[tranche][emplacement].loge.get() : nullptr;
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
        for (std::uint8_t e = 0; e < RANGS_D_EFFET; e++)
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
        for (std::uint8_t e = 0; e < RANGS_D_EFFET; e++) fermer_fenetre(t, e, dire);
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

// ---- Les places et les boutons.

// Ce que tiennent les places, au plugin, au moteur du son, puis à l'app. « changees » : celles que le plugin ne sait pas encore ;
// « poser » : celles dont le réglage prend la base qui est ici.
void Rangement::tenir(std::uint8_t tranche, std::uint8_t emplacement, std::uint8_t changees, std::uint8_t poser, const Dire& dire) {
    Case& c = cases_[tranche][emplacement];
    Plugin* p = c.loge->plugin();
    BoutonsTenus b;
    b.poser = poser;
    msg::PluginPlaces m{tranche, emplacement, c.id, {}};
    for (std::size_t k = 0; k < PLACES; k++) {
        const Tenue& t = c.tenues[k];
        if (t.tient) {
            // Celui que le plugin n'a plus reste à sa place, et rien n'en part.
            const std::optional<Bouton> la = p != nullptr ? p->bouton_de(t.bouton) : std::nullopt;
            b.boutons[k] = {la.has_value(), t.bouton, la ? la->crans : 0};
            b.valeurs[k] = t.base;
            const Bouton dit = la.value_or(Bouton{});
            m.places.push_back({static_cast<std::uint8_t>(k), static_cast<std::uint8_t>(la ? 1 : 0), t.bouton, dit.nom, dit.unite, dit.defaut, dit.crans});
        }
        if (p != nullptr && (changees >> k & 1) != 0) p->tenir(static_cast<int>(k), b.boutons[k], t.base);
    }
    if (!dire.tenir || !dire.tenir(tranche, emplacement, b)) c.loge->reparler();
    if (p != nullptr && dire.tenues) dire.tenues(m);
}

void Rangement::noter_les_places(const msg::PluginTenir& m, const Dire& dire) {
    Case* c = de(m.tranche, m.emplacement);
    if (c == nullptr) return;
    std::array<Tenue, PLACES> voulues{};
    for (const msg::PluginPlace& p : m.places) {
        const bool deja = std::any_of(voulues.begin(), voulues.end(), [&p](const Tenue& t) { return t.tient && t.bouton == p.bouton; });
        if (p.place < PLACES && !deja) voulues[p.place] = {true, p.bouton, std::isfinite(p.valeur) ? std::clamp(p.valeur, 0.0, 1.0) : 0};
    }
    std::uint8_t changees = 0, poser = 0;
    for (std::size_t k = 0; k < PLACES; k++) {
        Tenue& t = c->tenues[k];
        if (t.tient == voulues[k].tient && (!t.tient || t.bouton == voulues[k].bouton)) continue;
        t = voulues[k];
        // On le tourne encore : il est déjà plus loin que ce que l'app en sait.
        if (Plugin* p = c->loge->plugin(); p != nullptr && t.tient && p->en_main(t.bouton)) t.base = std::clamp(p->valeur(t.bouton), 0.0, 1.0);
        const auto bit = static_cast<std::uint8_t>(1u << k);
        changees = static_cast<std::uint8_t>(changees | bit);
        if (t.tient) poser = static_cast<std::uint8_t>(poser | bit);
    }
    tenir(m.tranche, m.emplacement, changees, poser, dire);
}

void Rangement::regler(std::uint8_t tranche, std::uint8_t emplacement, int place, double valeur) {
    Case* c = de(tranche, emplacement);
    if (c == nullptr || place < 0 || place >= PLACES) return;
    c->tenues[static_cast<std::size_t>(place)].base = valeur;
    if (Plugin* p = c->loge->plugin()) p->baser(place, valeur);
}

// Celles dont le bouton a bougé chez le plugin : leur réglage y va d'un coup, comme le plugin l'a fait.
void Rangement::suivre_les_places(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire) {
    Case& c = cases_[tranche][emplacement];
    Plugin& p = *c.loge->plugin();
    BoutonsTenus b;
    b.poser = p.a_suivre();
    if (b.poser == 0) return;
    for (std::size_t k = 0; k < PLACES; k++) {
        b.boutons[k] = p.tenu(static_cast<int>(k));
        if ((b.poser >> k & 1) != 0) b.valeurs[k] = c.tenues[k].base = p.base(static_cast<int>(k));
    }
    if (dire.tenir) dire.tenir(tranche, emplacement, b);
}

void Rangement::suivre(Plugin& p, const Dire& dire) {
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        for (std::uint8_t e = 0; e < RANGS_D_EFFET; e++)
            if (plugin(t, e) == &p) return suivre_les_places(t, e, dire);
}

void Rangement::quand_on_tourne(std::function<void(Plugin&)> f) { Plugin::quand_on_tourne(std::move(f)); }

void Rangement::dire_les_touches(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire) {
    Case& c = cases_[tranche][emplacement];
    Plugin& p = *c.loge->plugin();
    const auto ici = std::chrono::steady_clock::now();
    if (!dire.tourne || ici - c.touche_dite < ENTRE_DEUX_TOUCHES) return;
    for (const Touche& x : p.touches()) {
        const std::optional<Bouton> b = p.bouton_de(x.bouton);
        if (!b) continue;
        c.touche_dite = ici;
        const double v = p.valeur(x.bouton);
        dire.tourne({tranche, emplacement, c.id, x.place < 0 ? AUCUNE_PLACE : static_cast<std::uint8_t>(x.place), static_cast<std::uint8_t>(x.geste ? 1 : 0), x.bouton,
                     b->nom, b->unite, b->defaut, b->crans, v, p.ecrit(x.bouton, v)});
    }
}

void Rangement::lire_les_boutons(std::uint8_t tranche, std::uint8_t emplacement) {
    if (plugin(tranche, emplacement) != nullptr) cases_[tranche][emplacement].boutons_dits = 0;
}

bool Rangement::a_des_boutons_a_dire() const {
    for (const auto& t : cases_)
        for (const Case& c : t)
            if (c.boutons_dits >= 0) return true;
    return false;
}

void Rangement::dire_les_boutons(std::uint8_t tranche, std::uint8_t emplacement, const Dire& dire) {
    Case& c = cases_[tranche][emplacement];
    if (c.boutons_dits < 0 || !dire.boutons) return;
    Plugin& p = *c.loge->plugin();
    const int total = std::max(p.nb_boutons(), 0), jusqu_a = std::min(c.boutons_dits + BOUTONS_PAR_MORCEAU, total);
    msg::PluginBoutons m{tranche, emplacement, c.id, static_cast<std::uint8_t>(c.boutons_dits == 0 ? 1 : 0), static_cast<std::uint32_t>(jusqu_a), static_cast<std::uint32_t>(total), {}};
    for (int r = c.boutons_dits; r < jusqu_a; r++)
        if (const std::optional<Bouton> b = p.bouton(r)) m.boutons.push_back({b->numero, b->nom, b->unite, b->defaut, b->crans, p.valeur(b->numero)});
    if (dire.boutons(m)) c.boutons_dits = jusqu_a < total ? jusqu_a : -1;
}

std::optional<msg::PluginValeur> Rangement::valeur(std::uint8_t tranche, std::uint8_t emplacement, std::uint32_t bouton, double valeur) {
    Plugin* p = plugin(tranche, emplacement);
    if (p == nullptr || !p->bouton_de(bouton)) return {};
    const double v = std::isfinite(valeur) && valeur >= 0 ? std::min(valeur, 1.0) : p->valeur(bouton);
    return msg::PluginValeur{tranche, emplacement, cases_[tranche][emplacement].id, bouton, v, p->ecrit(bouton, v)};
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
        p = Plugin::charger(*t, c.loge->frequence(), c.loge->hors_ligne(), c.pourquoi, emplacement == RANG_DU_SYNTHE);
        c.presence = p != nullptr ? Presence::la : Presence::refuse;
        if (p != nullptr && !c.etat.empty()) {
            p->donner(c.etat, rate);
            if (p->demande_a_repartir()) p->relancer();
        }
    }
    const bool tenues = std::any_of(c.tenues.begin(), c.tenues.end(), [](const Tenue& x) { return x.tient; });
    if (p != nullptr && tenues) {
        // Il arrive avec ce que valent ses places, et non ce qu'en disait son état.
        for (std::size_t k = 0; k < PLACES; k++) {
            const Tenue& x = c.tenues[k];
            const std::optional<Bouton> la = x.tient ? p->bouton_de(x.bouton) : std::nullopt;
            if (la) p->tenir(static_cast<int>(k), {true, x.bouton, la->crans}, x.base);
        }
        p->prendre_les_gestes();
        p->montrer_les_bases(0);
    }
    c.loge->installer(std::move(p));
    dire_d_elle(tranche, emplacement, dire);
    if (tenues) tenir(tranche, emplacement, 0, 0, dire);
    return rate;
}

void Rangement::vider(std::uint8_t tranche, std::uint8_t emplacement, std::shared_ptr<Loge> loge, const Dire& dire) {
    // Avant tout : le plugin vit encore le temps d'un fondu, mais sa fenêtre n'a plus rien à régler.
    fermer_fenetre(tranche, emplacement, dire);
    Case& c = cases_[tranche][emplacement];
    c = {};
    c.loge = std::move(loge);
    oublier_les_doubles();
}

std::string Rangement::noter(const msg::Message& m, const Liste& liste, bool cherche, const Dire& dire) {
    if (const auto* e = std::get_if<msg::Effet>(&m)) {
        auto neuves = Loge::prendre_les_neuves();
        if (e->tranche >= TRANCHES || e->emplacement >= EMPLACEMENTS) return {};
        vider(e->tranche, e->emplacement, e->sorte == reg::code_module::plugin && !neuves.empty() ? std::move(neuves.back()) : nullptr, dire);
    } else if (const auto* y = std::get_if<msg::PisteSynthe>(&m)) {
        auto neuves = Loge::prendre_les_neuves();
        if (!est_instrument(y->tranche)) return {};
        vider(y->tranche, RANG_DU_SYNTHE, y->present != 0 && !neuves.empty() ? std::move(neuves.back()) : nullptr, dire);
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
            c->boutons_dits = -1;
            // Ses places tenaient les boutons d'un autre. (L'app, qui vient d'en changer, le sait.)
            Dire au_son;
            au_son.tenir = dire.tenir;
            noter_les_places({p->tranche, p->emplacement, {}}, au_son);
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
    } else if (const auto* x = std::get_if<msg::PluginEtatCharger>(&m)) {
        Case* c = de(x->tranche, x->emplacement);
        Plugin* la = c != nullptr ? c->loge->plugin() : nullptr;
        if (la == nullptr || x->etat.octets.empty()) return {};
        std::string pourquoi;
        c->loge->porter_les_gestes();
        // Les places se taisent jusqu'à ce que leurs réglages aient pris les valeurs qu'il leur donne.
        c->loge->taire_les_places();
        if (!la->donner(x->etat.octets, pourquoi, true)) {
            c->loge->reparler();
            return pourquoi;
        }
        c->etat = x->etat.octets;
        c->a_change = true;
        std::uint8_t poser = 0;
        for (std::size_t k = 0; k < PLACES; k++)
            if (la->tenu(static_cast<int>(k)).tient) {
                c->tenues[k].base = la->base(static_cast<int>(k));
                poser = static_cast<std::uint8_t>(poser | 1u << k);
            }
        tenir(x->tranche, x->emplacement, 0, poser, dire);
        if (c->loge->ronde()) dire_d_elle(x->tranche, x->emplacement, dire);
    } else if (const auto* t = std::get_if<msg::PluginTenir>(&m)) {
        noter_les_places(*t, dire);
        oublier_les_doubles();
    }
    return {};
}

void Rangement::revoir(const Liste& liste, bool cherche, bool tous, const Dire& dire) {
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        for (std::uint8_t e = 0; e < RANGS_D_EFFET; e++) {
            const Case* c = de(t, e);
            if (c == nullptr || c->id.empty() || c->presence == Presence::la) continue;
            const bool attendait = c->presence == Presence::manque || c->presence == Presence::attend;
            if (attendait ? liste.trouver(c->id) != nullptr || (c->presence == Presence::attend) != cherche : tous) garnir(t, e, liste, cherche, dire);
        }
}

bool Rangement::ronde(const Dire& dire) {
    bool un = false;
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        for (std::uint8_t e = 0; e < RANGS_D_EFFET; e++) {
            Case* c = de(t, e);
            if (c == nullptr || c->loge->plugin() == nullptr) continue;
            un = true;
            // Un plugin est sur la pile : la fenêtre attend qu'il ait fini.
            if (const Fenetre* f = c->loge->plugin()->fenetre(); f != nullptr && f->a_fermer() && !cocoa::retenue()) fermer_fenetre(t, e, dire);
            const bool neuf = c->loge->ronde();
            // (Sans personne pour dire ce qui est mené, à l'export, rien ne s'y porte : le fil du son fait tout, et le fichier ne
            // dépend pas de l'heure.)
            if (dire.menees && c->loge->plugin()->tient()) {
                const std::uint8_t menees = dire.menees(t, e);
                c->loge->porter_les_places(menees);
                c->loge->plugin()->montrer_les_bases(menees);
                suivre_les_places(t, e, dire);
            }
            dire_les_touches(t, e, dire);
            dire_les_boutons(t, e, dire);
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

bool Rangement::lire(std::uint8_t tranche, std::uint8_t emplacement, msg::PluginEtatDit& etat, std::string& pourquoi, const Dire& dire) {
    if (tranche >= TRANCHES || emplacement >= RANGS_D_EFFET) return false;
    const Case& c = cases_[tranche][emplacement];
    if (c.loge == nullptr || c.id.empty()) return false;
    etat = {tranche, emplacement, c.id, {}};
    Plugin* p = c.loge->plugin();
    if (p == nullptr) {
        etat.etat.octets = c.etat;
        return true;
    }
    std::uint8_t menees = dire.menees && p->tient() ? dire.menees(tranche, emplacement) : std::uint8_t{0};
    for (std::size_t k = 0; k < PLACES; k++)
        if (!p->tenu(static_cast<int>(k)).tient) menees = static_cast<std::uint8_t>(menees & ~(1u << k));
    c.loge->accorder(menees);
    // Rien ne mène ses boutons, ou il ne joue pas : son état est le bon, tel quel. Sinon son calcul est quelque part sur le chemin
    // d'un LFO, et l'y arrêter le temps de lire s'entendrait.
    if (menees != 0 && !c.loge->dort()) {
        lire_au_double(*p, *c.loge, etat.etat.octets, pourquoi);
        return true;
    }
    const std::uint32_t blocs = c.loge->blocs();
    p->lire(etat.etat.octets, pourquoi);
    if (menees != 0 && c.loge->blocs() != blocs) lire_au_double(*p, *c.loge, etat.etat.octets, pourquoi);
    return true;
}

// Son état tel qu'il serait si rien ne menait ses boutons. Personne d'autre que lui ne sait le changer : un second exemplaire,
// que rien ne fait jouer, prend celui du moment, puis les bases, et dit ce que cela donne.
void Rangement::lire_au_double(Plugin& p, const Loge& l, std::vector<std::uint8_t>& etat, std::string& pourquoi) {
    etat.clear();
    std::vector<std::uint8_t> vivant;
    if (!p.lire(vivant, pourquoi)) return;
    // (Celui d'un synthé et celui d'un effet ne sont pas réglés pareil, même du même plugin.)
    std::shared_ptr<Plugin>& d = doubles_[p.lequel().id + (p.synthe() ? "/synthe" : "")];
    std::string rate;
    if (d == nullptr) d = Plugin::charger(p.lequel(), l.frequence(), false, rate, p.synthe());
    if (d != nullptr && d->donner(vivant, rate)) {
        for (int k = 0; k < PLACES; k++) d->tenir(k, p.tenu(k), p.base(k));
        d->prendre_les_gestes();
        d->montrer_les_bases(0);
        if (d->lire(etat, rate)) return;
    }
    // Un plugin qui n'en veut pas deux : le sien, tel qu'il est. Rien ne s'y perd, les places l'emportent sur lui en rouvrant.
    etat = std::move(vivant);
}

void Rangement::oublier_les_doubles() {
    std::erase_if(doubles_, [this](const auto& d) {
        for (const auto& t : cases_)
            for (const Case& c : t)
                if (c.loge != nullptr && d.first.starts_with(c.id) && std::any_of(c.tenues.begin(), c.tenues.end(), [](const Tenue& x) { return x.tient; })) return false;
        return true;
    });
}

void Rangement::ajouter_a(std::vector<std::uint8_t>& trames, const Dire& dire) {
    std::vector<std::uint8_t> fin, dites;
    msg::coder(msg::ProjetFin{}, fin);
    if (trames.size() < fin.size() || !std::equal(fin.begin(), fin.end(), trames.end() - static_cast<std::ptrdiff_t>(fin.size()))) return;
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        for (std::uint8_t e = 0; e < RANGS_D_EFFET; e++) {
            msg::PluginEtatDit d;
            std::string pourquoi;
            if (cases_[t][e].presence != Presence::la || !lire(t, e, d, pourquoi, dire)) continue;
            msg::coder(msg::Plugin{t, e, d.id}, dites);
            // Un plugin qui ne donne pas son état joue au moins avec le dernier qu'on lui a donné.
            const auto& etat = d.etat.octets.empty() ? cases_[t][e].etat : d.etat.octets;
            if (!etat.empty()) msg::coder(msg::PluginEtat{t, e, {etat}}, dites);
            msg::PluginTenir places{t, e, {}};
            for (std::size_t k = 0; k < PLACES; k++)
                if (const Tenue& x = cases_[t][e].tenues[k]; x.tient) places.places.push_back({static_cast<std::uint8_t>(k), x.bouton, x.base});
            if (!places.places.empty()) msg::coder(places, dites);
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

void Rangement::relire(std::span<const std::uint8_t> trames, const Liste& liste, const Dire& dire) {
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
        const auto la_suivante = [&](std::uint8_t tranche, std::uint8_t emplacement, bool une_loge) {
            cases_[tranche][emplacement] = {};
            if (une_loge && prises < neuves.size()) cases_[tranche][emplacement].loge = neuves[prises++];
        };
        if (const auto* e = std::get_if<msg::Effet>(&m)) {
            if (e->tranche < TRANCHES && e->emplacement < EMPLACEMENTS) la_suivante(e->tranche, e->emplacement, e->sorte == reg::code_module::plugin);
        } else if (const auto* y = std::get_if<msg::PisteSynthe>(&m)) {
            if (est_instrument(y->tranche)) la_suivante(y->tranche, RANG_DU_SYNTHE, y->present != 0);
        } else {
            noter(m, liste, false, dire);
        }
    }
}

}  // namespace atelier::plugins
