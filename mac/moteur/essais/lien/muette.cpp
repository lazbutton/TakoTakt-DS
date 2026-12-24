// TakoTakt Atelier : une note que son pas rend muette ne sort rien. La recette de l'essai de l'app « une note et un
// verrou posés s'entendent au tour suivant » (app/essais/app/parcours-jouer.test.ts), dans le moteur seul : là-bas il
// trouvait, sur une machine chargée, −176,5 dB dans une fenêtre attendue muette.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <vector>

#include "essai.h"
#include "lien/regie.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

// Ce son au premier pas d'une piste, le même au neuvième, dont le volume est verrouillé à 0 ; dix-huit tours du motif.
// Rend la crête de ce qui sort entre deux notes du premier pas, du cinquième pas jusqu'à un demi-pas avant la
// suivante : le neuvième pas y est. −1 : les notes ne s'y retrouvent pas.
double entre_deux_notes(std::uint8_t piste, std::vector<msg::Valeur> son) {
    Regie r(48000, 64);
    r.dire(msg::ProjetDebut{});
    r.dire(msg::Reglage{255, 0, reg::id::morceau_tempo, 170});
    son.push_back({0, reg::id::pas_actif, 1});
    son.push_back({8, reg::id::pas_actif, 1});
    r.dire(msg::Reglages{piste, son});
    r.dire(msg::Verrou{piste, 8, 0, reg::id::ampli_volume, 0, 1});
    r.dire(msg::ProjetFin{});
    r.rendre(64);
    const std::size_t debut = r.g.size();
    r.dire(msg::Transport{1, 0});
    const double pas = 48000.0 * 60 / 170 / 4;
    const int tours = 18;
    r.rendre(static_cast<int>(tours * 16 * pas / 64) + 1);

    // Où commence chaque note du premier pas : là où le son passe −30 dB après un silence.
    std::vector<std::size_t> notes;
    for (std::size_t i = debut, calme = 1000; i < r.g.size(); i++) {
        const bool fort = std::fabs(r.g[i]) > 0.03;
        if (fort && calme >= 1000) notes.push_back(i);
        calme = fort ? 0 : calme + 1;
    }
    if (notes.size() != static_cast<std::size_t>(tours)) return -1;
    double pire = 0;
    for (std::size_t k = 0; k + 1 < notes.size(); k++)
        for (std::size_t i = notes[k] + static_cast<std::size_t>(4 * pas); i < notes[k + 1] - static_cast<std::size_t>(pas / 2); i++)
            pire = std::max({pire, static_cast<double>(std::fabs(r.g[i])), static_cast<double>(std::fabs(r.d[i]))});
    return pire;
}

}  // namespace

// Le synthé s'endormait avant que son filtre de retour ait rendu toute la queue de la première note : la fin attendait
// dans le filtre, et sortait avec la seconde. À 170 à la noire et 48 kHz, un pas fait 72 000 / 17 trames : la note
// finit au même endroit d'un tour de 64 trames tous les 17 tours du motif, et ce qui sortait avait 17 hauteurs, dont
// trois au-dessus de −190 dB pour le sinus de l'app (−175,5, −176,5 et −188,3).
ESSAI(moteur_une_note_au_volume_verrouille_a_zero_ne_sort_rien) {
    // Le sinus de l'essai de l'app, puis ce qui en laissait le plus : du bruit, coupé au plus court (−78 dB).
    const std::vector<msg::Valeur> sinus{{0, reg::id::osc1_onde, 3},
                                         {0, reg::id::osc1_phase, 1},
                                         {0, reg::id::filtre1_actif, 0},
                                         {0, reg::id::env_ampli_attaque, 5},
                                         {0, reg::id::env_ampli_relache, 5}};
    const std::vector<msg::Valeur> bruit{{0, reg::id::osc1_onde, 4}, {0, reg::id::filtre1_actif, 0}, {0, reg::id::env_ampli_attaque, 0}, {0, reg::id::env_ampli_relache, 0}};
    // La Mélodie, comme dans l'app ; puis la dernière des trois pistes de plus (la tranche 10), qui a son propre synthé.
    const struct {
        std::uint8_t piste;
        const std::vector<msg::Valeur>& son;
    } cas[] = {{3, sinus}, {3, bruit}, {10, sinus}};
    for (const auto& c : cas) {
        const double pire = entre_deux_notes(c.piste, c.son);
        if (pire != 0) std::printf("    piste %d : entre deux notes, au plus %.4g, soit %.2f dB\n", c.piste, pire, 20 * std::log10(pire));
        VERIFIER(pire == 0);
    }
}
