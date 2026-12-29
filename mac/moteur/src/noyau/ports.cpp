// TakoTakt Atelier : les ports (voir ports.h).
#include "noyau/ports.h"

namespace atelier::ports {

namespace {

constexpr bool de_piste(reg::Portee p) noexcept {
    return p == reg::Portee::son || p == reg::Portee::piste || p == reg::Portee::tranche || p == reg::Portee::general;
}

// Parmi les réglages du registre (triés par code), le rang de celui-ci chez ceux de sa famille (les
// réglages de piste, ou ceux de fût) ; « jusqu_a » nul : leur nombre.
int rang_parmi(bool futs, const reg::Reglage* jusqu_a) noexcept [[clang::nonblocking]] {
    int n = 0;
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
        const reg::Reglage& r = reg::REGLAGES[i];
        if (&r == jusqu_a) return n;
        if (futs ? r.portee == reg::Portee::fut : de_piste(r.portee)) n++;
    }
    return n;
}

// Le réglage de ce rang dans sa famille.
const reg::Reglage* celui_de(bool futs, int rang) noexcept [[clang::nonblocking]] {
    int n = 0;
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
        const reg::Reglage& r = reg::REGLAGES[i];
        if (!(futs ? r.portee == reg::Portee::fut : de_piste(r.portee))) continue;
        if (n++ == rang) return &r;
    }
    return nullptr;
}

}  // namespace

int piste(std::uint16_t code) noexcept [[clang::nonblocking]] {
    const reg::Reglage* r = reg::trouver(code);
    return r == nullptr || !de_piste(r->portee) ? -1 : rang_parmi(false, r);
}
int nb_piste() noexcept [[clang::nonblocking]] { return rang_parmi(false, nullptr); }

int fut(std::uint16_t code) noexcept [[clang::nonblocking]] {
    const reg::Reglage* r = reg::trouver(code);
    return r == nullptr || r->portee != reg::Portee::fut ? -1 : rang_parmi(true, r);
}
int nb_fut() noexcept [[clang::nonblocking]] { return rang_parmi(true, nullptr); }

int effets(int emplacement) noexcept [[clang::nonblocking]] { return nb_piste() + emplacement * PAR_EMPLACEMENT; }
int macro(int rang) noexcept [[clang::nonblocking]] { return nb_piste() + RANGS_D_EFFET * PAR_EMPLACEMENT + rang; }
int futs(int f) noexcept [[clang::nonblocking]] {
    return nb_piste() + RANGS_D_EFFET * PAR_EMPLACEMENT + static_cast<int>(reg::nb::macros) + f * nb_fut();
}
int total() noexcept [[clang::nonblocking]] { return futs(FUTS); }

int de(const reg::Reglage& r, std::uint16_t rang) noexcept [[clang::nonblocking]] {
    switch (r.portee) {
        case reg::Portee::son:
        case reg::Portee::piste:
        case reg::Portee::tranche:
        case reg::Portee::general: return rang == 0 ? piste(r.code) : -1;
        case reg::Portee::effet: {
            if (rang >= RANGS_D_EFFET) return -1;
            const bool de_l_emplacement = (r.code >> 8) == reg::code_module::emplacement;
            const int n = effet(r.code) + (de_l_emplacement ? PAR_EFFET : 0);
            return n < (de_l_emplacement ? PAR_EMPLACEMENT : PAR_EFFET) ? effets(rang) + n : -1;
        }
        case reg::Portee::macro: return rang < reg::nb::macros && r.code == reg::id::macro_valeur ? macro(rang) : -1;
        case reg::Portee::fut: return rang < FUTS ? futs(rang) + fut(r.code) : -1;
        default: return -1;
    }
}

const reg::Reglage* reglage_de(int port, std::uint8_t sorte_effet) noexcept [[clang::nonblocking]] {
    const int pistes = nb_piste();
    if (port < 0 || port >= total()) return nullptr;
    if (port < pistes) return celui_de(false, port);
    if (port < macro(0)) {
        const int n = (port - pistes) % PAR_EMPLACEMENT;
        if (n >= PAR_EFFET) return reg::trouver(static_cast<std::uint16_t>(reg::code_module::emplacement * 256 + n - PAR_EFFET));
        return sorte_effet == 0 ? nullptr : reg::trouver(static_cast<std::uint16_t>(sorte_effet * 256 + n));
    }
    if (port < futs(0)) return reg::trouver(reg::id::macro_valeur);
    return celui_de(true, (port - futs(0)) % nb_fut());
}

}  // namespace atelier::ports
