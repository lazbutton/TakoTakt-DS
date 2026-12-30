// TakoTakt Atelier : un long sample, rangé en AAC comme un bras imprimé (S731). Hors du fil du son.
//
//   serrer        des entiers de 16 bits en trames ADTS, avec ce qu'il faut pour retrouver chaque trame à sa place
//   deplier       le retour : autant de trames qu'au départ
//   deplier_son   un .son dont les zones sont serrées, rendu tel que le code de la DS le lit (fichier_son.h)
//
// Un .son serré est un .son dont la forme vaut FORME_SERREE, et dont un morceau « AAC  » remplace les morceaux ZON : le
// croisement des zones, l'amorce, les trames (trois entiers de 32 bits, petit-boutistes), puis les trames ADTS. Les zones s'y
// suivent dans l'ordre. Sans croisement, chacune est entière, et celle qui tourne est suivie de SUITE trames de sa boucle.
// Avec (une découpe, app/src/interface/bras/fichiers/decoupe.ts), le son y est d'un seul tenant : deux tranches voisines en
// partagent autant de trames, qui se fondent. Déplacer une coupe ne change donc que la table des zones.
#pragma once

#include <cstddef>
#include <cstdint>
#include <span>
#include <vector>

namespace atelier::impression {

inline constexpr std::uint8_t FORME_SERREE = 17;
// Ce qui suit une boucle dans le flux : elle-même, en tournant. Plus long que ce que l'AAC regarde de part et d'autre.
inline constexpr std::uint32_t SUITE = 2048;
// Tout ce qu'un flux porte au plus : une minute de fût à 48 kHz, ou deux minutes d'un son du Lab.
inline constexpr std::uint32_t TRAMES_SERREES_MAX = 4'000'000;

struct Serre {
    std::uint32_t trames = 0, tete = 0;
    std::vector<std::uint8_t> octets;           // vide : rien à serrer, ou le système n'a pas voulu
};
// « octets » : petit-boutistes, les canaux entrelacés. Deux voies à 256 kbit/s, une seule à 128 : autant pour chacune.
Serre serrer(std::span<const std::uint8_t> octets, double frequence, int canaux);

// Vide : illisible, ou pas la longueur qu'il dit.
std::vector<std::int16_t> deplier(std::span<const std::uint8_t> aac, int canaux, std::uint32_t trames, std::uint32_t tete);

bool est_serre(std::span<const std::uint8_t> son);
std::vector<std::uint8_t> deplier_son(std::span<const std::uint8_t> son);

}  // namespace atelier::impression
