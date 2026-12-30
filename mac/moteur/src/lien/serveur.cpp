// TakoTakt Atelier : la prise du moteur (voir serveur.h).
#include "lien/serveur.h"

#include <cerrno>
#include <chrono>
#include <csignal>
#include <cstring>
#include <utility>

#include <fcntl.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <unistd.h>

#include "registre_gen.h"

#if defined(__has_feature)
#if __has_feature(realtime_sanitizer)
#include <sanitizer/rtsan_interface.h>
#define ATELIER_RTSAN
#endif
#endif

namespace atelier::lien {

namespace {

// Une app qui ne lit plus rien : au-delà, la prise se ferme. Une minute de sample dépliée pour l'écran (sample_deplie) en fait
// jusqu'à douze à elle seule, et Moteur::donner_les_ranges n'en met jamais deux.
constexpr std::size_t ATTENTE_MAX = 20 << 20;
// Un bonjour tient en quelques dizaines d'octets : avant lui, rien de plus n'est gardé.
constexpr std::size_t AVANT_BONJOUR_MAX = 1024;
// L'app partie, ce qu'on laisse à un plugin qui retient le fil principal pour le rendre.
constexpr std::chrono::seconds SANS_FINIR(3);

int tuyau_signal[2] = {-1, -1};

void signal_recu(int) {
#ifdef ATELIER_RTSAN
    // Un signal interrompt n'importe quoi, une fonction du son comprise ; ce tuyau-là ne fait jamais attendre.
    __rtsan::ScopedDisabler ailleurs;
#endif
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

// Qui est au bout : le même utilisateur, et l'app qui a lancé ce moteur, pas un autre de ses programmes. Le dossier
// de la prise leur est ouvert à tous, et l'un d'eux pourrait la remplacer par la sienne : l'app lui dirait bonjour, avec
// le secret, et il n'aurait plus qu'à le répéter ici. (Un moteur mené par son propre processus : les essais.)
bool est_l_app(int prise) {
    uid_t qui = 0;
    gid_t groupe = 0;
    pid_t processus = 0;
    socklen_t taille = sizeof processus;
    return getpeereid(prise, &qui, &groupe) == 0 && qui == geteuid() &&
           getsockopt(prise, SOL_LOCAL, LOCAL_PEERPID, &processus, &taille) == 0 && processus > 1 &&
           (processus == getppid() || processus == getpid());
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

Serveur::Serveur(int prise, std::string version) : version_(std::move(version)), donnee_(true) { prendre(prise); }

Serveur::~Serveur() {
    lacher();
    if (ecoute_ >= 0) close(ecoute_);
    retirer_la_prise();
}

void Serveur::retirer_la_prise() {
    if (!liee_) return;
    unlink(chemin_.c_str());
    // Le dossier de la prise est fait pour elle seule : vide, il part avec elle. Ainsi rien ne
    // reste quand l'app a planté sans pouvoir le retirer. (S'il n'est pas vide, il reste.)
    std::size_t barre = chemin_.rfind('/');
    if (barre != std::string::npos && barre > 0) rmdir(chemin_.substr(0, barre).c_str());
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

void Serveur::surveiller(int fd, std::function<void()> lisible) {
    surveille_ = fd;
    lisible_ = std::move(lisible);
}

void Serveur::surveiller_aussi(int fd, std::function<void()> lisible) {
    surveille_aussi_ = fd;
    lisible_aussi_ = std::move(lisible);
}

void Serveur::servir(int fd_vie, const Recu& recu, const Ronde& ronde) {
    fd_vie_ = fd_vie;
    recu_ = recu;
    ronde_ = ronde;
    int delai = ronde_ ? ronde_() : -1;
    while (!finie_) {
        partie_.reset();
        // poll saute un descripteur négatif.
        std::vector<pollfd> f = a_surveiller(false);
        const int n = !retenus_.empty() ? 0 : (attente ? attente(f, delai) : poll(f.data(), static_cast<nfds_t>(f.size()), delai));
        if (n < 0) {
            if (errno == EINTR) continue;
            break;
        }
        // Ce qui attendait qu'un plugin rende la main : c'est fait.
        faire_ce_qui_attendait();
        if (f[1].revents != 0) break;
        if (f[0].revents != 0) {
            // L'entrée standard : rien n'y est attendu après le secret ; fermée, l'app est partie.
            char jete[256];
            ssize_t lus = read(fd_vie, jete, sizeof jete);
            if (lus == 0 || (lus < 0 && errno != EINTR && errno != EAGAIN)) {
                // Mais ce qu'elle a écrit avant de partir est déjà dans la prise : ses adieux aux contrôleurs, son
                // au revoir. Elle ferme l'entrée dans le même geste, et un moteur qui tarde trouve les deux
                // ensemble : sans lire d'abord, il finissait les pads allumés.
                while (app_ >= 0 && !finie_) {
                    pollfd reste{app_, POLLIN, 0};
                    if (poll(&reste, 1, 0) <= 0 || (reste.revents & POLLIN) == 0) break;
                    lire();
                }
                break;
            }
        }
        servir_les_prises(f);
        if (ronde_ && !finie_) delai = ronde_();
    }
}

std::vector<pollfd> Serveur::a_surveiller(bool occupe) const {
    const short app = attente_.empty() ? POLLIN : static_cast<short>(POLLIN | POLLOUT);
    std::vector<pollfd> f = {{fd_vie_, POLLIN, 0}, {tuyau_signal[0], POLLIN, 0}, {ecoute_, POLLIN, 0}, {app_, app, 0}, {surveille_, POLLIN, 0}, {surveille_aussi_, POLLIN, 0}, {reveil_, POLLIN, 0}};
    // Son départ est noté : l'entendre encore réveillerait sans fin. Et ce que personne ne lira tout de suite, de même.
    if (partie_) f[0].fd = f[1].fd = -1;
    if (occupe) f[2].fd = f[4].fd = f[5].fd = f[6].fd = -1;
    return f;
}

void Serveur::servir_les_prises(std::span<const pollfd> f) {
    if (f[2].revents != 0) accepter();
    if (app_ >= 0 && f[3].fd == app_ && (f[3].revents & POLLOUT) != 0) ecrire();
    if (app_ >= 0 && f[3].fd == app_ && (f[3].revents & ~POLLOUT) != 0) lire();
    if (surveille_ >= 0 && f[4].fd == surveille_ && f[4].revents != 0) lisible_();
    if (surveille_aussi_ >= 0 && f[5].revents != 0) lisible_aussi_();
}

int Serveur::entretemps(bool occupe) {
    const bool avant = std::exchange(entretemps_, true), occupe_avant = std::exchange(occupe_, occupe);
    std::vector<pollfd> f = a_surveiller(occupe);
    if (poll(f.data(), static_cast<nfds_t>(f.size()), 0) > 0) {
        char jete[256];
        // Rien ne finit ici : la pile doit se vider d'abord, et servir() entendra le même signal, la même entrée fermée.
        if (f[1].revents != 0 || (f[0].revents != 0 && read(fd_vie_, jete, sizeof jete) == 0)) partie_ = std::chrono::steady_clock::now();
        servir_les_prises(f);
    }
    const int delai = !occupe && ronde_ ? ronde_() : -1;
    if (partie_ && std::chrono::steady_clock::now() - *partie_ > SANS_FINIR) {
        // L'app n'est plus là, et une question du plugin attend toujours sa réponse. (Une app qui part tranquillement tue
        // d'elle-même un moteur qui traîne : ceci est pour celle qui a planté.)
        retirer_la_prise();
        _exit(0);
    }
    entretemps_ = avant;
    occupe_ = occupe_avant;
    return delai;
}

void Serveur::faire_ce_qui_attendait() {
    while (!retenus_.empty() && !finie_) {
        const auto [m, code] = std::move(retenus_.front());
        retenus_.pop_front();
        faire(m, code);
    }
}

void Serveur::accepter() {
    int c = accept(ecoute_, nullptr, nullptr);
    if (c < 0) return;
    // Une seule app à la fois, et celle-là.
    if (app_ >= 0 || !est_l_app(c)) {
        close(c);
        return;
    }
    prendre(c);
}

void Serveur::prendre(int c) {
    int un = 1;
    setsockopt(c, SOL_SOCKET, SO_NOSIGPIPE, &un, sizeof un);
    fcntl(c, F_SETFL, O_NONBLOCK);
    app_ = c;
    saluee_ = false;
    avant_bonjour_ = 0;
    decoupeur_ = msg::Decoupeur{};
    attente_.clear();
    parti_ = 0;
    retenus_.clear();
}

void Serveur::lire() {
    std::uint8_t octets[65536];
    ssize_t n = read(app_, octets, sizeof octets);
    if (n < 0 && (errno == EINTR || errno == EAGAIN)) return;
    if (n <= 0) {
        lacher();
        return;
    }
    // (Un bout qu'on nous a donné : l'app peut y écrire son morceau dans la foulée de son bonjour.)
    if (!saluee_ && !donnee_ && (avant_bonjour_ += static_cast<std::size_t>(n)) > AVANT_BONJOUR_MAX) {
        lacher();
        return;
    }
    decoupeur_.ajouter({octets, static_cast<std::size_t>(n)});
    std::vector<std::uint8_t> corps;
    // Un message peut faire tourner la boucle d'un plugin, qui lit la suite avant qu'il ait fini : elle passe d'abord, elle
    // était devant.
    while (app_ >= 0 && !finie_ && decoupeur_.suivante(corps)) {
        traiter(corps);
        if (!entretemps_) faire_ce_qui_attendait();
    }
    if (app_ >= 0 && decoupeur_.casse()) {
        envoyer(msg::Erreur{msg::erreur::protocole, "trame de longueur impossible"});
        lacher();
    }
}

void Serveur::traiter(const std::vector<std::uint8_t>& corps) {
    msg::Message m;
    std::uint16_t code = 0;
    msg::Lu lu = msg::decoder(corps, m, code);
    if (!saluee_) {
        // Avant le bonjour, rien d'autre n'est écouté, et un secret faux n'a droit à aucune réponse.
        const auto* b = std::get_if<msg::Bonjour>(&m);
        if (lu != msg::Lu::ok || b == nullptr || !(donnee_ || memes(b->secret, secret_))) {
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
    } else if (entretemps_ && (occupe_ || !retenus_.empty() || std::holds_alternative<msg::AuRevoir>(m) || (attendra && attendra(m)))) {
        retenus_.emplace_back(std::move(m), code);
    } else {
        faire(m, code);
    }
}

void Serveur::faire(const msg::Message& m, std::uint16_t code) {
    if (std::holds_alternative<msg::AuRevoir>(m)) finie_ = true;
    else if (!std::holds_alternative<msg::Bonjour>(m)) recu_(m, code, *this);
}

void Serveur::ecrire() {
    while (app_ >= 0 && parti_ < attente_.size()) {
        ssize_t n = write(app_, attente_.data() + parti_, attente_.size() - parti_);
        if (n < 0 && errno == EINTR) continue;
        if (n < 0 && errno == EAGAIN) break;        // l'app lira le reste plus tard
        if (n <= 0) {
            lacher();
            return;
        }
        parti_ += static_cast<std::size_t>(n);
    }
    // Pas à chaque morceau : la prise les prend par quelques kilo-octets, et le reste peut en peser des millions.
    if (parti_ > attente_.size() / 2) {
        attente_.erase(attente_.begin(), attente_.begin() + static_cast<std::ptrdiff_t>(parti_));
        parti_ = 0;
    }
    if (attente_.size() - parti_ > ATTENTE_MAX) lacher();
}

void Serveur::lacher() {
    if (app_ >= 0) close(app_);
    app_ = -1;
    saluee_ = false;
    attente_.clear();
    parti_ = 0;
    if (donnee_) finie_ = true;
}

}  // namespace atelier::lien
