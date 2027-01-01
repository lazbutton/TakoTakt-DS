// TakoTakt Atelier : une boucle attrapée (live/filet.h), coupée en huit samples qu'un kit rejoue, et dite à l'app par
// morceaux (S511).
//
// Une tranche commence sur sa croche ou sa noire, et déborde d'une milliseconde sur la suivante. Les deux s'y croisent, l'une
// descend quand l'autre monte, et leur somme est le son d'origine : rejouées à leur tempo, on n'entend pas la couture.
//
// Rien ici ne tourne dans le fil du son. Le calcul (une autre fréquence, seize bits) se fait morceau par morceau, à mesure
// qu'ils partent : la prise n'est jamais retenue longtemps.
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <vector>

#include "live/filet.h"
#include "protocole_gen.h"

namespace atelier::lien {

class Boucle {
public:
    static constexpr int TRANCHES = live::Attrapee::TRANCHES;
    static constexpr double COUTURE_S = 0.001;
    static constexpr std::size_t MORCEAU = 1 << 16;         // les octets d'un morceau
    // Au-delà de ce poids en base 64, comme il pèse dans un morceau de musique, elle passe à 32 kHz (LISEZMOI.md de live/) :
    // pour deux mesures ; quatre et huit ont droit à deux et quatre fois plus, et sonnent donc comme deux.
    static constexpr double POIDS = 1.5e6;

    // Ce que répond le moteur : la boucle qui vient, ou pourquoi il n'y en a pas.
    Boucle(live::Attrapee&& a, std::uint32_t jeton);
    const msg::Attrapee& annonce() const { return annonce_; }
    // D'où elle vient ; rien : il n'y en a pas.
    std::optional<msg::AttrapeeMesure> mesure() const {
        if (a_.suite != live::Attrapee::Suite::faite) return std::nullopt;
        return msg::AttrapeeMesure{annonce_.jeton, static_cast<std::uint32_t>(a_.mesure)};
    }
    // Le morceau suivant ; faux : tout est parti.
    bool suivant(msg::AttrapeeSon& m);

private:
    double lire(int cote, double ou) const;

    live::Attrapee a_;
    msg::Attrapee annonce_;
    double pas_ = 1;                    // ce qu'on avance dans l'original à chaque trame rendue
    double gain_ = 0;
    int couture_ = 0;
    std::vector<float> filtre_;         // vide : à sa fréquence, trame pour trame
    int moitie_ = 0;
    int tranche_ = 0;
    std::uint32_t trame_ = 0;
};

}  // namespace atelier::lien
