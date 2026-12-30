// TakoTakt Atelier : les modèles des fûts (voir modeles.h).
#include "batterie/modeles.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <map>
#include <memory>
#include <mutex>
#include <numbers>

#include "batterie/batterie.h"
#include "batterie/huit.h"
#include "ds/console.h"

#include <fabrique.h>       // source/coeur : les recettes des sons de la DS

namespace atelier::batterie {

namespace {

namespace id = reg::id;
constexpr double PI = std::numbers::pi;
// La DS calcule à 32 768 Hz et sort à 32 728,5 : tout y est deux cents plus bas, et un millième plus long.
constexpr double PLUS_BAS = ds::FREQUENCE_DS / FREQ_CALCUL_DS;
constexpr double SOIXANTE_TAU = 6.907755278982137;       // 60 dB, en constantes de temps

enum { CLIC_, BOIS_, METAL_, SOUFFLE_ };
enum { BLANC, ROSE, METAL };
enum { BAS, BANDE, HAUT, COUPE };
enum { LAMPE, TAPE, DIODE, DURE };

double demi_tons(double rapport) { return 12 * std::log2(rapport); }

// Un filtre d'un pôle de la DS : la fréquence où il coupe pour de bon (il est calculé court), et son gain.
struct Pole {
    double hz, gain;
};
Pole pole_haut(double fc) {
    const double a = 1 / (1 + 2 * PI * fc / FREQ_CALCUL_DS);
    return {ds::FREQUENCE_DS / PI * std::atan((1 - a) / (1 + a)), 2 * a / (1 + a)};
}
Pole pole_bas(double fc) {
    const double b = 1 - std::exp(-2 * PI * fc / FREQ_CALCUL_DS), c = 1 - b * b / (2 * (1 - b));
    return {(c > -1 ? std::acos(c) : PI) / (2 * PI) * ds::FREQUENCE_DS, 1};
}

class Liste {
public:
    void poser(std::uint16_t quoi, double v) {
        v = reg::borner(*reg::trouver(quoi), v);
        for (Valeur& x : v_)
            if (x.id == quoi) {
                x.valeur = v;
                return;
            }
        v_.push_back({quoi, v});
    }
    double lire(std::uint16_t quoi) const {
        for (const Valeur& x : v_)
            if (x.id == quoi) return x.valeur;
        return reg::trouver(quoi)->defaut;
    }
    // Le bruit entre deux pôles : un passe-bande de même centre et de même largeur. Rend son gain au centre.
    double bande(double bas, double haut) {
        const Pole h = pole_haut(bas), b = pole_bas(haut);
        poser(id::fut_bruit_filtre, BANDE);
        poser(id::fut_bruit_coupure, std::sqrt(h.hz * b.hz));
        poser(id::fut_bruit_reso, reso_de(std::sqrt(h.hz * b.hz) / (h.hz + b.hz)));
        return h.gain * b.hz / (h.hz + b.hz);
    }
    // Tous ceux qui ne sont pas à leur valeur par défaut, dans l'ordre du registre.
    Valeurs ecarts() const {
        Valeurs r;
        for (const Valeur& x : v_)
            if (x.valeur != reg::trouver(x.id)->defaut) r.push_back(x);
        std::sort(r.begin(), r.end(), [](const Valeur& a, const Valeur& b) { return a.id < b.id; });
        return r;
    }

private:
    Valeurs v_;
};

double energie(const SonSeul& s) {
    double e = 0;
    for (std::size_t i = 0; i < s.g.size(); i++) e += 0.5 * (s.g[i] * s.g[i] + s.d[i] * s.d[i]);
    return e;
}
double crete(const SonSeul& s) {
    double c = 0;
    for (std::size_t i = 0; i < s.g.size(); i++) c = std::max({c, std::fabs(s.g[i]), std::fabs(s.d[i])});
    return c;
}

}  // namespace

ReglagesDs reglages_ds_neufs(int fut) {
    switch (fut) {
        case 0: return {50, 70, 64, 110};
        case 1: return {64, 64, 80, 95};
        case 2: return {64, 40, 40, 80};
        case 3: return {64, 100, 40, 80};           // l'ouvert : le charley, long
        default: return {};
    }
}

SonSeul rendre_seul(int fut, const Valeurs& reglages, double secondes, double velocite, double frequence, const Echantillon* echantillon) {
    Contexte ctx;
    ctx.regler(frequence);
    ctx.graine = 1;
    auto coup = std::make_unique<Coup>();
    // Les filtres à 48 kHz se conçoivent une fois : un modèle demande plusieurs rendus.
    static const std::vector<DemiBande> A_48 = concevoir_cascade(48000, facteur_pour(48000));
    coup->preparer(ctx, frequence == 48000 ? A_48 : concevoir_cascade(ctx.frequence, ctx.facteur));
    std::vector<double> place(static_cast<std::size_t>(CLES * LOT_MAX));
    const double* v[CLES];
    for (int k = 0; k < CLES; k++) {
        double x = reg::trouver(CODES[k])->defaut;
        for (const Valeur& r : reglages)
            if (r.id == CODES[k]) x = r.valeur;
        std::fill_n(&place[static_cast<std::size_t>(k * LOT_MAX)], LOT_MAX, x);
        v[k] = &place[static_cast<std::size_t>(k * LOT_MAX)];
    }
    std::unique_ptr<TamponDs> ds;
    if (est_de_la_ds(v[K_fut_modele][0]) && v[K_fut_couches][0] < 0.5 && v[K_fut_echantillon_actif][0] < 0.5) {
        ds = std::make_unique<TamponDs>();
        CalculDs c;
        c.commencer({famille_de(fut), son_ds_de(famille_de(fut), static_cast<int>(v[K_fut_modele][0])), static_cast<int>(v[K_fut_ds_accord][0]), static_cast<int>(v[K_fut_ds_declin][0]),
                     static_cast<int>(v[K_fut_ds_timbre][0])}, ds->debut());
        c.avancer(2 * SON_DS_MAX);
        ds->finir(c.longueur());
    }
    // Les huit molettes du fût, comme dans le moteur : sur un son en couches seulement.
    Huit huit;
    const double* const* mene = ds != nullptr ? v : huit.mener(v, LOT_MAX);
    coup->frapper({fut, velocite, ds.get(), static_cast<int>(v[K_fut_ds_volume][0]), graine_de(1, static_cast<std::uint64_t>(fut), 1), echantillon}, mene);
    // Le retard du calcul est ôté : le son commence à la première trame.
    const auto n = static_cast<std::size_t>(secondes * frequence), saute = static_cast<std::size_t>(coup->retard());
    SonSeul s{std::vector<double>(n + saute + LOT_MAX, 0.0), std::vector<double>(n + saute + LOT_MAX, 0.0)};
    double seul[LOT_MAX];
    const SansDenormaux sans;
    for (std::size_t i = 0; i < n + saute && coup->sonne(); i += LOT_MAX) {
        Lot lot;
        lot.ctx = &ctx;
        lot.n = LOT_MAX;
        lot.nh = LOT_MAX * ctx.facteur;
        std::fill_n(seul, LOT_MAX, 0.0);
        coup->rendre(lot, mene, {&s.g[i], &s.d[i], {nullptr, nullptr}, {nullptr, nullptr}}, seul);
    }
    for (std::vector<double>* c : {&s.g, &s.d}) {
        c->erase(c->begin(), c->begin() + static_cast<std::ptrdiff_t>(saute));
        c->resize(n);
    }
    return s;
}

namespace {

// Une recette de la fabrique (les sons de la DS après les premiers), en couches : son corps et son plus fort partiel, son bruit,
// son clic, sa saturation. Ce qu'aucune couche ne sait faire n'y est pas : les autres partiels, moins de bits, plus de quatre
// éclats, une onde repliée (une diode la remplace), un son coupé net, un corps qui monte, un volume qui bat. Le reste s'en approche :
// un écho par des éclats, un filtre qui se ferme par sa place moyenne, un bruit à l'envers par une longue attaque.
void couches_d_une_recette(Liste& l, int famille, const fab_recette_t& r, const ReglagesDs& son, double s) {
    const double t = fab_timbre(famille, &r, son.timbre), o = (son.accord - FAB_NEUTRE_ACCORD[famille]) / 64.0;
    const auto mene = [&](int quoi) { return r.timbre == quoi ? t : 1.0; };
    const double brille = r.timbre == FAB_T_BRILLANCE ? std::exp2(t) : 1.0;
    const auto ms = [](double secondes) { return secondes * 1000 / PLUS_BAS; };
    const auto d = [](float x) { return static_cast<double>(x); };
    constexpr double BRUIT = 1 / PLEIN_BRUIT, CLAQUE = 1 / PLEIN_SOUFFLE;
    // La saturation prend le son avant son volume : son poids à l'entrée est dans la poussée.
    const fab_corps_t& c = r.corps;
    if (c.hz > 0) {
        const double hz = d(c.hz) * std::exp2(o * d(c.octaves)) * PLUS_BAS, part = c.declin > 0 ? d(c.declin) : 1.0;
        const fab_partiel_t* fort = nullptr;
        for (const fab_partiel_t& p : c.partiels)
            if (p.niveau > 0 && (fort == nullptr || p.niveau > fort->niveau)) fort = &p;
        l.poser(id::fut_corps_onde, std::min<int>(c.onde, FAB_CARRE));
        // Un corps ne monte qu'à 2 000 Hz : plus haut, c'est son second son, seul, qui le porte.
        const bool haut = hz > 2000;
        l.poser(id::fut_corps_accord, haut ? hz / 5 : hz);
        l.poser(id::fut_corps_chute, std::max(0.0, demi_tons(std::max(0.05, 1 + d(c.chute) * mene(FAB_T_CHUTE)))));
        l.poser(id::fut_corps_vitesse, c.chute > 0 ? ms(d(c.chute_ms) / 1000) : ms(0.02));
        l.poser(id::fut_corps_declin, ms(s * part * (1 + 0.5 * d(c.tenu))));
        l.poser(id::fut_corps_courbe, std::min(100.0, 170 * d(c.tenu)));
        l.poser(id::fut_corps_niveau, niveau_de(std::min(1.0, d(c.niveau) * mene(FAB_T_CORPS))));
        if (haut) {
            l.poser(id::fut_corps_rapport, 5);
            l.poser(id::fut_corps_second, 100);
        } else if (fort != nullptr) {
            const double niveau = std::min(1.5, d(fort->niveau) * mene(FAB_T_PARTIELS));
            l.poser(id::fut_corps_rapport, d(fort->rapport));
            l.poser(id::fut_corps_second, 100 * niveau / (1 + niveau));
            l.poser(id::fut_corps_second_declin, 100 * d(fort->declin));
        }
        if (c.fm > 0) {
            l.poser(id::fut_corps_fm, std::min(100.0, 22 * d(c.fm) * mene(FAB_T_FM)));
            if (fort == nullptr) l.poser(id::fut_corps_rapport, d(c.fm_rapport));
        }
    } else
        l.poser(id::fut_corps_actif, 0);
    const fab_bruit_t& b = r.bruit;
    if (b.sorte != FAB_MUET) {
        const double k = std::exp2(o * d(b.octaves)) * brille * (1 + 0.4 * d(b.glisse) * mene(FAB_T_GLISSE));
        double gain = 1;
        if (b.sorte == FAB_METAL) {
            l.poser(id::fut_bruit_sorte, METAL);
            l.poser(id::fut_bruit_accord, demi_tons(d(b.grain) * std::exp2(o * d(b.octaves)) * PLUS_BAS));
        }
        if (b.bande > 0) {
            l.poser(id::fut_bruit_filtre, BANDE);
            l.poser(id::fut_bruit_coupure, d(b.bande) * k * PLUS_BAS);
            l.poser(id::fut_bruit_reso, reso_de(d(b.q)));
        } else if (b.haut > 0 && b.bas > 0) {
            gain = l.bande(d(b.haut) * k, std::min(d(b.bas) * k, 15000.0));
        } else if (b.haut > 0) {
            l.poser(id::fut_bruit_filtre, HAUT);
            l.poser(id::fut_bruit_coupure, pole_haut(d(b.haut) * k).hz);
            l.poser(id::fut_bruit_reso, 12.5);
        } else {
            l.poser(id::fut_bruit_filtre, BAS);
            l.poser(id::fut_bruit_coupure, b.bas > 0 ? pole_bas(d(b.bas) * k).hz : 16000);
            l.poser(id::fut_bruit_reso, 12.5);
        }
        const double part = b.declin > 0 ? std::min(1.6, d(b.declin)) : 1.0;
        l.poser(id::fut_bruit_declin, ms(s * part * (1 + 0.5 * d(b.tenu))));
        l.poser(id::fut_bruit_attaque, ms(std::min(d(b.attaque_ms) * mene(FAB_T_ATTAQUE) / 1000, s / 4)));
        if (r.couleur.envers != 0) {
            // (le déclin court dès la première trame : plus bref, il éteindrait le bruit avant qu'il soit monté)
            l.poser(id::fut_bruit_attaque, std::min(1000.0, ms(0.5 * s)));
            l.poser(id::fut_bruit_declin, ms(1.2 * s));
        }
        if (b.eclats < 2 && r.couleur.echo > 0 && r.couleur.echo_ms >= 12) {
            l.poser(id::fut_bruit_eclats, 4);
            l.poser(id::fut_bruit_ecart, std::min(50.0, ms(d(r.couleur.echo_ms) / 1000)));
            l.poser(id::fut_bruit_traine, std::min(100.0, 100 * d(r.couleur.echo) * mene(FAB_T_ECHO)));
        }
        if (b.eclats > 1) {
            l.poser(id::fut_bruit_eclats, std::min<int>(b.eclats, 4));
            // Plus d'éclats que n'en a la couche : ils durent autant, plus écartés.
            l.poser(id::fut_bruit_ecart, ms(std::min(d(b.ecart_ms) * mene(FAB_T_ECART) / 1000 * (b.eclats - 1) / std::min(b.eclats - 1, 3), 0.75 * s / std::min<int>(b.eclats, 4))));
            l.poser(id::fut_bruit_traine, std::min(100.0, 100 * d(b.traine) * mene(FAB_T_TRAINE)));
        }
        l.poser(id::fut_bruit_niveau, niveau_de(std::min(1.0, BRUIT * gain * d(b.niveau) * mene(FAB_T_BRUIT))));
    } else
        l.poser(id::fut_bruit_actif, 0);
    if (r.clic.sorte != FAB_SANS_CLIC) {
        const bool souffle = r.clic.sorte == FAB_CLIC_BRUIT;
        const Pole p = souffle ? pole_haut(d(r.clic.hz)) : Pole{d(r.clic.hz) * PLUS_BAS, 1};
        l.poser(id::fut_claque_sorte, souffle ? SOUFFLE_ : CLIC_);
        l.poser(id::fut_claque_hauteur, souffle ? 16000 : p.hz);
        l.poser(id::fut_claque_coupe_bas, souffle ? p.hz : 0.3 * p.hz);
        l.poser(id::fut_claque_duree, ms(d(r.clic.ms) / 1000 * SOIXANTE_TAU));
        l.poser(id::fut_claque_durete, 100);
        l.poser(id::fut_claque_velocite, 100);
        l.poser(id::fut_claque_niveau, niveau_de(std::min(1.0, d(r.clic.niveau) * mene(FAB_T_CLIC) * (souffle ? p.gain * CLAQUE : 1))));
    }
    const fab_couleur_t& q = r.couleur;
    if (q.satur != FAB_PROPRE) {
        l.poser(id::fut_couleur_genre, q.satur == FAB_TANH ? TAPE : (q.satur == FAB_NET ? DURE : DIODE));
        l.poser(id::fut_couleur_saturation, std::min(100.0, saturation_de(std::max(1.0, d(q.pousse) * mene(FAB_T_POUSSE)))));
    }
    double coupe = q.coupe > 0 ? d(q.coupe) : 0;
    if (q.balai > 0) coupe = std::min(coupe > 0 ? coupe : 20000.0, d(q.balai) * (1 + 0.4 * d(q.balai_chute) * mene(FAB_T_BALAI)));
    if (coupe > 0) l.poser(id::fut_couleur_aigus, std::max(-18.0, -10 * std::log10(1 + std::pow(12000 / (coupe * brille), 2))));
}

Valeurs couches_calculees(int fut, int modele, const ReglagesDs& son) {
    const int famille = famille_de(fut);
    const double s = secondes_ds(famille, modele, son.declin), f = hertz_ds(famille, modele, son.accord) * PLUS_BAS, t = son.timbre / 127.0;
    auto ms = [](double secondes) { return secondes * 1000 / PLUS_BAS; };
    auto tau_ms = [&](double secondes) { return ms(secondes) * SOIXANTE_TAU; };
    constexpr double BRUIT = 1 / PLEIN_BRUIT, CLAQUE = 1 / PLEIN_SOUFFLE;      // le gain d'un bruit de ±1 de la DS
    Liste l;
    l.poser(id::fut_modele, modele_de(modele));
    l.poser(id::fut_couches, 1);
    auto corps = [&](double hz, double chute, double vitesse, double declin, double niveau) {
        l.poser(id::fut_corps_accord, hz);
        l.poser(id::fut_corps_chute, chute);
        l.poser(id::fut_corps_vitesse, vitesse);
        l.poser(id::fut_corps_declin, declin);
        l.poser(id::fut_corps_niveau, niveau_de(niveau));
    };
    auto claque = [&](double coupe_bas, double tau, double niveau) {
        const Pole p = pole_haut(coupe_bas);
        l.poser(id::fut_claque_sorte, SOUFFLE_);
        l.poser(id::fut_claque_hauteur, 16000);
        l.poser(id::fut_claque_coupe_bas, p.hz);
        l.poser(id::fut_claque_duree, tau_ms(tau));
        l.poser(id::fut_claque_durete, 100);
        l.poser(id::fut_claque_velocite, 100);
        l.poser(id::fut_claque_niveau, niveau_de(niveau * p.gain * CLAQUE));
    };
    bool avec_corps = true;
    enum { CAISSE_ = MODELES_DS, CHARLEY_ = 2 * MODELES_DS };
    const fab_recette_t* const recette = fab_recette(famille, modele);
    if (recette != nullptr) couches_d_une_recette(l, famille, *recette, son, s);
    else switch (famille * MODELES_DS + modele) {
        case 0: corps(f, demi_tons(1 + 9 * t), ms(0.02), ms(s), 1); break;
        case 1: corps(f, demi_tons(1 + 2 * t), ms(0.05), ms(s), 1); break;
        case 2:
            corps(f, demi_tons(5), ms(0.01), ms(s), 1);
            claque(1500, 0.0015, 0.2 + 0.8 * t);
            break;
        case 3:
            corps(f, demi_tons(5), ms(0.02), ms(s), 1);
            l.poser(id::fut_couleur_genre, DURE);
            l.poser(id::fut_couleur_saturation, saturation_de(1 + 7 * t));
            break;
        // Le Tek : son clac, sa chute, puis une note saturée, tenue avant de tomber.
        case 4:
            corps(f, demi_tons(6.6), ms(0.0083), ms(1.15 * s), 1);
            l.poser(id::fut_corps_courbe, 45);
            claque(900, 0.002, 0.25);
            l.poser(id::fut_couleur_genre, TAPE);
            l.poser(id::fut_couleur_saturation, saturation_de(t < 0.35 ? 1 + 3 * t : 2));
            break;
        // Le Zap : la longue chute, d'ample et pure à courte et saturée.
        case 5: {
            const double forme = std::min(1.0, 2 * t);
            corps(f, demi_tons(8 - 3 * forme), ms(0.022), ms(1.15 * s), 1);
            l.poser(id::fut_corps_courbe, 45);
            l.poser(id::fut_couleur_genre, TAPE);
            l.poser(id::fut_couleur_saturation, saturation_de(1.2 + 1.5 * t));
            break;
        }
        case CAISSE_: {
            corps(f, demi_tons(1.6), ms(0.01), ms(std::max(s * 0.5, 0.04)), 1 - 0.7 * t);
            const double g = l.bande(1000, 8000);
            l.poser(id::fut_bruit_declin, ms(s));
            l.poser(id::fut_bruit_niveau, niveau_de(BRUIT * g * (0.25 + 0.75 * t)));
            break;
        }
        case CAISSE_ + 1:
            avec_corps = false;
            l.bande(f / PLUS_BAS * 0.5, f / PLUS_BAS * 2);
            l.poser(id::fut_bruit_eclats, 3);
            l.poser(id::fut_bruit_ecart, ms(327 / FREQ_CALCUL_DS));
            l.poser(id::fut_bruit_traine, 100 * (0.3 + 0.7 * t));
            l.poser(id::fut_bruit_declin, ms(s > 0.05 ? s - 0.02 : 0.03));
            break;
        case CAISSE_ + 2:
            corps(f, 0, ms(0.02), ms(s), 1);
            l.poser(id::fut_corps_rapport, 2.3);
            l.poser(id::fut_corps_second, 50 * t);
            l.poser(id::fut_corps_second_declin, 50);
            claque(3000, 0.001, 1);
            break;
        // La caisse Tek : du bruit dans une bande, qui faiblit peu puis se coupe, et un corps bref.
        case CAISSE_ + 4: {
            corps(280 * PLUS_BAS, 0, ms(0.02), tau_ms(0.025), 0.6 * t);
            const double g = l.bande(f / PLUS_BAS * 0.667, f / PLUS_BAS * 1.5);
            l.poser(id::fut_bruit_declin, ms(2.2 * s));
            l.poser(id::fut_bruit_niveau, niveau_de(BRUIT * g));
            break;
        }
        case CAISSE_ + 3: {
            corps(f, demi_tons(1.3), ms(0.015), ms(std::max(s * 0.7, 0.05)), 0.5 * (1 - 0.6 * t));
            l.poser(id::fut_corps_rapport, 1.6);
            l.poser(id::fut_corps_second, 50);
            const double g = l.bande(1500, 6000);
            l.poser(id::fut_bruit_declin, ms(s));
            l.poser(id::fut_bruit_niveau, niveau_de(BRUIT * g * (0.2 + 0.7 * t)));
            break;
        }
        case CHARLEY_:
            avec_corps = false;
            l.poser(id::fut_bruit_sorte, METAL);
            l.poser(id::fut_bruit_accord, demi_tons(std::exp2((son.accord - 64) / 64.0) * PLUS_BAS));
            l.poser(id::fut_bruit_mele, 100 * t);
            l.poser(id::fut_bruit_filtre, HAUT);
            l.poser(id::fut_bruit_coupure, pole_haut(f / PLUS_BAS).hz);
            l.poser(id::fut_bruit_reso, 12.5);
            l.poser(id::fut_bruit_declin, ms(s));
            break;
        case CHARLEY_ + 1:
            avec_corps = false;
            l.poser(id::fut_bruit_filtre, HAUT);
            l.poser(id::fut_bruit_coupure, pole_haut(f / PLUS_BAS).hz);
            l.poser(id::fut_bruit_reso, 12.5);
            l.poser(id::fut_bruit_declin, ms(s));
            // Le passe-bas de 8 à 15 kHz de la DS : une pente douce dans l'aigu.
            l.poser(id::fut_couleur_aigus, -10 * std::log10(1 + std::pow(12000 / pole_bas(8000 + 7000 * t).hz, 2)));
            break;
        // Le charley Tek : du bruit dans une bande, de très large (Timbre à 0) à étroite, net.
        case CHARLEY_ + 4: {
            avec_corps = false;
            const double demi = 0.5 / (0.3 * std::pow(20.0, t)), cote = std::sqrt(1 + demi * demi);
            l.bande(std::max(0.35, cote - demi) * f / PLUS_BAS, std::min((cote + demi) * f / PLUS_BAS, 15000.0));
            l.poser(id::fut_bruit_declin, ms(1.4 * s));
            break;
        }
        case CHARLEY_ + 2:
            avec_corps = false;
            l.bande(f / PLUS_BAS * 0.7, f / PLUS_BAS * 1.4);
            l.poser(id::fut_bruit_attaque, ms(std::min(0.005 + 0.035 * t, 0.5 * s)));
            l.poser(id::fut_bruit_declin, ms(s));
            break;
        default: {
            // La cloche est au-dessus de l'accord le plus haut d'un corps : son second son, seul, le porte.
            corps(f / 4, 0, ms(0.02), ms(s), 0.15 + 0.6 * t);
            l.poser(id::fut_corps_rapport, 4);
            l.poser(id::fut_corps_second, 100);
            const Pole p = pole_haut(3500);
            l.poser(id::fut_bruit_sorte, METAL);
            l.poser(id::fut_bruit_accord, demi_tons(std::exp2((son.accord - 64) / 64.0) * PLUS_BAS));
            l.poser(id::fut_bruit_filtre, HAUT);
            // Un seul pôle : à la résonance la plus basse, le second est quatorze fois plus bas, sous le métal.
            l.poser(id::fut_bruit_coupure, p.hz / (2 + std::numbers::sqrt3));
            l.poser(id::fut_bruit_reso, 0);
            l.poser(id::fut_bruit_declin, ms(s));
            l.poser(id::fut_bruit_niveau, niveau_de(BRUIT * p.gain));
            break;
        }
    }
    if (!avec_corps) {
        l.poser(id::fut_corps_actif, 0);
        l.poser(id::fut_bruit_niveau, niveau_de(BRUIT));
    }

    // Le niveau : la DS ramène chaque son à la même crête. On rend les deux, et on compare leur énergie.
    const double secondes = 1.05 * s + 0.1;
    const Valeurs tel_quel = {{id::fut_modele, static_cast<double>(modele_de(modele))}, {id::fut_ds_accord, static_cast<double>(son.accord)},
                              {id::fut_ds_declin, static_cast<double>(son.declin)}, {id::fut_ds_timbre, static_cast<double>(son.timbre)}, {id::fut_ds_volume, 127}};
    const double voulu = energie(rendre_seul(fut, tel_quel, secondes));
    double k = std::sqrt(voulu / energie(rendre_seul(fut, l.ecarts(), secondes)));
    if (k > 0.95 || k < 0.6) {
        // Le volume garde de la marge : ce sont les couches qui montent ou descendent. (Jamais avec la
        // saturation : elle en changerait ; un corps seul y est déjà au bon niveau.)
        const double plus = std::sqrt(k / 0.88);
        for (std::uint16_t n : {id::fut_corps_niveau, id::fut_claque_niveau, id::fut_bruit_niveau}) l.poser(n, l.lire(n) * plus);
        k = std::sqrt(voulu / energie(rendre_seul(fut, l.ecarts(), secondes)));
    }
    // Le volume de la DS, au carré et arrondi comme chez elle.
    l.poser(id::fut_couleur_volume, niveau_de(k * (son.volume * son.volume / 63) / 256.0));
    Valeurs r = l.ecarts();
    std::erase_if(r, [](const Valeur& v) { return v.id == id::fut_modele || v.id == id::fut_couches; });
    return r;
}

}  // namespace

// Refaire un son de la DS le rend deux fois, pour le mettre à son niveau : quelques millisecondes par fût. Le
// même fût (son modèle, ses quatre réglages) donne toujours les mêmes couches : elles ne se calculent qu'une
// fois (S41). Un dossier de projets à importer, les sons d'usine à refaire et l'essai des six mille fichiers
// abîmés retombent presque toujours sur les fûts d'un kit neuf.
Valeurs couches_de_la_ds(int fut, int modele, const ReglagesDs& son) {
    using Cle = std::array<int, 6>;
    static std::mutex verrou;
    static std::map<Cle, Valeurs> faites;
    const Cle cle{fut, modele, son.accord, son.declin, son.timbre, son.volume};
    {
        const std::lock_guard<std::mutex> garde(verrou);
        if (const auto i = faites.find(cle); i != faites.end()) return i->second;
    }
    Valeurs r = couches_calculees(fut, modele, son);
    const std::lock_guard<std::mutex> garde(verrou);
    // Des fichiers au hasard n'en finiraient pas de la remplir.
    if (faites.size() >= 4096) faites.clear();
    faites.emplace(cle, r);
    return r;
}

namespace {

// Les modèles de l'Atelier, quatre par fût. Le volume est ajouté : chacun culmine au même endroit que les autres.
Valeurs modele_atelier(int fut, int rang) {
    using namespace reg::id;
    static const Valeurs M[FUTS][4] = {
        {
            // Tonnerre : très grave, long, le sol qui gronde dessous.
            {{fut_corps_accord, 41}, {fut_corps_chute, 26}, {fut_corps_vitesse, 34}, {fut_corps_declin, 1500}, {fut_corps_courbe, 25}, {fut_claque_sorte, CLIC_}, {fut_claque_niveau, 35},
             {fut_claque_hauteur, 1800}, {fut_claque_duree, 8}, {fut_bruit_sorte, ROSE}, {fut_bruit_filtre, BAS}, {fut_bruit_coupure, 160}, {fut_bruit_declin, 900}, {fut_bruit_niveau, 19},
             {fut_bruit_hasard, 60}, {fut_couleur_genre, TAPE}, {fut_couleur_saturation, 38}, {fut_couleur_ecrase, 15}, {fut_couleur_graves, 2}},
            // Carton : court, creux, une boîte qu'on frappe du pied.
            {{fut_corps_accord, 78}, {fut_corps_onde, 1}, {fut_corps_chute, 9}, {fut_corps_vitesse, 14}, {fut_corps_declin, 170}, {fut_corps_courbe, -30}, {fut_corps_rapport, 2.4}, {fut_corps_second, 22},
             {fut_corps_second_declin, 45}, {fut_claque_sorte, BOIS_}, {fut_claque_niveau, 51}, {fut_claque_hauteur, 620}, {fut_claque_duree, 28}, {fut_claque_coupe_bas, 300}, {fut_claque_durete, 70},
             {fut_claque_hasard, 15}, {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 900}, {fut_bruit_reso, 22}, {fut_bruit_declin, 60}, {fut_bruit_niveau, 19}, {fut_bruit_hasard, 60}, {fut_couleur_aigus, -4}},
            // Tôle : saturé, métallique, industriel.
            {{fut_corps_accord, 55}, {fut_corps_chute, 32}, {fut_corps_vitesse, 16}, {fut_corps_declin, 420}, {fut_corps_fm, 45}, {fut_corps_rapport, 2.76}, {fut_claque_sorte, METAL_}, {fut_claque_niveau, 55},
             {fut_claque_hauteur, 1450}, {fut_claque_duree, 70}, {fut_claque_coupe_bas, 700}, {fut_claque_durete, 80}, {fut_claque_hasard, 10}, {fut_couleur_genre, DIODE}, {fut_couleur_saturation, 62},
             {fut_couleur_ecrase, 25}, {fut_couleur_graves, 3}},
            // Cœur : deux battements sourds, sans attaque.
            {{fut_corps_accord, 47}, {fut_corps_chute, 5}, {fut_corps_vitesse, 45}, {fut_corps_declin, 330}, {fut_corps_courbe, 55}, {fut_bruit_sorte, ROSE}, {fut_bruit_filtre, BAS}, {fut_bruit_coupure, 220},
             {fut_bruit_eclats, 2}, {fut_bruit_ecart, 50}, {fut_bruit_attaque, 6}, {fut_bruit_declin, 140}, {fut_bruit_niveau, 32}, {fut_bruit_hasard, 40}, {fut_couleur_saturation, 22}, {fut_couleur_aigus, -9}},
        },
        {
            // Planche : du bois, sec.
            {{fut_corps_accord, 210}, {fut_corps_chute, 6}, {fut_corps_vitesse, 8}, {fut_corps_declin, 130}, {fut_corps_niveau, 77}, {fut_corps_rapport, 1.78}, {fut_corps_second, 38}, {fut_claque_sorte, BOIS_},
             {fut_claque_niveau, 65}, {fut_claque_hauteur, 1150}, {fut_claque_duree, 45}, {fut_claque_coupe_bas, 500}, {fut_claque_durete, 75}, {fut_claque_hasard, 12}, {fut_bruit_filtre, BANDE},
             {fut_bruit_coupure, 3400}, {fut_bruit_reso, 10}, {fut_bruit_declin, 150}, {fut_bruit_niveau, 27}, {fut_bruit_stereo, 25}, {fut_bruit_hasard, 70}},
            // Ruelle : large, écrasée, la rue entre deux murs.
            {{fut_corps_accord, 165}, {fut_corps_chute, 10}, {fut_corps_vitesse, 12}, {fut_corps_declin, 220}, {fut_corps_niveau, 74}, {fut_bruit_sorte, ROSE}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 900},
             {fut_bruit_reso, 14}, {fut_bruit_eclats, 2}, {fut_bruit_ecart, 14}, {fut_bruit_traine, 60}, {fut_bruit_declin, 620}, {fut_bruit_niveau, 37}, {fut_bruit_stereo, 80}, {fut_bruit_hasard, 80},
             {fut_couleur_genre, TAPE}, {fut_couleur_saturation, 34}, {fut_couleur_ecrase, 45}},
            // Papier : presque rien que du souffle, froissé.
            {{fut_corps_accord, 260}, {fut_corps_chute, 3}, {fut_corps_declin, 60}, {fut_corps_niveau, 47}, {fut_claque_sorte, SOUFFLE_}, {fut_claque_niveau, 58}, {fut_claque_hauteur, 9000}, {fut_claque_duree, 12},
             {fut_claque_coupe_bas, 2500}, {fut_claque_durete, 100}, {fut_claque_hasard, 60}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 3800}, {fut_bruit_reso, 25}, {fut_bruit_attaque, 3}, {fut_bruit_declin, 190},
             {fut_bruit_niveau, 29}, {fut_bruit_stereo, 55}, {fut_bruit_hasard, 100}},
            // Acier : le timbre d'une caisse en métal, qui sonne.
            {{fut_corps_accord, 188}, {fut_corps_chute, 7}, {fut_corps_vitesse, 9}, {fut_corps_declin, 240}, {fut_corps_niveau, 79}, {fut_corps_rapport, 2.92}, {fut_corps_second, 32}, {fut_corps_second_declin, 140},
             {fut_corps_fm, 14}, {fut_claque_sorte, METAL_}, {fut_claque_niveau, 49}, {fut_claque_hauteur, 2900}, {fut_claque_duree, 90}, {fut_claque_coupe_bas, 1200}, {fut_claque_durete, 55}, {fut_bruit_filtre, HAUT},
             {fut_bruit_coupure, 1900}, {fut_bruit_reso, 16}, {fut_bruit_declin, 260}, {fut_bruit_niveau, 30}, {fut_bruit_stereo, 40}, {fut_bruit_hasard, 60}, {fut_couleur_saturation, 25}},
        },
        {
            // Fil : très court, très haut.
            {{fut_corps_actif, 0}, {fut_bruit_sorte, METAL}, {fut_bruit_accord, 7}, {fut_bruit_mele, 25}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 9500}, {fut_bruit_reso, 24}, {fut_bruit_declin, 45},
             {fut_bruit_niveau, 49}, {fut_bruit_stereo, 20}, {fut_bruit_hasard, 60}},
            // Sable : du grain, sans métal.
            {{fut_corps_actif, 0}, {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 7800}, {fut_bruit_reso, 20}, {fut_bruit_attaque, 4}, {fut_bruit_declin, 110}, {fut_bruit_niveau, 38}, {fut_bruit_stereo, 45},
             {fut_bruit_hasard, 100}},
            // Verre : une pointe cristalline.
            {{fut_corps_actif, 0}, {fut_claque_sorte, METAL_}, {fut_claque_niveau, 58}, {fut_claque_hauteur, 6300}, {fut_claque_duree, 75}, {fut_claque_coupe_bas, 4000}, {fut_claque_durete, 60}, {fut_claque_hasard, 8},
             {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 8800}, {fut_bruit_reso, 14}, {fut_bruit_declin, 38}, {fut_bruit_niveau, 29}, {fut_bruit_stereo, 30}, {fut_bruit_hasard, 80}},
            // Vapeur : un jet qui monte puis retombe.
            {{fut_corps_actif, 0}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 5200}, {fut_bruit_reso, 18}, {fut_bruit_attaque, 22}, {fut_bruit_declin, 160}, {fut_bruit_niveau, 32}, {fut_bruit_stereo, 70},
             {fut_bruit_hasard, 100}, {fut_couleur_ecrase, 20}},
        },
        {
            // Long : le charley de la 808 ouvert, large.
            {{fut_corps_actif, 0}, {fut_bruit_sorte, METAL}, {fut_bruit_accord, 1}, {fut_bruit_mele, 30}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 7200}, {fut_bruit_reso, 16}, {fut_bruit_declin, 620},
             {fut_bruit_niveau, 42}, {fut_bruit_stereo, 45}, {fut_bruit_hasard, 60}},
            // Soie : doux, presque sans attaque.
            {{fut_corps_actif, 0}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 8200}, {fut_bruit_reso, 10}, {fut_bruit_attaque, 8}, {fut_bruit_declin, 520}, {fut_bruit_niveau, 32}, {fut_bruit_stereo, 75},
             {fut_bruit_hasard, 100}, {fut_couleur_aigus, -2}},
            // Rouille : sale, saturé.
            {{fut_corps_actif, 0}, {fut_bruit_sorte, METAL}, {fut_bruit_accord, -5}, {fut_bruit_mele, 15}, {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 5600}, {fut_bruit_reso, 22}, {fut_bruit_declin, 480},
             {fut_bruit_niveau, 55}, {fut_bruit_stereo, 35}, {fut_bruit_hasard, 50}, {fut_couleur_genre, DIODE}, {fut_couleur_saturation, 55}, {fut_couleur_ecrase, 20}},
            // Marée : il enfle, puis se retire.
            {{fut_corps_actif, 0}, {fut_bruit_sorte, ROSE}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 4600}, {fut_bruit_reso, 20}, {fut_bruit_attaque, 70}, {fut_bruit_declin, 900}, {fut_bruit_niveau, 49},
             {fut_bruit_stereo, 100}, {fut_bruit_hasard, 100}},
        },
        {
            // Salle : des mains, et la pièce autour.
            {{fut_corps_actif, 0}, {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 1350}, {fut_bruit_reso, 19}, {fut_bruit_eclats, 4}, {fut_bruit_ecart, 11}, {fut_bruit_traine, 45}, {fut_bruit_declin, 480},
             {fut_bruit_niveau, 49}, {fut_bruit_stereo, 60}, {fut_bruit_hasard, 70}},
            // Foule : beaucoup de mains, pas ensemble.
            {{fut_corps_actif, 0}, {fut_claque_sorte, SOUFFLE_}, {fut_claque_niveau, 63}, {fut_claque_hauteur, 5000}, {fut_claque_duree, 40}, {fut_claque_coupe_bas, 900}, {fut_claque_retard, 7}, {fut_claque_hasard, 100},
             {fut_bruit_sorte, ROSE}, {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 1700}, {fut_bruit_reso, 13}, {fut_bruit_eclats, 4}, {fut_bruit_ecart, 19}, {fut_bruit_traine, 70}, {fut_bruit_declin, 420},
             {fut_bruit_niveau, 55}, {fut_bruit_stereo, 100}, {fut_bruit_hasard, 100}, {fut_couleur_ecrase, 25}},
            // Doigts : un claquement de doigts.
            {{fut_corps_actif, 0}, {fut_claque_sorte, BOIS_}, {fut_claque_niveau, 69}, {fut_claque_hauteur, 2100}, {fut_claque_duree, 26}, {fut_claque_coupe_bas, 1100}, {fut_claque_durete, 85}, {fut_claque_hasard, 15},
             {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 2500}, {fut_bruit_reso, 27}, {fut_bruit_eclats, 2}, {fut_bruit_ecart, 6}, {fut_bruit_traine, 30}, {fut_bruit_declin, 130}, {fut_bruit_niveau, 45},
             {fut_bruit_hasard, 60}},
            // Gifle : une seule main, saturée.
            {{fut_corps_accord, 320}, {fut_corps_chute, 14}, {fut_corps_vitesse, 5}, {fut_corps_declin, 60}, {fut_corps_niveau, 55}, {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 2100}, {fut_bruit_reso, 12},
             {fut_bruit_declin, 170}, {fut_bruit_niveau, 44}, {fut_bruit_stereo, 30}, {fut_bruit_hasard, 60}, {fut_couleur_genre, TAPE}, {fut_couleur_saturation, 52}},
        },
        {
            // Peau : un tom, sa peau et son fût.
            {{fut_corps_accord, 110}, {fut_corps_chute, 5}, {fut_corps_vitesse, 40}, {fut_corps_declin, 620}, {fut_corps_rapport, 1.59}, {fut_corps_second, 24}, {fut_corps_second_declin, 55}, {fut_claque_sorte, BOIS_},
             {fut_claque_niveau, 42}, {fut_claque_hauteur, 480}, {fut_claque_duree, 24}, {fut_claque_coupe_bas, 200}, {fut_claque_durete, 60}, {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 700}, {fut_bruit_reso, 12},
             {fut_bruit_declin, 90}, {fut_bruit_niveau, 18}, {fut_bruit_hasard, 60}},
            // Sol : le tom basse.
            {{fut_corps_accord, 68}, {fut_corps_chute, 7}, {fut_corps_vitesse, 60}, {fut_corps_declin, 1100}, {fut_corps_rapport, 1.5}, {fut_corps_second, 15}, {fut_corps_second_declin, 60}, {fut_claque_sorte, CLIC_},
             {fut_claque_niveau, 37}, {fut_claque_hauteur, 900}, {fut_claque_duree, 14}, {fut_claque_coupe_bas, 300}, {fut_couleur_genre, TAPE}, {fut_couleur_saturation, 26}, {fut_couleur_graves, 2}},
            // Laser : la chute d'une boîte des années 80.
            {{fut_corps_accord, 95}, {fut_corps_chute, 36}, {fut_corps_vitesse, 75}, {fut_corps_declin, 420}, {fut_corps_onde, 1}, {fut_couleur_saturation, 20}},
            // Tambour : une peau lâche, des cordes qui vibrent.
            {{fut_corps_accord, 132}, {fut_corps_onde, 1}, {fut_corps_chute, 3}, {fut_corps_vitesse, 90}, {fut_corps_declin, 380}, {fut_corps_courbe, -35}, {fut_corps_rapport, 2.14}, {fut_corps_second, 34},
             {fut_corps_second_declin, 70}, {fut_claque_sorte, SOUFFLE_}, {fut_claque_niveau, 47}, {fut_claque_hauteur, 3000}, {fut_claque_duree, 14}, {fut_claque_coupe_bas, 400}, {fut_claque_hasard, 50},
             {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 1600}, {fut_bruit_reso, 6}, {fut_bruit_declin, 260}, {fut_bruit_niveau, 19}, {fut_bruit_stereo, 40}, {fut_bruit_hasard, 80}},
        },
        {
            // Bois : une barre qu'on frappe.
            {{fut_corps_accord, 540}, {fut_corps_chute, 2}, {fut_corps_vitesse, 5}, {fut_corps_declin, 95}, {fut_corps_niveau, 84}, {fut_corps_rapport, 2.57}, {fut_corps_second, 28}, {fut_corps_second_declin, 55},
             {fut_claque_sorte, BOIS_}, {fut_claque_niveau, 55}, {fut_claque_hauteur, 1700}, {fut_claque_duree, 18}, {fut_claque_coupe_bas, 700}, {fut_claque_durete, 80}, {fut_claque_hasard, 12}},
            // Bloc : plus gros, plus creux.
            {{fut_corps_accord, 330}, {fut_corps_onde, 1}, {fut_corps_chute, 3}, {fut_corps_vitesse, 6}, {fut_corps_declin, 130}, {fut_corps_niveau, 89}, {fut_corps_rapport, 1.51}, {fut_corps_second, 42},
             {fut_corps_second_declin, 70}, {fut_claque_sorte, CLIC_}, {fut_claque_niveau, 45}, {fut_claque_hauteur, 2600}, {fut_claque_duree, 8}},
            // Cencerro : la cloche de vache, deux carrés.
            {{fut_corps_accord, 540}, {fut_corps_onde, 2}, {fut_corps_chute, 0}, {fut_corps_declin, 380}, {fut_corps_courbe, -40}, {fut_corps_niveau, 77}, {fut_corps_rapport, 1.48}, {fut_corps_second, 50},
             {fut_couleur_graves, -12}, {fut_couleur_aigus, -3}},
            // Goutte : une goutte d'eau.
            {{fut_corps_accord, 1250}, {fut_corps_chute, 0}, {fut_corps_declin, 70}, {fut_corps_courbe, 30}, {fut_corps_niveau, 74}, {fut_corps_rapport, 1.9}, {fut_corps_fm, 20}, {fut_claque_sorte, CLIC_},
             {fut_claque_niveau, 55}, {fut_claque_hauteur, 700}, {fut_claque_duree, 30}, {fut_claque_coupe_bas, 300}, {fut_claque_durete, 40}, {fut_claque_retard, 28}, {fut_claque_hasard, 25}},
        },
        {
            // Cloche : la cloche d'une ride, le métal autour.
            {{fut_corps_accord, 690}, {fut_corps_chute, 0}, {fut_corps_declin, 1300}, {fut_corps_courbe, -30}, {fut_corps_niveau, 65}, {fut_corps_rapport, 4.13}, {fut_corps_second, 58}, {fut_corps_fm, 12},
             {fut_bruit_sorte, METAL}, {fut_bruit_accord, 5}, {fut_bruit_mele, 12}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 5200}, {fut_bruit_reso, 12}, {fut_bruit_declin, 1100}, {fut_bruit_niveau, 32},
             {fut_bruit_stereo, 40}, {fut_bruit_hasard, 50}},
            // Disque : le plat de la cymbale, sans cloche.
            {{fut_corps_actif, 0}, {fut_claque_sorte, METAL_}, {fut_claque_niveau, 42}, {fut_claque_hauteur, 4100}, {fut_claque_duree, 60}, {fut_claque_coupe_bas, 2500}, {fut_claque_durete, 40}, {fut_bruit_sorte, METAL},
             {fut_bruit_accord, 9}, {fut_bruit_mele, 35}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 6400}, {fut_bruit_reso, 14}, {fut_bruit_declin, 1600}, {fut_bruit_niveau, 39}, {fut_bruit_stereo, 60},
             {fut_bruit_hasard, 60}},
            // Crash : tout le bruit d'une cymbale qu'on écrase.
            {{fut_corps_actif, 0}, {fut_bruit_sorte, METAL}, {fut_bruit_accord, 3}, {fut_bruit_mele, 65}, {fut_bruit_filtre, HAUT}, {fut_bruit_coupure, 3000}, {fut_bruit_reso, 10}, {fut_bruit_declin, 2800},
             {fut_bruit_niveau, 37}, {fut_bruit_stereo, 90}, {fut_bruit_hasard, 100}, {fut_couleur_genre, TAPE}, {fut_couleur_saturation, 28}, {fut_couleur_ecrase, 20}},
            // Gong : grave, inharmonique, qui n'en finit pas.
            {{fut_corps_accord, 104}, {fut_corps_chute, 0}, {fut_corps_declin, 5000}, {fut_corps_courbe, -25}, {fut_corps_niveau, 84}, {fut_corps_rapport, 2.71}, {fut_corps_second, 44}, {fut_corps_second_declin, 70},
             {fut_corps_fm, 48}, {fut_bruit_sorte, METAL}, {fut_bruit_accord, -9}, {fut_bruit_mele, 10}, {fut_bruit_filtre, BANDE}, {fut_bruit_coupure, 1900}, {fut_bruit_reso, 8}, {fut_bruit_attaque, 40},
             {fut_bruit_declin, 2600}, {fut_bruit_niveau, 31}, {fut_bruit_stereo, 70}, {fut_bruit_hasard, 60}},
        },
    };
    Liste l;
    l.poser(fut_modele, PREMIER_ATELIER + rang);
    for (const Valeur& v : M[fut][rang]) l.poser(v.id, v.valeur);
    auto poids = [&](std::uint16_t n) { return gain_de(l.lire(n)); };
    // La crête commune : celle d'un fût de la DS réglé à 110 et frappé à fond, −6,6 dB.
    const double c = crete(rendre_seul(fut, l.ecarts(), 1.5));
    double k = 0.466 / c;
    if (k > 1) {
        // Le volume ne suffit pas : les couches montent, autant que la plus forte le peut.
        double plus = k;
        for (std::uint16_t n : {fut_corps_niveau, fut_claque_niveau, fut_bruit_niveau})
            if (poids(n) > 0) plus = std::min(plus, 1 / poids(n));
        for (std::uint16_t n : {fut_corps_niveau, fut_claque_niveau, fut_bruit_niveau}) l.poser(n, std::floor(niveau_de(plus * poids(n))));
        k = std::min(1.0, 0.466 / crete(rendre_seul(fut, l.ecarts(), 1.5)));
    }
    l.poser(fut_couleur_volume, std::round(niveau_de(k)));
    return l.ecarts();
}

}  // namespace

Valeurs modele(int fut, int rang) {
    if (!est_de_la_ds(rang)) return modele_atelier(fut, rang - PREMIER_ATELIER);
    const int son_ds = son_ds_de(famille_de(fut), rang);
    const ReglagesDs son = reglages_ds_neufs(fut);
    Liste l;
    l.poser(id::fut_modele, rang);
    l.poser(id::fut_ds_accord, son.accord);
    l.poser(id::fut_ds_declin, son.declin);
    l.poser(id::fut_ds_timbre, son.timbre);
    l.poser(id::fut_ds_volume, son.volume);
    for (const Valeur& v : couches_de_la_ds(fut, son_ds, son)) l.poser(v.id, v.valeur);
    return l.ecarts();
}

std::string modeles_en_json() {
    static const char* const NOMS[FUTS] = {"Kick", "Snare", "Hat", "Open", "Clap", "Tom", "Perc", "Ride"};
    std::string s =
        "{\n  \"quoi\": \"Ce que pose le choix d'un modèle, fût par fût (dans l'ordre de noms_modeles, contrats/reglages/batterie.json). "
        "Fabriqué par moteur/src/batterie/modeles.cpp : ne pas modifier à la main. Un réglage de fut_corps, fut_claque, fut_bruit ou "
        "fut_couleur qui n'y est pas revient à sa valeur par défaut, sauf pano, echo et reverbe.\",\n";
    // Un kit neuf : chaque fût son premier modèle utile, sa note, et les deux charleys dans le même groupe.
    s += "  \"groupes\": [0, 0, 1, 1, 0, 0, 0, 0],\n  \"futs\": {\n";
    for (int f = 0; f < FUTS; f++) {
        s += std::string("    \"") + NOMS[f] + "\": [\n";
        const int nombre = nb_modeles(famille_de(f));
        for (int m = 0; m < nombre; m++) {
            s += "      {";
            bool premier = true;
            Valeurs v = modele(f, m);
            if (v.empty() || v[0].id != id::fut_modele) v.insert(v.begin(), {id::fut_modele, static_cast<double>(m)});
            for (const Valeur& x : v) {
                char t[80];
                std::snprintf(t, sizeof t, "%s\"%s\": %.6g", premier ? "" : ", ", reg::trouver(x.id)->id, x.valeur);
                s += t;
                premier = false;
            }
            s += m < nombre - 1 ? "},\n" : "}\n";
        }
        s += f < FUTS - 1 ? "    ],\n" : "    ]\n";
    }
    return s + "  }\n}\n";
}

}  // namespace atelier::batterie
