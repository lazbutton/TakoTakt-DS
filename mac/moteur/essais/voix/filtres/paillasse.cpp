// TakoTakt Atelier : la paillasse des filtres (voir paillasse.h).
#include "voix/filtres/paillasse.h"

#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdint>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "noyau/outils.h"
#include "noyau/ports.h"
#include "noyau/surech.h"

namespace atelier::essais_filtres {

Paillasse::Paillasse(double frequence) {
    ctx_.regler(frequence);
    // Les réglages de la piste, à leur valeur par défaut.
    valeurs_.assign(static_cast<std::size_t>(ports::nb_piste()), std::vector<double>(LOT_MAX, 0.0));
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
        const int p = ports::piste(reg::REGLAGES[i].code);
        if (p >= 0) std::fill(valeurs_[static_cast<std::size_t>(p)].begin(), valeurs_[static_cast<std::size_t>(p)].end(), reg::REGLAGES[i].defaut);
    }
    for (const auto& v : valeurs_) r_.push_back(v.data());
    bus_.assign(SOURCES, std::vector<double>(LOT_MAX, 0.0));
    for (const auto& b : bus_) sources_.push_back(b.data());
    // Le vrai module, quoi qu'un autre essai ait demandé avant.
    fabrique::exemples_seulement(false);
    filtre_ = fabrique::filtre();
    filtre_->preparer(ctx_);
    note(60);
}

int Paillasse::port(const std::string& id) const {
    const reg::Reglage* r = reg::trouver(id);
    return r != nullptr ? ports::piste(r->code) : -1;
}

void Paillasse::regler(const std::string& id, double valeur) {
    const int p = port(id);
    if (p < 0) return;
    std::erase_if(meneurs_, [p](const Meneur& m) { return m.port == p; });
    std::fill(valeurs_[static_cast<std::size_t>(p)].begin(), valeurs_[static_cast<std::size_t>(p)].end(), valeur);
}

void Paillasse::mener(const std::string& id, std::function<double(double)> f) {
    const int p = port(id);
    if (p < 0) return;
    std::erase_if(meneurs_, [p](const Meneur& m) { return m.port == p; });
    meneurs_.push_back({p, std::move(f), trame_});
}

void Paillasse::enveloppe(double valeur) {
    enveloppe_ = nullptr;
    std::fill(bus_[reg::source::env_filtre].begin(), bus_[reg::source::env_filtre].end(), valeur);
}

void Paillasse::mener_enveloppe(std::function<double(double)> f) {
    enveloppe_ = std::move(f);
    enveloppe_depuis_ = trame_;
}

void Paillasse::mener_hauteur(std::function<double(double)> f) {
    hauteur_ = std::move(f);
    hauteur_depuis_ = trame_;
}

void Paillasse::note(int n, int velocite, bool liee, bool reprise) {
    note_ = n;
    velocite_ = velocite / 127.0;
    DebutNote d;
    d.note = n;
    d.velocite = velocite_;
    d.liee = liee;
    d.reprise = reprise;
    d.graine = trame_ + 1;
    filtre_->attaquer(d);
}

banc::Son Paillasse::passer(const banc::Signal& gauche, const banc::Signal& droite) {
    const SansDenormaux sans;
    const auto facteur = static_cast<std::size_t>(ctx_.facteur);
    const std::size_t trames = std::min(gauche.size(), droite.size()) / facteur;
    banc::Son s;
    s.frequence = ctx_.frequence_haute;
    s.g.assign(gauche.begin(), gauche.begin() + static_cast<std::ptrdiff_t>(trames * facteur));
    s.d.assign(droite.begin(), droite.begin() + static_cast<std::ptrdiff_t>(trames * facteur));
    double hauteur[LOT_MAX];
    std::size_t faites = 0;
    while (faites < trames) {
        int n = lot_;
        if (n <= 0) {
            hasard_ = hasard_ * 6364136223846793005ull + 1442695040888963407ull;
            n = 1 + static_cast<int>((hasard_ >> 33) % LOT_MAX);
        }
        n = static_cast<int>(std::min<std::size_t>(static_cast<std::size_t>(n), trames - faites));
        for (int i = 0; i < n; i++) {
            const std::uint64_t t = trame_ + static_cast<std::uint64_t>(i);
            for (const Meneur& m : meneurs_) valeurs_[static_cast<std::size_t>(m.port)][static_cast<std::size_t>(i)] = m.f(static_cast<double>(t - m.depuis) / ctx_.frequence);
            if (enveloppe_) bus_[reg::source::env_filtre][static_cast<std::size_t>(i)] = enveloppe_(static_cast<double>(t - enveloppe_depuis_) / ctx_.frequence);
            hauteur[i] = hauteur_ ? hauteur_(static_cast<double>(t - hauteur_depuis_) / ctx_.frequence) : note_;
        }
        Lot lot;
        lot.ctx = &ctx_;
        lot.debut = static_cast<int>(trame_ % TOUR);
        lot.n = n;
        lot.nh = n * ctx_.facteur;
        lot.r = r_.data();
        lot.hauteur = hauteur;
        lot.velocite = velocite_;
        lot.note = note_;
        lot.bus = sources_.data();
        ctx_.trame = trame_;
        filtre_->rendre(lot, s.g.data() + faites * facteur, s.d.data() + faites * facteur);
        faites += static_cast<std::size_t>(n);
        trame_ += static_cast<std::uint64_t>(n);
    }
    // Un meneur laisse sa dernière valeur sur toutes les trames du lot.
    return s;
}

banc::Signal Paillasse::passer(const banc::Signal& mono) { return passer(mono, mono).g; }

banc::Signal Paillasse::silence(std::size_t n) { return passer(banc::silence(n)); }

banc::Son Paillasse::descendre(const banc::Son& haut) const {
    const int facteur = ctx_.facteur;
    Descente d(ctx_.frequence, facteur, 256);
    const std::size_t trames = haut.g.size() / static_cast<std::size_t>(facteur);
    banc::Son s;
    s.frequence = ctx_.frequence;
    s.g.assign(trames, 0.0);
    s.d.assign(trames, 0.0);
    constexpr std::size_t LOT = 256;
    std::vector<double> g(LOT * static_cast<std::size_t>(facteur)), dr(g.size());
    for (std::size_t i = 0; i < trames; i += LOT) {
        const std::size_t n = std::min(LOT, trames - i), nh = n * static_cast<std::size_t>(facteur);
        std::copy_n(haut.g.begin() + static_cast<std::ptrdiff_t>(i * static_cast<std::size_t>(facteur)), nh, g.begin());
        std::copy_n(haut.d.begin() + static_cast<std::ptrdiff_t>(i * static_cast<std::size_t>(facteur)), nh, dr.begin());
        d.passer(g.data(), dr.data(), static_cast<int>(n), s.g.data() + i, s.d.data() + i);
    }
    return s;
}

banc::Son Paillasse::descendre(const banc::Signal& haut) const {
    banc::Son s;
    s.g = s.d = haut;
    s.frequence = ctx_.frequence_haute;
    return descendre(s);
}

banc::Signal scie(double hz, double amplitude, double frequence, std::size_t n, double jusqu_a_hz) {
    banc::Signal s(n, 0.0);
    // Une scie de crête « amplitude » : la somme de ses harmoniques, de poids 2 / (π k), signes alternés.
    for (int k = 1; k * hz <= jusqu_a_hz; k++) {
        const double a = amplitude * 2 / (std::numbers::pi * k) * (k % 2 ? 1 : -1);
        // Une rotation par échantillon plutôt qu'un sinus : c'est mille fois par note.
        const double w = 2 * std::numbers::pi * k * hz / frequence;
        const double c = 2 * std::cos(w);
        double y1 = -std::sin(w), y2 = -std::sin(2 * w);
        for (std::size_t i = 0; i < n; i++) {
            const double y = c * y1 - y2;
            s[i] += a * y;
            y2 = y1;
            y1 = y;
        }
    }
    return s;
}

banc::Signal impulsion(double amplitude, std::size_t n) {
    banc::Signal s(n, 0.0);
    if (n > 0) s[0] = amplitude;
    return s;
}

std::complex<double> transformee(const banc::Signal& s, double frequence, double hz) {
    // La somme des s[n] e^(−j w n), en tournant d'un cran par échantillon.
    const double w = 2 * std::numbers::pi * hz / frequence;
    const std::complex<double> pas(std::cos(w), -std::sin(w));
    std::complex<double> tour(1, 0), somme(0, 0);
    for (std::size_t i = 0; i < s.size(); i++) {
        somme += s[i] * tour;
        tour *= pas;
        // La rotation perd un peu de sa longueur à chaque pas : on la refait juste de temps en temps.
        if ((i & 1023) == 1023) tour = std::polar(1.0, -w * static_cast<double>(i + 1));
    }
    return somme;
}

double reste_db(const banc::Signal& s) {
    double crete = 0, fin = 0;
    for (std::size_t i = 0; i < s.size(); i++) {
        crete = std::max(crete, std::fabs(s[i]));
        if (i >= s.size() - s.size() / 100) fin = std::max(fin, std::fabs(s[i]));
    }
    return crete > 0 ? banc::en_db(fin / crete) : banc::SILENCE_DB;
}

}  // namespace atelier::essais_filtres
