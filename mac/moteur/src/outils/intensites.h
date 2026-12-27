// TakoTakt Atelier : l'intensité de sons qu'on lui donne, sans rien écrire dans mac/sons (S31).
//
//   --intensites [--fils n]       un son par ligne à l'entrée (le contenu d'un fichier de son, sur une ligne) ; à la
//                                 sortie, dans le même ordre, une ligne par son : son intensité (LUFS) et sa vraie
//                                 crête (dB) sur la phrase ; ou « illisible », et pourquoi
//
// Varier et Croiser (app/src/modele/) fabriquent des sons par centaines : c'est ainsi qu'on les mesure.
#pragma once

namespace atelier::outils {

bool commande_intensites(int argc, char** argv, int& code);

}  // namespace atelier::outils
