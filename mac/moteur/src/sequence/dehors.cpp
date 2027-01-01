// TakoTakt Atelier : les bras qui jouent une machine (voir dehors.h).
#include "sequence/dehors.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>

namespace atelier::sequence {

namespace {

constexpr std::uint8_t FIN = 0x80, NOTE = 0x90, CONTROLE = 0xB0;

// Ce qui part de là joue-t-il ? Un kit n'y tient rien : chacun de ses fûts se coupe à part (Sequenceur::fut_joue).
bool joue(const Sequenceur& seq, const Morceau& m, int t) noexcept [[clang::nonblocking]] { return m.est_un_kit(t) || seq.joue(voie_de(t)); }

}  // namespace

std::uint8_t Dehors::sept_bits(double valeur) noexcept [[clang::nonblocking]] {
    return static_cast<std::uint8_t>(std::clamp(std::round(valeur * 127 / 100), 0.0, 127.0));
}

void Dehors::molette(int tranche, int rang, double valeur) noexcept {
    tournees_[static_cast<std::size_t>(tranche)][static_cast<std::size_t>(rang)].store(sept_bits(valeur), std::memory_order_relaxed);
}

void Dehors::molette_du_morceau(int tranche, int rang, double valeur) noexcept {
    du_morceau_[static_cast<std::size_t>(tranche)][static_cast<std::size_t>(rang)] = sept_bits(valeur);
}

void Dehors::morceau_neuf() noexcept {
    morceaux_.fetch_add(1, std::memory_order_seq_cst);
    for (std::size_t t = 0; t < tournees_.size(); t++)
        for (std::size_t k = 0; k < MOLETTES; k++) tournees_[t][k].store(du_morceau_[t][k], std::memory_order_seq_cst);
    morceaux_.fetch_add(1, std::memory_order_seq_cst);
    du_morceau_ = {};
}

void Dehors::oublier() noexcept {
    VersUneMachine v;
    while (partent_.tirer(v)) {}
    // (Les molettes restent ce qu'elles sont : la machine n'a rien oublié.)
    for (Piste& p : pistes_) {
        p.sonnent = {};
        p.a_finir = {};
        p.liee = -1;
        p.jouait = false;
    }
}

void Dehors::tour(const Sequenceur& seq, std::uint64_t trame, const materiel::Ancre& ancre, double retard, FileEvenements& file) noexcept
    [[clang::nonblocking]] {
    const Morceau* m = seq.morceau();
    const std::uint16_t machines = m != nullptr ? m->machines : 0;
    bool une_sonne = false;
    for (const Piste& p : pistes_) une_sonne = une_sonne || p.sonnent.une();
    suivre_les_molettes(machines);
    if (machines == 0 && !une_sonne) return;

    ancre_ = &ancre;
    // Sans heure (un rendu hors ligne), ces pistes se taisent, et rien ne part.
    const bool date = ancre.connue();
    // Une piste qui entend sa machine par l'entrée la fait jouer plus tôt : elle retombe alors à la place de ses notes.
    const double revient = revient_.load(std::memory_order_relaxed);
    const auto heure = [&](int t, double quand) noexcept [[clang::nonblocking]] {
        return ancre.seconde_a(static_cast<double>(trame) + quand + retard) - (m != nullptr && m->est_branchee(t) ? revient : 0);
    };
    for (const std::uint8_t t : LES_PISTES)
        if (Piste& p = pistes_[t]; p.a_finir.une())
            for (std::uint8_t n = 0; n < 128; n++)
                if (p.a_finir[n]) finir(t, heure(t, 0), n);
    for (const std::uint8_t t : LES_PISTES)
        if (date && m != nullptr && m->est_une_machine(t)) dire_les_molettes(t, heure(t, 0), *m);

    for (std::uint32_t i = 0; i < file.nombre; i++) {
        Evenement& e = file.place[i];
        const double quand = e.quand - e.fraction;
        if (e.sorte == Sorte::Arret) {
            for (const std::uint8_t t : LES_PISTES) tout_finir(t, date ? heure(t, quand) : 0);
            continue;
        }
        const int t = e.tranche;
        if (!est_piste(e.tranche) || !m->est_une_machine(t)) continue;
        const double s = date ? heure(t, quand) : 0;
        Piste& p = pistes_[static_cast<std::size_t>(t)];
        const auto ici = static_cast<std::int64_t>(trame) + e.quand;
        switch (e.sorte) {
            case Sorte::NoteJouee:
                if (date && !m->est_un_kit(t) && seq.s_entend_a_la_main(t)) {
                    if (e.glisse != 0) p.liee = ici;
                    commencer(t, s, m->canaux[static_cast<std::size_t>(t)], e.note, e.valeur);
                }
                // Il garde sa place dans la file, et ne va à personne ; sauf à une piste branchée, qui n'en fait aucun son.
                if (!m->est_branchee(t)) e.tranche = reg::tranche::morceau;
                break;
            case Sorte::NoteRelachee:
                // (Ses voix l'entendent aussi : une note qui y sonnait quand la piste est devenue une machine y finit.)
                finir(t, p.liee == ici ? s + LIEE_S : s - AVANT_S, e.note);
                break;
            case Sorte::Frappe:
                if (date && e.rang < FUTS) frapper(t, s, m->canaux[static_cast<std::size_t>(t)], NOTES_DES_FUTS[e.rang], e.valeur);
                e.tranche = reg::tranche::morceau;
                break;
            case Sorte::Reglage:
            case Sorte::ReglageRendu:
                if (e.id != reg::id::macro_valeur || e.rang >= MOLETTES) break;
                p.retenues[e.rang] = e.sorte == Sorte::Reglage ? sept_bits(e.valeur) : AUCUNE;
                p.a_dire = static_cast<std::uint8_t>(p.a_dire | 1u << e.rang);
                if (date) dire_les_molettes(t, s - MOLETTE_S, *m);
                break;
            default: break;
        }
    }

    for (const std::uint8_t t : LES_PISTES) {
        Piste& p = pistes_[t];
        const bool la = m != nullptr && m->est_une_machine(t), joue_ici = la && joue(seq, *m, t);
        // Elle se tait à l'instant : ce qui y sonne n'attend pas la fin de son pas. (Une note jouée à la main ensuite sonne.)
        if (p.sonnent.une() && (!la || m->est_un_kit(t) || p.canal != m->canaux[t] || (p.jouait && !joue_ici))) tout_finir(t, heure(t, TOUR));
        p.jouait = joue_ici;
    }
}

// Celles qu'on a tournées depuis le dernier tour. Un morceau neuf donne les siennes sans qu'aucune n'ait tourné ; et ce qu'on
// tourne sur un bras qui joue ses voix ne s'apprend à aucune machine, même branchée ensuite.
void Dehors::suivre_les_molettes(std::uint16_t machines) noexcept [[clang::nonblocking]] {
    const std::uint32_t avant = morceaux_.load(std::memory_order_seq_cst);
    if (avant % 2 != 0) return;
    std::array<Molettes, TRANCHES> ici{};
    for (std::size_t t = 0; t < ici.size(); t++)
        for (std::size_t k = 0; k < MOLETTES; k++) ici[t][k] = tournees_[t][k].load(std::memory_order_seq_cst);
    if (morceaux_.load(std::memory_order_seq_cst) != avant) return;
    const bool neuf = avant != morceau_vu_;
    morceau_vu_ = avant;
    for (std::size_t t = 0; t < ici.size(); t++) {
        Piste& p = pistes_[t];
        if (neuf || (machines >> t & 1) == 0) {
            p.retenues = p.dites = RIEN;
            p.a_dire = 0;
        } else {
            for (std::size_t k = 0; k < MOLETTES; k++)
                if (p.la[k] != ici[t][k]) p.a_dire = static_cast<std::uint8_t>(p.a_dire | 1u << k);
        }
        p.la = ici[t];
    }
}

void Dehors::dire_les_molettes(int t, double s, const Morceau& m) noexcept [[clang::nonblocking]] {
    Piste& p = pistes_[static_cast<std::size_t>(t)];
    for (std::size_t k = 0; k < MOLETTES && p.a_dire != 0; k++) {
        if ((p.a_dire >> k & 1) == 0) continue;
        const std::uint8_t v = p.retenues[k] != AUCUNE ? p.retenues[k] : p.la[k], cc = m.controles[static_cast<std::size_t>(t)][k];
        if (cc != 0 && v != p.dites[k]) {
            p.derniere = std::max(p.derniere, s);
            // La file pleine, elle se redit au tour d'après.
            if (!envoyer(t, p.derniere, static_cast<std::uint8_t>(CONTROLE | m.canaux[static_cast<std::size_t>(t)]), cc, v)) return;
            p.dites[k] = v;
        }
        p.a_dire = static_cast<std::uint8_t>(p.a_dire & ~(1u << k));
    }
}

bool Dehors::envoyer(int t, double s, std::uint8_t etat, std::uint8_t a, std::uint8_t b) noexcept [[clang::nonblocking]] {
    VersUneMachine v;
    v.tranche = static_cast<std::uint8_t>(t);
    v.message.heure = ancre_->heure(s);
    v.message.octets[0] = etat;
    v.message.octets[1] = a;
    v.message.octets[2] = b;
    v.message.nombre = 3;
    return partent_.pousser(v);
}

void Dehors::commencer(int t, double s, std::uint8_t canal, std::uint8_t note, double velocite) noexcept [[clang::nonblocking]] {
    Piste& p = pistes_[static_cast<std::size_t>(t)];
    if (p.sonnent.une() && p.canal != canal) tout_finir(t, s - AVANT_S);
    // Elle sonne encore : elle finit, puis repart.
    if (p.sonnent[note]) finir(t, s - AVANT_S, note);
    p.derniere = std::max(p.derniere, s);
    const auto force = static_cast<std::uint8_t>(std::clamp(std::round(velocite), 1.0, 127.0));
    // La file pleine, elle se perd : mieux vaut un silence qu'une fin perdue.
    if (!envoyer(t, p.derniere, NOTE | canal, note, force)) return;
    p.canal = canal;
    p.sonnent.mettre(note, true);
}

void Dehors::finir(int t, double s, std::uint8_t note) noexcept [[clang::nonblocking]] {
    Piste& p = pistes_[static_cast<std::size_t>(t)];
    if (!p.sonnent[note]) return;
    p.derniere = std::max(p.derniere, s);
    const bool partie = envoyer(t, p.derniere, FIN | p.canal, note, 64);
    p.sonnent.mettre(note, !partie);
    p.a_finir.mettre(note, !partie);
}

void Dehors::tout_finir(int t, double s) noexcept [[clang::nonblocking]] {
    if (!pistes_[static_cast<std::size_t>(t)].sonnent.une()) return;
    for (std::uint8_t n = 0; n < 128; n++) finir(t, s, n);
}

// Un fût ne se relâche pas : sa note part avec sa fin, et rien ne sonne ensuite.
void Dehors::frapper(int t, double s, std::uint8_t canal, std::uint8_t note, double velocite) noexcept [[clang::nonblocking]] {
    const auto force = static_cast<std::uint8_t>(std::clamp(std::round(velocite), 1.0, 127.0));
    if (!envoyer(t, s, NOTE | canal, note, force) || envoyer(t, s + FRAPPE_S, FIN | canal, note, 64)) return;
    Piste& p = pistes_[static_cast<std::size_t>(t)];
    p.canal = canal;
    p.sonnent.mettre(note, true);
    p.a_finir.mettre(note, true);
}

}  // namespace atelier::sequence
