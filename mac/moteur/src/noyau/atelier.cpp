// TakoTakt Atelier : le moteur Atelier (voir atelier.h).
#include "noyau/atelier.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <utility>

#include "batterie/echantillon.h"
#include "voix/oscillateurs/sample.h"
#include "voix/plugin.h"
#include "mixage/fin.h"
#include "noyau/garde.h"

namespace atelier {

namespace {

constexpr double FONDU_PROJET_S = 0.003;
constexpr int TOURS_PAR_RELEVE = 8;         // un relevé toutes les 512 trames : 10,7 ms à 48 kHz
constexpr std::uint8_t TRANCHE_MORCEAU = reg::tranche::morceau;
constexpr int CONSOLE_MAX = 32768 - TOUR;   // ce que la console peut attendre : tous les retards de l'autre côté

bool est_note(Sorte s) noexcept { return s == Sorte::NoteJouee || s == Sorte::NoteRelachee || s == Sorte::Frappe; }

}  // namespace

Atelier::Atelier(const OptionsAtelier& options)
    : p_muet_(ports::piste(reg::id::tranche_muet)), p_solo_(ports::piste(reg::id::tranche_solo)), p_cote_(ports::piste(reg::id::piste_cote)) {
    ctx_.hors_ligne = options.hors_ligne;
    ctx_.puissance = options.facteur;
    ctx_.regler(options.frequence);
    ctx_.graine = options.graine;
    ctx_.tempo = reg::trouver(reg::id::morceau_tempo)->defaut;
    avec_maitre_ = options.maitre;
    if (options.live) {
        live_ = std::make_unique<live::Live>();
        live_->preparer(ctx_);
        filet_ = std::make_unique<live::Filet>();
        filet_->preparer(ctx_.frequence);
        clics_.preparer(ctx_.frequence);
    }
    pas_fondu_ = 1.0 / (FONDU_PROJET_S * ctx_.frequence);
    equipe_ = std::make_unique<Equipe>(options.fils);
    reserve_.preparer(ctx_);
    attente_console_.preparer(2, CONSOLE_MAX, ctx_.frequence);
    porte_console_.preparer(ctx_.frequence);
    montage_ = monter();
    aligner(*montage_);
}

Atelier::~Atelier() {
    equipe_.reset();
    Commande c;
    while (commandes_.tirer(c)) {
        if (c.quoi == Commande::Quoi::effet) delete static_cast<Effet*>(c.objet);
        else if (c.quoi == Commande::Quoi::plan) delete static_cast<PlanGrille*>(c.objet);
        else if (c.quoi == Commande::Quoi::montage) delete static_cast<Montage*>(c.objet);
        else if (c.quoi == Commande::Quoi::dessin) delete static_cast<Dessin*>(c.objet);
        else if (c.quoi == Commande::Quoi::sorte) delete static_cast<Kit*>(c.objet);
        else if (c.quoi == Commande::Quoi::echantillon) delete static_cast<batterie::EchantillonTenu*>(c.objet);
        else if (c.quoi == Commande::Quoi::son) delete static_cast<voix::osc::SonDePisteTenu*>(c.objet);
        else if (c.quoi == Commande::Quoi::tenir) delete static_cast<BoutonsTenus*>(c.objet);
        else if (c.quoi == Commande::Quoi::synthe) delete static_cast<voix::SynthePlugin*>(c.objet);
        else if (c.quoi == Commande::Quoi::boucle) delete static_cast<impression::BoucleTenue*>(c.objet);
        else if (c.quoi == Commande::Quoi::machine) delete static_cast<voix::Machine*>(c.objet);
    }
    ramasser();
    delete montage_;
    delete montage_suivant_;
    delete chantier_;
}

Atelier::Montage* Atelier::monter() {
    auto* m = new Montage();
    m->tempo = reg::trouver(reg::id::morceau_tempo)->defaut;
    for (int t = 0; t < TRANCHES; t++) {
        std::unique_ptr<Instrument> instrument;
        if (est_instrument(t)) instrument = std::make_unique<voix::Synthe>(reserve_, t);
        else if (t == PISTE_BATTERIE) instrument = fabrique::batterie();
        m->tranches[t] = std::make_unique<Tranche>(t, ctx_, std::move(instrument));
    }
    if (avec_maitre_) {
        auto maitre = std::make_unique<mixage::Maitre>();
        maitre->preparer(ctx_);
        m->tranches[GENERAL]->finir_par(std::move(maitre));
        m->tranches[GENERAL]->tenir_le_live(live_.get());
        m->tranches[GENERAL]->tenir_le_filet(filet_.get());
    }
    return m;
}

void Atelier::frequence(double f) {
    if (f == ctx_.frequence) return;
    ctx_.regler(f);
    vider();
}

void Atelier::vider() {
    const double f = ctx_.frequence;
    pas_fondu_ = 1.0 / (FONDU_PROJET_S * f);
    reserve_.preparer(ctx_);
    for (Montage* m : {montage_, montage_suivant_, chantier_})
        if (m != nullptr)
            for (auto& t : m->tranches) t->preparer(ctx_);
    if (live_) live_->preparer(ctx_);
    if (vises_) vises_->preparer(ctx_);
    if (filet_) filet_->preparer(f);
    if (live_) clics_.preparer(f);
    ecoutes_ = Ecoutes();
    nb_entree_ = nb_sortie_ = 0;
    decale_ = false;
    attente_console_.preparer(2, CONSOLE_MAX, f);
    porte_console_.preparer(f);
    aligner(*montage_);
}

std::uint8_t Atelier::sorte(std::uint8_t tranche, std::uint8_t emplacement) const noexcept {
    const Miroir& m = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    return tranche < TRANCHES && emplacement < RANGS_D_EFFET ? m.sortes[tranche][emplacement] : 0;
}

// ---- Le fil des ordres.

Atelier::Suite Atelier::ordonner(const Commande& c) {
    if (chantier_ == nullptr) return commandes_.pousser(c) ? Suite::fait : Suite::plein;
    // Le projet se construit à côté : personne d'autre n'y touche, tout s'y fait tout de suite.
    Dechet rendus[DECHETS_MAX];
    int nb = 0;
    appliquer(*chantier_, c, true, rendus, nb);
    for (int i = 0; i < nb; i++) liberer(rendus[i]);
    return Suite::fait;
}

Atelier::Suite Atelier::regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) {
    const reg::Reglage* r = reg::trouver(id);
    if (r == nullptr) return Suite::inconnu;
    if (!reg::adresse_valide(*r, tranche, rang)) return Suite::hors_portee;
    Miroir& miroir = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    Commande c;
    c.tranche = tranche;
    c.rang = rang;
    c.id = id;
    c.valeur = reg::borner(*r, valeur);
    switch (r->portee) {
        case reg::Portee::morceau:
            if (id != reg::id::morceau_tempo) return Suite::pas_pour_lui;
            break;
        case reg::Portee::fil: c.quoi = Commande::Quoi::fil; break;
        case reg::Portee::effet:
            // Un réglage d'un effet qui n'est pas dans cet emplacement n'a pas où aller.
            if ((id >> 8) != reg::code_module::emplacement && miroir.sortes[tranche][rang] != (id >> 8)) return Suite::pas_pour_lui;
            break;
        default:
            if (ports::de(*r, rang) < 0) return Suite::pas_pour_lui;
            break;
    }
    if (id == reg::id::piste_cote) {
        // La console DS ne connaît que les cinq premières pistes : les autres sont toujours de ce côté-ci.
        if (tranche >= PISTES_DE_LA_DS) return Suite::pas_pour_lui;
        miroir.cote_ds[tranche] = c.valeur < 0.5;
    }
    // (Il n'a rien à dire de la batterie, qui est un kit quoi qu'il arrive.)
    if (id == reg::id::piste_sorte) return tranche == PISTE_BATTERIE ? Suite::pas_pour_lui : changer_de_sorte(tranche, c.valeur >= 0.5);
    if (id == reg::id::piste_entree) return tranche == PISTE_BATTERIE ? Suite::pas_pour_lui : brancher_une_machine(tranche, c.valeur >= 0.5);
    return ordonner(c);
}

// Une machine branchée se construit ici : sa voix, ses filtres.
Atelier::Suite Atelier::brancher_une_machine(std::uint8_t tranche, bool oui) {
    Miroir& miroir = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    if (miroir.machines[tranche] == oui) return Suite::fait;
    std::unique_ptr<voix::Machine> machine;
    if (oui) {
        machine = std::make_unique<voix::Machine>(du_dehors_);
        machine->preparer(ctx_);
    }
    Commande c;
    c.quoi = Commande::Quoi::machine;
    c.tranche = tranche;
    c.objet = machine.get();
    const Suite s = ordonner(c);
    if (s != Suite::fait) return s;
    (void)machine.release();    // elle est au moteur, qui la rendra par la poubelle
    miroir.machines[tranche] = oui;
    return Suite::fait;
}

// Un kit se construit ici, tout entier : ses fûts, leurs coups, les tampons des sons de la DS, la ligne de ses envois (deux mégaoctets).
Atelier::Suite Atelier::changer_de_sorte(std::uint8_t tranche, bool kit) {
    Miroir& miroir = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    if (miroir.kits[tranche] == kit) return Suite::fait;
    std::unique_ptr<Kit> fait;
    if (kit) {
        std::unique_ptr<Instrument> instrument = fabrique::batterie();
        if (!instrument) return Suite::inconnu;
        fait = std::make_unique<Kit>(std::move(instrument), ctx_);
    }
    Commande c;
    c.quoi = Commande::Quoi::sorte;
    c.tranche = tranche;
    c.objet = fait.get();
    const Suite s = ordonner(c);
    if (s != Suite::fait) return s;
    (void)fait.release();       // il est au moteur, qui le rendra par la poubelle
    miroir.kits[tranche] = kit;
    return Suite::fait;
}

Atelier::Suite Atelier::poser_effet(std::uint8_t tranche, std::uint8_t emplacement, std::uint8_t sorte) {
    if (tranche >= TRANCHES || emplacement >= EMPLACEMENTS) return Suite::hors_portee;
    std::unique_ptr<Effet> effet;
    if (sorte != 0) {
        effet = fabrique::effet(sorte);
        if (!effet) return Suite::inconnu;
        // À l'export, sous 60 kHz : ce qui sature à huit fois le fait à seize.
        if (ctx_.hors_ligne && ctx_.frequence < 60000 && mixage::gagne_a_etre_fin(sorte)) effet = mixage::plus_fin(std::move(effet), sorte);
        effet->preparer(ctx_);
    }
    Miroir& miroir = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    Commande c;
    c.quoi = Commande::Quoi::effet;
    c.tranche = tranche;
    c.a = emplacement;
    c.b = sorte;
    c.objet = effet.get();
    const Suite s = ordonner(c);
    if (s != Suite::fait) return s;
    (void)effet.release();      // il est au moteur, qui le rendra par la poubelle
    miroir.sortes[tranche][emplacement] = sorte;
    replanifier(tranche);
    return Suite::fait;
}

Atelier::Suite Atelier::deplacer_effet(std::uint8_t tranche, std::uint8_t de, std::uint8_t vers) {
    if (tranche >= TRANCHES || de >= EMPLACEMENTS || vers >= EMPLACEMENTS) return Suite::hors_portee;
    if (de == vers) return Suite::fait;
    Commande c;
    c.quoi = Commande::Quoi::deplacer;
    c.tranche = tranche;
    c.a = de;
    c.b = vers;
    const Suite s = ordonner(c);
    if (s != Suite::fait) return s;
    Miroir& miroir = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    const int sens = de < vers ? 1 : -1;
    for (int e = de; e != vers; e += sens) std::swap(miroir.sortes[tranche][e], miroir.sortes[tranche][e + sens]);
    replanifier(tranche);
    return Suite::fait;
}

Atelier::Suite Atelier::poser_synthe(std::uint8_t tranche, bool present) {
    if (!est_instrument(tranche)) return Suite::hors_portee;
    std::unique_ptr<voix::SynthePlugin> synthe;
    if (present) {
        synthe = std::make_unique<voix::SynthePlugin>();
        synthe->preparer(ctx_);
    }
    Commande c;
    c.quoi = Commande::Quoi::synthe;
    c.tranche = tranche;
    c.objet = synthe.get();
    const Suite s = ordonner(c);
    if (s != Suite::fait) return s;
    (void)synthe.release();     // il est au moteur, qui le rendra par la poubelle
    (chantier_ != nullptr ? miroir_chantier_ : miroir_).sortes[tranche][RANG_DU_SYNTHE] = present ? reg::code_module::plugin : std::uint8_t{0};
    replanifier(tranche);
    return Suite::fait;
}

Atelier::Suite Atelier::tenir(std::uint8_t tranche, std::uint8_t emplacement, const BoutonsTenus& b, bool a_ce_qui_joue) {
    if (tranche >= TRANCHES || emplacement >= RANGS_D_EFFET) return Suite::hors_portee;
    auto* tenus = new BoutonsTenus(b);
    Commande c;
    c.quoi = Commande::Quoi::tenir;
    c.tranche = tranche;
    c.a = emplacement;
    c.objet = tenus;
    const Suite s = !a_ce_qui_joue ? ordonner(c) : (commandes_.pousser(c) ? Suite::fait : Suite::plein);
    if (s != Suite::fait) delete tenus;
    return s;
}

Atelier::Suite Atelier::poser_fil(std::uint8_t tranche, std::uint16_t place, std::uint8_t source, std::uint16_t cible_rang, std::uint16_t cible_id) {
    if (!est_piste(tranche) || place >= FILS) return Suite::hors_portee;
    Miroir& miroir = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    miroir.fils[tranche][place] = {source, cible_rang, cible_id};
    replanifier(tranche);
    return Suite::fait;
}

// Les fils ou les effets d'une piste ont changé : son plan de modulation est refait ici, et part au
// fil du son, qui rend l'ancien.
void Atelier::replanifier(std::uint8_t tranche) {
    if (!est_piste(tranche)) return;
    const Miroir& miroir = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    PlanGrille* plan = compiler_grille(miroir.fils[tranche], tranche, miroir.sortes[tranche]);
    Commande c;
    c.quoi = Commande::Quoi::plan;
    c.tranche = tranche;
    c.objet = plan;
    if (ordonner(c) != Suite::fait) delete plan;
}

Atelier::Suite Atelier::molette(std::uint8_t tranche, std::uint8_t quoi, double valeur) {
    if (!est_piste(tranche) || quoi > reg::molette::toucher) return Suite::hors_portee;
    Commande c;
    c.quoi = Commande::Quoi::molette;
    c.tranche = tranche;
    c.a = quoi;
    // Un « pas un nombre » passe les bornes, et devient l'indice d'une table d'ondes : il s'arrête ici, le garde-fou ne
    // juge que ce qui sort.
    c.valeur = std::isfinite(valeur) ? std::clamp(valeur, quoi == reg::molette::hauteur ? -1.0 : 0.0, 1.0) : 0;
    return ordonner(c);
}

Atelier::Suite Atelier::dessiner(std::uint8_t tranche, std::uint8_t lfo, const Dessin::Point* points, int nombre) {
    if (!est_piste(tranche) || lfo >= DESSINS || nombre < 0 || nombre > Dessin::POINTS_MAX) return Suite::hors_portee;
    Dessin* dessin = nullptr;
    if (nombre > 0) {
        dessin = new Dessin();
        dessin->nombre = nombre;
        std::copy_n(points, nombre, dessin->points);
    }
    Commande c;
    c.quoi = Commande::Quoi::dessin;
    c.tranche = tranche;
    c.a = lfo;
    c.objet = dessin;
    const Suite s = ordonner(c);
    if (s != Suite::fait) delete dessin;
    return s;
}

Atelier::Suite Atelier::echantillon(std::uint8_t tranche, std::uint8_t fut, std::shared_ptr<const batterie::Echantillon> e) {
    if (!est_piste(tranche) || fut >= FUTS) return Suite::hors_portee;
    batterie::EchantillonTenu* tenu = e ? new batterie::EchantillonTenu{std::move(e)} : nullptr;
    Commande c;
    c.quoi = Commande::Quoi::echantillon;
    c.tranche = tranche;
    c.a = fut;
    c.objet = tenu;
    const Suite s = ordonner(c);
    if (s != Suite::fait) delete tenu;
    return s;
}

Atelier::Suite Atelier::boucle(std::uint8_t tranche, std::uint8_t variation, std::shared_ptr<const impression::Boucle> b) {
    if (!est_instrument(tranche) || variation >= impression::VARIATIONS) return Suite::hors_portee;
    std::unique_ptr<impression::BoucleTenue> tenue;
    if (b) {
        tenue = std::make_unique<impression::BoucleTenue>();
        tenue->boucle = std::move(b);
        tenue->lecteur = new impression::Lecteur();
        tenue->lecteur->preparer(ctx_.frequence, Tranche::ATTENTE_MAX);
    }
    Commande c;
    c.quoi = Commande::Quoi::boucle;
    c.tranche = tranche;
    c.a = variation;
    c.objet = tenue.get();
    const Suite s = ordonner(c);
    if (s == Suite::fait) (void)tenue.release();        // elle est au moteur, qui la rendra par la poubelle
    return s;
}

Atelier::Suite Atelier::son_de_piste(std::uint8_t tranche, std::shared_ptr<const voix::osc::SonDePiste> son) {
    if (!est_instrument(tranche)) return Suite::hors_portee;
    voix::osc::SonDePisteTenu* tenu = son ? new voix::osc::SonDePisteTenu{std::move(son)} : nullptr;
    Commande c;
    c.quoi = Commande::Quoi::son;
    c.tranche = tranche;
    c.objet = tenu;
    const Suite s = ordonner(c);
    if (s != Suite::fait) delete tenu;
    return s;
}

Atelier::Suite Atelier::jouer(const Evenement& e) {
    if (!est_piste(e.tranche) || !std::isfinite(e.valeur)) return Suite::hors_portee;
    // Une note pour un projet en construction n'a pas de sens : elle va à celui qui joue.
    Commande c;
    c.quoi = Commande::Quoi::evenement;
    c.evenement = e;
    c.evenement.quand = 0;
    return commandes_.pousser(c) ? Suite::fait : Suite::plein;
}

void Atelier::incliner(std::uint8_t geste, std::uint8_t axe, double valeur) {
    if (!live_ || geste >= reg::geste::NOMBRE || axe >= 2) return;
    axes_[geste][axe] = valeur;
    live_->incliner(geste, axe, valeur);
    if (vises_) vises_->incliner(geste, axe, valeur);
}

void Atelier::viser(std::uint8_t geste, std::uint8_t pistes) {
    if (!live_ || geste >= reg::geste::NOMBRE) return;
    if (!vises_ && pistes != TOUT && pistes != 0) {
        // Une seconde réverbe, un second écho… : quelques mégaoctets, qu'on ne prend qu'à qui s'en sert.
        vises_ = std::make_unique<live::Live>(true);
        vises_->preparer(ctx_);
        for (std::uint8_t g = 0; g < reg::geste::NOMBRE; g++)
            for (std::uint8_t a = 0; a < 2; a++) vises_->incliner(g, a, axes_[g][a]);
        vises_la_.store(vises_.get(), std::memory_order_release);
    }
    epargnees_[geste] = static_cast<std::uint8_t>(~pistes);
    // Tout, ou rien : il ne vise plus personne, et finit sur celles qu'il avait.
    if (vises_ && pistes != TOUT && pistes != 0) vises_->viser(geste, pistes);
    donner_le_geste(geste);
}

// Sa dose, à celui des deux étages qui le fait ; l'autre la rend. À rien : aux deux.
void Atelier::donner_le_geste(std::uint8_t geste) noexcept {
    const auto pistes = static_cast<std::uint8_t>(~epargnees_[geste]);
    if (live_) live_->doser(geste, pistes == TOUT ? doses_[geste] : 0);
    if (vises_) vises_->doser(geste, pistes != TOUT && pistes != 0 ? doses_[geste] : 0);
}

Atelier::Suite Atelier::recommencer_les_mesures() {
    Commande c;
    c.quoi = Commande::Quoi::mesures;
    return commandes_.pousser(c) ? Suite::fait : Suite::plein;
}

void Atelier::projet_debut() {
    delete chantier_;
    chantier_ = monter();
    miroir_chantier_ = Miroir();
}

void Atelier::projet_fin() {
    if (chantier_ == nullptr) return;
    Commande c;
    c.quoi = Commande::Quoi::montage;
    c.objet = chantier_;
    if (commandes_.pousser(c)) miroir_ = miroir_chantier_;
    else delete chantier_;
    chantier_ = nullptr;
}

void Atelier::liberer(const Dechet& d) {
    switch (d.quoi) {
        case Dechet::Quoi::effet: delete static_cast<Effet*>(d.objet); break;
        case Dechet::Quoi::plan: delete static_cast<PlanGrille*>(d.objet); break;
        case Dechet::Quoi::montage: delete static_cast<Montage*>(d.objet); break;
        case Dechet::Quoi::dessin: delete static_cast<Dessin*>(d.objet); break;
        case Dechet::Quoi::kit: delete static_cast<Kit*>(d.objet); break;
        case Dechet::Quoi::echantillon: delete static_cast<batterie::EchantillonTenu*>(d.objet); break;
        case Dechet::Quoi::son: delete static_cast<voix::osc::SonDePisteTenu*>(d.objet); break;
        case Dechet::Quoi::tenir: delete static_cast<BoutonsTenus*>(d.objet); break;
        case Dechet::Quoi::synthe: delete static_cast<voix::SynthePlugin*>(d.objet); break;
        case Dechet::Quoi::machine: delete static_cast<voix::Machine*>(d.objet); break;
        case Dechet::Quoi::boucle: delete static_cast<impression::BoucleTenue*>(d.objet); break;
    }
}

void Atelier::ramasser() {
    Dechet d;
    while (poubelle_.tirer(d)) liberer(d);
}

void Atelier::a_l_arret() {
    do {
        servir(false);
        if (montage_suivant_ != nullptr) changer_de_projet();
    } while (commandes_.attente() > 0);
    fondu_ = 1;
}

// ---- Le fil du son (et le fil des ordres, pour un projet construit à côté).

void Atelier::appliquer(Montage& m, const Commande& c, bool a_cote, Dechet* rendus, int& nb) noexcept [[clang::nonblocking]] {
    auto rendre = [&](Dechet::Quoi quoi, void* objet) {
        if (objet != nullptr && nb < DECHETS_MAX) rendus[nb++] = {quoi, objet};
    };
    if (c.quoi == Commande::Quoi::montage) {
        montage_suivant_ = static_cast<Montage*>(c.objet);
        return;
    }
    if (c.quoi == Commande::Quoi::mesures) {
        mesures_dans_ = alignement_.total();
        return;
    }
    if (c.quoi == Commande::Quoi::evenement) {
        if (nb_clavier_ < CLAVIER_MAX) du_clavier_[nb_clavier_++] = c.evenement;
        return;
    }
    if (c.quoi == Commande::Quoi::reglage && c.tranche == TRANCHE_MORCEAU) {
        m.tempo = c.valeur;
        return;
    }
    if (c.tranche >= TRANCHES) return;
    Tranche& t = *m.tranches[c.tranche];
    switch (c.quoi) {
        case Commande::Quoi::reglage: {
            const reg::Reglage* r = reg::trouver(c.id);
            // Un effet qu'on vient de ranger n'est pas encore à sa place : ses réglages le trouvent où il est.
            const auto rang = r != nullptr && r->portee == reg::Portee::effet ? static_cast<std::uint16_t>(t.chaine().rang_present(c.rang)) : c.rang;
            if (r != nullptr) t.table().poser(ports::de(*r, rang), c.valeur, a_cote);
            break;
        }
        case Commande::Quoi::fil: {
            ReglagesFil& f = t.fil(c.rang);
            switch (c.id) {
                case reg::id::fil_quantite:
                    if (c.valeur == 0 && f.quantite != 0 && !a_cote) t.ramener_un_fil(ctx_);
                    f.quantite = c.valeur;
                    break;
                case reg::id::fil_courbe: f.courbe = static_cast<int>(c.valeur); break;
                case reg::id::fil_sens: f.sens = static_cast<int>(c.valeur); break;
                case reg::id::fil_via: f.via = static_cast<int>(c.valeur); break;
                case reg::id::fil_minimum: f.minimum = c.valeur; break;
                case reg::id::fil_maximum: f.maximum = c.valeur; break;
                case reg::id::fil_decalage: f.decalage = c.valeur; break;
                case reg::id::fil_lissage: f.lissage = c.valeur; break;
                default: break;
            }
            break;
        }
        case Commande::Quoi::effet: {
            const int ici = t.chaine().rang_present(c.a);
            t.table().sorte(ici, c.b);
            effets::Emplacement& e = t.chaine().emplacement(ici);
            e.poser(static_cast<Effet*>(c.objet), c.b);
            while (Effet* f = e.retire()) rendre(Dechet::Quoi::effet, f);
            t.reveiller();
            break;
        }
        case Commande::Quoi::deplacer:
            if (a_cote) {
                // Rien ne sonne : l'échange se fait d'un coup.
                t.chaine().echanger(c.a, c.b);
                t.table().deplacer(c.a, c.b);
            } else {
                t.chaine().deplacer(c.a, c.b);
                t.reveiller();
            }
            break;
        case Commande::Quoi::tenir:
            t.tenir(t.chaine().rang_present(c.a), *static_cast<const BoutonsTenus*>(c.objet));
            rendre(Dechet::Quoi::tenir, c.objet);
            break;
        case Commande::Quoi::plan: rendre(Dechet::Quoi::plan, const_cast<PlanGrille*>(t.brancher(static_cast<const PlanGrille*>(c.objet)))); break;
        case Commande::Quoi::molette: t.molette(c.a, c.valeur); break;
        case Commande::Quoi::dessin:
            rendre(Dechet::Quoi::dessin, const_cast<Dessin*>(t.dessiner(c.a, static_cast<const Dessin*>(c.objet))));
            break;
        case Commande::Quoi::echantillon:
            rendre(Dechet::Quoi::echantillon, const_cast<batterie::EchantillonTenu*>(t.poser_echantillon(c.a, static_cast<const batterie::EchantillonTenu*>(c.objet))));
            break;
        case Commande::Quoi::son:
            rendre(Dechet::Quoi::son, const_cast<voix::osc::SonDePisteTenu*>(t.poser_son(static_cast<const voix::osc::SonDePisteTenu*>(c.objet))));
            break;
        case Commande::Quoi::synthe:
            rendre(Dechet::Quoi::synthe, t.poser_synthe(static_cast<voix::SynthePlugin*>(c.objet), ctx_, &ecoutes_, a_cote));
            break;
        case Commande::Quoi::machine:
            rendre(Dechet::Quoi::machine, t.poser_machine(static_cast<voix::Machine*>(c.objet), ctx_, &ecoutes_, a_cote));
            break;
        case Commande::Quoi::boucle: rendre(Dechet::Quoi::boucle, t.poser_boucle(c.a, static_cast<impression::BoucleTenue*>(c.objet))); break;
        case Commande::Quoi::sorte: rendre(Dechet::Quoi::kit, t.changer_de_sorte(static_cast<Kit*>(c.objet), ctx_, &ecoutes_, a_cote)); break;
        default: break;
    }
}

void Atelier::jeter(const Dechet& d) noexcept [[clang::nonblocking]] {
    // Une poubelle pleine : personne ne ramasse. L'objet est perdu plutôt que libéré dans le fil du son.
    if (d.objet != nullptr && !poubelle_.pousser(d)) perdus_.fetch_add(1, std::memory_order_relaxed);
}

bool Atelier::servir(bool ca_tourne) noexcept [[clang::nonblocking]] {
    Commande c;
    // Un projet attend de prendre la place : les ordres qui le suivent sont pour lui, ils attendent aussi.
    while (montage_suivant_ == nullptr && commandes_.regarder(c)) {
        // Un fil qu'on retire finit d'abord de glisser vers zéro : l'app laisse passer ce temps entre ses deux ordres, mais
        // une machine chargée les livre parfois ensemble, et le réglage sauterait. Ceux d'après attendent aussi, 30 ms au plus.
        if (ca_tourne && c.quoi == Commande::Quoi::plan && c.tranche < TRANCHES && montage_->tranches[c.tranche]->un_fil_descend(ctx_)) return false;
        commandes_.tirer(c);
        Dechet rendus[DECHETS_MAX];
        int nb = 0;
        appliquer(*montage_, c, false, rendus, nb);
        for (int i = 0; i < nb; i++) jeter(rendus[i]);
    }
    return true;
}

void Atelier::changer_de_projet() noexcept [[clang::nonblocking]] {
    reserve_.tout_liberer();
    jeter({Dechet::Quoi::montage, montage_});
    montage_ = montage_suivant_;
    montage_suivant_ = nullptr;
    std::memset(&ecoutes_, 0, sizeof ecoutes_);
    for (bool& ds : cote_ds_) ds = false;
    oublier_les_differes();
}

// Ce que le projet d'avant avait encore à jouer n'est pas pour celui-ci.
void Atelier::oublier_les_differes() noexcept [[clang::nonblocking]] {
    premier_differe_ = nb_differes_;
    clics_.oublier();
    for (int i = 0; i < TOURS_MAX; i++) moments_[static_cast<std::size_t>(i)] = {montage_->tempo, 0, false, 0, 0};
}

void Atelier::differer(std::uint32_t quand, const Evenement& e) noexcept [[clang::nonblocking]] {
    if (nb_differes_ - premier_differe_ >= DIFFERES_MAX) {
        perdus_.fetch_add(1, std::memory_order_relaxed);
        return;
    }
    differes_[static_cast<std::size_t>(nb_differes_++ & (DIFFERES_MAX - 1))] = {ctx_.trame + quand, e};
}

// Tout ce que le séquenceur décide au même instant arrive ensemble au général. Chaque piste attend la plus en
// retard ; leur son, les effets des retours ; et le côté le plus en avance, l'autre. Quand c'est l'Atelier, ses
// événements attendent d'abord des tours entiers, puis son son ce qui reste (moins d'un tour) : une note du
// clavier ne passe pas par là, elle n'attend que ce reste.
void Atelier::aligner(Montage& m) noexcept [[clang::nonblocking]] {
    Alignement a;
    int retards[TRANCHES] = {};
    bool une_ds = false;
    for (int t = 0; t < TRANCHES; t++) {
        if (t == GENERAL) continue;
        retards[t] = m.tranches[t]->retard();
        int& plus = est_piste(t) ? a.pistes : a.retours;
        plus = std::max(plus, retards[t]);
        une_ds = une_ds || a_la_console(m, t);
    }
    // La dernière piste de la DS passée à l'Atelier en jouant, on garde l'attente jusqu'à l'arrêt : la rendre
    // ferait sauter la musique en avant.
    const bool joue = mene_.lecture || premier_differe_ != nb_differes_;
    // L'avance pour les machines, de même : elle ne change qu'à l'arrêt.
    if (!joue) avance_ = std::clamp((avance_voulue_.load(std::memory_order_relaxed) + TOUR - 1) / TOUR, 0, TOURS_MAX - 1) * TOUR;
    pour_la_console_ = retard_console_ > 0 && (une_ds || (joue && pour_la_console_ && alignement_.tours > 0));
    int attend = avance_;
    if (pour_la_console_) {
        const int manque = retard_console_ - a.pistes - a.retours;
        attend = std::max({attend, manque, 0});
        a.console = attend - manque;
    }
    a.tours = std::min(attend / TOUR, TOURS_MAX - 1);
    a.reste = attend % TOUR;
    avance_prise_.store(a.tours * TOUR, std::memory_order_relaxed);
    a.general = m.tranches[GENERAL]->retard() + (decale_ ? TOUR : 0);
    for (const int t : LES_PISTES) {
        const int envois = a.pistes - retards[t];
        m.tranches[t]->attendre(envois + a.retours + a.reste, envois);
    }
    for (int t = RETOUR_ECHO; t <= RETOUR_REVERBE; t++) m.tranches[t]->attendre(a.retours - retards[t] + a.reste, 0);
    attente_console_.viser(a.console);
    alignement_ = a;
    retard_publie_.store(a.total(), std::memory_order_relaxed);
}

void Atelier::a_la_ds(std::uint32_t quand, const Evenement& e) noexcept [[clang::nonblocking]] {
    if (!vers_la_ds_.pousser({ctx_.trame + quand, meneur_ != nullptr ? meneur_->projet() : 0, e})) perdus_.fetch_add(1, std::memory_order_relaxed);
}

// Ce qui arrive du dehors pendant ce tour, et si les pistes branchées l'entendent. À l'arrêt, oui : on règle sa machine. En
// lecture, la scène, les coupures et Break décident, comme pour les notes d'une autre piste ; ce qui sonnait dans les effets
// finit.
void Atelier::ecouter_le_dehors(Montage& m, std::uint32_t jouent, std::uint32_t taisent) noexcept [[clang::nonblocking]] {
    int de_plus = -1;
    for (const int t : LES_PISTES)
        if (const voix::Machine* machine = m.tranches[t]->machine(); machine != nullptr) de_plus = machine->retard_d_entree();
    montee_dehors_.store(std::max(de_plus, 0), std::memory_order_relaxed);
    retard_dehors_.store(alignement_.total() - alignement_.tours * TOUR + std::max(de_plus, 0), std::memory_order_relaxed);
    if (de_plus < 0) {
        if (du_dehors_.sonne) du_dehors_ = {};
        return;
    }
    double* const g = du_dehors_.cotes[0];
    double* const d = du_dehors_.cotes[1];
    du_dehors_.sonne = false;
    if (dehors_ != nullptr) {
        dehors_->lire(g, d, TOUR);
        // Une carte peut rendre n'importe quoi : ce qui n'est pas du son n'entre pas.
        if (!garde::est_du_son(g, TOUR) || !garde::est_du_son(d, TOUR)) du_dehors_ = {};
        for (int i = 0; i < TOUR; i++) du_dehors_.sonne = du_dehors_.sonne || g[i] != 0 || d[i] != 0;
    }
    const bool muettes = machines_muettes_.load(std::memory_order_relaxed);
    for (const int t : LES_PISTES) {
        voix::Machine* machine = m.tranches[t]->machine();
        if (machine == nullptr) continue;
        const int cible = cible_de_piste(t);
        const bool de_la_scene = !ctx_.lecture || ((jouent >> cible & 1) != 0 && (taisent >> cible & 1) == 0);
        machine->ouvrir(!muettes && (de_la_scene || forcees_[t]));
    }
}

void Atelier::rendre_piste(void* moi, int k) noexcept [[clang::nonblocking]] {
    auto* a = static_cast<Atelier*>(moi);
    const std::size_t t = LES_PISTES[static_cast<std::size_t>(k)];
    a->rendre_une(static_cast<int>(t), a->entendues_[t], a->directes_[t]);
}

void Atelier::rendre_une(int t, bool entendue, bool directe) noexcept [[clang::nonblocking]] {
    Tranche& tranche = *montage_->tranches[t];
    if (!charge_voulue_.load(std::memory_order_relaxed)) return tranche.rendre(ctx_, &ecoutes_, entendue, directe);
    const std::uint64_t debut = tops_horloge();
    tranche.rendre(ctx_, &ecoutes_, entendue, directe);
    tops_[static_cast<std::size_t>(t)].fetch_add(tops_horloge() - debut, std::memory_order_relaxed);
}

void Atelier::tour(const double* entree_g, const double* entree_d, double* sortie_g, double* sortie_d) noexcept [[clang::nonblocking]] {
    const SansDenormaux sans(!ctx_.denormaux_gardes);
    if (meneur_ != nullptr) meneur_->voir_les_ordres();
    const bool servis = servir(true);
    if (meneur_ != nullptr && montage_suivant_ == nullptr && servis) meneur_->faire_les_ordres();
    Montage& m = *montage_;
    for (const int t : LES_PISTES) m.tranches[t]->suivre_le_synthe(ctx_, &ecoutes_);
    reserve_.ramasser();

    // Les événements du tour : ceux du clavier d'abord (au début du tour), puis ceux du séquenceur, qui dit
    // aussi où en est le morceau.
    FileEvenements file{evenements_, EVENEMENTS_MAX, 0, 0};
    for (int i = 0; i < nb_clavier_; i++) file.ajouter(du_clavier_[i]);
    nb_clavier_ = 0;
    const std::uint32_t du_clavier = file.nombre;
    const bool lisait = mene_.lecture;
    const double noires = mene_.noires;
    mene_ = ctx_;
    mene_.tempo = m.tempo;
    mene_.lecture = lisait;
    mene_.noires = noires;
    if (meneur_ != nullptr) {
        meneur_->dire_les_pas(std::ranges::any_of(LES_PISTES, [&](int t) { return a_la_console(m, t); }));
        meneur_->tour(mene_, file);
    }
    aligner(m);
    if (meneur_ != nullptr) meneur_->retarder(alignement_.total());
    // La lecture commence, ou recommence : l'intensité et la vraie crête du morceau aussi, quand on l'entendra.
    if (mene_.lecture && (!lisait || mene_.noires < noires)) mesures_dans_ = alignement_.total();

    // L'état du morceau pour les pistes : celui qu'il avait quand ce qu'elles jouent a été décidé.
    const std::uint64_t ici = tours_++;
    constexpr std::uint64_t TOUS = TOURS_MAX - 1;
    moments_[static_cast<std::size_t>(ici & TOUS)] = {mene_.tempo, mene_.noires, mene_.lecture, meneur_ != nullptr ? meneur_->jouent() : 0,
                                                    meneur_ != nullptr ? meneur_->forcent() : 0, meneur_ != nullptr ? meneur_->taisent() : 0};
    const auto attente = static_cast<std::uint64_t>(alignement_.tours);
    const Moment entendu = ici >= attente ? moments_[static_cast<std::size_t>((ici - attente) & TOUS)] : Moment{mene_.tempo, 0, false, 0, 0, 0};
    ctx_.tempo = entendu.tempo;
    ctx_.noires = entendu.noires;
    ctx_.lecture = entendu.lecture;

    // Le côté de chaque piste. Quand elle en change, le côté qu'elle quitte relâche ses notes : elles
    // finissent d'elles-mêmes.
    for (const int t : LES_PISTES) {
        const bool ds = a_la_console(m, t);
        if (ds && !cote_ds_[t]) {
            Evenement arret;
            arret.sorte = Sorte::Arret;
            arret.tranche = static_cast<std::uint8_t>(t);
            differer(0, arret);     // après ce qu'elle a encore à jouer
        } else if (!ds && cote_ds_[t]) {
            Evenement arret;
            arret.tranche = static_cast<std::uint8_t>(t);
            a_la_ds(0, arret);
        }
        cote_ds_[t] = ds;
    }
    for (std::uint32_t i = 0; i < file.nombre; i++) {
        const Evenement& e = evenements_[i];
        if (e.sorte == Sorte::Scene || e.sorte == Sorte::Pas) {
            a_la_ds(e.quand, e);
        } else if (e.sorte != Sorte::Arret && est_piste(e.tranche) && cote_ds_[e.tranche] && est_note(e.sorte)) {
            a_la_ds(e.quand, e);
        } else if (e.a_la_main && attente > 0 && !pour_la_console_ && e.tranche < TRANCHES) {
            // Jouée à la main pendant qu'une machine fait décider le reste plus tôt : tout de suite, avant ce qui attendait.
            Evenement ici_meme = e;
            ici_meme.quand = 0;
            if (e.sorte != Sorte::NoteJouee || !m.tranches[e.tranche]->est_un_kit()) m.tranches[e.tranche]->recevoir(ici_meme);
        } else if (i >= du_clavier) {
            // Ce que décide le séquenceur attend, s'il le faut, que la console le joue aussi.
            Evenement plus_tard = e;
            if (e.sorte == Sorte::Arret) {
                plus_tard.tranche = PourLaDS::TOUT;
                a_la_ds(e.quand, plus_tard);
            }
            differer(e.quand, plus_tard);
        } else if (e.sorte == Sorte::Arret) {
            // Celui du clavier va à la console par son propre chemin.
            for (const int t : LES_PISTES) m.tranches[t]->recevoir(e);
        } else if (e.tranche < TRANCHES) {
            m.tranches[e.tranche]->recevoir(e);
        }
    }
    // Ceux dont c'est l'heure.
    const std::uint64_t decale = attente * TOUR;
    for (; premier_differe_ != nb_differes_; premier_differe_++) {
        const Differe& d = differes_[static_cast<std::size_t>(premier_differe_ & (DIFFERES_MAX - 1))];
        if (d.trame + decale >= ctx_.trame + TOUR) break;
        Evenement e = d.evenement;
        e.quand = static_cast<std::uint32_t>(std::max(d.trame + decale, ctx_.trame) - ctx_.trame);
        // Le métronome sort avec la noire qu'on entend : ce qu'il lui reste à attendre, c'est le retard des pistes, des retours
        // et du général. (Celui du bloc qui ne tombe pas sur un tour, la sortie le prend déjà.)
        if (e.sorte == Sorte::Clic)
            clics_.annoncer(ctx_.trame + e.quand + static_cast<std::uint64_t>(alignement_.total() - alignement_.tours * TOUR - (decale_ ? TOUR : 0)), e.rang == 0, e.valeur);
        else if (e.sorte == Sorte::Arret && e.tranche == PourLaDS::TOUT)
            for (const int t : LES_PISTES) m.tranches[t]->recevoir(e);
        // Une note que le séquenceur a décidée, ou un clavier jouée, avant que sa piste devienne un kit : elle y ferait
        // sonner le fût qui porte ce numéro. (Une frappe pour un instrument, il l'ignore de lui-même.)
        else if (e.tranche < TRANCHES && !(e.sorte == Sorte::NoteJouee && m.tranches[e.tranche]->est_un_kit())) m.tranches[e.tranche]->recevoir(e);
    }
    if (file.perdus > 0) perdus_.fetch_add(file.perdus, std::memory_order_relaxed);

    // Muet et écoute seule, comme sur la DS : dès qu'une piste est écoutée seule, seules celles-là
    // s'entendent, même coupées. Une piste coupée qu'une scène a rétablie s'entend ; une piste que la
    // scène ne joue pas ne lance plus rien, et ce qui y sonne finit.
    const std::uint32_t jouent = entendu.jouent;
    bool une_seule = false, une_des_cinq = false;
    for (const int t : LES_PISTES) {
        const bool seule = m.tranches[t]->table().cible(p_solo_) >= 0.5;
        une_seule = une_seule || seule;
        une_des_cinq = une_des_cinq || (seule && t < PISTES_DE_LA_DS);
    }
    for (const int t : LES_PISTES) {
        const Table& table = m.tranches[t]->table();
        const int cible = cible_de_piste(t);
        entendues_[t] = une_seule ? table.cible(p_solo_) >= 0.5 : table.cible(p_muet_) < 0.5 || (jouent >> cible & 1) != 0;
        forcees_[t] = (entendu.forcent >> cible & 1) != 0 || (forcees_[t] && !m.tranches[t]->au_repos());
        entendues_[t] = entendues_[t] || forcees_[t];
    }
    ecouter_le_dehors(m, jouent, entendu.taisent);
    // De même entre les deux retours : dès que l'un est écouté seul, seuls ceux-là s'entendent, même coupés. Le son des
    // pistes se tait alors, et celui de la console avec lui, mais elles les alimentent toujours. Une piste écoutée seule
    // en même temps garde son son : on l'entend, avec ce retour, qu'elle est seule à alimenter. Un geste du live fait
    // entendre sa piste dans tous les cas.
    const auto coche = [&m](int t, int port) noexcept [[clang::nonblocking]] { return m.tranches[t]->table().cible(port) >= 0.5; };
    const bool un_retour_seul = coche(RETOUR_ECHO, p_solo_) || coche(RETOUR_REVERBE, p_solo_);
    const bool direct = une_seule || !un_retour_seul;
    for (const int t : LES_PISTES) directes_[t] = direct || forcees_[t];
    // La console tait elle-même ses autres pistes quand l'une des cinq premières est écoutée seule. Elle ne sait rien
    // des trois de plus : quand il n'y a qu'elles, rien de ce qu'elle joue ne s'entend, et c'est ici qu'elle se tait.
    porte_console_.viser(direct && (une_des_cinq || !une_seule));

    // Ce que l'écran regarde.
    const int sondes = sondes_voulues_.load(std::memory_order_relaxed);
    const int chaine = effets_voulus_.load(std::memory_order_relaxed);
    if (const int voulue = mesuree_voulue_.load(std::memory_order_relaxed); voulue != mesuree_) {
        mesuree_ = voulue;
        etages_ = {};
    }
    for (int t = 0; t < TRANCHES; t++) {
        m.tranches[t]->mesurer(t == mesuree_ ? &etages_ : nullptr);
        m.tranches[t]->regarder(t == sondes ? &prise_sondes_ : nullptr);
        m.tranches[t]->regarder_les_effets(t == chaine ? &prise_effets_ : nullptr);
        if (t == chaine) retard_effets_.store(m.tranches[t]->chaine().retard(), std::memory_order_relaxed);
    }

    // Les huit pistes, réparties entre les fils s'il y a une équipe. Aucune ne lit ce qu'une autre calcule. Une piste
    // au repos ne coûte presque rien : on ne réveille un fil que pour celles qui ont du travail, la première
    // restant au fil du son (S41 : à l'arrêt, plus aucun réveil ; une piste seule, aucun non plus).
    int au_travail = 0;
    for (const int t : LES_PISTES) au_travail += m.tranches[t]->au_repos() ? 0 : 1;
    equipe_->faire(rendre_piste, this, PISTES, std::max(0, au_travail - 1));

    // Les retours : ce que les pistes leur envoient. Puis le général : les pistes, les retours, et ce
    // qui entre du dehors (la console DS).
    for (int r = RETOUR_ECHO; r <= RETOUR_REVERBE; r++) {
        Tranche& retour = *m.tranches[r];
        for (int cote = 0; cote < 2; cote++) {
            double* s = retour.sortie(cote);
            std::fill_n(s, TOUR, 0.0);
            for (const int t : LES_PISTES) {
                const double* e = r == RETOUR_ECHO ? m.tranches[t]->envoi_echo(cote) : m.tranches[t]->envoi_reverbe(cote);
                for (int i = 0; i < TOUR; i++) s[i] += e[i];
            }
        }
        rendre_une(r, true, un_retour_seul ? coche(r, p_solo_) : !coche(r, p_muet_));
    }
    Tranche& general = *m.tranches[GENERAL];
    double* vers_general[2] = {general.sortie(0), general.sortie(1)};
    for (int cote = 0; cote < 2; cote++) {
        const double* entree = cote == 0 ? entree_g : entree_d;
        if (entree != nullptr) std::memcpy(vers_general[cote], entree, TOUR * sizeof(double));
        else std::fill_n(vers_general[cote], TOUR, 0.0);
    }
    attente_console_.passer(vers_general, TOUR);
    porte_console_.passer(vers_general[0], vers_general[1], TOUR);
    if (mesures_dans_ >= 0 && (mesures_dans_ -= TOUR) < 0 && general.maitre() != nullptr) general.maitre()->recommencer();
    // Ce qui arrive ici a été décidé il y a tout ce temps, moins les tours que le morceau a déjà attendus.
    const int avant = alignement_.avant_general() - alignement_.tours * TOUR;
    live::Live* vises = vises_la_.load(std::memory_order_acquire);
    if (vises != nullptr) vises->tour(avant);
    // Les pistes, puis les retours : une piste de plus sonne au bit près comme l'une des quatre premières. Entre les deux, ce
    // que des gestes font de celles qu'ils visent, qui n'y vont plus droit.
    const std::uint8_t visees = vises != nullptr ? vises->prises() : 0;
    for (int cote = 0; cote < 2; cote++) {
        double* s = vers_general[cote];
        for (const int t : LES_PISTES) {
            if ((visees >> rang_de_piste(t) & 1) != 0) continue;
            const double* e = m.tranches[t]->sortie(cote);
            for (int i = 0; i < TOUR; i++) s[i] += e[i];
        }
    }
    if (vises != nullptr) passer_par_les_gestes(*vises, vers_general);
    if (filet_)
        for (const int t : LES_PISTES) filet_->une_piste(rang_de_piste(t), m.tranches[t]->sortie(0), m.tranches[t]->sortie(1));
    for (int cote = 0; cote < 2; cote++) {
        double* s = vers_general[cote];
        for (const int t : {RETOUR_ECHO, RETOUR_REVERBE}) {
            const double* e = m.tranches[t]->sortie(cote);
            for (int i = 0; i < TOUR; i++) s[i] += e[i];
        }
    }
    const int effets = general.chaine().retard(), apres = avant + effets;
    if (live_) live_->tour(apres);
    if (filet_) filet_->a_l_entree(vers_general[0], vers_general[1], effets);
    // Coupé, il coupe tout. L'écouter seul ne voudrait rien dire : tout y passe déjà.
    rendre_une(GENERAL, true, !coche(GENERAL, p_muet_));
    if (filet_) filet_->ecrire(ctx_.lecture, ctx_.noires - apres * ctx_.tempo / (60 * ctx_.frequence), ctx_.tempo, general.fader().gain(), live_->sonne());
    // À la sortie, tous les retards compris, la carte exceptée.
    reperes_.tour(ctx_.trame, ctx_.lecture, ctx_.noires - (alignement_.total() - alignement_.tours * TOUR) * ctx_.tempo / (60 * ctx_.frequence), ctx_.tempo);

    // Un autre projet attend : celui-ci s'éteint, puis lui laisse la place.
    const double* g = general.sortie(0);
    const double* d = general.sortie(1);
    for (int i = 0; i < TOUR; i++) {
        fondu_ = montage_suivant_ != nullptr ? std::max(0.0, fondu_ - pas_fondu_) : std::min(1.0, fondu_ + pas_fondu_);
        sortie_g[i] = g[i] * fondu_;
        sortie_d[i] = d[i] * fondu_;
    }
    clics_.tour(ctx_.trame, sortie_g, sortie_d);

    // Ce que les pistes écouteront les unes des autres au tour suivant.
    for (const int t : LES_PISTES)
        for (int cote = 0; cote < 2; cote++) std::memcpy(ecoutes_.pistes[t][cote], m.tranches[t]->ecoute(cote), TOUR * sizeof(double));
    for (int f = 0; f < FUTS; f++) std::memcpy(ecoutes_.futs[f], m.tranches[PISTE_BATTERIE]->ecoute_fut(f), TOUR * sizeof(double));

    if (spectres_voulus_.load(std::memory_order_relaxed))
        for (int t = 0; t < TRANCHES; t++) {
            const double* son[2] = {m.tranches[t]->sortie(0), m.tranches[t]->sortie(1)};
            prises_spectre_[static_cast<std::size_t>(t)].ecrire(ctx_.trame, son, TOUR);
        }

    ctx_.trame += TOUR;
    noter();
    trame_publiee_.store(ctx_.trame, std::memory_order_relaxed);

    if (montage_suivant_ != nullptr && fondu_ <= 0) changer_de_projet();
}

// Les pistes visées, un tour : ce que les gestes en font s'ajoute à ce qui va au général.
void Atelier::passer_par_les_gestes(live::Live& vises, double* const* vers) noexcept [[clang::nonblocking]] {
    double fait[2][TOUR] = {};
    Contexte c = ctx_;
    for (int a = 0; a < TOUR; a += LOT_MAX) {
        live::Live::Cotes pistes[PISTES];
        for (const int t : LES_PISTES) pistes[rang_de_piste(t)] = {montage_->tranches[t]->sortie(0) + a, montage_->tranches[t]->sortie(1) + a};
        Lot lot;
        c.trame = ctx_.trame + static_cast<std::uint64_t>(a);
        c.noires = ctx_.noires + (ctx_.lecture ? a * ctx_.tempo / (60 * ctx_.frequence) : 0);
        lot.ctx = &c;
        lot.debut = a;
        lot.n = LOT_MAX;
        lot.tranche = GENERAL;
        vises.traiter_les_pistes(lot, pistes, fait[0] + a, fait[1] + a);
    }
    if (!vises.sonne()) return;         // il n'a fait qu'écouter
    // Le garde-fou (noyau/garde.h) : ce qui n'est pas du son n'entre pas dans le général.
    if (!garde::est_du_son(fait[0], TOUR) || !garde::est_du_son(fait[1], TOUR)) {
        vises.assainir();
        pannes_[GENERAL].fetch_or(garde::BOUT, std::memory_order_relaxed);
        ecartes_.fetch_add(1, std::memory_order_relaxed);
        return;
    }
    for (int cote = 0; cote < 2; cote++)
        for (int i = 0; i < TOUR; i++) vers[cote][i] += fait[cote][i];
}

void Atelier::noter() noexcept [[clang::nonblocking]] {
    Montage& m = *montage_;
    bool repos = true;
    mixage::Maitre* maitre = m.tranches[GENERAL]->maitre();
    for (int t = 0; t < TRANCHES; t++) {
        mixage::Niveaux n = m.tranches[t]->fader().relever();
        // Le général : ce qui sort, le limiteur compris.
        if (t == GENERAL && maitre != nullptr) n = maitre->relever();
        for (int e = 0; e < EMPLACEMENTS; e++) {
            float& baisse = releve_.baisses[static_cast<std::size_t>(t)][static_cast<std::size_t>(e)];
            baisse = std::max(baisse, static_cast<float>(m.tranches[t]->baisse(e)));
        }
        mixage::Niveaux& somme = releve_.tranches[static_cast<std::size_t>(t)];
        for (int cote = 0; cote < 2; cote++) {
            somme.crete[cote] = std::max(somme.crete[cote], n.crete[cote]);
            somme.energie[cote] += n.energie[cote];
        }
        somme.trames += n.trames;
        repos = repos && m.tranches[t]->au_repos();
        if (const std::uint8_t pannes = m.tranches[t]->prendre_pannes(); pannes != 0) {
            pannes_[static_cast<std::size_t>(t)].fetch_or(pannes, std::memory_order_relaxed);
            ecartes_.fetch_add(m.tranches[t]->prendre_ecartes(), std::memory_order_relaxed);
        }
        // Un sample remplacé, que sa dernière frappe vient de finir de lire.
        if (const batterie::EchantillonTenu* e = m.tranches[t]->echantillon_rendu(); e != nullptr)
            jeter({Dechet::Quoi::echantillon, const_cast<batterie::EchantillonTenu*>(e)});
        if (m.tranches[t]->perdus() > 0) perdus_.fetch_add(m.tranches[t]->prendre_perdus(), std::memory_order_relaxed);
    }
    for (int f = 0; f < FUTS; f++) {
        const double* v = m.tranches[PISTE_BATTERIE]->ecoute_fut(f);
        double crete = releve_.futs[static_cast<std::size_t>(f)];
        for (int i = 0; i < TOUR; i++) crete = std::max(crete, std::fabs(v[i]));
        releve_.futs[static_cast<std::size_t>(f)] = crete;
    }
    for (const int t : LES_PISTES) {
        if (t == PISTE_BATTERIE || !m.tranches[t]->est_un_kit()) continue;
        releve_.kits = static_cast<std::uint16_t>(releve_.kits | 1u << t);
        for (int f = 0; f < FUTS; f++) {
            const double* v = m.tranches[t]->ecoute_fut(f);
            float& crete = releve_.futs_des_kits[static_cast<std::size_t>(t)][static_cast<std::size_t>(f)];
            for (int i = 0; i < TOUR; i++) crete = std::max(crete, static_cast<float>(std::fabs(v[i])));
        }
    }
    releve_.console = porte_console_.ouverte();
    const live::Live* vises = vises_la_.load(std::memory_order_acquire);
    repos_ = repos && premier_differe_ == nb_differes_ && (vises == nullptr || vises->au_repos());
    releve_.repos = releve_.repos && repos_;
    if (maitre != nullptr) {
        releve_.baisse_limiteur = std::max(releve_.baisse_limiteur, maitre->reduction_db());
        mixage::DixiemeK d;
        if (maitre->relever_dixieme(d)) dixiemes_.pousser(d);
        // Une lecture commence au milieu d'un relevé : ce qui l'a précédée n'est pas à elle.
        if (releve_.lecture != maitre->lecture()) releve_.vraie_crete = 0;
        releve_.lecture = maitre->lecture();
        releve_.vraie_crete = std::max(releve_.vraie_crete, maitre->relever_crete());
        releve_.commun += maitre->relever_commun();
    }
    if (++tours_releve_ < TOURS_PAR_RELEVE) return;
    tours_releve_ = 0;
    releve_.trame = ctx_.trame;
    for (const int t : LES_PISTES) {
        const Instrument* i = m.tranches[t]->instrument();
        releve_.voix[static_cast<std::size_t>(t)] = static_cast<std::uint8_t>(i != nullptr ? i->voix() : 0);
    }
    releve_.voix_total = static_cast<std::uint8_t>(reserve_.prises(-1));
    const int regardee = sondes_voulues_.load(std::memory_order_relaxed);
    releve_.regardee = regardee >= 0 && regardee < TRANCHES ? regardee : -1;
    if (releve_.regardee >= 0) {
        const Tranche& t = *m.tranches[regardee];
        if (est_piste(regardee)) releve_.modulations = t.modulations();
        releve_.retard_effets = regardee != GENERAL ? t.retard() : 0;
    }
    if (mesuree_ >= 0) {
        releve_.mesuree = mesuree_;
        releve_.etages = etages_;
        releve_.enveloppes = m.tranches[mesuree_]->enveloppes();
        etages_ = {};
    }
    // Personne ne lit : ce relevé se perd plutôt que d'attendre.
    releves_.pousser(releve_);
    const std::uint32_t lecture = releve_.lecture;
    releve_ = Releve();
    releve_.lecture = lecture;
}

void Atelier::rendre(double* gauche, double* droite, std::size_t n) noexcept [[clang::nonblocking]] {
    for (std::size_t faites = 0; faites < n;) {
        if (nb_sortie_ == 0) {
            tour(nullptr, nullptr, sortie_[0], sortie_[1]);
            nb_sortie_ = TOUR;
        }
        // Ce qui reste du dernier tour est à la fin de ses 64 trames.
        const std::size_t k = std::min(n - faites, static_cast<std::size_t>(nb_sortie_));
        std::memcpy(gauche + faites, sortie_[0] + (TOUR - nb_sortie_), k * sizeof(double));
        std::memcpy(droite + faites, sortie_[1] + (TOUR - nb_sortie_), k * sizeof(double));
        nb_sortie_ -= static_cast<int>(k);
        faites += k;
    }
}

void Atelier::ajouter(double* entrelace, std::size_t n) noexcept [[clang::nonblocking]] {
    std::size_t i = 0;
    // Un bloc qui ne tombe pas sur un tour : désormais le son sort un tour après être entré.
    if (!decale_ && n % TOUR != 0) {
        decale_ = true;
        nb_entree_ = 0;
        std::memset(sortie_, 0, sizeof sortie_);
    }
    // Tant que tout tombe juste, un tour se calcule sur place : aucun retard de plus.
    while (!decale_ && n - i >= TOUR) {
        double g[TOUR], d[TOUR];
        for (int k = 0; k < TOUR; k++) {
            g[k] = entrelace[2 * (i + static_cast<std::size_t>(k))];
            d[k] = entrelace[2 * (i + static_cast<std::size_t>(k)) + 1];
        }
        tour(g, d, sortie_[0], sortie_[1]);
        for (int k = 0; k < TOUR; k++) {
            entrelace[2 * (i + static_cast<std::size_t>(k))] = sortie_[0][k];
            entrelace[2 * (i + static_cast<std::size_t>(k)) + 1] = sortie_[1][k];
        }
        i += TOUR;
    }
    // Sinon ce qui entre s'accumule ; quand il y a un tour, il se calcule, et sort trame à trame.
    for (; i < n; i++) {
        const double g = sortie_[0][nb_entree_], d = sortie_[1][nb_entree_];
        entree_[0][nb_entree_] = entrelace[2 * i];
        entree_[1][nb_entree_] = entrelace[2 * i + 1];
        entrelace[2 * i] = g;
        entrelace[2 * i + 1] = d;
        if (++nb_entree_ == TOUR) {
            tour(entree_[0], entree_[1], sortie_[0], sortie_[1]);
            nb_entree_ = 0;
        }
    }
}

}  // namespace atelier
