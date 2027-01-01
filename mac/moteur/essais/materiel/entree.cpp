// TakoTakt Atelier : l'entrée son, pièce par pièce : l'horloge de deux cartes, le ruban, la lecture en direct d'une carte à l'autre,
// le micro poussé par la coque, les tampons d'une carte. Rien ne s'ouvre ; l'heure est celle que dit l'essai.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <memory>
#include <numbers>
#include <thread>
#include <vector>

#include "essai.h"
#include "lien/prise.h"
#include "materiel/ancre.h"
#include "materiel/entree.h"
#include "materiel/entree_coreaudio.h"
#include "materiel/entree_essai.h"
#include "materiel/entree_poussee.h"
#include "materiel/horloge.h"
#include "noyau/outils.h"

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::materiel;

namespace {

constexpr double PI2 = 2 * std::numbers::pi;
std::uint64_t tops(double s) { return static_cast<std::uint64_t>(s / secondes_par_top() + 0.5); }

// Deux cartes et un son qui passe de l'une à l'autre en direct.
struct EnDirect {
    double sortie = 48000, entree = 48000, derive_sortie = 0, derive_entree = 0;
    std::uint32_t bloc = 512, tampon = 256;
    std::uint32_t retard_sortie = 700, retard_entree = 130;
    double tremble = 0.0002;                        // ce dont chaque appel de la sortie peut être en retard
    bool dit = true;                                // la carte dit quand chaque bloc sort ; sinon, il n'y a que l'heure de l'appel
    std::function<bool(double)> perd;               // l'entrée saute ce tampon

    Arrivee a;
    double ici = 50, entre = 50;                    // l'heure du prochain appel de la sortie, du prochain tampon
    double lues = 0;
    Hasard hasard{3};
    std::vector<double> g, d;

    explicit EnDirect(double s = 48000, double e = 48000) : sortie(s), entree(e) {}
    void ouvrir(std::uint32_t canaux = 2) {
        a.sortie({"s", sortie, bloc, retard_sortie, 100});
        a.ouvrir({"e", "E", entree, tampon, canaux, retard_entree});
    }
    // « air » : ce qui entre par la prise à telle seconde.
    void passer(double secondes, const std::function<double(double)>& air) {
        const double fe = entree * (1 + derive_entree), fs = sortie * (1 + derive_sortie);
        std::vector<float> t(tampon);
        for (const double fin = ici + secondes; ici < fin; ici += bloc / fs) {
            for (; entre + tampon / fe + 0.0005 <= ici; entre += tampon / fe) {
                for (std::uint32_t i = 0; i < tampon; i++) t[i] = static_cast<float>(air(entre + i / fe - retard_entree / entree));
                if (!perd || !perd(entre)) a.recevoir(t.data(), t.data(), 1, tampon, tops(entre), tops(ici));
            }
            a.demande(tops(ici + tremble * hasard.unite()), bloc, dit ? tops(ici + (retard_sortie - 100) / sortie) : 0);
            // Le moteur lit par tours de 64, qui ne tombent pas juste sur les blocs.
            for (demandees += bloc; lues + 64 <= demandees; lues += 64) {
                double x[2][64];
                a.lire(x[0], x[1], 64);
                g.insert(g.end(), x[0], x[0] + 64);
                d.insert(d.end(), x[1], x[1] + 64);
            }
        }
    }
    // L'heure où l'on entend la trame k de ce qui a été lu.
    double oreille(std::size_t k) const { return 50 + static_cast<double>(k) / (sortie * (1 + derive_sortie)) + retard_sortie / sortie; }

private:
    double demandees = 0;
};

}  // namespace

ESSAI(horloge_la_droite_passe_entre_les_points) {
    // Une carte à +70 millionièmes, des réveils en retard de 0,3 ms au plus : la cadence au millionième, la place à 0,2 ms.
    Hasard h(5);
    std::vector<PointDHorloge> p;
    for (int i = 0; i < 2000; i++) p.push_back({i * 480.0, 10 + i * 480 / (48000 * (1 + 70e-6)) + 0.0003 * h.unite()});
    Droite d;
    VERIFIER(tracer(p, 20, 48000, d));
    std::printf("    cadence à %.2f millionième(s) près\n", 1e6 * (d.cadence / 48000 - 1) - 70);
    VERIFIER_PROCHE(1e6 * (d.cadence / 48000 - 1), 70, 2);
    VERIFIER_PROCHE(d.trame_a(20), 480000 * (1 + 70e-6), 10);
    // Un saut de dix millisecondes au milieu ne touche pas la cadence ; près du début, la place reste celle d'avant le saut.
    for (std::size_t i = 1000; i < p.size(); i++) p[i].seconde += 0.01;
    VERIFIER(tracer(p, 12, 48000, d));
    VERIFIER_PROCHE(1e6 * (d.cadence / 48000 - 1), 70, 3);
    VERIFIER_PROCHE(d.trame_a(12), 96000 * (1 + 70e-6), 10);
    // Trop court pour dire une cadence : celle que la carte annonce.
    VERIFIER(tracer(std::vector<PointDHorloge>(p.begin(), p.begin() + 30), 10.1, 48000, d) && d.cadence == 48000);
    VERIFIER(!tracer({}, 10, 48000, d));
}

ESSAI(ruban_tourne_et_remplit_les_trous) {
    Ruban r(8000, 1);
    std::vector<float> t(800);
    double s = 5;
    std::uint64_t n = 0;
    // Soixante-dix secondes : le début est perdu, la fin y est, chaque trame à son numéro.
    for (int k = 0; k < 700; k++, s += 0.1) {
        for (float& x : t) x = static_cast<float>(n++ % 8191);
        r.ecrire(t.data(), t.data(), 1, t.size(), tops(s));
    }
    VERIFIER(r.ecrites() == 560000 && r.premiere() == 560000 - 67 * 8000 + 4000);
    VERIFIER(r.lire(0, 559999) == static_cast<float>(559999 % 8191) && r.lire(1, r.premiere()) == static_cast<float>(r.premiere() % 8191));
    // Un quart de seconde manque : du silence, et ce qui suit est à sa place. Ce qui n'est pas un nombre n'y entre pas.
    s += 0.25;
    t[0] = std::nanf("");
    r.ecrire(t.data(), t.data(), 1, t.size(), tops(s));
    VERIFIER(r.trous() == 1 && r.ecrites() == 562800 && r.lire(0, 561000) == 0 && r.lire(0, 562000) == 0 && r.lire(0, 562200) == t[200]);
    // Une minute sans rien : une autre série.
    const std::uint64_t serie = r.serie();
    r.ecrire(t.data(), t.data(), 1, t.size(), tops(s + 60));
    VERIFIER(r.serie() == serie + 1 && r.ecrites() == 563600);
}

ESSAI(entree_en_direct_d_une_carte_a_l_autre) {
    // Un la de 440 Hz : lu en direct, il est lui-même, en retard de ce que dit retard(), et sans un trou. Deux horloges qui
    // s'écartent de cent cinquante millionièmes, des fréquences différentes, des réveils qui tremblent.
    struct Cas {
        double sortie, entree, ds, de;
        std::uint32_t bloc, tampon;
        bool dit;
    };
    for (const Cas& c : {Cas{48000, 48000, 0, 0, 512, 256, true}, Cas{48000, 44100, 90e-6, -60e-6, 512, 441, true}, Cas{44100, 96000, -40e-6, 40e-6, 300, 480, true}, Cas{96000, 48000, 0, 20e-6, 256, 256, true},
                         Cas{48000, 48000, 30e-6, 0, 512, 256, false}}) {
        EnDirect e(c.sortie, c.entree);
        e.derive_sortie = c.ds;
        e.derive_entree = c.de;
        e.bloc = c.bloc;
        e.tampon = c.tampon;
        e.dit = c.dit;
        e.ouvrir();
        const auto air = [](double s) { return 0.5 * std::sin(PI2 * 440 * s); };
        e.passer(10, air);
        const double retard = e.a.retard() / c.sortie;
        // Par morceaux d'un dixième de seconde, les huit dernières secondes : de combien le son est à côté de retard(), et ce qui
        // n'est pas lui (ce qu'il reste quand on lui a ôté le sinus qui lui ressemble le plus).
        double loin = 0, somme = 0, sale = -300, sale_d_abord = -300;
        int n = 0;
        for (std::size_t de = static_cast<std::size_t>(2 * c.sortie); de + static_cast<std::size_t>(c.sortie / 10) <= e.g.size(); de += static_cast<std::size_t>(c.sortie / 10), n++) {
            double s = 0, co = 0, tout = 0;
            const std::size_t m = static_cast<std::size_t>(c.sortie / 10);         // 44 périodes : tout rond
            const double w = PI2 * 440 / (c.sortie * (1 + c.ds));
            for (std::size_t k = 0; k < m; k++) {
                s += e.g[de + k] * std::sin(w * static_cast<double>(k)) * 2 / static_cast<double>(m);
                co += e.g[de + k] * std::cos(w * static_cast<double>(k)) * 2 / static_cast<double>(m);
                tout += e.g[de + k] * e.g[de + k] / static_cast<double>(m);
            }
            double reste = 0;
            for (std::size_t k = 0; k < m; k++) {
                const double x = e.g[de + k] - s * std::sin(w * static_cast<double>(k)) - co * std::cos(w * static_cast<double>(k));
                reste += x * x / static_cast<double>(m);
            }
            // Deux horloges s'accrochent en quelques secondes : d'ici là, la hauteur glisse d'un dixième de centième de ton.
            double& ici = e.oreille(de) < 55.5 ? sale_d_abord : sale;
            ici = std::max(ici, 10 * std::log10(reste / tout));
            // La phase au début du morceau, contre celle de l'air à l'heure où on l'entend.
            double ecart = PI2 * 440 * (e.oreille(de) - retard) - std::atan2(co, s);
            ecart -= PI2 * std::round(ecart / PI2);
            const double ms = -1000 * ecart / (PI2 * 440);
            loin = std::max(loin, std::fabs(ms));
            somme += ms;
        }
        std::printf("    de %.0f à %.0f Hz : %.1f ms d'une prise à l'autre ; à %+.3f ms près en moyenne, %.3f au pire ; %.0f dB sous le son (%.0f en s'accrochant), %u manque(s)%s\n", c.entree, c.sortie, 1000 * retard, somme / n, loin, sale, sale_d_abord,
                    e.a.manques(), c.dit ? "" : " (l'heure d'un réveil)");
        VERIFIER(loin < 0.5);
        VERIFIER(sale < (c.dit ? -70 : -45) && sale_d_abord < -45);
        VERIFIER(e.a.manques() == 0);
        VERIFIER(retard < 0.055);
    }
}

ESSAI(entree_en_direct_rien_ne_claque) {
    // Elle s'arrête une demi-seconde, puis se ferme : du silence, et jamais un pas plus grand que ceux du son lui-même.
    EnDirect e;
    double muette = 1e9;
    e.perd = [&muette](double s) { return s > muette && s < muette + 0.5; };
    e.ouvrir(1);
    const auto air = [](double s) { return 0.5 * std::sin(PI2 * 110 * s); };
    e.passer(1, air);
    muette = e.entre + 0.2;
    e.passer(2, air);
    e.a.fermer();
    VERIFIER(!e.a.ouverte() && e.a.retard() == 0);
    e.passer(0.2, air);
    double pas = 0, fin = 0, milieu = 1;
    for (std::size_t i = 1; i < e.g.size(); i++) pas = std::max(pas, std::fabs(e.g[i] - e.g[i - 1]));
    for (std::size_t i = e.g.size() - 2000; i < e.g.size(); i++) fin = std::max(fin, std::fabs(e.g[i]));
    for (std::size_t i = 64000; i + 4800 < 84000; i += 100) {
        double c = 0;
        for (std::size_t k = i; k < i + 4800; k++) c = std::max(c, std::fabs(e.g[k]));
        milieu = std::min(milieu, c);
    }
    std::printf("    le plus grand pas : %.4f (le son seul : %.4f), %u manque(s)\n", pas, 0.5 * PI2 * 110 / 48000, e.a.manques());
    VERIFIER(pas < 0.5 * PI2 * 110 / 48000 + 2 * 0.5 / 96 + 0.001 && fin == 0 && milieu == 0 && e.a.manques() <= 2);
    VERIFIER(e.g == e.d);
}

ESSAI(entree_fermer_attend_qui_y_lit) {
    // Deux fils du son tournent pendant qu'on ouvre et qu'on ferme : personne ne lit une mémoire rendue (AddressSanitizer).
    Arrivee a;
    a.sortie({"s", 48000, 256, 0, 0});
    std::atomic<bool> tourne{true};
    std::thread lit([&] {
        double x[2][64];
        for (double s = 50; tourne.load(); s += 256 / 48000.0) {
            a.demande(tops(s), 256);
            for (int k = 0; k < 4; k++) a.lire(x[0], x[1], 64);
        }
    });
    std::thread ecrit([&] {
        const std::vector<float> t(256, 0.1f);
        for (double s = 50; tourne.load(); s += 256 / 48000.0) a.recevoir(t.data(), t.data(), 1, t.size(), tops(s));
    });
    for (int k = 0; k < 12; k++) {
        a.ouvrir({"e", "E", 8000, 256, 1, 0});
        std::this_thread::sleep_for(std::chrono::milliseconds(3));
        a.fermer();
    }
    tourne = false;
    lit.join();
    ecrit.join();
    VERIFIER(!a.ouverte());
}

ESSAI(entree_tampons_d_une_carte) {
    // Un canal, deux entrelacés, huit entrelacés, deux flux séparés : toujours les deux premiers.
    const auto lus = [](std::vector<std::vector<float>> t, std::vector<std::uint32_t> canaux_des_tampons, std::uint32_t canaux) {
        Arrivee a;
        a.ouvrir({"e", "E", 8000, 2, canaux, 0});
        std::vector<std::uint64_t> brut(sizeof(AudioBufferList) / 8 + 2 * t.size() + 2);
        auto* l = reinterpret_cast<AudioBufferList*>(brut.data());
        l->mNumberBuffers = static_cast<UInt32>(t.size());
        for (std::size_t i = 0; i < t.size(); i++) l->mBuffers[i] = {canaux_des_tampons[i], static_cast<UInt32>(t[i].size() * sizeof(float)), t[i].data()};
        lire_tampons(l, canaux, tops(5), a);
        const Ruban& r = *a.ruban();
        VERIFIER(r.ecrites() == 2);
        return std::vector<float>{r.lire(0, 0), r.lire(1, 0), r.lire(0, 1), r.lire(1, 1)};
    };
    VERIFIER((lus({{1, 2}}, {1}, 1) == std::vector<float>{1, 1, 2, 2}));
    VERIFIER((lus({{1, 2, 3, 4}}, {2}, 2) == std::vector<float>{1, 2, 3, 4}));
    VERIFIER((lus({{1, 2, 0, 0, 0, 0, 0, 0, 3, 4, 0, 0, 0, 0, 0, 0}}, {8}, 2) == std::vector<float>{1, 2, 3, 4}));
    VERIFIER((lus({{1, 3}, {2, 4}}, {1, 1}, 2) == std::vector<float>{1, 2, 3, 4}));
}

ESSAI(entree_poussee_par_une_coque) {
    // La coque ouvre son micro, donne ses tampons, et le ferme quand on le lui dit. Elle peut refuser, ou ne rien donner.
    bool veut = true, ouvert = false;
    EntreePoussee* lui = nullptr;
    std::atomic<bool> tourne{false};
    std::thread micro;
    const auto demander = [&](bool oui) {
        if (!oui) {
            tourne = false;
            if (micro.joinable()) micro.join();
            ouvert = false;
            return true;
        }
        if (!veut) return false;
        ouvert = tourne = true;
        micro = std::thread([&] {
            const std::vector<float> g(480, 0.25f), d(480, -0.5f);
            const float* t[2] = {g.data(), d.data()};
            for (double s = static_cast<double>(tops_horloge()) * secondes_par_top(); tourne.load(); s += 0.01) {
                lui->donner(t, 480, 2, 48000, tops(s));
                std::this_thread::sleep_for(std::chrono::milliseconds(2));
            }
        });
        return true;
    };
    EntreePoussee e(demander);
    lui = &e;
    Arrivee a;
    EntreeOuverte o;
    std::string pourquoi;
    VERIFIER(e.ouvrir("", o, pourquoi) == RefusEntree::aucun && o.frequence == 48000 && o.canaux == 2 && o.bloc == 480);
    a.ouvrir(o);
    VERIFIER(e.demarrer(a, pourquoi) == RefusEntree::aucun);
    for (int k = 0; k < 200 && a.ruban()->ecrites() < 4800; k++) std::this_thread::sleep_for(std::chrono::milliseconds(2));
    VERIFIER(a.ruban()->ecrites() >= 4800 && a.ruban()->lire(0, 1000) == 0.25f && a.ruban()->lire(1, 1000) == -0.5f);
    VERIFIER((a.prendre_la_crete() == std::array<float, 2>{0.25f, 0.5f}));
    e.fermer();
    VERIFIER(!ouvert);
    veut = false;
    VERIFIER(e.ouvrir("micro", o, pourquoi) == RefusEntree::ne_s_ouvre_pas && !pourquoi.empty());
    VERIFIER(e.ouvrir("autre", o, pourquoi) == RefusEntree::absente);
}

BANC(entree_ce_que_coute_la_lecture_en_direct) {
    // Une entrée ouverte et un bras qui la joue : la part d'un cœur, pour chacun des deux fils du son.
    EnDirect e;
    e.ouvrir();
    e.passer(1, [](double) { return 0.1; });
    const std::vector<float> t(256, 0.1f);
    double x[2][64];
    const double top = secondes_par_top();
    const std::uint64_t a = tops_horloge();
    for (int k = 0; k < 750 * 20; k++) e.a.lire(x[0], x[1], 64);        // vingt secondes ; passé ce qui est entré, rien à lire
    const std::uint64_t b = tops_horloge();
    for (int k = 0; k < 188 * 20; k++) e.a.recevoir(t.data(), t.data(), 1, 256, tops(e.entre + k * 256 / 48000.0), tops(e.entre + k * 256 / 48000.0));
    const std::uint64_t c = tops_horloge();
    double lus = 0;
    for (int tour = 0; tour < 20; tour++) {
        EnDirect f;
        f.ouvrir();
        const std::uint64_t d = tops_horloge();
        f.passer(1, [](double) { return 0.1; });
        lus += static_cast<double>(tops_horloge() - d) * top;
    }
    std::printf("    sans rien à lire : %.3f %% ; recevoir : %.3f %% ; les deux ensemble, l'essai compris : %.2f %%\n", 100 * static_cast<double>(b - a) * top / 20,
                100 * static_cast<double>(c - b) * top / 20, 100 * lus / 20);
}
