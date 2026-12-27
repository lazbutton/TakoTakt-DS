// TakoTakt Atelier : un morceau entier joué hors ligne, bloc par bloc, comme la carte le demande (S41).
//
// Le projet de charge de l'ossature (charge.h) tient 32 voix d'exemple : il dit ce que coûte l'ossature. Celui-ci
// dit ce que coûte un vrai morceau : la démo de la DS passée du côté Atelier, ses quatre instruments remplacés par
// des sons poussés de la sonothèque, huit effets dans chaque piste, les deux retours, le général et son limiteur.
// Le séquenceur Atelier le joue en boucle ; l'essai demande des blocs de la taille qu'il veut et compte le temps
// de calcul de chacun.
#pragma once

#include <cstddef>
#include <cstdint>
#include <functional>
#include <memory>
#include <string>
#include <vector>

#include "lien/projet.h"
#include "noyau/atelier.h"
#include "outils/son.h"
#include "sequence/conducteur.h"

namespace atelier::banc {

// La démo, toutes pistes du côté Atelier, telle que l'import la donne.
lien::ProjetDit la_demo_cote_atelier();
// Un son de la sonothèque (« nappes/super_scie_pousse ») posé sur une piste du projet ; « complete » : ses
// emplacements libres remplis d'effets, jusqu'à huit.
void poser_le_son(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete = true);
// Les emplacements libres d'une piste remplis, jusqu'à huit, d'effets des quatre familles.
void remplir_d_effets(lien::ProjetDit& p, std::uint8_t tranche, const outils::Son* deja = nullptr);
// La démo poussée : quatre sons poussés, huit effets par piste, un effet sur chaque retour.
lien::ProjetDit la_demo_poussee();
// La même, et les trois pistes de plus (S102), pleines elles aussi : une basse à la double croche, des accords à
// contretemps, un arpège qui descend, trois sons poussés, huit effets chacune. « kits » : 2, et la première des trois est
// un second kit plein (S116) au lieu de la basse.
lien::ProjetDit la_demo_poussee_a_huit(int kits = 1);
// Un kit plein sur cette piste, qui en devient un : ce son de la sonothèque (« kits/neon »), ses huit fûts frappés une
// double croche sur deux (quatre fois par seconde à 124 BPM) ; « complete » : huit effets.
void poser_un_kit(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete = true);
// Le motif de l'une d'elles : un pas tous les « tous_les », depuis « depuis », sur seize ; sa division (motif.division).
void poser_un_motif(lien::ProjetDit& p, std::uint8_t tranche, sequence::Sens sens, int octaves, int division, int depuis, int tous_les);

// Le temps de calcul des blocs d'un morceau.
struct CoutDesBlocs {
    double secondes = 0;        // de son
    double calcul = 0;          // du fil qui rend, en secondes
    double pire = 0;            // le bloc le plus long, en part de sa durée
    double centieme = 0;        // le bloc que 99 sur 100 ne dépassent pas, en part de sa durée
    double part() const { return secondes > 0 ? calcul / secondes : 0; }
};
// Le temps de chaque bloc, en secondes de calcul, dans l'ordre.
using TempsDesBlocs = std::vector<double>;
// La machine porte d'autres sessions : un bloc qui tombe sur un cœur lent, ou qu'un autre programme dérange,
// prend deux fois son temps. Mais le moteur refait le même calcul à chaque passage : de plusieurs passages du
// même morceau, on garde pour chaque bloc le plus court. « un_passage » construit le morceau et rend ses temps.
CoutDesBlocs au_plus_court(int passages, int bloc, double frequence, const std::function<TempsDesBlocs()>& un_passage);

// Un morceau prêt à jouer : le moteur, son général, son séquenceur ; pas de carte ni de console.
class MorceauJoue {
public:
    // « fils » : ceux de l'équipe (0 : tout dans le fil qui appelle). « live » : avec les effets du live (S63).
    MorceauJoue(const lien::ProjetDit& projet, double frequence, int fils, std::uint64_t graine = 1, bool live = false);
    Atelier& moteur() { return *atelier_; }
    sequence::Conducteur& conducteur() { return conducteur_; }
    // Lance la lecture du début, ou l'arrête.
    void lire();
    void arreter();
    // Des blocs de « bloc » trames pendant « secondes » : le son s'ajoute à g et d (s'ils sont donnés), et le
    // temps de calcul de chaque bloc est compté.
    CoutDesBlocs rendre(double secondes, int bloc, std::vector<double>* g = nullptr, std::vector<double>* d = nullptr, TempsDesBlocs* temps = nullptr);
    // Les voix que tenait cette piste au dernier relevé du moteur.
    int voix(int piste) const { return dernier_.voix[static_cast<std::size_t>(piste)]; }

private:
    std::unique_ptr<Atelier> atelier_;
    sequence::Conducteur conducteur_;
    double frequence_;
    Releve dernier_;
};

}  // namespace atelier::banc
