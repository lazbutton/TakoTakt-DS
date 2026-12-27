// TakoTakt Atelier : le coût des filtres (make -C mac banc) et les sons à écouter (make -C mac ecoute,
// dans mac/build/ecoute/filtres/).
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <numbers>
#include <string>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "voix/filtres/lois.h"
#include "voix/filtres/paillasse.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_filtres;
namespace f = atelier::voix::filtres;

namespace {

const char* const NOMS[] = {"Bas 12", "Bas 24", "Haut", "Bande", "Coupe", "Peigne", "Formant", "DS bas", "DS bande", "DS haut"};

// La part d'un cœur que prend le module pour une voix, à 48 kHz : dix secondes de son, le temps de
// calcul (pas l'horloge), moins celui de la paillasse à vide (les deux filtres éteints).
struct Reglage {
    const char* id;
    double valeur;
};
double cout_de(const std::vector<Reglage>& reglages, bool module, bool stereo) {
    constexpr double SECONDES = 5;
    // La même scie pour toutes les mesures (la fabriquer prend plus de temps que la filtrer), et une
    // autre pour la droite quand les deux côtés diffèrent.
    static const Signal gauche = scie(110, 0.5, 384000, static_cast<std::size_t>(SECONDES * 384000), 20000);
    static const Signal droite = scie(164.8, 0.5, 384000, static_cast<std::size_t>(SECONDES * 384000), 20000);
    // La machine est partagée : le plus court de trois passages est le plus près du vrai coût.
    double mieux = 1e9;
    for (int tour = 0; tour < 3; tour++) {
        Paillasse p;
        for (const Reglage& r : reglages) p.regler(r.id, r.valeur);
        if (module) p.mener("filtre1.coupure", [](double t) { return 1000 * std::exp2(2 * std::sin(6 * t)); });
        p.note(60);
        mieux = std::min(mieux, calcul_s([&] { p.passer(gauche, stereo ? droite : gauche); }) / SECONDES);
    }
    return mieux;
}

void dire(const std::string& quoi, const std::vector<Reglage>& reglages, double vide) {
    const double fixe = cout_de(reglages, false, false) - vide, module = cout_de(reglages, true, false) - vide;
    const double stereo = cout_de(reglages, true, true) - vide;
    std::printf("    %-34s %5.2f %%   %5.2f %%   %5.2f %%\n", quoi.c_str(), 100 * fixe, 100 * module, 100 * stereo);
}

// De quoi écouter : un son d'essai passé dans les filtres, ramené à la fréquence de la carte et à un
// niveau qui tient dans un fichier.
void ecrire(const std::string& nom, Paillasse& p, const Signal& entree, double gain = 0.5) {
    Son s = p.descendre(p.passer(entree));
    const auto n = s.g.size();
    for (std::size_t i = 0; i < n; i++) {
        // Une entrée et une sortie en 10 ms.
        const double fondu = std::min({1.0, static_cast<double>(i) / 480, static_cast<double>(n - 1 - i) / 480});
        s.g[i] = std::clamp(s.g[i] * gain * fondu, -1.0, 1.0);
        s.d[i] = s.g[i];
    }
    ecouter("filtres", nom, s);
}

// Une scie grave riche (deux scies à peine désaccordées), pendant « secondes ».
Signal scies(double haute, double secondes, double hz = 110) {
    const auto n = static_cast<std::size_t>(secondes * haute);
    return somme(scie(hz, 0.35, haute, n, 20000), scie(hz * 1.004, 0.35, haute, n, 20000));
}

// Un aller et retour sur « secondes » : de 0 à 1 puis à 0.
double aller_retour(double t, double secondes) { return 0.5 - 0.5 * std::cos(2 * std::numbers::pi * t / secondes); }

}  // namespace

BANC(filtres_cout) {
    const double vide = cout_de({{"filtre1.actif", 0}}, false, false);
    std::printf("  le coût des filtres pour une voix, à 48 kHz (huit fois), en part d'un cœur :\n");
    std::printf("    (la paillasse à vide, les deux filtres éteints : %.2f %%, déjà retirée)\n", 100 * vide);
    std::printf("                                       réglages    coupure   deux côtés\n");
    std::printf("                                       fixes       modulée   différents\n");
    for (int type = 0; type <= f::DS_BAS; type++) dire(std::string("un filtre, ") + NOMS[type], {{"filtre1.type", static_cast<double>(type)}, {"filtre1.reso", 40}}, vide);
    dire("Bas 12, la saturation à 50 %", {{"filtre1.reso", 40}, {"filtre1.saturation", 50}}, vide);
    dire("Bas 24, la saturation à 50 %", {{"filtre1.type", f::BAS24}, {"filtre1.reso", 40}, {"filtre1.saturation", 50}}, vide);
    dire("les deux : Bas 12 puis Haut", {{"filtre1.reso", 40}, {"filtre2.actif", 1}, {"filtre2.type", f::HAUT}, {"filtre2.coupure", 200}}, vide);
    dire("les deux : Bas 24 puis Formant", {{"filtre1.type", f::BAS24}, {"filtre1.reso", 40}, {"filtre2.actif", 1}, {"filtre2.type", f::FORMANT}, {"filtre2.reso", 60}}, vide);
    dire("les deux, Bas 24 saturés, en parallèle", {{"filtre1.type", f::BAS24}, {"filtre1.saturation", 50}, {"filtre2.actif", 1}, {"filtre2.type", f::BAS24}, {"filtre2.saturation", 50}, {"filtre2.coupure", 3000}, {"filtres.routage", 1}}, vide);

    // Dans le moteur entier : seize voix tenues, avec le filtre par défaut puis les deux éteints.
    double avec = 1e9, sans = 1e9;
    for (int tour = 0; tour < 6; tour++) {
        Etabli e;
        if (tour % 2 == 1) e.regler(0, "filtre1.actif", 0);
        e.regler(0, "filtre1.coupure", 2000);
        for (int i = 0; i < 16; i++) e.note(0, 48 + 2 * i, 100);
        e.rendre(0.2);
        double& mieux = tour % 2 == 0 ? avec : sans;
        mieux = std::min(mieux, calcul_s([&] { e.rendre(5); }) / 5);
    }
    std::printf("    dans le moteur, 16 voix d'une piste, un Bas 12 par voix : %.2f %% par voix (avec : %.1f %%, sans : %.1f %%)\n", 100 * (avec - sans) / 16, 100 * avec, 100 * sans);
}

ECOUTE(filtres) {
    Paillasse modele;
    const double haute = modele.haute();
    // Un balayage de chaque type : la coupure de 60 Hz à 12 kHz et retour en 6 s, la résonance à 55 %.
    for (int type : {f::BAS12, f::BAS24, f::HAUT, f::BANDE, f::COUPE, f::PEIGNE, f::DS_BAS, f::DS_BANDE, f::DS_HAUT}) {
        Paillasse p;
        p.regler("filtre1.type", type);
        p.regler("filtre1.reso", type == f::PEIGNE ? 70 : 55);
        p.mener("filtre1.coupure", [](double t) { return 60 * std::pow(200.0, aller_retour(t, 6)); });
        ecrire(std::string("balayage ") + NOMS[type], p, scies(haute, 6), type == f::PEIGNE ? 0.3 : 0.5);
    }
    {
        // Le formant : les voyelles de A à OU et retour.
        Paillasse p;
        p.regler("filtre1.type", f::FORMANT);
        p.regler("filtre1.reso", 60);
        p.mener("filtre1.voyelle", [](double t) { return 100 * aller_retour(t, 6); });
        ecrire("balayage Formant, de A à OU", p, scies(haute, 6));
    }
    // La résonance, de rien jusqu'à l'auto-oscillation, la coupure à 700 Hz.
    for (int type : {f::BAS12, f::BAS24, f::BANDE, f::PEIGNE}) {
        Paillasse p;
        p.regler("filtre1.type", type);
        p.regler("filtre1.coupure", 700);
        p.mener("filtre1.reso", [](double t) { return std::min(100.0, 100 * t / 6); });
        ecrire(std::string("résonance ") + NOMS[type] + ", de 0 à 100 %", p, scies(haute, 8), 0.3);
    }
    {
        // Le filtre qui chante seul, joué au clavier : rien à l'entrée, le suivi à 100 %.
        Paillasse p;
        p.regler("filtre1.type", f::BAS24);
        p.regler("filtre1.coupure", 440 * std::exp2(-9 / 12.0));
        p.regler("filtre1.reso", 100);
        p.regler("filtre1.suivi", 100);
        Son tout;
        tout.frequence = 48000;
        for (int note : {60, 64, 67, 72, 76, 79, 84, 72, 60}) {
            p.note(note);
            const Son s = p.descendre(p.silence(static_cast<std::size_t>(0.45 * haute)));
            for (std::size_t i = 0; i < s.g.size(); i++) {
                const double fondu = std::min({1.0, static_cast<double>(i) / 240, static_cast<double>(s.g.size() - 1 - i) / 2400});
                tout.g.push_back(std::clamp(0.4 * fondu * s.g[i], -1.0, 1.0));
            }
        }
        tout.d = tout.g;
        ecouter("filtres", "auto-oscillation, un Bas 24 joué au clavier", tout);
    }
    // La saturation, de rien à fond : un Bas 24 à 1,2 kHz, puis le même très résonant, puis le type DS.
    for (int cas = 0; cas < 3; cas++) {
        Paillasse p;
        p.regler("filtre1.type", cas == 2 ? f::DS_BAS : f::BAS24);
        p.regler("filtre1.coupure", 1200);
        p.regler("filtre1.reso", cas == 1 ? 85 : 30);
        p.mener("filtre1.saturation", [](double t) { return std::min(100.0, 100 * t / 6); });
        const char* const noms[] = {"saturation Bas 24, de 0 à 100 %", "saturation Bas 24 résonant, de 0 à 100 %", "saturation DS bas, de 0 à 100 %"};
        ecrire(noms[cas], p, scies(haute, 8, 55), 0.3);
    }
    {
        // Les deux filtres : un Bas 24 balayé puis un Formant, en série ; puis les mêmes en parallèle.
        for (int routage = 0; routage < 2; routage++) {
            Paillasse p;
            p.regler("filtre1.type", f::BAS24);
            p.regler("filtre1.reso", 50);
            p.mener("filtre1.coupure", [](double t) { return 150 * std::pow(60.0, aller_retour(t, 6)); });
            p.regler("filtre2.actif", 1);
            p.regler("filtre2.type", f::FORMANT);
            p.regler("filtre2.reso", 62);
            p.regler("filtre2.voyelle", 35);
            p.regler("filtres.routage", routage);
            ecrire(routage == 0 ? "les deux, Bas 24 puis Formant, en série" : "les deux, Bas 24 et Formant, en parallèle", p, scies(haute, 6), 0.4);
        }
    }
}
