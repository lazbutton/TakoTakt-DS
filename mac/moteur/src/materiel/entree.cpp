// TakoTakt Atelier : ce que les entrées ont en commun (voir entree.h), et la lecture en direct de ce qui entre.
//
// Lire en direct, d'une carte à l'autre. On lit le ruban à une distance fixe de l'heure : ce qui est entré il y a « recul »
// secondes, assez pour que le tampon qui le porte soit arrivé à coup sûr. Deux ancres (ancre.h) disent, l'une, quelle trame
// de la sortie est demandée à quelle heure, l'autre quelle trame de l'entrée est entrée à quelle heure ; la lecture avance à
// leur rapport, et se recale sans à-coup : un centième de demi-ton au plus.
#include "materiel/entree.h"

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <numbers>
#include <thread>
#include <vector>

#include <TargetConditionals.h>

#include "materiel/ancre.h"
#include "materiel/chrono.h"
#include "materiel/entree_essai.h"
#if TARGET_OS_OSX
#include "materiel/entree_coreaudio.h"
#else
#include "materiel/entree_poussee.h"
#endif
#include "noyau/outils.h"

namespace atelier::materiel {

namespace {

constexpr std::size_t z(int i) noexcept { return static_cast<std::size_t>(i); }

constexpr double MARGE_S = 0.001;           // ce dont un tampon peut être en retard sur les autres
constexpr double PENTE = 1.0 / 96;          // s'éteindre et revenir : 2 ms à 48 kHz
constexpr double RECALER_S = 1;             // un écart se rattrape en ce temps
constexpr double GLISSE_MAX = 6e-5;         // et jamais plus vite : un dixième de centième de ton
constexpr double SAUT_S = 0.005;            // plus loin que cela, on s'éteint et on reprend à la bonne place

// L'heure de l'entrée, telle que la publie son fil : trois nombres qui vont ensemble.
class Partagee {
public:
    void dire(double trame, double seconde, double cadence) noexcept [[clang::nonblocking]] {
        const std::uint32_t t = tour_.load(std::memory_order_relaxed);
        tour_.store(t + 1, std::memory_order_relaxed);
        std::atomic_thread_fence(std::memory_order_release);
        trame_.store(trame, std::memory_order_relaxed);
        seconde_.store(seconde, std::memory_order_relaxed);
        cadence_.store(cadence, std::memory_order_relaxed);
        tour_.store(t + 2, std::memory_order_release);
    }
    // Faux : rien n'est dit, ou l'autre fil écrit en ce moment. On garde ce qu'on savait.
    bool lire(Droite& d) const noexcept [[clang::nonblocking]] {
        const std::uint32_t t = tour_.load(std::memory_order_acquire);
        if (t == 0 || t % 2 != 0) return false;
        const Droite lue{trame_.load(std::memory_order_relaxed), seconde_.load(std::memory_order_relaxed), cadence_.load(std::memory_order_relaxed)};
        std::atomic_thread_fence(std::memory_order_acquire);
        if (tour_.load(std::memory_order_relaxed) != t) return false;
        d = lue;
        return true;
    }

private:
    std::atomic<std::uint32_t> tour_{0};
    std::atomic<double> trame_{0}, seconde_{0}, cadence_{48000};
};

// Un sinus cardinal arrêté : lire le ruban entre deux trames, ou à une autre fréquence.
class Lecteur {
public:
    // « pas » : les trames de l'entrée pour une de la sortie.
    void preparer(double pas) {
        const double serre = std::max(pas, 1.0);
        moitie_ = static_cast<int>(std::ceil(ZEROS * serre));
        filtre_.resize(z((PLACES + 1) * 2 * moitie_));
        const double bande = BANDE / serre;
        for (int p = 0; p <= PLACES; p++) {
            double somme = 0;
            float* w = &filtre_[z(p * 2 * moitie_)];
            for (int j = 0; j < 2 * moitie_; j++) {
                const double x = j - (moitie_ - 1) - static_cast<double>(p) / PLACES, u = x / moitie_;
                const double sinc = x == 0 ? 1 : std::sin(std::numbers::pi * bande * x) / (std::numbers::pi * bande * x);
                // Blackman-Harris : −92 dB à côté.
                const double a = std::numbers::pi * (u + 1);
                const double f = std::fabs(u) >= 1 ? 0 : 0.35875 - 0.48829 * std::cos(a) + 0.14128 * std::cos(2 * a) - 0.01168 * std::cos(3 * a);
                w[j] = static_cast<float>(bande * sinc * f);
                somme += static_cast<double>(w[j]);
            }
            // Le continu passe tel quel, où qu'on lise.
            for (int j = 0; j < 2 * moitie_; j++) w[j] = static_cast<float>(static_cast<double>(w[j]) / somme);
        }
    }
    int moitie() const noexcept [[clang::nonblocking]] { return moitie_; }
    void lire(const Ruban& r, double ou, double* y) const noexcept [[clang::nonblocking]] {
        const double entier = std::floor(ou), p = (ou - entier) * PLACES, pe = std::floor(p);
        const auto part = static_cast<float>(p - pe);
        const float* w = &filtre_[static_cast<std::size_t>(pe) * z(2 * moitie_)];
        const auto premiere = static_cast<std::uint64_t>(entier) - static_cast<std::uint64_t>(moitie_ - 1);
        for (int c = 0; c < r.canaux(); c++) {
            double s = 0;
            for (int j = 0; j < 2 * moitie_; j++) {
                const float k = w[j] + part * (w[j + 2 * moitie_] - w[j]);
                s += static_cast<double>(k * r.lire(c, premiere + static_cast<std::uint64_t>(j)));
            }
            y[c] = s;
        }
        if (r.canaux() == 1) y[1] = y[0];
    }

private:
    static constexpr int PLACES = 256, ZEROS = 16;
    static constexpr double BANDE = 0.94;
    int moitie_ = ZEROS;
    std::vector<float> filtre_;
};

// Une entrée ouverte : tout ce qui part avec elle.
struct Flux {
    explicit Flux(const EntreeOuverte& e) : ruban(e.frequence, static_cast<int>(e.canaux)) { ancre.repartir(e.frequence); }
    Ruban ruban;
    Partagee heure;
    Ancre ancre;                                // au fil de l'entrée
    std::uint64_t serie = 0;
    std::atomic<double> age{0};                 // entre la dernière trame d'un tampon et le moment où il arrive, au pire
    std::atomic<std::uint32_t> bloc{0};         // le plus long tampon vu
    std::atomic<float> crete[2] = {0, 0};
};

}  // namespace

struct Arrivee::Dedans {
    EntreeOuverte entree;
    Ouverte sortie;
    std::unique_ptr<Flux> garde;
    // L'un et l'autre fil du son y prennent le flux, et disent qu'ils y sont : fermer() les attend.
    std::atomic<Flux*> flux{nullptr};
    std::atomic<int> dedans{0};
    std::atomic<int> retard{0};
    std::atomic<int> a_l_entree{0};           // la part de l'entrée
    std::atomic<std::uint32_t> manques{0};

    // Au fil du son de la sortie.
    Lecteur lecteur;                            // préparé quand il ne tourne pas, ou qu'aucun flux n'est posé
    Ancre ancre;
    Flux* de = nullptr;                         // le flux dont on a la place
    Droite entrant;
    double demandees = 0;                       // les trames demandées par la carte depuis son ouverture
    double lues = 0;                            // et celles qu'on a lues, sur le même compte
    double recul = 0;                           // en secondes
    double place = 0, pas = 1;                  // où l'on en est dans le ruban
    bool place_connue = false;
    double gain = 0;
    double derniere[2] = {0, 0};
    std::size_t bloc = 0;                       // le plus long appel vu
    std::uint64_t avance = 0;                   // de l'appel à la sortie, en tops ; 0 : la carte ne le dit pas

    Flux* entrer() noexcept [[clang::nonblocking]] {
        dedans.fetch_add(1, std::memory_order_seq_cst);
        return flux.load(std::memory_order_seq_cst);
    }
    void sortir() noexcept [[clang::nonblocking]] { dedans.fetch_sub(1, std::memory_order_release); }

    void preparer() { lecteur.preparer(entree.frequence / std::max(sortie.frequence, 8000.0)); }

    // De quoi ne jamais lire ce qui n'est pas encore arrivé : le bloc que la carte demande d'un coup, et un tour de plus ; le
    // tampon de l'entrée, et le temps qu'il met ; ce que le filtre lit d'avance.
    double recul_voulu(const Flux& f) const noexcept [[clang::nonblocking]] {
        const double fe = f.ruban.frequence(), fs = ancre.frequence();
        const std::uint32_t tampon = std::max(f.bloc.load(std::memory_order_relaxed), entree.bloc);
        return (static_cast<double>(bloc) + 64) / fs + (static_cast<double>(tampon) + lecteur.moitie()) / fe + std::max(f.age.load(std::memory_order_relaxed), 0.0) + MARGE_S;
    }
    void dire_le_retard() noexcept [[clang::nonblocking]] {
        const double fs = ancre.frequence();
        const double dehors = avance != 0 ? ancre.secondes(avance) * fs + sortie.apres : static_cast<double>(sortie.retard);
        const double sien = (recul + entree.retard / entree.frequence) * fs;
        retard.store(static_cast<int>(std::lround(sien + dehors)), std::memory_order_relaxed);
        a_l_entree.store(static_cast<int>(std::lround(sien)), std::memory_order_relaxed);
    }
};

Arrivee::Arrivee() : d_(std::make_unique<Dedans>()) {}
Arrivee::~Arrivee() { fermer(); }

bool Arrivee::ouverte() const noexcept [[clang::nonblocking]] { return d_->flux.load(std::memory_order_acquire) != nullptr; }
int Arrivee::retard() const noexcept [[clang::nonblocking]] { return ouverte() ? d_->retard.load(std::memory_order_relaxed) : 0; }
int Arrivee::retard_d_entree() const noexcept [[clang::nonblocking]] { return ouverte() ? d_->a_l_entree.load(std::memory_order_relaxed) : 0; }
const Ruban* Arrivee::ruban() const noexcept { return d_->garde ? &d_->garde->ruban : nullptr; }
const EntreeOuverte& Arrivee::entree() const noexcept { return d_->entree; }
std::uint32_t Arrivee::manques() const noexcept { return d_->manques.load(std::memory_order_relaxed); }

void Arrivee::ouvrir(const EntreeOuverte& entree) {
    fermer();
    Dedans& d = *d_;
    d.entree = entree;
    d.preparer();
    d.garde = std::make_unique<Flux>(entree);
    // Ce qu'on en sait avant qu'elle ne parle ; le premier appel de la carte dira mieux.
    d.retard.store(static_cast<int>(d.sortie.retard + d.sortie.bloc + (entree.retard + entree.bloc) * std::max(d.sortie.frequence, 1.0) / entree.frequence), std::memory_order_relaxed);
    d.a_l_entree.store(static_cast<int>((entree.retard + entree.bloc) * std::max(d.sortie.frequence, 1.0) / entree.frequence), std::memory_order_relaxed);
    d.flux.store(d.garde.get(), std::memory_order_seq_cst);
}

void Arrivee::fermer() {
    Dedans& d = *d_;
    if (!d.garde) return;
    d.flux.store(nullptr, std::memory_order_seq_cst);
    while (d.dedans.load(std::memory_order_seq_cst) != 0) std::this_thread::sleep_for(std::chrono::microseconds(200));
    d.garde.reset();
}

void Arrivee::sortie(const Ouverte& sortie) {
    Dedans& d = *d_;
    d.sortie = sortie;
    if (d.garde) d.preparer();
    d.ancre.repartir(sortie.frequence);
    d.demandees = d.lues = 0;
    d.de = nullptr;
    d.bloc = 0;
    d.avance = 0;
    d.gain = 0;
    d.derniere[0] = d.derniere[1] = 0;
}

std::array<float, 2> Arrivee::prendre_la_crete() noexcept {
    if (!d_->garde) return {0, 0};
    return {d_->garde->crete[0].exchange(0, std::memory_order_relaxed), d_->garde->crete[1].exchange(0, std::memory_order_relaxed)};
}

void Arrivee::recevoir(const float* gauche, const float* droite, std::size_t saut, std::size_t n, std::uint64_t heure, std::uint64_t arrive) noexcept
    [[clang::nonblocking]] {
    Dedans& d = *d_;
    if (Flux* const f = d.entrer(); f != nullptr && n > 0) {
        for (int c = 0; c < 2; c++) {
            const float* x = c == 0 ? gauche : droite;
            float crete = 0;
            for (std::size_t i = 0; i < n; i++) crete = std::max(crete, std::fabs(x[i * saut]));
            if (std::isfinite(crete) && crete > f->crete[c].load(std::memory_order_relaxed)) f->crete[c].store(crete, std::memory_order_relaxed);
        }
        if (n > f->bloc.load(std::memory_order_relaxed)) f->bloc.store(static_cast<std::uint32_t>(n), std::memory_order_relaxed);
        f->ruban.ecrire(gauche, droite, saut, n, heure);
        // La place du tampon dans le ruban, un trou compris.
        const double premiere = static_cast<double>(f->ruban.ecrites() - n);
        if (const std::uint64_t serie = f->ruban.serie(); serie != f->serie) {
            f->serie = serie;
            f->ancre.repartir(f->ruban.frequence());
        }
        f->ancre.bloc(heure, premiere, static_cast<std::uint32_t>(n));
        const double s = f->ancre.seconde_a(premiere);
        f->heure.dire(premiere, s, 48000 / (f->ancre.seconde_a(premiere + 48000) - s));
        const double age = f->ancre.secondes(arrive != 0 ? arrive : tops_horloge()) - s - static_cast<double>(n) / f->ruban.frequence();
        // Un réveil très en retard n'allonge pas le retard pour toujours : au plus, ce que prend un tampon de plus.
        const double borne = std::min(age, 0.05);
        if (borne > f->age.load(std::memory_order_relaxed)) f->age.store(borne, std::memory_order_relaxed);
    }
    d.sortir();
}

void Arrivee::demande(std::uint64_t heure, std::size_t n, std::uint64_t sort) noexcept [[clang::nonblocking]] {
    Dedans& d = *d_;
    // Entre l'appel et la sortie, la carte met toujours le même temps : celui du premier appel. L'heure de l'appel s'en déduit, sans
    // le retard du réveil.
    if (sort != 0) {
        if (d.avance == 0) d.avance = sort > heure ? sort - heure : 1;
        heure = sort - d.avance;
    }
    d.ancre.bloc(heure, d.demandees, static_cast<std::uint32_t>(n));
    const double ici = d.demandees;
    d.demandees += static_cast<double>(n);
    d.bloc = std::max(d.bloc, n);
    if (Flux* const f = d.entrer(); f != nullptr && f->heure.lire(d.entrant)) {
        // Les tours ne tombent pas juste sur les appels : la lecture suit le compte de la carte, à un tour près. Plus loin, elle
        // s'était arrêtée, et reprend ici.
        if (std::fabs(d.lues - ici) > 64.5) {
            d.lues = ici;
            d.place_connue = false;
        }
        if (d.de != f) {
            d.de = f;
            d.recul = 0;
            d.place_connue = false;
        }
        // Il s'allonge s'il le faut ; il ne raccourcit que sur une entrée neuve.
        if (const double voulu = d.recul_voulu(*f); voulu > d.recul) {
            d.recul = voulu + MARGE_S / 2;
            d.place_connue = false;
            d.dire_le_retard();
        }
        const double voulue = d.entrant.trame_a(d.ancre.seconde_a(d.lues) - d.recul);
        const double rapport = d.entrant.cadence * (d.ancre.seconde_a(d.lues + 48000) - d.ancre.seconde_a(d.lues)) / 48000;
        const double ecart = d.place_connue ? (voulue - d.place) / f->ruban.frequence() : 0;
        if (!d.place_connue && d.gain <= 0) {
            // On ne reprend que s'il y a de quoi : une entrée qui se tait ne fait pas reculer la lecture sans fin.
            d.place = voulue;
            d.place_connue = voulue + d.lecteur.moitie() + static_cast<double>(n) * rapport < static_cast<double>(f->ruban.ecrites());
        } else if (std::fabs(ecart) > SAUT_S) {
            d.place_connue = false;
        }
        d.pas = rapport * (1 + std::clamp(ecart / RECALER_S, -GLISSE_MAX, GLISSE_MAX));
    }
    d.sortir();
}

void Arrivee::lire(double* gauche, double* droite, int n) noexcept [[clang::nonblocking]] {
    Dedans& d = *d_;
    Flux* const f = d.entrer();
    const bool la = f != nullptr && d.de == f;
    const double ecrites = la ? static_cast<double>(f->ruban.ecrites()) : 0;
    for (int i = 0; i < n; i++) {
        const bool a_lire = la && d.place_connue && d.place >= d.lecteur.moitie() && d.place + d.lecteur.moitie() < ecrites;
        if (a_lire) {
            d.lecteur.lire(f->ruban, d.place, d.derniere);
            d.place += d.pas;
        } else if (la && d.place_connue && d.place + d.lecteur.moitie() >= ecrites) {
            // Ce qu'on attendait n'est pas arrivé : on s'éteint sur la dernière valeur, et on reprendra plus loin.
            d.manques.fetch_add(1, std::memory_order_relaxed);
            d.recul += MARGE_S;
            d.dire_le_retard();
            d.place_connue = false;
        }
        d.gain = a_lire ? std::min(1.0, d.gain + PENTE) : std::max(0.0, d.gain - PENTE);
        gauche[i] = d.derniere[0] * d.gain;
        droite[i] = d.derniere[1] * d.gain;
    }
    d.lues += n;
    d.sortir();
}

std::unique_ptr<Entree> creer_entree(bool avec_son, Sortie& sortie) {
#if TARGET_OS_OSX
    if (avec_son) return std::make_unique<EntreeCoreAudio>();
#else
    // Sur un téléphone, c'est la coque qui l'apporte (embarque/) : sans elle, aucune.
    if (avec_son) return std::make_unique<EntreePoussee>(nullptr);
#endif
    return std::make_unique<EntreeEssai>(sortie.cable());
}

}  // namespace atelier::materiel
