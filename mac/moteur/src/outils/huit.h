// TakoTakt Atelier : les huit molettes, les mêmes sur tous les sons (S212, mac/PLAN-SIMPLE.md).
//
//   poser_les_huit(son)    la règle : ce que mène chacune des huit, d'après ce qu'a le son. La même que celle de
//                          macros.ts, dans l'app (le tableau : app/src/modele/LISEZMOI.md). Rien ne se rend.
//   equilibrer(son)        le volume qui rattrape ce que chaque molette ôte ou ajoute, mesuré à ses deux bouts ; et les huit
//                          ensemble, à fond, n'en retirent jamais assez pour que le son se taise.
//   recabler(son)          un son écrit à la main : ce qu'une de ses macros faisait déjà de ce rôle reste, avec sa
//                          course ; la règle pose le reste ; il rend ce qui est perdu.
//   juger_la_molette       ce qu'une molette change d'un bout à l'autre, et si c'est bien ce que dit son nom. Les bancs
//                          des sons et recabler() ont le même juge.
//
// Au repos, aucune ne change rien : à 0, elle ajoute ; à 50, elle va des deux côtés ; à 100, elle retire.
#pragma once

#include <array>
#include <cstddef>
#include <string>
#include <vector>

#include "outils/mesurer_son.h"
#include "outils/son.h"

namespace atelier::outils {

// Leurs noms, dans l'ordre des molettes : ceux de app/src/modele/huit.ts (un essai les compare).
inline constexpr std::array<const char*, 8> HUIT_D_UN_INSTRUMENT = {"Cutoff", "Reso", "Drive", "Noise", "Vibrato", "Decay", "Width", "Space"};
inline constexpr std::array<const char*, 8> HUIT_D_UN_KIT = {"Tune", "Tone", "Drive", "Noise", "Snap", "Decay", "Width", "Space"};
const std::array<const char*, 8>& les_huit(bool kit);
// Porte-t-il les huit noms de sa sorte, dans l'ordre ?
bool suit_les_huit(const Son& s);

// Ses macros s'en vont : leurs noms, leurs fils, et ce qu'elles dosaient (« via »).
void retirer_les_macros(Son& s);
void poser_les_huit(Son& s);
// La même, molette par molette : le premier chemin qui s'entend, son volume rattrapé. Pour un son dont l'app n'aura pas à
// retrouver les fils (les versions poussées, ceux qu'on recâble).
void poser_les_huit_a_l_oreille(Son& s);

// Une macro d'un bout à l'autre ne sort pas le son de là (la visée de S32 à S34). Decay n'y est pas : allonger un son
// change son intensité, c'est son métier.
inline constexpr double VISEE_MOLETTE_LU = 3;

// Le son au repos, sur la phrase où se jugent ses molettes. Il ne dépend pas d'elles : il se rend une fois pour les huit.
struct AuRepos {
    Stereo phrase;
    double lu = 0;
};
AuRepos au_repos(const Son& s, bool retours = false);

// Ce qui sépare le son, une molette à un bout, du son au repos, sur la même phrase.
struct Bout {
    bool joue = false;          // faux : c'est là qu'elle se repose
    double lu = 0;              // l'intensité
    double timbre = 0;          // la moyenne des écarts par tiers d'octave, dB, à niveau égal
    double cote = 0;            // la largeur, en points
    double mouvement = 0;       // la moyenne des écarts du volume, par tranches de 50 ms, dB, à niveau égal
    double reste = -400;        // la différence des deux, dB sous le premier
    double crete = 0;           // la vraie crête, dB
    double duree = 0;           // Decay : ms, d'une note lâchée au bout d'une demi-seconde, jusqu'à 40 dB sous son plus fort
};
struct Jugement {
    std::array<Bout, 2> bouts;  // à 0, à 100 %
    double duree = 0;           // Decay : la durée au repos
    bool fait = false;          // elle change ce que dit son nom
    bool tient = true;          // elle garde le niveau à ±VISEE_MOLETTE_LU et la crête sous 0 dB
};
Jugement juger_la_molette(const Son& s, std::size_t molette, const AuRepos& repos);
// Rend le verdict de la molette telle qu'il la laisse.
Jugement equilibrer(Son& s, std::size_t molette, const AuRepos& repos);
void equilibrer(Son& s);
std::array<Jugement, 8> juger_les_huit(const Son& s, const AuRepos& repos);

struct Recablage {
    std::vector<std::string> gardes;    // « Cutoff ← Brillance »
    std::vector<std::string> perdus;    // « Goudron : saturation.gain, … »
    std::array<Jugement, 8> molettes;
};
Recablage recabler(Son& s);

}  // namespace atelier::outils
