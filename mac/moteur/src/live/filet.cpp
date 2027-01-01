// TakoTakt Atelier : le filet (voir filet.h).
#include "live/filet.h"

#include <algorithm>
#include <cmath>
#include <vector>

#include "mixage/fondu.h"

namespace atelier::live {

namespace {

constexpr double FONDU_S = 0.005;
// Un effet posé en jouant décale le morceau d'autant (Atelier::aligner) : ce n'est pas un saut. Au-delà, si.
constexpr double SAUT_S = 0.020;
// Passé l'arrêt, ce qui finit de sonner ; puis plus rien ne s'écrit : la dernière boucle reste là, à prendre.
constexpr double FINIT_S = 1;
constexpr int CROCHES_PAR_MESURE = 8, ATTENTE_MAX = 16384 - TOUR;
constexpr double VOLUME_MIN = 0.05;             // un général presque fermé ne se défait pas jusqu'au bout

constexpr std::size_t z(int i) noexcept { return static_cast<std::size_t>(i); }

}  // namespace

void Filet::preparer(double frequence) {
    frequence_ = frequence;
    pas_ = 1 / (FONDU_S * frequence);
    const auto taille = static_cast<std::size_t>(SECONDES * frequence);
    if (taille != taille_) t_ = std::make_unique<std::atomic<float>[]>(2 * taille);
    taille_ = taille;
    attente_.preparer(2, ATTENTE_MAX, frequence);
    trames_.store(0, std::memory_order_relaxed);
    nombre_.store(0, std::memory_order_relaxed);
    en_cours_.store(0, std::memory_order_relaxed);
    joue_.store(false, std::memory_order_relaxed);
    part_ = 0;
    reste_ = 0;
}

void Filet::a_l_entree(const double* gauche, const double* droite, int retard) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < TOUR; i++) {
        entre_[0][i] = gauche[i];
        entre_[1][i] = droite[i];
    }
    attente_.viser(retard);
    double* canaux[2] = {entre_[0], entre_[1]};
    attente_.passer(canaux, TOUR);
}

// Les croches qui tombent dans ce tour : la première trame qui n'est pas avant elles, comme le séquenceur
// (Sequenceur::instant).
void Filet::situer(double noires, double tempo) noexcept [[clang::nonblocking]] {
    const double ici = 2 * noires, par_trame = 2 * tempo / (60 * frequence_);
    const bool suit = joue_.load(std::memory_order_relaxed) && tempo == tempo_ && std::fabs(ici - attendue_) <= SAUT_S * frequence_ * par_trame;
    if (!suit) {
        serie_++;
        prochaine_ = static_cast<std::int64_t>(std::ceil(ici - 1e-6 * par_trame));
        premiere_.store(prochaine_, std::memory_order_relaxed);
        tempo_vu_.store(tempo, std::memory_order_relaxed);
        en_cours_.store(serie_, std::memory_order_release);
    }
    const std::uint64_t trame = trames_.load(std::memory_order_relaxed);
    for (;; prochaine_++) {
        const double dans = std::max(std::ceil((static_cast<double>(prochaine_) - ici) / par_trame - 1e-6), 0.0);
        if (dans >= TOUR) break;
        const std::uint64_t n = nombre_.load(std::memory_order_relaxed);
        Marque& m = marques_[static_cast<std::size_t>(n % MARQUES)];
        m.croche.store(prochaine_, std::memory_order_relaxed);
        m.trame.store(trame + static_cast<std::uint64_t>(dans), std::memory_order_relaxed);
        m.serie.store(serie_, std::memory_order_relaxed);
        nombre_.store(n + 1, std::memory_order_release);
    }
    attendue_ = ici + TOUR * par_trame;
    tempo_ = tempo;
    ici_.store(attendue_, std::memory_order_relaxed);
}

void Filet::ecrire(bool lecture, double noires, double tempo, double volume, bool gestes) noexcept [[clang::nonblocking]] {
    if (taille_ == 0) return;
    if (lecture && tempo > 0) {
        situer(noires, tempo);
        reste_ = static_cast<int>(FINIT_S * frequence_);
    }
    joue_.store(lecture, std::memory_order_relaxed);
    const double defait = 1 / std::max(volume, VOLUME_MIN), pas_du_gain = (defait - gain_) / TOUR;
    if (reste_ <= 0) {
        part_ = gestes ? 1 : 0;
        gain_ = defait;
        return;
    }
    const std::uint64_t trame = trames_.load(std::memory_order_relaxed);
    auto p = static_cast<std::size_t>(trame % taille_);
    for (int i = 0; i < TOUR; i++) {
        part_ = gestes ? std::min(1.0, part_ + pas_) : std::max(0.0, part_ - pas_);
        gain_ += pas_du_gain;
        const double k = mixage::doux(part_);
        for (int c = 0; c < 2; c++) {
            const double y = k <= 0 ? entre_[c][i] : entre_[c][i] + k * (gain_ * sorti_[c][i] - entre_[c][i]);
            t_[2 * p + z(c)].store(static_cast<float>(y), std::memory_order_relaxed);
        }
        if (++p == taille_) p = 0;
    }
    gain_ = defait;
    if (!lecture) reste_ -= TOUR;
    trames_.store(trame + TOUR, std::memory_order_release);
}

Attrapee Filet::attraper(int mesures, int tranche) const {
    Attrapee a;
    if (tranche >= 0) return a;                 // (le contrat ; les pistes viennent après)
    a.mesures = std::clamp(mesures, 1, MESURES_MAX);
    a.frequence = frequence_;
    const bool joue = joue_.load(std::memory_order_relaxed);
    const std::int64_t il_faut = a.mesures * CROCHES_PAR_MESURE;
    a.manque = static_cast<double>(il_faut) / 2;

    const std::uint32_t en_cours = en_cours_.load(std::memory_order_acquire);
    if (en_cours == 0) return a;                // rien n'a joué
    a.tempo = tempo_vu_.load(std::memory_order_relaxed);
    a.suite = joue ? Attrapee::Suite::trop_tot : Attrapee::Suite::a_l_arret;
    if (joue) {
        // La première barre de la série, et tant de mesures après elle ; d'où l'on en est.
        const auto premiere = static_cast<double>(premiere_.load(std::memory_order_relaxed));
        const double il_reste = std::ceil(premiere / CROCHES_PAR_MESURE) * CROCHES_PAR_MESURE + static_cast<double>(il_faut) - ici_.load(std::memory_order_relaxed);
        a.manque = std::max(il_reste, 0.0) / 2;
    }

    // Ses marques, de la plus vieille à la plus jeune. (Le fil du son en pose d'autres pendant ce temps : une croche dure un
    // huitième de seconde au moins, celles qu'on lit sont à l'abri.)
    struct Vue {
        std::int64_t croche;
        std::uint64_t trame;
    };
    std::vector<Vue> vues;
    const std::uint64_t n = nombre_.load(std::memory_order_acquire);
    for (std::uint64_t k = std::min(n, MARQUES - 8); k > 0; k--) {
        const Marque& m = marques_[static_cast<std::size_t>((n - k) % MARQUES)];
        if (m.serie.load(std::memory_order_relaxed) == en_cours) vues.push_back({m.croche.load(std::memory_order_relaxed), m.trame.load(std::memory_order_relaxed)});
    }

    // La dernière barre de mesure dont la suite immédiate est déjà écrite.
    const std::uint64_t ecrites = trames_.load(std::memory_order_acquire);
    std::size_t fin = vues.size();
    while (fin > 0 && (vues[fin - 1].croche % CROCHES_PAR_MESURE != 0 || vues[fin - 1].trame + Attrapee::MARGE > ecrites)) fin--;
    const auto recul = static_cast<std::size_t>(il_faut);
    if (fin <= recul) return a;
    const Vue* barres = &vues[fin - 1 - recul];
    const std::uint64_t debut = barres[0].trame, bout = barres[recul].trame;
    if (debut + taille_ < ecrites + TOUR || bout <= debut) {
        a.suite = Attrapee::Suite::trop_lent;
        return a;
    }

    constexpr std::uint64_t MARGE = Attrapee::MARGE;
    const auto longueur = static_cast<std::size_t>(bout - debut + 2 * MARGE);
    for (int c = 0; c < 2; c++) a.cotes[c].assign(longueur, 0);
    for (std::size_t i = 0; i < longueur; i++) {
        // Ce qui précède la première trame, ou que le tampon n'a déjà plus : du silence.
        if (debut + i < MARGE || debut + i - MARGE + taille_ < ecrites + TOUR) continue;
        const auto p = static_cast<std::size_t>((debut + i - MARGE) % taille_);
        for (int c = 0; c < 2; c++) a.cotes[c][i] = t_[2 * p + z(c)].load(std::memory_order_relaxed);
    }
    // Pendant la copie, le fil du son a pu rattraper ce qu'on lisait : il lui faudrait une demi-seconde.
    if (trames_.load(std::memory_order_acquire) > debut + taille_) {
        for (auto& cote : a.cotes) cote.clear();
        return a;
    }
    for (int k = 0; k <= Attrapee::TRANCHES; k++) a.coupes[z(k)] = static_cast<std::size_t>(barres[k * a.mesures].trame - debut) + MARGE;
    a.mesure = barres[0].croche / CROCHES_PAR_MESURE;
    a.suite = Attrapee::Suite::faite;
    a.manque = 0;
    return a;
}

}  // namespace atelier::live
