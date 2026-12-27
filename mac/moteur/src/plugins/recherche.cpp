// TakoTakt Atelier : chercher les plugins du Mac (voir recherche.h).
#include "plugins/recherche.h"

#include <algorithm>
#include <array>
#include <cerrno>
#include <csignal>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string_view>
#include <utility>

#include <crt_externs.h>
#include <fcntl.h>
#include <mach-o/dyld.h>
#include <poll.h>
#include <spawn.h>
#include <sys/wait.h>
#include <unistd.h>

#include "outils/json.h"
#include "plugins/module.h"

namespace atelier::plugins {

namespace {

using std::chrono::milliseconds;
using std::chrono::steady_clock;
using outils::Json;

constexpr std::size_t DE_FRONT = 3;
// Un plugin écrit ce qu'il veut sur la sortie du programme : ce qui est à nous est entre ces deux marques.
constexpr const char* DEBUT = "\n<<<atelier-plugins\n";
constexpr const char* FIN = "\natelier-plugins>>>\n";
constexpr std::size_t DIT_MAX = 4u << 20;

// atelier-moteur, à côté de ce programme (qui peut être celui des essais).
std::string le_moteur() {
    std::uint32_t taille = 0;
    _NSGetExecutablePath(nullptr, &taille);
    std::string s(taille, 0);
    if (_NSGetExecutablePath(s.data(), &taille) != 0) return {};
    s.resize(std::strlen(s.c_str()));
    return s.substr(0, s.rfind('/') + 1) + "atelier-moteur";
}

// Lance la sonde et rend ce qu'elle a écrit. « pourquoi » : elle n'a pas fini.
std::string sonder(const std::string& chemin, milliseconds patience, const std::atomic<bool>& arret, std::string& pourquoi) {
    int tuyau[2] = {-1, -1};
    if (pipe(tuyau) != 0) {
        pourquoi = std::strerror(errno);
        return {};
    }
    std::array<std::string, 3> mots = {le_moteur(), "--sonder-plugin", chemin};
    std::array<char*, 4> argv = {mots[0].data(), mots[1].data(), mots[2].data(), nullptr};
    posix_spawn_file_actions_t gestes;
    posix_spawn_file_actions_init(&gestes);
    posix_spawn_file_actions_addopen(&gestes, STDIN_FILENO, "/dev/null", O_RDONLY, 0);
    posix_spawn_file_actions_adddup2(&gestes, tuyau[1], STDOUT_FILENO);
    posix_spawn_file_actions_addopen(&gestes, STDERR_FILENO, "/dev/null", O_WRONLY, 0);
    posix_spawnattr_t reglages;
    posix_spawnattr_init(&reglages);
    posix_spawnattr_setflags(&reglages, POSIX_SPAWN_CLOEXEC_DEFAULT);
    pid_t pid = -1;
    const int rate = posix_spawn(&pid, argv[0], &gestes, &reglages, argv.data(), *_NSGetEnviron());
    posix_spawn_file_actions_destroy(&gestes);
    posix_spawnattr_destroy(&reglages);
    close(tuyau[1]);
    if (rate != 0) {
        close(tuyau[0]);
        pourquoi = std::strerror(rate);
        return {};
    }
    std::string dit;
    const auto limite = steady_clock::now() + patience;
    bool complet = false, trop_long = false;
    while (!complet && !arret && !trop_long && dit.size() < DIT_MAX) {
        pollfd f{tuyau[0], POLLIN, 0};
        if (poll(&f, 1, 50) > 0) {
            char c[4096];
            const ssize_t n = read(tuyau[0], c, sizeof c);
            if (n <= 0) break;
            dit.append(c, static_cast<std::size_t>(n));
            // Ce qu'il a lancé peut garder le tuyau ouvert : on n'attend pas sa fermeture.
            complet = dit.find(FIN) != std::string::npos;
        }
        trop_long = steady_clock::now() > limite;
    }
    close(tuyau[0]);
    // Il finit seul, ou on l'arrête : lui, par son numéro.
    int etat = 0;
    pid_t fini = 0;
    const int attente = complet ? 200 : (arret || trop_long ? 0 : 40);        // ×5 ms
    for (int i = 0; (fini = waitpid(pid, &etat, WNOHANG)) == 0 && i < attente; i++) usleep(5000);
    if (fini == 0) {
        kill(pid, SIGKILL);
        waitpid(pid, &etat, 0);
    }
    if (complet) {
        const std::size_t a = dit.rfind(DEBUT, dit.find(FIN));
        if (a != std::string::npos) return dit.substr(a + std::strlen(DEBUT), dit.find(FIN) - a - std::strlen(DEBUT));
    }
    pourquoi = trop_long ? "It did not answer in time" : "It crashed while being scanned";
    return {};
}

int la_sonde(const std::string& chemin) {
    std::string pourquoi;
    Json j = Json::un_objet(), plugins = Json::une_liste();
    if (const Module* m = Module::prendre(chemin, pourquoi)) {
        for (const Trouve& t : m->presenter()) {
            Json x = Json::un_objet();
            x.mettre("id", Json::de(t.id));
            x.mettre("nom", Json::de(t.nom));
            x.mettre("editeur", Json::de(t.editeur));
            x.mettre("version", Json::de(t.version));
            x.mettre("genres", Json::de(t.genres));
            plugins.ajouter(std::move(x));
        }
    }
    j.mettre("plugins", std::move(plugins));
    j.mettre("pourquoi", Json::de(pourquoi));
    const std::string s = DEBUT + outils::ecrire_json(j) + FIN;
    std::fflush(stdout);
    for (std::size_t i = 0; i < s.size();) {
        const ssize_t n = write(STDOUT_FILENO, s.data() + i, s.size() - i);
        if (n <= 0) break;
        i += static_cast<std::size_t>(n);
    }
    _exit(0);
}

int la_liste(std::vector<std::string> dossiers) {
    if (dossiers.empty()) dossiers = lieux(true).dossiers;
    Liste liste;
    Recherche r;
    r.lancer(liste.a_regarder(parcourir(dossiers), true));
    while (r.en_cours()) {
        for (Paquet& p : r.prendre()) liste.retenir(std::move(p));
        std::fprintf(stderr, "\r%zu / %zu", r.faits(), r.total());
        usleep(50000);
    }
    std::fprintf(stderr, "\n");
    for (const Trouve& t : liste.trouves()) std::printf("%s  %s, %s  %s  [%s]\n", t.id.c_str(), t.editeur.c_str(), t.nom.c_str(), t.version.c_str(), t.genres.c_str());
    for (const auto& [chemin, p] : liste.paquets())
        if (!p.pourquoi.empty()) std::printf("-- %s : %s\n", chemin.c_str(), p.pourquoi.c_str());
    return 0;
}

}  // namespace

void regarder(Paquet& p, milliseconds patience, const std::atomic<bool>& arret) {
    p.plugins.clear();
    if (p.pourquoi = illisible(p.chemin); !p.pourquoi.empty() || lire_ce_qu_il_dit(p)) return;
    const std::string dit = sonder(p.chemin, patience, arret, p.pourquoi);
    if (!p.pourquoi.empty()) return;
    Json j;
    std::string illisible_ici;
    if (!outils::lire_json(dit, j, illisible_ici)) {
        p.pourquoi = "It crashed while being scanned";
        return;
    }
    p.pourquoi = j["pourquoi"].s;
    for (const Json& t : j["plugins"].liste) p.plugins.push_back({t["id"].s, t["nom"].s, t["editeur"].s, t["version"].s, t["genres"].s, p.chemin});
}

void Recherche::lancer(std::vector<Paquet> a_regarder, milliseconds patience) {
    abandonner();
    paquets_ = std::move(a_regarder);
    prochain_ = 0;
    rendus_ = 0;
    const std::size_t n = std::min(DE_FRONT, paquets_.size());
    for (std::size_t i = 0; i < n; i++)
        fils_.emplace_back([this, patience] {
            for (;;) {
                const std::size_t k = prochain_++;
                if (k >= paquets_.size() || arret_) return;
                Paquet p = paquets_[k];
                regarder(p, patience, arret_);
                const std::lock_guard seul(garde_);
                regardes_.push_back(std::move(p));
            }
        });
}

void Recherche::abandonner() {
    arret_ = true;
    for (std::thread& f : fils_) f.join();
    fils_.clear();
    regardes_.clear();
    arret_ = false;
}

std::vector<Paquet> Recherche::prendre() {
    std::vector<Paquet> v;
    {
        const std::lock_guard seul(garde_);
        v = std::move(regardes_);
        regardes_.clear();
    }
    rendus_ += v.size();
    if (rendus_ >= paquets_.size()) {
        for (std::thread& f : fils_) f.join();
        fils_.clear();
    }
    return v;
}

bool commande_plugins(int argc, char** argv, int& code) {
    const std::string_view quoi = argv[1];
    if (quoi == "--sonder-plugin" && argc == 3) code = la_sonde(argv[2]);
    else if (quoi == "--plugins") code = la_liste({argv + 2, argv + argc});
    else return false;
    return true;
}

}  // namespace atelier::plugins
