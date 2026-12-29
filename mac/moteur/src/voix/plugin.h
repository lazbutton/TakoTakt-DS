// TakoTakt Atelier : le synthé en plugin d'une piste (S641). Il prend la place de ses voix : ses notes, celles du clavier et de
// l'arpège, et les molettes vont à la loge (plugins/loge.h) où le fil des ordres a mis un plugin VST3 ; ce qui en sort entre dans
// les effets de la piste.
//
// Un bloc est un tour. Pendant qu'il se rend, on amasse ce qui le concerne (ses notes, ce que valent ses boutons et les
// molettes, trame par trame) ; à sa fin le plugin le joue, et on l'entend au tour suivant. Tout y tombe donc à sa trame, et ce
// tour de retard se rattrape avec celui du plugin (Atelier::aligner), comme pour un effet.
//
// La piste ne le joue que tant qu'il est là (passe) : sinon ses voix reviennent (Tranche::suivre_le_synthe).
#pragma once

#include <array>
#include <cstdint>
#include <memory>

#include "noyau/boutons.h"
#include "noyau/modules.h"
#include "plugins/loge.h"

namespace atelier::voix {

class SynthePlugin final : public Instrument {
public:
    void preparer(const Contexte& ctx) override;
    void evenement(const Evenement& e) noexcept [[clang::nonblocking]] override;
    void rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] override;
    // Les notes qu'il tient : combien de voix il leur donne, lui seul le sait.
    int voix() const noexcept [[clang::nonblocking]] override { return nb_tenues_; }
    bool au_repos() const noexcept [[clang::nonblocking]] override { return jeu_.nombre == 0 && reste_ <= 0; }
    int retard() const noexcept [[clang::nonblocking]] override { return loge_->retard(); }
    // De sa dernière note, la force et la hauteur : de quoi mener ses boutons et ses effets.
    const double* const* sources() const noexcept [[clang::nonblocking]] override { return derniere_ >= 0 ? sources_.data() : nullptr; }
    const double* hauteur() const noexcept [[clang::nonblocking]] override { return derniere_ >= 0 ? hauteur_ : nullptr; }
    void repartir() noexcept [[clang::nonblocking]] override;
    // Il ne joue plus : tout ce qu'il tient se relâche. S'il revient, c'est la première chose que le plugin apprendra.
    void taire() noexcept [[clang::nonblocking]] override;

    // Pas de plugin, ou il est écarté.
    bool passe() const noexcept [[clang::nonblocking]] { return loge_->passe(); }
    void s_endormir() noexcept [[clang::nonblocking]] { loge_->s_endormir(); }
    // Au début de chaque tour où il joue. Ce qui est dans la loge a pu changer, ou repartir de rien, sans que la piste l'ait vu
    // partir (une carte qui tarde) : il ne tient alors plus aucune de nos notes.
    void suivre_la_loge() noexcept [[clang::nonblocking]];
    // Comme EffetPlugin::tenir.
    void tenir(const BoutonsTenus& p, const double (&avant)[PLACES]) noexcept [[clang::nonblocking]];

private:
    static constexpr int NOTES = 128;
    void relacher(int note, int trame) noexcept [[clang::nonblocking]];
    void suivre(int note) noexcept [[clang::nonblocking]];
    void passer_le_bloc() noexcept [[clang::nonblocking]];

    std::shared_ptr<plugins::Loge> loge_ = plugins::Loge::neuve();
    std::uint32_t vague_ = 0;
    Contexte debut_;                                    // le morceau, au début du bloc
    plugins::Jeu jeu_;
    plugins::Menes menes_;
    std::array<std::int32_t, NOTES> tenues_{};          // le numéro de celle qui tient cette hauteur ; 0 : aucune
    std::array<double, NOTES> forces_{};
    int nb_tenues_ = 0;
    std::int32_t numero_ = 0;                           // de la dernière note jouée
    int derniere_ = -1;                                 // sa hauteur ; −1 : rien n'a joué depuis qu'il dort
    int reste_ = 0;                                     // les trames avant de le croire éteint
    double velocite_[LOT_MAX] = {}, note_[LOT_MAX] = {}, hauteur_[LOT_MAX] = {};
    std::array<const double*, SOURCES> sources_{};
    double muet_[2][plugins::TRAMES] = {}, sortie_[2][plugins::TRAMES] = {};
};

}  // namespace atelier::voix
