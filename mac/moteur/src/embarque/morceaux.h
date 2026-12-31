// TakoTakt Atelier : les morceaux qui mesurent la charge. La démo de la DS du côté Atelier, ses instruments remplacés par des
// sons poussés de la sonothèque, huit effets par piste, jusqu'à huit pistes. Les mêmes pour le banc d'un téléphone (banc.h) et
// pour les mesures du Mac (essais/mesures/morceau.h) : l'un les lit dans le programme, l'autre dans mac/sons/.
#pragma once

#include <cstdint>
#include <functional>
#include <string>
#include <vector>

#include "lien/projet.h"
#include "outils/son.h"
#include "protocole_gen.h"
#include "sequence/morceau.h"

namespace atelier::morceaux {

// D'où ils viennent.
struct Sources {
    std::vector<std::uint8_t> demo;                                     // le .sds de la démo
    std::function<std::string(const std::string& nom)> son;             // le JSON d'un son (« nappes/super_scie_pousse »)
    std::function<void(const std::string& pourquoi)> rate;              // un son ne se lit pas : il manquera
    std::vector<std::uint8_t> lab;                                      // un .son à samples, pour le morceau à grains
};

// La démo, toutes pistes du côté Atelier, telle que l'import la donne.
lien::ProjetDit la_demo(const Sources& de);
// Un son posé sur une piste du projet ; « complete » : ses emplacements libres remplis d'effets, jusqu'à huit.
void poser_le_son(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete, const Sources& de);
// Les emplacements libres d'une piste remplis, jusqu'à huit, d'effets des quatre familles.
void remplir_d_effets(lien::ProjetDit& p, std::uint8_t tranche, const outils::Son* deja = nullptr);
// La démo poussée : quatre sons poussés, huit effets par piste, un effet sur chaque retour.
lien::ProjetDit la_demo_poussee(const Sources& de);
// La même, et les trois pistes de plus (S102), pleines elles aussi : une basse à la double croche, des accords à
// contretemps, un arpège qui descend, trois sons poussés, huit effets chacune. « kits » : 2, et la première des trois est
// un second kit plein (S116) au lieu de la basse.
lien::ProjetDit la_demo_poussee_a_huit(const Sources& de, int kits = 1);
// La même encore, et deux bras en nappe qui lisent un sample par grains (S751) : ce que coûtent les nuages.
lien::ProjetDit la_demo_a_grains(const Sources& de);
// Un kit plein sur cette piste, qui en devient un : ce son de la sonothèque (« kits/neon »), ses huit fûts frappés une
// double croche sur deux (quatre fois par seconde à 124 BPM) ; « complete » : huit effets.
void poser_un_kit(lien::ProjetDit& p, std::uint8_t tranche, const std::string& son, bool complete, const Sources& de);
// Une boucle attrapée sur cette piste (S511) : un kit de huit samples stéréo d'une noire, un par fût, sur deux mesures ;
// « complete » : huit effets.
void poser_une_boucle(lien::ProjetDit& p, std::uint8_t tranche, bool complete);
// Les dix gestes du live qui sont des effets, tenus à fond, chacun sur trois pistes à lui (S513) : ce qu'un doigt ne fait
// jamais, et que le moteur doit tenir. À dire après le projet, dont ils ne sont pas. « visent » : non, tous sur tout le son.
std::vector<msg::Message> les_gestes(bool visent = true);
// Le motif de l'une d'elles : un pas tous les « tous_les », depuis « depuis », sur seize ; sa division (motif.division).
void poser_un_motif(lien::ProjetDit& p, std::uint8_t tranche, sequence::Sens sens, int octaves, int division, int depuis, int tous_les);

}  // namespace atelier::morceaux
