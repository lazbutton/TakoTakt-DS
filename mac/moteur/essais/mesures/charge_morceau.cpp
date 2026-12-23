// TakoTakt Atelier : ce que coûte un vrai morceau (S41). « atelier-essais --banc morceau » : la démo du côté
// Atelier, puis la démo poussée (quatre sons poussés, huit effets par piste), par blocs de 64 à 1 024 trames. Le
// temps est celui du processeur : la part d'un cœur, et le pire bloc en part de sa durée (au-dessus de 100 %,
// la carte décrocherait ; la visée de la fiche : la moitié).
#include <chrono>
#include <cstdio>

#include "essai.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

constexpr double SECONDES = 20;

void dire(const char* quoi, const lien::ProjetDit& projet, double frequence, int fils, int bloc) {
    MorceauJoue m(projet, frequence, fils);
    m.lire();
    m.rendre(1, bloc);
    const auto debut = std::chrono::steady_clock::now();
    CoutDesBlocs c;
    const double tout = calcul_s([&] { c = m.rendre(SECONDES, bloc); }, true);
    const double horloge = std::chrono::duration<double>(std::chrono::steady_clock::now() - debut).count();
    std::printf("    %-22s %6.0f Hz %5d trames, %d fil%s : %6.2f %% d'un cœur ; 999 blocs sur 1 000 sous %5.1f %% de leur durée, le pire %5.1f %%",
                quoi, frequence, bloc, fils + 1, fils > 0 ? "s" : " ", 100 * c.part(), 100 * c.millieme, 100 * c.pire);
    if (fils > 0) std::printf(" ; tous fils %6.2f %%, à l'horloge %5.1f %%", 100 * tout / SECONDES, 100 * horloge / SECONDES);
    std::printf("\n");
}

}  // namespace

BANC(morceau_charge) {
    const lien::ProjetDit demo = la_demo_cote_atelier(), poussee = la_demo_poussee();
    std::printf("    Le temps de calcul du fil qui rend. Avec une équipe, il attend aussi les autres : « tous fils » compte\n");
    std::printf("    le calcul de tous, « à l'horloge » dépend de ce que fait la machine.\n");
    for (int bloc : {64, 128, 256, 512, 1024}) dire("la démo, côté Atelier", demo, 48000, 0, bloc);
    for (int bloc : {64, 128, 256, 512, 1024}) dire("la démo poussée", poussee, 48000, 0, bloc);
    for (int bloc : {64, 128, 512}) dire("la démo poussée", poussee, 48000, 4, bloc);
    for (double f : {44100.0, 96000.0}) dire("la démo poussée", poussee, f, 0, 128);
}

// De quoi échantillonner le moteur (« sample <pid> ») : la démo poussée, en un fil, une minute de son.
BANC(morceau_profil) {
    MorceauJoue m(la_demo_poussee(), 48000, 0);
    m.lire();
    const CoutDesBlocs c = m.rendre(60, 128);
    std::printf("    la démo poussée, 128 trames, un fil : %.2f %% d'un cœur\n", 100 * c.part());
}
