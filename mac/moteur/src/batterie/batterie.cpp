// TakoTakt Atelier : la batterie (voir batterie.h).
#include "batterie/batterie.h"

#include <algorithm>
#include <cmath>

#include "batterie/huit.h"
#include "noyau/garde.h"
#include "noyau/outils.h"
#include "noyau/ports.h"

namespace atelier::batterie {

namespace {

// Une frappe remplacée par la suivante ; un fût étouffé par un autre ; la lecture qui s'arrête.
constexpr double REPRISE_MS = 4, ETOUFFE_MS = 10, ARRET_MS = 300;
// Les trames d'un son de la DS calculées par lot, quand rien ne presse : une dizaine de microsecondes.
constexpr int MORCEAU = 2048;

}  // namespace

Batterie::Batterie() : p_futs_(ports::futs(0)), par_fut_(ports::nb_fut()), coups_(std::make_unique<Coup[]>(static_cast<std::size_t>(FUTS * COUPS))) {
    for (int k = 0; k < CLES; k++) port_[k] = ports::fut(CODES[k]);
    int k = 0;
    for (std::uint16_t code : {reg::id::grondement_quantite, reg::id::grondement_coupure, reg::id::grondement_duree, reg::id::grondement_creux}) p_grondement_[k++] = ports::piste(code);
    for (SonsDs& s : ds_) s.places = std::make_unique<TamponDs[]>(TAMPONS);
    sources_[reg::source::velocite] = derniere_[0];
    sources_[reg::source::note] = derniere_[1];
    sources_[reg::source::hasard] = derniere_[2];
}

void Batterie::preparer(const Contexte& ctx) {
    const std::vector<DemiBande> cascade = concevoir_cascade(ctx.frequence, ctx.facteur);
    for (int c = 0; c < FUTS * COUPS; c++) coups_[static_cast<std::size_t>(c)].preparer(ctx, cascade);
    retard_ = coups_[0].retard();
    grondement_.preparer(ctx);
    std::fill(std::begin(compte_), std::end(compte_), 0);
    nb_attentes_ = 0;
}

bool Batterie::tel_quel(int f) const noexcept [[clang::nonblocking]] {
    return est_de_la_ds(reglage(f, K_fut_modele)) && reglage(f, K_fut_couches) < 0.5 && reglage(f, K_fut_echantillon_actif) < 0.5;
}

SonDs Batterie::son_voulu(int f) const noexcept [[clang::nonblocking]] {
    auto entier = [&](Cle k) { return static_cast<int>(reglage(f, k)); };
    return {famille_de(f), son_ds_de(famille_de(f), entier(K_fut_modele)), entier(K_fut_ds_accord), entier(K_fut_ds_declin), entier(K_fut_ds_timbre)};
}

bool Batterie::a_calculer(int f) const noexcept [[clang::nonblocking]] {
    const SonsDs& s = ds_[f];
    return tel_quel(f) && (s.prete < 0 || !(s.places[static_cast<std::size_t>(s.prete)].son == son_voulu(f)));
}

void Batterie::calculer(int f, int trames) noexcept [[clang::nonblocking]] {
    SonsDs& s = ds_[f];
    const SonDs voulu = son_voulu(f);
    if (s.en_calcul < 0 || !(s.places[static_cast<std::size_t>(s.en_calcul)].son == voulu)) {
        // Une place que personne n'écoute : ni la dernière prête, ni celle d'une frappe qui finit.
        int libre = s.en_calcul;
        for (int k = 0; k < TAMPONS && libre < 0; k++) {
            bool prise = k == s.prete;
            for (int c = 0; c < COUPS; c++) prise = prise || coups_[static_cast<std::size_t>(f * COUPS + c)].tampon() == &s.places[static_cast<std::size_t>(k)];
            if (!prise) libre = k;
        }
        if (libre < 0) {
            // Toutes prises (trois sons changés en quelques millisecondes) : la plus vieille frappe laisse la sienne.
            libre = s.prete == 0 ? 1 : 0;
            for (int c = 0; c < COUPS; c++) {
                Coup& coup = coups_[static_cast<std::size_t>(f * COUPS + c)];
                if (coup.tampon() == &s.places[static_cast<std::size_t>(libre)]) coup.couper();
            }
        }
        s.en_calcul = libre;
        TamponDs& t = s.places[static_cast<std::size_t>(libre)];
        t.son = voulu;
        s.calcul.commencer(voulu, t.debut());
    }
    if (s.calcul.avancer(trames)) {
        s.places[static_cast<std::size_t>(s.en_calcul)].finir(s.calcul.longueur());
        s.prete = s.en_calcul;
        s.en_calcul = -1;
    }
}

const TamponDs* Batterie::son_ds(int f) noexcept [[clang::nonblocking]] {
    // D'ordinaire il est prêt. Sinon (une frappe juste après un réglage), tout de suite : 0,2 ms au plus.
    if (a_calculer(f)) calculer(f, 2 * SON_DS_MAX);
    return &ds_[f].places[static_cast<std::size_t>(ds_[f].prete)];
}

void Batterie::evenement(const Evenement& e) noexcept [[clang::nonblocking]] {
    if (nb_attentes_ >= ATTENTES_MAX) return;
    if (e.sorte == Sorte::Arret) {
        attentes_[nb_attentes_++] = {e.quand, 0, 0, true};
        return;
    }
    int fut = -1;
    if (e.sorte == Sorte::Frappe) fut = e.rang;
    else if (e.sorte == Sorte::NoteJouee && table_ != nullptr)
        for (int f = FUTS - 1; f >= 0; f--)
            if (static_cast<int>(reglage(f, K_fut_note)) == e.note) fut = f;     // deux fûts à la même note : le premier
    if (fut < 0 || fut >= FUTS || e.valeur <= 0) return;
    attentes_[nb_attentes_++] = {e.quand, fut, std::min(e.valeur / 127.0, 1.0), false};
}

void Batterie::vue_du_fut(const Lot& lot, int f, const double** v) const noexcept [[clang::nonblocking]] {
    const double* const* r = lot.r + p_futs_ + f * par_fut_;
    for (int k = 0; k < CLES; k++) v[k] = r[port_[k]];
}

void Batterie::frapper(const Lot& lot, const Attente& a) noexcept [[clang::nonblocking]] {
    const int f = a.fut;
    const double* v[CLES];
    vue_du_fut(lot, f, v);
    // Les autres fûts du même groupe se taisent : le charley ouvert, par le fermé.
    const int groupe = static_cast<int>(v[K_fut_groupe][0]);
    if (groupe > 0)
        for (int g = 0; g < FUTS; g++) {
            if (g == f || static_cast<int>(lot.r[p_futs_ + g * par_fut_ + port_[K_fut_groupe]][0]) != groupe) continue;
            for (int c = 0; c < COUPS; c++) coups_[static_cast<std::size_t>(g * COUPS + c)].eteindre(ETOUFFE_MS);
        }
    Coup* miens = &coups_[static_cast<std::size_t>(f * COUPS)];
    const TamponDs* ds = tel_quel(f) ? son_ds(f) : nullptr;
    // Une place libre ; sinon celle du coup le plus éteint.
    Coup* place = nullptr;
    for (int c = 0; c < COUPS; c++) {
        Coup& x = miens[c];
        x.eteindre(REPRISE_MS);
        if (place == nullptr || (place->sonne() && (!x.sonne() || x.fondu() < place->fondu()))) place = &x;
    }
    if (f == 0) grondement_.frapper(retard_);
    const std::uint64_t graine = graine_de(lot.ctx->graine, static_cast<std::uint64_t>(f), ++compte_[f]);
    Huit huit;
    place->frapper({f, a.velocite, ds, static_cast<int>(v[K_fut_ds_volume][0]), graine, echantillons_[f]}, ds != nullptr ? v : huit.mener(v, lot.n));
    Hasard h(graine);
    std::fill_n(derniere_[0], LOT_MAX, a.velocite);
    std::fill_n(derniere_[1], LOT_MAX, std::clamp((v[K_fut_note][0] - 60) / 60, -1.0, 1.0));
    std::fill_n(derniere_[2], LOT_MAX, h.signe());
}

void Batterie::rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] {
    // Les frappes de cet instant. Deux sur le même fût : la dernière. Deux dans le même groupe : le fût du
    // plus petit rang (le charley fermé l'emporte sur l'ouvert).
    int faites = 0;
    const Attente* par_fut[FUTS] = {};
    while (faites < nb_attentes_ && attentes_[faites].quand <= static_cast<std::uint32_t>(lot.debut)) {
        const Attente& a = attentes_[faites++];
        if (a.arret) {
            std::fill(std::begin(par_fut), std::end(par_fut), nullptr);
            for (int c = 0; c < FUTS * COUPS; c++) coups_[static_cast<std::size_t>(c)].eteindre(ARRET_MS, true);
        } else {
            par_fut[a.fut] = &a;
        }
    }
    if (faites > 0) {
        bool pris[8] = {};
        for (int f = 0; f < FUTS; f++) {
            if (par_fut[f] == nullptr) continue;
            const int groupe = static_cast<int>(lot.r[p_futs_ + f * par_fut_ + port_[K_fut_groupe]][0]) & 7;
            if (groupe > 0 && pris[groupe]) continue;
            pris[groupe] = true;
            frapper(lot, *par_fut[f]);
        }
        std::copy(attentes_ + faites, attentes_ + nb_attentes_, attentes_);
        nb_attentes_ -= faites;
    }

    // Un son de la DS dont un réglage a changé se recalcule, un morceau par lot.
    for (int f = 0; f < FUTS; f++)
        if (a_calculer(f)) {
            calculer(f, MORCEAU);
            break;
        }

    std::fill_n(sortie.gauche, lot.n, 0.0);
    std::fill_n(sortie.droite, lot.n, 0.0);
    bool kick = false;
    for (int f = 0; f < FUTS; f++) {
        std::fill_n(seul_[f], lot.n, 0.0);
        Coup* miens = &coups_[static_cast<std::size_t>(f * COUPS)];
        bool sonne = false;
        for (int c = 0; c < COUPS; c++) sonne = sonne || miens[c].sonne();
        if (!sonne) continue;
        kick = kick || f == 0;
        const double* v[CLES];
        vue_du_fut(lot, f, v);
        Huit huit;
        const double* const* mene = huit.mener(v, lot.n);
        for (int c = 0; c < COUPS; c++) miens[c].rendre(lot, miens[c].tel_quel() ? v : mene, sortie, seul_[f]);
    }

    // Rumble : à 0, et une fois sa queue finie, rien ne se calcule.
    const Grondement::Reglages r = reglages_du_grondement(lot.r);
    if (grondement_.sonne() || (kick && (r.quantite[0] > 0 || r.quantite[lot.n - 1] > 0))) grondement_.rendre(lot, r, seul_[0], sortie.gauche, sortie.droite);
}

// Un coup ne garde rien pour le suivant : le fût en panne perd les siens, les autres continuent.
void Batterie::repartir() noexcept [[clang::nonblocking]] {
    for (int f = 0; f < FUTS; f++) {
        if (garde::est_du_son(seul_[f], LOT_MAX)) continue;
        for (int c = 0; c < COUPS; c++) coups_[static_cast<std::size_t>(f * COUPS + c)].couper();
        std::fill_n(seul_[f], LOT_MAX, 0.0);
    }
    // Rumble garde ce qu'il a reçu du Kick : il repart de rien.
    grondement_.vider();
    // Ce que ses fils entendent de la dernière frappe, jusqu'à la suivante.
    for (auto& source : derniere_)
        if (!garde::est_du_son(source, LOT_MAX)) std::fill_n(source, LOT_MAX, 0.0);
}

bool Batterie::lit_echantillon(const Echantillon* e) const noexcept [[clang::nonblocking]] {
    for (int c = 0; c < FUTS * COUPS; c++)
        if (coups_[static_cast<std::size_t>(c)].echantillon() == e) return true;
    return false;
}

void Batterie::lacher_echantillon(const Echantillon* e) noexcept [[clang::nonblocking]] {
    for (int c = 0; c < FUTS * COUPS; c++)
        if (Coup& x = coups_[static_cast<std::size_t>(c)]; x.echantillon() == e) x.couper();
}

int Batterie::voix() const noexcept [[clang::nonblocking]] {
    int n = 0;
    for (int f = 0; f < FUTS; f++) {
        bool sonne = false;
        for (int c = 0; c < COUPS; c++) sonne = sonne || coups_[static_cast<std::size_t>(f * COUPS + c)].sonne();
        n += sonne ? 1 : 0;
    }
    return n;
}

bool Batterie::au_repos() const noexcept [[clang::nonblocking]] {
    if (nb_attentes_ > 0 || voix() > 0 || grondement_.sonne()) return false;
    // Un son de la DS à calculer : pas encore au repos, il sera prêt à la première frappe.
    if (table_ != nullptr)
        for (int f = 0; f < FUTS; f++)
            if (a_calculer(f)) return false;
    return true;
}

namespace {
const fabrique::Inscription inscription(fabrique::VRAI, +[]() -> std::unique_ptr<Instrument> { return std::make_unique<Batterie>(); });
}

}  // namespace atelier::batterie
