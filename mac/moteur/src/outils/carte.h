// TakoTakt Atelier : poser un morceau écrit pour la DS sur sa carte (S652). Rien n'y est jamais remplacé, et une carte retirée
// au milieu ne porte aucun fichier à moitié écrit : chacun s'écrit à côté, sous un nom que la DS ne lit pas, puis prend le
// sien d'un coup ; les sons d'abord, le morceau en dernier.
//
//   atelier-moteur --poser-carte <dossier> <carte/takotakt>
//       « dossier » : ce qu'écrit --vers-ds. Dit « avance 0.42 », puis {"fichier": "moon_2"} ou {"refus": "pleine", "detail": …}.
//       SIGTERM l'arrête : la carte est alors comme avant.
#pragma once

#include <cstddef>
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace atelier::outils {

// Ce que TakoTakt DS joue de ce son (fson_empreinte) ; 0 : ce n'en est pas un qu'elle lise.
std::uint32_t empreinte_de(const std::vector<std::uint8_t>& octets);

struct SurLaCarte {
    std::string fichier;        // le nom du morceau là-bas, sans extension ; vide : rien n'y est
    // Pourquoi : « partie » (la carte n'est plus là), « pleine », « protegee », « arret », « moteur » (ce qu'on y porte est abîmé, ou
    // le système refuse autrement).
    std::string refus, detail;
};

struct PoserSurLaCarte {
    // La part faite, de 0 à 1 ; faux : arrêter.
    std::function<bool(double)> avance = [](double) { return true; };
    // Dans un essai : la carte s'en va (ENXIO), ou est pleine (ENOSPC), au bout de tant d'octets.
    std::size_t essai_octets = SIZE_MAX;
    int essai_erreur = 0;
};
SurLaCarte poser_sur_la_carte(const std::string& dossier, const std::string& takotakt, const PoserSurLaCarte& comment = {});

bool commande_carte(int argc, char** argv, int& code);

}  // namespace atelier::outils
