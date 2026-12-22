// TakoTakt Atelier : de quoi mesurer une source de modulation seule, sans oscillateur ni filtre : ses
// réglages, une horloge, un lot après l'autre. Et une voix dont le son ne dépend que de ce qu'on mesure.
#pragma once

#include <algorithm>
#include <cmath>
#include <memory>
#include <string>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/modules.h"
#include "noyau/ports.h"

namespace atelier::banc {

// Les réglages d'une piste à leurs valeurs par défaut, comme une table de tranche qui ne glisserait pas.
class Reglages {
public:
    Reglages() : valeurs_(static_cast<std::size_t>(ports::nb_piste()) * LOT_MAX), vue_(static_cast<std::size_t>(ports::nb_piste())) {
        for (int p = 0; p < ports::nb_piste(); p++) {
            const reg::Reglage* r = ports::reglage_de(p, 0);
            vue_[static_cast<std::size_t>(p)] = &valeurs_[static_cast<std::size_t>(p) * LOT_MAX];
            poser(p, r != nullptr ? r->defaut : 0);
        }
    }
    void poser(int port, double v) { std::fill_n(&valeurs_[static_cast<std::size_t>(port) * LOT_MAX], LOT_MAX, v); }
    void regler(const std::string& id, double v) {
        const reg::Reglage* r = reg::trouver(std::string_view(id));
        const int port = r != nullptr ? ports::piste(r->code) : -1;
        if (port < 0) essais::echec(__FILE__, __LINE__, "pas de réglage « " + id + " » dans une piste");
        else poser(port, v);
    }
    const double* const* vue() const { return vue_.data(); }

private:
    std::vector<double> valeurs_;
    std::vector<const double*> vue_;
};

// Une source, telle que la fabrique la donne, et l'heure qui tourne.
class SourceSeule {
public:
    explicit SourceSeule(std::uint8_t numero, double frequence = 48000) : source_(fabrique::source(numero)) {
        ctx.regler(frequence);
        ctx.graine = 1;
        for (auto& b : bus) std::fill_n(b, LOT_MAX, 0.0);
        for (int k = 0; k < SOURCES; k++) bus_vu_[k] = bus[k];
        source_->preparer(ctx);
    }
    void regler(const std::string& id, double v) { reglages.regler(id, v); }
    void attaquer(bool reprise = false, bool liee = false, std::uint64_t graine = 7) {
        DebutNote n;
        n.reprise = reprise;
        n.liee = liee;
        n.graine = graine;
        source_->attaquer(n);
    }
    void relacher() { source_->relacher(); }
    bool finie() const { return source_->finie(); }

    // Un lot de n trames.
    void lot(int n, double* sortie) {
        Lot l;
        // La place dans le morceau vient du nombre de trames lues, comme au séquenceur : pas d'une somme.
        ctx.noires = depart_noires + static_cast<double>(lues) * (ctx.tempo / (60 * ctx.frequence));
        l.ctx = &ctx;
        l.debut = static_cast<int>(ctx.trame % TOUR);
        l.n = n;
        l.nh = n * ctx.facteur;
        l.r = reglages.vue();
        l.ecoutes = &ecoutes;
        l.bus = bus_vu_;
        l.dessins = dessins;
        source_->rendre(l, sortie);
        ctx.trame += static_cast<std::uint64_t>(n);
        if (ctx.lecture) lues += static_cast<std::uint64_t>(n);
    }
    Signal rendre(double secondes) { return trames(static_cast<std::size_t>(std::llround(secondes * ctx.frequence))); }
    Signal trames(std::size_t n) {
        Signal s(n);
        for (std::size_t i = 0; i < n;) {
            const int k = static_cast<int>(std::min<std::size_t>({n - i, LOT_MAX, static_cast<std::size_t>(TOUR) - static_cast<std::size_t>(ctx.trame % TOUR)}));
            lot(k, &s[i]);
            i += static_cast<std::size_t>(k);
        }
        return s;
    }

    Contexte ctx;
    Reglages reglages;
    Ecoutes ecoutes;
    const Dessin* dessins[DESSINS] = {};
    double bus[SOURCES][LOT_MAX];
    double depart_noires = 0;
    std::uint64_t lues = 0;

private:
    std::unique_ptr<SourceModulation> source_;
    const double* bus_vu_[SOURCES];
};

// Quand une suite passe cette valeur pour la première fois, en trames depuis son début, entre deux
// trames ; sa valeur s[i] est celle de l'instant i + 1. « avant » : sa valeur à l'instant 0.
inline double passage(const Signal& s, double v, double avant) {
    for (std::size_t i = 0; i < s.size(); i++) {
        const double de = i == 0 ? avant : s[i - 1];
        if ((de < v && s[i] >= v) || (de > v && s[i] <= v)) return static_cast<double>(i) + (v - de) / (s[i] - de);
    }
    return -1;
}

inline double plus_grand_pas(const Signal& s, double avant) {
    double pire = 0;
    for (double v : s) {
        pire = std::max(pire, std::fabs(v - avant));
        avant = v;
    }
    return pire;
}

// Un sinus pur, une voix, rien d'autre : quels que soient les oscillateurs et les filtres du moteur.
inline void voix_nue(Etabli& e, int piste) {
    e.regler(piste, "osc1.onde", 3);
    e.regler(piste, "osc1.phase", 1);
    e.regler(piste, "osc1.torsion", 0);
    e.regler(piste, "osc1.unisson", 1);
    e.regler(piste, "melange.osc1", 100);
    e.regler(piste, "melange.osc2", 0);
    e.regler(piste, "melange.osc3", 0);
    e.regler(piste, "melange.sub", 0);
    e.regler(piste, "melange.bruit", 0);
    e.regler(piste, "melange.mode", 0);
    e.regler(piste, "filtre1.actif", 0);
    e.regler(piste, "filtre2.actif", 0);
    e.regler(piste, "filtre1.coupure", 20000);
    e.regler(piste, "filtre1.reso", 0);
    e.regler(piste, "filtre1.saturation", 0);
    e.regler(piste, "env_ampli.attaque", 1);
    e.regler(piste, "env_ampli.maintien", 100);
}

// La plus forte raie hors d'une bande autour de f0, par rapport à celle de f0.
inline double raie_etrangere_db(const Signal& s, double frequence, double f0, double bande, double* ou = nullptr) {
    const Spectre sp = spectre(s, frequence);
    return std::max(sp.pic(20, f0 - bande), sp.pic(f0 + bande, 20000, ou)) - sp.pic(f0 - bande, f0 + bande);
}

}  // namespace atelier::banc
