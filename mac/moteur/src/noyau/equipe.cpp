// TakoTakt Atelier : l'équipe (voir equipe.h).
#include "noyau/equipe.h"

#include <algorithm>

#include <mach/mach.h>
#include <mach/mach_time.h>
#include <mach/semaphore.h>
#include <os/workgroup.h>
#include <pthread.h>

#include "noyau/outils.h"

namespace atelier {

struct Equipe::Fil {
    std::thread fil;
    semaphore_t reveil = MACH_PORT_NULL;
    std::atomic<std::uint32_t> groupe_vu{0};     // la version du groupe de travail où il est entré
    std::atomic<bool> hors{false};               // il n'a pas pu y entrer
};

namespace {

// Réveiller un fil : un appel au système, mais qui ne bloque jamais et ne prend aucun verrou. C'est le
// seul que fait le fil du son, et il n'y a pas d'autre moyen de partager le travail.
void reveiller(semaphore_t s) noexcept [[clang::nonblocking]] {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfunction-effects"
    semaphore_signal(s);
#pragma clang diagnostic pop
}

void souffler() noexcept [[clang::nonblocking]] {
#if defined(__aarch64__)
    __asm__ volatile("yield");
#else
    __builtin_ia32_pause();
#endif
}

// La priorité du son : le système promet au fil la moitié de chaque période, avant tout le reste.
void priorite(double periode_s) {
    if (periode_s <= 0) {
        thread_standard_policy_data_t p{};
        thread_policy_set(pthread_mach_thread_np(pthread_self()), THREAD_STANDARD_POLICY, reinterpret_cast<thread_policy_t>(&p),
                          THREAD_STANDARD_POLICY_COUNT);
        return;
    }
    mach_timebase_info_data_t base{};
    mach_timebase_info(&base);
    auto tops = [&base](double s) { return static_cast<std::uint32_t>(s * 1e9 * base.denom / base.numer); };
    thread_time_constraint_policy_data_t p{};
    p.period = tops(periode_s);
    p.computation = tops(periode_s / 2);
    p.constraint = tops(periode_s);
    p.preemptible = 1;
    thread_policy_set(pthread_mach_thread_np(pthread_self()), THREAD_TIME_CONSTRAINT_POLICY, reinterpret_cast<thread_policy_t>(&p),
                      THREAD_TIME_CONSTRAINT_POLICY_COUNT);
}

}  // namespace

Equipe::Equipe(int fils) {
    for (int i = 0; i < fils; i++) {
        Fil* f = new Fil();
        semaphore_create(mach_task_self(), &f->reveil, SYNC_POLICY_FIFO, 0);
        fils_.push_back(f);
    }
    for (int i = 0; i < fils; i++) fils_[static_cast<std::size_t>(i)]->fil = std::thread([this, i] { tourner(i); });
}

Equipe::~Equipe() {
    fini_.store(true);
    for (Fil* f : fils_) semaphore_signal(f->reveil);
    for (Fil* f : fils_) {
        f->fil.join();
        semaphore_destroy(mach_task_self(), f->reveil);
        delete f;
    }
    if (void* g = groupe_.load()) os_release(static_cast<os_workgroup_t>(g));
}

void Equipe::rejoindre(void* groupe, double periode_s) {
    if (groupe != nullptr) os_retain(static_cast<os_workgroup_t>(groupe));
    void* avant = groupe_.exchange(groupe);
    periode_.store(periode_s);
    const std::uint32_t version = version_groupe_.fetch_add(1) + 1;
    // Chaque fil change de groupe à son réveil : on les réveille, et on attend qu'ils l'aient fait pour
    // lâcher l'ancien.
    for (Fil* f : fils_) semaphore_signal(f->reveil);
    for (int essais = 0; essais < 2000; essais++) {
        bool tous = true;
        for (Fil* f : fils_) tous = tous && f->groupe_vu.load() == version;
        if (tous) break;
        std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    if (avant != nullptr) os_release(static_cast<os_workgroup_t>(avant));
}

int Equipe::hors_du_groupe() const noexcept {
    int hors = 0;
    for (const Fil* f : fils_) hors += f->hors.load() ? 1 : 0;
    return hors;
}

void Equipe::faire(Tache tache, void* moi, int n, int voulues) noexcept [[clang::nonblocking]] {
    if (n <= 0) return;
    tache_.store(tache, std::memory_order_relaxed);
    moi_.store(moi, std::memory_order_relaxed);
    restantes_.store(n, std::memory_order_relaxed);
    etat_.store(static_cast<std::uint64_t>(n) << 32, std::memory_order_release);
    const int aides = std::min({n - 1, static_cast<int>(fils_.size()), voulues < 0 ? n : voulues});
    for (int i = 0; i < aides; i++) reveiller(fils_[static_cast<std::size_t>(i)]->reveil);
    if (aides > 0) reveils_.fetch_add(static_cast<std::uint64_t>(aides), std::memory_order_relaxed);
    // Le fil du son prend sa part, puis attend ceux qui ont commencé une tâche.
    for (;;) {
        std::uint64_t e = etat_.load(std::memory_order_acquire);
        if ((e & 0xFFFFFFFFu) >= (e >> 32)) break;
        if (!etat_.compare_exchange_weak(e, e + 1, std::memory_order_acq_rel)) continue;
        tache(moi, static_cast<int>(e & 0xFFFFFFFFu));
        restantes_.fetch_sub(1, std::memory_order_release);
    }
    while (restantes_.load(std::memory_order_acquire) > 0) souffler();
}

void Equipe::tourner(int moi) {
    pthread_setname_np("atelier.piste");
    Fil& f = *fils_[static_cast<std::size_t>(moi)];
    os_workgroup_t groupe = nullptr;
    os_workgroup_join_token_s jeton{};
    std::uint32_t version = 0;
    while (!fini_.load()) {
        // Le groupe de travail a changé : sortir de l'ancien, entrer dans le nouveau.
        const std::uint32_t v = version_groupe_.load();
        if (v != version) {
            version = v;
            if (groupe != nullptr) os_workgroup_leave(groupe, &jeton);
            groupe = static_cast<os_workgroup_t>(groupe_.load());
            priorite(groupe != nullptr ? periode_.load() : 0);
            const bool refuse = groupe != nullptr && os_workgroup_join(groupe, &jeton) != 0;
            if (refuse) groupe = nullptr;
            f.hors.store(refuse);
            f.groupe_vu.store(v);
        }
        semaphore_wait(f.reveil);
        const SansDenormaux sans;
        for (;;) {
            std::uint64_t e = etat_.load(std::memory_order_acquire);
            if ((e & 0xFFFFFFFFu) >= (e >> 32)) break;
            if (!etat_.compare_exchange_weak(e, e + 1, std::memory_order_acq_rel)) continue;
            tache_.load(std::memory_order_relaxed)(moi_.load(std::memory_order_relaxed), static_cast<int>(e & 0xFFFFFFFFu));
            restantes_.fetch_sub(1, std::memory_order_release);
        }
    }
    if (groupe != nullptr) os_workgroup_leave(groupe, &jeton);
}

}  // namespace atelier
