// TakoTakt Atelier : ce que font les réglages du mouvement, chiffré. Le tempo, les trous du Phaser, les cents du Vibrato,
// le volume du Trémolo, les pas du Hachoir, l'élan du Rotatif.
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <iterator>
#include <memory>
#include <numbers>
#include <string>
#include <vector>

#include "effets/mouvement/horloge.h"
#include "effets/mouvement/motifs.h"
#include "effets/mouvement/outils_mouvement.h"
#include "sequence/conducteur.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::mouvement;
namespace mvt = atelier::effets::mouvement;

namespace {

constexpr double PI = std::numbers::pi;

// Les trames où le volume quitte zéro (ouvre) ou un (ferme).
struct Pas {
    std::vector<std::size_t> ouvre, ferme;
};
Pas pas_de(const Signal& v) {
    Pas p;
    for (std::size_t i = 1; i < v.size(); i++) {
        if (v[i - 1] <= 1e-12 && v[i] > 1e-12) p.ouvre.push_back(i);
        if (v[i - 1] >= 1 - 1e-12 && v[i] < 1 - 1e-12) p.ferme.push_back(i);
    }
    return p;
}

}  // namespace

// Dix minutes de lecture, menées par le vrai séquenceur, tour après tour, le tempo changé en route : la place d'une
// horloge calée est celle du morceau. Aucun son n'est rendu : seule l'horloge tourne.
ESSAI(mouvement_dix_minutes_sans_derive) {
    constexpr double TEMPO = 123.4;
    constexpr int N_VITESSE = 0, N_SYNCHRO = 1, N_DIVISION = 2;
    static constexpr int DIVISIONS[] = {0, 3, 7, 11, 12, 15};
    constexpr std::size_t NB = std::size(DIVISIONS);
    sequence::Conducteur c;
    c.frequence(48000);
    sequence::Commande tempo;
    tempo.quoi = sequence::Commande::Quoi::regler;
    tempo.tranche = 255;
    tempo.id = reg::id::morceau_tempo;
    tempo.valeur = TEMPO;
    sequence::Commande lire;
    lire.quoi = sequence::Commande::Quoi::lire;
    c.envoyer(tempo);
    c.envoyer(lire);
    c.a_l_arret();

    mvt::Horloge horloges[NB];
    double valeurs[NB][3][LOT_MAX], x[LOT_MAX];
    const double* vues[NB][3];
    for (std::size_t k = 0; k < NB; k++) {
        horloges[k].preparer(48000);
        std::fill_n(valeurs[k][N_VITESSE], LOT_MAX, 5.0);
        std::fill_n(valeurs[k][N_SYNCHRO], LOT_MAX, 1.0);
        std::fill_n(valeurs[k][N_DIVISION], LOT_MAX, static_cast<double>(DIVISIONS[k]));
        for (int j = 0; j < 3; j++) vues[k][j] = valeurs[k][j];
    }
    auto file = std::make_unique<FileEvenements>();
    Contexte ctx;
    ctx.regler(48000);
    constexpr std::int64_t TOURS = 10LL * 60 * 48000 / TOUR;
    double pire = 0;
    int sauts = 0;
    for (std::int64_t t = 0; t < TOURS; t++) {
        *file = {};
        c.tour(ctx, *file);
        if (t % 4096 == 0) c.ramasser();
        Contexte ici = ctx;
        for (int a = 0; a < TOUR; a += LOT_MAX) {
            ici.noires = ctx.noires + a * ctx.tempo / (60 * ctx.frequence);
            Lot lot;
            lot.ctx = &ici;
            lot.n = LOT_MAX;
            const double juste = static_cast<double>(t * TOUR + a) * TEMPO / (60 * 48000.0);
            for (std::size_t k = 0; k < NB; k++) {
                lot.r = vues[k];
                sauts += horloges[k].avancer(lot, N_VITESSE, N_SYNCHRO, N_DIVISION, x) ? 1 : 0;
                const double cycle = mvt::CYCLES[DIVISIONS[k]];
                pire = std::max(pire, std::fabs(x[0] - juste / cycle) * cycle * 60 / TEMPO);      // en secondes
            }
        }
    }
    VERIFIER(ctx.lecture);
    VERIFIER(sauts == 0);
    VERIFIER(pire < 1e-6);
    std::printf("    dix minutes à 123,4 BPM : %.0e s d'écart au pire, sur six divisions\n", pire);
}

// Le Hachoir au bout de ces dix minutes : ses pas tombent à leur trame.
ESSAI(mouvement_hachoir_a_l_heure) {
    for (const std::uint64_t debut : {std::uint64_t{0}, std::uint64_t{10 * 60 * 48000}}) {
        for (const double swing : {50.0, 62.5}) {
            EffetNu e("hachoir", {{"hachoir.swing", swing}, {"hachoir.lissage", 0}, {"hachoir.largeur", 40}});
            e.ctx.lecture = true;
            e.ctx.tempo = 97.3;
            e.lues = debut;
            const Pas p = pas_de(volume(e, 96000, 0).g);
            const double pas = 60 * 48000 / 97.3 / 4;           // une double croche, en trames
            VERIFIER(p.ouvre.size() > 10 && p.ferme.size() > 10);
            double pire = 0;
            for (std::size_t k = 1; k < p.ouvre.size(); k++) {      // le premier peut être un pas pris en route
                const double ou = (static_cast<double>(debut) + static_cast<double>(p.ouvre[k])) / pas;
                const double paire = std::floor((ou + 0.01) / 2) * 2, second = paire + 0.02 * swing;
                pire = std::max(pire, std::min(std::fabs(ou - paire), std::fabs(ou - second)) * pas);
            }
            VERIFIER(pire <= 1.5);              // la première trame du pas, et celle où le volume bouge
        }
    }
}

ESSAI(mouvement_hachoir_motifs) {
    // Chaque motif joue ses pas : la trame du milieu de l'ouverture dit s'il est ouvert.
    for (int m = 0; m < mvt::MOTIFS; m++) {
        EffetNu e("hachoir", {{"hachoir.motif", m + 1}});
        e.ctx.lecture = true;                   // à 120, une double croche fait 6 000 trames
        const Son v = volume(e, 2 * 96000);
        for (std::size_t k = 0; k < 32; k++) {
            VERIFIER_PROCHE(v.g[k * 6000 + 1500], mvt::DESSINS_MOTIFS[m][k % 16] == 'x' ? 1 : 0, 1e-9);
            VERIFIER_PROCHE(v.g[k * 6000 + 4500], 0, 1e-9);
        }
    }
    // À 100 % de largeur, deux pas ouverts de suite ne se referment pas.
    EffetNu lie("hachoir", {{"hachoir.largeur", 100}});
    lie.ctx.lecture = true;
    const Son v = volume(lie, 48000);
    VERIFIER(*std::min_element(v.g.begin() + 200, v.g.end()) == 1);
    // À 100 % de stéréo, la droite s'ouvre quand la gauche se ferme.
    EffetNu large("hachoir", {{"hachoir.stereo", 100}});
    large.ctx.lecture = true;
    const Son s = volume(large, 48000);
    VERIFIER_PROCHE(s.g[1500], 1, 1e-9);
    VERIFIER_PROCHE(s.d[1500 + 6000], 0, 1e-9);
    VERIFIER_PROCHE(s.d[4500], 1, 1e-9);
    // Le temps d'ouvrir est celui du réglage.
    EffetNu lent("hachoir", {{"hachoir.lissage", 20}});
    lent.ctx.lecture = true;
    const Signal o = volume(lent, 6000).g;
    const auto plein = static_cast<double>(std::find_if(o.begin(), o.end(), [](double x) { return x >= 1; }) - o.begin());
    VERIFIER_PROCHE(plein, 960, 2);
}

// Les formes du Trémolo : elles vont exactement de tout à « tout moins la profondeur », et chacune ressemble à la sienne.
ESSAI(mouvement_tremolo_formes) {
    for (int forme = 0; forme < mvt::FORMES; forme++)
        for (const double lissage : {0.0, 10.0, 100.0}) {
            EffetNu e("tremolo", {{"tremolo.forme", forme}, {"tremolo.lissage", lissage}, {"tremolo.profondeur", 80}, {"tremolo.vitesse", 2}});
            const Signal v = Signal(volume(e, 96000).g);
            const auto [bas, haut] = std::minmax_element(v.begin() + 24000, v.end());
            // Le lissage de 3 ms rabote une pointe nue d'un pour cent.
            VERIFIER_PROCHE(*bas, 0.2, 0.012);
            VERIFIER_PROCHE(*haut, 1, 0.012);
        }
    // Le sinus, contre lui-même : au retard du lissage près (0,9 ms).
    EffetNu e("tremolo", {{"tremolo.profondeur", 100}, {"tremolo.vitesse", 5}, {"tremolo.stereo", 180}});
    const Son v = volume(e, 48000);
    double pire = 0;
    for (std::size_t i = 4800; i < v.g.size(); i++) {
        pire = std::max(pire, std::fabs(v.g[i] - (0.5 + 0.5 * std::sin(2 * PI * 5 * (static_cast<double>(i) - 43.4) / 48000))));
        pire = std::max(pire, std::fabs(v.g[i] + v.d[i] - 1));         // à 180°, l'un monte quand l'autre descend
    }
    VERIFIER(pire < 2e-3);
}

// La montée : toute la profondeur au bout du temps réglé, et de nouveau après un silence.
ESSAI(mouvement_montee) {
    EffetNu e("tremolo", {{"tremolo.montee", 500}, {"tremolo.profondeur", 100}, {"tremolo.vitesse", 20}});
    for (int fois = 0; fois < 2; fois++) {
        const Signal v = volume(e, 48000).g;
        auto creux = [&](double de_ms) { return *std::min_element(v.begin() + static_cast<std::ptrdiff_t>(48 * de_ms), v.begin() + static_cast<std::ptrdiff_t>(48 * (de_ms + 50))); };
        VERIFIER(creux(0) > 0.95);
        VERIFIER_PROCHE(creux(225), 0.5, 0.06);
        VERIFIER(creux(500) < 0.01);
        e.passer(des_deux(silence(4800)));
    }
}

// Les trous du Phaser, mêlé à moitié : un pour deux étages, là où sa phase a fait un demi-tour. Et son retour, contre la
// théorie.
ESSAI(mouvement_phaser_trous) {
    static constexpr int ETAGES[] = {2, 4, 6, 8, 12};
    constexpr double F0 = 800, F = 48000;
    const double g = std::tan(PI * F0 / F);
    double pire_trou = SILENCE_DB, pire = 0;
    for (int k = 0; k < 5; k++) {
        const int n = ETAGES[k];
        const Reglages r = {{"phaser.etages", k}, {"phaser.profondeur", 0}, {"phaser.frequence", F0}, {"phaser.retour", 0}, {"phaser.melange", 50}};
        for (int trou = 0; trou < n / 2; trou++) {
            const double hz = F / PI * std::atan(g * std::tan((2 * trou + 1) * PI / (2 * n)));
            pire_trou = std::max(pire_trou, gain_db([&](const Signal& s) { return passer_effet("phaser", r, des_deux(s)).g; }, F, hz, 48000));
        }
        for (const double retour : {-70.0, 0.0, 50.0, 90.0}) {
            std::vector<double> hz = frequences_log(30, 18000, 40);
            const std::vector<double> db = couleur::reponse_db("phaser", {{"phaser.etages", k}, {"phaser.profondeur", 0}, {"phaser.frequence", F0}, {"phaser.retour", retour}}, hz);
            const double q = 0.0096 * retour;
            for (std::size_t i = 0; i < hz.size(); i++) {
                const double phase = -2 * n * std::atan(std::tan(PI * hz[i] / F) / g);
                pire = std::max(pire, std::fabs(db[i] - 10 * std::log10((1 - q * q) / std::norm(1.0 - std::polar(q, phase)))));
            }
        }
    }
    std::printf("    Phaser : les trous à %.0f dB au moins profond, le retour à %.4f dB de la théorie\n", pire_trou, pire);
    VERIFIER(pire_trou < -60);
    VERIFIER(pire < 0.01);
}

// Le balayage du Phaser : la moitié de « largeur » de chaque côté du centre. À deux étages, le trou est au centre même.
ESSAI(mouvement_phaser_course) {
    // Un quart de cycle après le départ, il est au plus haut ; trois quarts, au plus bas. Une horloge très lente l'y tient.
    for (const double sens : {1.0, -1.0}) {
        EffetNu e("phaser", {{"phaser.etages", 0}, {"phaser.profondeur", 100}, {"phaser.largeur", 3}, {"phaser.frequence", 1000}, {"phaser.retour", 0}, {"phaser.synchro", 1}, {"phaser.division", 0}});
        e.ctx.lecture = true;
        e.ctx.tempo = 60;                       // huit mesures font 32 s
        e.lues = static_cast<std::uint64_t>(48000 * (sens > 0 ? 8 : 24)) - 4800;
        const double hz = 1000 * std::exp2(1.5 * sens);
        const Signal s = sinus(hz, 0.5, 48000, 9600), t = e.passer(des_deux(s)).g;
        Signal moitie(4800);
        for (std::size_t i = 0; i < moitie.size(); i++) moitie[i] = 0.5 * (s[i + 2400] + t[i + 2400]);
        VERIFIER(niveaux(moitie).rms_db < -60);
    }
}

// Les cents du Vibrato. En carré, il tient deux notes : elles se mesurent.
ESSAI(mouvement_vibrato_cents) {
    double pire = 0;
    for (const double c : {10.0, 50.0, 100.0}) {
        const double hz = 2;
        EffetNu e("vibrato", {{"vibrato.forme", 2}, {"vibrato.vitesse", hz}, {"vibrato.profondeur", c}, {"vibrato.retard", 20}});
        const Signal s = e.passer(des_deux(sinus(1000, 0.5, 48000, 96000))).g;
        const double devie = std::sinh(c * std::numbers::ln2 / 1200);
        // Un demi-cycle fait 12 000 trames ; loin des bords.
        const Signal haut(s.begin() + 48000 + 2500, s.begin() + 48000 + 11000), bas(s.begin() + 60000 + 2500, s.begin() + 60000 + 11000);
        pire = std::max(pire, std::fabs(cents(hauteur_hz(haut, 48000, 1000), 1000 * (1 + devie))));
        pire = std::max(pire, std::fabs(cents(hauteur_hz(bas, 48000, 1000), 1000 * (1 - devie))));
    }
    std::printf("    Vibrato : la hauteur à %.3f cent près\n", pire);
    VERIFIER(pire < 0.1);
}

// Le Rotatif : ses allures, son élan, sa puissance.
ESSAI(mouvement_rotatif_allures) {
    // Le pavillon seul, un son aigu : son volume dit où il en est. Les tours se comptent à ses crêtes.
    auto tours = [](EffetNu& e, double secondes) {
        const Signal s = e.passer(des_deux(sinus(6000, 0.5, 48000, static_cast<std::size_t>(48000 * secondes)))).g;
        const Signal v = enveloppe(s, 48000, 2);
        double moyenne = 0;
        for (const double x : v) moyenne += x / static_cast<double>(v.size());
        int monte = 0;
        bool haut = v[0] > moyenne;
        for (const double x : v) {
            if (!haut && x > 1.1 * moyenne) {
                haut = true;
                monte++;
            }
            if (haut && x < 0.9 * moyenne) haut = false;
        }
        return monte;
    };
    EffetNu e("rotatif", {{"rotatif.equilibre", 100}, {"rotatif.lent", 1}, {"rotatif.rapide", 7}, {"rotatif.elan", 1000}});
    VERIFIER_PROCHE(tours(e, 5), 5, 1);
    e.regler("rotatif.allure", 1);
    // En 95 % par seconde, il perd 6 tours/s × 1/3 s sur l'allure rapide : 2 tours.
    VERIFIER_PROCHE(tours(e, 4), 28 - 2, 1);
    VERIFIER_PROCHE(tours(e, 5), 35, 1);
    e.regler("rotatif.allure", 2);
    VERIFIER_PROCHE(tours(e, 4), 7 / 3.0, 1);
    VERIFIER(tours(e, 2) == 0);

    // Il ne change guère le volume d'un son : graves, aigus, saturé ou non.
    for (const double saturation : {0.0, 50.0, 100.0}) {
        const Son s = des_deux(bruit(0.25, 96000, 9));
        const Son t = EffetNu("rotatif", {{"rotatif.allure", 1}, {"rotatif.saturation", saturation}}).passer(s);
        const double ecart = niveaux(t.g).rms_db - niveaux(s.g).rms_db;
        std::printf("    Rotatif, saturation %.0f %% : le volume change de %.1f dB\n", saturation, ecart);
        VERIFIER(std::fabs(ecart) < 3);
    }
}

// Sa saturation ne replie rien : la même mesure que les effets de couleur, rotors arrêtés.
ESSAI(mouvement_rotatif_repliement) {
    double pire = SILENCE_DB;
    for (const double saturation : {30.0, 100.0})
        for (const double hz : {220.0, 1046.0, 4186.0})
            for (const couleur::Onde onde : {couleur::Onde::sinus, couleur::Onde::scie})
                pire = std::max(pire, couleur::repliement_exact("rotatif", {{"rotatif.allure", 2}, {"rotatif.saturation", saturation}}, onde, hz, 0.5).pire_db);
    std::printf("    Rotatif, repliement de la saturation : %.0f dB au pire\n", pire);
    VERIFIER(pire < -80);
}
