// TakoTakt Atelier : le rendu hors ligne (voir rendre.h).
#include "outils/rendre.h"

#include <algorithm>
#include <cerrno>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <cstring>
#include <iterator>
#include <string>

#include <sys/stat.h>

#include "ds/console.h"
#include "ds/reechantillonneur.h"

namespace atelier::outils {

namespace {

constexpr std::size_t LOT = 64;         // blocs de la DS calculés d'un coup

class UnRendu {
public:
    UnRendu(ds::ConsoleDS& console, const Rendu& quoi, int mesures)
        : console_(console), quoi_(quoi), mesures_(mesures), reech_(quoi.frequence),
          entree_(LOT * 2 * ds::BLOC_DS), gauche_(reech_.sorties_au_plus(LOT * ds::BLOC_DS)), droite_(gauche_.size()) {}

    // Joue les mesures, laisse s'éteindre, et écrit tout. La console vient d'être chargée.
    bool ecrire(const std::string& chemin, Rendus& faits, std::string& pourquoi,
                const Avance& avance) {
        EcritureWav wav;
        // En 24 bits, la console tient telle quelle ; en 16, son rééchantillonnage tomberait entre deux valeurs.
        if (!wav.ouvrir(chemin, quoi_.frequence, quoi_.format, pourquoi, quoi_.format == FormatWav::entier16)) return false;
        reech_.vider();
        console_.lire(0);
        // La dernière mesure s'arrête au bloc où commencerait la suivante : ses notes n'y sont pas.
        const std::uint64_t lecture = console_.bloc_de_la_mesure(mesures_);
        std::uint64_t blocs = 0, queue = 0;
        const auto queue_max = static_cast<std::uint64_t>(QUEUE_MAX_S * ds::FREQUENCE_DS / ds::BLOC_DS);
        const auto fondu = static_cast<std::uint64_t>(FONDU_S * ds::FREQUENCE_DS / ds::BLOC_DS);
        bool bon = true, fini = false;
        while (!fini && bon) {
            std::size_t n = 0;
            for (; n < LOT && !fini; n++) {
                if (blocs == lecture) console_.arreter();
                std::int16_t* bloc = &entree_[n * 2 * ds::BLOC_DS];
                console_.rendre(bloc);
                blocs++;
                if (blocs <= lecture) continue;
                queue++;
                if (queue + fondu > queue_max) attenuer(bloc, queue_max - queue, fondu);
                fini = queue >= queue_max || console_.au_repos();
            }
            bon = passer(wav, entree_.data(), n * ds::BLOC_DS, blocs * ds::BLOC_DS);
            if (avance && !avance(std::min(1.0, static_cast<double>(blocs) / static_cast<double>(lecture + lecture / 20 + 1)))) {
                pourquoi = "le rendu est abandonné";
                return false;
            }
        }
        // Ce que le rééchantillonneur attendait encore : du silence.
        std::vector<std::int16_t> vide(static_cast<std::size_t>(reech_.marge()) * 2 + 2);
        bon = bon && passer(wav, vide.data(), vide.size() / 2, blocs * ds::BLOC_DS);
        if (!bon) pourquoi = chemin + " : " + std::strerror(errno);
        if (!bon || !wav.terminer(pourquoi)) return false;
        faits.fichiers.push_back(chemin);
        faits.secondes = std::max(faits.secondes, static_cast<double>(wav.trames()) / quoi_.frequence);
        faits.crete = std::max(faits.crete, wav.crete());
        faits.ecretees += wav.ecretees();
        return true;
    }

private:
    // Le fondu de la fin, quand l'écho durerait trop : de 1 à 0 sur les derniers blocs.
    static void attenuer(std::int16_t* bloc, std::uint64_t reste, std::uint64_t fondu) {
        for (int i = 0; i < ds::BLOC_DS; i++) {
            double g = (static_cast<double>(reste) + 1 - (i + 1.0) / ds::BLOC_DS) / static_cast<double>(fondu + 1);
            for (int c = 0; c < 2; c++)
                bloc[2 * i + c] = static_cast<std::int16_t>(std::lround(bloc[2 * i + c] * std::clamp(g, 0.0, 1.0)));
        }
    }

    // « entrees » : les trames de la DS rendues en tout ; le fichier n'en dépasse pas la durée.
    bool passer(EcritureWav& wav, const std::int16_t* e, std::size_t n, std::uint64_t entrees) {
        std::size_t m = reech_.passer(e, n, gauche_.data(), droite_.data());
        auto duree = static_cast<std::uint64_t>(std::ceil(static_cast<double>(entrees) / ds::FREQUENCE_DS * quoi_.frequence));
        std::uint64_t place = duree > wav.trames() ? duree - wav.trames() : 0;
        return wav.ecrire(gauche_.data(), droite_.data(), std::min<std::uint64_t>(m, place));
    }

    ds::ConsoleDS& console_;
    const Rendu& quoi_;
    int mesures_;
    ds::Reechantillonneur reech_;
    std::vector<std::int16_t> entree_;
    std::vector<double> gauche_, droite_;
};

}  // namespace

bool rendre(std::span<const std::uint8_t> sds, const std::string& vers, const Rendu& quoi, Rendus& faits,
            std::string& pourquoi, const Avance& avance, const ds::SonsDuLab& sons) {
    faits = {};
    if (quoi.frequence < FREQUENCE_MIN || quoi.frequence > FREQUENCE_MAX) {
        pourquoi = "fréquence hors de 8 000 à 384 000 Hz";
        return false;
    }
    ds::ConsoleDS console;
    if (!console.charger(sds, sons)) {
        pourquoi = "le projet de la DS est illisible";
        return false;
    }
    faits.mesures = quoi.mesures > 0 ? quoi.mesures : console.tour();
    UnRendu un(console, quoi, faits.mesures);
    if (!quoi.pistes) return un.ecrire(vers, faits, pourquoi, avance);

    // Chaque piste dans son fichier, avec son écho ; celles qu'on n'entend pas n'en ont pas.
    std::vector<int> pistes;
    for (int t = 0; t < ds::PISTES_DS; t++)
        if (console.s_entend(t)) pistes.push_back(t);
    if (pistes.empty()) {
        pourquoi = "aucune piste ne joue";
        return false;
    }
    if (mkdir(vers.c_str(), 0777) != 0 && errno != EEXIST) {
        pourquoi = vers + " : " + std::strerror(errno);
        return false;
    }
    double faites = 0;
    for (int t : pistes) {
        // Remise à neuf à chaque fois : chaque piste sort comme si elle était rendue la première.
        console.charger(sds, sons);
        console.ecouter_seule(t, true);
        std::string chemin = vers + "/" + std::to_string(t + 1) + " " + nom_de_tranche(t) + ".wav";
        auto part = [&](double p) { return !avance || avance((faites + p) / static_cast<double>(pistes.size())); };
        if (!un.ecrire(chemin, faits, pourquoi, part)) return false;
        faites++;
    }
    return true;
}

const char* nom_de_tranche(int tranche) {
    constexpr const char* NOMS[] = {"Chords", "Bass",  "Arp",     "Melody",  "Drums",  "Echo",
                                    "Reverb", "Master", "Track 6", "Track 7", "Track 8"};
    return tranche >= 0 && tranche < static_cast<int>(std::size(NOMS)) ? NOMS[tranche] : "";
}

std::string ligne_de_mesure(const FichierMesure& f) {
    char debut[80];
    std::snprintf(debut, sizeof debut, "mesure %.4f %.9g ", f.intensite, f.vraie_crete);
    return debut + f.chemin;
}

bool lire_la_mesure(const std::string& ligne, FichierMesure& f) {
    int chemin = 0;
    if (std::sscanf(ligne.c_str(), "mesure %lf %lf %n", &f.intensite, &f.vraie_crete, &chemin) != 2) return false;
    if (chemin == 0 || static_cast<std::size_t>(chemin) >= ligne.size()) return false;
    f.chemin = ligne.substr(static_cast<std::size_t>(chemin));
    return true;
}

}  // namespace atelier::outils
