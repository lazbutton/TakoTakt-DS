// TakoTakt Atelier : le synthé en plugin d'une piste (voir plugin.h).
#include "voix/plugin.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstring>
#include <limits>

#include "noyau/ports.h"
#include "registre_gen.h"

namespace atelier::voix {

namespace {
const int PREMIERE = ports::effets(RANG_DU_SYNTHE) + ports::effet(reg::id::plugin_bouton1);
// Sous ce niveau (−140 dB), il ne s'entend plus.
constexpr double ETEINT = 1e-7;
}  // namespace

void SynthePlugin::preparer(const Contexte& ctx) {
    loge_->preparer(ctx);
    sources_.fill(nullptr);
    sources_[reg::source::velocite] = velocite_;
    sources_[reg::source::note] = note_;
    tenues_.fill(0);
    nb_tenues_ = reste_ = 0;
    derniere_ = -1;
    jeu_.nombre = 0;
    std::memset(sortie_, 0, sizeof sortie_);
}

void SynthePlugin::suivre_la_loge() noexcept [[clang::nonblocking]] {
    const std::uint32_t avant = vague_;
    vague_ = loge_->vague();
    if (vague_ == avant) return;
    jeu_.nombre = nb_tenues_ = reste_ = 0;
    tenues_.fill(0);
    derniere_ = -1;
    std::memset(sortie_, 0, sizeof sortie_);
    // Un bouton lâché l'était pour celui d'avant : le même numéro serait ici un autre bouton.
    menes_.laches = {};
}

// Celle qu'on entend mener : la dernière jouée.
void SynthePlugin::suivre(int note) noexcept [[clang::nonblocking]] {
    derniere_ = note;
    std::fill_n(velocite_, LOT_MAX, forces_[static_cast<std::size_t>(note)]);
    std::fill_n(note_, LOT_MAX, std::clamp((note - 60) / 60.0, -1.0, 1.0));
    std::fill_n(hauteur_, LOT_MAX, static_cast<double>(note));
}

void SynthePlugin::relacher(int note, int trame) noexcept [[clang::nonblocking]] {
    std::int32_t& numero = tenues_[static_cast<std::size_t>(note)];
    if (numero == 0) return;
    // (Il y a toujours de la place pour une fin de note : Jeu::ajouter.)
    jeu_.ajouter({trame, static_cast<std::uint8_t>(note), false, 0, numero});
    numero = 0;
    nb_tenues_--;
}

void SynthePlugin::evenement(const Evenement& e) noexcept [[clang::nonblocking]] {
    const int trame = std::min(static_cast<int>(e.quand), plugins::TRAMES - 1);
    const int note = e.note & (NOTES - 1);
    switch (e.sorte) {
        case Sorte::NoteJouee: {
            // La même rejouée : l'ancienne finit d'abord. Une note liée, elle, part avant que celle d'avant ne finisse : un
            // synthé réglé en legato y glisse.
            relacher(note, trame);
            numero_ = numero_ == std::numeric_limits<std::int32_t>::max() ? 1 : numero_ + 1;
            forces_[static_cast<std::size_t>(note)] = std::clamp(e.valeur / 127.0, 0.0, 1.0);
            if (!jeu_.ajouter({trame, static_cast<std::uint8_t>(note), true, forces_[static_cast<std::size_t>(note)], numero_})) return;
            tenues_[static_cast<std::size_t>(note)] = numero_;
            nb_tenues_++;
            suivre(note);
            break;
        }
        case Sorte::NoteRelachee: relacher(note, trame); break;
        case Sorte::Arret:
            for (int n = 0; n < NOTES; n++) relacher(n, trame);
            break;
        default: break;
    }
}

void SynthePlugin::rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] {
    const auto d = static_cast<std::size_t>(lot.debut), n = static_cast<std::size_t>(lot.n);
    if (lot.debut == 0) debut_ = *lot.ctx;
    std::memcpy(sortie.gauche, sortie_[0] + d, n * sizeof(double));
    std::memcpy(sortie.droite, sortie_[1] + d, n * sizeof(double));
    for (std::size_t k = 0; k < PLACES; k++)
        if (menes_.boutons[k].tient) std::memcpy(menes_.valeurs[k] + d, lot.r[PREMIERE + static_cast<int>(k)], n * sizeof(double));
    std::memcpy(jeu_.molettes[reg::molette::hauteur] + d, lot.flexion, n * sizeof(double));
    std::memcpy(jeu_.molettes[reg::molette::modulation] + d, lot.bus[reg::source::molette], n * sizeof(double));
    std::memcpy(jeu_.molettes[reg::molette::toucher] + d, lot.bus[reg::source::toucher], n * sizeof(double));
    if (lot.debut + lot.n == plugins::TRAMES) passer_le_bloc();
}

void SynthePlugin::passer_le_bloc() noexcept [[clang::nonblocking]] {
    const bool des_notes = jeu_.nombre > 0;
    const bool porte = loge_->bloc(debut_, muet_, sortie_, menes_, &jeu_);
    if (porte) {
        jeu_.nombre = 0;
    } else {
        // Le fil des ordres tenait la porte : rien ne se perd, tout part au bloc suivant. Une fin de note oubliée sonnerait
        // pour toujours.
        for (int k = 0; k < jeu_.nombre; k++) jeu_.notes[static_cast<std::size_t>(k)].trame = 0;
    }
    double crete = 0;
    for (const auto& cote : sortie_)
        for (const double v : cote) crete = std::max(crete, std::fabs(v));
    if (crete > ETEINT || nb_tenues_ > 0 || des_notes) reste_ = static_cast<int>(std::min(loge_->silence_s() * debut_.frequence, 1e9)) + loge_->retard();
    else reste_ = std::max(0, reste_ - plugins::TRAMES);
    if (!au_repos()) return;
    derniere_ = -1;
    std::memset(sortie_, 0, sizeof sortie_);
}

void SynthePlugin::repartir() noexcept [[clang::nonblocking]] { std::memset(sortie_, 0, sizeof sortie_); }

void SynthePlugin::taire() noexcept [[clang::nonblocking]] {
    // Ce qui n'est pas encore parti ne se joue plus, sauf les fins de notes.
    int gardees = 0;
    for (int k = 0; k < jeu_.nombre; k++) {
        plugins::Jeu::Note& n = jeu_.notes[static_cast<std::size_t>(k)];
        n.trame = 0;
        if (!n.part) jeu_.notes[static_cast<std::size_t>(gardees++)] = n;
    }
    jeu_.nombre = gardees;
    for (int n = 0; n < NOTES; n++) relacher(n, 0);
    derniere_ = -1;
    reste_ = 0;
    std::memset(sortie_, 0, sizeof sortie_);
}

void SynthePlugin::tenir(const BoutonsTenus& p, const double (&avant)[PLACES]) noexcept [[clang::nonblocking]] {
    menes_.tenir(p, avant);
    loge_->reparler();
}

}  // namespace atelier::voix
