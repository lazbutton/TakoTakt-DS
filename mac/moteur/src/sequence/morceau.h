// TakoTakt Atelier : ce que joue le séquenceur. Le morceau, ses accords, ses scènes, le motif de
// chaque piste, ses pas, les frappes des fûts, et ce que des pas verrouillent.
//
// Les noms sont ceux du registre (contrats/reglages/morceau.json et pas.json), et les valeurs dans
// son unité. Tout est d'une taille fixe : le fil du son change un pas sans rien allouer. Un Morceau
// est gros (~170 Ko) : il se construit hors du fil du son, et jamais sur la pile.
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>

#include "noyau/bloc.h"
#include "registre_gen.h"

namespace atelier::sequence {

// Les tranches et les cibles sont celles du moteur (noyau/bloc.h) : huit pistes, la batterie comprise.
using atelier::CIBLES;
using atelier::FUTS;
using atelier::PISTES;
inline constexpr int BATTERIE = reg::tranche::batterie;
inline constexpr int PAS = static_cast<int>(reg::nb::pas);
static_assert(PISTES == reg::nb::pistes && FUTS == reg::nb::futs && TRANCHES == reg::tranche::NOMBRE && PISTE_BATTERIE == BATTERIE);

// Une voie est une rangée de pas : les quatre premiers instruments, les huit fûts, puis les trois instruments de plus.
// Le hasard d'un pas vient de sa voie : celles d'avant n'ont pas bougé.
inline constexpr int VOIES = INSTRUMENTS + FUTS;
inline constexpr int VOIE_DE_PLUS = BATTERIE + FUTS;
constexpr bool est_un_fut(int voie) noexcept [[clang::nonblocking]] { return voie >= BATTERIE && voie < VOIE_DE_PLUS; }
// La tranche d'une voie, et la voie d'un instrument.
constexpr int piste_de(int voie) noexcept [[clang::nonblocking]] {
    return voie < BATTERIE ? voie : (voie < VOIE_DE_PLUS ? BATTERIE : voie - VOIE_DE_PLUS + PISTE_DE_PLUS);
}
constexpr int voie_de(int tranche) noexcept [[clang::nonblocking]] { return tranche < BATTERIE ? tranche : tranche - PISTE_DE_PLUS + VOIE_DE_PLUS; }

// Une cible se coupe ou s'écoute seule. Un ensemble de cibles est un masque, un bit par cible.
inline constexpr std::uint16_t TOUTES = 0xFFFF;
static_assert(TOUTES == (1u << CIBLES) - 1);

// Le temps musical se compte en impulsions, 24 par noire, comme sur la DS.
inline constexpr int IMPULSIONS_NOIRE = 24;
inline constexpr int IMPULSIONS_MESURE = 4 * IMPULSIONS_NOIRE;
// Ce que dure un pas, selon motif.division : 1/4, 1/8, 1/8 T, 1/16, 1/32.
inline constexpr std::array<int, 5> DIVISIONS = {24, 12, 8, 6, 3};
inline constexpr int TRIOLET = 2;

// motif.sens
enum class Sens : std::uint8_t { monte, descend, aller_retour, hasard, accord, joue };

inline constexpr std::uint16_t AUCUN_VERROU = 0xFFFF;

// Un pas verrouille un réglage de sa piste : (rang, id) est son adresse dans la tranche.
struct Verrou {
    double valeur = 0;
    std::uint16_t rang = 0, id = 0;
    std::uint16_t suivant = AUCUN_VERROU;
};

// Un pas d'une piste (pas.*), ou une frappe d'un fût (frappe.*, qui n'a ni note, ni durée, ni degré,
// ni glisse).
struct Pas {
    double chance = 0, elan = 0, decalage = 0;
    std::uint8_t note = 0, velocite = 0, duree = 0, roulement = 0, degre = 0;
    bool actif = false, glisse = false;
    std::uint16_t verrous = AUCUN_VERROU;   // le premier de ses verrous
};

struct Motif {
    double humain = 0, swing = 0, egrenage = 0;
    Sens sens = Sens::monte;
    std::uint8_t octaves = 0, longueur = 0, division = 0;
    std::int8_t transposition = 0, octave = 0;
    bool suit = false;
};

struct Accord {
    std::uint8_t fondamentale = 0, qualite = 0, renversement = 0, voicing = 0, duree = 0;
    std::int8_t octave = 0;
};

struct Scene {
    std::uint8_t cycle = 0;         // en mesures
    std::uint16_t jouent = 0;       // les cibles qu'elle fait jouer
};

class Morceau {
public:
    // Un morceau neuf : chaque réglage à sa valeur par défaut du registre, aucun pas.
    Morceau() noexcept;

    double tempo = 0, swing = 0;
    std::uint8_t nb_accords = 0, nb_scenes = 0, depart = 0;
    bool externe = false, envoi_horloge = false;    // morceau.horloge : EXT ; le conducteur les lit
    std::array<Accord, reg::nb::accords> accords{};
    std::array<Scene, reg::nb::scenes> scenes{};
    std::array<Motif, TRANCHES> motifs{};   // par tranche ; ceux des retours et du général ne servent pas
    std::array<std::array<Pas, PAS>, VOIES> pas{};
    std::uint16_t muets = 0, seules = 0;    // tranche.muet et fut_jeu.muet ; tranche.solo et fut_jeu.solo

    // Pose un réglage à son adresse, dans ses bornes. Rend faux s'il n'est pas à nous (ou hors de sa
    // portée) : le séquenceur n'en fait rien, un autre module peut-être.
    bool regler(std::uint8_t tranche, std::uint16_t rang, std::uint16_t id, double valeur) noexcept [[clang::nonblocking]];

    // Déplace une scène ; celles d'entre les deux places glissent d'un cran. Faux : une place n'existe pas.
    bool deplacer_scene(int de, int vers) noexcept [[clang::nonblocking]];

    // Un pas (ou une frappe : fût × 64 + pas) verrouille un réglage de sa tranche, ou le relâche. Faux :
    // ce réglage ne se verrouille pas, l'adresse est fausse, ou il n'y a plus de place (VERROUS).
    bool verrouiller(std::uint8_t tranche, std::uint16_t pas_, std::uint16_t rang, std::uint16_t id,
                     double valeur) noexcept [[clang::nonblocking]];
    bool deverrouiller(std::uint8_t tranche, std::uint16_t pas_, std::uint16_t rang,
                       std::uint16_t id) noexcept [[clang::nonblocking]];

    const Verrou& verrou(std::uint16_t i) const noexcept [[clang::nonblocking]] { return verrous_[i]; }

    // Le déroulé : les scènes dans l'ordre, chacune le temps de son cycle. La mesure où commence celle-ci ; celle
    // d'après la dernière (nb_scenes) : ce que dure le morceau.
    int debut_de(int scene) const noexcept [[clang::nonblocking]];

    // Le pas d'un instrument, ou la frappe d'un fût, peut-il verrouiller ce réglage ? L'instrument d'une piste n'est pas à
    // un fût, ni un fût à un instrument : leur adresse est bonne sur la même tranche, qui est l'un ou l'autre (piste.sorte).
    static constexpr bool a_lui(const reg::Reglage& r, bool frappe) noexcept [[clang::nonblocking]] {
        return r.portee != (frappe ? reg::Portee::son : reg::Portee::fut);
    }

    // La voie et le pas d'une adresse de portée « pas » ou « frappe » ; faux si elle n'en est pas une.
    static bool situer(std::uint8_t tranche, std::uint16_t pas_, int& voie, int& i) noexcept [[clang::nonblocking]];

    // Les verrous de tout le morceau, en tout.
    static constexpr std::size_t VERROUS = 8192;

private:
    std::array<Verrou, VERROUS> verrous_;
    std::uint16_t libre_ = 0;       // le premier de ceux qui ne servent pas, chaînés
};

}  // namespace atelier::sequence
