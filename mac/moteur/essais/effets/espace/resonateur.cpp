// TakoTakt Atelier : le Résonateur. Sa justesse, sa durée, ses quatre corps, la note qu'il suit.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <string>
#include <utility>
#include <vector>

#include "effets/espace/outils_espace.h"
#include "effets/espace/queues.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::espace;

namespace {

constexpr const char* SORTES[] = {"Corde", "Tube", "Barre", "Membrane"};
double hz_de(double note) { return 440 * std::exp2((note - 69) / 12); }

// Le corps frappé (un grain de bruit d'un millième de seconde), puis laissé à lui-même.
Son frappe(const Reglages& r, double secondes, double f = 48000) {
    Son s = des_deux(silence(static_cast<std::size_t>(secondes * f)), f);
    const Signal grain = bruit(0.8, static_cast<std::size_t>(0.001 * f), 4);
    for (std::size_t i = 0; i < grain.size(); i++) s.g[i] = s.d[i] = grain[i];
    return EffetNu("resonateur", avec({{"resonateur.brillance", 50}}, r), f).passer(s);
}

}  // namespace

ESSAI(espace_resonateur) {
    for (int sorte = 0; sorte < 4; sorte++) {
        const Reglages r = {{"resonateur.sorte", static_cast<double>(sorte)}, {"resonateur.ecart", 12}, {"resonateur.duree", 800}};
        // La note se juge à part : tout en haut de sa course, le corps sonne à 12 kHz, et une onde aussi aiguë
        // « casse » d'elle-même autant que sa crête (c'est sa courbure). D'une note à l'autre du clavier, sous un
        // sinus grave : la hauteur glisse, rien ne claque.
        // Les vérifications du banc pour la corde et la barre (les deux façons de faire un corps), les clics pour tous.
        if (sorte % 2 == 0) commun("resonateur", r, -30, "resonateur.note");
        else VERIFIER(pire_clic("resonateur", r, "resonateur.note").pendant_db < -30);
        const Clic c = clic_en_passant_par("resonateur", r, "resonateur.note", {36, 48, 43, 31, 55, 36, 60, 48});
        VERIFIER(c.pendant_db < std::max(-30.0, c.etabli_db + 6));
        std::printf("    %-8s la note, de G0 à C3 : pire cassure %.0f dB (de %g à %g, établi %.0f)\n", SORTES[sorte], c.pendant_db, c.de, c.vers, c.etabli_db);
        // Quatre octaves d'un coup (de C0 à C4) : la corde et le tube glissent de même. La barre et la membrane
        // gardent ce qui sonnait et l'emmènent à la nouvelle note : si le sinus tombait sur une de leurs
        // résonances, on entend un son qui monte, aigu donc « cassé » pour cette mesure, sans que rien ne claque.
        const Clic loin = clic_en_passant_par("resonateur", r, "resonateur.note", {24, 72, 24});
        if (sorte < 2) VERIFIER(loin.pendant_db < std::max(-30.0, loin.etabli_db + 6));
        std::printf("    %-8s quatre octaves d'un coup : %.0f dB (établi %.0f)\n", SORTES[sorte], loin.pendant_db, loin.etabli_db);
    }
    secouer("resonateur", 400);
}

// La hauteur d'une note qui sonne, par la phase de sa raie d'un quart de seconde au suivant (bien plus vite
// que banc::hauteur_hz, et aussi juste : chaque morceau fait un nombre entier de périodes de la note attendue,
// ses harmoniques n'y pèsent rien).
double hauteur_de(const Signal& s, double vers_hz, double f) {
    const auto periodes = std::floor(0.25 * vers_hz), n = std::round(periodes * f / vers_hz);
    const double hz = periodes * f / n;       // la fréquence que ce morceau lit exactement
    const auto debut = static_cast<std::size_t>(0.25 * f), pas = static_cast<std::size_t>(n);
    double tours = raie(s, debut + pas, pas, hz, f).phase - raie(s, debut, pas, hz, f).phase;
    tours -= std::round(tours);
    // Une note plus haute que « hz » avance sa phase d'un morceau à l'autre (ici comptée à l'envers).
    return hz - tours * f / n;
}

// Il est juste : la note qu'il sonne est celle réglée, au centième de demi-ton, à toutes les fréquences de carte.
ESSAI(espace_resonateur_juste) {
    double pire = 0;
    for (const double f : {44100.0, 48000.0, 96000.0})
        for (int sorte = 0; sorte < 4; sorte++)
            for (const double note : {24.0, 36.0, 48.0, 60.0, 72.0, 84.0}) {
                // La barre et la membrane sonnent trop peu dans le grave pour s'y lire ; le tube s'arrête plus tôt.
                if ((sorte == 1 && note > 72) || (sorte >= 2 && note < 36)) continue;
                const Son s = frappe({{"resonateur.sorte", static_cast<double>(sorte)}, {"resonateur.note", note}, {"resonateur.duree", 4000}, {"resonateur.amorti", 60}}, 1.0, f);
                // La barre et la membrane ont d'autres résonances tout près, qui ne sont pas des harmoniques : on ne
                // garde que la note.
                const Signal seule = sorte >= 2 ? bande(s.g, 0.85 * hz_de(note), 1.15 * hz_de(note), f) : s.g;
                pire = std::max(pire, std::fabs(cents(hauteur_de(seule, hz_de(note), f), hz_de(note))));
            }
    VERIFIER(pire < 1);
    // La mesure elle-même, contre celle du banc, sur une note.
    const Son s = frappe({{"resonateur.note", 57}, {"resonateur.duree", 4000}}, 1.5);
    VERIFIER(std::fabs(cents(hauteur_de(s.g, 220, 48000), hauteur_hz(Signal(s.g.begin() + 12000, s.g.end()), 48000, 220))) < 0.05);
    std::printf("    de C0 à C5, les quatre corps, à 44,1, 48 et 96 kHz : à %.3f centième de demi-ton au pire\n", pire);
}

// Ses résonances : la corde a tous les harmoniques, le tube les impairs, la barre et la membrane les leurs.
ESSAI(espace_resonateur_corps) {
    const double f0 = hz_de(48);
    auto raies = [&](int sorte) {
        const Son s = frappe({{"resonateur.sorte", static_cast<double>(sorte)}, {"resonateur.duree", 3000}, {"resonateur.amorti", 0}}, 1.5);
        return spectre(Signal(s.g.begin() + 4800, s.g.end()), 48000);
    };
    const Spectre corde = raies(0), tube = raies(1), barre = raies(2), membrane = raies(3);
    auto pic = [&](const Spectre& s, double rapport) { return s.pic(f0 * rapport * 0.985, f0 * rapport * 1.015); };
    for (int h = 2; h <= 8; h++) VERIFIER(pic(corde, h) > pic(corde, 1) - 12);
    for (int h = 2; h <= 8; h += 2) VERIFIER(pic(tube, h) < pic(tube, 1) - 40);
    for (int h = 3; h <= 9; h += 2) VERIFIER(pic(tube, h) > pic(tube, 1) - 12);
    for (const double r : {2.756, 5.404, 8.933}) VERIFIER(pic(barre, r) > pic(barre, 1) - 15 && pic(barre, r) > pic(barre, r * 0.8) + 30);
    for (const double r : {1.594, 2.136, 2.653}) VERIFIER(pic(membrane, r) > pic(membrane, 1) - 15);
    VERIFIER(pic(barre, 2) < pic(barre, 1) - 40);
}

// Sa durée : le temps que la note met à perdre 60 dB, à 5 % près. Et l'amorti fait durer les aigus moins
// longtemps, de ce que dit la loi (la même que la Réverbe).
ESSAI(espace_resonateur_duree) {
    for (int sorte = 0; sorte < 4; sorte++)
        for (const double duree : {400.0, 1500.0, 5000.0}) {
            const double f0 = hz_de(60);
            const Son s = frappe({{"resonateur.sorte", static_cast<double>(sorte)}, {"resonateur.note", 60}, {"resonateur.duree", duree}, {"resonateur.amorti", 40}}, 0.7 * duree / 1000 + 0.3);
            const double lue = duree_de(reste_db(bande(s.g, f0 * 0.9, f0 * 1.1, 48000)), 48000);
            if (std::fabs(lue / (0.001 * duree) - 1) >= 0.05) std::printf("      %s, %g ms : %.3f s\n", SORTES[sorte], duree, lue);
            VERIFIER(std::fabs(lue / (0.001 * duree) - 1) < 0.05);
            if (duree == 1500) std::printf("    %-8s 1,5 s demandée : la note dure %.3f s", SORTES[sorte], lue);
            if (duree == 1500 && sorte < 2) {
                // Un harmonique haut (le septième : 1,8 kHz, près du pivot) dure moins, de ce que dit la loi.
                const double hz = 7 * f0, pivot = std::clamp(8 * f0, 1500.0, 12000.0);
                const double u = std::tan(PI * hz / 48000) / std::tan(PI * pivot / 48000);
                const double promise = 1.5 / (1 + (std::pow(10.0, 0.4) - 1) * u * u / (1 + u * u));
                const double haute = duree_de(reste_db(bande(s.g, hz * 0.97, hz * 1.03, 48000)), 48000);
                VERIFIER(std::fabs(haute / promise - 1) < 0.05);
                std::printf(" ; son septième harmonique %.3f s (la loi : %.3f)", haute, promise);
            }
            if (duree == 1500) std::printf("\n");
        }
}

// Il suit la note de la piste : « note » est celle qu'il donne pour C3, et il monte et descend avec ce qu'on joue.
ESSAI(espace_resonateur_suit_la_note) {
    std::vector<double> hauteur(16, 67.0);      // G3 : sept demi-tons au-dessus de C3
    for (const bool suivi : {false, true}) {
        EffetNu e("resonateur", {{"resonateur.suivi", suivi ? 1.0 : 0.0}, {"resonateur.note", 48}, {"resonateur.duree", 4000}});
        e.hauteur = hauteur.data();
        Son s = des_deux(silence(72000));
        const Signal grain = bruit(0.8, 48, 4);
        for (std::size_t i = 0; i < grain.size(); i++) s.g[i] = s.d[i] = grain[i];
        const Son r = e.passer(s);
        const double attendue = hz_de(suivi ? 55 : 48);
        VERIFIER(std::fabs(cents(hauteur_hz(Signal(r.g.begin() + 12000, r.g.end()), 48000, attendue), attendue)) < 1);
    }
    // Sans note à suivre (la batterie, un retour), il garde la sienne.
    const Son seul = frappe({{"resonateur.suivi", 1}, {"resonateur.duree", 4000}}, 1.5);
    VERIFIER(std::fabs(cents(hauteur_hz(Signal(seul.g.begin() + 12000, seul.g.end()), 48000, hz_de(48)), hz_de(48))) < 1);
}

// L'écart : la gauche plus bas, la droite plus haut, de la moitié chacune.
ESSAI(espace_resonateur_ecart) {
    const Son s = frappe({{"resonateur.ecart", 30}, {"resonateur.duree", 4000}, {"resonateur.note", 60}}, 1.5);
    const double g = hauteur_hz(Signal(s.g.begin() + 12000, s.g.end()), 48000, hz_de(60)), d = hauteur_hz(Signal(s.d.begin() + 12000, s.d.end()), 48000, hz_de(60));
    VERIFIER(std::fabs(cents(d, g) - 30) < 0.5);
    VERIFIER(std::fabs(cents(g, hz_de(60)) + 15) < 0.5);
}

// Son volume : ce qu'il rend d'un bruit, et d'une note tenue juste sur lui (le cas où il sonne le plus fort).
ESSAI(espace_resonateur_volume) {
    const Son du_bruit = des_deux(bruit(0.25, 144000, 5)), tenue = des_deux(sinus(hz_de(48), 0.25, 48000, 240000));
    for (int sorte = 0; sorte < 4; sorte++) {
        const Reglages r = {{"resonateur.sorte", static_cast<double>(sorte)}, {"resonateur.brillance", 50}};
        const Son b = EffetNu("resonateur", r).passer(du_bruit), t = EffetNu("resonateur", r).passer(tenue);
        const double sous_bruit = niveaux(Signal(b.g.begin() + 96000, b.g.end())).rms_db - niveaux(du_bruit.g).rms_db;
        const double sur_note = niveaux(Signal(t.g.begin() + 192000, t.g.end())).rms_db - niveaux(tenue.g).rms_db;
        VERIFIER(sous_bruit > -18 && sous_bruit < 0);
        VERIFIER(sur_note < 26);
        std::printf("    %-8s sous un bruit : %+.1f dB ; sur une note tenue juste sur lui : %+.1f dB\n", SORTES[sorte], sous_bruit, sur_note);
    }
}

ESSAI(espace_resonateur_queue) {
    const double dite = atelier::effets::espace::queues::resonateur(600);
    const Son s = frappe({{"resonateur.duree", 600}, {"resonateur.amorti", 0}}, dite + 0.3);
    const double crete = niveaux(s.g).crete_db;
    VERIFIER(niveaux(Signal(s.g.begin() + static_cast<std::ptrdiff_t>(dite * 48000), s.g.end())).crete_db < crete - 100);
    VERIFIER(niveaux(Signal(s.g.begin() + static_cast<std::ptrdiff_t>(0.5 * dite * 48000), s.g.end())).crete_db > crete - 100);
}
