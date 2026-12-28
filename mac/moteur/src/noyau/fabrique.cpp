// TakoTakt Atelier : la fabrique des modules (voir modules.h).
#include <array>
#include <atomic>
#include <cstddef>
#include <vector>

#include "noyau/modules.h"

namespace atelier::fabrique {

namespace {

template <typename F>
struct Rangs {
    struct Un {
        int rang;
        F f;
    };
    std::vector<Un> tous;

    void ajouter(int rang, F f) { tous.push_back({rang, f}); }
    // Le plus haut rang ; les exemples seuls si on les demande.
    F choisir(bool exemples) const {
        const Un* pris = nullptr;
        for (const Un& u : tous) {
            if (exemples && u.rang != EXEMPLE) continue;
            if (pris == nullptr || u.rang > pris->rang) pris = &u;
        }
        return pris != nullptr ? pris->f : nullptr;
    }
};

struct Source {
    Rangs<FaitSource> qui;
    Rangs<Niveau> niveau;
};

// Rangés dans une fonction : prêts avant la première inscription, quel que soit l'ordre des fichiers.
struct Tout {
    Rangs<FaitOscillateur> oscillateurs;
    Rangs<FaitFiltre> filtres;
    Rangs<FaitInstrument> batteries;
    std::array<Source, SOURCES> sources;
    std::array<FaitEffet, 256> effets{};
};

Tout& tout() {
    static Tout t;
    return t;
}

std::atomic<bool> exemples{false};

}  // namespace

Inscription::Inscription(int rang, FaitOscillateur f) { tout().oscillateurs.ajouter(rang, f); }
Inscription::Inscription(int rang, FaitFiltre f) { tout().filtres.ajouter(rang, f); }
Inscription::Inscription(int rang, std::uint8_t numero, Niveau niveau, FaitSource f) {
    if (numero >= SOURCES) return;
    tout().sources[numero].qui.ajouter(rang, f);
    tout().sources[numero].niveau.ajouter(rang, niveau);
}
Inscription::Inscription(std::uint8_t sorte, FaitEffet f) { tout().effets[sorte] = f; }
Inscription::Inscription(int rang, FaitInstrument f) { tout().batteries.ajouter(rang, f); }

int inscrits() {
    const Tout& t = tout();
    std::size_t n = t.oscillateurs.tous.size() + t.filtres.tous.size() + t.batteries.tous.size();
    for (const Source& s : t.sources) n += s.qui.tous.size();
    for (const FaitEffet f : t.effets) n += f != nullptr ? 1 : 0;
    return static_cast<int>(n);
}

std::unique_ptr<Oscillateur> oscillateur() {
    FaitOscillateur f = tout().oscillateurs.choisir(exemples.load());
    return f != nullptr ? f() : nullptr;
}

std::unique_ptr<Filtre> filtre() {
    FaitFiltre f = tout().filtres.choisir(exemples.load());
    return f != nullptr ? f() : nullptr;
}

std::unique_ptr<SourceModulation> source(std::uint8_t numero) {
    if (numero >= SOURCES) return nullptr;
    FaitSource f = tout().sources[numero].qui.choisir(exemples.load());
    return f != nullptr ? f(numero) : nullptr;
}

Niveau niveau_de(std::uint8_t numero) {
    if (numero >= SOURCES) return Niveau::piste;
    const Source& s = tout().sources[numero];
    const bool ex = exemples.load();
    const Rangs<Niveau>::Un* pris = nullptr;
    for (const auto& u : s.niveau.tous) {
        if (ex && u.rang != EXEMPLE) continue;
        if (pris == nullptr || u.rang > pris->rang) pris = &u;
    }
    return pris != nullptr ? pris->f : Niveau::piste;
}

std::unique_ptr<Effet> effet(std::uint8_t sorte) {
    FaitEffet f = tout().effets[sorte];
    return f != nullptr ? f() : nullptr;
}

std::unique_ptr<Instrument> batterie() {
    FaitInstrument f = tout().batteries.choisir(exemples.load());
    return f != nullptr ? f() : nullptr;
}

void exemples_seulement(bool oui) { exemples.store(oui); }

FaitEffet remplacer_effet(std::uint8_t sorte, FaitEffet f) {
    FaitEffet avant = tout().effets[sorte];
    tout().effets[sorte] = f;
    return avant;
}

}  // namespace atelier::fabrique
