// TakoTakt Atelier : mener les sources aux réglages (voir mener.h).
#include "voix/modulation/mener.h"

#include <algorithm>
#include <cmath>

#include "voix/modulation/fil.h"

namespace atelier::modulation {

namespace {

constexpr double GLISSE_S = 0.003;          // les réglages d'un fil rejoignent leur valeur : un tiers toutes les 1,2 ms
constexpr double RATTRAPAGE_S = 0.005;

// Un réglage du fil avance vers sa valeur ; rend celle d'avant.
double glisser(double& v, double vers, double part) noexcept [[clang::nonblocking]] {
    const double avant = v;
    if (v != vers) {
        v += (vers - v) * part;
        if (std::fabs(vers - v) < 1e-7) v = vers;
    }
    return avant;
}

// La source telle que le fil la prend, sur tout le lot. Les cas se séparent hors de la boucle.
template <CourbeFil C, SensFil S, bool DEUX_SIGNES>
void prendre_tout(const double* s, int n, double* c) noexcept [[clang::nonblocking]] {
    for (int i = 0; i < n; i++) c[i] = prendre(C, S, DEUX_SIGNES, s[i]);
}
template <CourbeFil C>
void prendre_sens(SensFil sens, bool deux_signes, const double* s, int n, double* c) noexcept [[clang::nonblocking]] {
    if (sens == SensFil::haut) {
        if (deux_signes) prendre_tout<C, SensFil::haut, true>(s, n, c);
        else prendre_tout<C, SensFil::haut, false>(s, n, c);
    } else {
        if (deux_signes) prendre_tout<C, SensFil::autour, true>(s, n, c);
        else prendre_tout<C, SensFil::autour, false>(s, n, c);
    }
}

bool constante(const double* v, int n) noexcept [[clang::nonblocking]] {
    for (int i = 1; i < n; i++)
        if (v[i] != v[0]) return false;
    return true;
}

}  // namespace

void EtatsFils::amorcer(const PlanGrille& plan, const double* const* reglages, double* menes) const noexcept [[clang::nonblocking]] {
    if (!neuve_) return;
    for (int k = 0; k < plan.nb_voix; k++) std::fill_n(menes + k * LOT_MAX, LOT_MAX, reglages[plan.voix[k].port][0]);
}

void EtatsFils::assainir() noexcept [[clang::nonblocking]] {
    for (EtatFil& e : etats_)
        if (!std::isfinite(e.gain + e.decalage + e.minimum + e.maximum + e.derniere + e.ecart + e.lisse.a + e.lisse.b + e.part)) e = EtatFil();
}

void Menes::ranger(const PlanGrille::Cible* cibles, int nombre, const double* const* base, int n) noexcept [[clang::nonblocking]] {
    double avant[PlanGrille::CIBLES_MAX * LOT_MAX];
    int ports[PlanGrille::CIBLES_MAX];
    const int nb_avant = nombre_;
    std::copy_n(valeurs_.data(), static_cast<std::size_t>(nb_avant) * LOT_MAX, avant);
    std::copy_n(ports_, nb_avant, ports);
    nombre_ = nombre;
    // Les deux listes vont dans l'ordre des ports : une seule passe.
    int a = 0;
    for (int k = 0; k < nombre; k++) {
        const int port = ports_[k] = cibles[k].port;
        while (a < nb_avant && ports[a] < port) a++;
        double* v = place(k);
        if (a < nb_avant && ports[a] == port) {
            std::copy_n(avant + a * LOT_MAX, LOT_MAX, v);
        } else {
            std::copy_n(base[port], n, v);
            std::fill(v + n, v + LOT_MAX, v[n - 1]);
        }
    }
}

void mener(const PlanGrille& plan, const PlanGrille::Cible& cible, const ReglagesFil* fils, const double* const* sources, const double* base,
           const Lot& lot, EtatsFils& etats, double* sortie) noexcept [[clang::nonblocking]] {
    const int n = lot.n;
    const double part = std::min(1.0, n / (GLISSE_S * lot.ctx->frequence)), par_trame = 1.0 / n;
    const bool base_fixe = constante(base, n);

    // Pour les bornes : où est « base » sur la course du réglage (de 0 à 1), calculé si un fil en a ; et ce
    // que vaut un fil à 100 % sur cette course. Une hauteur a pour course la sienne et son étendue.
    double place[LOT_MAX];
    bool place_prete = false;
    const double course = cible.loi == PlanGrille::Loi::ajoute ? cible.etendue / (cible.max - cible.min) : 1;
    auto placer = [&]() noexcept [[clang::nonblocking]] {
        for (int i = 0; i < n; i++) {
            if (i > 0 && base_fixe) place[i] = place[0];
            else if (cible.loi == PlanGrille::Loi::ajoute) place[i] = (base[i] - cible.min) / (cible.max - cible.min);
            else if (cible.loi == PlanGrille::Loi::multiplie) place[i] = std::log(base[i] / cible.min) / cible.etendue;
            else place[i] = reg::vers_norme(*cible.reglage, base[i]);
        }
        place_prete = true;
    };

    double somme[LOT_MAX] = {};
    for (int k = cible.premier; k < cible.premier + cible.nombre; k++) {
        const PlanGrille::Lien& lien = plan.liens[k];
        const ReglagesFil& fil = fils[lien.place];
        EtatFil& e = etats.etats_[lien.place];
        const std::uint8_t via = source_via(fil.via);
        const double* s = sources[lien.source];
        const double* v = via != reg::source::aucune ? sources[via] : nullptr;
        const bool absente = s == nullptr || (via != reg::source::aucune && v == nullptr);
        const double gain = 0.01 * fil.quantite, decalage = 0.01 * fil.decalage;
        const double minimum = 0.01 * std::min(fil.minimum, fil.maximum), maximum = 0.01 * std::max(fil.minimum, fil.maximum);

        const bool nouveau = e.note != etats.note_;
        if (nouveau) {
            if (absente) continue;          // elle n'a encore rien dit : le fil n'apporte rien
            // Le début d'une note : tout est à sa valeur. Un fil posé pendant la note, lui, monte de zéro.
            e = EtatFil();
            e.note = etats.note_;
            e.gain = etats.neuve_ ? gain : 0;
            e.decalage = decalage;
            e.minimum = minimum;
            e.maximum = maximum;
        }
        const double g0 = glisser(e.gain, gain, part), d0 = glisser(e.decalage, decalage, part);
        const double min0 = glisser(e.minimum, minimum, part), max0 = glisser(e.maximum, maximum, part);

        double c[LOT_MAX];
        if (absente) {
            std::fill_n(c, n, e.derniere);
        } else {
            const auto sens = static_cast<SensFil>(fil.sens);
            const bool deux_signes = bipolaire(lien.source);
            switch (static_cast<CourbeFil>(fil.courbe)) {
                case CourbeFil::expo: prendre_sens<CourbeFil::expo>(sens, deux_signes, s, n, c); break;
                case CourbeFil::log: prendre_sens<CourbeFil::log>(sens, deux_signes, s, n, c); break;
                default: prendre_sens<CourbeFil::droite>(sens, deux_signes, s, n, c); break;
            }
            if (g0 == e.gain && d0 == e.decalage) {
                for (int i = 0; i < n; i++) c[i] = e.gain * (c[i] + e.decalage);
            } else {
                for (int i = 0; i < n; i++) {
                    const double t = (i + 1) * par_trame;
                    c[i] = (g0 + (e.gain - g0) * t) * (c[i] + d0 + (e.decalage - d0) * t);
                }
            }
            if (v != nullptr)
                for (int i = 0; i < n; i++) c[i] *= v[i];
            // La voix reprend une autre note, ou la source revient : sa valeur a sauté, le fil la rejoint.
            if (!nouveau && (etats.reprise_ || e.absente)) {
                e.ecart = e.derniere - c[0];
                e.reste = static_cast<int>(RATTRAPAGE_S * lot.ctx->frequence);
            }
            if (e.reste > 0) {
                const double inverse = 1 / (RATTRAPAGE_S * lot.ctx->frequence);
                for (int i = 0; i < n && e.reste > 0; i++) c[i] += e.ecart * doux(e.reste-- * inverse);
            }
            e.derniere = c[n - 1];
        }
        e.absente = absente;

        if (nouveau) e.lisse.poser(c[0]);
        if (fil.lissage > 0) {
            if (fil.lissage != e.lissage_vu) {
                e.lissage_vu = fil.lissage;
                e.part = Lisseur::part(fil.lissage * 0.001 * lot.ctx->frequence);
            }
            for (int i = 0; i < n; i++) c[i] = e.lisse.passer(c[i], e.part);
        } else {
            e.lisse.poser(c[n - 1]);
        }

        // Les bornes : ce fil ne pousse pas le réglage au-delà. S'il y est déjà de lui-même, il y reste.
        if (e.minimum > 0 || e.maximum < 1 || min0 > 0 || max0 < 1) {
            if (!place_prete) placer();
            for (int i = 0; i < n; i++) {
                const double t = (i + 1) * par_trame;
                const double bas = min0 + (e.minimum - min0) * t - place[i], haut = max0 + (e.maximum - max0) * t - place[i];
                c[i] = std::clamp(c[i] * course, std::min(0.0, bas), std::max(0.0, haut)) / course;
            }
        }
        for (int i = 0; i < n; i++) somme[i] += c[i];
    }

    // Quand rien ne bouge dans le lot, une seule exponentielle suffit.
    const int calculs = cible.loi != PlanGrille::Loi::ajoute && base_fixe && constante(somme, n) ? 1 : n;
    switch (cible.loi) {
        case PlanGrille::Loi::ajoute:
            for (int i = 0; i < n; i++) sortie[i] = std::clamp(base[i] + somme[i] * cible.etendue, cible.plancher, cible.plafond);
            break;
        case PlanGrille::Loi::multiplie:
            for (int i = 0; i < calculs; i++) sortie[i] = std::clamp(base[i] * std::exp(somme[i] * cible.etendue), cible.plancher, cible.plafond);
            break;
        case PlanGrille::Loi::jauge: {
            const double ici = base_fixe ? reg::vers_norme(*cible.reglage, base[0]) : 0;
            for (int i = 0; i < calculs; i++) {
                const double de = base_fixe ? ici : reg::vers_norme(*cible.reglage, base[i]);
                sortie[i] = reg::de_norme(*cible.reglage, std::clamp(de + somme[i], 0.0, 1.0));
            }
            break;
        }
    }
    std::fill(sortie + calculs, sortie + LOT_MAX, sortie[calculs - 1]);
}

}  // namespace atelier::modulation
