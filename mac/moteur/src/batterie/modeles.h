// TakoTakt Atelier : les modèles des fûts, et la DS refaite en couches. Hors du fil du son.
//
//   couches_de_la_ds(fut, modele, son)   les réglages des couches qui refont un son de la DS (l'import, S14)
//   modele(fut, rang)                    ceux que pose le choix d'un modèle (l'écran Batterie, S23)
//   rendre_seul(fut, reglages, …)        le son d'un fût seul : son onde, sa mesure
//
// Les mêmes modèles, écrits pour l'app : modeles.json (un essai vérifie qu'il dit la même chose).
#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace atelier::batterie {

struct Valeur {
    std::uint16_t id = 0;               // reg::id::fut_…
    double valeur = 0;
};
using Valeurs = std::vector<Valeur>;

// Les réglages d'un son de la DS sur la DS : accord, déclin, timbre, volume (batterie_t.son).
struct ReglagesDs {
    int accord = 64, declin = 64, timbre = 64, volume = 100;
};
// Ceux d'un projet neuf de la DS pour ses trois fûts ; pour les autres fûts, le milieu.
ReglagesDs reglages_ds_neufs(int fut);

// Les couches (corps, claque, bruit, couleur) qui refont ce son : même hauteur, même durée, même niveau. « modele » : son
// rang parmi ceux de la DS (son_ds.h). Du Tek, du Zap et des recettes, elles n'ont que l'allure : leur grain, leurs bits et leur
// coupure nette n'y sont pas.
// Rend tous les réglages des couches qui ne sont pas à leur valeur par défaut ; les autres sont à y remettre.
// Ni fut.modele, ni fut.couches (à mettre à 1 pour l'entendre), ni les envois.
Valeurs couches_de_la_ds(int fut, int modele, const ReglagesDs& son);

// Un modèle, par sa place dans fut.modele (0 à 3 : ceux de la DS, à leurs réglages d'un projet neuf ; 4 à 7 : ceux de
// l'Atelier ; à partir de 8 : ceux de la DS venus après eux). fut.modele compris.
Valeurs modele(int fut, int rang);

// Le son de la frappe d'un fût seul, sur les deux côtés : ses réglages, le reste aux valeurs par défaut. « echantillon » :
// son sample, si ses réglages en allument un (sans lui, sa place se tait).
struct SonSeul {
    std::vector<double> g, d;
};
SonSeul rendre_seul(int fut, const Valeurs& reglages, double secondes, double velocite = 1, double frequence = 48000,
                    const struct Echantillon* echantillon = nullptr);

// modeles.json.
std::string modeles_en_json();

}  // namespace atelier::batterie
