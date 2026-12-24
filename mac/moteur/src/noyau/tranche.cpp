// TakoTakt Atelier : une tranche (voir tranche.h).
#include "noyau/tranche.h"

#include <algorithm>
#include <cmath>
#include <cstring>

#include "live/live.h"
#include "noyau/outils.h"

namespace atelier {

namespace {

// Sous ce niveau (−140 dB), la queue d'un effet ne s'entend plus.
constexpr double ETEINT = 1e-7;
// L'attente la plus longue d'une tranche : huit effets parmi les plus en retard. Au-delà, plus rien ne s'aligne.
constexpr int ATTENTE_MAX = 16384 - TOUR;

// Le temps de poser ou de déplacer un effet, à toute fréquence : ses fondus, l'un après l'autre.
constexpr int REVEIL = 4096;

bool plus_fort_que(double seuil, const double* g, const double* d, int n) noexcept [[clang::nonblocking]] {
    double crete = 0;
    for (int i = 0; i < n; i++) crete = std::max(crete, std::max(std::fabs(g[i]), std::fabs(d[i])));
    return crete > seuil;
}

}  // namespace

Tranche::Tranche(int rang, const Contexte& ctx, std::unique_ptr<Instrument> instrument)
    : rang_(rang), table_(ctx.frequence), instrument_(std::move(instrument)) {
    bus_.assign(static_cast<std::size_t>(SOURCES) * LOT_MAX, 0.0);
    p_macros_ = ports::macro(0);
    pas_molette_ = 1.0 / (0.005 * ctx.frequence);
    part_hauteur_ = modulation::Lisseur::part(ADOUCI_HAUTEUR_S * ctx.frequence);
    for (std::uint8_t k = 0; k < SOURCES; k++) {
        bus_vu_[k] = &bus_[static_cast<std::size_t>(k) * LOT_MAX];
        if (est_piste(rang) && fabrique::niveau_de(k) == fabrique::Niveau::piste) sources_[k] = fabrique::source(k);
        if (sources_[k]) sources_[k]->preparer(ctx);
        const bool lfo = (k >= reg::source::lfo1 && k <= reg::source::lfo3) || k == reg::source::lfo4;
        if (lfo && est_instrument(rang) && !sources_[k]) lfos_[k] = fabrique::source(k);
        if (lfos_[k]) lfos_[k]->preparer(ctx);
    }
    chaine_.preparer(ctx);
    fader_.preparer(ctx);
    bout_.preparer(ctx.frequence);
    preparer_attentes(ctx);
    if (instrument_) {
        instrument_->preparer(ctx);
        instrument_->fils(nullptr, fils_);
        instrument_->reglages(table_.vue());
    }
}

void Tranche::preparer_attentes(const Contexte& ctx) {
    if (rang_ != GENERAL) attente_.preparer(2, ATTENTE_MAX, ctx.frequence);
    if (est_piste(rang_)) attente_envois_.preparer(4, ATTENTE_MAX, ctx.frequence);
    if (rang_ == PISTE_BATTERIE) attente_instrument_.preparer(4, ATTENTE_MAX, ctx.frequence);
    calme_ = 2 * ATTENTE_MAX;
}

void Tranche::preparer(const Contexte& ctx) {
    table_.frequence(ctx.frequence);
    pas_molette_ = 1.0 / (0.005 * ctx.frequence);
    part_hauteur_ = modulation::Lisseur::part(ADOUCI_HAUTEUR_S * ctx.frequence);
    for (auto& s : sources_)
        if (s) s->preparer(ctx);
    for (auto& s : lfos_)
        if (s) s->preparer(ctx);
    chaine_.preparer(ctx);
    fader_.preparer(ctx);
    bout_.preparer(ctx.frequence);
    preparer_attentes(ctx);
    if (maitre_) maitre_->preparer(ctx);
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
    plan_ = plan;
    grille_neuve_ = true;
    if (instrument_) instrument_->fils(plan, fils_);
    return avant;
}

// Les réglages que mène le plan, au premier lot après un changement : la table montre leurs valeurs menées, où chacune a
// suivi son réglage (Menes). Un fil vers un effet ne mène que lui. L'app pose un effet, ou le déplace, et le plan qui en
// tient compte est un autre ordre : entre les deux, l'ancien mènerait un réglage de l'effet d'avant, dans son unité, et
// l'effet d'après le lirait comme le sien.
void Tranche::suivre_la_grille(int n) noexcept [[clang::nonblocking]] {
    grille_neuve_ = false;
    for (int k = 0; k < menes_.nombre(); k++) table_.remettre(menes_.port(k));
    const int nb = plan_ != nullptr ? plan_->nb_piste : 0;
    menes_.ranger(plan_ != nullptr ? plan_->piste : nullptr, nb, table_.vue(), n);
    for (int k = 0; k < nb; k++) {
        const PlanGrille::Cible& c = plan_->piste[k];
        const auto module = static_cast<std::uint8_t>(c.reglage->code >> 8);
        menee_[k] = c.reglage->portee != reg::Portee::effet || module == reg::code_module::emplacement ||
                    table_.sorte((c.port - ports::effets(0)) / ports::PAR_EMPLACEMENT) == module;
        if (menee_[k]) table_.detourner(c.port, menes_.place(k));
    }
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

int Tranche::retard() const noexcept [[clang::nonblocking]] {
    return (instrument_ ? instrument_->retard() : 0) + chaine_.retard() + (maitre_ ? maitre_->retard() : 0);
}

bool Tranche::au_repos() const noexcept [[clang::nonblocking]] {
    return nb_evenements_ == 0 && queue_ <= 0 && (!instrument_ || instrument_->au_repos()) && (!maitre_ || maitre_->au_repos()) && (live_ == nullptr || live_->au_repos()) &&
           calme_ > std::max({attente_.retard(), attente_envois_.retard(), attente_instrument_.retard()}) + TOUR;
}

void Tranche::reveiller() noexcept [[clang::nonblocking]] {
    queue_ = std::max(queue_, REVEIL);
    grille_neuve_ = true;
}

Tranche::Modulations Tranche::modulations() const noexcept [[clang::nonblocking]] {
    Modulations m;
    const double* const* de_voix = instrument_ ? instrument_->sources() : nullptr;
    for (int l = 0; l < DESSINS; l++) {
        const auto k = static_cast<std::uint8_t>(l == DESSINS - 1 ? static_cast<int>(reg::source::lfo4) : reg::source::lfo1 + l);
        // Un LFO ne tourne que si un fil s'en sert : dans la dernière voix, sinon dans la piste.
        if (plan_ == nullptr || (plan_->sources >> k & 1) == 0) continue;
        const SourceModulation* s = instrument_ && de_voix != nullptr ? instrument_->source(k) : nullptr;
        const double* v = s != nullptr ? de_voix[k] : nullptr;
        if (s == nullptr && lfos_[k] && plan_->nb_piste > 0) {
            s = lfos_[k].get();
            v = bus_vu_[k];
        }
        if (s == nullptr || v == nullptr) continue;
        m.phases[l] = s->phase();
        m.valeurs[l] = v[0];
    }
    m.suiveur = bus_vu_[reg::source::suiveur][0];
    if (de_voix != nullptr && a_une_hauteur_) m.hauteur = hauteur_tenue_;
    return m;
}

// Le lot qui commence à la trame « a » : son son, et ce qu'elle envoie aux retours.
bool Tranche::est_du_son(int a, int n, bool envois) const noexcept [[clang::nonblocking]] {
    if (!garde::est_du_son(sortie_[0] + a, n) || !garde::est_du_son(sortie_[1] + a, n)) return false;
    return !envois || (garde::est_du_son(echo_[0] + a, n) && garde::est_du_son(echo_[1] + a, n) && garde::est_du_son(reverbe_[0] + a, n) &&
                       garde::est_du_son(reverbe_[1] + a, n));
}

// Un lot n'est pas du son : l'appelant l'efface. Vrai : ce qui l'a fait est à vider (sinon il vient de l'être).
bool Tranche::ecarter(garde::Etage etage, double frequence) noexcept [[clang::nonblocking]] {
    pannes_ |= etage;
    ecartes_++;
    int& repit = repits_[etage == garde::INSTRUMENT ? 0 : (etage == garde::EFFETS ? 1 : 2)];
    if (repit > 0) return false;
    repit = static_cast<int>(garde::REPIT_S * frequence);
    return true;
}

// Ce que la tranche garde d'elle-même, d'où un « pas un nombre » reviendrait par un fil : les molettes, les LFO de la
// piste, l'état des fils et les valeurs qu'ils mènent, la note que suivent les effets.
void Tranche::assainir_les_sources() noexcept [[clang::nonblocking]] {
    for (int m = 0; m < 3; m++) {
        if (!std::isfinite(molettes_visees_[m])) molettes_visees_[m] = 0;
        if (!std::isfinite(molettes_[m])) molettes_[m] = molettes_visees_[m];
    }
    if (!std::isfinite(flechie_.a + flechie_.b)) flechie_.poser(molettes_[reg::molette::hauteur]);
    if (!std::isfinite(hauteur_tenue_)) hauteur_tenue_ = 60;
    for (std::size_t k = 0; k < SOURCES; k++) {
        double* v = &bus_[k * LOT_MAX];
        if (garde::est_du_son(v, LOT_MAX)) continue;
        std::fill_n(v, LOT_MAX, 0.0);
        if (sources_[k]) sources_[k]->repartir();
        if (lfos_[k]) lfos_[k]->repartir();
    }
    etats_.assainir();
    // Lues avant d'être refaites (Menes) : aucune ne reste.
    for (int k = 0; k < menes_.nombre(); k++)
        if (double* v = menes_.place(k); !garde::est_du_son(v, LOT_MAX)) std::fill_n(v, LOT_MAX, table_.base(menes_.port(k))[0]);
}

// Ce que l'écran verra de ce lot, avant le fader : les étages de la voix, puis la sortie des effets.
void Tranche::noter_etages(int a, int n, bool voix) noexcept [[clang::nonblocking]] {
    const double* de_la_voix[3] = {etages_.melange, etages_.filtres, etages_.ampli};
    for (int e = 0; e < 3; e++) {
        if (voix) std::memcpy(sondes_[e] + a, de_la_voix[e], static_cast<std::size_t>(n) * sizeof(double));
        else std::fill_n(sondes_[e] + a, n, 0.0);
    }
    for (int i = 0; i < n; i++) sondes_[mixage::ETAGE_EFFETS][a + i] = 0.5 * (sortie_[0][a + i] + sortie_[1][a + i]);
}

void Tranche::rendre(const Contexte& ctx, const Ecoutes* ecoutes, bool entendue, bool directe) noexcept [[clang::nonblocking]] {
    const SansDenormaux sans(!ctx.denormaux_gardes);
    Contexte c = ctx;
    const double noires_par_trame = ctx.tempo / (60 * ctx.frequence);
    const bool entree = !est_piste(rang_);      // un retour, le général : leur son est déjà dans sortie_
    fader_.diriger(directe || rang_ == GENERAL);
    bout_.viser(directe);
    if (instrument_) instrument_->sonder(prise_ != nullptr ? &etages_ : nullptr);
    silence_s_ = chaine_.silence_s();
    // Un effet vient de dire qu'il se taira plus longtemps (des Grains qu'on gèle pendant un silence) : ce
    // qui restait à attendre s'allonge d'autant, sans attendre qu'il sonne.
    if (chaine_.silence_grandi() && queue_ > 0) queue_ = std::max(queue_, static_cast<int>(silence_s_ * ctx.frequence) + chaine_.retard() + 1);
    attente_instrument_.viser(chaine_.retard());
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
        if (grille_neuve_) suivre_la_grille(n);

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
            flexion_[i] = flechie_.passer(molettes_[reg::molette::hauteur], part_hauteur_);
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
        if (entree) {
            son = plus_fort_que(0, g, d, n);
        } else {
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
        for (int& repit : repits_) repit = std::max(0, repit - n);
        // Le garde-fou : ce qui entre dans la chaîne est du son, ou n'y entre pas.
        const bool envoie = rang_ == PISTE_BATTERIE;
        bool ecarte = false;
        if ((son || entree) && !est_du_son(a, n, envoie)) {
            if (ecarter(garde::INSTRUMENT, c.frequence)) {
                if (instrument_) instrument_->repartir();
                assainir_les_sources();
            }
            ecarte = true;
            for (double* v : {g, d}) std::fill_n(v, n, 0.0);
            etages_ = {};
            if (envoie) {
                for (double* v : {echo_[0] + a, echo_[1] + a, reverbe_[0] + a, reverbe_[1] + a}) std::fill_n(v, n, 0.0);
                for (auto& fut : futs_) std::fill_n(fut + a, n, 0.0);
            }
        }

        // Les réglages de la piste menés par la grille : avec les sources de la piste, et celles de la
        // dernière voix de l'instrument. (Un lot écarté : elles ne disent rien de bon, les valeurs d'avant restent.)
        if (plan_ != nullptr && plan_->nb_piste > 0 && !ecarte) {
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
                if (menee_[k])
                    modulation::mener(*plan_, plan_->piste[k], fils_, sources_vues_, table_.base(plan_->piste[k].port), lot, etats_, menes_.place(k));
            etats_.fini();
        }

        // La note que suivent les effets de la piste : la hauteur de la dernière voix de l'instrument. Quand
        // elle se tait, la dernière valeur reste : la queue d'un effet ne change pas de note. Avant la
        // première note, et pour la batterie, les retours et le général : pas de hauteur.
        if (const double* h = son && instrument_ && !ecarte ? instrument_->hauteur() : nullptr) {
            std::memcpy(hauteur_, h, static_cast<std::size_t>(n) * sizeof(double));
            hauteur_tenue_ = h[n - 1];
            a_une_hauteur_ = true;
        } else {
            std::fill_n(hauteur_, n, hauteur_tenue_);
        }
        if (a_une_hauteur_) lot.hauteur = hauteur_;

        // La chaîne tourne tant que quelque chose y entre, puis tant que ses effets sonnent : elle ne s'arrête
        // qu'après un silence plus long que tous ceux qu'ils peuvent faire. (Le banc, qui cherche des nombres
        // dénormaux dans une queue qui s'éteint, la laisse tourner.)
        if (son || queue_ > 0) {
            chaine_.traiter(lot, g, d);
            const bool sonne = son || c.denormaux_gardes || plus_fort_que(ETEINT, g, d, n);
            if (sonne) queue_ = chaine_.vide() ? 0 : static_cast<int>(silence_s_ * c.frequence) + chaine_.retard() + 1;
            else queue_ -= n;
        }
        std::memcpy(ecoute_[0] + a, g, static_cast<std::size_t>(n) * sizeof(double));
        std::memcpy(ecoute_[1] + a, d, static_cast<std::size_t>(n) * sizeof(double));
        if (prise_ != nullptr) noter_etages(a, n, son && instrument_);
        // Le général et les retours n'envoient rien.
        mixage::Envois envois;
        if (!entree) {
            envois = {{echo_[0] + a, echo_[1] + a}, {reverbe_[0] + a, reverbe_[1] + a}};
            // Ce qu'un fût envoie de lui-même saute les effets de sa piste, pas leur retard.
            double* de_l_instrument[4] = {envois.echo[0], envois.echo[1], envois.reverbe[0], envois.reverbe[1]};
            if (rang_ == PISTE_BATTERIE) attente_instrument_.passer(de_l_instrument, n);
        }
        fader_.traiter(lot, entendue, g, d, envois);
        // Le garde-fou : ce qui sort de la chaîne et du fader. Ce que les autres pistes écoutent aussi.
        if (!est_du_son(a, n, !entree)) {
            if (ecarter(garde::EFFETS, c.frequence)) {
                chaine_.assainir();
                // Une source de l'instrument (la vélocité, un LFO) a pu y venir par un fil, sans que son son en souffre.
                const double* const* v = instrument_ ? instrument_->sources() : nullptr;
                bool saines = true;
                for (std::size_t k = 0; v != nullptr && k < SOURCES; k++) saines = saines && (v[k] == nullptr || garde::est_du_son(v[k], LOT_MAX));
                if (!saines) instrument_->repartir();
                assainir_les_sources();
            }
            fader_.assainir();
            for (double* v : {g, d, ecoute_[0] + a, ecoute_[1] + a}) std::fill_n(v, n, 0.0);
            if (!entree)
                for (double* v : {echo_[0] + a, echo_[1] + a, reverbe_[0] + a, reverbe_[1] + a}) std::fill_n(v, n, 0.0);
            std::fill_n(sondes_[mixage::ETAGE_EFFETS] + a, n, 0.0);
        }
        if (prise_ != nullptr)
            for (int i = 0; i < n; i++) sondes_[mixage::ETAGE_SORTIE][a + i] = 0.5 * (g[i] + d[i]);
        if (live_ != nullptr) live_->traiter(lot, g, d);
        if (rang_ == GENERAL) bout_.passer(g, d, n);
        if (maitre_) {
            maitre_->traiter(lot, g, d);
            if (!est_du_son(a, n, false)) {
                if (ecarter(garde::BOUT, c.frequence)) {
                    maitre_->assainir();
                    if (live_ != nullptr) live_->assainir();
                }
                for (double* v : {g, d}) std::fill_n(v, n, 0.0);
            }
        }
        a = b;
    }
    nb_evenements_ = 0;
    if (prise_ != nullptr) {
        const double* etages[mixage::NB_ETAGES];
        for (int e = 0; e < mixage::NB_ETAGES; e++) etages[e] = sondes_[e];
        prise_->ecrire(ctx.trame, etages, TOUR);
    }
    // L'attente des tranches plus en retard.
    if (rang_ != GENERAL) {
        bool son = plus_fort_que(0, sortie_[0], sortie_[1], TOUR);
        double* direct[2] = {sortie_[0], sortie_[1]};
        attente_.passer(direct, TOUR);
        if (!entree) {
            son = son || plus_fort_que(0, echo_[0], echo_[1], TOUR) || plus_fort_que(0, reverbe_[0], reverbe_[1], TOUR);
            double* envois[4] = {echo_[0], echo_[1], reverbe_[0], reverbe_[1]};
            attente_envois_.passer(envois, TOUR);
        }
        calme_ = son ? 0 : std::min(calme_ + TOUR, 2 * ATTENTE_MAX);
    }
    // Un déplacement d'effet attendait que la chaîne se taise : la table suit.
    int de = 0, vers = 0;
    if (chaine_.a_deplacer(de, vers)) {
        table_.deplacer(de, vers);
        grille_neuve_ = true;
    }
}

}  // namespace atelier
