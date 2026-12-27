// TakoTakt Atelier : huit fûts tout simples, l'exemple de batterie de l'ossature. S13 écrit la vraie
// dans batterie/ et s'inscrit au rang VRAI.
//
// Chaque fût est le « corps » seul : un sinus dont la hauteur chute. Il ne lit que fut.note,
// fut_corps.accord, chute, vitesse, declin et niveau, fut_couleur.volume et pano.
//
// Ce qu'il montre d'un instrument :
//   - evenement() ne fait que noter la frappe : elle part au lot dont le début est son instant ;
//   - les réglages d'un fût sont à lot.r[ports::futs(f) + ports::fut(reg::id::…)] ;
//   - le calcul se fait à la fréquence haute et revient par une Descente, comme les voix ;
//   - fut() rend le son de chaque fût, pour le suiveur et la pompe des autres pistes.
#include <algorithm>
#include <cmath>
#include <numbers>
#include <vector>

#include "noyau/modules.h"
#include "noyau/ports.h"
#include "noyau/surech.h"

namespace atelier::batterie {

namespace {

class Futs : public Instrument {
public:
    Futs()
        : p_futs_(ports::futs(0)),
          par_fut_(ports::nb_fut()),
          p_note_(ports::fut(reg::id::fut_note)),
          p_accord_(ports::fut(reg::id::fut_corps_accord)),
          p_chute_(ports::fut(reg::id::fut_corps_chute)),
          p_vitesse_(ports::fut(reg::id::fut_corps_vitesse)),
          p_declin_(ports::fut(reg::id::fut_corps_declin)),
          p_niveau_(ports::fut(reg::id::fut_corps_niveau)),
          p_volume_(ports::fut(reg::id::fut_couleur_volume)),
          p_pano_(ports::fut(reg::id::fut_couleur_pano)) {}

    void preparer(const Contexte& ctx) override {
        descente_ = std::make_unique<Descente>(ctx.frequence, ctx.facteur, LOT_MAX);
        g_.assign(HAUT_MAX, 0.0);
        d_.assign(HAUT_MAX, 0.0);
        for (Fut& f : futs_) f = {};
        nb_frappes_ = 0;
        queue_ = 0;
        std::fill(std::begin(notes_), std::end(notes_), -1);
    }

    void evenement(const Evenement& e) noexcept [[clang::nonblocking]] override {
        int fut = -1;
        if (e.sorte == Sorte::Frappe) {
            fut = e.rang;
        } else if (e.sorte == Sorte::NoteJouee) {
            // Une note du clavier frappe le fût qui porte cette note (fut.note, lue au dernier lot).
            for (int f = 0; f < FUTS; f++)
                if (notes_[f] == e.note) fut = f;
        }
        if (fut < 0 || fut >= FUTS || nb_frappes_ >= FRAPPES_MAX) return;
        frappes_[nb_frappes_++] = {e.quand, fut, std::clamp(e.valeur / 127.0, 0.0, 1.0)};
    }

    void rendre(const Lot& lot, const SortieInstrument& sortie) noexcept [[clang::nonblocking]] override {
        int faites = 0;
        while (faites < nb_frappes_ && frappes_[faites].quand <= static_cast<std::uint32_t>(lot.debut)) {
            const Frappe& f = frappes_[faites++];
            futs_[f.fut] = {true, 0, 0, f.velocite, 0};
        }
        if (faites > 0) {
            std::copy(frappes_ + faites, frappes_ + nb_frappes_, frappes_);
            nb_frappes_ -= faites;
        }
        std::fill_n(g_.data(), lot.nh, 0.0);
        std::fill_n(d_.data(), lot.nh, 0.0);
        const int facteur = lot.ctx->facteur;
        const double par_ms = lot.ctx->frequence * 0.001;
        bool son = false;
        for (int f = 0; f < FUTS; f++) {
            const double* const* r = lot.r + p_futs_ + f * par_fut_;
            notes_[f] = static_cast<int>(r[p_note_][0]);
            Fut& fut = futs_[f];
            std::fill_n(seul_[f], lot.n, 0.0);
            if (!fut.sonne) continue;
            son = true;
            for (int i = 0; i < lot.n; i++) {
                // La hauteur part de « chute » demi-tons au-dessus de l'accord et y revient ; le volume décline.
                const double chute = r[p_chute_][i] * std::exp(-fut.temps / std::max(1.0, r[p_vitesse_][i] * par_ms));
                const double pas = r[p_accord_][i] * std::exp2(chute / 12) / lot.ctx->frequence_haute;
                const double niveau = fut.velocite * 0.01 * r[p_niveau_][i] * 0.01 * r[p_volume_][i] *
                                      std::exp(-fut.temps / std::max(1.0, r[p_declin_][i] * par_ms));
                const double p = 0.01 * r[p_pano_][i];
                const double d_niveau = (niveau - fut.niveau) * lot.ctx->inv_facteur;
                for (int j = i * facteur; j < (i + 1) * facteur; j++) {
                    fut.niveau += d_niveau;
                    fut.phase += pas;
                    if (fut.phase >= 1) fut.phase -= 1;
                    const double s = fut.niveau * std::sin(2 * std::numbers::pi * fut.phase);
                    g_[static_cast<std::size_t>(j)] += s * (p > 0 ? 1 - p : 1);
                    d_[static_cast<std::size_t>(j)] += s * (p < 0 ? 1 + p : 1);
                    seul_[f][i] = s;
                }
                fut.niveau = niveau;
                fut.temps += 1;
                if (niveau < 1e-5 && fut.temps > par_ms) fut.sonne = false;
            }
        }
        if (son) queue_ = descente_->queue() + LOT_MAX;     // toute sa queue : rien n'y reste pour la frappe suivante
        else if (queue_ > 0) queue_ -= lot.n;
        descente_->passer(g_.data(), d_.data(), lot.n, sortie.gauche, sortie.droite);
    }

    int voix() const noexcept [[clang::nonblocking]] override {
        int n = 0;
        for (const Fut& f : futs_) n += f.sonne ? 1 : 0;
        return n;
    }
    bool au_repos() const noexcept [[clang::nonblocking]] override { return nb_frappes_ == 0 && queue_ <= 0 && voix() == 0; }
    int retard() const noexcept [[clang::nonblocking]] override { return descente_ ? descente_->retard() : 0; }
    const double* fut(int f) const noexcept [[clang::nonblocking]] override { return f >= 0 && f < FUTS ? seul_[f] : nullptr; }

private:
    struct Fut {
        bool sonne = false;
        double phase = 0, temps = 0, velocite = 0, niveau = 0;
    };
    struct Frappe {
        std::uint32_t quand = 0;
        int fut = 0;
        double velocite = 0;
    };
    static constexpr int FRAPPES_MAX = 64;

    int p_futs_, par_fut_, p_note_, p_accord_, p_chute_, p_vitesse_, p_declin_, p_niveau_, p_volume_, p_pano_;
    std::unique_ptr<Descente> descente_;
    std::vector<double> g_, d_;
    Fut futs_[FUTS];
    double seul_[FUTS][LOT_MAX] = {};
    int notes_[FUTS] = {};
    Frappe frappes_[FRAPPES_MAX];
    int nb_frappes_ = 0;
    int queue_ = 0;
};

const fabrique::Inscription inscription(fabrique::EXEMPLE, +[]() -> std::unique_ptr<Instrument> { return std::make_unique<Futs>(); });

}  // namespace

}  // namespace atelier::batterie
