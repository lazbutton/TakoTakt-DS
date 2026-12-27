// TakoTakt Atelier : ce que les essais des effets de couleur ajoutent au banc (voir outils_couleur.h).
#include "effets/couleur/outils_couleur.h"

#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <numbers>
#include <string_view>

namespace atelier::banc::couleur {

namespace {

constexpr double PI = std::numbers::pi;
using Complexe = std::complex<double>;

// Les niveaux d'une transformée de Fourier, de 0 à la moitié de la fréquence ; la taille est une puissance de 2.
std::vector<double> fourier_db(const Signal& s) {
    const std::size_t n = s.size();
    std::vector<Complexe> x(n);
    for (std::size_t i = 0, j = 0; i < n; i++) {
        x[j] = s[i];
        std::size_t bit = n >> 1;
        for (; bit != 0 && (j & bit) != 0; bit >>= 1) j ^= bit;
        j ^= bit;
    }
    for (std::size_t pas = 2; pas <= n; pas <<= 1)
        for (std::size_t k = 0; k < pas / 2; k++) {
            const Complexe w = std::polar(1.0, -2 * PI * static_cast<double>(k) / static_cast<double>(pas));
            for (std::size_t i = k; i < n; i += pas) {
                const Complexe a = x[i], b = x[i + pas / 2] * w;
                x[i] = a + b;
                x[i + pas / 2] = a - b;
            }
        }
    std::vector<double> db(n / 2 + 1);
    for (std::size_t k = 0; k < db.size(); k++) db[k] = en_db(std::abs(x[k]));
    return db;
}

}  // namespace

Reglages avec(Reglages r, const Reglages& plus) {
    r.insert(r.end(), plus.begin(), plus.end());
    return r;
}

std::vector<double> spectre_exact(const Signal& s) {
    if (s.size() < N_EXACT) return std::vector<double>(N_EXACT / 2 + 1, SILENCE_DB);
    std::vector<double> db = fourier_db(Signal(s.end() - N_EXACT, s.end()));
    for (double& v : db) v += en_db(2.0 / N_EXACT);
    return db;
}

int raie_impaire(double vers_hz, double frequence) { return std::max(1, 2 * static_cast<int>(vers_hz * N_EXACT / frequence / 2) + 1); }

Signal periodique(Onde onde, int raie, double amplitude, double frequence, std::size_t n) {
    // Un tour complet est calculé une fois, puis répété.
    Signal tour(N_EXACT, 0.0);
    const int harmoniques = onde == Onde::sinus ? 1 : static_cast<int>(20000 / (raie * frequence / N_EXACT));
    for (int h = 1; h <= harmoniques; h++)
        for (int i = 0; i < N_EXACT; i++)
            tour[static_cast<std::size_t>(i)] += amplitude * (onde == Onde::scie ? 0.6 : 1) / h *
                std::sin(2 * PI * static_cast<double>((static_cast<long long>(h) * raie * i) % N_EXACT) / N_EXACT);
    Signal s(n);
    for (std::size_t i = 0; i < n; i++) s[i] = tour[i % N_EXACT];
    return s;
}

Etrangeres etrangeres(const Signal& sortie, int raie, double frequence) {
    const std::vector<double> db = spectre_exact(sortie);
    Etrangeres e;
    double pire = SILENCE_DB;
    for (int k = 1; k <= static_cast<int>(20000.0 * N_EXACT / frequence); k++) {
        const double v = db[static_cast<std::size_t>(k)];
        if (k % raie == 0) e.forte_db = std::max(e.forte_db, v);
        else if (v > pire) {
            pire = v;
            e.pire_hz = k * frequence / N_EXACT;
        }
    }
    e.pire_db = std::max(SILENCE_DB, pire - e.forte_db);
    return e;
}

Etrangeres repliement_exact(const std::string& module, const Reglages& reglages, Onde onde, double hz, double amplitude, double frequence) {
    const int raie = raie_impaire(hz, frequence);
    // Le temps que les filtres les plus lents (la composante continue, à 3 Hz) aient fini de s'établir.
    const Signal s = periodique(onde, raie, amplitude, frequence, static_cast<std::size_t>(1.4 * frequence) + N_EXACT);
    return etrangeres(EffetNu(module, reglages, frequence).passer(des_deux(s, frequence)).g, raie, frequence);
}

Passage::Passage(const std::string& module, const Reglages& reglages, double frequence)
    : moteur_(std::make_unique<Atelier>(OptionsAtelier{frequence, 0, 1})), frequence_(frequence) {
    std::uint8_t sorte = 0;
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++)
        if (std::string_view(reg::REGLAGES[i].id).starts_with(module + ".")) sorte = static_cast<std::uint8_t>(reg::REGLAGES[i].code >> 8);
    moteur_->projet_debut();
    moteur_->poser_effet(GENERAL, 0, sorte);
    for (const auto& [id, valeur] : reglages) regler(id, valeur);
    moteur_->projet_fin();
    Signal rien(2 * TOUR * 16, 0.0);
    moteur_->ajouter(rien.data(), TOUR * 16);
}

Passage::~Passage() = default;

void Passage::regler(const std::string& id, double valeur) {
    const reg::Reglage* r = reg::trouver(std::string_view(id));
    if (r == nullptr) essais::echec(__FILE__, __LINE__, "pas de réglage « " + id + " »");
    else moteur_->regler(GENERAL, 0, r->code, valeur);
}

Son Passage::passer(const Son& entree) {
    const std::size_t n = entree.g.size() / TOUR * TOUR;
    Signal t(2 * n);
    for (std::size_t i = 0; i < n; i++) {
        t[2 * i] = entree.g[i];
        t[2 * i + 1] = entree.d[i];
    }
    moteur_->ajouter(t.data(), n);
    moteur_->ramasser();
    Son s;
    s.frequence = frequence_;
    s.g.resize(n);
    s.d.resize(n);
    for (std::size_t i = 0; i < n; i++) {
        s.g[i] = t[2 * i];
        s.d[i] = t[2 * i + 1];
    }
    return s;
}

EffetNu::EffetNu(const std::string& module, const Reglages& reglages, double frequence)
    : valeurs_(static_cast<std::size_t>(ports::PAR_EMPLACEMENT) * LOT_MAX, 0.0), vue_(static_cast<std::size_t>(ports::PAR_EMPLACEMENT)) {
    ctx.regler(frequence);
    ctx.graine = 1;
    for (std::size_t n = 0; n < vue_.size(); n++) vue_[n] = &valeurs_[n * LOT_MAX];
    std::uint8_t sorte = 0;
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
        const reg::Reglage& r = reg::REGLAGES[i];
        if (!std::string_view(r.id).starts_with(module + ".")) continue;
        sorte = static_cast<std::uint8_t>(r.code >> 8);
        regler(r.id, r.defaut);
    }
    for (const auto& [id, valeur] : reglages) regler(id, valeur);
    effet_ = fabrique::effet(sorte);
    effet_->preparer(ctx);
    effet_->vider();
}

EffetNu::~EffetNu() = default;

void EffetNu::regler(const std::string& id, double valeur) {
    const reg::Reglage* r = reg::trouver(std::string_view(id));
    if (r == nullptr) essais::echec(__FILE__, __LINE__, "pas de réglage « " + id + " »");
    else std::fill_n(&valeurs_[static_cast<std::size_t>(ports::effet(r->code)) * LOT_MAX], LOT_MAX, valeur);
}

Son EffetNu::passer(const Son& entree, int lot) {
    Son s = entree;
    const SansDenormaux sans;
    for (std::size_t i = 0; i < s.g.size();) {
        Lot l;
        l.n = static_cast<int>(std::min<std::size_t>(s.g.size() - i, lot > 0 ? static_cast<std::size_t>(lot) : 1 + hasard_.suivant() % LOT_MAX));
        ctx.noires = static_cast<double>(lues) * ctx.tempo / (60 * ctx.frequence);
        l.ctx = &ctx;
        l.nh = l.n * ctx.facteur;
        l.r = vue_.data();
        l.hauteur = hauteur;
        effet_->traiter(l, &s.g[i], &s.d[i]);
        i += static_cast<std::size_t>(l.n);
        lues += static_cast<std::uint64_t>(l.n);
        ctx.trame += static_cast<std::uint64_t>(l.n);
    }
    return s;
}

Son des_deux(const Signal& s, double frequence) {
    Son r;
    r.frequence = frequence;
    r.g = r.d = s;
    return r;
}

std::vector<double> reponse_db(const std::string& module, const Reglages& reglages, std::vector<double>& hz, double frequence) {
    constexpr std::size_t n = 65536;
    Signal impulsion(n, 0.0);
    impulsion[0] = 1;
    const std::vector<double> db = fourier_db(EffetNu(module, reglages, frequence).passer(des_deux(impulsion, frequence)).g);
    std::vector<double> r;
    for (double& f : hz) {
        const long k = std::lround(f * n / frequence);
        f = static_cast<double>(k) * frequence / n;
        r.push_back(db[static_cast<std::size_t>(k)]);
    }
    return r;
}

std::vector<Clic> clics(const std::string& module, const Reglages& reglages) {
    constexpr std::size_t TENU = 150 * TOUR, FENETRE = 40 * TOUR;      // 200 ms par état, 53 autour du changement
    std::vector<Clic> tous;
    Passage p(module, reglages);
    std::size_t phase = 0;
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
        const reg::Reglage& r = reg::REGLAGES[i];
        if (!std::string_view(r.id).starts_with(module + ".") || r.retire) continue;
        std::vector<double> valeurs;
        if (r.genre == reg::Genre::continu) valeurs = {r.min, r.max, r.defaut, r.min};
        else
            for (double v = r.min; v <= r.max; v++) {
                valeurs.push_back(v);
                valeurs.push_back(r.max + r.min - v);
            }
        Signal sortie;
        for (std::size_t e = 0; e <= valeurs.size(); e++) {
            p.regler(r.id, valeurs[e == 0 ? 0 : e - 1]);
            Signal morceau(TENU);
            for (double& v : morceau) v = 0.25 * std::sin(2 * PI * 110 * static_cast<double>(phase++ % 48000) / 48000);
            const Signal g = p.passer(des_deux(morceau)).g;
            sortie.insert(sortie.end(), g.begin(), g.end());
        }
        // Il reprend sa valeur de départ pour la suite.
        double depart = r.defaut;
        for (const auto& [id, valeur] : reglages)
            if (id == r.id) depart = valeur;
        p.regler(r.id, depart);
        auto bout = [&](std::size_t de, std::size_t a) { return Signal(sortie.begin() + static_cast<std::ptrdiff_t>(de), sortie.begin() + static_cast<std::ptrdiff_t>(a)); };
        for (std::size_t e = 2; e <= valeurs.size(); e++) {
            Clic c{r.id, valeurs[e - 2], valeurs[e - 1]};
            const std::size_t ou = e * TENU;
            const double crete = niveaux(bout(ou - FENETRE, ou + TENU)).crete_db;
            c.pendant_db = cassure_db(bout(ou, ou + FENETRE)) - crete;
            // Tout ce qui est établi, de part et d'autre : une onde qui bat (les deux porteuses de l'Anneau) ne montre
            // pas sa plus forte cassure à chaque tranche de 50 ms.
            c.etabli_db = std::max(cassure_db(bout(ou - TENU + FENETRE, ou)), cassure_db(bout(ou + FENETRE, ou + TENU))) - crete;
            tous.push_back(c);
        }
    }
    return tous;
}

}  // namespace atelier::banc::couleur
