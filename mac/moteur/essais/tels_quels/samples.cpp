// TakoTakt Atelier : un son du Lab, joué par la console et par la voix de l'Atelier (voix/oscillateurs/sample.h). La même
// note, le même niveau, la même enveloppe, les mêmes harmoniques, dans les visées de S14.
#include <cmath>
#include <cstdio>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

#include "ds/son_d_essai.h"
#include "essai.h"
#include "tels_quels/comparaison.h"

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::tels_quels;

namespace {

// Le patch qu'écrit le Lab avec un son : rien que le sample, tout ouvert.
patch_t neutre() {
    patch_t p{};
    constexpr std::uint8_t LAB[40] = {0, 0, 24, 50, 0, 0, 0, 0, 0, 127, 0, 64, 0, 0, 0, 0, 0, 0, 127, 0,
                                             0, 0, 127, 20, 0, 40, 0, 0, 0, 100, 64, 0, 0, 0, 64, 0, 0, 40, 90, 0};
    std::memcpy(p.p, LAB, sizeof LAB);
    patch_depuis_v9(&p);        // les autres, neutres
    return p;
}
patch_t avec(patch_t p, std::initializer_list<std::pair<int, int>> plus) {
    for (const auto& [quoi, v] : plus) p.p[quoi] = static_cast<std::uint8_t>(v);
    return p;
}

std::shared_ptr<const ds::SonDuLab> lire(const SonDEssai& e) { return ds::SonDuLab::lire(son_d_essai(e)); }

void juger(const char* quoi, const patch_t& p, const Options& o, std::initializer_list<int> notes, double tenue = 1.0) {
    VERIFIER(o.sample != nullptr);
    if (!o.sample) return;
    Ecarts e;
    bool premier = true;
    for (int note : notes)
        for (int velocite : {110, 50}) {
            const Ecarts un = comparer(p, {note, velocite, tenue, 0.7}, o);
            e = premier ? un : pire(e, un);
            premier = false;
        }
    std::printf("    %-34s %6.2f cents, niveau %5.2f dB, enveloppe %5.2f dB, harmoniques %5.2f dB (%d)\n", quoi, e.hauteur, e.niveau, e.enveloppe, e.harmoniques, e.raies);
    if (!tient(e)) echec(__FILE__, __LINE__, std::string(quoi) + " : hors des visées");
}

}  // namespace

ESSAI(tels_quels_un_sample_sonne_comme_sur_la_console) {
    const auto quatre = lire({.racines = {43, 55, 67, 79}});
    // D'une zone à l'autre, puis aux bouts.
    juger("quatre zones en boucle", neutre(), {.sample = quatre}, {43, 50, 55, 60, 64, 72, 79});
    juger("à 32 kHz", neutre(), {.sample = lire({.racines = {48, 72}, .frequence = FSON_FREQ_HAUTE})}, {48, 60, 76});
    juger("transposé, désaccordé", avec(neutre(), {{P_DEMITONS, 14}, {P_DESACCORD, 61}}), {.sample = quatre}, {60, 72});
    juger("depuis la boucle, en « FM »", avec(neutre(), {{P_MIX, 127}, {P_MODE, 2}, {P_FM, 93}, {P_ENV_MOD, 90}}), {.sample = quatre}, {55, 67});
    juger("filtre, enveloppes, vélocité", avec(neutre(), {{P_COUPURE, 80}, {P_RESO, 40}, {P_ENV_FILTRE, 90}, {P_FD, 70}, {P_FS, 40}, {P_VELOCITE, 80}, {P_VEL_FILTRE, 80}, {P_AA, 40}, {P_AR, 60}}),
          {.sample = quatre}, {50, 60, 72});
    juger("unisson", avec(neutre(), {{P_UNISSON, 1}, {P_ECART, 30}, {P_STEREO, 127}}), {.sample = quatre}, {55, 64});
    juger("en stéréo", neutre(), {.sample = lire({.racines = {48, 60, 72}, .canaux = 2})}, {48, 60, 70});
    juger("sans boucle", neutre(), {.sample = lire({.racines = {60}, .boucle = false})}, {60, 67}, 0.4);
    juger("à l'envers", neutre(), {.sample = quatre, .envers = 1}, {55, 67});
}

ESSAI(tels_quels_le_sous_oscillateur_d_un_sample) {
    // Un écart qui reste : la DS accorde ses oscillateurs 2,09 centièmes trop bas, et relit un sample à sa hauteur exacte.
    // Le sous-oscillateur d'un sample y est donc un peu faux contre lui ; ici il est juste. Le niveau et la forme y sont.
    Options o;
    o.sample = lire({.racines = {43, 55, 67, 79}});
    VERIFIER(o.sample != nullptr);
    for (const int demi_tons : {24, 31})
        for (const int note : {55, 64}) {
            const Ecarts e = comparer(avec(neutre(), {{P_SUB, 50}, {P_DEMITONS, demi_tons}}), {note, 100, 1.0, 0.7}, o);
            VERIFIER(std::fabs(e.hauteur - 2.09) < 0.1 && std::fabs(e.niveau) < VISEE_NIVEAU && std::fabs(e.enveloppe) < VISEE_ENVELOPPE);
        }
}
