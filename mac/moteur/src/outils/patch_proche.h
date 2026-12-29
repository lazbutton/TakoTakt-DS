// TakoTakt Atelier : d'un son de l'Atelier au patch de la DS qui s'en approche le plus (S643).
//
// L'import à l'envers, sans en récrire une seule loi : importer_son dit ce que devient ici chaque patch de la DS ; on
// cherche celui dont la traduction tombe le plus près du son qu'on a. Un son repris de la DS, intact, retombe donc sur le
// sien, réglage pour réglage ; un son dont on a tourné un bouton, sur le sien à ce bouton près. Une loi changée dans
// importer_son.cpp l'est ici du même coup.
//
// Ce que la DS ne sait pas faire se ramène d'abord à ce qu'elle sait (ramener) : les macros et la vélocité sont mises à
// ce qu'elles valent, une table d'ondes devient l'onde qui lui ressemble, le troisième oscillateur s'en va s'il y en a deux
// plus forts. Les effets n'y sont pas : c'est à l'appelant de rattraper leur niveau, et de dire qu'ils manquent.
#pragma once

#include <vector>

#include "outils/importer_son.h"
#include "outils/son.h"

namespace atelier::outils {

// Ce qu'on entend d'un son, dans des mesures que la DS partage : chaque trait de 0 à 1 (plus, pour un écart énorme), et ce
// qu'il pèse. Deux sons se comparent trait par trait.
struct Traits;

struct PatchProche {
    patch_t patch{};
    double ecart = 0;       // ce qui sépare les deux, en % : 0, le même ; 100, rien de commun
    bool le_meme = false;   // la DS joue exactement celui-là
    int demi_tons = 0;      // ce qu'il reste à ajouter à chaque note : le patch de la DS n'accorde que son second oscillateur
};

// « son » : ses réglages, ses fils, ses macros, et ses envois (tranche) ; ses effets ne sont pas lus. « depart » : le patch
// d'où il vient, ou nul ; à égalité, chacun de ses réglages reste. « source » : la piste joue un sample à la place de ses
// oscillateurs. Le volume (P_VOLUME) et le pano ne sont pas cherchés : ceux du départ, ou d'un son neuf (100, au centre).
PatchProche patch_proche(const Son& son, const patch_t* depart, Source source = Source::oscillateurs);

// Le patch trouvé, contre le son lui-même, effets compris : ce qu'il faut lui ajouter de volume, et ce qui sépare encore leurs
// timbres. Quand cela s'entend, ses oscillateurs, son filtre et sa saturation avancent d'abord pas à pas vers la couleur du son :
// une table d'ondes, une torsion ou une distorsion n'ont pas de réglage sur la DS, mais elles ont une couleur. Un patch que la
// DS joue déjà tel quel (le_meme) ne se retouche pas. Une à quatre secondes de calcul.
struct Approche {
    double niveau = 0;      // dB, à ajouter au volume du son ; celui de sa voix (ampli.volume) y est
    double timbre = 0;      // dB : la moyenne des écarts par tiers d'octave, sur la phrase des sons (ecart_de_timbre)
};
Approche approcher(const Son& son, PatchProche& trouve);

// P_VOLUME et P_PAN, d'après la tranche : son volume (dB, celui du morceau compris : importer_son) et son pano. À égalité,
// ceux du patch restent. Rend ce qu'il manque en dB quand la DS ne monte pas si haut (0 : rien ne manque).
double poser_au_mixage(patch_t& patch, int volume_general, double volume_db, double pano);

// Le même son, tel que l'Atelier le joue : pour en mesurer le niveau.
Son son_du_patch(const patch_t& patch, Source source = Source::oscillateurs);

}  // namespace atelier::outils
