// TakoTakt Atelier : pas de plugins ici. Ce que le moteur demande à plugins/, dans l'app d'un téléphone, qui n'a ni VST3, ni
// fenêtre à eux, ni autre programme à lancer pour les essayer.
//
// Un morceau du Mac qui en porte s'ouvre et joue : l'emplacement laisse passer le son, une piste joue ses voix au lieu de son synthé, l'app apprend que le plugin manque,
// comme sur un Mac qui ne l'a pas, et l'état que le morceau lui gardait se rend tel qu'il est venu.
#include <algorithm>
#include <cstdint>
#include <functional>
#include <memory>
#include <optional>
#include <span>
#include <string>
#include <utility>
#include <variant>
#include <vector>

#include <poll.h>

#include "plugins/cocoa.h"
#include "plugins/liste.h"
#include "plugins/loge.h"
#include "plugins/places.h"
#include "plugins/rangement.h"
#include "plugins/recherche.h"
#include "plugins/temoin.h"
#include "registre_gen.h"

namespace atelier::plugins {

// Il n'y en a jamais un seul.
class Plugin {};

namespace {
thread_local std::vector<std::weak_ptr<Loge>> neuves;
}

// ---- La loge : vide pour toujours, le son passe à côté (Loge::passe).
Loge::Loge() = default;
Loge::~Loge() = default;
void Loge::preparer(const Contexte& ctx) {
    frequence_ = ctx.frequence;
    hors_ligne_ = ctx.hors_ligne;
}
bool Loge::bloc(const Contexte&, const double (&)[2][TRAMES], double (&sortie)[2][TRAMES], Menes&, const Jeu*) noexcept [[clang::nonblocking]] {
    for (auto& cote : sortie)
        for (double& v : cote) v = 0;
    return false;
}
void Loge::vider() noexcept [[clang::nonblocking]] {}
std::shared_ptr<Loge> Loge::neuve() {
    auto l = std::make_shared<Loge>();
    std::erase_if(neuves, [](const std::weak_ptr<Loge>& w) { return w.expired(); });
    neuves.push_back(l);
    return l;
}
std::vector<std::shared_ptr<Loge>> Loge::prendre_les_neuves() {
    std::vector<std::shared_ptr<Loge>> la;
    for (const std::weak_ptr<Loge>& w : neuves)
        if (auto l = w.lock()) la.push_back(std::move(l));
    neuves.clear();
    return la;
}

// ---- Le rangement : ce que l'app a dit, gardé pour elle.
Rangement::Case* Rangement::de(std::uint8_t tranche, std::uint8_t emplacement) {
    if (tranche >= TRANCHES || emplacement >= RANGS_D_EFFET) return nullptr;
    Case& c = cases_[tranche][emplacement];
    return c.loge != nullptr ? &c : nullptr;
}

std::string Rangement::noter(const msg::Message& m, const Liste&, bool, const Dire& dire) {
    if (const auto* e = std::get_if<msg::Effet>(&m)) {
        auto n = Loge::prendre_les_neuves();
        if (e->tranche >= TRANCHES || e->emplacement >= EMPLACEMENTS) return {};
        Case& c = cases_[e->tranche][e->emplacement] = {};
        if (e->sorte == reg::code_module::plugin && !n.empty()) c.loge = std::move(n.back());
    } else if (const auto* y = std::get_if<msg::PisteSynthe>(&m)) {
        auto n = Loge::prendre_les_neuves();
        if (!est_instrument(y->tranche)) return {};
        Case& c = cases_[y->tranche][RANG_DU_SYNTHE] = {};
        if (y->present != 0 && !n.empty()) c.loge = std::move(n.back());
    } else if (const auto* d = std::get_if<msg::EffetDeplacer>(&m)) {
        if (d->tranche >= TRANCHES || d->de >= EMPLACEMENTS || d->vers >= EMPLACEMENTS || d->de == d->vers) return {};
        const auto de = cases_[d->tranche].begin() + d->de, vers = cases_[d->tranche].begin() + d->vers;
        if (de < vers) std::rotate(de, de + 1, vers + 1);
        else std::rotate(vers, de, de + 1);
    } else if (const auto* p = std::get_if<msg::Plugin>(&m)) {
        Case* c = de(p->tranche, p->emplacement);
        if (c == nullptr) return {};
        if (c->id != p->id) c->etat.clear();
        c->id = p->id;
        c->dit = {};
        c->dit.tranche = p->tranche;
        c->dit.emplacement = p->emplacement;
        c->dit.id = p->id;
        c->dit.presence = static_cast<std::uint8_t>(Presence::manque);
        if (dire.plugin) dire.plugin(c->dit);
    } else if (const auto* s = std::get_if<msg::PluginEtat>(&m)) {
        if (Case* c = de(s->tranche, s->emplacement); c != nullptr && !c->id.empty() && !s->etat.octets.empty()) c->etat = s->etat.octets;
    }
    return {};
}

bool Rangement::lire(std::uint8_t tranche, std::uint8_t emplacement, msg::PluginEtatDit& etat, std::string&, const Dire&) {
    if (tranche >= TRANCHES || emplacement >= RANGS_D_EFFET) return false;
    const Case& c = cases_[tranche][emplacement];
    if (c.loge == nullptr || c.id.empty()) return false;
    etat = {tranche, emplacement, c.id, {c.etat}};
    return true;
}

void Rangement::ouvrir_fenetre(const msg::PluginOuvrir& o, bool, const Dire& dire) {
    if (dire.fenetre) dire.fenetre({o.tranche, o.emplacement, 0, "There is no plugin here to show"});
}
// L'export est ce qu'on entend : sans eux, et sans s'en plaindre.
void Rangement::relire(std::span<const std::uint8_t>, const Liste&, const Dire&) { Loge::prendre_les_neuves(); }
void Rangement::ajouter_a(std::vector<std::uint8_t>&, const Dire&) {}
std::string Rangement::en_defaut() const { return {}; }
void Rangement::revoir(const Liste&, bool, bool, const Dire&) {}
bool Rangement::ronde(const Dire&) { return false; }
void Rangement::fermer_fenetre(std::uint8_t, std::uint8_t, const Dire&) {}
void Rangement::fermer_les_fenetres(const Dire&) {}

// Leurs boutons : ce que tiennent les places reste au morceau, et l'app sait par plugin_dit que rien n'en joue ici.
void Rangement::regler(std::uint8_t, std::uint8_t, int, double) {}
void Rangement::suivre(Plugin&, const Dire&) {}
void Rangement::quand_on_tourne(std::function<void(Plugin&)>) {}
void Rangement::lire_les_boutons(std::uint8_t, std::uint8_t) {}
bool Rangement::a_des_boutons_a_dire() const { return false; }
std::optional<msg::PluginValeur> Rangement::valeur(std::uint8_t, std::uint8_t, std::uint32_t, double) { return {}; }

// ---- Les chercher : aucun, nulle part.
Lieux lieux(bool) { return {}; }
Lieux lieux_dits() { return {}; }
void dire_a_l_export(const Lieux&) {}
std::vector<Paquet> parcourir(const std::vector<std::string>&) { return {}; }
bool Liste::lire(const std::string&) { return false; }
void Liste::ecrire() const {}
const Trouve* Liste::trouver(const std::string&) const { return nullptr; }
std::string Liste::ecarte(const std::string&) const { return {}; }
std::vector<Paquet> Liste::a_regarder(const std::vector<Paquet>&, bool) { return {}; }
std::vector<Trouve> Liste::trouves() const { return {}; }
void Places::lire(const std::string&) {}
void Recherche::lancer(std::vector<Paquet>, std::chrono::milliseconds) {}
void Recherche::abandonner() {}
std::vector<Paquet> Recherche::prendre() { return {}; }
namespace temoin {
Trace ouvrir(const std::string&) { return {}; }
}

// ---- La boucle de Cocoa : le moteur attend sur sa prise, et rien ne l'y retient.
namespace cocoa {
void servir(Service) {}
bool demandee() { return false; }
int attendre(std::span<pollfd> f, int delai_ms) { return poll(f.data(), static_cast<nfds_t>(f.size()), delai_ms); }
bool retenue() { return false; }
Pendant::Pendant() : bassin_(nullptr), occupe_avant_(false), sert_avant_(false) {}
Pendant::~Pendant() {
    // Rien à rendre : le compilateur se plaindrait seulement que personne ne les lit.
    (void)bassin_, (void)occupe_avant_, (void)sert_avant_;
}
}  // namespace cocoa

}  // namespace atelier::plugins
