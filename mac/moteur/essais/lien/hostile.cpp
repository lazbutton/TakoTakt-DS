// TakoTakt Atelier : des nombres fous, par les messages (S44). L'app n'en laisse passer aucun (pont/valider.ts), mais le
// moteur ne compte pas sur elle : ni « pas un nombre » ni infini n'entre dans le son.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <initializer_list>
#include <limits>
#include <vector>

#include "essai.h"
#include "lien/regie.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

bool finis(const std::vector<double>& v) {
    return std::all_of(v.begin(), v.end(), [](double x) { return std::isfinite(x); });
}
bool sonne(const std::vector<double>& v) {
    return std::any_of(v.begin(), v.end(), [](double x) { return std::fabs(x) > 1e-4; });
}

constexpr float RIEN = std::numeric_limits<float>::quiet_NaN(), SANS_FIN = std::numeric_limits<float>::infinity();

}  // namespace

ESSAI(hostile_les_molettes_et_ce_qu_elles_menent) {
    for (const float fou : {RIEN, SANS_FIN, -SANS_FIN, 3e38f}) {
        Regie r(48000, 128);
        std::uint16_t rang = 0;
        // Les molettes mènent ce qui se casse le plus vite : une coupure, une résonance, une hauteur, un volume.
        for (const std::uint8_t source : {reg::source::molette, reg::source::toucher})
            for (const std::uint16_t cible : {reg::id::filtre1_coupure, reg::id::filtre1_reso, reg::id::osc1_demi_tons, reg::id::ampli_volume})
                r.dire(msg::Fil{0, rang++, source, 0, cible});
        r.dire(msg::Note{0, 60, 100});
        for (const std::uint8_t quoi : {reg::molette::hauteur, reg::molette::modulation, reg::molette::toucher}) r.dire(msg::Molette{0, quoi, fou});
        r.rendre(20);
        VERIFIER(finis(r.g) && finis(r.d));
        // Et la piste n'en garde rien : la molette revenue, elle joue.
        for (const std::uint8_t quoi : {reg::molette::hauteur, reg::molette::modulation, reg::molette::toucher}) r.dire(msg::Molette{0, quoi, 0});
        r.g.clear();
        r.dire(msg::Note{0, 60, 0});
        r.dire(msg::Note{0, 67, 100});
        r.rendre(20);
        VERIFIER(finis(r.g) && sonne(r.g));
    }
}

ESSAI(hostile_un_lfo_dessine_n_importe_comment) {
    for (const float fou : {RIEN, SANS_FIN, -1e30f, 1e30f}) {
        Regie r(48000, 128);
        r.dire(msg::Reglage{0, 0, reg::id::lfo1_forme, 1000});     // la dernière forme : dessinée
        r.dire(msg::LfoDessin{0, 0, {{fou, 0.5f, 0}, {0.5f, fou, 0}, {0.2f, 0.5f, fou}, {fou, fou, fou}}});
        r.dire(msg::Fil{0, 0, reg::source::lfo1, 0, reg::id::filtre1_coupure});
        r.dire(msg::Fil{0, 1, reg::source::lfo1, 0, reg::id::osc1_demi_tons});
        r.dire(msg::Note{0, 60, 100});
        r.rendre(200);
        VERIFIER(finis(r.g) && finis(r.d));
    }
}

ESSAI(hostile_des_reglages_et_des_verrous_sans_mesure) {
    Regie r(48000, 128);
    for (const double fou : {std::nan(""), HUGE_VAL, -HUGE_VAL, 1e308}) {
        for (const reg::Reglage& x : reg::REGLAGES) {
            for (const std::uint8_t t : std::initializer_list<std::uint8_t>{0, 4, 7, 255})
                if (reg::adresse_valide(x, t, 0)) {
                    r.dire(msg::Reglage{t, 0, x.code, fou});
                    if (t < 5) r.dire(msg::Verrou{t, 0, 0, x.code, fou, 1});
                }
        }
        r.dire(msg::Transport{1, 0});
        r.dire(msg::Note{0, 60, 100});
        r.rendre(30);
        VERIFIER(finis(r.g) && finis(r.d));
    }
}
