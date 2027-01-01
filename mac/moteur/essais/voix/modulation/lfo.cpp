// TakoTakt Atelier : les LFO. Leurs formes, leur place (dix minutes calées sur le morceau sans dériver : la
// promesse de S12), leurs départs, la montée, le lissage, le dessin à la main.
#include <math.h>

#include <numbers>

#include "voix/modulation/outils_modulation.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

double fraction(double x) { return x - std::floor(x); }
double sinus_de(double cycles) { return std::sin(2 * std::numbers::pi * fraction(cycles)); }

}  // namespace

ESSAI(modulation_un_lfo_cale_ne_derive_pas_en_dix_minutes) {
    // 124,7 BPM, des triolets de croche : ni le temps ni le cycle ne tombent sur une trame. Attendu : la place
    // calculée d'un coup depuis le nombre de trames, jamais accumulée.
    constexpr std::size_t TRAMES = 600 * 48000, MORCEAU = 16 * 3000;
    for (int depart : {0, 1}) {        // libre (il relit la place du morceau) ; à la note (il compte ses trames)
        SourceSeule s(reg::source::lfo1);
        s.ctx.tempo = 124.7;
        s.ctx.lecture = true;
        s.regler("lfo1.synchro", 1);
        s.regler("lfo1.division", 11);
        s.regler("lfo1.depart", depart);
        s.attaquer();
        const long double cycles = 124.7L / 60 / 48000 * 3;
        double pire = 0, bloc[LOT_MAX];
        for (std::size_t t = 0; t < TRAMES; t += LOT_MAX) {
            s.lot(LOT_MAX, bloc);
            if (t % MORCEAU != 0 && t + LOT_MAX < TRAMES) continue;
            for (int i = 0; i < LOT_MAX; i++) {
                const long double place = cycles * static_cast<long double>(t + static_cast<std::size_t>(i));
                pire = std::max(pire, std::fabs(bloc[i] - sinus_de(static_cast<double>(place - std::floor(place)))));
            }
        }
        // Un écart de e sur un sinus : e / 2π cycle au passage par zéro.
        std::printf("    %s : au plus %.1e cycle d'écart en dix minutes (3 741 cycles)\n", depart == 0 ? "calé sur le morceau" : "parti de la note   ", pire / (2 * std::numbers::pi));
        VERIFIER(pire < 1e-6);
    }
}

ESSAI(modulation_les_formes_d_un_lfo) {
    // Un cycle de 1 000 trames ; à la note : il part de sa phase 0.
    const double attendues[8][5] = {
        // à 0 ; 1/8 ; 3/8 ; 5/8 ; 7/8 du cycle
        {0, 0.5, 0.5, -0.5, -0.5}, {1, 1, 1, -1, -1}, {-1, -0.75, -0.25, 0.25, 0.75}, {0, 0, 0, 0, 0},
        {0, std::numbers::sqrt2 / 2, std::numbers::sqrt2 / 2, -std::numbers::sqrt2 / 2, -std::numbers::sqrt2 / 2},
        {1, 0.75, 0.25, -0.25, -0.75}, {-1, -5.0 / 7, -1.0 / 7, 3.0 / 7, 1}, {0, 0, 0, 0, 0}};
    for (int forme = 0; forme < 8; forme++) {
        SourceSeule s(reg::source::lfo2);
        s.regler("lfo2.forme", forme);
        s.regler("lfo2.depart", 1);
        s.regler("lfo2.vitesse", 8);
        s.attaquer();
        const Signal v = s.rendre(1);
        for (double x : v) VERIFIER(x >= -1.0000001 && x <= 1.0000001);
        if (forme == 3) {
            // Le hasard : une valeur par cycle, une autre au suivant, la même pour la même graine.
            for (int c = 0; c < 8; c++) VERIFIER(v[static_cast<std::size_t>(6000 * c + 5)] == v[static_cast<std::size_t>(6000 * c + 5990)]);
            VERIFIER(v[5] != v[6005] && v[6005] != v[12005]);
            SourceSeule autre(reg::source::lfo2);
            autre.regler("lfo2.forme", forme);
            autre.regler("lfo2.depart", 1);
            autre.regler("lfo2.vitesse", 8);
            autre.attaquer();
            VERIFIER(nul_db(v, autre.rendre(1)) == SILENCE_DB);
            autre.attaquer(false, false, 8);
            VERIFIER(autre.rendre(0.01)[3] != v[3]);
            continue;
        }
        const double places[5] = {0, 0.125, 0.375, 0.625, 0.875};
        for (int k = 0; k < 5; k++) VERIFIER_PROCHE(v[static_cast<std::size_t>(6000 * (1 + places[k]) + 1)], attendues[forme][k], 0.002);
    }
    // La phase le décale : à 90°, le sinus part d'en haut.
    SourceSeule s(reg::source::lfo1);
    s.regler("lfo1.depart", 1);
    s.regler("lfo1.phase", 90);
    s.attaquer();
    VERIFIER_PROCHE(s.rendre(0.01)[0], 1, 1e-6);
}

ESSAI(modulation_un_lfo_libre_est_le_meme_pour_toutes_les_voix) {
    for (int forme : {3, 4})
        for (int synchro : {0, 1}) {
            // Deux voix nées à 0,37 s d'écart, l'une sans jamais avoir été lue entre-temps.
            SourceSeule a(reg::source::lfo1), b(reg::source::lfo1), c(reg::source::lfo1);
            for (SourceSeule* s : {&a, &b, &c}) {
                s->regler("lfo1.forme", forme);
                s->regler("lfo1.synchro", synchro);
                s->regler("lfo1.division", 6);
                s->regler("lfo1.vitesse", 3.7);
                s->attaquer();
            }
            Signal va = a.rendre(1);
            const Signal suite(va.begin() + 17776, va.end());
            b.ctx.trame = 17776;
            VERIFIER(nul_db(suite, b.trames(suite.size())) < -120);
            // Un trou : aucun fil ne le lisait. Il reprend où il en serait.
            c.trames(4000);
            c.ctx.trame = 17776;
            VERIFIER(nul_db(suite, c.trames(suite.size())) < -120);
        }
}

ESSAI(modulation_les_departs_d_un_lfo) {
    // À la mesure, une noire pointée repart à chaque mesure ; libre, elle roule par-dessus. De même cinq et sept doubles croches,
    // qui n'y retombent jamais ; seize mesures, plus longues que la mesure, n'y repartent pas.
    for (const auto& [division, cycle] : {std::pair{13, 1.5}, {17, 1.25}, {18, 1.75}, {16, 64.0}}) {
        for (int depart : {0, 2}) {
            SourceSeule s(reg::source::lfo1);
            s.ctx.tempo = 120;
            s.ctx.lecture = true;
            s.regler("lfo1.synchro", 1);
            s.regler("lfo1.division", division);
            s.regler("lfo1.depart", depart);
            s.attaquer();
            const Signal v = s.rendre(8);
            // Au milieu de la troisième mesure (la noire 10,5), et juste avant.
            for (double noire : {2.2, 5.0, 10.5, 15.3}) {
                const double ici = depart == 2 && cycle <= 4 ? std::fmod(noire, 4) : noire;
                VERIFIER_PROCHE(v[static_cast<std::size_t>(noire * 24000)], sinus_de(ici / cycle), 1e-3);
            }
            // La mesure coupe un cycle en deux : le saut se rattrape en 5 ms, il ne claque pas.
            VERIFIER(plus_grand_pas(v, v[0]) < 0.02);
        }
    }
    // En Hz, à la mesure : il repart de sa phase à chaque mesure, et compte ses hertz entre deux.
    SourceSeule h(reg::source::lfo1);
    h.ctx.tempo = 100;
    h.ctx.lecture = true;
    h.depart_noires = 2.5;
    h.regler("lfo1.vitesse", 1.3);
    h.regler("lfo1.depart", 2);
    h.attaquer();
    const Signal v = h.rendre(4);
    for (double s : {0.1, 0.8, 1.5, 3.0}) {
        const double noire = 2.5 + s * 100 / 60;
        VERIFIER_PROCHE(v[static_cast<std::size_t>(s * 48000)], sinus_de(std::fmod(noire, 4) * 0.6 * 1.3), 1e-3);
    }
    // À la note, Mono : la note reprise le fait repartir, sans saut.
    SourceSeule m(reg::source::lfo1);
    m.regler("lfo1.depart", 1);
    m.regler("lfo1.vitesse", 5);
    m.attaquer();
    const Signal avant = m.rendre(0.05);
    m.attaquer(true);
    const Signal apres = m.rendre(0.1);
    VERIFIER_PROCHE(avant.back(), 1, 0.01);
    VERIFIER(plus_grand_pas(apres, avant.back()) < 0.01);
    VERIFIER_PROCHE(apres[2400], sinus_de(0.25), 0.001);
    // La lecture saute ailleurs (une boucle, une autre mesure) : pareil.
    SourceSeule l(reg::source::lfo1);
    l.ctx.lecture = true;
    l.regler("lfo1.synchro", 1);
    l.regler("lfo1.division", 1);
    l.attaquer();
    const double ici = l.rendre(1).back();
    l.depart_noires = 9;
    VERIFIER(plus_grand_pas(l.rendre(0.1), ici) < 0.012);
}

ESSAI(modulation_un_lfo_qui_ne_passe_qu_une_fois) {
    // Un tour de 24 000 trames (2 Hz, ou une noire à 120), pendant que le morceau joue ailleurs dans sa mesure : il part de la
    // note, trace le même tour que le départ « Note », puis tient son bout.
    const double bouts[7] = {0, -1, 1, 0, 0, -1, 1};       // Tri., Carré, Scie, Hasard (sa valeur), Sinus, Descente, Escalier
    for (int synchro : {0, 1})
        for (int forme = 0; forme < 7; forme++) {
            SourceSeule une(reg::source::lfo1), note(reg::source::lfo1);
            for (SourceSeule* s : {&une, &note}) {
                s->ctx.tempo = 120;
                s->ctx.lecture = true;
                s->depart_noires = 2.3;
                s->regler("lfo1.forme", forme);
                s->regler("lfo1.synchro", synchro);
                s->regler("lfo1.division", 5);
                s->regler("lfo1.vitesse", 2);
                s->regler("lfo1.depart", s == &une ? 3 : 1);
                s->attaquer();
            }
            const Signal a = une.trames(72000), b = note.trames(23990);
            VERIFIER(nul_db(b, Signal(a.begin(), a.begin() + 23990)) == SILENCE_DB);
            const double bout = forme == 3 ? a[0] : bouts[forme];
            for (std::size_t i = 24010; i < a.size(); i += 97) VERIFIER_PROCHE(a[i], bout, 1e-7);
            // Une note liée ne le relance pas ; reprise (Mono), il repart, sans saut.
            une.attaquer(false, true);
            VERIFIER_PROCHE(une.trames(100).back(), bout, 1e-7);
            une.attaquer(true);
            const Signal r = une.trames(24500);
            VERIFIER(plus_grand_pas(Signal(r.begin(), r.begin() + 400), bout) < 0.02);
            if (forme != 3) VERIFIER(nul_db(Signal(b.begin() + 400, b.end()), Signal(r.begin() + 400, r.begin() + 23990)) < -200);
        }
    // La phase décale tout le tour : le sinus part d'en haut, y revient, et y reste.
    SourceSeule p(reg::source::lfo1);
    p.regler("lfo1.depart", 3);
    p.regler("lfo1.vitesse", 4);
    p.regler("lfo1.phase", 90);
    p.attaquer();
    const Signal q = p.rendre(0.5);
    VERIFIER_PROCHE(q[0], 1, 1e-6);
    VERIFIER_PROCHE(q[6000], -1, 1e-6);
    VERIFIER_PROCHE(q.back(), 1, 1e-6);
    // Dessiné : le bout du dessin, et non son début.
    Dessin d;
    d.nombre = 2;
    d.points[0] = {0, 0, 0};
    d.points[1] = {1, 1, 0};
    SourceSeule m(reg::source::lfo1);
    m.dessins[0] = &d;
    m.regler("lfo1.forme", 7);
    m.regler("lfo1.depart", 3);
    m.regler("lfo1.vitesse", 20);
    m.attaquer();
    VERIFIER_PROCHE(m.rendre(0.2).back(), 1, 1e-6);
    // Choisi, ou quitté, la note tenue : sans saut.
    for (int vers : {0, 1, 2}) {
        SourceSeule c(reg::source::lfo1);
        c.regler("lfo1.forme", 2);
        c.regler("lfo1.vitesse", 3);
        c.regler("lfo1.depart", vers);
        c.attaquer();
        double avant = c.rendre(1.1).back();
        for (int depart : {3, vers}) {
            c.regler("lfo1.depart", depart);
            const Signal s = c.rendre(0.01);
            VERIFIER(plus_grand_pas(s, avant) < 0.02);
            avant = s.back();
        }
    }
}

ESSAI(modulation_un_lfo_rapide_s_entend) {
    // « Fast » : seize fois la vitesse. 2,8125 Hz font 45 Hz, et 20 en font 320.
    for (double hz : {2.8125, 20.0}) {
        SourceSeule s(reg::source::lfo1);
        s.regler("lfo1.rapide", 1);
        s.regler("lfo1.depart", 1);
        s.regler("lfo1.vitesse", hz);
        s.attaquer();
        const Signal v = s.rendre(2);
        double pire = 0;
        for (std::size_t i = 0; i < v.size(); i++) pire = std::max(pire, std::fabs(v[i] - sinus_de(16 * hz * static_cast<double>(i) / 48000)));
        VERIFIER(pire < 1e-7);
    }
    // Calé sur le tempo, il n'y change rien. Libre, il reste le même pour toutes les voix.
    for (int synchro : {0, 1}) {
        SourceSeule a(reg::source::lfo1), b(reg::source::lfo1);
        for (SourceSeule* s : {&a, &b}) {
            s->regler("lfo1.synchro", synchro);
            s->regler("lfo1.division", 6);
            s->regler("lfo1.vitesse", 3.7);
            s->regler("lfo1.rapide", synchro == 0 || s == &b ? 1 : 0);
        }
        a.attaquer();
        const Signal va = a.rendre(1);
        b.ctx.trame = 17776;
        b.attaquer();
        const Signal suite(va.begin() + 17776, va.end());
        VERIFIER(nul_db(suite, b.trames(suite.size())) < -110);
    }
    // Sur la hauteur d'un sinus de 440 Hz, à 45 Hz : une FM. Ses deux premières raies de côté ont le niveau que dit Bessel, et
    // il n'y a rien entre les raies : la hauteur se mène à chaque trame, sans marche.
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "lfo1.rapide", 1);
    e.regler(0, "lfo1.vitesse", 2.8125);
    e.fil(0, 0, reg::source::lfo1, "osc1.fin", 1);
    e.moteur().regler(0, 0, reg::id::fil_sens, 1);
    e.rendre(0);
    e.note(0, 69, 127);
    const Son son = e.rendre(6);
    const Signal tenu(son.g.begin() + 24000, son.g.end());
    const double porteuse = raie_db(tenu, 48000, 440);
    const double indice = 440 * std::log(2.0) * 48.0 / 1200 / 45;        // 1 % de 4 800 centièmes : 48, soit 12,2 Hz de part et d'autre
    const double attendu = en_db(::j1(indice) / ::j0(indice));
    std::printf("    45 Hz sur la hauteur de A4 : les raies à 395 et 485 Hz à %.2f et %.2f dB (attendu %.2f)\n", raie_db(tenu, 48000, 395) - porteuse,
                raie_db(tenu, 48000, 485) - porteuse, attendu);
    VERIFIER_PROCHE(raie_db(tenu, 48000, 395) - porteuse, attendu, 0.2);
    VERIFIER_PROCHE(raie_db(tenu, 48000, 485) - porteuse, attendu, 0.2);
    const Spectre sp = spectre(tenu, 48000);
    for (int k = -3; k < 60; k++) VERIFIER(sp.pic(440 + 45 * k + 12, 440 + 45 * k + 33) - porteuse < -100);
}

ESSAI(modulation_la_montee_et_le_lissage_d_un_lfo) {
    SourceSeule s(reg::source::lfo1);
    s.regler("lfo1.forme", 1);
    s.regler("lfo1.vitesse", 0.05);
    s.regler("lfo1.depart", 1);
    s.regler("lfo1.montee", 240);
    s.attaquer();
    const Signal v = s.rendre(0.5);
    // Le carré vaut 1 pendant dix secondes : on ne voit que la montée, droite, juste à la trame.
    VERIFIER_PROCHE(passage(v, 0.5, 0) / 48, 120, 0.05);
    VERIFIER(v[11520] == 1 && v[11517] < 1);
    // Reprise (Mono) : elle repart, sans saut.
    s.attaquer(true);
    const Signal r = s.rendre(0.3);
    VERIFIER(plus_grand_pas(r, 1) < 0.01 && r[480] < 0.1 && r.back() == 1);
    // Le lissage : un saut du carré est fait à 99 % au bout de la durée réglée.
    for (double ms : {1.0, 8.0, 50.0}) {
        SourceSeule c(reg::source::lfo1);
        c.regler("lfo1.forme", 1);
        c.regler("lfo1.vitesse", 5);
        c.regler("lfo1.depart", 1);
        c.regler("lfo1.lissage", ms);
        c.attaquer();
        const Signal w = c.rendre(0.19);
        VERIFIER(w[10] == 1);
        const Signal saut(w.begin() + 4800, w.end());
        VERIFIER_PROCHE(passage(saut, -0.98, 1) / 48, ms, 0.03 * ms + 0.03);
        VERIFIER(plus_grand_pas(saut, 1) < 2 * 2.6 / (ms * 48));
    }
}

ESSAI(modulation_un_lfo_dessine) {
    // Une descente creusée, un saut, une montée bombée, un plateau tenu jusqu'au bout.
    Dessin d;
    d.nombre = 4;
    d.points[0] = {0.1f, 1, -1};
    d.points[1] = {0.5f, 0, 0};
    d.points[2] = {0.5f, 0.25f, 1};
    d.points[3] = {0.75f, 1, 0};
    SourceSeule s(reg::source::lfo3);
    s.dessins[2] = &d;
    s.regler("lfo3.forme", 7);
    s.regler("lfo3.vitesse", 4);
    s.regler("lfo3.depart", 1);
    s.attaquer();
    const Signal v = s.rendre(0.5);
    auto a = [&](double p) { return 0.5 * (v[static_cast<std::size_t>(12000 * (1 + p))] + 1); };
    VERIFIER_PROCHE(a(0.05), 1, 1e-6);          // avant le premier point
    VERIFIER_PROCHE(a(0.3), 1 - (1 - std::pow(0.001, 0.5)) / 0.999, 1e-4);     // creusée : bien sous la moitié
    VERIFIER_PROCHE(a(0.4999), 0, 0.001);
    VERIFIER_PROCHE(a(0.5001), 0.25, 0.01);
    VERIFIER_PROCHE(a(0.625), 0.25 + 0.75 * (1 - std::pow(0.001, 0.5)) / 0.999, 1e-3);  // bombée : bien au-dessus
    VERIFIER_PROCHE(a(0.9), 1, 1e-6);           // après le dernier
    // Droit : au milieu, la moitié.
    d.points[0].courbe = 0;
    VERIFIER_PROCHE(0.5 * (s.rendre(0.25)[3600] + 1), 0.5, 1e-3);
    // Pas de dessin : rien ne bouge. Il arrive en jouant : sans saut.
    s.dessins[2] = nullptr;
    const Signal rien = s.rendre(0.1);
    VERIFIER(rien.back() == 0 && plus_grand_pas(rien, v.back()) < 0.02);
    // Un seul point, 256 points, tous à la même place : aucun faux pas.
    for (int n : {1, 2, 256}) {
        Dessin q;
        q.nombre = n;
        for (int i = 0; i < n; i++) q.points[i] = {n == 2 ? 0.5f : static_cast<float>(i) / 256, static_cast<float>(i % 2), 0.5f};
        s.dessins[2] = &q;
        for (double x : s.rendre(0.3)) VERIFIER(x >= -1.0001 && x <= 1.0001);
    }
}

ESSAI(modulation_un_lfo_au_moteur_suit_la_lecture) {
    // Un LFO d'une noire sur le volume d'une voix, la lecture menée par un séquenceur : le volume est au plus
    // haut au quart de chaque noire. À 60 BPM : aux secondes et quart.
    struct Seq : Meneur {
        std::uint64_t trames = 0;
        void tour(Contexte& ctx, FileEvenements&) noexcept [[clang::nonblocking]] override {
            ctx.lecture = true;
            ctx.noires = static_cast<double>(trames) / ctx.frequence;
            ctx.tempo = 60;
            trames += TOUR;
        }
    } seq;
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "lfo1.synchro", 1);
    e.regler(0, "lfo1.division", 5);
    e.regler(0, "ampli.volume", 50);
    e.fil(0, 0, reg::source::lfo1, "ampli.volume", 40);
    e.moteur().regler(0, 0, reg::id::fil_sens, 1);
    e.rendre(0);
    e.moteur().mener(&seq);
    e.note(0, 96, 127);
    const Son s = e.rendre(4);
    // La crête par pas de 10 ms (le retard du filtre de retour : 58 trames).
    const Signal v = enveloppe(s.g, 48000, 10);
    for (int noire = 1; noire < 4; noire++) {
        const auto de = v.begin() + 100 * noire;
        VERIFIER(std::abs(static_cast<int>(std::max_element(de, de + 99) - de) - 25) <= 2);
        VERIFIER_PROCHE(*std::max_element(de, de + 99), 0.9, 0.005);
        VERIFIER_PROCHE(*std::min_element(de, de + 99), 0.1, 0.005);
    }
}
