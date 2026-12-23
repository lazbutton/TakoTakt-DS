// TakoTakt Atelier : l'étage du live seul, pour ses essais. Un son y entre par tours de 64 trames et par lots de 16, comme
// dans le général ; ce qui en sort se compare, trame pour trame, à ce qui est entré.
#pragma once

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <vector>

#include "live/live.h"
#include "mesures/banc.h"
#include "noyau/bloc.h"
#include "noyau/outils.h"

namespace atelier::essais_live {

inline constexpr const char* NOMS[] = {"filtre", "echo", "reverbe", "distorsion", "break", "roulement", "gel", "hachoir", "bits", "flanger", "grains", "infini"};
// Les dix de l'étage : Break et Roulement sont au séquenceur.
inline constexpr std::uint8_t DE_L_ETAGE[] = {0, 1, 2, 3, 6, 7, 8, 9, 10, 11};

class Etage {
public:
    explicit Etage(double frequence = 48000, double tempo = 124) {
        ctx.regler(frequence);
        ctx.tempo = tempo;
        ctx.graine = 1;
        live.preparer(ctx);
    }
    // Le son, d'un nombre de trames multiple de 64 ; « retard » : celui que dit le moteur (Live::tour).
    banc::Son passer(const banc::Son& entree, int retard = 0) {
        const SansDenormaux sans;
        banc::Son s = entree;
        const std::size_t n = s.g.size() / TOUR * TOUR;
        s.g.resize(n);
        s.d.resize(n);
        for (std::size_t i = 0; i < n; i += LOT_MAX) {
            if (i % TOUR == 0) live.tour(retard);
            Lot lot;
            lot.ctx = &ctx;
            lot.debut = static_cast<int>(i % TOUR);
            lot.n = LOT_MAX;
            lot.tranche = GENERAL;
            live.traiter(lot, &s.g[i], &s.d[i]);
            if (ctx.lecture) ctx.noires += LOT_MAX * ctx.tempo / (60 * ctx.frequence);
            ctx.trame += LOT_MAX;
        }
        return s;
    }

    live::Live live;
    Contexte ctx;
};

// Des tours entiers.
inline std::size_t trames(double secondes, double frequence = 48000) { return static_cast<std::size_t>(secondes * frequence) / TOUR * TOUR; }

inline banc::Son des_deux_cotes(const banc::Signal& s, double frequence = 48000) { return {s, s, frequence}; }
inline void ajouter(banc::Son& a, const banc::Son& b) {
    a.g.insert(a.g.end(), b.g.begin(), b.g.end());
    a.d.insert(a.d.end(), b.d.begin(), b.d.end());
}

}  // namespace atelier::essais_live
