// TakoTakt Atelier : les commandes sans l'app (voir commandes.h).
#include "outils/commandes.h"

#include <cerrno>
#include <cmath>
#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <string_view>
#include <vector>

#include "ds/console.h"
#include "ds/relire.h"
#include "impression/imprimer.h"
#include "lien/projet.h"
#include "outils/carte.h"
#include "outils/futs.h"
#include "outils/importer.h"
#include "outils/intensites.h"
#include "outils/midi.h"
#include "outils/morceaux.h"
#include "outils/rendre.h"
#include "outils/sons.h"
#include "outils/vers_ds.h"
#include "plugins/recherche.h"

extern "C" {
#include "projet.h"
}

namespace atelier::outils {

namespace {

// Un projet de la DS fait moins de 3 Ko : au-delà d'un mégaoctet, ce n'en est pas un. Un projet de l'Atelier,
// dit par ses messages, moins d'un mégaoctet aussi, verrous compris ; on laisse de la marge.
constexpr std::size_t FICHIER_MAX_OCTETS = 1 << 20, MESSAGES_MAX_OCTETS = 1 << 26, SON_MAX_OCTETS = 1 << 26;

bool lire_fichier(const std::string& chemin, std::vector<std::uint8_t>& o, std::size_t au_plus = FICHIER_MAX_OCTETS) {
    std::FILE* f = chemin == "-" ? stdin : std::fopen(chemin.c_str(), "rb");
    if (f == nullptr) {
        std::fprintf(stderr, "atelier-moteur : %s : %s\n", chemin.c_str(), std::strerror(errno));
        return false;
    }
    std::uint8_t t[4096];
    std::size_t n = 0;
    errno = 0;
    while (o.size() <= au_plus && (n = std::fread(t, 1, sizeof t, f)) > 0) o.insert(o.end(), t, t + n);
    bool rate = std::ferror(f) != 0;
    int erreur = errno;
    if (f != stdin) std::fclose(f);
    if (rate) std::fprintf(stderr, "atelier-moteur : %s : %s\n", chemin.c_str(), std::strerror(erreur));
    return !rate;
}

// Les sons du Lab que nomme un .sds, pris dans ce dossier (takotakt/sons/ d'une carte). Celui qui n'y est pas se dit, et
// manquera au morceau comme sur la DS.
lien::SonsDits sons_du_dossier(const std::vector<std::uint8_t>& sds, const std::string& dossier) {
    lien::SonsDits sons;
    if (dossier.empty()) return sons;
    for (const std::string& nom : lien::sons_nommes(sds)) {
        std::vector<std::uint8_t> o;
        if (lire_fichier(dossier + "/" + nom + ".son", o, SON_MAX_OCTETS)) sons[ds::SonsDuLab::cle(nom)] = std::move(o);
    }
    return sons;
}

std::string sans_dossier(const std::string& chemin) {
    std::size_t barre = chemin.rfind('/');
    return barre == std::string::npos ? chemin : chemin.substr(barre + 1);
}

bool nombre(const char* texte, long bas, long haut, long& v) {
    char* fin = nullptr;
    errno = 0;
    v = std::strtol(texte, &fin, 10);
    return errno == 0 && fin != texte && *fin == 0 && v >= bas && v <= haut;
}

int importer(int argc, char** argv) {
    if (argc != 3) {
        std::fputs(AIDE_COMMANDES, stderr);
        return 2;
    }
    std::vector<std::uint8_t> o;
    // Un son du Lab porte ses échantillons : une nappe passe le mégaoctet d'un .sds.
    const bool son = std::string_view(argv[2]).ends_with(".son");
    if (!lire_fichier(argv[2], o, son ? SON_MAX_OCTETS : FICHIER_MAX_OCTETS)) return 1;
    std::string json = importer_json(o, sans_dossier(argv[2]));
    if (json.empty()) {
        std::fprintf(stderr, "atelier-moteur : %s : le projet de la DS est illisible\n", argv[2]);
        return 1;
    }
    return std::fwrite(json.data(), 1, json.size(), stdout) == json.size() && std::fflush(stdout) == 0 ? 0 : 1;
}

// La démo de la DS, telle qu'un premier lancement l'écrirait sur la carte.
int demo(int argc, char** argv) {
    if (argc != 3) {
        std::fputs(AIDE_COMMANDES, stderr);
        return 2;
    }
    projet_t p;
    projet_defaut(&p);
    const std::vector<std::uint8_t> o = ds::octets_du_projet(p);
    std::FILE* f = std::fopen(argv[2], "wb");
    bool bon = f != nullptr && std::fwrite(o.data(), 1, o.size(), f) == o.size();
    if (f != nullptr) bon = std::fclose(f) == 0 && bon;
    if (!bon) std::fprintf(stderr, "atelier-moteur : %s : %s\n", argv[2], std::strerror(errno));
    return bon ? 0 : 1;
}

// Un signal d'arrêt : le rendu s'abandonne au prochain lot, et n'a rien laissé derrière lui.
volatile std::sig_atomic_t arrete = 0;
void arreter(int) { arrete = 1; }

int rendre_fichier(int argc, char** argv) {
    Rendu quoi;
    std::vector<std::string> noms;
    std::string dossier_des_sons;
    bool suivre = false, compris = true, messages = false, ds_seule = false;
    for (int i = 2; i < argc && compris; i++) {
        std::string_view a = argv[i];
        long v = 0;
        if (a == "--pistes") quoi.pistes = true;
        else if (a == "--deroule") quoi.deroule = true;
        else if (a == "--avance") suivre = true;
        else if (a == "--messages") messages = true;
        else if (a == "--ds") ds_seule = true;
        else if (a == "--sons" && i + 1 < argc) dossier_des_sons = argv[++i];
        else if (a == "--frequence" && i + 1 < argc && nombre(argv[i + 1], FREQUENCE_MIN, FREQUENCE_MAX, v)) {
            quoi.frequence = static_cast<std::uint32_t>(v);
            i++;
        } else if (a == "--format" && i + 1 < argc && nombre(argv[i + 1], 16, 32, v) && (v == 16 || v == 24 || v == 32)) {
            quoi.format = v == 16 ? FormatWav::entier16 : (v == 24 ? FormatWav::entier24 : FormatWav::flottant32);
            i++;
        } else if (a == "--mesures" && i + 1 < argc && nombre(argv[i + 1], 0, 65535, v)) {
            quoi.mesures = static_cast<int>(v);
            i++;
        } else if (a == "--depuis" && i + 1 < argc && nombre(argv[i + 1], 0, 65535, v)) {
            quoi.depuis = static_cast<int>(v);
            i++;
        } else if (a == "--tenue") {
            quoi.tenue = true;
        } else if (a == "-" || a.substr(0, 2) != "--") {
            noms.emplace_back(a);
        } else {
            compris = false;
        }
    }
    // La console seule n'a pas de déroulé, et il a ses propres mesures.
    const bool une_section = quoi.depuis > 0 || quoi.tenue;
    if (!compris || noms.size() != 2 || (messages && ds_seule) || (quoi.deroule && (ds_seule || quoi.mesures > 0)) || (une_section && (quoi.deroule || ds_seule))) {
        std::fputs(AIDE_COMMANDES, stderr);
        return 2;
    }
    std::vector<std::uint8_t> o;
    if (!lire_fichier(noms[0], o, messages ? MESSAGES_MAX_OCTETS : FICHIER_MAX_OCTETS)) return 1;
    if (!messages && !ds::ConsoleDS::lisible(o)) {
        std::fprintf(stderr, "atelier-moteur : le projet de la DS est illisible\n");
        return 1;
    }
    std::signal(SIGTERM, arreter);
    std::signal(SIGINT, arreter);
    std::signal(SIGPIPE, SIG_IGN);
    // « avance 0.25 », une ligne par centième : ce que lit le moteur qui exporte pour l'app. Plus
    // personne au bout (il a planté) : le rendu s'abandonne.
    int dite = -1;
    auto avance = [&dite, suivre](double p) {
        int c = static_cast<int>(p * 100);
        if (!suivre || c == dite) return arrete == 0;
        dite = c;
        return std::printf("avance %.2f\n", c / 100.0) > 0 && std::fflush(stdout) == 0 && arrete == 0;
    };
    Rendus faits;
    std::string pourquoi;
    // Un .sds se rend comme l'app l'ouvre : le séquenceur Atelier le joue, la console rend ses cinq pistes.
    const lien::SonsDits sons = messages ? lien::SonsDits{} : sons_du_dossier(o, dossier_des_sons);
    ds::SonsDuLab lus;
    for (const auto& [nom, octets] : sons) lus.poser(nom, ds::SonDuLab::lire(octets));
    if (!messages && !ds_seule) o = lien::ProjetDit::depuis_ds(o, sons).en_trames();
    if (!(ds_seule ? rendre(o, noms[1], quoi, faits, pourquoi, avance, lus) : rendre_projet(o, noms[1], quoi, faits, pourquoi, avance))) {
        std::fprintf(stderr, "atelier-moteur : %s\n", pourquoi.c_str());
        return 1;
    }
    for (const std::string& f : faits.fichiers) std::printf("ecrit %s\n", f.c_str());
    if (suivre) {
        for (const FichierMesure& f : faits.fichiers_mesures) std::printf("%s\n", ligne_de_mesure(f).c_str());
        return 0;
    }
    std::printf("%d mesures, %.2f s, crête %.2f dB%s", faits.mesures, faits.secondes,
                20 * std::log10(faits.crete + 1e-10), faits.ecretees > 0 ? ", écrêté" : "");
    if (faits.intensite > -200) std::printf(", vraie crête %.2f dB, %.1f LUFS", 20 * std::log10(faits.vraie_crete + 1e-10), faits.intensite);
    std::printf("\n");
    return 0;
}

}  // namespace

bool commande(int argc, char** argv, int& code) {
    if (argc < 2) return false;
    std::string_view quoi = argv[1];
    if (quoi == "--importer") code = importer(argc, argv);
    else if (quoi == "--demo") code = demo(argc, argv);
    else if (quoi == "--rendre") code = rendre_fichier(argc, argv);
    else if (commande_sons(argc, argv, code) || commande_futs(argc, argv, code) || commande_intensites(argc, argv, code) || commande_midi(argc, argv, code) || commande_morceaux(argc, argv, code) || commande_vers_ds(argc, argv, code) || commande_carte(argc, argv, code) ||
             plugins::commande_plugins(argc, argv, code) || impression::commande_imprimer(argc, argv, code)) return true;
    else return false;
    return true;
}

}  // namespace atelier::outils
