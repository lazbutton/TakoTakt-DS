// TakoTakt Atelier : ce que partagent les essais de la batterie.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

#include "batterie/batterie.h"
#include "batterie/modeles.h"
#include "ds/console.h"
#include "essai.h"
#include "mesures/banc.h"

// Les noms des sons de la DS (source/coeur/batterie.h, qu'on n'inclut pas ici : son FUTS à elle cacherait le nôtre).
extern "C" const char* const NOMS_MODELES[atelier::batterie::FAMILLES][atelier::batterie::MODELES_DS];

namespace atelier::banc {

inline const char* const NOMS_FUTS[FUTS] = {"Kick", "Caisse", "Charley", "Ouvert", "Clap", "Tom", "Perc", "Ride"};
inline std::string nom_de(int fut, int modele) { return std::string(NOMS_FUTS[fut]) + " " + NOMS_MODELES[batterie::famille_de(fut)][modele]; }

// Pose un son sur un fût de l'établi.
inline void poser(Etabli& e, int fut, const batterie::Valeurs& v) {
    for (const batterie::Valeur& x : v) e.regler(PISTE_BATTERIE, reg::trouver(x.id)->id, x.valeur, fut);
}
// Un son de la DS rejoué tel quel ; « modele » : son rang parmi ceux de la DS.
inline batterie::Valeurs tel_quel(int modele, const batterie::ReglagesDs& s) {
    return {{reg::id::fut_modele, double(batterie::modele_de(modele))}, {reg::id::fut_couches, 0},          {reg::id::fut_ds_accord, double(s.accord)},
            {reg::id::fut_ds_declin, double(s.declin)}, {reg::id::fut_ds_timbre, double(s.timbre)}, {reg::id::fut_ds_volume, double(s.volume)}};
}
// Le même, refait en couches.
inline batterie::Valeurs en_couches(int fut, int modele, const batterie::ReglagesDs& s) {
    batterie::Valeurs v = batterie::couches_de_la_ds(fut, modele, s);
    v.push_back({reg::id::fut_modele, double(batterie::modele_de(modele))});
    v.push_back({reg::id::fut_couches, 1});
    return v;
}
// Une frappe dans le moteur entier.
inline Son frappe(int fut, const batterie::Valeurs& v, double secondes, int velocite = 100, double frequence = 48000) {
    Etabli e({frequence});
    poser(e, fut, v);
    e.frapper(fut, velocite);
    return e.rendre(secondes);
}

// Un seul établi pour beaucoup de sons, l'un après l'autre : en faire un neuf coûte cent millisecondes.
class Plateau {
public:
    explicit Plateau(double frequence = 48000) : e_({frequence}) {}
    // Le son posé, puis frappé après un silence. Ce que le son n'écrit pas revient à sa valeur par défaut.
    Son frappe(int fut, const batterie::Valeurs& v, double secondes, int velocite = 100) {
        for (const std::uint16_t code : batterie::CODES) {
            if (code == reg::id::fut_note) continue;
            double x = reg::trouver(code)->defaut;
            for (const batterie::Valeur& y : v)
                if (y.id == code) x = y.valeur;
            e_.regler(PISTE_BATTERIE, reg::trouver(code)->id, x, fut);
        }
        const double tour = TOUR / e_.frequence();
        e_.rendre(16 * tour);
        e_.frapper(fut, velocite);
        const Son s = e_.rendre(std::ceil(secondes / tour) * tour);
        return s;
    }
    // De la frappe à ce qui sort, en millisecondes : le retard du moteur, qui dépend de la fréquence de la carte.
    double retard_ms() { return 1000 * e_.moteur().retard() / e_.frequence(); }

private:
    Etabli e_;
};

inline double energie_db(const Signal& s) {
    double e = 0;
    for (double x : s) e += x * x;
    return 10 * std::log10(e + 1e-40);
}
// La durée : quand il ne reste plus que « reste_db » de toute l'énergie du son (l'intégrale de Schroeder), depuis
// le départ. Elle ne dépend pas du hasard d'un bruit, comme la crête d'une enveloppe.
inline double duree_ms(const Signal& s, double frequence, double reste_db = -30) {
    double total = 0, reste = 0;
    for (double x : s) total += x * x;
    std::size_t fin = s.size();
    while (fin > 0 && reste < total * std::pow(10, reste_db / 10)) {
        fin--;
        reste += s[fin] * s[fin];
    }
    return static_cast<double>(fin) * 1000 / frequence;
}

}  // namespace atelier::banc
