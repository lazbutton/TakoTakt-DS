// TakoTakt Atelier : un nuage de grains, joué par la console et par la voix de l'Atelier (voix/oscillateurs/nuage.h). Le même
// calcul (source/coeur/grain.c), mais pas les mêmes tirages : un nuage dispersé se compare au spectre, par tiers d'octave, sur
// plusieurs notes ; un nuage sans hasard, note à note.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <initializer_list>
#include <memory>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "ds/son_d_essai.h"
#include "essai.h"
#include "mesures/banc.h"
#include "tels_quels/comparaison.h"

extern "C" {
#include "grain.h"
}

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::tels_quels;

namespace {

using Bloc = std::array<std::uint8_t, GRAIN_OCTETS>;

patch_t neutre() {
    patch_t p{};
    constexpr std::uint8_t LAB[40] = {0, 0, 24, 50, 0, 0, 0, 0, 0, 127, 0, 64, 0, 0, 0, 0, 0, 0, 127, 0,
                                             0, 0, 127, 20, 0, 40, 0, 0, 0, 100, 64, 0, 0, 0, 64, 0, 0, 40, 90, 0};
    std::memcpy(p.p, LAB, sizeof LAB);
    patch_depuis_v9(&p);
    return p;
}
Bloc defaut(std::initializer_list<std::pair<int, int>> plus = {}) {
    Bloc b{};
    grain_defaut(b.data());
    for (const auto& [quoi, v] : plus) b[static_cast<std::size_t>(quoi)] = static_cast<std::uint8_t>(v);
    return b;
}
std::shared_ptr<const ds::SonDuLab> lire(const SonDEssai& e) { return ds::SonDuLab::lire(son_d_essai(e)); }

// L'énergie des deux côtés, par tiers d'octave de 100 Hz à 10 kHz, en dB.
void ajouter_les_bandes(const banc::Son& s, std::vector<double>& bandes) {
    for (const banc::Signal* cote : {&s.g, &s.d}) {
        const std::size_t de = std::min<std::size_t>(cote->size(), 9600), a = std::min<std::size_t>(cote->size(), 9600 + 131072);
        const banc::Spectre x = banc::spectre(banc::Signal(cote->begin() + static_cast<std::ptrdiff_t>(de), cote->begin() + static_cast<std::ptrdiff_t>(a)), s.frequence);
        for (std::size_t b = 0; b < bandes.size(); b++) {
            const double bas = 100 * std::exp2((static_cast<double>(b) - 0.5) / 3), haut = 100 * std::exp2((static_cast<double>(b) + 0.5) / 3);
            for (auto k = static_cast<std::size_t>(std::ceil(bas / x.pas)); static_cast<double>(k) * x.pas < haut; k++) bandes[b] += std::pow(10, x.db[k] / 10);
        }
    }
}

}  // namespace

ESSAI(tels_quels_un_nuage_sans_hasard) {
    const auto son = lire({.racines = {48, 60, 72}, .frequence = FSON_FREQ_HAUTE});
    VERIFIER(son != nullptr);
    if (!son) return;
    auto juger = [&](const char* quoi, const Bloc& b, std::initializer_list<int> notes) {
        Ecarts e;
        bool premier = true;
        for (const int note : notes) {
            const Ecarts un = comparer(neutre(), {note, 100, 1.5, 0.5}, {.sample = son, .nuage = b.data()});
            e = premier ? un : pire(e, un);
            premier = false;
        }
        std::printf("    %-34s %6.2f cents, niveau %5.2f dB, enveloppe %5.2f dB, harmoniques %5.2f dB (%d)\n", quoi, e.hauteur, e.niveau, e.enveloppe, e.harmoniques, e.raies);
        if (!tient(e)) echec(__FILE__, __LINE__, std::string(quoi) + " : hors des visées");
    };
    juger("au départ", defaut(), {48, 60, 67, 79});
    juger("deux fois plus lent", defaut({{G_VITESSE, 125}}), {60, 67});
    juger("gelé au milieu", defaut({{G_GEL, 1}, {G_PLACE, 64}}), {60, 64});
    juger("à rebours", defaut({{G_VITESSE, 50}, {G_ENVERS, 100}, {G_PLACE, 100}}), {60, 64});
    juger("des grains courts", defaut({{G_TAILLE, 58}, {G_DENSITE, 127}}), {60, 72});
}

ESSAI(tels_quels_les_nuages_tout_faits) {
    const auto son = lire({.racines = {48, 60, 72}, .canaux = 2, .frequence = FSON_FREQ_HAUTE});
    VERIFIER(son != nullptr);
    if (!son) return;
    for (int n = 0; n < NB_NUAGES; n++) {
        Bloc b{};
        grain_prereglage(n, b.data());
        std::vector<double> console(20), atelier(20);
        int tirage = 0;
        for (const int note : {48, 55, 60, 64, 67, 72, 50, 57, 62, 69, 71, 53}) {
            const Rendus r = rendre(neutre(), {note, 100, 3.0, 0.3}, {.tirage = tirage++, .sample = son, .nuage = b.data()});
            ajouter_les_bandes(r.console, console);
            ajouter_les_bandes(r.atelier, atelier);
        }
        // Une bande où la console n'a presque rien ne dit que le souffle des deux.
        const double haut = *std::max_element(console.begin(), console.end());
        double pire = 0, de = 0, a = 0;
        for (std::size_t k = 0; k < console.size(); k++) {
            de += console[k], a += atelier[k];
            if (console[k] > 1e-4 * haut) pire = std::max(pire, std::fabs(10 * std::log10(atelier[k] / console[k])));
        }
        const double niveau = 10 * std::log10(a / de);
        if (detail) for (std::size_t k = 0; k < console.size(); k++) std::printf("      %5.0f Hz : %6.1f contre %6.1f dB\n", 100 * std::exp2(static_cast<double>(k) / 3), 10 * std::log10(atelier[k] / haut), 10 * std::log10(console[k] / haut));
        std::printf("    %-34s niveau %5.2f dB, tiers d'octave %5.2f dB\n", NOMS_NUAGES[n], niveau, pire);
        VERIFIER(std::fabs(niveau) < 1.5 && pire < 3);
    }
}

ESSAI(tels_quels_une_table_d_ondes) {
    // Huit cycles, d'un sinus à une onde de seize harmoniques.
    constexpr int CYCLE = 128, CYCLES = 8;
    std::vector<std::int16_t> x;
    for (int c = 0; c < CYCLES; c++)
        for (int i = 0; i < CYCLE; i++) {
            double v = 0;
            for (int h = 1; h <= 1 + 2 * c; h++) v += std::sin(2 * std::numbers::pi * h * i / CYCLE) / h;
            x.push_back(static_cast<std::int16_t>(std::lround(14000 * v)));
        }
    fson_sample_t s{};
    s.frequence = FSON_FREQ_HAUTE, s.canaux = 1, s.nb_zones = 1;
    s.zones[0] = {48, -40, 127, CYCLE * CYCLES, 0};        // une octave au-dessus de ses cycles
    const fson_table_t table{CYCLE, CYCLES};
    const patch_t p = neutre();
    fson_son_t son{};
    son.nom = "Table", son.patch = &p, son.sample = &s, son.table = &table;
    son.zones[0] = x.data();
    std::vector<std::uint8_t> o;
    const fson_etat_t etat = fson_ecrire(&son, [](void* ctx, const void* octets, std::uint32_t n) {
        const auto* b = static_cast<const std::uint8_t*>(octets);
        auto& vers = *static_cast<std::vector<std::uint8_t>*>(ctx);
        vers.insert(vers.end(), b, b + n);
        return true;
    }, &o);
    VERIFIER(etat == FSON_OK);
    const auto lu = ds::SonDuLab::lire(o);
    VERIFIER(lu != nullptr);
    if (!lu) return;
    auto juger = [&](const char* quoi, const patch_t& patch, const Bloc& b, std::initializer_list<int> notes) {
        for (const int note : notes) {
            const Ecarts e = comparer(patch, {note, 100, 1.0, 0.4}, {.sample = lu, .nuage = b.data()});
            std::printf("    %-24s %3d %6.2f cents, niveau %5.2f dB, enveloppe %5.2f dB, harmoniques %5.2f dB (%d)\n", quoi, note, e.hauteur, e.niveau, e.enveloppe, e.harmoniques, e.raies);
            if (!tient(e)) echec(__FILE__, __LINE__, std::string(quoi) + " : hors des visées");
        }
    };
    const auto en_table = [](int place) { return defaut({{G_LECTURE, LECTURE_TABLE}, {G_PLACE, place}}); };
    juger("au premier cycle", neutre(), en_table(0), {48, 72});
    juger("au milieu", neutre(), en_table(64), {36, 60, 84});
    juger("au dernier", neutre(), en_table(127), {48, 72});
    patch_t menee = neutre();
    menee.p[P_FA] = 0, menee.p[P_FD] = 70, menee.p[P_FS] = 0;
    Bloc b = en_table(0);
    b[G_ENV_PLACE] = 127;
    juger("l'enveloppe la mène", menee, b, {48, 60});
}
