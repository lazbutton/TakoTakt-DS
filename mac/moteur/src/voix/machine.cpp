// TakoTakt Atelier : une machine branchée à l'entrée (voir machine.h).
#include "voix/machine.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstring>
#include <utility>

#include "noyau/outils.h"
#include "noyau/ports.h"
#include "registre_gen.h"

namespace atelier::voix {

namespace {
// Sous ce niveau (−140 dB), ce que rendent encore ses filtres ne s'entend plus.
constexpr double ETEINT = 1e-7;
// Et elle attend ce temps de silence avant de dormir : un filtre qui résonne repasse par zéro.
constexpr double VEILLE_S = 0.1;
enum Cote : int { les_deux, gauche_seule, droite_seule };
}  // namespace

Machine::Machine(const SonDuDehors& dehors)
    : dehors_(dehors), voix_(std::make_unique<Entree>(*this)), p_cote_(ports::piste(reg::id::piste_entree_cote)), p_gain_(ports::piste(reg::id::piste_entree_gain)) {
    for (auto* deux : {haut_, somme_})
        for (int c = 0; c < 2; c++) deux[c].assign(HAUT_MAX, 0.0);
}

void Machine::Entree::rendre(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] {
    const auto n = static_cast<std::size_t>(lot.nh) * sizeof(double);
    std::memcpy(gauche, m_.haut_[0].data(), n);
    std::memcpy(droite, m_.haut_[1].data(), n);
}

void Machine::preparer(const Contexte& ctx) {
    surech_ = std::make_unique<Surech>(ctx.frequence, ctx.facteur, LOT_MAX);
    retard_ = Descente(ctx.frequence, ctx.facteur, LOT_MAX).retard();
    montee_ = surech_->retard() - retard_;
    veille_ = static_cast<int>(VEILLE_S * ctx.frequence) + 2 * surech_->retard();
    graine_ = ctx.graine;
    porte_.preparer(ctx.frequence);
    porte_.viser(false);
    voix_.preparer(ctx);
    nb_ordres_ = reste_ = 0;
    notes_ = 0;
    oublier_les_notes();
    a_joue_ = false;
    en_arriere_ = -1;
}

// Sa voix, tenue pour toujours : ses enveloppes au repos, tant qu'aucune note n'est venue.
void Machine::tenir() noexcept [[clang::nonblocking]] {
    if (voix_.sonne()) return;
    DebutNote note;
    note.piste = piste_;
    note.graine = graine_de(graine_, static_cast<std::uint64_t>(piste_), 0);
    voix_.attaquer(note, -1);
    voix_.relacher();
}

void Machine::evenement(const Evenement& e) noexcept [[clang::nonblocking]] {
    if (nb_ordres_ >= ORDRES_MAX) return;
    const auto note = static_cast<std::uint8_t>(e.note & 127);
    switch (e.sorte) {
        case Sorte::NoteJouee: ordres_[nb_ordres_++] = {e.quand, Ordre::Quoi::part, note, std::clamp(e.valeur / 127.0, 0.0, 1.0), e.glisse != 0}; break;
        case Sorte::NoteRelachee: ordres_[nb_ordres_++] = {e.quand, Ordre::Quoi::finit, note, 0, false}; break;
        case Sorte::Arret: ordres_[nb_ordres_++] = {e.quand, Ordre::Quoi::tout_finit, note, 0, false}; break;
        default: break;
    }
}

void Machine::jouer(const Ordre& o) noexcept [[clang::nonblocking]] {
    if (o.quoi != Ordre::Quoi::part) {
        if (o.quoi == Ordre::Quoi::tout_finit) oublier_les_notes();
        else if (std::exchange(tenues_[o.note], false)) nb_tenues_--;
        if (nb_tenues_ == 0) voix_.relacher();
        return;
    }
    const bool liee = o.liee && nb_tenues_ > 0;
    if (!std::exchange(tenues_[o.note], true)) nb_tenues_++;
    a_joue_ = true;
    if (liee) {
        voix_.changer_note(o.note);
        return;
    }
    DebutNote note;
    note.piste = piste_;
    note.note = o.note;
    note.velocite = o.velocite;
    note.reprise = true;        // ses filtres gardent leur mémoire : le son, lui, ne s'est pas arrêté
    note.graine = graine_de(graine_, static_cast<std::uint64_t>(piste_), ++notes_);
    voix_.attaquer(note, -1);
}

void Machine::ouvrir(bool entendue) noexcept [[clang::nonblocking]] {
    en_arriere_ = -1;
    porte_.viser(entendue);
    if (entendue && dehors_.sonne) reste_ = veille_;
}

void Machine::rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] {
    if (etages_ != nullptr) *etages_ = {};
    piste_ = lot.tranche;
    tenir();
    int faits = 0;
    while (faits < nb_ordres_ && ordres_[faits].quand <= static_cast<std::uint32_t>(lot.debut)) jouer(ordres_[faits++]);
    if (faits > 0) {
        std::copy(ordres_ + faits, ordres_ + nb_ordres_, ordres_);
        nb_ordres_ -= faits;
    }

    const int n = lot.n;
    double g[LOT_MAX], d[LOT_MAX];
    if (en_arriere_ < 0) {
        std::memcpy(g, dehors_.cotes[0] + lot.debut, static_cast<std::size_t>(n) * sizeof(double));
        std::memcpy(d, dehors_.cotes[1] + lot.debut, static_cast<std::size_t>(n) * sizeof(double));
    } else {
        // D'un bout du tour à l'autre et retour : la suite de ce qu'on entendait, sans une marche.
        constexpr int ALLER = 2 * TOUR - 2;
        for (int i = 0; i < n; i++) {
            en_arriere_ = (en_arriere_ + 1) % ALLER;
            const int k = en_arriere_ < TOUR ? en_arriere_ : ALLER - en_arriere_;
            g[i] = dehors_.cotes[0][k];
            d[i] = dehors_.cotes[1][k];
        }
    }
    const int cote = static_cast<int>(lot.r[p_cote_][0]);
    if (cote == gauche_seule) std::copy_n(g, n, d);
    else if (cote == droite_seule) std::copy_n(d, n, g);
    const double* gain = lot.r[p_gain_];
    if (gain[0] != 0 || gain[n - 1] != 0)
        for (int i = 0; i < n; i++) {
            const double k = std::pow(10.0, gain[i] / 20);
            g[i] *= k;
            d[i] *= k;
        }
    porte_.passer(g, d, n);

    surech_->monter(g, d, n, haut_[0].data(), haut_[1].data());
    for (auto& s : somme_) std::fill_n(s.data(), lot.nh, 0.0);
    if (niveaux_ != nullptr) des_voix_.vider(lot.nh);
    voix_.rendre(lot, plan_, fils_, somme_[0].data(), somme_[1].data(), etages_, niveaux_ != nullptr ? &des_voix_ : nullptr);
    if (niveaux_ != nullptr) des_voix_.mesurer(*niveaux_, lot.nh);
    surech_->descendre(somme_[0].data(), somme_[1].data(), n, sortie.gauche, sortie.droite);

    double crete = 0;
    for (int i = 0; i < n; i++) crete = std::max(crete, std::max(std::fabs(sortie.gauche[i]), std::fabs(sortie.droite[i])));
    if (crete > ETEINT) reste_ = veille_;
    else reste_ = std::max(0, reste_ - n);
}

void Machine::repartir() noexcept [[clang::nonblocking]] {
    surech_->vider();
    voix_.liberer();        // tenue de nouveau au lot qui vient, ses filtres vides
    oublier_les_notes();
}

void Machine::taire() noexcept [[clang::nonblocking]] {
    repartir();
    nb_ordres_ = reste_ = 0;
    a_joue_ = false;
    en_arriere_ = -1;
}

}  // namespace atelier::voix
