// TakoTakt Atelier : rendre un bras en boucles (voir imprimer.h).
#include "impression/imprimer.h"

#include <algorithm>
#include <cerrno>
#include <cmath>
#include <csignal>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <string_view>
#include <utility>

#include "impression/aac.h"
#include "impression/boucle.h"
#include "lien/projet.h"
#include "noyau/atelier.h"
#include "plugins/liste.h"
#include "plugins/rangement.h"
#include "sequence/conducteur.h"

namespace atelier::impression {

namespace {

constexpr double FREQUENCE = 48000;
constexpr int PRELUDE_TOURS = 64;       // comme l'export : ce qui se calcule d'avance se calcule
// Avant le tour qu'on garde : la fin d'un écho ou d'une réverbe du bras y est, comme quand il tourne depuis un moment.
constexpr double ELAN_S = 6;
constexpr double REPOS_MAX_S = 30;
constexpr double CRETE = 0.9;           // le codeur dépasse un peu ce qu'on lui donne
constexpr double MUET = 1e-5;           // −100 dB : rien ne joue
constexpr int AUTOUR = 2048 + 240;      // de part et d'autre de la boucle, elle-même : le codeur n'y voit pas de bord

}  // namespace

bool imprimer(std::span<const std::uint8_t> trames, const Demande& d, std::vector<msg::PisteImprimee>& faites, std::string& pourquoi,
              const outils::Avance& avance) {
    faites.clear();
    const auto rate = [&pourquoi](const std::string& raison) {
        pourquoi = raison;
        return false;
    };
    Atelier atelier(OptionsAtelier{FREQUENCE, 0, 1, true, true});
    sequence::Conducteur conducteur;
    conducteur.frequence(FREQUENCE);
    atelier.mener(&conducteur);
    lien::ProjetLu projet;
    if (!est_instrument(d.tranche) || !lien::relire(trames, atelier, projet)) return rate("this track cannot be printed");
    plugins::Rangement plugins;
    {
        plugins::Liste liste;
        liste.lire(plugins::lieux_dits().garde);
        plugins::Rangement::Dire dire;
        dire.tenir = [&atelier](std::uint8_t tranche, std::uint8_t emplacement, const BoutonsTenus& b) {
            return atelier.tenir(tranche, emplacement, b) == Atelier::Suite::fait;
        };
        plugins.relire(trames, liste, dire);
        if (const std::string defaut = plugins.en_defaut(); !defaut.empty()) return rate(defaut);
    }
    // La boucle est celle de la piste, pas d'une scène : la première, d'où part la lecture, ne lui prête ni son tempo, ni ses
    // accords, ni son son. Les accords sont ceux du morceau, la suite A.
    projet.morceau->scenes[0].tempo = 0;
    projet.morceau->scenes[0].suite = 0;
    projet.morceau->scenes[0].sons.fill(sequence::AUCUN_VERROU);
    const double exacte = d.impulsions * FREQUENCE * 60 / (projet.morceau->tempo * sequence::IMPULSIONS_NOIRE);
    if (d.impulsions == 0 || exacte > SECONDES_MAX * FREQUENCE || exacte < 4 * AUTOUR) return rate("this loop is too long to print");
    conducteur.charger(std::move(projet.morceau));
    atelier.a_l_arret();
    conducteur.a_l_arret();

    std::vector<double> sortie(2 * TOUR);
    const auto tourner = [&] {
        std::fill(sortie.begin(), sortie.end(), 0.0);
        atelier.ajouter(sortie.data(), TOUR);
        PourLaDS p;
        while (atelier.vers_la_ds().tirer(p)) {}
        Releve r;
        while (atelier.relever(r)) {}
        sequence::PlaceDite place;
        while (conducteur.relever(place)) {}
        atelier.ramasser();
        conducteur.ramasser();
        plugins.ronde({});
    };
    for (int i = 0; i < PRELUDE_TOURS; i++) tourner();

    const auto n = static_cast<std::size_t>(std::lrint(exacte)), suite = static_cast<std::size_t>(FONDU_S * FREQUENCE);
    const double tours = std::max(1.0, std::ceil(ELAN_S * FREQUENCE / exacte));
    const auto debut = static_cast<std::size_t>(std::ceil(tours * exacte - 1e-6));
    double fait = 0;
    for (const std::uint8_t v : d.variations) {
        if (v >= VARIATIONS) continue;
        conducteur.envoyer({.quoi = sequence::Commande::Quoi::variation, .tranche = d.tranche, .rang = v});
        conducteur.envoyer({.quoi = sequence::Commande::Quoi::lire});
        // Ce qui sort de la piste, à partir du premier pas : son retard se saute, à la trame près.
        std::vector<float> son(2 * (n + suite));
        const std::uint64_t depart = atelier.trames();
        std::uint64_t retard = 0;
        for (std::size_t garde = 0; garde < n + suite;) {
            tourner();
            if (retard == 0) retard = static_cast<std::uint64_t>(atelier.alignement().avant_general());
            const std::uint64_t ici = atelier.trames() - TOUR - depart, premiere = debut + retard;
            const double *g = atelier.contribution(d.tranche, 0), *dr = atelier.contribution(d.tranche, 1);
            for (std::uint64_t i = 0; i < TOUR && garde < n + suite; i++) {
                if (ici + i < premiere) continue;
                son[2 * garde] = static_cast<float>(g[i]);
                son[2 * garde + 1] = static_cast<float>(dr[i]);
                garde++;
            }
            const double part = static_cast<double>(ici + TOUR) / static_cast<double>(premiere + n + suite);
            if (avance && !avance(std::min(1.0, (fait + part) / static_cast<double>(d.variations.size())))) return rate("printing was stopped");
        }
        if (const std::string defaut = plugins.en_defaut(); !defaut.empty()) return rate(defaut);
        fait += 1;
        conducteur.envoyer({.quoi = sequence::Commande::Quoi::arreter});
        // La suivante part du silence, comme elle.
        for (int i = 0; i < static_cast<int>(REPOS_MAX_S * FREQUENCE / TOUR); i++) {
            tourner();
            if (i > 1 && atelier.au_repos()) break;
        }

        // La fin de la boucle passe dans son début : la vraie suite du son, pas un trou.
        const std::span<float> boucle(son.data(), 2 * n);
        raccorder(boucle, std::span<const float>(son.data() + 2 * n, 2 * suite), FREQUENCE);
        float crete = 0;
        for (const float x : boucle) crete = std::max(crete, std::fabs(x));
        if (!(crete > static_cast<float>(MUET))) continue;
        std::vector<float> autour(2 * (n + 2 * AUTOUR));
        const double k = CRETE / static_cast<double>(crete);
        for (std::size_t i = 0; i < n + 2 * AUTOUR; i++)
            for (std::size_t c = 0; c < 2; c++) autour[2 * i + c] = static_cast<float>(k * static_cast<double>(boucle[2 * ((i + n - AUTOUR) % n) + c]));
        msg::PisteImprimee m;
        m.tranche = d.tranche;
        m.variation = v;
        m.impulsions = d.impulsions;
        m.trames = static_cast<std::uint32_t>(n);
        m.tete = AMORCE + AUTOUR;
        m.gain = -20 * std::log10(k);
        m.octets.octets = coder_aac(autour, FREQUENCE);
        // Relue comme elle le sera : ce qui s'enregistre se joue.
        if (m.octets.octets.empty() || !lien::boucle_du(m)) return rate("macOS could not encode this loop");
        faites.push_back(std::move(m));
    }
    return true;
}

namespace {

volatile std::sig_atomic_t arrete = 0;
void arreter(int) { arrete = 1; }

bool nombre(const char* texte, long bas, long haut, long& v) {
    char* fin = nullptr;
    errno = 0;
    v = std::strtol(texte, &fin, 10);
    return errno == 0 && fin != texte && (*fin == 0 || *fin == ',') && v >= bas && v <= haut;
}

}  // namespace

bool commande_imprimer(int argc, char** argv, int& code) {
    if (argc < 2 || std::string_view(argv[1]) != "--imprimer") return false;
    code = 2;
    Demande d;
    bool suivre = false, compris = argc > 4;
    for (int i = 4; i < argc && compris; i++) {
        const std::string_view a = argv[i];
        long v = 0;
        if (a == "--avance") {
            suivre = true;
        } else if (a == "--tranche" && i + 1 < argc && nombre(argv[i + 1], 0, TRANCHES - 1, v)) {
            d.tranche = static_cast<std::uint8_t>(v);
            i++;
        } else if (a == "--impulsions" && i + 1 < argc && nombre(argv[i + 1], 1, 1 << 20, v)) {
            d.impulsions = static_cast<std::uint32_t>(v);
            i++;
        } else if (a == "--variations" && i + 1 < argc) {
            for (const char* x = argv[++i]; compris && x != nullptr; x = std::strchr(x, ',') != nullptr ? std::strchr(x, ',') + 1 : nullptr) {
                compris = nombre(x, 0, VARIATIONS - 1, v);
                d.variations.push_back(static_cast<std::uint8_t>(v));
            }
        } else {
            compris = false;
        }
    }
    if (!compris || d.impulsions == 0 || d.variations.empty()) {
        std::fputs("atelier-moteur --imprimer <messages | -> <sortie> --tranche t --impulsions n --variations 0,2 [--avance]\n", stderr);
        return true;
    }
    code = 1;
    const auto dire = [](const std::string& quoi) { std::fprintf(stderr, "atelier-moteur : %s\n", quoi.c_str()); };
    std::vector<std::uint8_t> o;
    const bool tuyau = std::string_view(argv[2]) == "-";
    std::FILE* f = tuyau ? stdin : std::fopen(argv[2], "rb");
    if (f == nullptr) return dire(std::strerror(errno)), true;
    std::uint8_t t[1 << 14];
    for (std::size_t n = 0; o.size() < 1u << 26 && (n = std::fread(t, 1, sizeof t, f)) > 0;) o.insert(o.end(), t, t + n);
    if (!tuyau) std::fclose(f);

    std::signal(SIGTERM, arreter);
    std::signal(SIGINT, arreter);
    std::signal(SIGPIPE, SIG_IGN);
    int dite = -1;
    const auto avance = [&dite, suivre](double p) {
        const int c = static_cast<int>(p * 100);
        if (!suivre || c == dite) return arrete == 0;
        dite = c;
        return std::printf("avance %.2f\n", c / 100.0) > 0 && std::fflush(stdout) == 0 && arrete == 0;
    };
    std::vector<msg::PisteImprimee> faites;
    std::string pourquoi;
    if (!imprimer(o, d, faites, pourquoi, avance)) return dire(pourquoi), true;
    std::vector<std::uint8_t> sortie;
    for (const msg::PisteImprimee& m : faites) msg::coder(m, sortie);
    f = std::fopen(argv[3], "wb");
    bool bon = f != nullptr && std::fwrite(sortie.data(), 1, sortie.size(), f) == sortie.size();
    if (f != nullptr) bon = std::fclose(f) == 0 && bon;
    if (!bon) return dire(std::strerror(errno)), true;
    code = 0;
    return true;
}

}  // namespace atelier::impression
