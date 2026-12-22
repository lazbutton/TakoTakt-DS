// TakoTakt Atelier : la prise du moteur (voir serveur.h).
#include "lien/serveur.h"

#include <cerrno>
#include <csignal>
#include <cstring>
#include <utility>

#include <fcntl.h>
#include <poll.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <unistd.h>

#include "registre_gen.h"

namespace atelier::lien {

namespace {

int tuyau_signal[2] = {-1, -1};

void signal_recu(int) {
    char c = 1;
    // Rien d'autre qu'un octet dans un tuyau : c'est tout ce qu'un signal a le droit de faire.
    ssize_t n = write(tuyau_signal[1], &c, 1);
    (void)n;
}

// Compare sans s'arrêter au premier octet faux : le temps pris ne dit rien du secret.
bool memes(const std::string& a, const std::string& b) {
    if (a.size() != b.size() || b.empty()) return false;
    unsigned char d = 0;
    for (std::size_t i = 0; i < a.size(); i++) d = static_cast<unsigned char>(d | (a[i] ^ b[i]));
    return d == 0;
}

}  // namespace

void installer_signaux() {
    if (pipe(tuyau_signal) != 0) return;
    fcntl(tuyau_signal[0], F_SETFL, O_NONBLOCK);
    fcntl(tuyau_signal[1], F_SETFL, O_NONBLOCK);
    struct sigaction s {};
    s.sa_handler = signal_recu;
    sigaction(SIGTERM, &s, nullptr);
    sigaction(SIGINT, &s, nullptr);
    signal(SIGPIPE, SIG_IGN);
}

Serveur::Serveur(std::string chemin, std::string secret, std::string version)
    : chemin_(std::move(chemin)), secret_(std::move(secret)), version_(std::move(version)) {}

Serveur::~Serveur() {
    lacher();
    if (ecoute_ >= 0) close(ecoute_);
    if (liee_) {
        unlink(chemin_.c_str());
        // Le dossier de la prise est fait pour elle seule : vide, il part avec elle. Ainsi rien ne
        // reste quand l'app a planté sans pouvoir le retirer. (S'il n'est pas vide, il reste.)
        std::size_t barre = chemin_.rfind('/');
        if (barre != std::string::npos && barre > 0) rmdir(chemin_.substr(0, barre).c_str());
    }
}

bool Serveur::ouvrir(std::string& pourquoi) {
    sockaddr_un a{};
    if (chemin_.empty() || chemin_.size() >= sizeof a.sun_path) {
        pourquoi = "le chemin de la prise est vide ou trop long";
        return false;
    }
    ecoute_ = socket(AF_UNIX, SOCK_STREAM, 0);
    if (ecoute_ < 0) {
        pourquoi = std::strerror(errno);
        return false;
    }
    a.sun_family = AF_UNIX;
    std::memcpy(a.sun_path, chemin_.c_str(), chemin_.size());
    // La prise n'est qu'à nous ; un fichier déjà là n'est pas à nous : on ne l'écrase pas.
    mode_t avant = umask(077);
    int lie = bind(ecoute_, reinterpret_cast<sockaddr*>(&a), sizeof a);
    umask(avant);
    if (lie != 0) {
        pourquoi = std::strerror(errno);
        return false;
    }
    liee_ = true;
    if (listen(ecoute_, 4) != 0) {
        pourquoi = std::strerror(errno);
        return false;
    }
    return true;
}

void Serveur::servir(int fd_vie, const Recu& recu) {
    while (!finie_) {
        pollfd f[4] = {{fd_vie, POLLIN, 0}, {tuyau_signal[0], POLLIN, 0}, {ecoute_, POLLIN, 0}, {app_, POLLIN, 0}};
        int n = poll(f, app_ >= 0 ? 4 : 3, -1);
        if (n < 0) {
            if (errno == EINTR) continue;
            break;
        }
        if (f[1].revents != 0) break;
        if (f[0].revents != 0) {
            // L'entrée standard : rien n'y est attendu après le secret ; fermée, l'app est partie.
            char jete[256];
            ssize_t lus = read(fd_vie, jete, sizeof jete);
            if (lus == 0 || (lus < 0 && errno != EINTR && errno != EAGAIN)) break;
        }
        if (f[2].revents != 0) accepter();
        if (app_ >= 0 && f[3].fd == app_ && f[3].revents != 0) lire(recu);
    }
}

void Serveur::accepter() {
    int c = accept(ecoute_, nullptr, nullptr);
    if (c < 0) return;
    uid_t qui = 0;
    gid_t groupe = 0;
    // Une seule app, et du même utilisateur.
    if (app_ >= 0 || getpeereid(c, &qui, &groupe) != 0 || qui != geteuid()) {
        close(c);
        return;
    }
    int un = 1;
    setsockopt(c, SOL_SOCKET, SO_NOSIGPIPE, &un, sizeof un);
    app_ = c;
    saluee_ = false;
    decoupeur_ = msg::Decoupeur{};
}

void Serveur::lire(const Recu& recu) {
    std::uint8_t octets[65536];
    ssize_t n = read(app_, octets, sizeof octets);
    if (n < 0 && (errno == EINTR || errno == EAGAIN)) return;
    if (n <= 0) {
        lacher();
        return;
    }
    decoupeur_.ajouter({octets, static_cast<std::size_t>(n)});
    std::vector<std::uint8_t> corps;
    while (app_ >= 0 && !finie_ && decoupeur_.suivante(corps)) traiter(corps, recu);
    if (app_ >= 0 && decoupeur_.casse()) {
        envoyer(msg::Erreur{msg::erreur::protocole, "trame de longueur impossible"});
        lacher();
    }
}

void Serveur::traiter(const std::vector<std::uint8_t>& corps, const Recu& recu) {
    msg::Message m;
    std::uint16_t code = 0;
    msg::Lu lu = msg::decoder(corps, m, code);
    if (!saluee_) {
        // Avant le bonjour, rien d'autre n'est écouté, et un secret faux n'a droit à aucune réponse.
        const auto* b = std::get_if<msg::Bonjour>(&m);
        if (lu != msg::Lu::ok || b == nullptr || !memes(b->secret, secret_)) {
            lacher();
            return;
        }
        if (b->protocole != msg::VERSION) {
            envoyer(msg::Erreur{msg::erreur::version, "version du protocole inconnue"});
            lacher();
            return;
        }
        saluee_ = true;
        envoyer(msg::BonjourRetour{msg::VERSION, version_, static_cast<std::uint16_t>(reg::NB_REGLAGES)});
        return;
    }
    if (lu == msg::Lu::illisible) {
        envoyer(msg::Erreur{msg::erreur::protocole, std::string("trame illisible : ") + msg::nom_du_code(code)});
        lacher();
        return;
    }
    if (const auto* p = std::get_if<msg::Ping>(&m)) {
        envoyer(msg::Pong{p->jeton});
    } else if (std::holds_alternative<msg::AuRevoir>(m)) {
        finie_ = true;
    } else if (!std::holds_alternative<msg::Bonjour>(m)) {
        recu(m, code, *this);
    }
}

void Serveur::ecrire() {
    std::size_t i = 0;
    while (app_ >= 0 && i < envoi_.size()) {
        ssize_t n = write(app_, envoi_.data() + i, envoi_.size() - i);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) {
            lacher();
            return;
        }
        i += static_cast<std::size_t>(n);
    }
}

void Serveur::lacher() {
    if (app_ >= 0) close(app_);
    app_ = -1;
    saluee_ = false;
}

}  // namespace atelier::lien
