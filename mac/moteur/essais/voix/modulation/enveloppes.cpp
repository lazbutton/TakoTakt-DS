// TakoTakt Atelier : les enveloppes. Leurs durées (justes à 1 % : la promesse de S12), leurs courbes, la
// boucle, la note reprise ; puis les mêmes durées dans le son d'une voix.
#include "voix/modulation/courbe.h"
#include "voix/modulation/outils_modulation.h"

using namespace atelier;
using namespace atelier::banc;

ESSAI(modulation_les_durees_d_une_enveloppe_a_un_pour_cent) {
    double pire = 0, pire_fin = 0;
    for (double f : {44100.0, 48000.0, 96000.0})
        for (double courbe : {-100.0, -60.0, 0.0, 50.0, 100.0})
            for (double ms : {1.0, 2.0, 5.0, 10.0, 73.0, 500.0, 2000.0}) {
                SourceSeule s(reg::source::env_filtre, f);
                for (const char* id : {"env_filtre.attaque", "env_filtre.declin", "env_filtre.relache"}) s.regler(id, ms);
                s.regler("env_filtre.courbe", courbe);
                s.regler("env_filtre.courbe_attaque", courbe);
                s.regler("env_filtre.maintien", 0);
                s.attaquer();
                const double trames = ms * f / 1000, monte = modulation::RAIDEUR * 0.01 * courbe, descend = modulation::RAIDEUR * (1 - 0.01 * courbe);
                const Signal v = s.rendre(2.2 * ms / 1000 + 0.001);
                // La première trame qui a passé la moitié du chemin : le temps qu'il faut à cette courbe pour
                // arriver à sa valeur, contre celui qui s'est vraiment écoulé (« depuis » : l'étape avait déjà
                // commencé, d'une part de trame).
                auto juste = [&](const Signal& a, bool en_bas, double raideur, double depuis) {
                    std::size_t i = 0;
                    while (en_bas ? a[i] > 0.5 : a[i] < 0.5) i++;
                    const double attendu = trames * modulation::chemin_inverse(en_bas ? 1 - a[i] : a[i], raideur);
                    pire = std::max(pire, std::fabs((static_cast<double>(i) + 1 + depuis) / attendu - 1));
                };
                // L'attaque : la moitié du chemin, puis le haut, à l'instant où elle doit y être.
                juste(v, false, monte, 0);
                const std::size_t haut = static_cast<std::size_t>(std::max_element(v.begin(), v.end()) - v.begin());
                pire_fin = std::max(pire_fin, std::fabs(static_cast<double>(haut) + 1 - trames));
                // Le déclin, compté depuis le haut : la moitié, puis zéro.
                const Signal bas(v.begin() + static_cast<long>(haut) + 1, v.end());
                if (v[haut] > 0.5) juste(bas, true, descend, static_cast<double>(haut) + 1 - trames);
                const auto zero = std::find(v.begin() + static_cast<long>(haut), v.end(), 0.0);
                pire_fin = std::max(pire_fin, std::fabs(static_cast<double>(zero - v.begin()) + 1 - 2 * trames));
                // La relâche, depuis le plein.
                s.regler("env_filtre.maintien", 100);
                s.attaquer();
                s.rendre(2.5 * ms / 1000 + 0.001);
                s.relacher();
                const Signal r = s.rendre(1.1 * ms / 1000 + 0.001);
                juste(r, true, descend, 0);
                const auto fin = std::find(r.begin(), r.end(), 0.0);
                pire_fin = std::max(pire_fin, std::fabs(static_cast<double>(fin - r.begin()) + 1 - trames));
                VERIFIER(s.finie());
            }
    std::printf("    la moitié d'une étape, de 1 ms à 2 s, cinq courbes, trois fréquences : juste à %.3f %% près\n", 100 * pire);
    std::printf("    la fin d'une étape : à %.2f trame près\n", pire_fin);
    VERIFIER(pire < 0.01);
    VERIFIER(pire_fin <= 1.0001);
}

ESSAI(modulation_une_enveloppe_entiere) {
    // Délai, attaque, palier, déclin, maintien, relâche : chaque étape commence là où finit l'autre, entre
    // deux trames. À 44,1 kHz, aucune de ces durées n'est un nombre entier de trames.
    SourceSeule s(reg::source::env_mod, 44100);
    s.regler("env_mod.delai", 3.3);
    s.regler("env_mod.attaque", 1.1);
    s.regler("env_mod.palier", 2.7);
    s.regler("env_mod.declin", 1.9);
    s.regler("env_mod.maintien", 40);
    s.regler("env_mod.relache", 5);
    s.attaquer();
    const Signal v = s.rendre(0.05);
    auto a = [&](double ms) { return v[static_cast<std::size_t>(ms * 44.1) - 1]; };
    VERIFIER(a(3.2) == 0 && a(3.4) > 0);
    VERIFIER_PROCHE(passage(v, 0.5, 0) / 44.1, 3.3 + 0.55, 0.003);
    VERIFIER(a(4.45) == 1 && a(7.05) == 1 && a(7.2) < 1);
    VERIFIER(a(8.9) > 0.4 && a(9.05) == 0.4 && v.back() == 0.4);
    // Une exponentielle à −60 dB de ce qu'elle doit descendre, comme la DS (et comme l'écran la dessine).
    s.regler("env_mod.maintien", 0);
    s.regler("env_mod.declin", 1000);
    s.attaquer();
    const Signal d = s.rendre(1.01);
    const double debut = (3.3 + 1.1 + 2.7) * 44.1;
    for (double part : {0.1, 0.25, 0.5}) VERIFIER_PROCHE(en_db(d[static_cast<std::size_t>(debut + part * 44100)]), -60 * part, 0.3);
    // Relâchée au milieu de l'attaque : elle redescend d'où elle est, sans saut ; dans le délai : rien ne sonne.
    s.regler("env_mod.attaque", 100);
    s.attaquer();
    const Signal m = s.rendre(0.0533);
    VERIFIER_PROCHE(m.back(), 0.5, 0.001);
    s.relacher();
    const Signal r = s.rendre(0.01);
    VERIFIER(plus_grand_pas(r, m.back()) < 0.5 * 7 / (0.005 * 44100) && r.back() == 0 && s.finie());
    s.attaquer();
    s.rendre(0.001);
    s.relacher();
    VERIFIER(s.finie());
}

ESSAI(modulation_une_enveloppe_ne_saute_jamais) {
    // À 0 ms partout : un quart de milliseconde par pente, jamais un saut.
    SourceSeule s(reg::source::env_ampli);
    for (const char* id : {"env_ampli.attaque", "env_ampli.declin", "env_ampli.relache"}) s.regler(id, 0);
    s.attaquer();
    Signal v = s.rendre(0.01);
    VERIFIER(v[11] == 1 && plus_grand_pas(v, 0) < 0.0834);
    s.relacher();
    v = s.rendre(0.01);
    VERIFIER(v[11] == 0 && plus_grand_pas(v, 1) < 0.45);
    // Mono : la note reprise repart de la valeur en cours, sur la même courbe ; il ne lui reste que le
    // chemin à faire (la DS fait de même). Une note liée ne change rien.
    for (double courbe : {-80.0, 0.0, 80.0}) {
        SourceSeule m(reg::source::env_ampli);
        m.regler("env_ampli.attaque", 100);
        m.regler("env_ampli.maintien", 30);
        m.regler("env_ampli.declin", 50);
        m.regler("env_ampli.courbe_attaque", courbe);
        m.attaquer();
        m.rendre(0.3);
        m.attaquer(true);
        v = m.rendre(0.2);
        VERIFIER(plus_grand_pas(v, 0.3) < 0.0035);
        const double reste = 100 * (1 - modulation::chemin_inverse(0.3, modulation::RAIDEUR * 0.01 * courbe));
        VERIFIER_PROCHE(static_cast<double>(std::max_element(v.begin(), v.end()) - v.begin()) / 48, reste, 0.05);
        m.attaquer(false, true);
        VERIFIER(plus_grand_pas(m.rendre(0.05), v.back()) < 1e-12);
    }
    // Un pas verrouille le maintien : il y va en quelques millisecondes.
    SourceSeule k(reg::source::env_ampli);
    k.attaquer();
    k.rendre(0.3);
    k.regler("env_ampli.maintien", 20);
    v = k.rendre(0.01);
    VERIFIER(plus_grand_pas(v, 1) < 0.0043 && v[200] == 0.2);
}

ESSAI(modulation_la_boucle_d_une_enveloppe_garde_son_temps) {
    // 10,3 + 2,7 + 20,1 ms = 33,1 ms par tour, quel que soit le maintien : mille tours sans dériver.
    for (double maintien : {0.0, 35.0}) {
        SourceSeule s(reg::source::env_mod, 44100);
        s.regler("env_mod.attaque", 10.3);
        s.regler("env_mod.palier", 2.7);
        s.regler("env_mod.declin", 20.1);
        s.regler("env_mod.maintien", maintien);
        s.regler("env_mod.boucle", 1);
        s.attaquer();
        const Signal v = s.rendre(33.2);
        int tours = 0;
        double dernier = 0;
        for (std::size_t i = 1; i < v.size(); i++)
            if (v[i - 1] < 1 && v[i] == 1) {
                tours++;
                dernier = static_cast<double>(i + 1) / 44.1;
            }
        VERIFIER(tours == 1003);
        VERIFIER_PROCHE(dernier, 10.3 + (tours - 1) * 33.1, 0.025);
        VERIFIER_PROCHE(*std::min_element(v.begin() + 2000, v.end()), 0.01 * maintien, 0.002);
        VERIFIER(plus_grand_pas(v, 0) < 0.01);
        // La note relâchée : la boucle s'arrête, la relâche finit.
        s.relacher();
        s.rendre(0.101);
        VERIFIER(s.finie());
    }
}

ESSAI(modulation_les_durees_dans_le_son_d_une_voix) {
    // Un sinus de 4 186 Hz (C8) : le volume se lit à chaque crête, huit fois par milliseconde.
    double pire = 0;
    for (double ms : {100.0, 300.0, 1000.0}) {
        Etabli e;
        voix_nue(e, 0);
        e.regler(0, "env_ampli.attaque", ms);
        e.regler(0, "env_ampli.relache", ms);
        e.note(0, 108, 127);
        const Son monte = e.rendre(1.5 * ms / 1000 + 0.05);
        e.relacher(0, 108);
        const Son fin = e.rendre(1.2 * ms / 1000 + 0.05);
        // L'attaque, de 20 à 80 % ; la relâche, de −10 à −40 dB : la moitié de sa durée.
        pire = std::max(pire, std::fabs((instant_ms(monte.g, 48000, 0.8) - instant_ms(monte.g, 48000, 0.2)) / (0.6 * ms) - 1));
        const double de = instant_ms(fin.g, 48000, 0.1, true) - instant_ms(fin.g, 48000, std::pow(10.0, -0.5), true);
        const double k = modulation::RAIDEUR;
        const double attendu = ms * (modulation::chemin_inverse(0.9, k) - modulation::chemin_inverse(1 - std::pow(10.0, -0.5), k));
        pire = std::max(pire, std::fabs(de / attendu - 1));
    }
    std::printf("    dans le son : à %.2f %% près (le volume se lit à 0,12 ms près)\n", 100 * pire);
    VERIFIER(pire < 0.01);
}
