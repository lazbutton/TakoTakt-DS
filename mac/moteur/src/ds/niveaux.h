// TakoTakt Atelier : les niveaux de chaque piste de la console DS.
//
// Le cœur ne sort que le mélange : le son d'une piste seule n'existe nulle part. On le lui redemande.
// Après chaque bloc, son état est noté ; pour chaque piste qui sonne, on lui fait calculer un bloc
// avec cette seule piste, on le mesure, et on remet tout comme c'était. Le mélange n'en change pas d'un
// échantillon (un essai le vérifie). La mesure est celle du bloc qui suit (1 ms plus loin), sans les
// notes qui y commenceront : bien assez pour des niveaux à l'écran.
//
// Un rendu hors ligne ne mesure pas, mais il peut vouloir chaque piste dans son fichier : « separer » les
// calcule de la même façon, avant le bloc, donc avec les mêmes voix et les mêmes phases que le mélange.
#pragma once

#include <array>
#include <atomic>
#include <cstddef>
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

// Le son de chaque piste et de l'écho, pour leur spectre à l'écran : la moyenne des deux côtés, à la fréquence
// de la DS. Un fil y écrit (celui de la console), un autre y lit ce qui vient de se jouer.
class PriseDS {
public:
    static constexpr int SONS = 6;                      // les cinq pistes, puis l'écho
    static constexpr std::size_t TAILLE = 1 << 15;
    void demander(bool oui) { voulue_.store(oui, std::memory_order_relaxed); }
    bool voulue() const { return voulue_.load(std::memory_order_relaxed); }
    std::uint64_t ecrites() const { return ecrites_.load(std::memory_order_acquire); }
    // Les n trames qui finissent à « fin » (comptées depuis le début). Faux : elles n'y sont pas.
    bool lire(int son, std::uint64_t fin, float* sortie, std::size_t n) const;

private:
    friend class NiveauxDS;
    void ecrire(int son, const std::int16_t* bloc);     // nul : le silence
    void avancer() { ecrites_.fetch_add(BLOC_DS, std::memory_order_release); }
    std::array<std::array<std::atomic<float>, TAILLE>, SONS> t_{};
    std::atomic<std::uint64_t> ecrites_{0};
    std::atomic<bool> voulue_{false};
};

class NiveauxDS {
public:
    using Bloc = std::array<std::int16_t, 2 * BLOC_DS>;

    NiveauxDS();
    ~NiveauxDS();
    NiveauxDS(const NiveauxDS&) = delete;
    NiveauxDS& operator=(const NiveauxDS&) = delete;

    // Après ConsoleDS::rendre, avec le bloc qu'elle vient de rendre.
    void mesurer(const std::int16_t* bloc, Mesures& m);
    PriseDS& prise() { return *prise_; }

    // Les pistes séparées. Avant ConsoleDS::rendre, tout ce qui commence dans ce bloc déjà dit à la console :
    // ce que ce bloc donnera piste par piste (0 à 4), puis l'écho (5).
    void separer(std::array<Bloc, PriseDS::SONS>& sons);
    // Après : leur somme est ramenée au mélange, au bit près. La DS adoucit ce qui est fort dans le tout et
    // arrondit chaque piste : l'écart est rendu à chacune selon ce qu'elle joue à cet instant.
    static void repartir(const std::int16_t* melange, std::array<Bloc, PriseDS::SONS>& sons);

private:
    struct Etat;
    std::unique_ptr<Etat> e_;
    std::unique_ptr<PriseDS> prise_;
};

}  // namespace atelier::ds
