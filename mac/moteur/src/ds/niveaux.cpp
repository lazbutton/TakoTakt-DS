// TakoTakt Atelier : les niveaux de chaque piste de la console DS (voir niveaux.h).
#include "ds/niveaux.h"

#include <algorithm>
#include <cstddef>
#include <cstdlib>
#include <cstring>

extern "C" {
#include "synthe_interne.h"
}

namespace atelier::ds {

namespace {

// L'état du synthé, moins ses deux grands tampons : le son des fûts, que rien ne modifie en rendant ;
// et l'écho, dont un bloc n'écrit que BLOC mots.
constexpr std::size_t AVANT_ECHO = offsetof(synthe_t, echo);
constexpr std::size_t APRES_ECHO = offsetof(synthe_t, echo_pos);
constexpr std::size_t AVANT_FUTS = offsetof(synthe_t, bat_son);
constexpr std::size_t APRES_FUTS = offsetof(synthe_t, bat_long);

struct Note {
    std::array<std::byte, AVANT_ECHO> a;
    std::array<std::byte, AVANT_FUTS - APRES_ECHO> b;
    std::array<std::byte, sizeof(synthe_t) - APRES_FUTS> c;
    std::array<voix_t, VOIX_MAX> voix;
    std::array<std::uint32_t, BLOC> echo;

    static std::byte* octets() { return reinterpret_cast<std::byte*>(&S); }

    void prendre() {
        std::memcpy(a.data(), octets(), a.size());
        std::memcpy(b.data(), octets() + APRES_ECHO, b.size());
        std::memcpy(c.data(), octets() + APRES_FUTS, c.size());
        std::copy_n(S.voix, voix.size(), voix.begin());
        for (std::size_t i = 0; i < echo.size(); i++) echo[i] = S.echo[place(i)];
    }
    void remettre() const {
        std::memcpy(octets(), a.data(), a.size());
        std::memcpy(octets() + APRES_ECHO, b.data(), b.size());
        std::memcpy(octets() + APRES_FUTS, c.data(), c.size());
        std::copy(voix.begin(), voix.end(), S.voix);
        for (std::size_t i = 0; i < echo.size(); i++) S.echo[place(i)] = echo[i];
    }
    static std::size_t place(std::size_t i) { return (static_cast<std::size_t>(S.echo_pos) + i) & (ECHO_MAX - 1); }
};

// Le passe-haut de sortie de la DS (5 Hz) garde une mémoire : chaque piste seule a la sienne.
struct PasseHaut {
    std::int32_t xg = 0, xd = 0, yg = 0, yd = 0;
};

void compter(const std::int16_t* bloc, std::array<Mesures::Cote, 2>& t) {
    for (std::size_t c = 0; c < 2; c++) {
        int crete = 0;
        std::int64_t somme = 0;
        for (std::size_t i = 0; i < BLOC; i++) {
            int x = bloc[2 * i + c];
            crete = std::max(crete, std::abs(x));
            somme += static_cast<std::int64_t>(x) * x;
        }
        t[c].crete = std::max(t[c].crete, crete / 32768.0);
        t[c].energie += static_cast<double>(somme) / (32768.0 * 32768.0);
    }
}

constexpr int SANS_PISTE = -1;

}  // namespace

struct NiveauxDS::Etat {
    Note note;
    std::array<PasseHaut, TRANCHES_DS + NB_FUTS> passe_haut{};

    // Un bloc avec les voix d'une seule piste (ou aucune), ces fûts-là, et l'écho ou non.
    void seule(int piste, unsigned futs, bool echo, PasseHaut& ph, std::int16_t* sortie) {
        for (int i = 0; i < VOIX_MAX; i++)
            if (S.voix[i].piste != piste) S.voix[i].etat = VOIX_LIBRE;
        for (int f = 0; f < NB_FUTS; f++)
            if ((futs >> f & 1) == 0) S.bat_pos[f] = S.bat_long[f];
        if (!echo) S.echo_niveau = S.echo_niveau_q = 0;
        S.dc_xg = ph.xg;
        S.dc_xd = ph.xd;
        S.dc_yg = ph.yg;
        S.dc_yd = ph.yd;
        synthe_bloc(sortie);
        ph = {S.dc_xg, S.dc_xd, S.dc_yg, S.dc_yd};
        note.remettre();
    }
};

NiveauxDS::NiveauxDS() : e_(std::make_unique<Etat>()), prise_(std::make_unique<PriseDS>()) {}
NiveauxDS::~NiveauxDS() = default;

void PriseDS::ecrire(int son, const std::int16_t* bloc) {
    auto& t = t_[static_cast<std::size_t>(son)];
    const auto ici = static_cast<std::size_t>(ecrites_.load(std::memory_order_relaxed));
    for (std::size_t i = 0; i < BLOC; i++)
        t[(ici + i) & (TAILLE - 1)].store(bloc != nullptr ? static_cast<float>(bloc[2 * i] + bloc[2 * i + 1]) / 65536.0f : 0.0f, std::memory_order_relaxed);
}

bool PriseDS::lire(int son, std::uint64_t fin, float* sortie, std::size_t n) const {
    const std::uint64_t ici = ecrites();
    if (son < 0 || son >= SONS || n > TAILLE / 2 || fin > ici || fin < n || fin + TAILLE / 2 < ici + n) return false;
    const auto& t = t_[static_cast<std::size_t>(son)];
    for (std::size_t i = 0; i < n; i++) sortie[i] = t[(static_cast<std::size_t>(fin) - n + i) & (TAILLE - 1)].load(std::memory_order_relaxed);
    return true;
}

void Mesures::ajouter(const Mesures& autres) {
    for (std::size_t t = 0; t < tranches.size(); t++)
        for (std::size_t c = 0; c < 2; c++) {
            tranches[t][c].crete = std::max(tranches[t][c].crete, autres.tranches[t][c].crete);
            tranches[t][c].energie += autres.tranches[t][c].energie;
        }
    for (std::size_t f = 0; f < futs.size(); f++) futs[f] = std::max(futs[f], autres.futs[f]);
    trames += autres.trames;
}

void NiveauxDS::mesurer(const std::int16_t* bloc, Mesures& m) {
    m.trames += BLOC;
    compter(bloc, m.tranches[GENERAL_DS]);

    std::array<bool, NB_PISTES> sonne{};
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE && S.voix[i].piste < NB_PISTES) sonne[S.voix[i].piste] = true;
    unsigned futs = 0;
    for (int f = 0; f < NB_FUTS; f++)
        if (S.bat_pos[f] < S.bat_long[f]) futs |= 1u << f;
    bool echo = S.echo_calme < ECHO_MAX;

    std::int16_t seul[2 * BLOC];
    const bool prise = prise_->voulue();
    auto noter = [&](std::size_t son, bool joue) {
        if (prise) prise_->ecrire(static_cast<int>(son), joue ? seul : nullptr);
    };
    e_->note.prendre();
    for (std::size_t p = 0; p < NB_PISTES; p++) {
        if (!sonne[p]) {
            e_->passe_haut[p] = {};
        } else {
            e_->seule(static_cast<int>(p), 0, false, e_->passe_haut[p], seul);
            compter(seul, m.tranches[p]);
        }
        noter(p, sonne[p]);
    }
    if (futs != 0) {
        e_->seule(SANS_PISTE, futs, false, e_->passe_haut[BATTERIE_DS], seul);
        compter(seul, m.tranches[BATTERIE_DS]);
    } else {
        e_->passe_haut[BATTERIE_DS] = {};
    }
    noter(BATTERIE_DS, futs != 0);
    for (std::size_t f = 0; f < NB_FUTS; f++) {
        PasseHaut& ph = e_->passe_haut[TRANCHES_DS + f];
        if ((futs >> f & 1) == 0) {
            ph = {};
            continue;
        }
        std::array<Mesures::Cote, 2> c{};
        e_->seule(SANS_PISTE, 1u << f, false, ph, seul);
        compter(seul, c);
        m.futs[f] = std::max({m.futs[f], c[0].crete, c[1].crete});
    }
    if (echo) {
        e_->seule(SANS_PISTE, 0, true, e_->passe_haut[RETOUR_ECHO_DS], seul);
        compter(seul, m.tranches[RETOUR_ECHO_DS]);
    } else {
        e_->passe_haut[RETOUR_ECHO_DS] = {};
    }
    noter(RETOUR_ECHO_DS, echo);
    if (prise) prise_->avancer();
}

void NiveauxDS::separer(std::array<Bloc, PriseDS::SONS>& sons) {
    std::array<bool, NB_PISTES> sonne{};
    for (int i = 0; i < VOIX_MAX; i++)
        if (S.voix[i].etat != VOIX_LIBRE && S.voix[i].piste < NB_PISTES) sonne[S.voix[i].piste] = true;
    unsigned futs = 0;
    for (int f = 0; f < NB_FUTS; f++)
        if (S.bat_pos[f] < S.bat_long[f]) futs |= 1u << f;
    e_->note.prendre();
    for (std::size_t p = 0; p < NB_PISTES; p++) {
        sons[p].fill(0);
        if (sonne[p]) e_->seule(static_cast<int>(p), 0, false, e_->passe_haut[p], sons[p].data());
        else e_->passe_haut[p] = {};
    }
    sons[BATTERIE_DS].fill(0);
    if (futs != 0) e_->seule(SANS_PISTE, futs, false, e_->passe_haut[BATTERIE_DS], sons[BATTERIE_DS].data());
    else e_->passe_haut[BATTERIE_DS] = {};
    sons[RETOUR_ECHO_DS].fill(0);
    if (S.echo_calme < ECHO_MAX) e_->seule(SANS_PISTE, 0, true, e_->passe_haut[RETOUR_ECHO_DS], sons[RETOUR_ECHO_DS].data());
    else e_->passe_haut[RETOUR_ECHO_DS] = {};
}

void NiveauxDS::repartir(const std::int16_t* melange, std::array<Bloc, PriseDS::SONS>& sons) {
    for (std::size_t i = 0; i < 2 * BLOC; i++) {
        int somme = 0, poids = 0;
        for (const Bloc& s : sons) {
            somme += s[i];
            poids += std::abs(static_cast<int>(s[i]));
        }
        int reste = melange[i] - somme;
        // Chacune prend sa part de ce qui reste, la dernière le solde : rien ne se perd en arrondis.
        for (Bloc& s : sons) {
            const int a = std::abs(static_cast<int>(s[i]));
            if (a == 0) continue;
            const int part = static_cast<int>(static_cast<std::int64_t>(reste) * a / poids);
            const int v = std::clamp(s[i] + part, -32768, 32767);
            reste -= v - s[i];
            poids -= a;
            s[i] = static_cast<std::int16_t>(v);
        }
        // Rien ne jouait à cet instant : un arrondi du mélange, que prend l'écho.
        sons[RETOUR_ECHO_DS][i] = static_cast<std::int16_t>(std::clamp(sons[RETOUR_ECHO_DS][i] + reste, -32768, 32767));
    }
}

}  // namespace atelier::ds
