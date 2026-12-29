// TakoTakt Atelier : les ports. Un réglage du registre a une place fixe, son port, dans la table des
// réglages d'une tranche : un module la demande une fois (dans son constructeur ou preparer(), jamais
// dans le fil du son) et lit ensuite lot.r[port][i].
//
//   const int coupure = ports::piste(reg::id::filtre1_coupure);     // un réglage de l'instrument, de la piste, de la tranche
//   const int accord = ports::fut(reg::id::fut_corps_accord);       // un réglage d'un fût : lot.r[ports::futs(f) + accord]
//   ports::effet(reg::id::saturation_gain)                          // un réglage d'un effet : son « n », lot.r[n] dans l'effet
//
// Ces fonctions comptent dans le registre à chaque appel : à appeler une fois et à garder, pas à chaque
// lot. Elles n'ont aucun état : on peut les appeler de partout, même d'une variable de fichier.
//
// La table d'une tranche, dans l'ordre : ses réglages de rang 0 (portées son, piste, tranche,
// général), ceux de ses huit emplacements d'effet et de son synthé en plugin (RANG_DU_SYNTHE), ses huit macros, ceux de ses huit fûts.
#pragma once

#include <cstdint>

#include "noyau/bloc.h"
#include "registre_gen.h"

namespace atelier::ports {

inline constexpr int PAR_EFFET = 32;        // un module d'effet a au plus 32 réglages (un essai le vérifie)
// Un emplacement : les réglages de son effet, puis les siens (emplacement.actif : lot.r[ports::ACTIF]).
inline constexpr int PAR_EMPLACEMENT = 40;
inline constexpr int ACTIF = PAR_EFFET;

// Le port d'un réglage de rang 0 (portées son, piste, tranche, général) ; −1 pour un autre.
int piste(std::uint16_t code) noexcept [[clang::nonblocking]];
int nb_piste() noexcept [[clang::nonblocking]];
// Le port d'un réglage d'effet dans son emplacement : son « n ».
constexpr int effet(std::uint16_t code) noexcept [[clang::nonblocking]] { return code & 255; }
// Le port d'un réglage de fût dans son fût ; −1 pour un autre.
int fut(std::uint16_t code) noexcept [[clang::nonblocking]];
int nb_fut() noexcept [[clang::nonblocking]];

// Où commencent, dans la table d'une tranche, les réglages de cet emplacement, de cette macro, de ce fût.
int effets(int emplacement) noexcept [[clang::nonblocking]];
int macro(int rang) noexcept [[clang::nonblocking]];       // macro.valeur de la macro de ce rang
int futs(int f) noexcept [[clang::nonblocking]];
int total() noexcept [[clang::nonblocking]];

// Le port d'un réglage à ce rang dans la table de sa tranche ; −1 s'il n'y vit pas (un pas, un fil, le
// morceau : ceux-là vont au séquenceur, à la grille, au moteur).
int de(const reg::Reglage& r, std::uint16_t rang) noexcept [[clang::nonblocking]];
// Le réglage qui vit dans ce port (pour un emplacement : celui de l'effet de cette sorte), ou nullptr.
const reg::Reglage* reglage_de(int port, std::uint8_t sorte_effet) noexcept [[clang::nonblocking]];

}  // namespace atelier::ports
