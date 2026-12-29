// TakoTakt Atelier : poser un morceau sur la carte d'une DS (voir carte.h).
#include "outils/carte.h"

#include <algorithm>
#include <cerrno>
#include <csignal>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <optional>
#include <string_view>
#include <utility>
#include <vector>

#include <dirent.h>
#include <fcntl.h>
#include <strings.h>
#include <sys/stat.h>
#include <unistd.h>

#include "ds/relire.h"
#include "outils/json.h"
#include "outils/morceaux.h"

extern "C" {
#include "colis.h"
#include "fichier_son.h"
#include "projet.h"
}

namespace atelier::outils {

namespace {

constexpr const char* DEBUT = ".takotakt-";         // un point : la DS et macOS passent
constexpr const char* FIN = ".tmp";
constexpr std::size_t FICHIER_AU_PLUS = 1u << 26;

struct Faute {
    int erreur = 0;
    std::string quoi;
};

const char* refus_de(int e) {
    switch (e) {
        case ENOSPC: case EDQUOT: case EFBIG: return "pleine";
        case EROFS: case EACCES: case EPERM: return "protegee";
        case ENOENT: case ENXIO: case EIO: case ENODEV: case ENOTDIR: case EBADF: return "partie";
        case ECANCELED: return "arret";
        default: return "moteur";
    }
}

// Un vrai dossier : un lien, qu'une carte prêtée peut porter, mènerait ailleurs sur le Mac.
bool est_un_dossier(const std::string& chemin) {
    struct stat st{};
    if (lstat(chemin.c_str(), &st) != 0) return false;
    if (S_ISDIR(st.st_mode)) return true;
    errno = ENOTDIR;
    return false;
}

std::vector<std::string> fichiers_de(const std::string& dossier) {
    std::vector<std::string> l;
    DIR* d = opendir(dossier.c_str());
    if (d == nullptr) return l;
    while (const dirent* e = readdir(d)) l.emplace_back(e->d_name);
    closedir(d);
    std::sort(l.begin(), l.end());
    return l;
}

std::optional<std::vector<std::uint8_t>> lire(const std::string& chemin) {
    const int f = open(chemin.c_str(), O_RDONLY | O_NOFOLLOW | O_CLOEXEC);
    if (f < 0) return std::nullopt;
    std::vector<std::uint8_t> o;
    std::uint8_t t[65536];
    ssize_t n = 0;
    while (o.size() < FICHIER_AU_PLUS && (n = read(f, t, sizeof t)) > 0) o.insert(o.end(), t, t + n);
    const int e = errno;
    close(f);
    errno = e;
    if (n < 0) return std::nullopt;
    return o;
}

class Pose_ {
public:
    Pose_(std::string takotakt, const PoserSurLaCarte& comment) : carte_(std::move(takotakt)), comment_(comment), essai_reste_(comment.essai_octets) {}

    SurLaCarte faire(const std::string& dossier) {
        const std::string projets = carte_ + "/projets", sons = carte_ + "/sons";
        if (!est_un_dossier(carte_) || !est_un_dossier(projets)) return rater(errno, projets);
        balayer(projets);

        // Ce qu'on porte : un projet que la DS relit, et ses sons.
        projet_t p;
        std::vector<Son> portes;
        if (const Faute f = prendre(dossier, p, portes); f.erreur != 0) return {"", f.erreur == EINVAL ? "moteur" : refus_de(f.erreur), f.quoi};
        std::size_t total = sizeof p;
        for (const Son& s : portes) total += s.octets.size();
        total_ = static_cast<double>(total);

        if (!portes.empty() && !est_un_dossier(sons)) {
            if (errno != ENOENT || mkdir(sons.c_str(), 0777) != 0) return rater(errno, sons);
            fait_sons_ = sons;
        }
        if (!portes.empty()) balayer(sons);
        for (Son& s : portes) {
            // Le même son y est déjà, sous ce nom : c'est le sien. Un autre a pris le nom : il en prend un libre, et le projet le suit.
            const auto la = sous_ce_nom(sons, s.nom, ".son");
            if (la && empreinte_de(*la) == s.empreinte) {
                // Une réception coupée sur la DS se défait à son prochain démarrage (source/ds/stockage.c) : elle ôterait ce son, s'il
                // en venait. Il sert maintenant : qu'elle le garde.
                unlink((carte_ + "/arrive/journal").c_str());
                unlink((carte_ + "/arrive/journal.tmp").c_str());
                avancer(s.octets.size());
                continue;
            }
            std::string nom;
            if (!ranger(sons, s.nom, s.nom, ".son", s.octets, nom, &p)) return defaire();
            if (nom != s.nom) colis_renommer(&p, s.nom.c_str(), nom.c_str());
        }
        if (projet_valider(&p) == 0) return rater(EINVAL, "projet");
        char voulu[FICHIER_MAX];
        projet_fichier_de(p.nom, voulu);
        const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
        std::string nom;
        if (!ranger(projets, voulu, p.nom, ".sds", {o, o + sizeof p}, nom)) return defaire();
        // Sur une carte FAT, macOS pose à côté de chaque fichier ce qu'il en sait (« ._moon.sds »). La DS le passe ; il n'y sert à rien.
        for (const std::string& f : faits_) unlink((f.substr(0, f.rfind('/') + 1) + "._" + f.substr(f.rfind('/') + 1)).c_str());
        synchroniser(projets);
        synchroniser(sons);
        return {nom, "", ""};
    }

private:
    struct Son {
        std::string nom;
        std::vector<std::uint8_t> octets;
        std::uint32_t empreinte = 0;
    };

    // Ce qu'écrit --vers-ds. EINVAL : ce n'en est pas.
    static Faute prendre(const std::string& dossier, projet_t& p, std::vector<Son>& sons) {
        int projets = 0;
        for (const std::string& f : fichiers_de(dossier + "/projets")) {
            if (f[0] == '.' || !f.ends_with(".sds")) continue;
            const auto o = lire(dossier + "/projets/" + f);
            if (!o || !ds::relire_projet(*o, p) || projets++ > 0) return {EINVAL, f};
        }
        if (projets == 0) return {EINVAL, "no song"};
        char noms[COLIS_SONS_MAX][FICHIER_MAX];
        const int n = colis_sons(&p, noms);
        for (int i = 0; i < n; i++) {
            const auto o = lire(dossier + "/sons/" + noms[i] + ".son");
            if (!o) continue;                       // un son que la carte de la DS a peut-être : le projet le nomme, on ne l'a pas
            Son s{noms[i], *o, empreinte_de(*o)};
            if (s.empreinte == 0) return {EINVAL, s.nom};
            sons.push_back(std::move(s));
        }
        return {};
    }

    // Ce qu'un envoi interrompu avait laissé.
    static void balayer(const std::string& ou) {
        for (const std::string& f : fichiers_de(ou))
            if (f.starts_with(DEBUT) && f.ends_with(FIN)) unlink((ou + "/" + f).c_str());
    }

    // La carte ne distingue pas les majuscules ; un dossier du Mac non plus, d'ordinaire.
    static std::optional<std::vector<std::uint8_t>> sous_ce_nom(const std::string& ou, const std::string& nom, const char* ext) {
        for (const std::string& f : fichiers_de(ou))
            if (strcasecmp(f.c_str(), (nom + ext).c_str()) == 0) return lire(ou + "/" + f);
        return std::nullopt;
    }

    // Écrit ces octets sous ce nom, ou sous le premier libre d'après la DS (« nomme » : ce dont elle le tire). « pris » : lui.
    // « p », pour un son : un nom que ce projet donne à un autre n'est pas libre (colis_nomme).
    bool ranger(const std::string& ou, const std::string& voulu, const char* nomme, const char* ext, const std::vector<std::uint8_t>& octets, std::string& pris,
                const projet_t* p = nullptr) {
        const std::string provisoire = ou + "/" + DEBUT + std::to_string(getpid()) + FIN;
        if (!ecrire(provisoire, octets)) {
            const int e = errno;
            unlink(provisoire.c_str());
            return noter(e, voulu);
        }
        const std::vector<std::string> la = fichiers_de(ou);
        struct Vu {
            const std::vector<std::string>* noms;
            const char* ext;
            const projet_t* p;
        } vu{&la, ext, nullptr};
        const auto est_pris = [](const char* fichier, void* ctx) {
            const Vu& v = *static_cast<const Vu*>(ctx);
            if (v.p != nullptr && colis_nomme(v.p, fichier)) return true;
            const std::string f = std::string(fichier) + v.ext;
            return std::any_of(v.noms->begin(), v.noms->end(), [&](const std::string& x) { return strcasecmp(x.c_str(), f.c_str()) == 0; });
        };
        char libre[FICHIER_MAX] = {};
        std::memcpy(libre, voulu.data(), std::min(voulu.size(), sizeof libre - 1));
        int e = 0;
        if (est_pris(libre, &vu)) {
            vu.p = p;
            if (!projet_fichier_choisir(nomme, "", est_pris, &vu, libre)) e = EEXIST;
        }
        const std::string vers = ou + "/" + libre + ext;
        if (e == 0 && deplacer(provisoire, vers, e) == Pose::fait) {
            faits_.push_back(vers);
            pris = libre;
            return true;
        }
        unlink(provisoire.c_str());
        return noter(e != 0 ? e : EEXIST, libre);
    }
    bool ranger(const std::string& ou, const std::string& voulu, const std::string& nomme, const char* ext, const std::vector<std::uint8_t>& octets, std::string& pris,
                const projet_t* p = nullptr) {
        return ranger(ou, voulu, nomme.c_str(), ext, octets, pris, p);
    }

    bool ecrire(const std::string& chemin, const std::vector<std::uint8_t>& octets) {
        const int f = open(chemin.c_str(), O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0666);
        if (f < 0) return false;
        bool bon = true;
        for (std::size_t fait = 0; bon && fait < octets.size();) {
            const std::size_t n = std::min<std::size_t>(octets.size() - fait, 32768);
            if (n > essai_reste_) {
                errno = comment_.essai_erreur;
                bon = false;
                break;
            }
            essai_reste_ -= n;
            const ssize_t k = write(f, octets.data() + fait, n);
            if (k < 0 && errno == EINTR) continue;
            bon = k > 0;
            fait += static_cast<std::size_t>(std::max<ssize_t>(k, 0));
            if (bon && !avancer(static_cast<std::size_t>(k))) {
                errno = ECANCELED;
                bon = false;
            }
        }
        // Sur la carte, pas seulement dans la mémoire du Mac : elle peut partir sans être éjectée.
        if (bon && fcntl(f, F_FULLFSYNC) != 0) bon = fsync(f) == 0;
        const int e = errno;
        bon = close(f) == 0 && bon;
        if (!bon && e != 0) errno = e;
        return bon;
    }
    static void synchroniser(const std::string& dossier) {
        const int d = open(dossier.c_str(), O_RDONLY | O_CLOEXEC);
        if (d < 0) return;
        if (fcntl(d, F_FULLFSYNC) != 0) fsync(d);
        close(d);
    }

    bool avancer(std::size_t n) {
        fait_ += static_cast<double>(n);
        return comment_.avance(std::min(1.0, fait_ / total_));
    }
    bool noter(int e, const std::string& quoi) {
        faute_ = {e, quoi};
        return false;
    }
    static SurLaCarte rater(int e, const std::string& quoi) { return {"", refus_de(e), quoi + ": " + std::strerror(e)}; }
    // Tout ce qu'on y a mis s'en va.
    SurLaCarte defaire() {
        for (const std::string& f : faits_) unlink(f.c_str());
        if (!fait_sons_.empty()) rmdir(fait_sons_.c_str());
        return rater(faute_.erreur, faute_.quoi);
    }

    std::string carte_, fait_sons_;
    const PoserSurLaCarte& comment_;
    std::vector<std::string> faits_;
    Faute faute_;
    double fait_ = 0, total_ = 1;
    std::size_t essai_reste_;
};

volatile std::sig_atomic_t arrete = 0;
void arreter(int) { arrete = 1; }

}  // namespace

std::uint32_t empreinte_de(const std::vector<std::uint8_t>& octets) {
    fson_lecteur_t l;
    const auto lire_dedans = [](void* ctx, std::uint32_t ou, void* vers, std::uint32_t n) {
        const auto& o = *static_cast<const std::vector<std::uint8_t>*>(ctx);
        if (ou > o.size() || n > o.size() - ou) return false;
        std::memcpy(vers, o.data() + ou, n);
        return true;
    };
    if (fson_ouvrir(&l, lire_dedans, const_cast<std::vector<std::uint8_t>*>(&octets), static_cast<std::uint32_t>(octets.size())) != FSON_OK) return 0;
    std::vector<std::uint8_t> tampon(FSON_BLOC);
    return fson_verifier(&l, tampon.data(), FSON_BLOC) == FSON_OK ? fson_empreinte(&l) : 0;
}

SurLaCarte poser_sur_la_carte(const std::string& dossier, const std::string& takotakt, const PoserSurLaCarte& comment) {
    return Pose_(takotakt, comment).faire(dossier);
}

bool commande_carte(int argc, char** argv, int& code) {
    if (argc < 2 || std::string_view(argv[1]) != "--poser-carte") return false;
    code = 2;
    if (argc != 4) {
        std::fputs("atelier-moteur --poser-carte <dossier> <carte/takotakt>\n", stderr);
        return true;
    }
    std::signal(SIGTERM, arreter);
    std::signal(SIGINT, arreter);
    std::signal(SIGPIPE, SIG_IGN);
    PoserSurLaCarte comment;
    int dite = -1;
    comment.avance = [&dite](double part) {
        if (const int c = static_cast<int>(part * 100); c != dite) {
            dite = c;
            std::printf("avance %.2f\n", c / 100.0);
            std::fflush(stdout);
        }
        return arrete == 0;
    };
    const SurLaCarte r = poser_sur_la_carte(argv[2], argv[3], comment);
    Json j = Json::un_objet();
    j.mettre("fichier", Json::de(r.fichier));
    j.mettre("refus", Json::de(r.refus));
    j.mettre("detail", Json::de(r.detail));
    std::fputs(ecrire_json(j).c_str(), stdout);
    code = r.fichier.empty() ? 1 : 0;
    return true;
}

}  // namespace atelier::outils
