// TakoTakt Atelier : rendre un bras en boucles, hors ligne (S642). Dans un processus à lui, comme l'export :
//
//   atelier-moteur --imprimer <messages | -> <sortie> --tranche t --impulsions n --variations 0,2 [--avance]
//
// « sortie » reçoit des messages piste_imprimee, bout à bout. Le projet est celui qu'on veut entendre : c'est l'app qui l'a
// préparé (modele/imprimer.ts), le fader du bras à zéro, ses envois fermés.
#pragma once

#include <cstdint>
#include <span>
#include <string>
#include <vector>

#include "outils/rendre.h"
#include "protocole_gen.h"

namespace atelier::impression {

struct Demande {
    std::uint8_t tranche = 0;
    std::uint32_t impulsions = 0;               // ce que dure la boucle
    std::vector<std::uint8_t> variations;       // de 0 à 15
};

// Faux : « pourquoi » le dit, et rien n'est à prendre. Une variation où rien ne sonne n'a pas de boucle.
bool imprimer(std::span<const std::uint8_t> trames, const Demande& d, std::vector<msg::PisteImprimee>& faites, std::string& pourquoi,
              const outils::Avance& avance = {});

bool commande_imprimer(int argc, char** argv, int& code);

}  // namespace atelier::impression
