// TakoTakt Atelier : ce qui arrive du dehors (voir direct.h).
#include "sequence/direct.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>

#include "noyau/bloc.h"

namespace atelier::sequence {

namespace {

constexpr double IMPULSIONS_PAS = IMPULSIONS_NOIRE / 4;

// Ce que le séquenceur presse ou retient pour rejoindre l'horloge : un quart au plus. Loin d'elle, en quatre
// impulsions ; tout près, en un temps, pour que le tremblement qui reste ne passe pas dans les notes.
constexpr double PRESSE_MAX = 0.25;
constexpr double PRES = 0.25;           // en impulsions
// Plus loin que cela au départ (la carte dormait), on saute à la bonne place.
constexpr double LOIN = 12;

}  // namespace

void Direct::repartir(double frequence, std::uint32_t carte, std::uint32_t moteur) noexcept {
    ancre_.repartir(frequence);
    carte_ = carte;
    retard_ = carte_ + moteur;
    passes_.fill({});
    // Ce qui attendait une trame de l'ancienne carte se fait tout de suite.
    for (int i = 0; i < nb_prevus_; i++) prevus_[static_cast<std::size_t>(i)].trame = 0;
}

void Direct::oublier() noexcept {
    Recu r;
    while (recus_.tirer(r)) {}
    while (notees_.tirer(r)) {}
    dehors_.oublier();
    etat_.store(Horloge::aucune, std::memory_order_relaxed);
}

void Direct::avancer(Sequenceur& seq, std::uint64_t trame, FileEvenements& file) noexcept [[clang::nonblocking]] {
    const Place debut = seq.place();
    passes_[trame / TOUR % PASSES] = {trame, debut.pas - debut.decompte / IMPULSIONS_PAS, 1 / (seq.par_impulsion() * IMPULSIONS_PAS),
                                    debut.avance() ? 0 : debut.pas, debut.lecture};

    // Un pad frappé à la main sur un fût coupé se tait, comme ses pas : son kit, lui, ne sait pas qu'il
    // l'est. L'événement garde sa place dans la file, et ne va à personne.
    for (std::uint32_t i = 0; i < file.nombre; i++) {
        Evenement& e = file.place[i];
        if (e.sorte == Sorte::Frappe && e.rang < FUTS && !seq.fut_joue(e.tranche, e.rang)) e.tranche = reg::tranche::morceau;
    }

    prendre(seq, trame);
    std::uint32_t fait = 0;
    const auto jusqu_a = [&](std::uint32_t quand) noexcept [[clang::nonblocking]] {
        if (quand <= fait) return;
        const std::uint32_t avant = file.nombre;
        seq.avancer(quand - fait, file);
        for (std::uint32_t i = avant; i < file.nombre; i++) file.place[i].quand += fait;
        fait = quand;
    };
    const auto ici = static_cast<std::int64_t>(trame);
    int k = 0;
    for (; k < nb_prevus_ && prevus_[static_cast<std::size_t>(k)].trame < ici + TOUR; k++) {
        const Prevu& p = prevus_[static_cast<std::size_t>(k)];
        jusqu_a(static_cast<std::uint32_t>(std::max<std::int64_t>(p.trame - ici, 0)));
        faire(seq, p, trame, file, fait);
    }
    if (k > 0) {
        std::copy(prevus_.begin() + k, prevus_.begin() + nb_prevus_, prevus_.begin());
        nb_prevus_ -= k;
    }
    jusqu_a(TOUR);
    dehors_.tour(seq, trame, ancre_, retard_, file);
    emettre(seq, trame);
}

std::int64_t Direct::quand_de(const Recu& r, std::uint64_t trame) const noexcept [[clang::nonblocking]] {
    const auto ici = static_cast<std::int64_t>(trame);
    if (r.heure == 0) return ici;
    const double t = ancre_.trame_a(ancre_.secondes(r.heure)) + attente();
    // Une heure folle, loin devant : le message n'attend pas.
    return t < static_cast<double>(trame) + ancre_.frequence() ? static_cast<std::int64_t>(std::floor(t)) : ici;
}

// Ce qui vient d'arriver : chaque note prend sa trame, et l'horloge se suit.
void Direct::prendre(Sequenceur& seq, std::uint64_t trame) noexcept [[clang::nonblocking]] {
    Recu r;
    const Morceau* m = seq.morceau();
    const bool externe = m != nullptr && m->externe;
    if (m != nullptr) suiveur_.supposer(60 / (m->tempo * IMPULSIONS_NOIRE));
    bool battue = false;
    while (recus_.tirer(r)) {
        const std::int64_t quand = quand_de(r, trame);
        switch (r.quoi) {
            case Recu::Quoi::note:
            case Recu::Quoi::frappe:
                if (quand < static_cast<std::int64_t>(trame)) tardives_.fetch_add(1, std::memory_order_relaxed);
                prevoir({quand, r});
                dire(r, true, trame);
                break;
            case Recu::Quoi::horloge:
                if (!externe) break;
                battre(seq, r);
                battue = true;
                break;
            case Recu::Quoi::depart:
                if (externe) depart_ = 0;
                break;
            case Recu::Quoi::reprise:
                if (externe) depart_ = reprise_;
                break;
            case Recu::Quoi::place:
                if (externe) reprise_ = static_cast<std::int64_t>(r.place * IMPULSIONS_PAS);
                break;
            case Recu::Quoi::arret:
                if (!externe) break;
                // La prochaine impulsion sera celle d'après la dernière reçue.
                if (suit_) reprise_ = std::max<std::int64_t>(suiveur_.recues() + decalage_, 0);
                depart_ = -1;
                prevoir({quand, r});
                break;
        }
    }
    while (notees_.tirer(r)) dire(r, false, trame);

    // L'horloge s'est tue : on ne sait plus où elle en est.
    const bool bat = externe && suiveur_.recues() > 0 && ancre_.seconde_a(static_cast<double>(trame)) - suiveur_.derniere() < Suiveur::TROU_S;
    if (!bat || !seq.place().avance()) {
        if (suit_ && !bat && externe) {
            reprise_ = std::max<std::int64_t>(suiveur_.recues() + decalage_, 0);
            seq.arreter();
        }
        suit_ = false;
        // Tant qu'un départ attend sa trame, le tempo reçu est déjà le bon.
        if (!bat) seq.mener(0, 0);
    }
    if (bat && battue) suivre(seq, trame);
    etat_.store(!bat ? Horloge::aucune : (suit_ ? Horloge::suivie : Horloge::recue), std::memory_order_relaxed);
    tempo_.store(bat ? tempo_dit_ : 0, std::memory_order_relaxed);
}

void Direct::prevoir(const Prevu& p) noexcept [[clang::nonblocking]] {
    if (nb_prevus_ >= PREVUS) {
        tardives_.fetch_add(1, std::memory_order_relaxed);
        return;
    }
    // À la même trame, dans l'ordre où ils sont arrivés.
    int i = nb_prevus_++;
    for (; i > 0 && prevus_[static_cast<std::size_t>(i - 1)].trame > p.trame; i--)
        prevus_[static_cast<std::size_t>(i)] = prevus_[static_cast<std::size_t>(i - 1)];
    prevus_[static_cast<std::size_t>(i)] = p;
}

void Direct::faire(Sequenceur& seq, const Prevu& p, std::uint64_t trame, FileEvenements& file, std::uint32_t quand) noexcept [[clang::nonblocking]] {
    Evenement e;
    e.quand = quand;
    e.tranche = p.recu.tranche;
    e.valeur = p.recu.velocite;
    e.a_la_main = true;
    switch (p.recu.quoi) {
        case Recu::Quoi::note:
            e.sorte = p.recu.velocite > 0 ? Sorte::NoteJouee : Sorte::NoteRelachee;
            e.note = p.recu.note;
            file.ajouter(e);
            break;
        case Recu::Quoi::frappe:
            e.sorte = Sorte::Frappe;
            e.rang = p.recu.note;
            if (p.recu.velocite > 0 && seq.fut_joue(p.recu.tranche, p.recu.note)) file.ajouter(e);
            break;
        case Recu::Quoi::arret:
            seq.arreter();
            suit_ = false;
            break;
        case Recu::Quoi::depart: {
            // La carte dormait : ce qui aurait dû sonner depuis est perdu, on entre à la bonne place.
            const double juste = suiveur_.place_a(ancre_.seconde_a(static_cast<double>(trame + quand) + retard_)) + static_cast<double>(decalage_);
            const auto impulsion = static_cast<double>(p.impulsion);
            if (juste - impulsion > LOIN) seq.reprendre(std::ceil(juste));
            else seq.reprendre(impulsion);
            suit_ = true;
            break;
        }
        default: break;
    }
}

// Où en était ce qu'on entendait quand la note a été jouée.
void Direct::dire(const Recu& r, bool midi, std::uint64_t trame) noexcept [[clang::nonblocking]] {
    NoteDite n;
    n.tranche = r.tranche;
    n.note = r.note;
    n.velocite = r.velocite;
    n.midi = midi;
    const double joue = r.heure != 0 ? ancre_.trame_a(ancre_.secondes(r.heure)) : static_cast<double>(trame);
    const double t = std::max(joue - retard_, 0.0);
    const Passe& p = passes_[static_cast<std::uint64_t>(t) / TOUR % PASSES];
    const Passe& ici = passes_[trame / TOUR % PASSES];
    // Jouée avec le premier temps, un peu avant de l'entendre : elle est du départ, déjà décidé. (Et si l'on ne
    // sait plus où l'on en était, la place d'ici fait l'affaire.)
    const bool connue = p.trame == static_cast<std::uint64_t>(t) / TOUR * TOUR;
    const Passe& ou = connue && (p.lecture || !ici.lecture) ? p : ici;
    n.lecture = ou.lecture;
    n.pas = ou.pas;
    if (ou.lecture) {
        const double pas = ou.pas + (t - static_cast<double>(ou.trame)) * ou.par_trame;
        n.lecture = pas > ou.depart - 1;
        n.pas = std::max(pas, ou.depart);
    }
    dites_.pousser(n);
}

// Une impulsion reçue. Un départ qui attendait tombe avec elle.
void Direct::battre(Sequenceur& seq, const Recu& r) noexcept [[clang::nonblocking]] {
    const double s = ancre_.secondes(r.heure);
    suiveur_.impulsion(s);
    if (depart_ < 0) return;
    // Celle-ci est la dernière reçue : son numéro est recues() − 1.
    decalage_ = depart_ - (suiveur_.recues() - 1);
    Prevu p;
    p.trame = static_cast<std::int64_t>(std::floor(ancre_.trame_a(s) + attente()));
    p.recu = r;
    p.recu.quoi = Recu::Quoi::depart;
    p.impulsion = depart_;
    prevoir(p);
    depart_ = -1;
    if (seq.place().lecture) {
        seq.arreter();
        suit_ = false;
    }
}

// Rejoindre l'horloge : ce qu'on entendra de cette trame doit être à la place que l'horloge aura alors.
void Direct::suivre(Sequenceur& seq, std::uint64_t trame) noexcept [[clang::nonblocking]] {
    const double periode = suiveur_.periode() * ancre_.frequence();
    // Le tempo qu'on montre, et que suivent les effets : il ne bouge pas pour un tremblement.
    if (std::fabs(suiveur_.tempo() - tempo_dit_) > 0.03) tempo_dit_ = suiveur_.tempo();
    const Place p = seq.place();
    double presse = 0;
    if (p.avance()) {
        const double ici = p.pas * IMPULSIONS_PAS;
        const double brute = suiveur_.place_a(ancre_.seconde_a(static_cast<double>(trame) + retard_));
        // On jouait déjà quand elle est arrivée : la place la plus proche est la bonne.
        if (!suit_) decalage_ = static_cast<std::int64_t>(std::llround(ici - brute));
        suit_ = true;
        const double ecart = brute + static_cast<double>(decalage_) - ici;
        presse = std::clamp(ecart / (std::fabs(ecart) > PRES ? 4 : IMPULSIONS_NOIRE), -PRESSE_MAX, PRESSE_MAX);
    }
    seq.mener(periode / (1 + presse), tempo_dit_);
}

// L'horloge à envoyer, comme la DS : une impulsion par vingt-quatrième de noire pendant la lecture, le départ et
// l'arrêt ; chacune à l'heure où on l'entend ici. Elle ne se renvoie pas quand on en suit une autre.
void Direct::emettre(const Sequenceur& seq, std::uint64_t trame) noexcept [[clang::nonblocking]] {
    const Morceau* m = seq.morceau();
    if (m == nullptr || !m->envoi_horloge || m->externe || !envoie_.load(std::memory_order_relaxed)) {
        departs_ = seq.departs();
        prochaine_ = -1;
        return;
    }
    const Place p = seq.place();
    const double fin = static_cast<double>(trame + TOUR), ici = p.pas * IMPULSIONS_PAS;
    const auto heure_de = [&](double place) noexcept [[clang::nonblocking]] {
        return ancre_.seconde_a(fin + (place - ici) * seq.par_impulsion() + retard_);
    };
    if (seq.departs() != departs_ && p.avance()) {
        departs_ = seq.departs();
        prochaine_ = static_cast<std::int64_t>(std::llround(ici - TOUR / seq.par_impulsion()));
        const double s = heure_de(static_cast<double>(prochaine_));
        // Un départ du début se dit d'un mot ; d'ailleurs, il faut dire d'où.
        if (prochaine_ > 0) emettre(s, 0xF2, static_cast<int>(static_cast<double>(prochaine_) / IMPULSIONS_PAS));
        emettre(s, prochaine_ > 0 ? 0xFB : 0xFA);
    }
    if (!p.avance()) {
        if (prochaine_ >= 0) emettre(ancre_.seconde_a(static_cast<double>(trame) + retard_), 0xFC);
        prochaine_ = -1;
        return;
    }
    // L'envoi vient d'être allumé, en pleine lecture : l'horloge part de là, sans départ.
    if (prochaine_ < 0) prochaine_ = static_cast<std::int64_t>(std::ceil(ici));
    // Le morceau finit de lui-même : l'impulsion de sa fin ne part pas, l'autre machine y jouerait la mesure d'après.
    const double jusqu_a = ancre_.seconde_a(fin + retard_) + AVANCE_S;
    for (; static_cast<double>(prochaine_) < seq.fin() && heure_de(static_cast<double>(prochaine_)) < jusqu_a; prochaine_++)
        emettre(heure_de(static_cast<double>(prochaine_)), 0xF8);
}

void Direct::emettre(double s, std::uint8_t etat, int place) noexcept [[clang::nonblocking]] {
    // Jamais avant ce qui est déjà parti : un arrêt suit les impulsions envoyées d'avance.
    envoyee_ = std::max(envoyee_, s);
    materiel::MessageMidi m;
    m.heure = ancre_.heure(envoyee_);
    m.octets[0] = etat;
    m.nombre = place < 0 ? 1 : 3;
    if (place >= 0) {
        m.octets[1] = static_cast<std::uint8_t>(place & 0x7F);
        m.octets[2] = static_cast<std::uint8_t>(place >> 7 & 0x7F);
    }
    a_envoyer_.pousser(m);
}

}  // namespace atelier::sequence
