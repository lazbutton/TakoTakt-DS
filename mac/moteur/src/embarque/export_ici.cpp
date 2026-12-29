// TakoTakt Atelier : l'export dans le même programme (voir export_ici.h).
#include "embarque/export_ici.h"

#include <cerrno>
#include <cstring>
#include <exception>
#include <utility>

#include <fcntl.h>
#include <unistd.h>

#include "outils/rendre.h"

namespace atelier::embarque {

bool ExportIci::lancer(std::vector<std::uint8_t> projet, const lien::Demande& d, std::string& pourquoi) {
    if (pourquoi = refus(d.vers); !pourquoi.empty()) return false;
    if (pipe(dit_) != 0) {
        pourquoi = std::strerror(errno);
        return false;
    }
    for (const int bout : dit_) {
        fcntl(bout, F_SETFL, O_NONBLOCK);       // plein, il réveille déjà
        fcntl(bout, F_SETFD, FD_CLOEXEC);
    }
    part_ = 0;
    arrete_ = false;
    fini_ = false;
    bon_ = false;
    pourquoi_.clear();
    vers_ = d.vers;
    // Sous les fils du son, au-dessus de ce que le système fait dans son coin : quelqu'un regarde l'avance.
    fil_ = Fil::lancer("atelier.export", QOS_CLASS_USER_INITIATED, [this, projet = std::move(projet), d] { rendre(projet, d); });
    if (fil_ == nullptr) {
        pourquoi = "The system has no thread left for the export";
        finir();
        return false;
    }
    return true;
}

void ExportIci::rendre(const std::vector<std::uint8_t>& projet, const lien::Demande& d) {
    const auto reveiller = [this] {
        const char c = 1;
        const ssize_t n = write(dit_[1], &c, 1);
        (void)n;
    };
    outils::Rendu quoi;
    quoi.frequence = d.frequence;
    quoi.format = d.bits == 16 ? outils::FormatWav::entier16 : (d.bits == 24 ? outils::FormatWav::entier24 : outils::FormatWav::flottant32);
    quoi.mesures = d.deroule ? 0 : d.mesures;
    quoi.deroule = d.deroule;
    quoi.pistes = d.pistes;
    outils::Rendus faits;
    int dite = -1;
    const auto avance = [&](double p) {
        part_ = p;
        if (const int c = static_cast<int>(p * 100); c != dite) {
            dite = c;
            reveiller();
        }
        return !arrete_;
    };
    // Dans un programme à part, un export à qui la mémoire manque tomberait seul. Ici il emporterait l'app.
    try {
        bon_ = outils::rendre_projet(projet, d.vers, quoi, faits, pourquoi_, avance, d.console);
    } catch (const std::exception& e) {
        bon_ = false;
        pourquoi_ = std::string("The export stopped: ") + e.what();
    }
    fini_ = true;
    reveiller();
}

lien::Export::Etat ExportIci::lire() {
    char jete[256];
    while (read(dit_[0], jete, sizeof jete) > 0) {}
    Etat etat;
    etat.part = part_;
    if (!fini_) return etat;
    fil_.reset();
    etat.fini = true;
    etat.bon = bon_;
    if (!bon_) etat.texte = pourquoi_;
    finir();
    return etat;
}

void ExportIci::arreter() {
    arrete_ = true;
    fil_.reset();
    finir();
}

void ExportIci::finir() {
    for (int& bout : dit_) {
        if (bout >= 0) close(bout);
        bout = -1;
    }
}

}  // namespace atelier::embarque
