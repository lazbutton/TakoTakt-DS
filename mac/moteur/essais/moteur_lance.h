// TakoTakt Atelier : le moteur lancé pour de vrai, comme l'app le lance, et une app d'essai qui lui
// parle. Toujours avec --sans-son : aucune carte ne s'ouvre.
#pragma once

#include <cerrno>
#include <chrono>
#include <csignal>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include <crt_externs.h>
#include <fcntl.h>
#include <poll.h>
#include <spawn.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <sys/wait.h>
#include <unistd.h>

#include "essai.h"
#include "noyau/version.h"
#include "protocole_gen.h"
#include "registre_gen.h"

namespace atelier::essais {

inline const char* const SECRET = "0123456789abcdef0123456789abcdef";
// Un garde-fou, pas une mesure : un essai qui attendrait toujours finit par échouer.
inline constexpr int PATIENCE_MS = 20000;

// Un moteur lancé dans un dossier temporaire à lui.
struct Moteur {
    pid_t pid = -1;
    int entree = -1;        // son entrée standard : la fermer l'arrête
    int sortie = -1;        // sa sortie standard
    std::string dossier, chemin;
    std::vector<std::string> options;       // de plus, à la fin de sa ligne de commande

    // « muet » : ce qu'il dit sur sa sortie d'erreur est attendu, et ne s'affiche pas. « sans_son » faux : les
    // vraies cartes du Mac. Aucun essai ne le fait ; seul le banc des dix minutes, vers une sortie qui ne
    // s'entend pas (mesures/carte.cpp).
    bool lancer(const char* secret = SECRET, bool muet = false, bool sans_son = true) {
        const char* tmp = std::getenv("TMPDIR");
        std::string modele = std::string(tmp != nullptr && *tmp != 0 ? tmp : "/tmp");
        if (modele.back() != '/') modele += '/';
        modele += "atelier-essai-XXXXXX";
        std::vector<char> m(modele.begin(), modele.end());
        m.push_back(0);
        if (mkdtemp(m.data()) == nullptr) return false;
        dossier = m.data();
        chemin = dossier + "/prise";
        int vers[2], depuis[2];
        if (pipe(vers) != 0 || pipe(depuis) != 0) return false;
        // Par posix_spawn, et non fork puis exec : entre les deux, le fils garde les verrous que tenaient les
        // autres fils du programme d'essai, et il est arrivé qu'il y meure sous AddressSanitizer (S46).
        posix_spawn_file_actions_t gestes;
        posix_spawn_file_actions_init(&gestes);
        posix_spawn_file_actions_adddup2(&gestes, vers[0], STDIN_FILENO);
        posix_spawn_file_actions_adddup2(&gestes, depuis[1], STDOUT_FILENO);
        for (const int bout : {vers[0], vers[1], depuis[0], depuis[1]}) posix_spawn_file_actions_addclose(&gestes, bout);
        if (muet) posix_spawn_file_actions_addopen(&gestes, STDERR_FILENO, "/dev/null", O_WRONLY, 0);
        std::string mots[] = {"atelier-moteur", "--prise", chemin, "--sans-son"};
        std::vector<char*> argv = {mots[0].data(), mots[1].data(), mots[2].data()};
        if (sans_son) argv.push_back(mots[3].data());
        for (std::string& o : options) argv.push_back(o.data());
        argv.push_back(nullptr);
        const int rate = posix_spawn(&pid, essais::chemin_moteur().c_str(), &gestes, nullptr, argv.data(), *_NSGetEnviron());
        posix_spawn_file_actions_destroy(&gestes);
        if (rate != 0) pid = -1;
        close(vers[0]);
        close(depuis[1]);
        entree = vers[1];
        sortie = depuis[0];
        if (pid < 0) return false;
        std::string ligne = std::string(secret) + "\n";
        if (write(entree, ligne.data(), ligne.size()) != static_cast<ssize_t>(ligne.size())) return false;
        // Il dit « pret » une fois sa prise ouverte.
        std::string dit;
        while (dit.find("pret\n") == std::string::npos) {
            pollfd f{sortie, POLLIN, 0};
            if (poll(&f, 1, PATIENCE_MS) <= 0) return false;
            char c[64];
            ssize_t n = read(sortie, c, sizeof c);
            if (n <= 0) return false;
            dit.append(c, static_cast<std::size_t>(n));
        }
        return true;
    }

    void fermer_entree() {
        if (entree >= 0) close(entree);
        entree = -1;
    }

    // Attend sa fin ; rend son code de sortie, ou −1 s'il tourne encore (il est alors tué).
    int attendre_fin() {
        for (int ms = 0; ms < PATIENCE_MS; ms += 5) {
            int etat = 0;
            if (waitpid(pid, &etat, WNOHANG) == pid) {
                pid = -1;
                return WIFEXITED(etat) ? WEXITSTATUS(etat) : 128 + WTERMSIG(etat);
            }
            usleep(5000);
        }
        return -1;
    }

    bool prise_la() const {
        struct stat s {};
        return stat(chemin.c_str(), &s) == 0;
    }

    ~Moteur() {
        fermer_entree();
        if (sortie >= 0) close(sortie);
        if (pid > 0) {
            kill(pid, SIGKILL);
            waitpid(pid, nullptr, 0);
        }
        unlink(chemin.c_str());
        if (!dossier.empty()) rmdir(dossier.c_str());
    }
};

// L'app, côté essais : une connexion à la prise.
struct App {
    int fd = -1;
    msg::Decoupeur decoupeur;

    bool connecter(const std::string& chemin) {
        fd = socket(AF_UNIX, SOCK_STREAM, 0);
        sockaddr_un a{};
        a.sun_family = AF_UNIX;
        if (fd < 0 || chemin.size() >= sizeof a.sun_path) return false;
        std::memcpy(a.sun_path, chemin.c_str(), chemin.size());
        int un = 1;
        setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &un, sizeof un);
        return connect(fd, reinterpret_cast<sockaddr*>(&a), sizeof a) == 0;
    }

    void brut(const std::vector<std::uint8_t>& o) {
        ssize_t n = write(fd, o.data(), o.size());
        (void)n;
    }
    template <typename M>
    void envoyer(const M& m) {
        std::vector<std::uint8_t> o;
        msg::coder(m, o);
        brut(o);
    }

    // Le message suivant : 1 s'il est arrivé, 0 si la prise s'est fermée, −1 si rien ne vient.
    int recevoir(msg::Message& m) {
        std::vector<std::uint8_t> corps;
        for (;;) {
            if (decoupeur.suivante(corps)) {
                std::uint16_t code = 0;
                return msg::decoder(corps, m, code) == msg::Lu::ok ? 1 : -1;
            }
            pollfd f{fd, POLLIN, 0};
            if (poll(&f, 1, PATIENCE_MS) <= 0) return -1;
            std::uint8_t o[4096];
            ssize_t n = read(fd, o, sizeof o);
            if (n <= 0) return 0;
            decoupeur.ajouter({o, static_cast<std::size_t>(n)});
        }
    }

    template <typename M>
    bool attendre(M& voulu) {
        msg::Message m;
        if (recevoir(m) != 1 || !std::holds_alternative<M>(m)) return false;
        voulu = std::get<M>(m);
        return true;
    }

    bool saluer(const char* secret = SECRET, std::uint16_t protocole = msg::VERSION) {
        envoyer(msg::Bonjour{protocole, secret, "essais"});
        msg::BonjourRetour r;
        return attendre(r) && r.protocole == msg::VERSION && r.moteur == VERSION_MOTEUR &&
               r.reglages == reg::NB_REGLAGES;
    }

    // Le prochain message de cette sorte, les autres jetés (la position, les niveaux… arrivent quand
    // ils veulent) ; « bon » dit s'il est celui qu'on attend. Le moteur, lui, ne se tait jamais : sans heure limite, un essai
    // qui n'aura pas son message bloquerait toute la passe. Un guet manqué, les suivants du même essai se lassent vite.
    double guet_s = 120;
    template <typename M, typename F>
    bool guetter(M& voulu, F bon) {
        const auto fin = std::chrono::steady_clock::now() + std::chrono::duration<double>(guet_s);
        msg::Message m;
        while (recevoir(m) == 1) {
            if (auto* x = std::get_if<M>(&m); x != nullptr && bon(*x)) {
                voulu = *x;
                return true;
            }
            if (std::chrono::steady_clock::now() > fin) {
                guet_s = 5;
                break;
            }
        }
        return false;
    }
    template <typename M>
    bool guetter(M& voulu) {
        return guetter(voulu, [](const M&) { return true; });
    }

    ~App() {
        if (fd >= 0) close(fd);
    }
};

}  // namespace atelier::essais
