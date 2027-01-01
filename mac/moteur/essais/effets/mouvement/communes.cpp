// TakoTakt Atelier : ce que tout effet de mouvement doit tenir. L'entrée intacte à 0 % de mélange, le vrai retard,
// ni clic ni dénormal, rien de fou quoi qu'on lui fasse, le même rendu deux fois et par lots de toutes tailles.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <string>

#include "effets/mouvement/outils_mouvement.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::mouvement;

namespace {

// Les six points du chapeau, moins le coût (couts.cpp) et l'écoute (ecoute.cpp).
void verifier(const std::string& module, const Reglages& regle) {
    const MesuresEffet m = mesurer_effet(module, regle);
    VERIFIER(m.nul_a_zero_db < -120);
    VERIFIER(m.coupe_db < -120);
    VERIFIER(m.denormaux == 0);
    VERIFIER(m.sans_clic());
    VERIFIER(m.retard_annonce == EffetNu(module, regle).retard());
    // Les choix et les bascules aussi, que le banc laisse de côté.
    couleur::Clic pire;
    for (const couleur::Clic& c : couleur::clics(module, regle))
        if (c.pendant_db > c.etabli_db + 6 && c.pendant_db > pire.pendant_db) pire = c;
    VERIFIER(pire.pendant_db < -30);
    std::printf("    %-8s nul %.0f dB, retard %d, cassure %.0f dB (seul : %.0f) ; tous réglages, au pire %.0f dB (%s %g → %g, établi %.0f)\n", module.c_str(), m.nul_a_zero_db,
                m.retard_annonce, m.clic_db, m.clic_reference_db, pire.pendant_db, pire.reglage.c_str(), pire.de, pire.vers, pire.etabli_db);
}

// N'importe quoi, fort, pendant que tout bouge et que la lecture saute.
void secouer(const std::string& module) {
    std::uint64_t premiere = 0;
    for (int fois = 0; fois < 2; fois++) {
        EffetNu e(module);
        Hasard h(77);
        Empreinte empreinte;
        double crete = 0;
        for (int tour = 0; tour < 90; tour++) {
            for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
                const reg::Reglage& r = reg::REGLAGES[i];
                if (!std::string(r.id).starts_with(module + ".") || h.unite() < 0.5) continue;
                const double u = h.unite();
                e.regler(r.id, reg::de_norme(r, u < 0.2 ? 0 : (u > 0.8 ? 1 : u)));
            }
            e.ctx.lecture = h.unite() < 0.6;
            e.ctx.tempo = 20 + 280 * h.unite();
            if (h.unite() < 0.3) e.lues = h.suivant() % 100000000;
            const Son s = e.passer(des_deux(tour % 7 == 6 ? silence(1024) : bruit(tour % 5 == 0 ? 8 : 0.7, 1024, static_cast<std::uint64_t>(tour))), 0);
            for (const Signal* c : {&s.g, &s.d})
                for (const double v : *c) crete = std::isfinite(v) ? std::max(crete, std::fabs(v)) : 1e300;
            empreinte.ajouter(s.g.data(), s.g.size());
            empreinte.ajouter(s.d.data(), s.d.size());
        }
        // Un bruit à +18 dB dans un retour de 96 %, dont la résonance monte de 17 dB.
        VERIFIER(crete < 100);
        if (fois == 0) {
            premiere = empreinte.valeur();
            std::printf("    %-8s secoué, crête %.0f pour un bruit de 8\n", module.c_str(), crete);
        }
        else VERIFIER(empreinte.valeur() == premiere);
    }
}

}  // namespace

ESSAI(mouvement_chorus) { verifier("chorus", {{"chorus.retour", 60}, {"chorus.voix", 4}, {"chorus.coupe_bas", 60}}); }
ESSAI(mouvement_flanger) { verifier("flanger", {{"flanger.retour", 70}, {"flanger.vitesse", 1}}); }
ESSAI(mouvement_phaser) { verifier("phaser", {{"phaser.retour", 70}, {"phaser.etages", 2}, {"phaser.frequence", 300}}); }
ESSAI(mouvement_tremolo) { verifier("tremolo", {{"tremolo.profondeur", 90}, {"tremolo.forme", 2}, {"tremolo.stereo", 90}}); }
ESSAI(mouvement_vibrato) { verifier("vibrato", {{"vibrato.profondeur", 60}, {"vibrato.stereo", 90}}); }
ESSAI(mouvement_rotatif) { verifier("rotatif", {{"rotatif.saturation", 40}, {"rotatif.elan", 300}}); }
ESSAI(mouvement_hachoir) { verifier("hachoir", {{"hachoir.motif", 9}}); }

ESSAI(mouvement_secouer_lignes) { for (const char* m : {"chorus", "flanger", "vibrato", "rotatif"}) secouer(m); }
ESSAI(mouvement_secouer_autres) { for (const char* m : {"phaser", "tremolo", "hachoir"}) secouer(m); }

// Les lots coupés n'importe où (un événement les raccourcit) : le même son.
ESSAI(mouvement_lots_de_toutes_tailles) {
    const Son entree = des_deux(bruit(0.5, 6000, 5));
    for (const char* m : EFFETS) {
        Reglages r;
        if (std::string(m) == "rotatif") r = {{"rotatif.saturation", 50}, {"rotatif.allure", 1}};
        EffetNu a(m, r), b(m, r);
        a.ctx.lecture = b.ctx.lecture = true;
        VERIFIER(nul_db(a.passer(entree).d, b.passer(entree, 0).d) < -200);
    }
}

// Calé à 120 sur chaque division, il fait ce qu'il fait libre à la même vitesse. La table ci-dessous est écrite ici, à part, dans
// l'ordre des choix : un choix de plus sans sa durée, ou l'inverse, ne passe pas.
ESSAI(mouvement_chaque_division_a_sa_duree) {
    constexpr double NOIRES[] = {32, 16, 8, 4, 2, 1, 1.0 / 2, 1.0 / 4, 1.0 / 8, 4.0 / 3, 2.0 / 3, 1.0 / 3, 1.0 / 6, 3.0 / 2, 3.0 / 4, 3.0 / 8, 64, 5.0 / 4, 7.0 / 4};
    const Son entree = des_deux(bruit(0.3, 96000, 7));
    for (const char* m : {"chorus", "flanger", "phaser", "tremolo", "vibrato", "hachoir", "fx_filtre"}) {
        const std::string nom = m;
        const reg::Reglage& vitesse = *reg::trouver(std::string_view(nom + ".vitesse"));
        VERIFIER(reg::trouver(std::string_view(nom + ".division"))->max == static_cast<double>(std::size(NOIRES)) - 1);
        for (std::size_t d = 0; d < std::size(NOIRES); d++) {
            const double hz = 2 / NOIRES[d];
            if (hz < vitesse.min || hz > vitesse.max || (d < 14 && d % 4 != 0)) continue;
            Reglages r = nom == "fx_filtre" ? Reglages{{"fx_filtre.profondeur", 80}, {"fx_filtre.coupure", 1000}} : Reglages{};
            r.push_back({nom + ".synchro", 1});
            r.push_back({nom + ".division", static_cast<double>(d)});
            EffetNu cale(m, r);
            r[r.size() - 2] = {nom + ".synchro", 0};
            r.push_back({nom + ".vitesse", hz});
            EffetNu libre(m, r);
            VERIFIER(nul_db(cale.passer(entree).g, libre.passer(entree).g) < -100);
        }
    }
}

// La lecture part, ou se déplace, au milieu d'un son tenu : le mouvement calé rejoint sa place sans clic.
ESSAI(mouvement_la_lecture_saute_sans_clic) {
    for (const char* m : EFFETS) {
        const std::string nom = m;
        if (nom == "rotatif") continue;         // il ne se cale pas
        EffetNu e(m, {{nom + ".synchro", 1}, {nom + ".division", 6}, {nom + ".profondeur", reg::trouver(std::string_view(nom + ".profondeur"))->max}});
        const Signal tout = sinus(110, 0.25, 48000, 96000);
        auto part = [&](std::size_t de, std::size_t a) { return des_deux(Signal(tout.begin() + static_cast<std::ptrdiff_t>(de), tout.begin() + static_cast<std::ptrdiff_t>(a))); };
        e.passer(part(0, 24000));
        const double seul = cassure_db(e.passer(part(24000, 48000)).g);
        e.lues = 5000;
        e.ctx.lecture = true;                   // elle part, ailleurs que là où l'horloge en était
        Signal s = e.passer(part(48000, 72000)).g;
        e.lues = 1234567;                       // elle se déplace
        const Signal suite = e.passer(part(72000, 96000)).g;
        s.insert(s.end(), suite.begin(), suite.end());
        const double cassure = cassure_db(s) - niveaux(s).crete_db;
        VERIFIER(cassure < std::max(-45.0, seul - niveaux(s).crete_db + 3));
    }
}

// Un pas qui verrouille un réglage le fait sauter à sa valeur, sans le glissement de la table : l'effet nu reçoit ce
// saut tel quel. Chaque réglage continu va ainsi d'un bout à l'autre, en trois endroits de l'onde.
ESSAI(mouvement_un_verrou_ne_claque_pas) {
    for (const char* m : EFFETS) {
        double pire = SILENCE_DB;
        std::string lequel;
        for (std::size_t k = 0; k < reg::NB_REGLAGES; k++) {
            const reg::Reglage& r = reg::REGLAGES[k];
            const std::string id = r.id;
            // Le mélange est à l'emplacement, pas à l'effet.
            if (!id.starts_with(std::string(m) + ".") || r.genre != reg::Genre::continu || id.ends_with(".melange")) continue;
            EffetNu e(m);
            constexpr std::size_t MORCEAU = 151 * 64;
            const Signal tout = sinus(110, 0.25, 48000, 5 * MORCEAU);
            double avant = 0;
            int j = 0;
            for (const double v : {r.defaut, r.min, r.max, r.min, r.defaut}) {
                e.regler(id, v);
                const auto debut = tout.begin() + static_cast<std::ptrdiff_t>(static_cast<std::size_t>(j++) * MORCEAU);
                const Signal s = e.passer(des_deux(Signal(debut, debut + static_cast<std::ptrdiff_t>(MORCEAU)))).g;
                const double crete = niveaux(s).crete_db, cassure = cassure_db(s) - std::max(crete, avant);
                avant = crete;
                if (j > 1 && cassure > pire) {
                    pire = cassure;
                    lequel = id;
                }
            }
        }
        std::printf("    %-8s verrouillé, cassure %.0f dB au pire (%s)\n", m, pire, lequel.c_str());
        VERIFIER(pire < -30);
    }
}
