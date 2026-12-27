// TakoTakt Atelier : le programme atelier-fuzz (libFuzzer), une cible par lancement, que nomme ATELIER_CIBLE. Ce fichier
// ne se compile que pour lui (-DATELIER_FUZZ=ON) : la construction ordinaire n'a pas toujours le clang de LLVM.
#ifdef ATELIER_FUZZ

#include <algorithm>
#include <array>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>

#include "ds/console.h"
#include "fuzz/cibles.h"

using namespace atelier;

extern "C" std::size_t LLVMFuzzerMutate(std::uint8_t* octets, std::size_t taille, std::size_t au_plus);

namespace {

const fuzz::Cible* cible() {
    static const fuzz::Cible* la = [] {
        const char* nom = std::getenv("ATELIER_CIBLE");
        for (int i = 0; nom != nullptr && i < fuzz::NB_CIBLES; i++)
            if (std::strcmp(fuzz::CIBLES[i].nom, nom) == 0) return &fuzz::CIBLES[i];
        std::fprintf(stderr, "ATELIER_CIBLE :\n");
        for (int i = 0; i < fuzz::NB_CIBLES; i++) std::fprintf(stderr, "  %-9s %s\n", fuzz::CIBLES[i].nom, fuzz::CIBLES[i].quoi);
        std::_Exit(2);
    }();
    return la;
}

}  // namespace

extern "C" int LLVMFuzzerTestOneInput(const std::uint8_t* octets, std::size_t taille) {
    cible()->jouer({octets, taille});
    return 0;
}

// Un .sds dont l'en-tête reste celui d'une version connue, à sa taille : trois fois sur quatre.
extern "C" std::size_t LLVMFuzzerCustomMutator(std::uint8_t* octets, std::size_t taille, std::size_t au_plus, unsigned graine) {
    std::size_t n = LLVMFuzzerMutate(octets, taille, au_plus);
    if (!cible()->un_sds || graine % 4 == 0) return n;
    // La version, et la taille de son fichier (source/coeur/projet.h, projet.c). La version 1 n'a pas de nom.
    static const std::array<std::array<std::size_t, 2>, 7> VERSIONS = [] {
        std::array<std::array<std::size_t, 2>, 7> v{};
        for (std::size_t k = 0; k < v.size(); k++) v[k] = {k + 1, fuzz::taille_de_la_version(static_cast<int>(k + 1))};
        return v;
    }();
    const auto& [version, longueur] = VERSIONS[(graine >> 2) % 7];
    if (longueur < 8 || longueur > au_plus) return n;
    if (n < longueur) std::memset(octets + n, 0, longueur - n);
    const std::uint8_t entete[8] = {'S', 'Y', 'D', 'S', static_cast<std::uint8_t>(version), 0, static_cast<std::uint8_t>(longueur), static_cast<std::uint8_t>(longueur >> 8)};
    std::copy_n(entete, 8, octets);
    return longueur;
}

#endif
