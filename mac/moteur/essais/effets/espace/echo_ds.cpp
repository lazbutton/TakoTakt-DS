// TakoTakt Atelier : l'écho de la DS, refait par l'Écho, contre le cœur de la console.
//
// La console joue une note de sa piste Arpège (le « Pluck »), envoyée tout entière à son écho : une fois le
// niveau de l'écho à zéro (le son seul), une fois à fond. La différence des deux est son écho. Le même son
// seul passe par l'Écho de l'Atelier, réglé comme le dit effets/espace/depuis_ds.h. Les deux échos sont
// comparés : d'abord à la fréquence de la DS, trame pour trame ; puis à 48 kHz, là où il servira.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <utility>
#include <vector>

extern "C" {
#include "projet.h"
#include "synthe.h"
}

#include "ds/outils_ds.h"
#include "ds/reechantillonneur.h"
#include "effets/espace/depuis_ds.h"
#include "effets/espace/outils_espace.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::espace;
using namespace atelier::essais;
namespace esp = atelier::effets::espace;

namespace {

constexpr int TEMPO = 120, PAS = 3, RETOUR = 100;
constexpr std::size_t BLOCS = 3800;         // 3,7 s : une note et une douzaine de répétitions

// Ce que rend la console, l'écho à ce niveau : 16 bits, les deux côtés entrelacés.
std::vector<std::int16_t> console(int niveau) {
    projet_t p;
    const std::vector<std::uint8_t> neuf = ds::ConsoleDS::projet_neuf();
    std::memcpy(&p, neuf.data(), sizeof p);
    p.tempo = TEMPO;
    p.echo_temps = PAS;
    p.echo_retour = RETOUR;
    p.echo_niveau = static_cast<std::uint8_t>(niveau);
    patch_t& pluck = p.pistes[2].patch;
    pluck.p[P_ECHO] = 127;          // tout à l'écho
    pluck.p[P_PAN] = 64;            // au centre, et sans largeur : le son est le même des deux côtés
    pluck.p[P_LARGEUR] = pluck.p[P_STEREO] = pluck.p[P_LFO_LARGEUR] = 0;
    pluck.p[P_COUPURE] = 110;       // clair : de quoi juger le filtre de la boucle
    ds::ConsoleDS c;
    const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
    c.charger({o, o + sizeof p});
    c.note(2, 60, 100);
    std::vector<std::int16_t> s = blocs(c, 60);
    c.note(2, 60, 0);
    const std::vector<std::int16_t> suite = blocs(c, BLOCS - 60);
    s.insert(s.end(), suite.begin(), suite.end());
    return s;
}

struct Echos {
    Son sec, ds, atelier;       // le son seul, l'écho de la console, celui de l'Atelier
    int trames = 0;             // le temps de l'écho, à la fréquence de ces sons
};

Son en_son(const std::vector<std::int16_t>& s, double frequence) {
    Son r;
    r.frequence = frequence;
    for (std::size_t i = 0; i + 1 < s.size(); i += 2) {
        r.g.push_back(s[i] / 32768.0);
        r.d.push_back(s[i + 1] / 32768.0);
    }
    return r;
}

Reglages reglages(double coupe_haut, bool en_ms) {
    Reglages r = {{"echo.croise", 1}, {"echo.retour", esp::ds_vers_retour(RETOUR)}, {"echo.coupe_haut", coupe_haut}, {"echo.temps_pas", PAS}};
    if (en_ms) r = avec(r, {{"echo.synchro", 0}, {"echo.temps", esp::ds_temps_ms(TEMPO, PAS)}});
    return r;
}

// À la fréquence de la DS : rien n'est rééchantillonné, les deux échos se comparent trame pour trame.
Echos a_la_ds(double coupe_haut) {
    static const std::vector<std::int16_t> seul = console(0), fond = console(127);
    Echos e;
    e.sec = en_son(seul, ds::FREQUENCE_DS);
    e.ds = en_son(fond, ds::FREQUENCE_DS);
    for (std::size_t i = 0; i < e.ds.g.size(); i++) {
        // Ce que la console ajoute au son seul, ramené au niveau de sa boucle (elle le sort à 127 / 128).
        e.ds.g[i] = (e.ds.g[i] - e.sec.g[i]) * 128 / 127;
        e.ds.d[i] = (e.ds.d[i] - e.sec.d[i]) * 128 / 127;
    }
    EffetNu echo("echo", reglages(coupe_haut, true), ds::FREQUENCE_DS);
    e.atelier = echo.passer(e.sec);
    e.trames = esp::ds_temps_trames(TEMPO, PAS);
    return e;
}

// La même chose à 48 kHz : le son de la console passe par son rééchantillonneur, comme dans l'app.
Echos a_48k(double coupe_haut, bool en_ms) {
    static const std::vector<std::int16_t> seul = console(0), fond = console(127);
    auto monter = [](const std::vector<std::int16_t>& s) {
        ds::Reechantillonneur r(48000);
        Son son;
        son.frequence = 48000;
        son.g.resize(r.sorties_au_plus(s.size() / 2) + 16);
        son.d.resize(son.g.size());
        const std::size_t n = r.passer(s.data(), s.size() / 2, son.g.data(), son.d.data());
        son.g.resize(n);
        son.d.resize(n);
        return son;
    };
    Echos e;
    e.sec = monter(seul);
    e.ds = monter(fond);
    for (std::size_t i = 0; i < e.ds.g.size(); i++) {
        e.ds.g[i] = (e.ds.g[i] - e.sec.g[i]) * 128 / 127;
        e.ds.d[i] = (e.ds.d[i] - e.sec.d[i]) * 128 / 127;
    }
    EffetNu echo("echo", reglages(coupe_haut, en_ms));
    echo.ctx.tempo = TEMPO;
    e.atelier = echo.passer(e.sec);
    e.trames = static_cast<int>(std::lround((en_ms ? esp::ds_temps_ms(TEMPO, PAS) : PAS * 15000.0 / TEMPO) * 48));
    return e;
}

// Le niveau d'une répétition (la k-ième : à gauche si k est impair, à droite sinon) dans une bande, en dB.
double niveau_de(const Son& s, int k, int trames, double de_hz, double a_hz) {
    const Signal& c = k % 2 == 1 ? s.g : s.d;
    const auto debut = static_cast<std::size_t>(k) * static_cast<std::size_t>(trames);
    if (debut + static_cast<std::size_t>(trames) > c.size()) return SILENCE_DB;
    const Signal morceau(c.begin() + static_cast<std::ptrdiff_t>(debut), c.begin() + static_cast<std::ptrdiff_t>(debut + static_cast<std::size_t>(trames)));
    return niveaux(bande(morceau, de_hz, a_hz, s.frequence)).rms_db;
}

}  // namespace

// L'écho de la DS se refait avec l'Écho. À la fréquence de la console : les mêmes répétitions aux mêmes trames,
// le même niveau à chaque tour ; il reste la différence de leurs deux passe-bas, dans les aigus.
ESSAI(espace_echo_refait_celui_de_la_ds) {
    const Echos e = a_la_ds(esp::ECHO_DS_COUPE_HAUT_HZ);
    // Le son seul est bien le même des deux côtés, et l'écho de la console part à gauche.
    VERIFIER(nul_db(e.sec.g, e.sec.d) == SILENCE_DB);
    const auto d = static_cast<std::size_t>(e.trames);
    VERIFIER(niveaux(Signal(e.ds.d.begin(), e.ds.d.begin() + static_cast<std::ptrdiff_t>(2 * d - 64))).crete_db < -80);
    // Les répétitions tombent aux mêmes trames : aucun décalage ne rapproche mieux les deux échos.
    VERIFIER(retard_de(e.ds.g, e.atelier.g, 8) == 0 && retard_de(e.atelier.g, e.ds.g, 8) == 0);
    // Trame pour trame, ce qui reste de la différence des deux échos sur tout le son : celle de leurs deux
    // passe-bas, qui n'ont ni tout à fait la même pente dans les aigus, ni la même phase.
    const double reste_g = nul_db(e.ds.g, e.atelier.g), reste_d = nul_db(e.ds.d, e.atelier.d);
    VERIFIER(reste_g < -15 && reste_d < -15);
    // Répétition par répétition : le niveau, à 0,3 dB près sur les six premières.
    double pire = 0;
    for (int k = 1; k <= 6; k++) pire = std::max(pire, std::fabs(niveau_de(e.atelier, k, e.trames, 20, 16000) - niveau_de(e.ds, k, e.trames, 20, 16000)));
    VERIFIER(pire < 0.3);
    std::printf("    à 32 728,5 Hz, trame pour trame : il reste %.1f dB à gauche, %.1f à droite ; le niveau de chaque répétition à %.2f dB près\n", reste_g, reste_d, pire);

    // À 48 kHz, le temps en pas du morceau : la console arrondit chaque pas à une trame entière, vers le bas.
    const Echos pas = a_48k(esp::ECHO_DS_COUPE_HAUT_HZ, false);
    const double ecart_ms = PAS * 15000.0 / TEMPO - esp::ds_temps_ms(TEMPO, PAS);
    VERIFIER(ecart_ms >= 0 && ecart_ms < PAS * 1000.0 / ds::FREQUENCE_DS);
    double pire_48 = 0;
    for (int k = 1; k <= 6; k++) pire_48 = std::max(pire_48, std::fabs(niveau_de(pas.atelier, k, pas.trames, 20, 16000) - niveau_de(pas.ds, k, pas.trames, 20, 16000)));
    VERIFIER(pire_48 < 0.5);
    // Et bande par bande, jusqu'à 8 kHz : à 1 dB près au bout de six tours. (Au-dessus, l'Écho est plus sombre :
    // la mesure du banc le détaille.)
    double pire_bande = 0;
    for (const auto& [de, vers] : {std::pair<double, double>{100, 500}, {500, 2000}, {2000, 4000}, {4000, 8000}})
        for (int k = 1; k <= 6; k++) pire_bande = std::max(pire_bande, std::fabs(niveau_de(pas.atelier, k, pas.trames, de, vers) - niveau_de(pas.ds, k, pas.trames, de, vers)));
    VERIFIER(pire_bande < 1);
    std::printf("    à 48 kHz, calé sur le morceau : chaque répétition à %.2f dB près, %.2f par bande jusqu'à 8 kHz ; la console est en avance de %.3f ms par tour\n", pire_48, pire_bande,
                ecart_ms);
}

// Le détail, bande par bande et tour par tour, et la fréquence du coupe-haut qui le refait le mieux.
BANC(espace_echo_contre_la_ds) {
    double meilleure = 0, moins = 0;
    for (double hz = 4600; hz <= 7000; hz += 200) {
        const Echos e = a_la_ds(hz);
        const double reste = nul_db(e.ds.g, e.atelier.g);
        if (reste < moins) {
            moins = reste;
            meilleure = hz;
        }
    }
    std::printf("    à 32 728,5 Hz, le coupe-haut qui laisse le moins de différence : %.0f Hz (%.1f dB) ; à %.0f Hz : %.1f dB\n", meilleure, moins, esp::ECHO_DS_COUPE_HAUT_HZ,
                nul_db(a_la_ds(esp::ECHO_DS_COUPE_HAUT_HZ).ds.g, a_la_ds(esp::ECHO_DS_COUPE_HAUT_HZ).atelier.g));
    const Echos e = a_48k(esp::ECHO_DS_COUPE_HAUT_HZ, true);
    std::printf("    à 48 kHz, l'Écho moins l'écho de la console, en dB, par répétition :\n    bande          1      2      3      4      5      6\n");
    for (const auto& [de, vers] : {std::pair<double, double>{100, 500}, {500, 2000}, {2000, 4000}, {4000, 8000}, {8000, 12000}, {12000, 16000}}) {
        std::printf("    %5.0f–%5.0f", de, vers);
        for (int k = 1; k <= 6; k++) std::printf(" %+6.2f", niveau_de(e.atelier, k, e.trames, de, vers) - niveau_de(e.ds, k, e.trames, de, vers));
        std::printf("\n");
    }
}
