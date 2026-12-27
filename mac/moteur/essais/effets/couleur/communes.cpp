// TakoTakt Atelier : ce que tout effet de couleur doit tenir. L'entrée intacte à 0 % de mélange, le vrai
// retard, ni clic ni dénormal, rien de fou quoi qu'on lui fasse, le même rendu deux fois.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <string>
#include <utility>

#include "effets/couleur/outils_couleur.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::couleur;

namespace {

// Un clic net (un saut d'un pour cent de la crête, ou plus) sort au-dessus de −40 dB ; un fondu de volume de
// 48 dB en 10 ms, le glissement de la table, fait −40 à −50. Balayer dix octaves d'une cloche de +12 dB dans ces
// mêmes 10 ms va jusqu'à −31 ; d'un filtre qui résonne et sature, à −25.
constexpr double CLIC_DB = -30;

// Les vérifications du banc, l'effet réglé fort, puis les clics.
void verifier(const std::string& module, const Reglages& regle, double clic_db = CLIC_DB) {
    const MesuresEffet m = mesurer_effet(module, regle);
    VERIFIER(m.nul_a_zero_db < -120);
    VERIFIER(m.coupe_db < -120);
    VERIFIER(m.denormaux == 0);
    VERIFIER(m.retard_annonce == EffetNu(module, regle).retard());
    // Les clics, sur un son qui ne s'arrête pas. (clic_db du banc ne sert pas ici : son sinus saute de 32 trames
    // d'un morceau au suivant, sa référence est déjà un clic, à −7 dB.) Un état établi peut casser de lui-même
    // (une scie, des marches) : seul compte ce que le changement ajoute.
    Clic pire;
    for (const Clic& c : clics(module, regle)) {
        // En chemin vers un bit, ou vers cent échantillons par seconde, un convertisseur fait des marches de plus en
        // plus hautes : c'est l'effet.
        if (c.reglage == "bits.bits" || c.reglage == "bits.frequence") continue;
        if (c.pendant_db > c.etabli_db + 6 && c.pendant_db > pire.pendant_db) pire = c;
    }
    VERIFIER(pire.pendant_db < clic_db);
    if (pire.reglage.empty()) std::printf("    %-10s nul %.0f dB, retard %d, aucun changement ne casse le son plus que lui-même\n", module.c_str(), m.nul_a_zero_db, m.retard_annonce);
    else
        std::printf("    %-10s nul %.0f dB, retard %d, pire cassure %.0f dB (%s, établi %.0f)\n", module.c_str(), m.nul_a_zero_db, m.retard_annonce, pire.pendant_db,
                    pire.reglage.c_str(), pire.etabli_db);
}

// Le retard, à chaque fréquence de carte, dans un état où l'effet laisse passer le son : un son faible ressort à
// l'instant annoncé, et, mélangé à moitié au son d'entrée retardé d'autant, il s'y ajoute sans peigne.
void retard_partout(const std::string& module, const Reglages& neutre, double peigne_db = -55) {
    for (const double f : {44100.0, 48000.0, 96000.0}) {
        Signal s = sinus(3000, 0.001, f, 8192);
        for (std::size_t i = 0; i < s.size(); i++) s[i] *= std::pow(std::sin(3.141592653589793 * static_cast<double>(i) / 8192), 2);
        EffetNu e(module, neutre, f);
        const int retard = e.retard();
        const Signal traite = e.passer(des_deux(s, f)).g;
        Signal sec(s.size(), 0.0), moitie(s.size());
        for (std::size_t i = 0; i < s.size(); i++) {
            if (i >= static_cast<std::size_t>(retard)) sec[i] = s[i - static_cast<std::size_t>(retard)];
            moitie[i] = 0.5 * (sec[i] + traite[i]);
        }
        VERIFIER(nul_db(sec, moitie) < peigne_db);
        VERIFIER(retard_de(s, traite, 512) == retard);
    }
}

// N'importe quoi, fort, pendant que tout bouge : rien de fou n'en sort, et deux fois la même chose.
void secouer(const std::string& module) {
    std::uint64_t premiere = 0;
    for (int fois = 0; fois < 2; fois++) {
        Passage p(module);
        Hasard h(99);
        Empreinte e;
        double crete = 0;
        for (int tour = 0; tour < 60; tour++) {
            for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
                const reg::Reglage& r = reg::REGLAGES[i];
                if (!std::string(r.id).starts_with(module + ".") || h.unite() < 0.5) continue;
                const double u = h.unite();
                p.regler(r.id, reg::de_norme(r, u < 0.15 ? 0 : (u > 0.85 ? 1 : u)));
            }
            const Son s = p.passer(des_deux(tour % 7 == 6 ? silence(1024) : bruit(tour % 5 == 0 ? 8 : 0.7, 1024, static_cast<std::uint64_t>(tour))));
            for (const Signal* c : {&s.g, &s.d})
                for (const double v : *c) crete = std::isfinite(v) ? std::max(crete, std::fabs(v)) : 1e300;
            e.ajouter(s.g.data(), s.g.size());
            e.ajouter(s.d.data(), s.d.size());
        }
        VERIFIER(crete < 3000);      // +24 dB de gain et +24 de sortie sur un bruit à +18 : le plafond de ce qui est demandé
        if (fois == 0) premiere = e.valeur();
        else VERIFIER(e.valeur() == premiere);
    }
}

const Reglages EGAL = {{"egaliseur.bande1_gain", -6}, {"egaliseur.bande2_gain", 12}, {"egaliseur.bande3_gain", 6}, {"egaliseur.bande4_gain", 12}, {"egaliseur.coupe_bas", 60}};

}  // namespace

ESSAI(couleur_saturation) { verifier("saturation", {{"saturation.gain", 18}, {"saturation.graves", 100}, {"saturation.biais", 20}, {"saturation.genre", 1}}); }
ESSAI(couleur_distorsion) { verifier("distorsion", {{"distorsion.gain", 24}, {"distorsion.genre", 2}, {"distorsion.ton", 30}, {"distorsion.coupe_bas", 80}}); }
ESSAI(couleur_pli) { verifier("pli", {{"pli.gain", 18}, {"pli.symetrie", 30}, {"pli.biais", 20}, {"pli.etages", 4}}); }
ESSAI(couleur_bits) { verifier("bits", {{"bits.frequence", 9000}, {"bits.bits", 9}, {"bits.gigue", 20}, {"bits.lissage", 40}, {"bits.tremblement", 50}}); }
ESSAI(couleur_anneau) { verifier("anneau", {{"anneau.onde", 3}, {"anneau.ecart", 20}}); }
ESSAI(couleur_filtre) { verifier("fx_filtre", {{"fx_filtre.reso", 50}, {"fx_filtre.saturation", 40}, {"fx_filtre.suiveur", 40}, {"fx_filtre.profondeur", 12}}, -24); }
ESSAI(couleur_egaliseur) { verifier("egaliseur", EGAL); }
ESSAI(couleur_exciteur) { verifier("exciteur", {{"exciteur.quantite", 60}, {"exciteur.graves", 50}, {"exciteur.air", 6}, {"exciteur.harmoniques", 2}}); }

ESSAI(couleur_retard_saturation) { for (int q = 0; q < 4; q++) retard_partout("saturation", {{"saturation.gain", 0}, {"saturation.qualite", q}}); }
ESSAI(couleur_retard_distorsion) {
    for (int q = 0; q < 4; q++) retard_partout("distorsion", {{"distorsion.gain", 0}, {"distorsion.qualite", q}});
}
ESSAI(couleur_retard_pli) { for (int q = 0; q < 4; q++) retard_partout("pli", {{"pli.gain", 0}, {"pli.qualite", q}}); }
ESSAI(couleur_retard_autres) {
    retard_partout("anneau", {{"anneau.biais", 100}, {"anneau.frequence", 0.5}, {"anneau.onde", 2}});
    // Un passe-haut à 20 Hz tourne encore la phase d'un demi-degré à 3 kHz : −46 dB.
    retard_partout("fx_filtre", {{"fx_filtre.type", 2}, {"fx_filtre.coupure", 20}}, -45);
    retard_partout("fx_filtre", {{"fx_filtre.type", 2}, {"fx_filtre.coupure", 20}, {"fx_filtre.saturation", 1}}, -45);
    // Seize bits, sous un son à −60 dB : il reste l'arrondi.
    retard_partout("bits", {}, -38);
    retard_partout("egaliseur", {});
    retard_partout("exciteur", {{"exciteur.quantite", 0}});
}

ESSAI(couleur_secouer_saturations) { for (const char* m : {"saturation", "distorsion", "pli"}) secouer(m); }
ESSAI(couleur_secouer_autres) { for (const char* m : {"bits", "anneau", "fx_filtre", "egaliseur", "exciteur"}) secouer(m); }

// Les lots coupés n'importe où (un événement les raccourcit) : le même son.
ESSAI(couleur_lots_de_toutes_tailles) {
    const Son entree = des_deux(bruit(0.5, 6000, 5));
    for (const auto& [module, r] : {std::pair<const char*, Reglages>{"saturation", {{"saturation.qualite", 3}}}, {"distorsion", {{"distorsion.qualite", 3}, {"distorsion.genre", 3}}}, {"pli", {{"pli.qualite", 0}}},
                                    {"bits", {{"bits.frequence", 5000}, {"bits.gigue", 50}}}, {"anneau", {{"anneau.onde", 1}}}, {"fx_filtre", {{"fx_filtre.saturation", 50}, {"fx_filtre.type", 5}, {"fx_filtre.reso", 50}}},
                                    {"egaliseur", EGAL}, {"exciteur", {{"exciteur.graves", 50}}}}) {
        EffetNu a(module, r), b(module, r);
        const double nul = nul_db(a.passer(entree).g, b.passer(entree, 0).g);
        VERIFIER(nul < -200);
    }
}
