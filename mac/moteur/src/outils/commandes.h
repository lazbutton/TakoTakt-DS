// TakoTakt Atelier : ce que le moteur fait sans l'app, d'une ligne de commande.
#pragma once

namespace atelier::outils {

inline constexpr const char* AIDE_COMMANDES =
    "atelier-moteur --rendre <x.sds | -> <x.wav> [--frequence Hz] [--format 16|24|32] [--mesures n [--depuis n] [--tenue] | --deroule] [--pistes] [--avance] [--sons <takotakt/sons>] [--messages | --ds]\n"
    "atelier-moteur --importer <x.sds>\n"
    "atelier-moteur --vers-ds <x.json | -> <dossier> | --poser-carte <dossier> <carte/takotakt>\n"
    "atelier-moteur --imprimer <messages | -> <sortie> --tranche t --impulsions n --variations 0,2 [--avance]\n"
    "atelier-moteur --demo <x.sds>\n"
    "atelier-moteur --sons <mac/sons> [--fils n] [nom…] | --mesurer-sons <mac/sons> [--fils n] | --niveler-sons <x.json>… | --recabler-sons [--fils n] <x.json>… | --ecouter-sons <mac/sons> <dossier>\n"
    "atelier-moteur --mesurer-futs <mac/sons> [--fils n]\n"
    "atelier-moteur --intensites [--fils n] < un son par ligne\n"
    "atelier-moteur --plugins [dossier…] | --sonder-plugin <x.vst3>\n"
    "atelier-moteur --poser <cible> <pret> [empreinte] | --deplacer <de> <vers> | --conflits <dossier> <travail> | --resolus <morceau> <empreinte>…\n"
    "atelier-moteur --midi [ecouter | allumer <nom> | envoyer <nom> <octets…>]\n";

// Fait la commande que nomme argv[1], si c'en est une à nous : rend vrai, et son code de sortie.
bool commande(int argc, char** argv, int& code);

}  // namespace atelier::outils
