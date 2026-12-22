// TakoTakt Atelier : les sons de batterie de la DS, tels quels (voir son_ds.h). Chaque boucle est celle de
// source/coeur/batterie.arm.c, qui dit ce qu'elle fait et pourquoi.
#include "batterie/son_ds.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <numbers>

namespace atelier::batterie {

namespace {

constexpr std::int32_t UN = 1 << 30;
constexpr double PI = std::numbers::pi;
constexpr std::int32_t CRETE = 26000;

enum { KICK, CAISSE, CHARLEY };

constexpr double FACTEUR[FAMILLES][MODELES_DS] = {{1.0, 1.6, 0.6, 1.0}, {1.0, 0.8, 0.35, 1.2}, {1.0, 0.8, 1.2, 3.0}};
constexpr double METAL[6] = {205.3, 304.4, 369.6, 522.7, 540.0, 800.0};

// La table de sinus de la DS (T_SINUS), remplie avant tout fil du son.
const std::array<std::int16_t, 1024> SINUS = [] {
    std::array<std::int16_t, 1024> t{};
    for (int i = 0; i < 1024; i++) t[static_cast<std::size_t>(i)] = static_cast<std::int16_t>(32767.0 * std::sin(2.0 * PI * i / 1024.0));
    return t;
}();

inline std::int32_t mul30(std::int32_t a, std::int32_t b) noexcept { return static_cast<std::int32_t>((static_cast<std::int64_t>(a) * b) >> 30); }
inline std::int32_t mul15(std::int32_t a, std::int32_t b) noexcept { return static_cast<std::int32_t>((static_cast<std::int64_t>(a) * b) >> 15); }
inline std::int32_t douce(std::int32_t x) noexcept {
    x = std::clamp(x, -49152, 49152);
    const auto x3 = static_cast<std::int32_t>((static_cast<std::int64_t>(x) * x * x) >> 30);
    return x - x3 * 4 / 27;
}
inline std::uint32_t tirer(std::uint32_t& etat) noexcept {
    std::uint32_t x = etat;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    etat = x != 0 ? x : 0x9E3779B9u;
    return etat;
}
inline std::int32_t sinus(std::uint32_t ph) noexcept {
    const std::uint32_t i = ph >> 22;
    const std::int32_t a = SINUS[i], b = SINUS[(i + 1) & 1023];
    return a + (((b - a) * static_cast<std::int32_t>((ph >> 6) & 0xFFFF)) >> 16);
}
inline std::int32_t metal(std::uint32_t* phs, const std::uint32_t* incs) noexcept {
    std::int32_t m = 0;
    for (int j = 0; j < 6; j++) {
        phs[j] += incs[j];
        m += static_cast<std::int32_t>(phs[j]) < 0 ? 5000 : -5000;
    }
    return m;
}

std::int32_t decroissance(double s) noexcept { return static_cast<std::int32_t>(std::pow(0.001, 1.0 / (s * FREQ_CALCUL_DS)) * UN); }
std::int32_t constante(double s) noexcept { return static_cast<std::int32_t>(std::exp(-1.0 / (s * FREQ_CALCUL_DS)) * UN); }
std::uint32_t increment(double f) noexcept { return static_cast<std::uint32_t>(f / FREQ_CALCUL_DS * 4294967296.0); }
std::int32_t coef_haut(double fc) noexcept { return static_cast<std::int32_t>(32768.0 / (1.0 + 2.0 * PI * fc / FREQ_CALCUL_DS)); }
std::int32_t coef_bas(double fc) noexcept { return static_cast<std::int32_t>(32768.0 * (1.0 - std::exp(-2.0 * PI * fc / FREQ_CALCUL_DS))); }
std::int32_t q15(double x) noexcept { return static_cast<std::int32_t>(32768.0 * x); }

}  // namespace

double secondes_ds(int famille, int modele, int declin) noexcept [[clang::nonblocking]] {
    const double x = declin / 127.0;
    double s = 0;
    switch (famille) {
        case KICK: s = 0.08 * std::pow(10.0, x); break;
        case CAISSE: s = 0.06 * std::pow(10.0, x); break;
        default: s = 0.025 * std::pow(24.0, x); break;
    }
    s *= FACTEUR[famille][modele];
    const double max = SON_DS_MAX / FREQ_CALCUL_DS;
    return s < 0.02 ? 0.02 : (s > max ? max : s);
}

double hertz_ds(int famille, int modele, int accord) noexcept [[clang::nonblocking]] {
    const double x = accord / 127.0, o = (accord - 64) / 64.0;
    if (famille == KICK) return 30.0 * std::pow(4.0, x);
    if (famille == CAISSE) {
        switch (modele) {
            case 1: return 1200.0 * std::pow(2.0, o);
            case 2: return 800.0 * std::pow(2.0, o);
            case 3: return 100.0 * std::pow(2.8, x);
            default: return 120.0 * std::pow(2.83, x);
        }
    }
    switch (modele) {
        case 1: return 6000.0 * std::pow(2.0, o);
        case 2: return 5000.0 * std::pow(2.0, o * 0.67);
        case 3: return 3000.0 * std::pow(2.0, o);
        default: return 7000.0 * std::pow(2.0, (accord - 64) / 127.0);
    }
}

void CalculDs::commencer(const SonDs& son, std::int16_t* ou) noexcept [[clang::nonblocking]] {
    son_ = son;
    ou_ = ou;
    fait_ = 0;
    crete_ = 1;
    e_ = Etat{};
    Etat& e = e_;
    const int a = son.accord, t = son.timbre;
    const double s = secondes_ds(son.famille, son.modele, son.declin), f = hertz_ds(son.famille, son.modele, a), tt = t / 127.0;
    n_ = std::clamp(static_cast<int>(s * FREQ_CALCUL_DS), 64, SON_DS_MAX);
    e.r = decroissance(s);
    switch (son.famille * MODELES_DS + son.modele) {
        case KICK * MODELES_DS + 0:
        case KICK * MODELES_DS + 1:
        case KICK * MODELES_DS + 2:
        case KICK * MODELES_DS + 3: {
            constexpr double RAPPORT[MODELES_DS] = {9.0, 2.0, 4.0, 4.0}, TAU[MODELES_DS] = {0.02, 0.05, 0.01, 0.02};
            const double rapport = RAPPORT[son.modele];
            e.inc1 = increment(f);
            e.sup1 = static_cast<std::int32_t>(e.inc1 * (son.modele <= 1 ? rapport * tt : rapport));
            e.rp = constante(TAU[son.modele]);
            e.clic = son.modele == 2 ? static_cast<std::int32_t>(32767.0 * (0.2 + 0.8 * tt)) : 0;
            e.rc = constante(0.0015);
            e.ah = coef_haut(1500.0);
            e.pousse = son.modele == 3 ? static_cast<std::int32_t>(4096.0 * (1.0 + 7.0 * tt)) : 0;
            e.hasard = 0x6A09E667u;
            break;
        }
        case CAISSE * MODELES_DS + 1:
            e.ah = coef_haut(f * 0.5);
            e.bl = coef_bas(f * 2.0);
            e.rc = constante(0.004);
            e.r2 = decroissance(s > 0.05 ? s - 0.02 : 0.03);
            e.g1 = static_cast<std::int32_t>(32768.0 * (0.3 + 0.7 * t / 127.0));
            e.hasard = 0xBB67AE85u;
            break;
        case CAISSE * MODELES_DS + 2:
            e.inc1 = increment(f);
            e.inc2 = increment(f * 2.3);
            e.g2 = static_cast<std::int32_t>(32768.0 * t / 127.0);
            e.r2 = mul30(e.r, e.r);
            e.rc = constante(0.001);
            e.ah = coef_haut(3000.0);
            e.hasard = 0x3C6EF372u;
            break;
        case CAISSE * MODELES_DS + 3:
            e.inc1 = increment(f);
            e.inc2 = increment(f * 1.6);
            e.sup1 = static_cast<std::int32_t>(e.inc1 * 0.3);
            e.sup2 = static_cast<std::int32_t>(e.inc2 * 0.3);
            e.rp = constante(0.015);
            e.rc = decroissance(s * 0.7 > 0.05 ? s * 0.7 : 0.05);
            e.g1 = static_cast<std::int32_t>(32768.0 * (0.2 + 0.7 * t / 127.0));
            e.g2 = static_cast<std::int32_t>(32768.0 * (1.0 - 0.6 * t / 127.0));
            e.ah = coef_haut(1500.0);
            e.bl = coef_bas(6000.0);
            e.hasard = 0xA54FF53Au;
            break;
        case CAISSE * MODELES_DS + 0:
            e.inc1 = increment(f);
            e.sup1 = static_cast<std::int32_t>(e.inc1 * 0.6);
            e.rp = constante(0.01);
            e.rc = decroissance(s * 0.5 > 0.04 ? s * 0.5 : 0.04);
            e.g1 = static_cast<std::int32_t>(32768.0 * (0.25 + 0.75 * t / 127.0));
            e.g2 = static_cast<std::int32_t>(32768.0 * (1.0 - 0.7 * t / 127.0));
            e.ah = coef_haut(1000.0);
            e.bl = coef_bas(8000.0);
            e.hasard = 0x2545F491u;
            break;
        case CHARLEY * MODELES_DS + 1:
            e.ah = coef_haut(f);
            e.bl = coef_bas(8000.0 + 7000.0 * t / 127.0);
            e.hasard = 0x510E527Fu;
            break;
        case CHARLEY * MODELES_DS + 2:
            e.ah = coef_haut(f * 0.7);
            e.bl = coef_bas(f * 1.4);
            e.na = std::min(static_cast<int>(FREQ_CALCUL_DS * (0.005 + 0.035 * t / 127.0)), n_ / 2);
            e.hasard = 0x9B05688Cu;
            break;
        case CHARLEY * MODELES_DS + 3:
            for (int j = 0; j < 6; j++) e.incs[j] = increment(METAL[j] * std::pow(2.0, (a - 64) / 64.0));
            e.inc1 = increment(f);
            e.g1 = static_cast<std::int32_t>(32768.0 * (0.15 + 0.6 * t / 127.0));
            e.ah = coef_haut(3500.0);
            break;
        default:
            for (int j = 0; j < 6; j++) e.incs[j] = increment(METAL[j] * std::pow(2.0, (a - 64) / 64.0));
            e.g1 = q15(1.0 - t / 127.0);
            e.g2 = static_cast<std::int32_t>(32768.0 * t / 127.0);
            e.ah = coef_haut(f);
            e.hasard = 0x9E3779B9u;
            break;
    }
}

void CalculDs::rendre(int de, int a) noexcept [[clang::nonblocking]] {
    Etat e = e_;
    std::int16_t* s = ou_;
    auto ecrire = [s](int i, std::int32_t v, std::int32_t bas) { s[i] = static_cast<std::int16_t>(std::clamp(v, bas, 32767)); };
    // Le bruit par un passe-haut, puis un passe-bas d'un pôle.
    auto bande = [&e](std::int32_t x) {
        e.hp = mul15(e.hp + x - e.prec, e.ah);
        e.prec = x;
        e.lp += mul15(e.hp - e.lp, e.bl);
    };
    switch (son_.famille * MODELES_DS + son_.modele) {
        case KICK * MODELES_DS + 0:
        case KICK * MODELES_DS + 1:
        case KICK * MODELES_DS + 2:
        case KICK * MODELES_DS + 3:
            for (int i = de; i < a; i++) {
                std::int32_t v = mul30(sinus(e.ph1), e.env);
                if (e.clic != 0) {
                    const std::int32_t x = static_cast<std::int32_t>(tirer(e.hasard)) >> 17;
                    e.hp = mul15(e.hp + x - e.prec, e.ah);
                    e.prec = x;
                    v += mul15(mul30(e.hp, e.envc), e.clic) * 2;
                    e.envc = mul30(e.envc, e.rc);
                }
                if (e.pousse != 0) v = douce((v * e.pousse) >> 12);
                ecrire(i, v, -32767);
                e.ph1 += e.inc1 + static_cast<std::uint32_t>(mul30(e.sup1, e.envp));
                e.envp = mul30(e.envp, e.rp);
                e.env = mul30(e.env, e.r);
            }
            break;
        case CAISSE * MODELES_DS + 1: {
            constexpr int ECART = 327;
            for (int i = de; i < a; i++) {
                if (i == 0 || i == ECART || i == 2 * ECART) e.eclat = UN;
                if (i == 2 * ECART) e.traine = UN;
                bande(static_cast<std::int32_t>(tirer(e.hasard)) >> 17);
                const std::int32_t v = mul30(e.lp, e.eclat) + mul15(mul30(e.lp, e.traine), e.g1);
                ecrire(i, v * 2, -32767);
                e.eclat = mul30(e.eclat, e.rc);
                e.traine = mul30(e.traine, e.r2);
            }
            break;
        }
        case CAISSE * MODELES_DS + 2:
            for (int i = de; i < a; i++) {
                const std::int32_t x = static_cast<std::int32_t>(tirer(e.hasard)) >> 17;
                e.hp = mul15(e.hp + x - e.prec, e.ah);
                e.prec = x;
                const std::int32_t v = mul30(sinus(e.ph1), e.env) + mul15(mul30(sinus(e.ph2), e.env2), e.g2) + mul30(e.hp, e.envc) * 2;
                ecrire(i, v >> 1, -32767);
                e.ph1 += e.inc1;
                e.ph2 += e.inc2;
                e.env = mul30(e.env, e.r);
                e.env2 = mul30(e.env2, e.r2);
                e.envc = mul30(e.envc, e.rc);
            }
            break;
        case CAISSE * MODELES_DS + 3:
            for (int i = de; i < a; i++) {
                bande(static_cast<std::int32_t>(tirer(e.hasard)) >> 17);
                const std::int32_t corps = mul15(mul30((sinus(e.ph1) + sinus(e.ph2)) >> 1, e.envc), e.g2);
                const std::int32_t bruit = mul15(mul30(e.lp, e.env), e.g1) * 2;
                ecrire(i, (corps + bruit) >> 1, -32767);
                e.ph1 += e.inc1 + static_cast<std::uint32_t>(mul30(e.sup1, e.envp));
                e.ph2 += e.inc2 + static_cast<std::uint32_t>(mul30(e.sup2, e.envp));
                e.envp = mul30(e.envp, e.rp);
                e.envc = mul30(e.envc, e.rc);
                e.env = mul30(e.env, e.r);
            }
            break;
        case CAISSE * MODELES_DS + 0:
            for (int i = de; i < a; i++) {
                bande(static_cast<std::int32_t>(tirer(e.hasard)) >> 17);
                const std::int32_t corps = mul15(mul30(sinus(e.ph1), e.envc), e.g2);
                const std::int32_t bruit = mul15(mul30(e.lp, e.env), e.g1) * 2;
                ecrire(i, (corps + bruit) >> 1, -32768);
                e.ph1 += e.inc1 + static_cast<std::uint32_t>(mul30(e.sup1, e.envp));
                e.envp = mul30(e.envp, e.rp);
                e.envc = mul30(e.envc, e.rc);
                e.env = mul30(e.env, e.r);
            }
            break;
        case CHARLEY * MODELES_DS + 1:
            for (int i = de; i < a; i++) {
                const std::int32_t x = static_cast<std::int32_t>(tirer(e.hasard)) >> 16;
                e.h1 = mul15(e.h1 + x - e.p1, e.ah);
                e.p1 = x;
                e.h2 = mul15(e.h2 + e.h1 - e.p2, e.ah);
                e.p2 = e.h1;
                e.lp += mul15(e.h2 - e.lp, e.bl);
                ecrire(i, mul30(e.lp, e.env) >> 1, -32767);
                e.env = mul30(e.env, e.r);
            }
            break;
        case CHARLEY * MODELES_DS + 2:
            for (int i = de; i < a; i++) {
                bande(static_cast<std::int32_t>(tirer(e.hasard)) >> 16);
                std::int32_t v = mul30(e.lp, e.env);
                if (i < e.na) v = v * i / e.na;
                ecrire(i, v, -32767);
                e.env = mul30(e.env, e.r);
            }
            break;
        case CHARLEY * MODELES_DS + 3:
            for (int i = de; i < a; i++) {
                const std::int32_t m = metal(e.phs, e.incs);
                e.h1 = mul15(e.h1 + m - e.p1, e.ah);
                e.p1 = m;
                const std::int32_t v = mul30(e.h1, e.env) + mul15(mul30(sinus(e.ph1), e.env), e.g1);
                ecrire(i, v >> 1, -32767);
                e.ph1 += e.inc1;
                e.env = mul30(e.env, e.r);
            }
            break;
        default:
            for (int i = de; i < a; i++) {
                const std::int32_t m = metal(e.phs, e.incs);
                const std::int32_t x = static_cast<std::int32_t>(tirer(e.hasard)) >> 16;
                const std::int32_t src = mul15(m, e.g1) + mul15(x, e.g2);
                e.h1 = mul15(e.h1 + src - e.p1, e.ah);
                e.p1 = src;
                e.h2 = mul15(e.h2 + e.h1 - e.p2, e.ah);
                e.p2 = e.h1;
                ecrire(i, mul30(e.h2, e.env) >> 1, -32768);
                e.env = mul30(e.env, e.r);
            }
            break;
    }
    e_ = e;
    std::int32_t crete = crete_;
    for (int i = de; i < a; i++) crete = std::max(crete, std::abs(static_cast<std::int32_t>(s[i])));
    crete_ = crete;
}

bool CalculDs::avancer(int trames) noexcept [[clang::nonblocking]] {
    while (trames > 0 && fait_ < 2 * n_) {
        if (fait_ < n_) {
            const int k = std::min(trames, n_ - fait_);
            rendre(fait_, fait_ + k);
            fait_ += k;
            trames -= k;
            // Tous à la même crête, au plus seize fois plus fort.
            if (fait_ == n_) gain_ = static_cast<std::int32_t>(std::min<std::int64_t>((static_cast<std::int64_t>(CRETE) << 16) / crete_, 16 << 16));
        } else {
            const int de = fait_ - n_, k = std::min(trames, n_ - de);
            for (int i = de; i < de + k; i++) {
                auto v = static_cast<std::int32_t>((static_cast<std::int64_t>(ou_[i]) * gain_) >> 16);
                if (i >= n_ - 64) v = v * (n_ - i) / 64;
                ou_[i] = static_cast<std::int16_t>(std::clamp(v, -32767, 32767));
            }
            fait_ += k;
            trames -= k;
        }
    }
    return pret();
}

}  // namespace atelier::batterie
