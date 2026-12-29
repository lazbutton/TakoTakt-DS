// TakoTakt Atelier : écrire un son du Lab (.son) d'après du son calculé ici (S643). Ce que la DS joue à la place de ses
// oscillateurs, ou d'un modèle de fût : une boucle imprimée, un fût de l'Atelier. Le fichier est écrit par son propre code
// (source/coeur/fichier_son.c). Hors du fil du son.
#pragma once

#include <cstddef>
#include <cstdint>
#include <span>
#include <string>
#include <vector>

extern "C" {
#include "synthe.h"
}

namespace atelier::outils {

// Du son entre −1 et 1, un côté ou deux, à une fréquence quelconque.
struct Onde {
    std::vector<double> cotes[2];
    double frequence = 48000;
    std::size_t trames() const { return cotes[0].size(); }
};

// « combien » trames à la fréquence « vers », lues depuis la trame « debut » de « o » (sa fraction comprise). « tourne » : le son
// est une boucle, sa fin précède son début ; sinon, du silence l'entoure. Un sinus cardinal sous une fenêtre de Kaiser, plat
// jusqu'à neuf dixièmes de la bande, rien au-dessus ne se replie.
Onde relire(const Onde& o, double debut, std::size_t combien, double vers, bool tourne);

double crete_de(const Onde& o);
// A-t-il deux côtés qui s'entendent ? Faux : la différence des deux est à plus de 40 dB sous leur somme.
bool a_deux_cotes(const Onde& o);
Onde en_mono(Onde o);

// Une zone : la seule note qu'elle joue, à sa hauteur, une fois. Rangées de la plus grave à la plus aiguë.
struct ZoneDuLab {
    int note = 60;
    Onde onde;              // à l'une des deux fréquences de la DS
};
// Pleine : 32 728 Hz ; sinon la moitié. Celle, exacte, où la DS les relit.
double frequence_du_lab(bool pleine);
// Les octets du fichier ; vide : la DS le refuse. « gain » : par quoi multiplier les ondes pour les écrire en 16 bits.
std::vector<std::uint8_t> ecrire_son_du_lab(const std::string& nom, const patch_t& patch, std::span<const ZoneDuLab> zones, bool pleine, double gain);
// Ce que pèsent ses échantillons dans la mémoire de la DS ; 0 : illisible, ou pas un sample.
std::uint32_t poids_du_son_du_lab(std::span<const std::uint8_t> fichier);

}  // namespace atelier::outils
