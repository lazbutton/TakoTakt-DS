// TakoTakt Atelier : l'effet « plugin ». Il amasse les lots en blocs d'un tour, les passe à la loge (plugins/loge.h) où le
// fil des ordres a mis un plugin VST3, et rend ce qui en sort, un bloc plus tard. Avec le son vont les huit places : ce que
// vaut chaque bouton tenu, trame par trame, mené par ses fils et ses verrous (noyau/boutons.h).
//
// Son emplacement (chaine.h) le connaît par son nom, seul parmi les effets : le plugin d'une loge arrive, s'en va ou change
// de retard alors que l'effet, lui, ne bouge pas.
#pragma once

#include <cstdint>
#include <memory>

#include "noyau/modules.h"
#include "noyau/boutons.h"
#include "plugins/loge.h"

namespace atelier::effets {

class EffetPlugin final : public Effet {
public:
    void preparer(const Contexte& ctx) override;
    void vider() noexcept [[clang::nonblocking]] override;
    void traiter(const Lot& lot, double* gauche, double* droite) noexcept [[clang::nonblocking]] override;
    // Il change dès que le plugin change : l'emplacement le relit à chaque lot.
    int retard() const noexcept [[clang::nonblocking]] override { return loge_->retard(); }
    double silence_s() const noexcept [[clang::nonblocking]] override { return loge_->silence_s(); }

    // Pas de plugin, ou il est écarté : le son d'entrée passe.
    bool passe() const noexcept [[clang::nonblocking]] { return loge_->passe(); }
    void s_endormir() noexcept [[clang::nonblocking]] { loge_->s_endormir(); }
    // Vrai une fois quand ce qui est dans la loge est reparti de rien.
    bool a_change() noexcept [[clang::nonblocking]] {
        const std::uint32_t avant = vague_;
        vague_ = loge_->vague();
        // Un bouton lâché l'était pour celui d'avant : le même numéro serait ici un autre bouton.
        if (vague_ != avant) menes_.laches = {};
        return vague_ != avant;
    }
    // Ce que tiennent les places à partir du prochain lot. « avant » : ce que valaient leurs réglages, sans rien qui les mène.
    // Un bouton lâché y reste.
    void tenir(const BoutonsTenus& p, const double (&avant)[PLACES]) noexcept [[clang::nonblocking]];

private:
    std::shared_ptr<plugins::Loge> loge_ = plugins::Loge::neuve();
    std::uint32_t vague_ = 0;
    int place_ = 0;                                 // la trame du bloc où l'on en est
    Contexte debut_;                                // le morceau, au début du bloc
    double entree_[2][plugins::TRAMES] = {}, sortie_[2][plugins::TRAMES] = {};
    plugins::Menes menes_;
};

}  // namespace atelier::effets
