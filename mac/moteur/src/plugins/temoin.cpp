// TakoTakt Atelier : le témoin (voir temoin.h).
#include "plugins/temoin.h"

#include <algorithm>
#include <array>
#include <csignal>
#include <cstddef>

#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>

namespace atelier::plugins::temoin {

namespace {

constexpr std::size_t NOM = 32, TRACE = NOM + 1;
constexpr char PLANTE = 'P', EN_COURS = 'C';
// Tout ce qu'on a posé, dans une place fixe : un signal ne peut lire que cela.
std::array<std::atomic<Passage*>, 256> passages{};
std::atomic<int> fichier{-1};
constexpr std::array SIGNAUX = {SIGSEGV, SIGBUS, SIGILL, SIGFPE, SIGABRT, SIGTRAP};
std::array<struct sigaction, SIGNAUX.size()> d_avant{};

}  // namespace

void ecrire_qui(int signal) {
    const pthread_t moi = pthread_self();
    for (const auto& p : passages) {
        const Passage* x = p.load(std::memory_order_acquire);
        if (x == nullptr || x->fil_.load(std::memory_order_acquire) != moi) continue;
        const ssize_t n = pwrite(fichier.load(), x->id_, TRACE, 0);
        (void)n;
        break;
    }
    // Celui qui traitait ce signal avant nous reprend la main ; l'instruction fautive se refait, et il la voit telle quelle.
    for (std::size_t i = 0; i < SIGNAUX.size(); i++)
        if (SIGNAUX[i] == signal) sigaction(signal, &d_avant[i], nullptr);
    // Un signal envoyé, et non subi (abort) : il ne se referait pas tout seul.
    if (signal == SIGABRT) raise(signal);
}

Trace ouvrir(const std::string& garde) {
    Trace qui;
    if (garde.empty()) return qui;
    mkdir(garde.c_str(), 0755);
    const int f = open((garde + "/plugin-en-cours").c_str(), O_RDWR | O_CREAT | O_CLOEXEC, 0644);
    if (f < 0) return qui;
    char lu[TRACE];
    if (pread(f, lu, TRACE, 0) == static_cast<ssize_t>(TRACE)) qui = {std::string(lu, NOM), lu[NOM] == PLANTE};
    const int vide = ftruncate(f, 0);
    (void)vide;
    if (const int avant = fichier.exchange(f); avant >= 0) {
        close(avant);
        return qui;         // les signaux sont déjà pris
    }
    struct sigaction s {};
    s.sa_handler = ecrire_qui;
    for (std::size_t i = 0; i < SIGNAUX.size(); i++) sigaction(SIGNAUX[i], &s, &d_avant[i]);
    return qui;
}

Passage::Passage(const std::string& id) {
    std::copy_n(id.begin(), std::min(id.size(), NOM), id_);
    id_[NOM] = PLANTE;
    for (std::size_t i = 0; i < passages.size() && place_ < 0; i++) {
        Passage* libre = nullptr;
        if (passages[i].compare_exchange_strong(libre, this, std::memory_order_release)) place_ = static_cast<int>(i);
    }
}

Passage::~Passage() {
    if (place_ >= 0) passages[static_cast<std::size_t>(place_)].store(nullptr, std::memory_order_release);
}

Dedans::Dedans(Passage& p) noexcept : p_(p), avant_(p.fil_.exchange(pthread_self(), std::memory_order_acq_rel)) {}
Dedans::~Dedans() { p_.fil_.store(avant_, std::memory_order_release); }

namespace {
void ecrire(const std::string& id, char lettre) {
    if (id.size() != NOM) return;
    const std::string trace = id + lettre;
    const ssize_t n = pwrite(fichier.load(), trace.data(), TRACE, 0);
    (void)n;
}
}  // namespace

void designer(const std::string& id) { ecrire(id, PLANTE); }

Operation::Operation(const std::string& id) { ecrire(id, EN_COURS); }
Operation::~Operation() {
    const int n = ftruncate(fichier.load(), 0);
    (void)n;
}

}  // namespace atelier::plugins::temoin
