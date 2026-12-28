// TakoTakt Atelier : un geste du live qui ne prend que certaines pistes, et ses deux axes (S513). Tout visé, les axes au
// repos, il est celui d'avant, à l'octet ; rien de visé, le son ne bouge pas d'un octet ; viser et lâcher en jouant ne claque
// pas plus que le prendre.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <initializer_list>
#include <memory>
#include <numbers>
#include <utility>
#include <vector>

#include <malloc/malloc.h>

#include "essai.h"
#include "lien/regie.h"
#include "live/outils_live.h"
#include "mesures/banc.h"
#include "noyau/atelier.h"
#include "sequence/maquettes.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais;
using namespace atelier::essais_live;

namespace {

namespace geste = reg::geste;
namespace id = reg::id;

constexpr double VISEE_DB = -70;
constexpr std::uint8_t bit(int tranche) { return static_cast<std::uint8_t>(1u << rang_de_piste(tranche)); }

// Le plus haut qu'on voie entre 3,5 et 20 kHz, par fenêtres de 43 ms.
double la_haut(const Son& s) {
    constexpr std::size_t N = 2048, PAS = 512;
    double pire = SILENCE_DB;
    for (const Signal* c : {&s.g, &s.d})
        for (std::size_t i = 0; i + N <= c->size(); i += PAS) {
            const auto a = static_cast<std::ptrdiff_t>(i);
            pire = std::max(pire, spectre({c->begin() + a, c->begin() + a + N}, s.frequence).pic(3500, 20000));
        }
    return pire;
}

// Ce qui sépare deux sons, sous le premier.
double residu_db(const Signal& a, const Signal& b) {
    double son = 0, ecart = 0;
    for (std::size_t i = 0; i < a.size(); i++) {
        son += a[i] * a[i];
        ecart += (a[i] - b[i]) * (a[i] - b[i]);
    }
    return 10 * std::log10(std::max(ecart, 1e-30) / std::max(son, 1e-30));
}

// ---- L'étage des pistes seul, huit sons donnés. Ce qui n'y passe pas s'y ajoute, comme dans le moteur.
class EtagePistes {
public:
    EtagePistes() {
        ctx.regler(48000);
        ctx.tempo = 124;
        ctx.graine = 1;
        live.preparer(ctx);
    }
    Son passer(const std::array<Son, PISTES>& entrees, std::size_t n) {
        const SansDenormaux sans;
        Son s{Signal(n), Signal(n), 48000};
        for (std::size_t i = 0; i < n; i += LOT_MAX) {
            if (i % TOUR == 0) live.tour(0);
            Lot lot;
            lot.ctx = &ctx;
            lot.debut = static_cast<int>(i % TOUR);
            lot.n = LOT_MAX;
            lot.tranche = GENERAL;
            live::Live::Cotes pistes[PISTES];
            for (std::size_t p = 0; p < PISTES; p++) {
                pistes[p] = {&entrees[p].g[i], &entrees[p].d[i]};
                if ((live.prises() >> p & 1) != 0) continue;
                for (std::size_t j = i; j < i + LOT_MAX; j++) {
                    s.g[j] += entrees[p].g[j];
                    s.d[j] += entrees[p].d[j];
                }
            }
            live.traiter_les_pistes(lot, pistes, &s.g[i], &s.d[i]);
            ctx.trame += LOT_MAX;
        }
        return s;
    }
    live::Live live{true};
    Contexte ctx;
};

// Huit sinus sans fin, un par piste ; une seule : les autres se taisent.
struct Sources {
    static constexpr double HZ[PISTES] = {208, 131, 277, 330, 98, 247, 165, 392};
    std::uint8_t lesquelles = 255;
    std::size_t t = 0;
    std::array<Son, PISTES> suite(std::size_t n) {
        std::array<Son, PISTES> r;
        for (std::size_t p = 0; p < PISTES; p++) {
            Signal s(n);
            if ((lesquelles >> p & 1) != 0)
                for (std::size_t i = 0; i < n; i++) s[i] = 0.12 * std::sin(2 * std::numbers::pi * HZ[p] * static_cast<double>(t + i) / 48000);
            r[p] = des_deux_cotes(s);
        }
        t += n;
        return r;
    }
};

// ---- Le moteur entier. Trois sinus tenus, à trois pistes.
struct Tenu {
    Atelier m{OptionsAtelier{48000, 0, 1, true, false, true}};
    Tenu() {
        for (const auto& [t, note] : {std::pair{0, 60}, std::pair{1, 48}, std::pair{8, 67}}) {
            const auto tranche = static_cast<std::uint8_t>(t);
            m.regler(tranche, 0, id::melange_osc1, 0);
            m.regler(tranche, 0, id::melange_sub, 100);
            m.regler(tranche, 0, id::tranche_volume, -12);
            Evenement e;
            e.sorte = atelier::Sorte::NoteJouee;
            e.tranche = tranche;
            e.note = static_cast<std::uint8_t>(note);
            e.valeur = 100;
            m.jouer(e);
        }
        rendre(1.5);
    }
    Son rendre(double secondes) {
        Son s{Signal(trames(secondes)), Signal(trames(secondes)), 48000};
        m.rendre(s.g.data(), s.d.data(), s.g.size());
        return s;
    }
};

// Le morceau des maquettes, un geste tenu un temps, puis rendu ; « avant » : ce qu'on dit d'abord au moteur.
std::vector<double> jouer(std::uint8_t g, float dose, const std::function<void(Regie&)>& avant) {
    Regie r;
    r.dire(msg::ProjetDebut{});
    dire_les_maquettes([&r](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { r.dire(msg::Reglage{t, rang, i, v}); });
    r.dire(msg::ProjetFin{});
    r.rendre(4);
    avant(r);
    r.dire(msg::Transport{1, 0});
    r.rendre(40);
    r.dire(msg::LiveDose{g, dose});
    r.rendre(50);
    r.dire(msg::LiveDose{g, 0});
    r.rendre(40);
    std::vector<double> s = r.g;
    s.insert(s.end(), r.d.begin(), r.d.end());
    return s;
}

void a_l_octet(std::uint8_t de, std::uint8_t a) {
    const std::vector<double> rien = jouer(geste::filtre, 0, [](Regie&) {});
    for (std::uint8_t g = de; g < a; g++) {
        const std::vector<double> d_avant = jouer(g, 0.7f, [](Regie&) {});
        // L'étage des pistes est construit, il a visé, et il s'en est remis : le geste reprend tout.
        const std::vector<double> tout = jouer(g, 0.7f, [g](Regie& r) {
            r.dire(msg::LiveViser{g, 0b101});
            r.dire(msg::LiveAxe{geste::filtre, 1, 0.5f});
            r.dire(msg::LiveAxe{geste::filtre, 1, 0});
            r.dire(msg::LiveAxe{g, 0, 0});
            r.dire(msg::LiveViser{g, 255});
        });
        // De même, et il ne prend rien.
        const std::vector<double> aucune = jouer(g, 0.7f, [g](Regie& r) {
            r.dire(msg::LiveViser{g, 0b101});
            r.dire(msg::LiveViser{g, 0});
        });
        const bool pareil = tout == d_avant, immobile = aucune == rien, agit = d_avant != rien;
        std::printf("    %-10s tout visé : %s ; rien de visé : %s\n", NOMS[g], pareil ? "les mêmes octets" : "UN AUTRE SON", immobile ? "les octets d'aucun geste" : "LE SON BOUGE");
        VERIFIER(pareil && immobile && agit);
    }
}

}  // namespace

ESSAI(viser_a_l_octet_les_six_premiers) { a_l_octet(0, 6); }
ESSAI(viser_a_l_octet_les_six_autres) { a_l_octet(6, 12); }

ESSAI(viser_une_piste_c_est_le_geste_sur_elle_seule) {
    // Une piste visée, seule à sonner : une fois pris, le geste en fait ce qu'il fait du même son au général.
    for (const std::uint8_t g : {geste::filtre, geste::bits, geste::distorsion, geste::hachoir, geste::echo}) {
        Etage tout;
        EtagePistes une;
        une.live.viser(g, 0b100);
        Sources a{0b100}, b{0b100};
        const std::size_t n = trames(0.5);
        tout.live.doser(g, 0.6);
        une.live.doser(g, 0.6);
        double pire = SILENCE_DB;
        for (int k = 0; k < 8; k++) {
            const Son x = tout.passer(a.suite(n)[2]), y = une.passer(b.suite(n), n);
            if (k >= 6) pire = std::max(pire, residu_db(x.g, y.g));
        }
        std::printf("    %-10s à %.0f dB l'un de l'autre\n", NOMS[g], pire);
        VERIFIER(pire < -90);
    }
}

ESSAI(viser_laisse_les_autres_au_bit_pres) {
    // Deux pistes sonnent ; le geste vise la troisième, qui se tait : rien ne bouge, quel qu'il soit.
    for (const std::uint8_t g : DE_L_ETAGE) {
        EtagePistes e, rien;
        e.live.viser(g, 0b1000);
        e.live.doser(g, 1);
        Sources a{0b11}, b{0b11};
        const std::size_t n = trames(1);
        const Son x = e.passer(a.suite(n), n), y = rien.passer(b.suite(n), n);
        VERIFIER(x.g == y.g && x.d == y.d && (e.live.prises() & 0b11) == 0);
    }
}

ESSAI(viser_ne_claque_pas) {
    // Le geste tenu, on vise l'une, l'autre, les deux, d'autres ; puis on le rend. Le pire, contre ce que l'effet met de
    // lui-même là-haut quand on n'y touche pas : la Distorsion et les Bits en font d'autant plus qu'on leur donne de pistes.
    const int fois = sous_sanitaire() ? 1 : 4;
    for (const std::uint8_t g : DE_L_ETAGE) {
        EtagePistes e;
        Sources s;
        const auto passer = [&](double secondes) { return e.passer(s.suite(trames(secondes)), trames(secondes)); };
        passer(0.3);
        double tenu = SILENCE_DB, pire = SILENCE_DB;
        for (int k = 0; k < fois; k++) {
            e.live.viser(g, 0b1);
            Son x = passer(0.05 + 0.001 * k);
            e.live.doser(g, 0.5);
            ajouter(x, passer(0.25));
            for (const int vise : {0b10, 0b11, 0b10011, 0b11111111, 0b100}) {
                e.live.viser(g, static_cast<std::uint8_t>(vise));
                ajouter(x, passer(0.15 + 0.0013 * k));
                const Son pose = passer(0.1);
                tenu = std::max(tenu, la_haut(pose));
                ajouter(x, pose);
            }
            e.live.viser(g, 0b1011);
            ajouter(x, passer(0.02));
            e.live.doser(g, 0);
            ajouter(x, passer(0.4));
            pire = std::max(pire, la_haut(x));
        }
        std::printf("    %-10s %.0f dB ; tenu, de lui-même %.0f dB\n", NOMS[g], pire, tenu);
        VERIFIER(pire < std::max(VISEE_DB, tenu + 3));
    }
}

ESSAI(viser_deux_gestes_qui_se_croisent_ne_claque_pas) {
    // Le Filtre et l'Écho n'ont qu'une piste en commun ; l'un se prend et se rend pendant que l'autre tient.
    EtagePistes e;
    Sources s;
    const auto passer = [&](double secondes) { return e.passer(s.suite(trames(secondes)), trames(secondes)); };
    e.live.viser(geste::filtre, 0b0111);
    e.live.viser(geste::echo, 0b1100);
    e.live.viser(geste::flanger, 0b0010);
    Son x = passer(0.2);
    for (int k = 0; k < 3; k++) {
        e.live.doser(geste::echo, 0.6);
        ajouter(x, passer(0.2));
        e.live.doser(geste::filtre, 0.6);
        ajouter(x, passer(0.2));
        e.live.doser(geste::flanger, 0.5);
        ajouter(x, passer(0.13));
        e.live.doser(geste::echo, 0);
        e.live.viser(geste::echo, static_cast<std::uint8_t>(k == 1 ? 0b0001 : 0b1100));
        ajouter(x, passer(0.17));
        e.live.doser(geste::filtre, 0);
        ajouter(x, passer(0.2));
        e.live.doser(geste::flanger, 0);
        ajouter(x, passer(0.1));
    }
    const double pire = la_haut(x);
    std::printf("    %.0f dB\n", pire);
    VERIFIER(pire < VISEE_DB);
    // Tout rendu : la somme des pistes, au bit près, une fois l'Écho endormi.
    for (int k = 0; k < 12; k++) passer(1);
    Sources b;
    b.t = s.t;
    EtagePistes rien;
    const Son y = passer(0.5), z = rien.passer(b.suite(trames(0.5)), trames(0.5));
    VERIFIER(y.g == z.g && e.live.prises() == 0 && !e.live.sonne());
}

ESSAI(viser_dans_le_moteur_ne_claque_pas) {
    // Le moteur entier : tout, puis une piste, puis deux, puis rien, le geste toujours tenu ; et une piste se coupe.
    for (const std::uint8_t g : {geste::filtre, geste::echo, geste::reverbe, geste::flanger, geste::infini, geste::gel}) {
        Tenu t;
        t.m.doser(g, 0.5);
        Son x = t.rendre(0.4);
        for (const std::uint8_t vise : {bit(1), std::uint8_t(bit(1) | bit(8)), std::uint8_t{255}, std::uint8_t{0}, bit(0), std::uint8_t{255}}) {
            t.m.viser(g, vise);
            ajouter(x, t.rendre(0.2));
        }
        t.m.viser(g, bit(1));
        ajouter(x, t.rendre(0.2));
        t.m.regler(1, 0, id::tranche_muet, 1);
        ajouter(x, t.rendre(0.2));
        t.m.regler(1, 0, id::tranche_muet, 0);
        t.m.regler(8, 0, id::tranche_solo, 1);
        ajouter(x, t.rendre(0.2));
        t.m.regler(8, 0, id::tranche_solo, 0);
        ajouter(x, t.rendre(0.2));
        t.m.doser(g, 0);
        ajouter(x, t.rendre(0.3));
        const double pire = la_haut(x);
        std::printf("    %-10s %.0f dB\n", NOMS[g], pire);
        VERIFIER(pire < VISEE_DB && t.m.ecartes() == 0);
    }
}

ESSAI(viser_le_gel_ne_tient_que_la_piste_visee) {
    // Tout s'arrête au moment du geste : ce qui dure est la piste visée. On l'a visée une demi-seconde plus tôt ; avant, une
    // autre, que le Gel a oubliée.
    EtagePistes e;
    Sources s{0b11};
    const std::size_t n = trames(0.5);
    e.live.viser(geste::gel, 0b10);
    e.passer(s.suite(n), n);
    e.live.viser(geste::gel, 0b01);
    e.passer(s.suite(n), n);
    e.live.doser(geste::gel, 0.5);
    s.lesquelles = 0;
    e.passer(s.suite(n), n);
    const Son x = e.passer(s.suite(n), n);
    const double visee = raie_db(x.g, 48000, Sources::HZ[0]), autre = raie_db(x.g, 48000, Sources::HZ[1]);
    std::printf("    la piste visée à %.0f dB, l'autre à %.0f dB\n", visee, autre);
    VERIFIER(visee > -30 && autre < visee - 40);
}

ESSAI(viser_break_et_roulement) {
    using Fait = atelier::Sorte;
    // Break sur la basse seule : le kick bat toujours. Roulement sans la batterie : rien ne roule.
    const auto compter = [](std::uint8_t g, std::uint8_t pistes) {
        Regie r;
        r.dire(msg::ProjetDebut{});
        dire_les_maquettes([&r](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { r.dire(msg::Reglage{t, rang, i, v}); });
        for (std::uint16_t k = 0; k < 64; k += 4) r.dire(msg::Reglage{1, k, id::pas_actif, 1});
        r.dire(msg::ProjetFin{});
        r.dire(msg::LiveViser{g, pistes});
        r.dire(msg::LiveDose{g, 0.5f});
        r.dire(msg::Transport{1, 0});
        r.rendre(300);
        std::array<int, 3> n{};       // la basse, le kick, la caisse
        for (std::size_t i = 0; i < r.espion->nombre; i++) {
            const Evenement& e = r.espion->vus[i].e;
            if (e.sorte == Fait::NoteJouee && e.tranche == 1) n[0]++;
            if (e.sorte == Fait::Frappe && e.tranche == PISTE_BATTERIE && e.rang < 2) n[1 + e.rang]++;
        }
        return n;
    };
    const auto libre = compter(geste::break_, 0), tout = compter(geste::break_, 255), basse = compter(geste::break_, bit(1)), kick = compter(geste::break_, bit(4));
    std::printf("    la basse, le kick : %d et %d sans break ; %d et %d avec ; sur la basse seule %d et %d ; sur la batterie %d et %d\n", libre[0], libre[1], tout[0], tout[1], basse[0], basse[1], kick[0], kick[1]);
    VERIFIER(libre[0] > 4 && libre[1] > 4 && tout[0] == 0 && tout[1] == 0);
    VERIFIER(basse[0] == 0 && basse[1] == libre[1] && kick[0] == libre[0] && kick[1] == 0);
    const auto roule = compter(geste::roulement, 255), sans = compter(geste::roulement, bit(1)), avec = compter(geste::roulement, bit(4));
    VERIFIER(roule[2] > libre[2] + 10 && avec == roule && sans == libre);
}

ESSAI(viser_ce_qui_ne_se_vise_pas_se_dit) {
    // Fill et Energy sont à la batterie ; quatre gestes ont un doigt, et deux axes.
    Regie r;
    std::vector<msg::Ignore> dits;
    r.noter_les(dits);
    r.dire(msg::LiveViser{geste::filtre, 3});
    r.dire(msg::LiveViser{geste::break_, 3});
    r.dire(msg::LiveAxe{geste::bits, 1, 2});
    VERIFIER(dits.empty());
    for (const std::uint8_t g : {geste::relance, geste::energie, std::uint8_t{99}}) r.dire(msg::LiveViser{g, 3});
    r.dire(msg::LiveAxe{geste::distorsion, 0, 1});
    r.dire(msg::LiveAxe{geste::echo, 2, 1});
    VERIFIER(dits.size() == 5 && std::all_of(dits.begin(), dits.end(), [](const msg::Ignore& i) { return i.quoi == 1; }));
}

ESSAI(viser_ce_que_font_les_axes) {
    const std::size_t n = trames(1);
    const auto rester = [n](std::uint8_t g, double dose, double x, double y, double hz) {
        Etage e;
        e.live.incliner(g, 0, x);
        e.live.incliner(g, 1, y);
        e.live.doser(g, dose);
        const Son s = des_deux_cotes(sinus(hz, 0.2, 48000, n));
        e.passer(s);
        return raie_db(e.passer(s).g, 48000, hz) - en_db(0.2);
    };
    // Le Filtre à mi-course coupe à 1,4 kHz : la résonance y monte ou s'en va. De l'autre côté, il coupe les graves.
    const double plate = rester(geste::filtre, 0.5, 0, -1, 1407), repos = rester(geste::filtre, 0.5, 0, 0, 1407), chante = rester(geste::filtre, 0.5, 0, 1, 1407);
    const double grave = rester(geste::filtre, 0.6, 1, 0, 60), aigu = rester(geste::filtre, 0.6, 1, 0, 8000), passe = rester(geste::filtre, 0.6, 0, 0, 60);
    std::printf("    Filtre, à sa coupure : %.1f, %.1f, %.1f dB ; fermé par le bas : 60 Hz à %.0f dB, 8 kHz à %.1f (ce qu'il laisse passer, fermé par le haut : %.1f)\n", plate, repos, chante, grave, aigu, passe);
    VERIFIER(plate < repos - 1 && chante > repos + 6 && chante < 24 && grave < -30 && std::fabs(aigu - passe) < 1);

    // L'Écho : un clic, et ce qui en revient. Le temps, puis la troisième répétition.
    const auto echo = [n](double x, double y) {
        Etage e;
        e.live.incliner(geste::echo, 0, x);
        e.live.incliner(geste::echo, 1, y);
        e.live.doser(geste::echo, 0.8);
        // Le temps y glisse, comme une bande : qu'il soit arrivé avant le clic.
        for (int k = 0; k < 4; k++) e.passer(des_deux_cotes(silence(n)));
        Signal clic(trames(4));
        clic[64] = 0.5;
        const Son s = e.passer(des_deux_cotes(clic));
        const double pas = 15.0 / 124 * 48000;
        std::array<double, 2> r{};
        std::size_t ou = 200;
        for (std::size_t i = 200; i < s.g.size(); i++)
            if (std::fabs(s.g[i]) > std::fabs(s.g[ou])) ou = i;
        r[0] = (static_cast<double>(ou) - 64) / pas;
        const auto la = static_cast<std::size_t>(64 + 3 * std::round(r[0]) * pas);
        double crete = 0;
        for (std::size_t i = la - 300; i < la + 300; i++) crete = std::max(crete, std::fabs(s.g[i]));
        r[1] = en_db(crete / std::fabs(s.g[ou]));
        return r;
    };
    const auto court = echo(-1, 0), au_repos = echo(0, 0), long_ = echo(1, 0), une = echo(0, -1), toutes = echo(0, 1);
    std::printf("    Écho : %.2f, %.2f, %.2f doubles croches ; la troisième répétition sous la première : %.0f, %.0f, %.0f dB\n", court[0], au_repos[0], long_[0], une[1], au_repos[1], toutes[1]);
    VERIFIER_PROCHE(court[0], 1, 0.01);
    VERIFIER_PROCHE(au_repos[0], 3, 0.01);
    VERIFIER_PROCHE(long_[0], 8, 0.01);
    VERIFIER(une[1] < au_repos[1] - 15 && toutes[1] > au_repos[1] + 6);

    // La Réverbe : ce qui reste deux secondes après un bruit, d'après sa durée ; et sa quantité.
    const auto queue = [n](double x, double y) {
        Etage e;
        e.live.incliner(geste::reverbe, 0, x);
        e.live.incliner(geste::reverbe, 1, y);
        e.live.doser(geste::reverbe, 0.7);
        e.passer({bruit(0.2, n, 3), bruit(0.2, n, 4), 48000});
        const Son rien = des_deux_cotes(silence(n));
        const double tot = niveaux(e.passer(rien).g).rms_db;
        return std::array{tot, niveaux(e.passer(rien).g).rms_db - tot};
    };
    const auto piece = queue(-1, 0), salle = queue(0, 0), sans_fin = queue(1, 0), forte = queue(0, 1), nulle = queue(0, -1);
    std::printf("    Réverbe, ce qu'elle perd en une seconde : %.0f, %.0f, %.0f dB ; sa quantité à fond : %+.1f dB, à rien : %.0f dB\n", piece[1], salle[1], sans_fin[1], forte[0] - salle[0], nulle[0]);
    VERIFIER(piece[1] < salle[1] - 20 && sans_fin[1] > salle[1] + 8 && std::fabs(forte[0] - salle[0] - 6) < 0.5 && nulle[0] < -120);

    // Les Bits : la finesse est du bruit en plus ou en moins ; sa fréquence, du repliement.
    const auto sale = [n](double x, double y) {
        Etage e;
        e.live.incliner(geste::bits, 0, x);
        e.live.incliner(geste::bits, 1, y);
        e.live.doser(geste::bits, 0.5);
        const Son s = des_deux_cotes(sinus(220, 0.4, 48000, n));
        e.passer(s);
        return repliement(e.passer(s).g, 48000, 220).total_db;
    };
    const double fin = sale(0, -1), au_milieu = sale(0, 0), gros = sale(0, 1), clair = sale(-1, 0), casse = sale(1, 0);
    std::printf("    Bits, ce qui n'est pas du sinus : %.0f, %.0f, %.0f dB en hauteur ; %.0f, %.0f dB en travers\n", fin, au_milieu, gros, clair, casse);
    VERIFIER(gros > au_milieu + 2 && casse > au_milieu + 3 && clair < au_milieu - 3 && fin <= au_milieu + 1);
}

ESSAI(viser_un_doigt_qui_bouge_ne_claque_pas) {
    // Soixante fois par seconde, un cercle : la dose, les deux axes. Puis un doigt levé et reposé à l'autre bout de chaque axe,
    // dix fois par seconde. Le temps de l'Écho y glisse comme une bande, jusqu'à quatre fois plus vite : relues plusieurs fois,
    // ses répétitions montent d'autant d'octaves. C'est le geste, pas un claquement : on le juge sans qu'elles se relisent.
    for (const std::uint8_t g : {geste::filtre, geste::echo, geste::reverbe}) {
        EtagePistes e;
        Sources s{0b11};
        e.live.viser(g, 0b1);
        const std::size_t n = TOUR * 12;
        const auto mener = [&](int images, const auto& place) {
            Son x{{}, {}, 48000};
            for (int k = 0; k < images; k++) {
                const std::array<double, 3> v = place(k);
                e.live.doser(g, v[0]);
                // Le Filtre ne change de côté qu'ouvert : l'écran passe par le milieu. Ici, il reste du sien.
                e.live.incliner(g, 0, g == geste::filtre ? 0 : v[1]);
                e.live.incliner(g, 1, v[2]);
                ajouter(x, e.passer(s.suite(n), n));
            }
            return la_haut(x);
        };
        mener(12, [](int) { return std::array{0.9, 0.0, 1.0}; });
        const double cercle = mener(60, [](int k) {
            const double a = 2 * std::numbers::pi * k / 60;
            return std::array{0.5 + 0.4 * std::cos(a), std::sin(a), std::cos(2 * a)};
        });
        // Les répétitions d'avant finissent.
        mener(150, [](int) { return std::array{0.0, 0.0, -1.0}; });
        const double travers = mener(48, [](int k) { return std::array{0.6, k / 6 % 2 != 0 ? 1.0 : -1.0, -1.0}; });
        mener(100, [](int) { return std::array{0.6, 0.0, 0.0}; });
        const double hauteur = mener(48, [](int k) { return std::array{0.6, 0.0, k / 6 % 2 != 0 ? 1.0 : -1.0}; });
        std::printf("    %-10s en cercle %.0f dB, jeté en travers %.0f, en hauteur %.0f\n", NOMS[g], cercle, travers, hauteur);
        VERIFIER(cercle < VISEE_DB && travers < VISEE_DB && hauteur < VISEE_DB);
    }
}

ESSAI(viser_rend_ses_pistes_et_laisse_la_carte_se_fermer) {
    // Un geste oublié en l'air sur du silence, et tous rendus : plus rien ne passe par l'étage.
    EtagePistes e;
    Sources s{0};
    const std::size_t n = trames(1);
    for (const std::uint8_t g : DE_L_ETAGE) {
        e.live.viser(g, 0b110);
        e.live.doser(g, 0.8);
    }
    for (int k = 0; k < 4; k++) e.passer(s.suite(n), n);
    VERIFIER(e.live.au_repos() && e.live.prises() == 0b110);
    for (const std::uint8_t g : DE_L_ETAGE) e.live.doser(g, 0);
    for (int k = 0; k < 4; k++) e.passer(s.suite(n), n);
    VERIFIER(e.live.prises() == 0 && !e.live.sonne());
}

BANC(viser_cout) {
    // Ce qu'il prend la première fois qu'on vise, dans le fil des ordres.
    malloc_statistics_t avant{}, apres{};
    malloc_zone_statistics(nullptr, &avant);
    std::unique_ptr<live::Live> neuf;
    Contexte ctx;
    ctx.regler(48000);
    const double pose = calcul_s([&] {
        neuf = std::make_unique<live::Live>(true);
        neuf->preparer(ctx);
    });
    malloc_zone_statistics(nullptr, &apres);
    std::printf("    la première fois qu'on vise : %.1f Mo, en %.0f ms\n", static_cast<double>(apres.size_in_use - avant.size_in_use) / 1e6, 1e3 * pose);
    const std::size_t n = trames(1);
    Sources s;
    const std::array<Son, PISTES> entrees = s.suite(n);
    const auto cout = [&](std::uint8_t pistes, const auto& gestes, double dose) {
        EtagePistes e;
        for (const std::uint8_t g : gestes) {
            e.live.viser(g, pistes);
            e.live.doser(g, dose);
        }
        e.passer(entrees, n);
        double c = 1e9;
        for (int k = 0; k < 3; k++) c = std::min(c, calcul_s([&] { e.passer(entrees, n); }));
        return c;
    };
    const double repos = cout(0, std::initializer_list<std::uint8_t>{}, 0);
    dire_cout("construit, rien de visé (l'essai compris)", repos, 1);
    dire_cout("les dix visent quatre pistes, au repos", cout(0b10011, DE_L_ETAGE, 0) - repos, 1);
    for (const std::uint8_t g : {geste::filtre, geste::echo, geste::bits, geste::reverbe}) dire_cout(NOMS[g], cout(0b10011, std::initializer_list<std::uint8_t>{g}, 0.7) - repos, 1);
    dire_cout("les dix, à fond, sur trois pistes", cout(0b10011, DE_L_ETAGE, 1) - repos, 1);
    // Au pire : chacun vise les siennes, et les étages ne se confondent jamais.
    EtagePistes e;
    std::uint8_t k = 0;
    for (const std::uint8_t g : DE_L_ETAGE) {
        e.live.viser(g, static_cast<std::uint8_t>(0b111 << (k++ % 6)));
        e.live.doser(g, 1);
    }
    e.passer(entrees, n);
    dire_cout("les dix, à fond, chacun sur trois autres", calcul_s([&] { e.passer(entrees, n); }) - repos, 1);
}
