// TakoTakt Atelier : le moteur Atelier (voir atelier.h).
#include "noyau/atelier.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <utility>

namespace atelier {

namespace {

constexpr double FONDU_PROJET_S = 0.003;
constexpr int TOURS_PAR_RELEVE = 8;         // un relevé toutes les 512 trames : 10,7 ms à 48 kHz
constexpr std::uint8_t TRANCHE_MORCEAU = reg::tranche::morceau;

bool est_note(Sorte s) noexcept { return s == Sorte::NoteJouee || s == Sorte::NoteRelachee || s == Sorte::Frappe; }

}  // namespace

Atelier::Atelier(const OptionsAtelier& options)
    : p_muet_(ports::piste(reg::id::tranche_muet)), p_solo_(ports::piste(reg::id::tranche_solo)), p_cote_(ports::piste(reg::id::piste_cote)) {
    ctx_.regler(options.frequence);
    ctx_.graine = options.graine;
    ctx_.tempo = reg::trouver(reg::id::morceau_tempo)->defaut;
    pas_fondu_ = 1.0 / (FONDU_PROJET_S * ctx_.frequence);
    equipe_ = std::make_unique<Equipe>(options.fils);
    reserve_.preparer(ctx_);
    montage_ = monter();
}

Atelier::~Atelier() {
    equipe_.reset();
    Commande c;
    while (commandes_.tirer(c)) {
        if (c.quoi == Commande::Quoi::effet) delete static_cast<Effet*>(c.objet);
        else if (c.quoi == Commande::Quoi::plan) delete static_cast<PlanGrille*>(c.objet);
        else if (c.quoi == Commande::Quoi::montage) delete static_cast<Montage*>(c.objet);
        else if (c.quoi == Commande::Quoi::dessin) delete static_cast<Dessin*>(c.objet);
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
        if (t < PISTE_BATTERIE) instrument = std::make_unique<voix::Synthe>(reserve_, t);
        else if (t == PISTE_BATTERIE) instrument = fabrique::batterie();
        m->tranches[t] = std::make_unique<Tranche>(t, ctx_, std::move(instrument));
    }
    return m;
}

void Atelier::frequence(double f) {
    if (f == ctx_.frequence) return;
    ctx_.regler(f);
    pas_fondu_ = 1.0 / (FONDU_PROJET_S * f);
    reserve_.preparer(ctx_);
    for (Montage* m : {montage_, montage_suivant_, chantier_})
        if (m != nullptr)
            for (auto& t : m->tranches) t->preparer(ctx_);
    ecoutes_ = Ecoutes();
    nb_entree_ = nb_sortie_ = 0;
    decale_ = false;
}

int Atelier::retard() const noexcept { return Descente(ctx_.frequence, ctx_.facteur, 1).retard(); }

std::uint8_t Atelier::sorte(std::uint8_t tranche, std::uint8_t emplacement) const noexcept {
    const Miroir& m = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    return tranche < TRANCHES && emplacement < EMPLACEMENTS ? m.sortes[tranche][emplacement] : 0;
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
    if (id == reg::id::piste_cote) miroir.cote_ds[tranche] = c.valeur < 0.5;
    return ordonner(c);
}

Atelier::Suite Atelier::poser_effet(std::uint8_t tranche, std::uint8_t emplacement, std::uint8_t sorte) {
    if (tranche >= TRANCHES || emplacement >= EMPLACEMENTS) return Suite::hors_portee;
    std::unique_ptr<Effet> effet;
    if (sorte != 0) {
        effet = fabrique::effet(sorte);
        if (!effet) return Suite::inconnu;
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

Atelier::Suite Atelier::poser_fil(std::uint8_t tranche, std::uint16_t place, std::uint8_t source, std::uint16_t cible_rang, std::uint16_t cible_id) {
    if (tranche >= PISTES || place >= FILS) return Suite::hors_portee;
    Miroir& miroir = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    miroir.fils[tranche][place] = {source, cible_rang, cible_id};
    replanifier(tranche);
    return Suite::fait;
}

// Les fils ou les effets d'une piste ont changé : son plan de modulation est refait ici, et part au
// fil du son, qui rend l'ancien.
void Atelier::replanifier(std::uint8_t tranche) {
    if (tranche >= PISTES) return;
    const Miroir& miroir = chantier_ != nullptr ? miroir_chantier_ : miroir_;
    PlanGrille* plan = compiler_grille(miroir.fils[tranche], tranche, miroir.sortes[tranche]);
    Commande c;
    c.quoi = Commande::Quoi::plan;
    c.tranche = tranche;
    c.objet = plan;
    if (ordonner(c) != Suite::fait) delete plan;
}

Atelier::Suite Atelier::molette(std::uint8_t tranche, std::uint8_t quoi, double valeur) {
    if (tranche >= PISTES || quoi > reg::molette::toucher) return Suite::hors_portee;
    Commande c;
    c.quoi = Commande::Quoi::molette;
    c.tranche = tranche;
    c.a = quoi;
    c.valeur = std::clamp(valeur, quoi == reg::molette::hauteur ? -1.0 : 0.0, 1.0);
    return ordonner(c);
}

Atelier::Suite Atelier::dessiner(std::uint8_t tranche, std::uint8_t lfo, const Dessin::Point* points, int nombre) {
    if (tranche >= PISTES || lfo >= DESSINS || nombre < 0 || nombre > Dessin::POINTS_MAX) return Suite::hors_portee;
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

Atelier::Suite Atelier::jouer(const Evenement& e) {
    if (e.tranche >= PISTES) return Suite::hors_portee;
    // Une note pour un projet en construction n'a pas de sens : elle va à celui qui joue.
    Commande c;
    c.quoi = Commande::Quoi::evenement;
    c.evenement = e;
    c.evenement.quand = 0;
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
    }
}

void Atelier::ramasser() {
    Dechet d;
    while (poubelle_.tirer(d)) liberer(d);
}

void Atelier::a_l_arret() {
    do {
        servir();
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
            if (r != nullptr) t.table().poser(ports::de(*r, c.rang), c.valeur, a_cote);
            break;
        }
        case Commande::Quoi::fil: {
            ReglagesFil& f = t.fil(c.rang);
            switch (c.id) {
                case reg::id::fil_quantite: f.quantite = c.valeur; break;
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
            t.table().sorte(c.a, c.b);
            effets::Emplacement& e = t.chaine().emplacement(c.a);
            e.poser(static_cast<Effet*>(c.objet), c.b);
            while (Effet* f = e.retire()) rendre(Dechet::Quoi::effet, f);
            break;
        }
        case Commande::Quoi::deplacer:
            if (a_cote) {
                // Rien ne sonne : l'échange se fait d'un coup.
                t.chaine().echanger(c.a, c.b);
                t.table().deplacer(c.a, c.b);
            } else {
                t.chaine().deplacer(c.a, c.b);
            }
            break;
        case Commande::Quoi::plan: rendre(Dechet::Quoi::plan, const_cast<PlanGrille*>(t.brancher(static_cast<const PlanGrille*>(c.objet)))); break;
        case Commande::Quoi::molette: t.molette(c.a, c.valeur); break;
        case Commande::Quoi::dessin:
            rendre(Dechet::Quoi::dessin, const_cast<Dessin*>(t.dessiner(c.a, static_cast<const Dessin*>(c.objet))));
            break;
        default: break;
    }
}

void Atelier::jeter(const Dechet& d) noexcept [[clang::nonblocking]] {
    // Une poubelle pleine : personne ne ramasse. L'objet est perdu plutôt que libéré dans le fil du son.
    if (d.objet != nullptr && !poubelle_.pousser(d)) perdus_.fetch_add(1, std::memory_order_relaxed);
}

void Atelier::servir() noexcept [[clang::nonblocking]] {
    Commande c;
    // Un projet attend de prendre la place : les ordres qui le suivent sont pour lui, ils attendent aussi.
    while (montage_suivant_ == nullptr && commandes_.tirer(c)) {
        Dechet rendus[DECHETS_MAX];
        int nb = 0;
        appliquer(*montage_, c, false, rendus, nb);
        for (int i = 0; i < nb; i++) jeter(rendus[i]);
    }
}

void Atelier::changer_de_projet() noexcept [[clang::nonblocking]] {
    reserve_.tout_liberer();
    jeter({Dechet::Quoi::montage, montage_});
    montage_ = montage_suivant_;
    montage_suivant_ = nullptr;
    std::memset(&ecoutes_, 0, sizeof ecoutes_);
    for (bool& ds : cote_ds_) ds = false;
}

void Atelier::a_la_ds(std::uint32_t quand, const Evenement& e) noexcept [[clang::nonblocking]] {
    if (!vers_la_ds_.pousser({ctx_.trame + quand, meneur_ != nullptr ? meneur_->projet() : 0, e})) perdus_.fetch_add(1, std::memory_order_relaxed);
}

void Atelier::rendre_piste(void* moi, int rang) noexcept [[clang::nonblocking]] {
    auto* a = static_cast<Atelier*>(moi);
    a->montage_->tranches[rang]->rendre(a->ctx_, &a->ecoutes_, a->entendues_[rang]);
}

void Atelier::tour(const double* entree_g, const double* entree_d, double* sortie_g, double* sortie_d) noexcept [[clang::nonblocking]] {
    const SansDenormaux sans(!ctx_.denormaux_gardes);
    if (meneur_ != nullptr) meneur_->voir_les_ordres();
    servir();
    if (meneur_ != nullptr && montage_suivant_ == nullptr) meneur_->faire_les_ordres();
    Montage& m = *montage_;
    reserve_.ramasser();
    ctx_.tempo = m.tempo;

    // Les événements du tour : ceux du clavier d'abord (au début du tour), puis ceux du séquenceur.
    FileEvenements file{evenements_, EVENEMENTS_MAX, 0, 0};
    for (int i = 0; i < nb_clavier_; i++) file.ajouter(du_clavier_[i]);
    nb_clavier_ = 0;
    const std::uint32_t du_clavier = file.nombre;
    if (meneur_ != nullptr) meneur_->tour(ctx_, file);

    // Le côté de chaque piste. Quand elle en change, le côté qu'elle quitte relâche ses notes : elles
    // finissent d'elles-mêmes.
    for (int t = 0; t < PISTES; t++) {
        const bool ds = m.tranches[t]->table().cible(p_cote_) < 0.5;
        if (ds && !cote_ds_[t]) {
            Evenement arret;
            arret.sorte = Sorte::Arret;
            arret.tranche = static_cast<std::uint8_t>(t);
            m.tranches[t]->recevoir(arret);
        } else if (!ds && cote_ds_[t]) {
            Evenement arret;
            arret.tranche = static_cast<std::uint8_t>(t);
            a_la_ds(0, arret);
        }
        cote_ds_[t] = ds;
    }
    for (std::uint32_t i = 0; i < file.nombre; i++) {
        const Evenement& e = evenements_[i];
        if (e.sorte == Sorte::Arret) {
            for (int t = 0; t < PISTES; t++) m.tranches[t]->recevoir(e);
            // Celui du clavier va à la console par son propre chemin, tout de suite.
            Evenement tout = e;
            tout.tranche = PourLaDS::TOUT;
            if (i >= du_clavier) a_la_ds(e.quand, tout);
        } else if (e.sorte == Sorte::Scene) {
            a_la_ds(e.quand, e);
        } else if (e.tranche < PISTES && cote_ds_[e.tranche] && est_note(e.sorte)) {
            a_la_ds(e.quand, e);
        } else if (e.tranche < TRANCHES) {
            m.tranches[e.tranche]->recevoir(e);
        }
    }
    if (file.perdus > 0) perdus_.fetch_add(file.perdus, std::memory_order_relaxed);

    // Muet et écoute seule, comme sur la DS : dès qu'une piste est écoutée seule, seules celles-là
    // s'entendent, même coupées. Une piste coupée qu'une scène a rétablie s'entend ; une piste que la
    // scène ne joue pas ne lance plus rien, et ce qui y sonne finit.
    const std::uint32_t jouent = meneur_ != nullptr ? meneur_->jouent() : 0;
    bool une_seule = false;
    for (int t = 0; t < PISTES; t++) une_seule = une_seule || m.tranches[t]->table().cible(p_solo_) >= 0.5;
    for (int t = 0; t < PISTES; t++) {
        const Table& table = m.tranches[t]->table();
        entendues_[t] = une_seule ? table.cible(p_solo_) >= 0.5 : table.cible(p_muet_) < 0.5 || (jouent >> t & 1) != 0;
    }

    // Les cinq pistes, chacune dans son fil s'il y a une équipe. Aucune ne lit ce qu'une autre calcule.
    equipe_->faire(rendre_piste, this, PISTES);

    // Les retours : ce que les pistes leur envoient. Puis le général : les pistes, les retours, et ce
    // qui entre du dehors (la console DS).
    for (int r = RETOUR_ECHO; r <= RETOUR_REVERBE; r++) {
        Tranche& retour = *m.tranches[r];
        for (int cote = 0; cote < 2; cote++) {
            double* s = retour.sortie(cote);
            std::fill_n(s, TOUR, 0.0);
            for (int t = 0; t < PISTES; t++) {
                const double* e = r == RETOUR_ECHO ? m.tranches[t]->envoi_echo(cote) : m.tranches[t]->envoi_reverbe(cote);
                for (int i = 0; i < TOUR; i++) s[i] += e[i];
            }
        }
        retour.rendre(ctx_, &ecoutes_, true);
    }
    Tranche& general = *m.tranches[GENERAL];
    for (int cote = 0; cote < 2; cote++) {
        double* s = general.sortie(cote);
        const double* entree = cote == 0 ? entree_g : entree_d;
        if (entree != nullptr) std::memcpy(s, entree, TOUR * sizeof(double));
        else std::fill_n(s, TOUR, 0.0);
        for (int t = 0; t < GENERAL; t++) {
            const double* e = m.tranches[t]->sortie(cote);
            for (int i = 0; i < TOUR; i++) s[i] += e[i];
        }
    }
    general.rendre(ctx_, &ecoutes_, true);

    // Un autre projet attend : celui-ci s'éteint, puis lui laisse la place.
    const double* g = general.sortie(0);
    const double* d = general.sortie(1);
    for (int i = 0; i < TOUR; i++) {
        fondu_ = montage_suivant_ != nullptr ? std::max(0.0, fondu_ - pas_fondu_) : std::min(1.0, fondu_ + pas_fondu_);
        sortie_g[i] = g[i] * fondu_;
        sortie_d[i] = d[i] * fondu_;
    }

    // Ce que les pistes écouteront les unes des autres au tour suivant.
    for (int t = 0; t < PISTES; t++)
        for (int cote = 0; cote < 2; cote++) std::memcpy(ecoutes_.pistes[t][cote], m.tranches[t]->ecoute(cote), TOUR * sizeof(double));
    for (int f = 0; f < FUTS; f++) std::memcpy(ecoutes_.futs[f], m.tranches[PISTE_BATTERIE]->ecoute_fut(f), TOUR * sizeof(double));

    ctx_.trame += TOUR;
    noter();
    trame_publiee_.store(ctx_.trame, std::memory_order_relaxed);

    if (montage_suivant_ != nullptr && fondu_ <= 0) changer_de_projet();
}

void Atelier::noter() noexcept [[clang::nonblocking]] {
    Montage& m = *montage_;
    bool repos = true;
    for (int t = 0; t < TRANCHES; t++) {
        const mixage::Niveaux n = m.tranches[t]->fader().relever();
        mixage::Niveaux& somme = releve_.tranches[static_cast<std::size_t>(t)];
        for (int cote = 0; cote < 2; cote++) {
            somme.crete[cote] = std::max(somme.crete[cote], n.crete[cote]);
            somme.energie[cote] += n.energie[cote];
        }
        somme.trames += n.trames;
        repos = repos && m.tranches[t]->au_repos();
        if (m.tranches[t]->perdus() > 0) perdus_.fetch_add(m.tranches[t]->prendre_perdus(), std::memory_order_relaxed);
    }
    for (int f = 0; f < FUTS; f++) {
        const double* v = m.tranches[PISTE_BATTERIE]->ecoute_fut(f);
        double crete = releve_.futs[static_cast<std::size_t>(f)];
        for (int i = 0; i < TOUR; i++) crete = std::max(crete, std::fabs(v[i]));
        releve_.futs[static_cast<std::size_t>(f)] = crete;
    }
    releve_.repos = releve_.repos && repos;
    if (++tours_releve_ < TOURS_PAR_RELEVE) return;
    tours_releve_ = 0;
    releve_.trame = ctx_.trame;
    for (int t = 0; t < PISTES; t++) {
        const Instrument* i = m.tranches[t]->instrument();
        releve_.voix[static_cast<std::size_t>(t)] = static_cast<std::uint8_t>(i != nullptr ? i->voix() : 0);
    }
    releve_.voix_total = static_cast<std::uint8_t>(reserve_.prises(-1));
    // Personne ne lit : ce relevé se perd plutôt que d'attendre.
    releves_.pousser(releve_);
    releve_ = Releve();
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
