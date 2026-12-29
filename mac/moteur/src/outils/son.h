// TakoTakt Atelier : un son de la sonothèque (S30). Son fichier : mac/contrats/SON.md ; l'app le lit et l'écrit
// aussi (app/src/modele/sons.ts). Ici, de quoi le fabriquer, le mesurer et l'entendre sans l'app.
#pragma once

#include <array>
#include <cstdint>
#include <string>
#include <vector>

#include "noyau/bloc.h"
#include "outils/importer_son.h"

namespace atelier::outils {

inline constexpr const char* FORMAT_SON = "takotakt-son";
inline constexpr int VERSION_SON = 1;

// Les familles et les caractères, par leur identifiant. On ajoute à la fin.
inline constexpr std::array<const char*, 10> FAMILLES = {"nappes", "basses", "claviers", "solos", "cloches", "percussions", "bruitages", "textures", "voix", "kits"};
inline constexpr std::array<const char*, 8> CARACTERES = {"doux", "sombre", "brillant", "large", "sale", "metal", "bois", "souffle"};

struct FilSon {
    std::uint8_t source = 255;              // reg::source::… ; 255 : la place est libre
    std::uint16_t cible = 0, cible_rang = 0;
    std::vector<Valeur> reglages;           // fil.*
};
struct EffetSon {
    std::uint8_t sorte = 0;                 // le code de son module ; 0 : l'emplacement est vide
    std::vector<Valeur> reglages;
};
struct MacroSon {
    std::string nom;
    std::vector<Valeur> reglages;           // macro.valeur
};

struct Son {
    std::string nom, famille, description, auteur;
    std::vector<std::string> caracteres;
    int note = 60;                          // celle où il est à sa place : on l'écoute et on le mesure là
    std::string ds;                         // le son de la DS dont il vient ; un tel fichier se refait par la commande
    std::string pousse_de;                  // l'identifiant du son dont il est la version poussée

    std::vector<Valeur> reglages;
    std::vector<FilSon> fils;
    std::array<std::vector<Dessin::Point>, DESSINS> dessins;
    std::vector<MacroSon> macros;
    std::vector<std::vector<Valeur>> futs;  // un kit : les réglages de ses fûts, à la place d'un instrument
    std::vector<EffetSon> effets;
    std::vector<Valeur> tranche;            // l'envoi vers l'écho, vers la réverbe ; jamais le volume

    bool kit() const { return !futs.empty(); }
};

// Une valeur dans une liste (celle par défaut du registre si elle n'y est pas), et l'y poser, dans ses bornes.
double valeur_de(const std::vector<Valeur>& v, std::uint16_t id);
void poser(std::vector<Valeur>& v, std::uint16_t id, double valeur);

// Le code du module d'un effet par son nom (« reverbe ») ; 0 : aucun.
std::uint8_t module_nomme(const std::string& nom);

// Lit un fichier. Faux : il est abîmé, ou nomme ce que ce moteur ne connaît pas ; « pourquoi » le dit.
// « dans_ses_bornes » faux : une valeur qui en sort passe telle quelle (la quantité d'un fil, que l'import d'un son de la DS
// peut pousser un peu au-delà de 100 %).
bool lire_son(const std::string& texte, Son& son, std::string& pourquoi, bool dans_ses_bornes = true);
std::string ecrire_son(const Son& son);

// « Chœur » → « choeur », « 8 bits » → « 8_bits » : le nom de son fichier.
std::string nom_de_fichier(const std::string& nom);

}  // namespace atelier::outils
