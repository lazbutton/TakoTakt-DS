// TakoTakt Atelier : les sons de batterie de la DS, tels quels (voir son_ds.h). Chaque boucle est celle de
// source/coeur/batterie.arm.c, qui dit ce qu'elle fait et pourquoi.
#include "batterie/son_ds.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <iterator>
#include <new>
#include <numbers>

#include <fabrique.h>       // source/coeur

namespace atelier::batterie {

namespace {

constexpr std::int32_t UN = 1 << 30;
constexpr double PI = std::numbers::pi;
constexpr std::int32_t CRETE = 26000;

enum { KICK, CAISSE, CHARLEY };

constexpr double FACTEUR[FAMILLES][6] = {{1.0, 1.6, 0.6, 1.0, 1.0, 1.0}, {1.0, 0.8, 0.35, 1.2, 1.0, 1.0}, {1.0, 0.8, 1.2, 3.0, 1.0, 1.0}};
constexpr double METAL[6] = {205.3, 304.4, 369.6, 522.7, 540.0, 800.0};

// La table de sinus de la DS (T_SINUS), remplie avant tout fil du son.
const std::array<std::int16_t, 1024> SINUS = [] {
    std::array<std::int16_t, 1024> t{};
    for (int i = 0; i < 1024; i++) t[static_cast<std::size_t>(i)] = static_cast<std::int16_t>(32767.0 * std::sin(2.0 * PI * i / 1024.0));
    return t;
}();

// Sa tangente hyperbolique (T_TANH), Q12 → Q15 : la saturation des kicks Tek et Zap.
const std::array<std::int16_t, 258> TANH = [] {
    std::array<std::int16_t, 258> t{};
    for (std::size_t i = 0; i < t.size(); i++) t[i] = static_cast<std::int16_t>(32767.0 * std::tanh(static_cast<double>(i) / 64.0));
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
inline std::int32_t tanh_q(std::int32_t x) noexcept {
    const std::int32_t v = std::min(x < 0 ? -x : x, 16383);
    const auto i = static_cast<std::size_t>(v >> 6);
    const std::int32_t y = TANH[i] + (((TANH[i + 1] - TANH[i]) * (v & 63)) >> 6);
    return x < 0 ? -y : y;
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

static_assert(FAB_FREQ == FREQ_CALCUL_DS && FAB_FUTS == FAMILLES);
// (FAB_PREMIER, que le C ne sait pas dire constant : l'essai batterie_ds_echantillon_pour_echantillon le compare.)
static_assert(premiere_recette(KICK) + std::size(FAB_KICKS) == modeles_ds(KICK) && premiere_recette(CAISSE) + std::size(FAB_CAISSES) == modeles_ds(CAISSE) &&
              premiere_recette(CHARLEY) + std::size(FAB_CHARLEYS) == modeles_ds(CHARLEY) && modeles_ds(KICK) == MODELES_DS);

}  // namespace

double secondes_ds(int famille, int modele, int declin) noexcept [[clang::nonblocking]] {
    const double x = declin / 127.0;
    double s = 0;
    switch (famille) {
        case KICK: s = 0.08 * std::pow(10.0, x); break;
        case CAISSE: s = 0.06 * std::pow(10.0, x); break;
        default: s = 0.025 * std::pow(24.0, x); break;
    }
    const fab_recette_t* const recette = fab_recette(famille, modele);
    s *= recette != nullptr ? static_cast<double>(recette->duree) : FACTEUR[famille][modele];
    const double max = SON_DS_MAX / FREQ_CALCUL_DS;
    return s < 0.02 ? 0.02 : (s > max ? max : s);
}

double hertz_ds(int famille, int modele, int accord) noexcept [[clang::nonblocking]] {
    if (const fab_recette_t* const recette = fab_recette(famille, modele); recette != nullptr) return fab_hertz(famille, recette, accord);
    const double x = accord / 127.0, o = (accord - 64) / 64.0;
    if (famille == KICK) return 30.0 * std::pow(4.0, x);
    if (famille == CAISSE) {
        switch (modele) {
            case 1: return 1200.0 * std::pow(2.0, o);
            case 2: return 800.0 * std::pow(2.0, o);
            case 3: return 100.0 * std::pow(2.8, x);
            case 4: return 2800.0 * std::pow(4.0, x);
            default: return 120.0 * std::pow(2.83, x);
        }
    }
    switch (modele) {
        case 1: return 6000.0 * std::pow(2.0, o);
        case 2: return 5000.0 * std::pow(2.0, o * 0.67);
        case 3: return 3000.0 * std::pow(2.0, o);
        case 4: return 2000.0 * std::pow(5.5, x);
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
    const fab_recette_t* const recette = fab_recette(son.famille, son.modele);
    recette_ = recette != nullptr;
    if (recette_) {
        // (la même graine que la console : batterie_calculer)
        const std::uint32_t graine = 0x9E3779B9u ^ static_cast<std::uint32_t>(recette->graine * 0x01000193 + son.famille * 0x00A4D3C7);
        static_assert(sizeof(fabrique_t) <= sizeof(fabrique_) && alignof(fabrique_t) <= 8);
        fab_commencer(new (fabrique_.data()) fabrique_t, son.famille, recette, a, t, n_, graine, SINUS.data(), TANH.data(), ou);
        return;
    }
    e.r = decroissance(s);
    // Un passe-bande à deux pôles, de gain 1 à son centre.
    auto regler_la_bande = [&e](double fc, double q) {
        const double w = 2.0 * PI * fc / FREQ_CALCUL_DS, al = std::sin(w) / (2.0 * q), a0 = 1.0 + al;
        e.b0 = static_cast<std::int32_t>(al / a0 * (1 << 28));
        e.a1 = static_cast<std::int32_t>(-2.0 * std::cos(w) / a0 * (1 << 28));
        e.a2 = static_cast<std::int32_t>((1.0 - al) / a0 * (1 << 28));
    };
    switch (son.famille * MODELES_DS + son.modele) {
        case KICK * MODELES_DS + 0:
        case KICK * MODELES_DS + 1:
        case KICK * MODELES_DS + 2:
        case KICK * MODELES_DS + 3: {
            constexpr double RAPPORT[4] = {9.0, 2.0, 4.0, 4.0}, TAU[4] = {0.02, 0.05, 0.01, 0.02};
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
        case KICK * MODELES_DS + 4:
        case KICK * MODELES_DS + 5: {
            const bool zap = son.modele == 5;
            const double forme = tt < 0.5 ? 2.0 * tt : 1.0;
            e.inc1 = increment(f);
            e.clac = static_cast<std::int32_t>(increment(zap ? 900.0 * forme : 1500.0));
            e.chute = static_cast<std::int32_t>(e.inc1 * (zap ? 7.0 - 3.0 * forme : 5.6));
            e.r1 = constante(zap ? 0.0025 : 0.001);
            e.rt = constante(zap ? 0.022 : 0.0083);
            const double grain = zap ? 0.34 + (tt > 0.5 ? 0.4 * (tt - 0.5) : 0.0) : (tt > 0.25 ? 0.55 * std::pow((tt - 0.25) / 0.75, 1.5) : 0.0);
            const double g0 = zap ? 0.63 + 1.8 * tt : (tt < 0.35 ? 0.6 + 4.0 * tt : 2.0);
            const double decale = zap ? 0.25 - 0.11 * forme : 0.2 * grain;
            e.pousse = static_cast<std::int32_t>(4096.0 * g0);
            e.plus = zap ? static_cast<std::int32_t>(4096.0 * 3.4 * forme) : 0;
            e.rplus = constante(0.032);
            e.part = static_cast<std::int32_t>(32768.0 * grain);
            e.rpart = constante(zap ? 0.037 + 0.26 * forme : 0.25);
            e.net = static_cast<std::int32_t>(zap ? 11.0 + 14.0 * forme : (tt < 0.55 ? 30.0 : 30.0 - 55.0 * (tt - 0.55)));
            e.biais = static_cast<std::int32_t>(32768.0 * decale);
            e.tenu = zap ? n_ / 3 : n_ / 4;
            e.r = static_cast<std::int32_t>(std::pow(0.004, 1.0 / (n_ - e.tenu)) * UN);
            e.creux = static_cast<std::int32_t>((zap ? 0.69 + 0.29 * forme : 0.75) * UN);
            e.ra = constante(zap ? 0.073 - 0.0676 * forme : 0.026);
            break;
        }
        case CAISSE * MODELES_DS + 4:
            regler_la_bande(f, 1.2);
            e.tenu = n_ - n_ / 8;
            e.r = static_cast<std::int32_t>(std::pow(0.316, 1.0 / e.tenu) * UN);
            e.rc = constante(0.025);
            e.g1 = static_cast<std::int32_t>(32768.0 * 0.6 * t / 127.0);
            e.inc1 = increment(280.0);
            e.hasard = 0xBB67AE85u;
            break;
        case CHARLEY * MODELES_DS + 4:
            regler_la_bande(f, 0.3 * std::pow(20.0, t / 127.0));
            e.ah = coef_haut(0.35 * f);
            e.tenu = n_ / 12;
            e.r = static_cast<std::int32_t>(std::pow(0.01, 1.0 / (n_ - e.tenu)) * UN);
            e.hasard = 0x1F83D9ABu;
            break;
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
    // Le bruit par la bande à deux pôles des sons Tek.
    auto deux_poles = [&e](std::int32_t x) {
        const std::int64_t somme = static_cast<std::int64_t>(e.b0) * (x - e.x2) - static_cast<std::int64_t>(e.a1) * e.y1 - static_cast<std::int64_t>(e.a2) * e.y2;
        const auto y = static_cast<std::int32_t>(somme >> 28);
        e.x2 = e.x1;
        e.x1 = x;
        e.y2 = e.y1;
        e.y1 = y;
        return y;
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
        case KICK * MODELES_DS + 4:
        case KICK * MODELES_DS + 5:
            for (int i = de; i < a; i++) {
                const std::int32_t x = sinus(e.ph1), g = e.pousse + e.plus;
                const std::int32_t doux = tanh_q(((x + e.biais) * g) >> 15) - tanh_q((e.biais * g) >> 15);
                const std::int32_t dur = std::clamp(x * e.net, -32767, 32767);
                const std::int32_t v = mul30(doux + mul15(dur - doux, e.part), e.env);
                ecrire(i, v - mul30(v, e.creux), -32767);
                e.ph1 += e.inc1 + static_cast<std::uint32_t>(mul30(e.clac, e.e1)) + static_cast<std::uint32_t>(mul30(e.chute, e.e2));
                e.e1 = mul30(e.e1, e.r1);
                e.e2 = mul30(e.e2, e.rt);
                e.creux = mul30(e.creux, e.ra);
                e.plus = mul30(e.plus, e.rplus);
                e.part = mul30(e.part, e.rpart);
                if (i >= e.tenu) e.env = mul30(e.env, e.r);
            }
            break;
        case CAISSE * MODELES_DS + 4:
            for (int i = de; i < a; i++) {
                std::int32_t v = mul30(deux_poles(static_cast<std::int32_t>(tirer(e.hasard)) >> 16), e.env) + mul15(mul30(sinus(e.ph1), e.envc), e.g1);
                if (i >= e.tenu) v = v * (n_ - i) / (n_ - e.tenu);
                ecrire(i, v >> 1, -32767);
                e.ph1 += e.inc1;
                e.envc = mul30(e.envc, e.rc);
                e.env = mul30(e.env, e.r);
            }
            break;
        case CHARLEY * MODELES_DS + 4:
            for (int i = de; i < a; i++) {
                const std::int32_t x = deux_poles(static_cast<std::int32_t>(tirer(e.hasard)) >> 16);
                e.h1 = mul15(e.h1 + x - e.p1, e.ah);
                e.p1 = x;
                e.h2 = mul15(e.h2 + e.h1 - e.p2, e.ah);
                e.p2 = e.h1;
                ecrire(i, mul30(e.h2, e.env) >> 1, -32767);
                if (i >= e.tenu) e.env = mul30(e.env, e.r);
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
        if (fait_ < n_ && recette_) {
            // Ses couches passent l'une après l'autre, sept au plus : une trame de l'une coûte le quart d'une trame des autres sons.
            // À 2 × SON_DS_MAX (« tout de suite »), elle finit toujours.
            if (!fab_avancer(std::launder(reinterpret_cast<fabrique_t*>(fabrique_.data())), 4 * trames)) return false;
            for (int i = 0; i < n_; i++) crete_ = std::max(crete_, std::abs(static_cast<std::int32_t>(ou_[i])));
            fait_ = n_;
            gain_ = static_cast<std::int32_t>(std::min<std::int64_t>((static_cast<std::int64_t>(CRETE) << 16) / crete_, 16 << 16));
        } else if (fait_ < n_) {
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
