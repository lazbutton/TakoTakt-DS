// TakoTakt Atelier : les niveaux de chaque piste de la console DS.
//
// Le cœur ne sort que le mélange : le son d'une piste seule n'existe nulle part. On le lui redemande.
// Après chaque bloc, son état est noté ; pour chaque piste qui sonne, on lui fait calculer un bloc
// avec cette seule piste, on le mesure, et on remet tout comme c'était. Le mélange n'en change pas d'un
// échantillon (un essai le vérifie). La mesure est celle du bloc qui suit (1 ms plus loin), sans les
// notes qui y commenceront : bien assez pour des niveaux à l'écran.
//
// Sert en jouant seulement ; un rendu hors ligne s'en passe.
#pragma once

#include <array>
#include <cstdint>
#include <memory>

#include "ds/console.h"

namespace atelier::ds {

// Les rangs sont ceux des tranches (mac/contrats/adresses.json).
inline constexpr int TRANCHES_DS = 8;
inline constexpr int RETOUR_ECHO_DS = 5;
inline constexpr int GENERAL_DS = 7;

// Des mesures qui s'accumulent, sur l'échelle de −1 à 1.
struct Mesures {
    struct Cote {
        double crete = 0;
        double energie = 0;     // la somme des carrés
    };
    std::array<std::array<Cote, 2>, TRANCHES_DS> tranches{};
    std::array<double, FUTS_DS> futs{};     // leur crête
    std::uint64_t trames = 0;

    void ajouter(const Mesures& autres);
};

class NiveauxDS {
public:
    NiveauxDS();
    ~NiveauxDS();
    NiveauxDS(const NiveauxDS&) = delete;
    NiveauxDS& operator=(const NiveauxDS&) = delete;

    // Après ConsoleDS::rendre, avec le bloc qu'elle vient de rendre.
    void mesurer(const std::int16_t* bloc, Mesures& m);

private:
    struct Etat;
    std::unique_ptr<Etat> e_;
};

}  // namespace atelier::ds
