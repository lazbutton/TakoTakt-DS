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

constexpr std::size_t NOM = 32;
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
        const ssize_t n = pwrite(fichier.load(), x->id_, NOM, 0);
        (void)n;
        break;
    }
    // Celui qui traitait ce signal avant nous reprend la main ; l'instruction fautive se refait, et il la voit telle quelle.
    for (std::size_t i = 0; i < SIGNAUX.size(); i++)
        if (SIGNAUX[i] == signal) sigaction(signal, &d_avant[i], nullptr);
    // Un signal envoyé, et non subi (abort) : il ne se referait pas tout seul.
    if (signal == SIGABRT) raise(signal);
}

std::vector<std::string> ouvrir(const std::string& garde) {
    std::vector<std::string> qui;
    if (garde.empty()) return qui;
    mkdir(garde.c_str(), 0755);
    const int f = open((garde + "/plugin-en-cours").c_str(), O_RDWR | O_CREAT | O_CLOEXEC, 0644);
    if (f < 0) return qui;
    char nom[NOM];
    if (pread(f, nom, NOM, 0) == static_cast<ssize_t>(NOM)) qui.emplace_back(nom, NOM);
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

void designer(const std::string& id) {
    if (id.size() != NOM) return;
    const ssize_t n = pwrite(fichier.load(), id.data(), NOM, 0);
    (void)n;
}

Operation::Operation(const std::string& id) { designer(id); }
Operation::~Operation() {
    const int n = ftruncate(fichier.load(), 0);
    (void)n;
}

}  // namespace atelier::plugins::temoin
