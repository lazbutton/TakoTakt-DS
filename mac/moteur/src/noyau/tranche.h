// TakoTakt Atelier : une tranche. Tout ce qu'il faut pour rendre un tour d'une des huit tranches : sa
// table de réglages, son instrument (une piste) ou son entrée (un retour, le général), sa chaîne
// d'effets, son fader, ses fils de modulation.
//
// Un tour se fait en deux temps. D'abord, par un seul fil et dans l'ordre : recevoir() les événements
// du tour. Ensuite rendre(), que chaque piste peut faire dans son propre fil : une tranche ne touche
// alors qu'à elle-même, et ne lit des autres que le tour d'avant (Ecoutes).
#pragma once

#include <memory>

#include "effets/chaine.h"
#include "mixage/fader.h"
#include "noyau/grille.h"
#include "noyau/modules.h"
#include "noyau/table.h"
#include "voix/modulation/mener.h"

namespace atelier {

class Tranche {
public:
    // « instrument » : nul pour un retour ou le général, qui traitent ce qu'on met dans leur entrée.
    Tranche(int rang, const Contexte& ctx, std::unique_ptr<Instrument> instrument);
    ~Tranche();
    Tranche(const Tranche&) = delete;
    Tranche& operator=(const Tranche&) = delete;

    // La carte a changé de fréquence : tout se prépare à nouveau, les réglages restent.
    void preparer(const Contexte& ctx);
    int rang() const noexcept [[clang::nonblocking]] { return rang_; }
    Table& table() noexcept [[clang::nonblocking]] { return table_; }
    effets::Chaine& chaine() noexcept [[clang::nonblocking]] { return chaine_; }
    Instrument* instrument() noexcept [[clang::nonblocking]] { return instrument_.get(); }
    mixage::Fader& fader() noexcept [[clang::nonblocking]] { return fader_; }

    // Avant rendre(), par un seul fil, dans l'ordre : un événement du tour qui vient.
    void recevoir(const Evenement& e) noexcept [[clang::nonblocking]];
    // Ses fils : un nouveau plan (nul : plus aucun). Rend celui d'avant, à libérer hors du fil du son.
    const PlanGrille* brancher(const PlanGrille* plan) noexcept [[clang::nonblocking]];
    ReglagesFil& fil(int place) noexcept [[clang::nonblocking]] { return fils_[place]; }
    // Le dessin d'un LFO (nul : il n'en a plus). Rend celui d'avant, à libérer hors du fil du son.
    const Dessin* dessiner(int lfo, const Dessin* dessin) noexcept [[clang::nonblocking]];
    // Une molette de la piste bouge (reg::molette::…).
    void molette(int quoi, double valeur) noexcept [[clang::nonblocking]];

    // Rend le tour : TOUR trames. « ctx » : le contexte au début du tour. Un retour ou le général
    // traitent ce qui est dans sortie() en arrivant.
    void rendre(const Contexte& ctx, const Ecoutes* ecoutes, bool entendue) noexcept [[clang::nonblocking]];

    // Après rendre() : le son de la tranche après son fader, ce qu'elle envoie aux retours, et son son
    // d'avant le fader (pour les Ecoutes du tour suivant).
    double* sortie(int cote) noexcept [[clang::nonblocking]] { return sortie_[cote]; }
    double* envoi_echo(int cote) noexcept [[clang::nonblocking]] { return echo_[cote]; }
    double* envoi_reverbe(int cote) noexcept [[clang::nonblocking]] { return reverbe_[cote]; }
    const double* ecoute(int cote) const noexcept [[clang::nonblocking]] { return ecoute_[cote]; }
    // Le son de chaque fût pendant le tour (la batterie seulement ; zéro ailleurs), et sa crête.
    const double* ecoute_fut(int f) const noexcept [[clang::nonblocking]] { return futs_[f]; }
    // Le retard de l'instrument et de la chaîne, en trames.
    int retard() const noexcept [[clang::nonblocking]];
    // Rien ne sonne ni ne sonnera sans événement.
    bool au_repos() const noexcept [[clang::nonblocking]];
    // Les événements du dernier tour qui n'ont pas tenu.
    std::uint32_t perdus() const noexcept [[clang::nonblocking]] { return perdus_; }
    std::uint32_t prendre_perdus() noexcept [[clang::nonblocking]] {
        const std::uint32_t p = perdus_;
        perdus_ = 0;
        return p;
    }

private:
    static constexpr int EVENEMENTS_MAX = 256;

    void appliquer(const Evenement& e) noexcept [[clang::nonblocking]];

    int rang_;
    Table table_;
    std::unique_ptr<Instrument> instrument_;
    effets::Chaine chaine_;
    mixage::Fader fader_;
    const PlanGrille* plan_ = nullptr;
    const Dessin* dessins_[DESSINS] = {};
    ReglagesFil fils_[FILS];
    std::vector<double> menes_;             // CIBLES_MAX × LOT_MAX : les réglages de la piste menés par la grille

    // Les sources de la piste : les macros, la molette, le toucher, et celles qui se sont inscrites.
    std::unique_ptr<SourceModulation> sources_[SOURCES];
    std::unique_ptr<SourceModulation> lfos_[SOURCES];   // les LFO de la piste, pour ses effets, quand aucune voix ne sonne
    modulation::EtatsFils etats_;           // ce que garde chaque fil qui mène un réglage de la piste
    const double* const* de_voix_ = nullptr;
    std::vector<double> bus_;               // SOURCES × LOT_MAX
    const double* bus_vu_[SOURCES] = {};
    const double* sources_vues_[SOURCES] = {};
    double molettes_[3] = {0, 0, 0}, molettes_visees_[3] = {0, 0, 0};
    double flexion_[LOT_MAX] = {};
    // La note que suivent les effets de la piste : la hauteur de la dernière voix, qui reste quand elle se tait.
    double hauteur_[LOT_MAX] = {};
    double hauteur_tenue_ = 60;
    bool a_une_hauteur_ = false;
    double pas_molette_ = 0;
    int p_macros_ = 0;

    Evenement evenements_[EVENEMENTS_MAX];
    int nb_evenements_ = 0;
    std::uint32_t perdus_ = 0;
    int queue_ = 0;                         // trames où la chaîne sonne encore après la fin de l'entrée

    double sortie_[2][TOUR] = {};
    double echo_[2][TOUR] = {};
    double reverbe_[2][TOUR] = {};
    double ecoute_[2][TOUR] = {};
    double futs_[FUTS][TOUR] = {};
};

}  // namespace atelier
