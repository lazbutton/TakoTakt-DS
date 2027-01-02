// TakoTakt Atelier : l'export dans un processus à part (voir export.h).
#include "lien/export.h"

#include <algorithm>
#include <cerrno>
#include <csignal>
#include <cstddef>
#include <cstdlib>
#include <cstring>
#include <utility>

#include <fcntl.h>
#include <mach-o/dyld.h>
#include <spawn.h>
#include <sys/wait.h>
#include <unistd.h>

#include "impression/boucle.h"

extern char** environ;

namespace atelier::lien {

namespace {

std::string ce_programme() {
    std::uint32_t taille = 0;
    _NSGetExecutablePath(nullptr, &taille);
    std::string s(taille, 0);
    if (_NSGetExecutablePath(s.data(), &taille) != 0) return {};
    s.resize(std::strlen(s.c_str()));
    return s;
}

void fermer(int& fd) {
    if (fd >= 0) close(fd);
    fd = -1;
}

}  // namespace

bool ExportAPart::lancer(std::vector<std::uint8_t> projet, const Demande& d, std::string& pourquoi) {
    std::vector<std::string> mots = {"--rendre", "-", d.vers, "--messages", "--avance", "--frequence", std::to_string(d.frequence), "--format", std::to_string(d.bits)};
    if (d.deroule) mots.emplace_back("--deroule");
    else mots.insert(mots.end(), {"--mesures", std::to_string(d.mesures), "--depuis", std::to_string(d.depuis)});
    if (d.tenue && !d.deroule) mots.emplace_back("--tenue");
    if (d.pistes) mots.emplace_back("--pistes");
    return partir(std::move(projet), d.vers, std::move(mots), pourquoi);
}

bool ExportAPart::imprimer(std::vector<std::uint8_t> projet, const AImprimer& d, std::string& pourquoi) {
    std::string variations;
    for (int v = 0; v < impression::VARIATIONS; v++)
        if ((d.variations >> v & 1) != 0) variations += (variations.empty() ? "" : ",") + std::to_string(v);
    return partir(std::move(projet), d.vers,
                  {"--imprimer", "-", d.vers, "--avance", "--tranche", std::to_string(d.tranche), "--impulsions", std::to_string(d.impulsions), "--variations", variations}, pourquoi);
}

bool ExportAPart::partir(std::vector<std::uint8_t> projet, const std::string& vers, std::vector<std::string> mots, std::string& pourquoi) {
    if (const std::string non = refus(vers); !non.empty()) {
        pourquoi = non;
        return false;
    }
    int entree[2] = {-1, -1}, sortie[2] = {-1, -1};
    if (pipe(entree) != 0 || pipe(sortie) != 0) {
        pourquoi = std::strerror(errno);
        for (int* t : {entree, sortie})
            for (int k = 0; k < 2; k++) fermer(t[k]);
        return false;
    }
    mots.insert(mots.begin(), ce_programme());
    std::vector<char*> argv;
    for (std::string& m : mots) argv.push_back(m.data());
    argv.push_back(nullptr);

    // Rien d'autre que ses trois flux n'y passe : ni la prise, ni l'entrée qui tient le moteur en vie.
    // Ce qu'il dit de travers revient avec le reste.
    posix_spawn_file_actions_t gestes;
    posix_spawn_file_actions_init(&gestes);
    posix_spawn_file_actions_adddup2(&gestes, entree[0], STDIN_FILENO);
    posix_spawn_file_actions_adddup2(&gestes, sortie[1], STDOUT_FILENO);
    posix_spawn_file_actions_adddup2(&gestes, sortie[1], STDERR_FILENO);
    posix_spawnattr_t reglages;
    posix_spawnattr_init(&reglages);
    posix_spawnattr_setflags(&reglages, POSIX_SPAWN_CLOEXEC_DEFAULT);
    int e = posix_spawn(&pid_, argv[0], &gestes, &reglages, argv.data(), environ);
    posix_spawn_file_actions_destroy(&gestes);
    posix_spawnattr_destroy(&reglages);
    fermer(entree[0]);
    fermer(sortie[1]);
    if (e != 0) {
        pid_ = -1;
        fermer(entree[1]);
        fermer(sortie[0]);
        pourquoi = std::strerror(e);
        return false;
    }
    // Le projet passe à mesure que l'autre le lit. S'il meurt en route, l'écriture échoue, sans signal, et ce
    // qu'il a dit de son échec revient par l'autre tuyau.
    fcntl(entree[1], F_SETNOSIGPIPE, 1);
    ecrit_ = std::thread([fd = entree[1], projet = std::move(projet)] {
        for (std::size_t fait = 0; fait < projet.size();) {
            const ssize_t n = write(fd, projet.data() + fait, projet.size() - fait);
            if (n < 0 && errno == EINTR) continue;
            if (n <= 0) break;
            fait += static_cast<std::size_t>(n);
        }
        close(fd);
    });
    dit_ = sortie[0];
    fcntl(dit_, F_SETFL, O_NONBLOCK);
    part_ = 0;
    mesures_.clear();
    recu_.clear();
    vers_ = vers;
    return true;
}

Export::Etat ExportAPart::lire() {
    char t[4096];
    ssize_t n = 0;
    while ((n = read(dit_, t, sizeof t)) > 0 || (n < 0 && errno == EINTR))
        if (n > 0) recu_.append(t, static_cast<std::size_t>(n));
    // Les lignes entières ; « avance 0.25 » et « mesure … » se retiennent, le reste attend la fin.
    std::string garde;
    std::size_t debut = 0, fin = 0;
    while ((fin = recu_.find('\n', debut)) != std::string::npos) {
        std::string ligne = recu_.substr(debut, fin - debut);
        debut = fin + 1;
        if (ligne.rfind("avance ", 0) == 0) part_ = std::clamp(std::atof(ligne.c_str() + 7), part_, 1.0);
        else if (outils::FichierMesure f; outils::lire_la_mesure(ligne, f)) mesures_.push_back(std::move(f));
        else garde += ligne + "\n";
    }
    recu_ = garde + recu_.substr(debut);
    Etat etat;
    etat.part = part_;
    if (n < 0) return etat;         // rien de plus pour l'instant
    int code = 0;
    waitpid(pid_, &code, 0);
    pid_ = -1;
    if (ecrit_.joinable()) ecrit_.join();
    fermer(dit_);
    etat.fini = true;
    etat.bon = WIFEXITED(code) && WEXITSTATUS(code) == 0;
    if (etat.bon) {
        etat.mesures = std::move(mesures_);
        return etat;
    }
    // Ce qu'il a dit de son échec, sans le nom du programme.
    const std::string nom = "atelier-moteur : ";
    std::size_t i = recu_.rfind(nom);
    etat.texte = i == std::string::npos ? "l'export s'est arrêté" : recu_.substr(i + nom.size());
    while (!etat.texte.empty() && etat.texte.back() == '\n') etat.texte.pop_back();
    return etat;
}

void ExportAPart::arreter() {
    if (pid_ > 0) {
        // SIGTERM : il s'arrête en effaçant ce qu'il avait entamé.
        kill(pid_, SIGTERM);
        waitpid(pid_, nullptr, 0);
    }
    pid_ = -1;
    if (ecrit_.joinable()) ecrit_.join();       // plus personne ne lit : il finit tout de suite
    fermer(dit_);
}

}  // namespace atelier::lien
