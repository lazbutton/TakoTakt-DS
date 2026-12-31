// TakoTakt Atelier : d'un son de la DS à ses réglages de l'Atelier, pour qu'il reste le même (S14).
//
//   importer_son(patch, volume)        les 68 réglages d'un son (P_…) : l'instrument, ses fils, sa tranche
//   importer_son(…, Source::sample)    les mêmes, quand la piste joue un son du Lab à la place de ses oscillateurs
//   importer_echo(temps, retour, …)    l'écho de la DS, sur le retour Écho
//   importer_kit(batterie, volume)     le kit : le volume de sa tranche, l'envoi de chaque fût vers l'écho
//   prereglage_proche(patch)           le son d'usine le plus proche, et de combien il s'en écarte
//   champ_atelier(projet)              le champ « atelier » de l'import (mac/contrats/IMPORT.md)
//
// Chaque conversion refait le calcul en entiers de la console (« cuire », source/coeur/synthe.c), arrondis
// compris, puis l'écrit dans l'unité du registre. Ce qui est mesuré contre la console, et ce qui s'en
// écarte : essais/tels_quels/LISEZMOI.md.
#pragma once

#include <cstdint>
#include <string>
#include <vector>

extern "C" {
#include "projet.h"
#include "synthe.h"
}

namespace atelier::outils {

// Un réglage du registre (reg::id::…) et sa valeur, dans son unité.
struct Valeur {
    std::uint16_t id = 0;
    double valeur = 0;
};

// Un fil de la grille : d'une source (reg::source::…) vers un réglage du son.
struct Fil {
    std::uint8_t source = 0;
    std::uint16_t cible = 0;
    double quantite = 0;        // fil.quantite, en %
    bool autour = false;        // fil.sens : la source de −1 à 1 (un LFO), sinon de 0 à 1 (une enveloppe)
    double decalage = 0;        // fil.decalage, en %
    double lissage = 0;         // fil.lissage, en ms
};

// Un son dans l'Atelier. Tout ce que l'import décide y est, valeurs par défaut comprises.
struct SonAtelier {
    std::vector<Valeur> son;        // les réglages de l'instrument (portée « son »)
    std::vector<Fil> fils;          // dans l'ordre de leurs places
    std::vector<Valeur> tranche;    // tranche.volume, tranche.pano, tranche.envoi_echo, tranche.envois_avant
};

// La console joue 2,09 centièmes de demi-ton sous le diapason : elle calcule ses notes pour 32 768 Hz et
// sort son son à 32 728,5. Les oscillateurs d'un son importé sont accordés d'autant (osc.fin).
double accord_de_la_console();

// « patch » : NB_PARAMS valeurs, dans l'ordre des P_… (bornées ici comme par synthe_patch).
// « volume_general » : celui du projet (projet_t.volume, 100 pour un projet neuf) ; il va dans le volume
// de la tranche, parce que le général de l'Atelier reçoit aussi le son de la console, déjà à son volume.
// « source » : un sample prend la place des deux oscillateurs (synthe_sample, source/coeur/synthe.h). P_DEMITONS et
// P_DESACCORD le transposent alors, sans l'écart de diapason de la console : elle le relit trame pour trame. Son mode, ses
// formes, son mélange et son indice n'ont plus d'objet ; l'enveloppe de modulation mène sa hauteur en Mix et en Anneau, et rien
// ailleurs. P_MIX à fond (DEPART_BOUCLE) dit où part la note : c'est au message piste_son, pas à un réglage.
enum class Source : std::uint8_t { oscillateurs, sample };
// « nuage » : comment se lit ce sample, les GRAIN_OCTETS octets de source/coeur/grain.h (nul : d'un trait).
SonAtelier importer_son(const std::uint8_t* patch, int volume_general = 100, Source source = Source::oscillateurs, const std::uint8_t* nuage = nullptr);

// L'envoi vers l'écho d'une piste de la DS dont l'unisson est étalé. La console y envoie chaque voix entière, avant
// son étalement comme avant son pano ; une tranche envoie leur mélange, où une voix de côté pèse moins dans la
// somme des deux côtés que fait l'écho croisé (moitié moins, tout étalée). L'envoi porte ce qui manque, en énergie :
// les voix, désaccordées, ne sont pas en phase. Au plus 100 %. L'import d'un projet et les sons d'usine de la DS
// (fabriquer_sons.cpp) la posent.
void envoyer_les_voix_entieres(SonAtelier& son, const std::uint8_t* patch);

// L'écho de la DS : les réglages de l'effet « echo » (d'après son registre : S17 l'écrit), à poser dans le
// premier emplacement du retour Écho, et le volume de ce retour.
struct EchoAtelier {
    std::vector<Valeur> effet;
    std::vector<Valeur> tranche;
};
EchoAtelier importer_echo(int temps, int retour, int niveau);

// Le kit : ses trois fûts rejoués tels quels (fut.modele et fut.ds_* : l'app les pose déjà), le volume du
// kit et celui du projet dans le volume de la tranche, l'envoi de chaque fût vers l'écho.
struct KitAtelier {
    std::vector<Valeur> futs[NB_FUTS];
    std::vector<Valeur> tranche;
};
KitAtelier importer_kit(const batterie_t& kit, int volume_general = 100);

// Le son d'usine le plus proche d'un son. L'écart : la moyenne, sur les 68 réglages, de ce qui les sépare
// en part de leur course (un choix différent compte pour toute la course), en % ; 0 : le même.
struct Proche {
    int rang = 0;
    const char* nom = "";
    double ecart = 0;
};
Proche prereglage_proche(const std::uint8_t* patch);

// Ceux qui ne sont pas à la valeur par défaut du registre : ce qu'un projet écrit.
std::vector<Valeur> ecarts(const std::vector<Valeur>& v);

// Le champ « atelier » de l'import : un .atelier partiel, à poser par-dessus le reste (PROJET.md).
// Un objet JSON, sans retour à la ligne final.
std::string champ_atelier(const projet_t& p);
// Le champ « avec_sample » : pour chaque piste qui nomme un sample, ce que serait la sienne dans « atelier » si elle le joue ;
// null pour les autres. Une liste JSON.
std::string champ_avec_sample(const projet_t& p);
// Un seul son, comme une piste de « atelier » : son instrument, ses fils, sa tranche. Un objet JSON.
std::string champ_d_un_son(const patch_t& patch, Source source, const std::uint8_t* nuage = nullptr);

}  // namespace atelier::outils
