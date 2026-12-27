// TakoTakt Atelier : le fil de la console DS (voir fil_console.h).
#include "ds/fil_console.h"

#include <algorithm>
#include <cfenv>
#include <chrono>
#include <cmath>
#include <ctime>

#include <mach/mach.h>
#include <mach/mach_time.h>
#include <pthread.h>

namespace atelier::ds {

namespace {

constexpr std::size_t PLACE_ANNEAU = 1 << 16;       // 341 ms à 192 kHz
constexpr std::size_t AVANCE_MAX = PLACE_ANNEAU / 2;
constexpr double AVANCE_S = 0.006;                  // d'avance sur la carte, en plus de deux de ses blocs
constexpr double INSTANTANE_S = 0.010;
constexpr double FONDU_S = 0.005;
constexpr std::uint32_t TOUR_DU_MOTEUR = 64;        // atelier::TOUR (noyau/bloc.h), sans dépendre du moteur
constexpr std::chrono::milliseconds TOUR(2);        // le fil regarde l'anneau toutes les deux millisecondes

double temps_de_calcul() { return static_cast<double>(clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID)) * 1e-9; }

}  // namespace

FilConsole::FilConsole() : anneau_(PLACE_ANNEAU), rappel_(anneau_), fil_([this] { tourner(); }) {}

FilConsole::~FilConsole() {
    {
        std::lock_guard l(verrou_);
        fini_ = true;
    }
    reveil_.notify_one();
    fil_.join();
}

void FilConsole::faire(std::function<void(ConsoleDS&)> ordre) {
    {
        std::lock_guard l(verrou_);
        ordres_.push_back(std::move(ordre));
    }
    reveil_.notify_one();
}

void FilConsole::ouvrir(double frequence, std::uint32_t bloc, bool temps_reel) {
    demander([this, frequence, bloc, temps_reel](ConsoleDS&) {
        if (!reech_ || reech_->frequence() != frequence) reech_ = std::make_unique<Reechantillonneur>(frequence);
        else reech_->vider();
        gauche_.assign(reech_->sorties_au_plus(BLOC_DS), 0);
        droite_.assign(gauche_.size(), 0);
        // Deux blocs de la carte et de quoi tenir le temps d'un tour de fil ; au plus la moitié de l'anneau.
        std::size_t a = 2 * static_cast<std::size_t>(bloc) + static_cast<std::size_t>(AVANCE_S * frequence);
        a = std::min(a, AVANCE_MAX);
        avance_.store(a, std::memory_order_relaxed);
        // Menée : pour tenir cette avance, elle rend un bloc que le rééchantillonneur demande encore plus
        // tôt ; et le séquenceur n'a joué que des tours entiers.
        const double plus_tot = (reech_->marge() + BLOC_DS + Partition::EN_AVANCE) * frequence / FREQUENCE_DS;
        retard_.store(static_cast<std::uint32_t>(a + static_cast<std::size_t>(std::ceil(plus_tot))) + TOUR_DU_MOTEUR + 2, std::memory_order_relaxed);
        partition_.repartir(frequence, anneau_.ecrites());
        partition_.connue_jusqu_a(anneau_.lues() + retard());
        rappel_.repartir();
        courant_ = {};
        fondu_ = 1;
        pente_ = 0;
        priorite(temps_reel);
        ouvert_ = true;
        return true;
    });
}

void FilConsole::fermer() {
    demander([this](ConsoleDS&) {
        ouvert_ = false;
        // Ce qui attendait encore ne s'entendra pas, et ne reviendra pas à la prochaine ouverture : aucun
        // rappel ne tourne, le fil peut vider l'anneau à sa place.
        double jete[2 * 256];
        while (anneau_.lire(jete, 256) > 0) {}
        priorite(false);
        return true;
    });
}

bool FilConsole::charger(std::vector<std::uint8_t> sds, SonsDuLab sons, bool menee, std::uint32_t projet) {
    return demander([this, menee, projet, sds = std::move(sds), sons = std::move(sons)](ConsoleDS& c) {
        if (!ConsoleDS::lisible(sds)) return false;
        if (ouvert_ && !c.au_repos()) eteindre();
        if (courant_.son_s > 0) noter();
        c.charger(sds, sons);
        c.menee(menee);
        menee_ = menee;
        partition_.projet(projet);
        projets_.fetch_add(1, std::memory_order_acq_rel);
        fondu_ = 1;
        pente_ = 0;
        if (reech_) {
            reech_->vider();
            partition_.repartir(reech_->frequence(), anneau_.ecrites());
        }
        return true;
    });
}

ConsoleDS& FilConsole::preter() {
    rendue_ = {};
    auto prise = std::make_shared<std::promise<void>>();
    std::future<void> la = prise->get_future();
    faire([prise, rendue = rendue_.get_future().share()](ConsoleDS& c) {
        const auto avant = c.mettre_de_cote();
        prise->set_value();
        rendue.wait();
        c.reprendre(*avant);
    });
    la.wait();
    return console_;
}

// Le son en cours descend à zéro : la console va changer sous lui.
void FilConsole::eteindre() {
    pente_ = 1 / (FONDU_S * reech_->frequence());
    // L'anneau a toujours la place de ces cinq millisecondes : son avance s'arrête bien avant le bord.
    while (fondu_ > 0) rendre_un_bloc();
}

// Le bloc suivant ; faux : le séquenceur Atelier n'est pas encore allé jusque-là.
bool FilConsole::produire() {
    if (menee_) {
        if (!partition_.prete()) return false;
        partition_.jouer_bloc(console_);
    }
    rendre_un_bloc();
    return true;
}

// Un bloc de la DS, mesuré, amené à la fréquence de la carte et posé dans l'anneau.
void FilConsole::rendre_un_bloc() {
    const double debut = temps_de_calcul();
    std::int16_t bloc[2 * BLOC_DS];
    console_.rendre(bloc);
    niveaux_.mesurer(bloc, courant_.mesures);
    std::size_t n = reech_->passer(bloc, BLOC_DS, gauche_.data(), droite_.data());
    if (pente_ > 0)
        for (std::size_t i = 0; i < n; i++) {
            gauche_[i] *= fondu_;
            droite_[i] *= fondu_;
            fondu_ = std::max(0.0, fondu_ - pente_);
        }
    anneau_.ecrire(gauche_.data(), droite_.data(), n);
    courant_.calcul_s += temps_de_calcul() - debut;
    courant_.son_s += BLOC_DS / FREQUENCE_DS;
    if (courant_.son_s >= INSTANTANE_S) noter();
}

void FilConsole::noter() {
    courant_.trame = anneau_.ecrites();
    courant_.projet = projets_.load(std::memory_order_relaxed);
    courant_.place = console_.place();
    courant_.voix = console_.voix();
    courant_.repos = console_.au_repos();
    const std::uint64_t n = notes_.load(std::memory_order_relaxed);
    // Personne ne lit depuis cinq secondes : celui-ci se perd plutôt que d'attendre.
    if (n - vus_.load(std::memory_order_acquire) < INSTANTANES) {
        instantanes_[n % INSTANTANES] = courant_;
        notes_.store(n + 1, std::memory_order_release);
    }
    courant_ = {};
}

std::vector<Instantane> FilConsole::entendus(std::uint32_t retard) {
    std::vector<Instantane> v;
    const std::uint64_t sorties = anneau_.lues(), n = notes_.load(std::memory_order_acquire);
    std::uint64_t i = vus_.load(std::memory_order_relaxed);
    for (; i < n; i++) {
        const Instantane& s = instantanes_[i % INSTANTANES];
        if (s.trame + retard > sorties) break;
        v.push_back(s);
    }
    vus_.store(i, std::memory_order_release);
    return v;
}

void FilConsole::tourner() {
    pthread_setname_np("atelier.console");
    // Les nombres dénormaux sont coupés : ils coûtent cher et ne s'entendent pas.
    std::fesetenv(FE_DFL_DISABLE_DENORMS_ENV);
    std::unique_lock l(verrou_);
    while (!fini_) {
        while (!ordres_.empty()) {
            std::function<void(ConsoleDS&)> o = std::move(ordres_.front());
            ordres_.pop_front();
            l.unlock();
            o(console_);
            l.lock();
        }
        if (fini_) break;
        if (!ouvert_) {
            reveil_.wait(l, [this] { return fini_ || !ordres_.empty(); });
            continue;
        }
        // Un ordre qui arrive pendant le calcul attend au plus un bloc : une milliseconde de son.
        if (anneau_.attente() < avance_.load(std::memory_order_relaxed)) {
            l.unlock();
            const bool fait = produire();
            l.lock();
            if (fait) continue;
        }
        reveil_.wait_for(l, TOUR, [this] { return fini_ || !ordres_.empty(); });
    }
}

// La priorité des fils du son : le système promet au fil deux millisecondes de calcul toutes les cinq,
// avant tout le reste. Sans carte (les essais), un fil ordinaire.
void FilConsole::priorite(bool temps_reel) {
    if (!temps_reel) {
        thread_standard_policy_data_t p{};
        thread_policy_set(pthread_mach_thread_np(pthread_self()), THREAD_STANDARD_POLICY,
                          reinterpret_cast<thread_policy_t>(&p), THREAD_STANDARD_POLICY_COUNT);
        return;
    }
    mach_timebase_info_data_t base{};
    mach_timebase_info(&base);
    auto ticks = [&base](double ms) { return static_cast<std::uint32_t>(ms * 1e6 * base.denom / base.numer); };
    thread_time_constraint_policy_data_t p{};
    p.period = ticks(5);
    p.computation = ticks(2);
    p.constraint = ticks(5);
    p.preemptible = 1;
    thread_policy_set(pthread_mach_thread_np(pthread_self()), THREAD_TIME_CONSTRAINT_POLICY,
                      reinterpret_cast<thread_policy_t>(&p), THREAD_TIME_CONSTRAINT_POLICY_COUNT);
}

}  // namespace atelier::ds
