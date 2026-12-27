// TakoTakt Atelier : ce que le fuzz donne au moteur (S44). Une cible prend des octets quelconques, comme en porterait un
// fichier ou la prise, et les mène jusqu'au bout de leur chemin : lus, joués, écrits. Rien ne doit tomber, sortir d'un
// tableau, ni rendre une valeur folle.
//
// Deux programmes les lancent : atelier-fuzz (libFuzzer, essais/fuzz/lancer.py), qui en invente, et atelier-essais, qui
// rejoue à chaque passage ceux qui ont montré un défaut (essais/fuzz/trouves/<cible>/).
#pragma once

#include <cstddef>
#include <cstdint>
#include <span>

namespace atelier::fuzz {

using Octets = std::span<const std::uint8_t>;

struct Cible {
    const char* nom;
    void (*jouer)(Octets o);
    const char* quoi;
    // Ses octets sont un .sds : une moitié de ceux qu'on invente gardent un en-tête juste, sinon presque tous
    // s'arrêteraient à la porte.
    bool un_sds;
};

extern const Cible CIBLES[];
extern const int NB_CIBLES;

// La taille d'un .sds de cette version (1 à 7).
std::size_t taille_de_la_version(int version);

// Ce qui ne va pas sans être une faute de mémoire : l'essai échoue, ou libFuzzer s'arrête et garde les octets.
void faute(const char* quoi);
extern void (*sur_faute)(const char* quoi);

}  // namespace atelier::fuzz
