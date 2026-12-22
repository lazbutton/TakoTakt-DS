// TakoTakt Atelier : le moteur lancé pour de vrai, comme l'app le lance. Sa prise, son secret, et
// son arrêt quand l'entrée standard se ferme. Aucun son : il est lancé avec --sans-son.
#include <cerrno>
#include <csignal>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include <fcntl.h>
#include <poll.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <sys/wait.h>
#include <unistd.h>

#include "essai.h"
#include "noyau/version.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;

namespace {

const char* SECRET = "0123456789abcdef0123456789abcdef";
// Un garde-fou, pas une mesure : un essai qui attendrait toujours finit par échouer.
const int PATIENCE_MS = 20000;

// Un moteur lancé dans un dossier temporaire à lui.
struct Moteur {
    pid_t pid = -1;
    int entree = -1;        // son entrée standard : la fermer l'arrête
    int sortie = -1;        // sa sortie standard
    std::string dossier, chemin;

    // « muet » : ce qu'il dit sur sa sortie d'erreur est attendu, et ne s'affiche pas.
    bool lancer(const char* secret = SECRET, bool muet = false) {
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
        pid = fork();
        if (pid == 0) {
            dup2(vers[0], STDIN_FILENO);
            dup2(depuis[1], STDOUT_FILENO);
            close(vers[0]);
            close(vers[1]);
            close(depuis[0]);
            close(depuis[1]);
            if (muet) {
                int rien = open("/dev/null", O_WRONLY);
                if (rien >= 0) dup2(rien, STDERR_FILENO);
            }
            execl(essais::chemin_moteur().c_str(), "atelier-moteur", "--prise", chemin.c_str(), "--sans-son",
                  static_cast<char*>(nullptr));
            _exit(127);
        }
        close(vers[0]);
        close(depuis[1]);
        entree = vers[1];
        sortie = depuis[0];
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

    ~App() {
        if (fd >= 0) close(fd);
    }
};

}  // namespace

ESSAI(moteur_bonjour_et_au_revoir) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    VERIFIER(moteur.prise_la());
    struct stat s {};
    VERIFIER(stat(moteur.chemin.c_str(), &s) == 0 && (s.st_mode & 077) == 0);   // la prise n'est qu'à nous
    App app;
    VERIFIER(app.connecter(moteur.chemin));
    VERIFIER(app.saluer());
    app.envoyer(msg::Ping{0xCAFE});
    msg::Pong pong;
    VERIFIER(app.attendre(pong) && pong.jeton == 0xCAFE);
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
    VERIFIER(!moteur.prise_la());
}

ESSAI(moteur_ignore_et_note_ce_qu_il_ne_connait_pas) {
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    // Un réglage inconnu : ignoré et noté, jamais une erreur.
    app.envoyer(msg::Reglage{2, 0, 65535, 1.0});
    msg::Ignore ignore;
    VERIFIER(app.attendre(ignore) && ignore == (msg::Ignore{0, 2, 0, 65535}));
    // Un réglage connu : rien à redire (le ping qui suit reçoit la première réponse).
    app.envoyer(msg::Reglage{0, 0, reg::id::filtre1_coupure, 3300.0});
    app.envoyer(msg::Ping{1});
    msg::Pong pong;
    VERIFIER(app.attendre(pong) && pong.jeton == 1);
    // Un réglage connu hors de sa portée : une erreur d'adresse.
    app.envoyer(msg::Reglage{4, 0, reg::id::filtre1_coupure, 3300.0});
    msg::Erreur erreur;
    VERIFIER(app.attendre(erreur) && erreur.code == msg::erreur::adresse);
    // Plusieurs d'un coup : seul l'inconnu est noté.
    app.envoyer(msg::Reglages{0, {{0, reg::id::osc1_fin, 4.0}, {0, 65000, 1.0}}});
    VERIFIER(app.attendre(ignore) && ignore == (msg::Ignore{0, 0, 0, 65000}));
    // Un message d'un code inconnu : sauté et noté, et la suite se lit.
    app.brut({5, 0, 0, 0, 0xE7, 0x03, 9, 9, 9});
    VERIFIER(app.attendre(ignore) && ignore == (msg::Ignore{1, 0, 0, 999}));
    // Un message d'une fiche à venir : noté aussi.
    app.envoyer(msg::Transport{1, 0});
    VERIFIER(app.attendre(ignore) && ignore == (msg::Ignore{1, 0, 0, msg::Transport::CODE}));
    app.envoyer(msg::Ping{2});
    VERIFIER(app.attendre(pong) && pong.jeton == 2);
}

ESSAI(moteur_refuse_un_secret_faux) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    {
        App intrus;
        VERIFIER(intrus.connecter(moteur.chemin));
        intrus.envoyer(msg::Bonjour{msg::VERSION, "0123456789abcdef0123456789abcdeX", "intrus"});
        msg::Message m;
        VERIFIER(intrus.recevoir(m) == 0);      // la prise se ferme, sans un mot
    }
    {
        App sans_bonjour;
        VERIFIER(sans_bonjour.connecter(moteur.chemin));
        sans_bonjour.envoyer(msg::Ping{1});
        msg::Message m;
        VERIFIER(sans_bonjour.recevoir(m) == 0);
    }
    {
        App vieille;
        VERIFIER(vieille.connecter(moteur.chemin));
        vieille.envoyer(msg::Bonjour{static_cast<std::uint16_t>(msg::VERSION + 1), SECRET, "trop neuve"});
        msg::Erreur erreur;
        VERIFIER(vieille.attendre(erreur) && erreur.code == msg::erreur::version);
    }
    // Le moteur tourne toujours, et la bonne app entre.
    App app;
    VERIFIER(app.connecter(moteur.chemin) && app.saluer());
}

ESSAI(moteur_survit_a_une_trame_cassee) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    {
        App app;
        VERIFIER(app.connecter(moteur.chemin) && app.saluer());
        app.brut({0xFF, 0xFF, 0xFF, 0xFF, 1, 2});
        msg::Erreur erreur;
        VERIFIER(app.attendre(erreur) && erreur.code == msg::erreur::protocole);
        msg::Message m;
        VERIFIER(app.recevoir(m) == 0);
    }
    {
        App app;
        VERIFIER(app.connecter(moteur.chemin) && app.saluer());
        app.brut({3, 0, 0, 0, 12, 0, 1});       // un réglage tronqué
        msg::Erreur erreur;
        VERIFIER(app.attendre(erreur) && erreur.code == msg::erreur::protocole);
    }
    App app;
    VERIFIER(app.connecter(moteur.chemin) && app.saluer());
}

ESSAI(moteur_une_seule_app) {
    Moteur moteur;
    App app, seconde;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    VERIFIER(seconde.connecter(moteur.chemin));
    seconde.envoyer(msg::Bonjour{msg::VERSION, SECRET, "seconde"});
    msg::Message m;
    VERIFIER(seconde.recevoir(m) == 0);
    app.envoyer(msg::Ping{3});
    msg::Pong pong;
    VERIFIER(app.attendre(pong) && pong.jeton == 3);
}

ESSAI(moteur_s_arrete_quand_l_entree_se_ferme) {
    // L'app partie ou plantée, le système ferme l'entrée standard du moteur : il s'arrête seul.
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    moteur.fermer_entree();
    VERIFIER(moteur.attendre_fin() == 0);
    VERIFIER(!moteur.prise_la());
    // Le dossier de la prise, fait pour elle seule, part avec elle : rien ne reste.
    struct stat s {};
    VERIFIER(stat(moteur.dossier.c_str(), &s) != 0);
    msg::Message m;
    VERIFIER(app.recevoir(m) == 0);
}

ESSAI(moteur_s_arrete_au_signal) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    kill(moteur.pid, SIGTERM);
    VERIFIER(moteur.attendre_fin() == 0);
    VERIFIER(!moteur.prise_la());
}

ESSAI(moteur_sans_secret_ne_part_pas) {
    Moteur moteur;
    VERIFIER(!moteur.lancer("court", true));
    VERIFIER(moteur.attendre_fin() == 2);
    VERIFIER(!moteur.prise_la());
}
