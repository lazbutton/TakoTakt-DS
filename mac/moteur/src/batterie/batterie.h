// TakoTakt Atelier : la batterie, l'instrument de la piste 4. Huit fûts, chacun un son de la DS rejoué tel
// quel, un sample (echantillon.h) ou un son en couches (coup.h) ; ses huit molettes (huit.h) ; et Rumble, la queue du Kick (grondement.h).
#pragma once

#include <cstdint>
#include <memory>

#include "batterie/coup.h"
#include "batterie/grondement.h"
#include "noyau/modules.h"

namespace atelier::batterie {

// Le fût de la DS dont celui-ci prend les modèles : un fût ouvert, ceux du charley ; un tom, ceux du kick.
constexpr int famille_de(int fut) noexcept [[clang::nonblocking]] {
    constexpr int F[FUTS] = {0, 1, 2, 2, 1, 0, 1, 2};
    return F[fut];
}

class Batterie : public Instrument {
public:
    Batterie();
    void preparer(const Contexte& ctx) override;
    void evenement(const Evenement& e) noexcept [[clang::nonblocking]] override;
    void rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] override;
    int voix() const noexcept [[clang::nonblocking]] override;
    bool au_repos() const noexcept [[clang::nonblocking]] override;
    int retard() const noexcept [[clang::nonblocking]] override { return retard_; }
    const double* fut(int f) const noexcept [[clang::nonblocking]] override { return f >= 0 && f < FUTS ? seul_[f] : nullptr; }
    void repartir() noexcept [[clang::nonblocking]] override;
    const double* const* sources() const noexcept [[clang::nonblocking]] override { return sources_; }
    void reglages(const double* const* table) noexcept [[clang::nonblocking]] override { table_ = table; }
    void echantillon(int fut, const Echantillon* e) noexcept [[clang::nonblocking]] override {
        if (fut >= 0 && fut < FUTS) echantillons_[fut] = e;
    }
    bool lit_echantillon(const Echantillon* e) const noexcept [[clang::nonblocking]] override;
    void lacher_echantillon(const Echantillon* e) noexcept [[clang::nonblocking]] override;

private:
    static constexpr int ATTENTES_MAX = 64, COUPS = 4, TAMPONS = 3;
    struct Attente {
        std::uint32_t quand = 0;
        int fut = 0;
        double velocite = 0;
        bool arret = false;
    };
    // Le son de la DS d'un fût : trois places, pour qu'un réglage change pendant qu'une frappe finit.
    struct SonsDs {
        std::unique_ptr<TamponDs[]> places;
        int prete = -1, en_calcul = -1;
        CalculDs calcul;
    };
    double reglage(int f, Cle k) const noexcept [[clang::nonblocking]] { return table_[port_[k] + p_futs_ + f * par_fut_][0]; }
    bool tel_quel(int f) const noexcept [[clang::nonblocking]];
    SonDs son_voulu(int f) const noexcept [[clang::nonblocking]];
    bool a_calculer(int f) const noexcept [[clang::nonblocking]];
    void calculer(int f, int trames) noexcept [[clang::nonblocking]];
    const TamponDs* son_ds(int f) noexcept [[clang::nonblocking]];
    void frapper(const Lot& lot, const Attente& a) noexcept [[clang::nonblocking]];
    void vue_du_fut(const Lot& lot, int f, const double** v) const noexcept [[clang::nonblocking]];

    Grondement::Reglages reglages_du_grondement(const double* const* r) const noexcept [[clang::nonblocking]] {
        return {r[p_grondement_[0]], r[p_grondement_[1]], r[p_grondement_[2]], r[p_grondement_[3]]};
    }

    int p_futs_, par_fut_, port_[CLES];
    int p_grondement_[4];                       // quantite, coupure, duree, creux
    const double* const* table_ = nullptr;
    int retard_ = 0;
    std::unique_ptr<Coup[]> coups_;             // COUPS par fût
    SonsDs ds_[FUTS];
    Grondement grondement_;
    const Echantillon* echantillons_[FUTS] = {};    // le sample de chaque fût ; ils sont à la tranche
    std::uint64_t compte_[FUTS] = {};
    double seul_[FUTS][LOT_MAX] = {};
    Attente attentes_[ATTENTES_MAX];
    int nb_attentes_ = 0;
    double derniere_[3][LOT_MAX] = {};          // la vélocité, la note, le hasard de la dernière frappe
    const double* sources_[SOURCES] = {};
};

}  // namespace atelier::batterie
