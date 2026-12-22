// TakoTakt Atelier : une tranche (voir tranche.h).
#include "noyau/tranche.h"

#include <algorithm>
#include <cstring>

#include "noyau/outils.h"

namespace atelier {

namespace {

// Après la fin de l'entrée, la chaîne tourne encore ce temps : ses échos et ses réverbes s'éteignent.
// (S19 le remplacera par ce que chaque effet annonce.)
constexpr double QUEUE_S = 30;

}  // namespace

Tranche::Tranche(int rang, const Contexte& ctx, std::unique_ptr<Instrument> instrument)
    : rang_(rang), table_(ctx.frequence), instrument_(std::move(instrument)) {
    menes_.assign(static_cast<std::size_t>(PlanGrille::CIBLES_MAX) * LOT_MAX, 0.0);
    bus_.assign(static_cast<std::size_t>(SOURCES) * LOT_MAX, 0.0);
    p_macros_ = ports::macro(0);
    pas_molette_ = 1.0 / (0.005 * ctx.frequence);
    for (std::uint8_t k = 0; k < SOURCES; k++) {
        bus_vu_[k] = &bus_[static_cast<std::size_t>(k) * LOT_MAX];
        if (rang < PISTES && fabrique::niveau_de(k) == fabrique::Niveau::piste) sources_[k] = fabrique::source(k);
        if (sources_[k]) sources_[k]->preparer(ctx);
        const bool lfo = (k >= reg::source::lfo1 && k <= reg::source::lfo3) || k == reg::source::lfo4;
        if (lfo && rang < PISTE_BATTERIE && !sources_[k]) lfos_[k] = fabrique::source(k);
        if (lfos_[k]) lfos_[k]->preparer(ctx);
    }
    chaine_.preparer(ctx);
    fader_.preparer(ctx);
    if (instrument_) {
        instrument_->preparer(ctx);
        instrument_->fils(nullptr, fils_);
        instrument_->reglages(table_.vue());
    }
}

void Tranche::preparer(const Contexte& ctx) {
    table_.frequence(ctx.frequence);
    pas_molette_ = 1.0 / (0.005 * ctx.frequence);
    for (auto& s : sources_)
        if (s) s->preparer(ctx);
    for (auto& s : lfos_)
        if (s) s->preparer(ctx);
    chaine_.preparer(ctx);
    fader_.preparer(ctx);
    if (instrument_) {
        instrument_->preparer(ctx);
        instrument_->fils(plan_, fils_);
        instrument_->reglages(table_.vue());
    }
    nb_evenements_ = 0;
    queue_ = 0;
}

Tranche::~Tranche() {
    // Ce qui restait posé part avec elle. (Jamais dans le fil du son : une tranche se libère ailleurs.)
    delete plan_;
    for (const Dessin* d : dessins_) delete d;
    for (int e = 0; e < EMPLACEMENTS; e++) {
        chaine_.emplacement(e).poser(nullptr, 0);
        // L'effet en place ne s'éteint que dans traiter() : ici on le reprend tel quel.
        while (Effet* f = chaine_.emplacement(e).retire()) delete f;
        delete chaine_.emplacement(e).arracher();
    }
}

void Tranche::recevoir(const Evenement& e) noexcept [[clang::nonblocking]] {
    if (nb_evenements_ >= EVENEMENTS_MAX) {
        perdus_++;
        return;
    }
    evenements_[nb_evenements_++] = e;
    if (instrument_ && (e.sorte == Sorte::NoteJouee || e.sorte == Sorte::NoteRelachee || e.sorte == Sorte::Frappe || e.sorte == Sorte::Arret))
        instrument_->evenement(e);
}

const PlanGrille* Tranche::brancher(const PlanGrille* plan) noexcept [[clang::nonblocking]] {
    const PlanGrille* avant = plan_;
    if (avant != nullptr)
        for (int k = 0; k < avant->nb_piste; k++) table_.remettre(avant->piste[k].port);
    plan_ = plan;
    if (plan != nullptr)
        for (int k = 0; k < plan->nb_piste; k++) table_.detourner(plan->piste[k].port, &menes_[static_cast<std::size_t>(k) * LOT_MAX]);
    if (instrument_) instrument_->fils(plan, fils_);
    return avant;
}

const Dessin* Tranche::dessiner(int lfo, const Dessin* dessin) noexcept [[clang::nonblocking]] {
    if (lfo < 0 || lfo >= DESSINS) return dessin;
    const Dessin* avant = dessins_[lfo];
    dessins_[lfo] = dessin;
    return avant;
}

void Tranche::molette(int quoi, double valeur) noexcept [[clang::nonblocking]] {
    if (quoi >= 0 && quoi < 3) molettes_visees_[quoi] = valeur;
}

// Un événement qui touche à la table : un verrou posé, puis rendu.
void Tranche::appliquer(const Evenement& e) noexcept [[clang::nonblocking]] {
    if (e.sorte != Sorte::Reglage && e.sorte != Sorte::ReglageRendu) return;
    const reg::Reglage* r = reg::trouver(e.id);
    if (r == nullptr) return;
    const int port = ports::de(*r, e.rang);
    if (port < 0) return;
    if (e.sorte == Sorte::Reglage) table_.verrouiller(port, reg::borner(*r, e.valeur));
    else table_.rendre(port);
}

int Tranche::retard() const noexcept [[clang::nonblocking]] { return (instrument_ ? instrument_->retard() : 0) + chaine_.retard(); }

bool Tranche::au_repos() const noexcept [[clang::nonblocking]] {
    return nb_evenements_ == 0 && queue_ <= 0 && (!instrument_ || instrument_->au_repos());
}

void Tranche::rendre(const Contexte& ctx, const Ecoutes* ecoutes, bool entendue) noexcept [[clang::nonblocking]] {
    const SansDenormaux sans(!ctx.denormaux_gardes);
    Contexte c = ctx;
    const double noires_par_trame = ctx.tempo / (60 * ctx.frequence);
    const bool entree = rang_ >= PISTES;       // un retour, le général : leur son est déjà dans sortie_
    int prochain = 0;
    for (int a = 0; a < TOUR;) {
        // Les événements de cet instant, puis le lot : jusqu'au prochain événement, seize trames au plus.
        bool une_note = false;
        while (prochain < nb_evenements_ && evenements_[prochain].quand <= static_cast<std::uint32_t>(a)) {
            une_note = une_note || evenements_[prochain].sorte == Sorte::NoteJouee;
            appliquer(evenements_[prochain++]);
        }
        int b = std::min(a + LOT_MAX, TOUR);
        if (prochain < nb_evenements_) b = std::min(b, static_cast<int>(std::max<std::uint32_t>(evenements_[prochain].quand, static_cast<std::uint32_t>(a) + 1)));
        const int n = b - a;
        table_.avancer(n);

        Lot lot;
        c.trame = ctx.trame + static_cast<std::uint64_t>(a);
        c.noires = ctx.noires + (ctx.lecture ? a * noires_par_trame : 0);
        lot.ctx = &c;
        lot.debut = a;
        lot.n = n;
        lot.nh = n * c.facteur;
        lot.r = table_.vue();
        lot.ecoutes = ecoutes;
        lot.bus = bus_vu_;
        lot.flexion = flexion_;
        lot.tranche = rang_;
        lot.dessins = dessins_;

        // Les sources de la piste : les molettes (lissées ici, elles ne sont pas dans la table), les macros,
        // puis celles qui se sont inscrites.
        for (int i = 0; i < n; i++) {
            for (int m = 0; m < 3; m++) {
                const double ecart = molettes_visees_[m] - molettes_[m];
                molettes_[m] += std::clamp(ecart, -pas_molette_, pas_molette_);
            }
            flexion_[i] = molettes_[reg::molette::hauteur];
            bus_[static_cast<std::size_t>(reg::source::molette) * LOT_MAX + static_cast<std::size_t>(i)] = molettes_[reg::molette::modulation];
            bus_[static_cast<std::size_t>(reg::source::toucher) * LOT_MAX + static_cast<std::size_t>(i)] = molettes_[reg::molette::toucher];
        }
        for (int m = 0; m < static_cast<int>(reg::nb::macros); m++) {
            const double* v = table_.base(p_macros_ + m);
            double* s = &bus_[static_cast<std::size_t>(reg::source::macro1 + m) * LOT_MAX];
            for (int i = 0; i < n; i++) s[i] = 0.01 * v[i];
        }
        for (std::size_t k = 0; k < SOURCES; k++)
            if (sources_[k]) sources_[k]->rendre(lot, &bus_[k * LOT_MAX]);

        double* g = sortie_[0] + a;
        double* d = sortie_[1] + a;
        bool son = true;
        if (!entree) {
            std::fill_n(echo_[0] + a, n, 0.0);
            std::fill_n(echo_[1] + a, n, 0.0);
            std::fill_n(reverbe_[0] + a, n, 0.0);
            std::fill_n(reverbe_[1] + a, n, 0.0);
            son = instrument_ && !instrument_->au_repos();
            const SortieInstrument s{g, d, {echo_[0] + a, echo_[1] + a}, {reverbe_[0] + a, reverbe_[1] + a}};
            if (son) {
                instrument_->rendre(lot, s);
                if (rang_ == PISTE_BATTERIE)
                    for (int f = 0; f < FUTS; f++) {
                        const double* v = instrument_->fut(f);
                        if (v != nullptr) std::memcpy(futs_[f] + a, v, static_cast<std::size_t>(n) * sizeof(double));
                        else std::fill_n(futs_[f] + a, n, 0.0);
                    }
            } else {
                if (rang_ == PISTE_BATTERIE)
                    for (int f = 0; f < FUTS; f++) std::fill_n(futs_[f] + a, n, 0.0);
                std::fill_n(g, n, 0.0);
                std::fill_n(d, n, 0.0);
            }
        }

        // Les réglages de la piste menés par la grille : avec les sources de la piste, et celles de la
        // dernière voix de l'instrument.
        if (plan_ != nullptr && plan_->nb_piste > 0) {
            const double* const* de_voix = instrument_ ? instrument_->sources() : nullptr;
            // Une autre voix mène la piste (ou plus aucune) : ses sources sautent, les fils le rattrapent.
            if (une_note || de_voix != de_voix_) {
                DebutNote autre;
                autre.reprise = true;
                etats_.attaquer(autre);
                de_voix_ = de_voix;
            }
            for (std::uint8_t k = 0; k < SOURCES; k++) {
                const bool de_piste = sources_[k] || k >= reg::source::macro1 || k == reg::source::molette || k == reg::source::toucher;
                sources_vues_[k] = de_piste ? bus_vu_[k] : (de_voix != nullptr ? de_voix[k] : nullptr);
                if (sources_vues_[k] == nullptr && lfos_[k] && (plan_->sources >> k & 1) != 0) {
                    lfos_[k]->rendre(lot, &bus_[static_cast<std::size_t>(k) * LOT_MAX]);
                    sources_vues_[k] = bus_vu_[k];
                }
            }
            for (int k = 0; k < plan_->nb_piste; k++)
                modulation::mener(*plan_, plan_->piste[k], fils_, sources_vues_, table_.base(plan_->piste[k].port), lot, etats_,
                                  &menes_[static_cast<std::size_t>(k) * LOT_MAX]);
            etats_.fini();
        }

        // La note que suivent les effets de la piste : la hauteur de la dernière voix de l'instrument. Quand
        // elle se tait, la dernière valeur reste : la queue d'un effet ne change pas de note. Avant la
        // première note, et pour la batterie, les retours et le général : pas de hauteur.
        if (const double* h = son && instrument_ ? instrument_->hauteur() : nullptr) {
            std::memcpy(hauteur_, h, static_cast<std::size_t>(n) * sizeof(double));
            hauteur_tenue_ = h[n - 1];
            a_une_hauteur_ = true;
        } else {
            std::fill_n(hauteur_, n, hauteur_tenue_);
        }
        if (a_une_hauteur_) lot.hauteur = hauteur_;

        // La chaîne tourne tant que quelque chose y entre, et le temps que ses queues s'éteignent.
        if (son) queue_ = chaine_.vide() ? 0 : static_cast<int>(QUEUE_S * c.frequence);
        else if (queue_ > 0) queue_ -= n;
        if (son || queue_ > 0) chaine_.traiter(lot, g, d);
        std::memcpy(ecoute_[0] + a, g, static_cast<std::size_t>(n) * sizeof(double));
        std::memcpy(ecoute_[1] + a, d, static_cast<std::size_t>(n) * sizeof(double));
        // Le général n'envoie rien ; les retours n'envoient pas vers eux-mêmes (S19 en décidera).
        const mixage::Envois envois = rang_ < PISTES ? mixage::Envois{{echo_[0] + a, echo_[1] + a}, {reverbe_[0] + a, reverbe_[1] + a}} : mixage::Envois{};
        fader_.traiter(lot, entendue, g, d, envois);
        a = b;
    }
    nb_evenements_ = 0;
    // Un déplacement d'effet attendait que la chaîne se taise : la table suit.
    int de = 0, vers = 0;
    if (chaine_.a_deplacer(de, vers)) table_.deplacer(de, vers);
}

}  // namespace atelier
