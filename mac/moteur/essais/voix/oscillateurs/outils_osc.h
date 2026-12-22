// TakoTakt Atelier : le module des oscillateurs mesuré SEUL. Ni filtre, ni enveloppe, ni ampli : rien de
// ce que S11 et S12 écrivent en même temps n'entre dans ces mesures. Le module vient de la fabrique (le
// vrai, au rang VRAI), reçoit ses réglages comme une voix les lui donne (une valeur par trame, dans leur
// unité), écrit à la fréquence haute, et son son revient à la fréquence de la carte par le filtre de
// retour de l'ossature (noyau/surech.h), le même que celui des voix.
#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <functional>
#include <memory>
#include <numbers>
#include <string>
#include <vector>

#include "mesures/banc.h"
#include "noyau/modules.h"
#include "noyau/ports.h"
#include "noyau/surech.h"

namespace atelier::essais_osc {

// Les choix du registre, par leur rang : osc.onde, osc.torsion, melange.mode.
inline constexpr int SCIE = 0, CARRE = 1, TRIANGLE = 2, SINUS = 3, BRUIT = 4, TABLE = 5;
inline constexpr int NON = 0, COURBURE = 1, PLI = 2, SYNCHRO = 3, MIROIR = 4, LARGEUR = 5;
inline constexpr int MIX = 0, SYNC = 1, FM = 2, ANNEAU = 3;

// La fréquence d'une note (69 = 440 Hz ; 60 = C3, comme la DS).
inline double hz_de(double note) { return 440.0 * std::exp2((note - 69) / 12); }

class Seul {
public:
    // « lot » : les trames données au module à chaque appel (de 1 à LOT_MAX).
    explicit Seul(double frequence = 48000, int lot = LOT_MAX) : lot_(lot), descente_(frequence, facteur_pour(frequence), LOT_MAX) {
        ctx_.regler(frequence);
        ctx_.graine = 1;
        const auto n = static_cast<std::size_t>(ports::nb_piste());
        valeurs_.assign(n, 0.0);
        colonnes_.assign(n, {});
        r_.assign(n, nullptr);
        for (std::size_t p = 0; p < n; p++) {
            const reg::Reglage* reglage = ports::reglage_de(static_cast<int>(p), 0);
            valeurs_[p] = reglage != nullptr ? reglage->defaut : 0.0;
            r_[p] = colonnes_[p].data();
        }
        module_ = fabrique::oscillateur();
        module_->preparer(ctx_);
    }

    // Un réglage, dans son unité : il vaut dès la trame suivante (rien ne le lisse ici).
    void regler(const std::string& id, double valeur) { valeurs_[port(id)] = valeur; }
    // La hauteur jouée, en demi-tons (ce que la voix donne : la note, le glissé, la molette).
    void hauteur(double demi_tons) { hauteur_ = demi_tons; }
    void note(double demi_tons, std::uint64_t graine = 1, bool liee = false, bool reprise = false) {
        hauteur_ = demi_tons;
        DebutNote n;
        n.note = static_cast<int>(std::lround(demi_tons));
        n.graine = graine;
        n.liee = liee;
        n.reprise = reprise;
        module_->attaquer(n);
        if (!liee && !reprise) descente_.vider();
    }

    // Rend « secondes » de son à la fréquence de la carte. « geste » est appelé avant chaque trame, avec
    // le temps écoulé depuis le début de ce rendu : pour faire bouger un réglage ou la hauteur.
    banc::Son rendre(double secondes, const std::function<void(double)>& geste = {}) {
        const auto trames = static_cast<std::size_t>(std::llround(secondes * ctx_.frequence));
        banc::Son son;
        son.frequence = ctx_.frequence;
        son.g.assign(trames, 0.0);
        son.d.assign(trames, 0.0);
        haut_g_.clear();
        const SansDenormaux sans;
        for (std::size_t fait = 0; fait < trames;) {
            const int n = static_cast<int>(std::min<std::size_t>(static_cast<std::size_t>(lot_), trames - fait));
            for (int i = 0; i < n; i++) {
                if (geste) geste(static_cast<double>(fait + static_cast<std::size_t>(i)) / ctx_.frequence);
                for (std::size_t p = 0; p < valeurs_.size(); p++) colonnes_[p][static_cast<std::size_t>(i)] = valeurs_[p];
                hauteurs_[static_cast<std::size_t>(i)] = hauteur_;
            }
            Lot lot;
            lot.ctx = &ctx_;
            lot.n = n;
            lot.nh = n * ctx_.facteur;
            lot.r = r_.data();
            lot.hauteur = hauteurs_.data();
            lot.velocite = 1;
            lot.note = static_cast<int>(std::lround(hauteur_));
            module_->rendre(lot, g_.data(), d_.data());
            if (garder_haut_) haut_g_.insert(haut_g_.end(), g_.begin(), g_.begin() + lot.nh);
            descente_.passer(g_.data(), d_.data(), n, son.g.data() + fait, son.d.data() + fait);
            ctx_.trame += static_cast<std::uint64_t>(n);
            fait += static_cast<std::size_t>(n);
        }
        return son;
    }
    // Le temps de calcul du module seul (sans le filtre de retour) pour « secondes » de son, ses réglages
    // tenus : en secondes de processeur.
    double calculer(double secondes) {
        for (std::size_t p = 0; p < valeurs_.size(); p++) colonnes_[p].fill(valeurs_[p]);
        hauteurs_.fill(hauteur_);
        Lot lot;
        lot.ctx = &ctx_;
        lot.n = LOT_MAX;
        lot.nh = LOT_MAX * ctx_.facteur;
        lot.r = r_.data();
        lot.hauteur = hauteurs_.data();
        lot.velocite = 1;
        const long lots = std::lround(secondes * ctx_.frequence / LOT_MAX);
        const SansDenormaux sans;
        double somme = 0;
        const double temps = banc::calcul_s([&] {
            for (long k = 0; k < lots; k++) {
                module_->rendre(lot, g_.data(), d_.data());
                somme += g_[0];
            }
        });
        garde_ = somme;
        return temps;
    }

    // Garder aussi le côté gauche tel que le module l'écrit, à la fréquence haute (haut()).
    void garder_haut(bool oui) { garder_haut_ = oui; }
    const banc::Signal& haut() const { return haut_g_; }
    double frequence() const { return ctx_.frequence; }
    double frequence_haute() const { return ctx_.frequence_haute; }
    // Le retard du filtre de retour, en trames de la carte.
    int retard() const { return descente_.retard(); }

private:
    static std::size_t port(const std::string& id) {
        const reg::Reglage* r = reg::trouver(id);
        const int p = r != nullptr ? ports::piste(r->code) : -1;
        if (p < 0) {
            std::fprintf(stderr, "outils_osc : pas de réglage « %s »\n", id.c_str());
            std::abort();
        }
        return static_cast<std::size_t>(p);
    }

    int lot_;
    Contexte ctx_;
    Descente descente_;
    std::unique_ptr<Oscillateur> module_;
    std::vector<double> valeurs_;
    std::vector<std::array<double, LOT_MAX>> colonnes_;
    std::vector<const double*> r_;
    std::array<double, LOT_MAX> hauteurs_{};
    std::array<double, HAUT_MAX> g_{}, d_{};
    double hauteur_ = 60;
    bool garder_haut_ = false;
    double garde_ = 0;      // pour que le calcul mesuré ne soit pas jeté
    banc::Signal haut_g_;
};

// Le plus grand saut, d'un échantillon au suivant, d'un sinus d'amplitude 1 à cette fréquence.
inline constexpr double PI = std::numbers::pi;
inline double pas_d_un_sinus(double hz, double frequence) { return 2 * PI * hz / frequence; }

// Un son tenu, sans son début : « secondes » après un quart de seconde (le filtre de retour est passé).
inline banc::Son tenu(Seul& s, double secondes) {
    s.rendre(0.25);
    return s.rendre(secondes);
}

// Le niveau de l'harmonique « rang » d'un son de fondamentale f0, en dB.
inline double harmonique_db(const banc::Signal& s, double frequence, double f0, int rang) { return banc::raie_db(s, frequence, f0 * rang); }

}  // namespace atelier::essais_osc
