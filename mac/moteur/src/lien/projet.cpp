// TakoTakt Atelier : le projet tel que l'app l'a dit (voir projet.h).
#include "lien/projet.h"

#include <algorithm>
#include <string>
#include <type_traits>
#include <variant>

#include "ds/relire.h"
#include "impression/serre.h"
#include "noyau/boutons.h"
#include "registre_gen.h"
#include "sequence/depuis_ds.h"

namespace atelier::lien {

namespace {

// Un message de réglages compte ses valeurs sur 16 bits ; on reste loin du bout.
constexpr std::size_t VALEURS_PAR_TRAME = 4096;

bool lisible(const msg::FutEchantillonSerre& m) {
    return m.trames <= impression::TRAMES_SERREES_MAX && !m.octets.octets.empty() &&
           batterie::echantillon_lisible(static_cast<std::size_t>(m.trames) * 2 * m.canaux, m.frequence, m.canaux);
}

bool existe(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id) {
    const reg::Reglage* r = reg::trouver(id);
    return r != nullptr && reg::adresse_valide(*r, tranche, rang);
}

bool d_une_scene(std::uint16_t id) {
    const reg::Reglage* r = reg::trouver(id);
    return r != nullptr && r->portee == reg::Portee::scene;
}

bool d_un_emplacement(std::uint16_t id) {
    const reg::Reglage* r = reg::trouver(id);
    return r != nullptr && r->portee == reg::Portee::effet;
}

// Le réglage « qualite » du module de cette sorte, ou rien.
const reg::Reglage* qualite_de(std::uint8_t sorte) {
    if (sorte == 0) return nullptr;
    for (int n = 0; n < ports::PAR_EFFET; n++) {
        const reg::Reglage* r = reg::trouver(static_cast<std::uint16_t>(sorte * 256 + n));
        if (r != nullptr && std::string(r->id).ends_with(".qualite")) return r;
    }
    return nullptr;
}

}  // namespace

int glisser(int rang, int de, int vers) {
    if (rang == de) return vers;
    if (de < vers) return rang > de && rang <= vers ? rang - 1 : rang;
    return rang >= vers && rang < de ? rang + 1 : rang;
}

std::vector<std::string> sons_nommes(std::span<const std::uint8_t> sds) {
    std::vector<std::string> noms;
    projet_t p;
    if (!ds::relire_projet(sds, p)) return noms;
    auto prendre = [&noms](const char* nom) {
        if (nom[0] != 0 && std::find(noms.begin(), noms.end(), nom) == noms.end()) noms.emplace_back(nom);
    };
    for (const auto& n : p.samples) prendre(n);
    for (const auto& n : p.samples2) prendre(n);
    for (const auto& n : p.samples_futs) prendre(n);
    return noms;
}

std::shared_ptr<const voix::osc::SonDePiste> son_de_la_piste(const msg::PisteSon& m, const ds::SonsDuLab& sons) {
    const auto son = sons.de(m.nom);
    return son ? son->pour_les_voix(m.boucle != 0, m.envers) : nullptr;
}

ProjetDit ProjetDit::depuis_ds(std::span<const std::uint8_t> sds, const SonsDits& sons) {
    ProjetDit d;
    d.sds_.assign(sds.begin(), sds.end());
    for (const std::string& nom : sons_nommes(sds))
        if (const auto s = sons.find(ds::SonsDuLab::cle(nom)); s != sons.end()) d.sons_.insert(*s);
    projet_t p;
    if (!ds::relire_projet(sds, p)) return d;
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) d.regler(t, 0, reg::id::piste_cote, 0);
    sequence::dire_projet_ds(p, [&d](std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double v) { d.regler(tranche, rang, id, v); });
    return d;
}

void ProjetDit::regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) {
    if (existe(tranche, rang, id)) reglages_[{tranche, rang, id}] = valeur;
}

template <typename Verrou>
void ProjetDit::verrouiller(const Verrou& v) {
    const auto pas = numero_du_pas(v);
    if (!pas || !existe(v.tranche, v.cible_rang, v.cible_id)) return;
    const std::tuple ou{v.tranche, *pas, v.cible_rang, v.cible_id};
    if (v.pose != 0) verrous_[ou] = v.valeur;
    else verrous_.erase(ou);
}

// Un effet, ou un synthé, arrive à ses valeurs par défaut.
void ProjetDit::remettre(std::uint8_t ou, std::uint8_t emplacement) {
    std::erase_if(reglages_, [ou, emplacement](const auto& x) {
        const auto& [tranche, rang, id] = x.first;
        return tranche == ou && rang == emplacement && d_un_emplacement(id);
    });
}

void ProjetDit::noter(const msg::Message& m) {
    if (const auto* r = std::get_if<msg::Reglage>(&m)) {
        regler(r->tranche, r->rang, r->id, r->valeur);
    } else if (const auto* l = std::get_if<msg::Reglages>(&m)) {
        for (const msg::Valeur& v : l->valeurs) regler(l->tranche, v.rang, v.id, v.valeur);
    } else if (const auto* e = std::get_if<msg::Effet>(&m)) {
        if (e->tranche >= TRANCHES || e->emplacement >= EMPLACEMENTS) return;
        effets_[e->tranche][e->emplacement] = e->sorte;
        remettre(e->tranche, e->emplacement);
    } else if (const auto* y = std::get_if<msg::PisteSynthe>(&m)) {
        if (!est_instrument(y->tranche)) return;
        synthes_[y->tranche] = y->present != 0;
        remettre(y->tranche, RANG_DU_SYNTHE);
    } else if (const auto* d = std::get_if<msg::EffetDeplacer>(&m)) {
        if (d->tranche >= TRANCHES || d->de >= EMPLACEMENTS || d->vers >= EMPLACEMENTS || d->de == d->vers) return;
        // Celui de « de » va à « vers », ceux d'entre les deux glissent d'un cran, chacun avec ses réglages.
        auto place = [d](int e) { return glisser(e, d->de, d->vers); };
        const auto avant = effets_[d->tranche];
        for (int k = 0; k < EMPLACEMENTS; k++) effets_[d->tranche][static_cast<std::size_t>(place(k))] = avant[static_cast<std::size_t>(k)];
        decltype(reglages_) apres;
        for (const auto& [ou, v] : reglages_) {
            auto [tranche, rang, id] = ou;
            if (tranche == d->tranche && d_un_emplacement(id)) rang = static_cast<std::uint16_t>(place(rang));
            apres[{tranche, rang, id}] = v;
        }
        reglages_ = std::move(apres);
    } else if (const auto* sd = std::get_if<msg::SceneDeplacer>(&m)) {
        if (sd->de >= reg::nb::scenes || sd->vers >= reg::nb::scenes) return;
        decltype(reglages_) apres;
        for (const auto& [ou, v] : reglages_) {
            auto [tranche, rang, id] = ou;
            if (d_une_scene(id)) rang = static_cast<std::uint16_t>(glisser(rang, sd->de, sd->vers));
            apres[{tranche, rang, id}] = v;
        }
        reglages_ = std::move(apres);
        decltype(retenus_) retenus;
        for (const auto& [ou, v] : retenus_) {
            auto [scene, tranche, rang, id] = ou;
            retenus[{static_cast<std::uint8_t>(glisser(scene, sd->de, sd->vers)), tranche, rang, id}] = v;
        }
        retenus_ = std::move(retenus);
        regler(reg::tranche::morceau, 0, reg::id::morceau_nb_scenes, reg::borner(*reg::trouver(reg::id::morceau_nb_scenes), sd->nombre));
    } else if (const auto* f = std::get_if<msg::Fil>(&m)) {
        if (!est_piste(f->tranche) || f->rang >= FILS) return;
        if (f->source == reg::source::aucune) fils_.erase({f->tranche, f->rang});
        else fils_[{f->tranche, f->rang}] = *f;
    } else if (const auto* s = std::get_if<msg::LfoDessin>(&m)) {
        if (!est_piste(s->tranche) || s->lfo >= DESSINS) return;
        if (s->points.empty()) dessins_.erase({s->tranche, s->lfo});
        else if (s->points.size() <= Dessin::POINTS_MAX) dessins_[{s->tranche, s->lfo}] = *s;
    } else if (const auto* ech = std::get_if<msg::FutEchantillon>(&m)) {
        if (!est_piste(ech->tranche) || ech->fut >= FUTS) return;
        if (ech->octets.octets.empty()) echantillons_.erase({ech->tranche, ech->fut});
        else if (batterie::echantillon_lisible(ech->octets.octets.size(), ech->frequence, ech->canaux)) echantillons_[{ech->tranche, ech->fut}] = *ech;
        else return;
        serres_.erase({ech->tranche, ech->fut});
    } else if (const auto* es = std::get_if<msg::FutEchantillonSerre>(&m)) {
        // (Un flux abîmé que ses bornes ne disent pas se refuse à l'export comme ici.)
        if (!est_piste(es->tranche) || es->fut >= FUTS || !lisible(*es)) return;
        serres_[{es->tranche, es->fut}] = *es;
        echantillons_.erase({es->tranche, es->fut});
    } else if (const auto* im = std::get_if<msg::PisteImprimee>(&m)) {
        if (!est_instrument(im->tranche) || im->variation >= impression::VARIATIONS) return;
        if (im->octets.octets.empty()) imprimees_.erase({im->tranche, im->variation});
        else imprimees_[{im->tranche, im->variation}] = *im;
    } else if (const auto* v = std::get_if<msg::Verrou>(&m)) {
        verrouiller(*v);
    } else if (const auto* vf = std::get_if<msg::VerrouFrappe>(&m)) {
        verrouiller(*vf);
    } else if (const auto* vs = std::get_if<msg::VerrouScene>(&m)) {
        if (vs->scene >= reg::nb::scenes || !est_piste(vs->tranche) || !existe(vs->tranche, vs->cible_rang, vs->cible_id)) return;
        const std::tuple ou{vs->scene, vs->tranche, vs->cible_rang, vs->cible_id};
        if (vs->pose != 0) retenus_[ou] = vs->valeur;
        else retenus_.erase(ou);
    } else if (const auto* p = std::get_if<msg::DsProjet>(&m)) {
        sds_ = p->sds.octets;
    } else if (const auto* sl = std::get_if<msg::SonLab>(&m)) {
        if (sl->nom.empty()) return;
        if (sl->octets.octets.empty()) sons_.erase(ds::SonsDuLab::cle(sl->nom));
        else sons_[ds::SonsDuLab::cle(sl->nom)] = sl->octets.octets;
    } else if (const auto* ps = std::get_if<msg::PisteSon>(&m)) {
        if (!est_instrument(ps->tranche)) return;
        if (ps->nom.empty()) sons_des_pistes_.erase(ps->tranche);
        else sons_des_pistes_[ps->tranche] = *ps;
    }
}

std::uint8_t ProjetDit::places_menees(std::uint8_t tranche, std::uint8_t emplacement) const {
    std::uint8_t menees = 0;
    const auto noter = [&menees, emplacement](std::uint16_t rang, std::uint16_t id) {
        if (const int k = place_du_reglage(id); k >= 0 && rang == emplacement) menees = static_cast<std::uint8_t>(menees | 1u << k);
    };
    for (auto f = fils_.lower_bound({tranche, 0}); f != fils_.end() && f->first.first == tranche; ++f) noter(f->second.cible_rang, f->second.cible_id);
    for (auto v = verrous_.lower_bound({tranche, 0, 0, 0}); v != verrous_.end() && std::get<0>(v->first) == tranche; ++v) noter(std::get<2>(v->first), std::get<3>(v->first));
    for (const auto& [ou, v] : retenus_)
        if (std::get<1>(ou) == tranche) noter(std::get<2>(ou), std::get<3>(ou));
    return menees;
}

bool ProjetDit::se_compte_d_elle_meme(std::uint8_t scene) const {
    const auto dit = [this](std::uint16_t rang, std::uint16_t id) {
        const auto r = reglages_.find({reg::tranche::morceau, rang, id});
        return r != reglages_.end() && r->second != 0;
    };
    return dit(0, reg::id::morceau_repart) || dit(scene, reg::id::scene_suite);
}

std::vector<std::uint8_t> ProjetDit::en_trames(std::optional<std::uint32_t> jouent, const std::optional<Variations>& variations, std::optional<std::uint8_t> scene) const {
    std::vector<std::uint8_t> o;
    msg::coder(msg::ProjetDebut{}, o);
    for (const auto& [nom, octets] : sons_) msg::coder(msg::SonLab{nom, {octets}}, o);
    if (!sds_.empty()) msg::coder(msg::DsProjet{{sds_}}, o);
    for (std::size_t t = 0; t < TRANCHES; t++)
        for (std::size_t e = 0; e < EMPLACEMENTS; e++)
            if (effets_[t][e] != 0) msg::coder(msg::Effet{static_cast<std::uint8_t>(t), static_cast<std::uint8_t>(e), effets_[t][e]}, o);
    for (std::uint8_t t = 0; t < TRANCHES; t++)
        if (synthes_[t]) msg::coder(msg::PisteSynthe{t, 1}, o);
    for (const auto& [ou, f] : fils_) msg::coder(f, o);
    for (const auto& [ou, e] : echantillons_) msg::coder(e, o);
    for (const auto& [ou, e] : serres_) msg::coder(e, o);
    for (const auto& [tranche, s] : sons_des_pistes_) msg::coder(s, o);
    for (const auto& [ou, b] : imprimees_) msg::coder(b, o);

    auto reglages = reglages_;
    if (jouent) {
        for (const std::uint8_t t : LES_PISTES) reglages[{t, 0, reg::id::tranche_muet}] = (*jouent >> cible_de_piste(t) & 1) != 0 ? 0 : 1;
        for (std::uint16_t f = 0; f < FUTS; f++) reglages[{reg::tranche::batterie, f, reg::id::fut_jeu_muet}] = (*jouent >> (CIBLE_FUT + f) & 1) != 0 ? 0 : 1;
    }
    if (variations) {
        std::erase_if(reglages, [](const auto& r) {
            const std::uint16_t id = std::get<2>(r.first);
            return id == reg::id::motif_depart || (id >= reg::id::scene_variation_accords && id <= reg::id::scene_variation_piste8);
        });
        for (std::size_t i = 0; i < LES_PISTES.size(); i++)
            if ((*variations)[i] != 0) reglages[{LES_PISTES[i], 0, reg::id::motif_depart}] = (*variations)[i];
    }
    if (scene) {
        // La boucle part de la première scène : elle y prend le tempo et la suite d'accords de celle qu'on entend.
        for (const std::uint16_t id : {reg::id::scene_tempo, reg::id::scene_suite}) {
            const auto sien = reglages.find({reg::tranche::morceau, *scene, id});
            const double v = sien != reglages.end() ? sien->second : 0;
            std::erase_if(reglages, [id](const auto& r) { return std::get<2>(r.first) == id; });
            if (v > 0) reglages[{reg::tranche::morceau, 0, id}] = v;
        }
        // Celle qui se compte d'elle-même peut tourner sur son cycle : il vient avec elle, et son énergie. Ce qu'elle tait, les
        // coupures le disent déjà.
        if (se_compte_d_elle_meme(*scene)) {
            for (const std::uint16_t id : {reg::id::scene_cycle, reg::id::scene_energie}) {
                const auto sien = reglages_.find({reg::tranche::morceau, *scene, id});
                reglages.erase({reg::tranche::morceau, 0, id});
                if (sien != reglages_.end()) reglages[{reg::tranche::morceau, 0, id}] = sien->second;
            }
            for (std::uint16_t id = reg::id::scene_accords; jouent && id <= reg::id::scene_piste8; id++) reglages.erase({reg::tranche::morceau, 0, id});
        }
    }
    msg::Reglages lot;
    auto vider = [&] {
        if (!lot.valeurs.empty()) msg::coder(lot, o);
        lot.valeurs.clear();
    };
    for (const auto& [ou, v] : reglages) {
        const auto& [tranche, rang, id] = ou;
        if (tranche != lot.tranche || lot.valeurs.size() >= VALEURS_PAR_TRAME) vider();
        lot.tranche = tranche;
        lot.valeurs.push_back({rang, id, v});
    }
    vider();
    for (const auto& [ou, d] : dessins_) msg::coder(d, o);
    for (const auto& [ou, v] : verrous_) {
        const auto& [tranche, pas, rang, id] = ou;
        const std::uint16_t frappes = sequence::numero_de_la_frappe(tranche, 0);
        if (tranche == reg::tranche::batterie || pas < frappes) msg::coder(msg::Verrou{tranche, pas, rang, id, v, 1}, o);
        else msg::coder(msg::VerrouFrappe{tranche, static_cast<std::uint16_t>(pas - frappes), rang, id, v, 1}, o);
    }
    for (const auto& [ou, v] : retenus_) {
        const auto& [de, tranche, rang, id] = ou;
        if (!scene || de == *scene) msg::coder(msg::VerrouScene{scene ? std::uint8_t{0} : de, tranche, rang, id, v, 1}, o);
    }
    msg::coder(msg::ProjetFin{}, o);
    return o;
}

std::optional<std::uint16_t> numero_du_pas(const msg::Verrou& v) {
    // Sur la tranche de la batterie, c'est une frappe. Ailleurs, un rang d'au-delà du dernier pas n'est à personne.
    if (v.tranche != reg::tranche::batterie && v.pas >= sequence::PAS) return {};
    return v.pas;
}

std::optional<std::uint16_t> numero_du_pas(const msg::VerrouFrappe& v) {
    if (v.frappe >= FUTS * sequence::PAS) return {};
    return sequence::numero_de_la_frappe(v.tranche, v.frappe);
}

EcouteDesFuts::Prises EcouteDesFuts::pour_les_pistes(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) {
    const Prises tel_quel{{{{rang, id, valeur}}}, 1};
    if (!est_piste(tranche)) return tel_quel;
    const auto poser = [&](auto& masque, int bit) {
        using Masque = std::remove_reference_t<decltype(masque)>;
        masque = static_cast<Masque>(valeur != 0 ? masque | 1u << bit : masque & ~(1u << bit));
    };
    const auto seule = [&]() -> msg::Valeur {
        const bool fut = (kits_ >> tranche & 1) != 0 && futs_[tranche] != 0;
        return {0, reg::id::tranche_solo, fut || (pistes_ >> tranche & 1) != 0 ? 1.0 : 0.0};
    };
    switch (id) {
        case reg::id::tranche_solo: poser(pistes_, tranche); return {{{seule()}}, 1};
        case reg::id::fut_jeu_solo: poser(futs_[tranche], rang); return {{{seule()}}, 1};
        case reg::id::piste_sorte: {
            if (tranche == reg::tranche::batterie) return tel_quel;
            poser(kits_, tranche);
            // Sans fût isolé, sa piste s'écoute comme avant : rien d'autre à dire.
            if (futs_[tranche] == 0) return tel_quel;
            return {{{{rang, id, valeur}, seule()}}, 2};
        }
        default: return tel_quel;
    }
}

std::function<void(ds::ConsoleDS&)> ordre_a_la_console(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double v) {
    switch (id) {
        case reg::id::piste_cote: return [tranche, v](ds::ConsoleDS& c) { c.cote_atelier(tranche, v >= 0.5); };
        case reg::id::tranche_muet: return [tranche, v](ds::ConsoleDS& c) { c.couper(tranche, v != 0); };
        case reg::id::tranche_solo: return [tranche, v](ds::ConsoleDS& c) { c.ecouter_seule(tranche, v != 0); };
        case reg::id::morceau_tempo: return [v](ds::ConsoleDS& c) { c.tempo(v); };
        case reg::id::morceau_swing: return [v](ds::ConsoleDS& c) { c.swing(v); };
        case reg::id::morceau_depart: return [v](ds::ConsoleDS& c) { c.depart(static_cast<int>(v)); };
        case reg::id::fut_jeu_muet:
            // Les fûts d'un autre kit ne sont pas les siens.
            if (tranche != reg::tranche::batterie) return {};
            return [rang, v](ds::ConsoleDS& c) { c.couper_fut(rang, v != 0); };
        default: return {};
    }
}

void pour_chaque_defaut_de_la_console(const std::function<void(std::uint8_t, std::uint16_t, std::uint16_t, double)>& dire) {
    auto defaut = [&dire](std::uint8_t tranche, std::uint16_t rang, std::uint16_t id) { dire(tranche, rang, id, reg::trouver(id)->defaut); };
    for (std::uint8_t t = 0; t < ds::PISTES_DS; t++)
        for (std::uint16_t id : {reg::id::tranche_muet, reg::id::tranche_solo, reg::id::piste_cote}) defaut(t, 0, id);
    for (std::uint16_t id : {reg::id::morceau_tempo, reg::id::morceau_swing, reg::id::morceau_depart}) defaut(reg::tranche::morceau, 0, id);
    for (std::uint16_t f = 0; f < ds::FUTS_DS; f++) defaut(reg::tranche::batterie, f, reg::id::fut_jeu_muet);
}

std::shared_ptr<const batterie::Echantillon> echantillon_du(const msg::FutEchantillon& m) {
    return batterie::echantillon_de(m.octets.octets.data(), m.octets.octets.size(), m.frequence, m.canaux);
}

std::shared_ptr<const batterie::Echantillon> echantillon_du(const msg::FutEchantillonSerre& m) {
    if (!lisible(m)) return nullptr;
    const std::vector<std::int16_t> x = impression::deplier(m.octets.octets, m.canaux, m.trames, m.tete);
    std::vector<std::uint8_t> o(2 * x.size());
    for (std::size_t i = 0; i < x.size(); i++) {
        const auto v = static_cast<std::uint16_t>(x[i]);
        o[2 * i] = static_cast<std::uint8_t>(v);
        o[2 * i + 1] = static_cast<std::uint8_t>(v >> 8);
    }
    return batterie::echantillon_de(o.data(), o.size(), m.frequence, m.canaux);
}

std::shared_ptr<const impression::Boucle> boucle_du(const msg::PisteImprimee& m) {
    return impression::boucle_de(m.octets.octets, m.impulsions, m.trames, m.tete, m.gain);
}

bool relire(std::span<const std::uint8_t> trames, Atelier& atelier, ProjetLu& lu) {
    msg::Decoupeur decoupeur;
    decoupeur.ajouter(trames);
    atelier.projet_debut();
    EcouteDesFuts futs;
    auto regler = [&](std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) {
        const reg::Reglage* r = reg::trouver(id);
        if (r == nullptr || !reg::adresse_valide(*r, tranche, rang)) return;
        const double v = reg::borner(*r, valeur);
        lu.morceau->regler(tranche, rang, id, v);
        for (const msg::Valeur& p : futs.pour_les_pistes(tranche, rang, id, v)) {
            atelier.regler(tranche, p.rang, p.id, p.valeur);
            if (auto ordre = ordre_a_la_console(tranche, p.rang, p.id, p.valeur)) lu.reglages.push_back(std::move(ordre));
        }
    };
    auto verrouiller = [&lu](const auto& v) {
        const auto pas = numero_du_pas(v);
        if (!pas) return;
        if (v.pose != 0) lu.morceau->verrouiller(v.tranche, *pas, v.cible_rang, v.cible_id, v.valeur);
        else lu.morceau->deverrouiller(v.tranche, *pas, v.cible_rang, v.cible_id);
    };
    pour_chaque_defaut_de_la_console(regler);
    std::vector<std::uint8_t> corps;
    bool fini = false;
    while (!fini && decoupeur.suivante(corps)) {
        msg::Message m;
        std::uint16_t code = 0;
        if (msg::decoder(corps, m, code) != msg::Lu::ok) break;
        if (const auto* r = std::get_if<msg::Reglage>(&m)) regler(r->tranche, r->rang, r->id, r->valeur);
        else if (const auto* l = std::get_if<msg::Reglages>(&m)) for (const msg::Valeur& v : l->valeurs) regler(l->tranche, v.rang, v.id, v.valeur);
        else if (const auto* e = std::get_if<msg::Effet>(&m)) atelier.poser_effet(e->tranche, e->emplacement, e->sorte);
        else if (const auto* d = std::get_if<msg::EffetDeplacer>(&m)) atelier.deplacer_effet(d->tranche, d->de, d->vers);
        else if (const auto* y = std::get_if<msg::PisteSynthe>(&m)) atelier.poser_synthe(y->tranche, y->present != 0);
        else if (const auto* f = std::get_if<msg::Fil>(&m)) atelier.poser_fil(f->tranche, f->rang, f->source, f->cible_rang, f->cible_id);
        else if (const auto* s = std::get_if<msg::LfoDessin>(&m)) {
            std::vector<Dessin::Point> points;
            for (const msg::Point& p : s->points) points.push_back({p.x, p.y, p.courbe});
            atelier.dessiner(s->tranche, s->lfo, points.data(), static_cast<int>(points.size()));
        } else if (const auto* ech = std::get_if<msg::FutEchantillon>(&m)) {
            atelier.echantillon(ech->tranche, ech->fut, echantillon_du(*ech));
        } else if (const auto* es = std::get_if<msg::FutEchantillonSerre>(&m)) {
            atelier.echantillon(es->tranche, es->fut, echantillon_du(*es));
        } else if (const auto* im = std::get_if<msg::PisteImprimee>(&m)) {
            auto boucle = boucle_du(*im);
            lu.morceau->imprimer(im->tranche, im->variation, boucle != nullptr);
            atelier.boucle(im->tranche, im->variation, std::move(boucle));
        } else if (const auto* v = std::get_if<msg::Verrou>(&m)) {
            verrouiller(*v);
        } else if (const auto* vf = std::get_if<msg::VerrouFrappe>(&m)) {
            verrouiller(*vf);
        } else if (const auto* vs = std::get_if<msg::VerrouScene>(&m)) {
            if (vs->pose != 0) lu.morceau->retenir(vs->scene, vs->tranche, vs->cible_rang, vs->cible_id, vs->valeur);
            else lu.morceau->oublier(vs->scene, vs->tranche, vs->cible_rang, vs->cible_id);
        } else if (const auto* sd = std::get_if<msg::SceneDeplacer>(&m)) {
            if (lu.morceau->deplacer_scene(sd->de, sd->vers)) regler(reg::tranche::morceau, 0, reg::id::morceau_nb_scenes, sd->nombre);
        } else if (const auto* p = std::get_if<msg::DsProjet>(&m)) {
            lu.sds = p->sds.octets;
        } else if (const auto* sl = std::get_if<msg::SonLab>(&m)) {
            lu.sons.poser(sl->nom, ds::SonDuLab::lire(sl->octets.octets));
        } else if (const auto* ps = std::get_if<msg::PisteSon>(&m)) {
            atelier.son_de_piste(ps->tranche, son_de_la_piste(*ps, lu.sons));
        } else if (std::holds_alternative<msg::ProjetFin>(m)) {
            fini = true;
        }
    }
    // À l'export, un effet qui a une qualité prend la plus haute : son retard et son timbre n'en changent pas.
    if (atelier.contexte().hors_ligne)
        for (std::uint8_t t = 0; t < TRANCHES; t++)
            for (std::uint8_t e = 0; e < EMPLACEMENTS; e++)
                if (const reg::Reglage* q = qualite_de(atelier.sorte(t, e))) atelier.regler(t, e, q->code, q->max);
    atelier.projet_fin();
    return fini;
}

}  // namespace atelier::lien
