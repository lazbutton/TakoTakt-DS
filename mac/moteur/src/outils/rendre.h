// TakoTakt Atelier : le rendu hors ligne d'un projet dans un WAV. Deux façons :
//
//   - rendre_projet : le projet tel que l'app l'entend, les deux côtés mêlés. Le séquenceur Atelier le joue ; le
//     moteur Atelier rend ses pistes, avec le calcul le plus fin ; la console DS, menée, rend les siennes. C'est
//     l'export, et « --rendre ».
//   - rendre : la console DS seule, avec son propre séquenceur. La référence : « --rendre … --ds ».
//
// Aucune horloge, aucun fil, aucun hasard qui ne soit semé : le même projet donne le même fichier, octet
// pour octet. La première trame du fichier est la première de la lecture : aucun retard n'y reste.
#pragma once

#include <cstdint>
#include <functional>
#include <span>
#include <string>
#include <vector>

#include "ds/console.h"
#include "ds/sons.h"
#include "outils/wav.h"
#include "sequence/morceau.h"

namespace atelier::outils {

struct Rendu {
    std::uint32_t frequence = 48000;
    FormatWav format = FormatWav::entier24;
    int mesures = 0;            // 0 : un tour du morceau
    bool deroule = false;       // rendre_projet : le morceau entier, scène après scène ; « mesures » ne compte pas
    // rendre_projet : d'où se compte la boucle de la première scène, en mesures du morceau ; et si elle reprend ses accords à
    // chaque tour de son cycle, comme dans le déroulé, plutôt que de les laisser tourner (S802).
    int depuis = 0;
    bool tenue = false;
    bool pistes = false;        // un fichier par piste qui s'entend, dans le dossier « vers »
};

// Un fichier écrit, mesuré sur ce qui y est (S812) : son intensité du début à la fin, en LUFS (mixage/intensite.h ; −200 : rien ne
// sonne), et sa vraie crête, entre les échantillons (1 : 0 dB).
struct FichierMesure {
    std::string chemin;
    double intensite = -200;
    double vraie_crete = 0;
};
// La ligne qui le dit au moteur qui exporte pour l'app (« --avance »), et l'inverse. Faux : ce n'en est pas une.
std::string ligne_de_mesure(const FichierMesure& f);
bool lire_la_mesure(const std::string& ligne, FichierMesure& f);

struct Rendus {
    std::vector<std::string> fichiers;
    std::vector<FichierMesure> fichiers_mesures;       // rendre_projet : les mêmes, dans le même ordre
    double secondes = 0;        // la durée du plus long
    double crete = 0;           // la plus haute valeur (1 : 0 dB)
    std::uint64_t ecretees = 0;
    int mesures = 0;
    // Le morceau seulement (rendre_projet) : son intensité en LUFS, et sa vraie crête, entre les échantillons.
    double intensite = -200;
    double vraie_crete = 0;
};

inline constexpr std::uint32_t FREQUENCE_MIN = 8000, FREQUENCE_MAX = 384000;            // la console seule
inline constexpr std::uint32_t FREQUENCE_EXPORT_MIN = 44100, FREQUENCE_EXPORT_MAX = 96000;
// Après la dernière mesure, les notes et l'écho s'éteignent : au plus ce temps, puis un fondu.
inline constexpr double QUEUE_MAX_S = 30;
inline constexpr double FONDU_S = 1;

// Reçoit la part faite, de 0 à 1 ; rend faux pour abandonner (il ne reste alors aucun fichier entamé).
using Avance = std::function<bool(double)>;

// Le nom d'une tranche dans un fichier de l'export piste par piste : ceux du contrat (adresses.json), en anglais,
// comme l'écran. La console DS a les siens, en français, qui restent sur la DS.
const char* nom_de_tranche(int tranche);

// Rend un projet de la DS (.sds) dans « vers », par la console seule. « sons » : ceux du Lab qu'il nomme.
bool rendre(std::span<const std::uint8_t> sds, const std::string& vers, const Rendu& quoi, Rendus& faits,
            std::string& pourquoi, const Avance& avance = {}, const ds::SonsDuLab& sons = {});

// Rend un projet dit par ses messages (lien/projet.h) dans « vers ». Les pistes séparées sortent avant le
// général : ses effets, son volume et son limiteur n'y sont pas ; les retours Écho et Réverbe ont leur fichier.
// Leur somme est le morceau, tant que le général n'y change rien. Un fichier par tranche qui s'entend.
// « pretee » : la console à prendre, dans un programme qui en a déjà une (l'app d'un téléphone). Sans elle, un projet qui en
// veut une ne se rend pas là, et le dit.
bool rendre_projet(std::span<const std::uint8_t> trames, const std::string& vers, const Rendu& quoi, Rendus& faits,
                   std::string& pourquoi, const Avance& avance = {}, ds::ConsoleDS* pretee = nullptr);

// La longueur d'un tour, en mesures : après lui, les accords et tous les motifs qui jouent se retrouvent
// ensemble à leur début. Au plus 64 (sinon : le plus long d'entre eux). « jouent » : les cibles qui jouent. « tenue » : voir Rendu.
int tour_du_morceau(const sequence::Morceau& m, std::uint32_t jouent, bool tenue = false);

}  // namespace atelier::outils
