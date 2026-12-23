// TakoTakt Atelier : le général. Son limiteur tient le plafond quoi qu'on lui donne, se coupe et revient sans
// clic ni décalage ; ses effets (l'égaliseur, la colle) sont ceux de ses emplacements.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <numbers>
#include <utility>
#include <vector>

#include "effets/dynamique/outils_dynamique.h"
#include "essai.h"
#include "mesures/banc.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

namespace id = reg::id;

struct General {
    Atelier m;
    explicit General(double frequence = 48000) : m(OptionsAtelier{frequence, 0, 1, true}) {}
    // Passe un son, le même des deux côtés ; rend le côté gauche.
    Signal passer(const Signal& s) {
        const std::size_t n = s.size() / TOUR * TOUR;
        Signal t(2 * n);
        for (std::size_t i = 0; i < n; i++) t[2 * i] = t[2 * i + 1] = s[i];
        m.ajouter(t.data(), n);
        m.ramasser();
        Signal g(n);
        for (std::size_t i = 0; i < n; i++) g[i] = t[2 * i];
        return g;
    }
};

}  // namespace

ESSAI(general_le_plafond_tient) {
    // Un bruit de 12 dB trop fort, des basses, des transitoires : la vraie crête reste sous le plafond.
    for (double plafond : {-0.3, -6.0}) {
        General g;
        g.m.regler(GENERAL, 0, id::general_plafond, plafond);
        g.passer(silence(6400));
        Signal fort = somme(bruit(2, 64000, 4), sinus(50, 2, 48000, 64000));
        for (std::size_t i = 0; i < fort.size(); i += 9000) fort[i] += 4;
        const Signal s = g.passer(fort);
        const double crete = essais_dynamique::vraie_crete_db(s);
        VERIFIER(crete < plafond && crete > plafond - 1);
    }
    // Le volume du général est avant lui : poussé, il ne dépasse pas.
    General g;
    g.m.regler(GENERAL, 0, id::tranche_volume, 6);
    g.passer(silence(6400));
    VERIFIER(essais_dynamique::vraie_crete_db(g.passer(sinus(1000, 0.95, 48000, 48000))) < -0.3);
}

ESSAI(general_sous_le_plafond_il_ne_touche_a_rien) {
    General g;
    const Signal s = bruit(0.4, 48000, 7), sortie = g.passer(s);
    const int retard = g.m.retard() - g.m.alignement().avant_general();
    VERIFIER(retard == 208 && g.m.alignement().general == 208);
    VERIFIER(nul_db(s, sortie, retard) == SILENCE_DB);
}

ESSAI(general_le_limiteur_se_coupe_et_revient_sans_clic) {
    General g;
    // Coupé, un son trop fort passe tel quel, au même instant.
    const Signal s = sinus(110, 1.5, 48000, 48000 * 3);
    const auto part = [&s](std::size_t k) { return Signal(s.begin() + static_cast<std::ptrdiff_t>(k * 48000), s.begin() + static_cast<std::ptrdiff_t>((k + 1) * 48000)); };
    const Signal tenu = g.passer(part(0));
    g.m.regler(GENERAL, 0, id::general_limiteur, 0);
    const Signal coupe = g.passer(part(1));
    g.m.regler(GENERAL, 0, id::general_limiteur, 1);
    const Signal revenu = g.passer(part(2));
    VERIFIER(niveaux(Signal(tenu.begin() + 24000, tenu.end())).crete_db < -0.3);
    const Signal fin(coupe.begin() + 24000, coupe.end()), attendu(s.begin() + 48000 + 24000 - 208, s.begin() + 96000 - 208);
    VERIFIER(nul_db(attendu, fin) == SILENCE_DB);
    VERIFIER(niveaux(Signal(revenu.begin() + 24000, revenu.end())).crete_db < -0.3);
    // Ni l'un ni l'autre ne fait plus de saut que le sinus lui-même, à peu de chose près.
    const double saut = en_db(2 * std::numbers::pi * 110 * 1.5 / 48000);
    VERIFIER(saut_db(coupe) < saut + 3 && saut_db(revenu) < saut + 3);
    VERIFIER(g.m.retard() == g.m.alignement().avant_general() + 208);
}

ESSAI(general_ses_effets_sont_ceux_de_ses_emplacements) {
    // L'égaliseur : +6 dB à 1 kHz. La colle : un compresseur, 4 pour 1 au-dessus de −20 dB, rend 0,75 × 10 dB de
    // moins à −10 dB.
    General g;
    VERIFIER(g.m.poser_effet(GENERAL, 0, reg::code_module::egaliseur) == Atelier::Suite::fait);
    auto a_mille = [&g](double amplitude) {
        g.passer(sinus(1000, amplitude, 48000, 48000));
        const Signal s = g.passer(sinus(1000, amplitude, 48000, 48000));
        return raie_db(Signal(s.begin() + 24000, s.end()), 48000, 1000);
    };
    VERIFIER_PROCHE(a_mille(0.1), -20, 0.02);
    g.m.regler(GENERAL, 0, id::egaliseur_bande2_frequence, 1000);
    g.m.regler(GENERAL, 0, id::egaliseur_bande2_gain, 6);
    VERIFIER_PROCHE(a_mille(0.1), -14, 0.02);
    g.m.regler(GENERAL, 0, id::egaliseur_bande2_gain, 0);
    VERIFIER(g.m.poser_effet(GENERAL, 1, reg::code_module::compresseur) == Atelier::Suite::fait);
    g.m.regler(GENERAL, 1, id::compresseur_seuil, -20);
    g.m.regler(GENERAL, 1, id::compresseur_taux, 4);
    g.m.regler(GENERAL, 1, id::compresseur_genou, 0);
    g.m.regler(GENERAL, 1, id::compresseur_gain, 0);
    VERIFIER_PROCHE(a_mille(std::pow(10.0, -0.5)), -17.5, 0.2);
}

namespace {

// Un effet qui dit baisser de 3 dB, sans rien faire.
struct QuiBaisse : Effet {
    void preparer(const Contexte&) override {}
    void vider() noexcept [[clang::nonblocking]] override {}
    void traiter(const Lot&, double*, double*) noexcept [[clang::nonblocking]] override {}
    double reduction_db() const noexcept [[clang::nonblocking]] override { return 3; }
};

}  // namespace

ESSAI(general_la_baisse_d_un_effet_remonte) {
    const fabrique::FaitEffet avant =
        fabrique::remplacer_effet(reg::code_module::compresseur, +[]() -> std::unique_ptr<Effet> { return std::make_unique<QuiBaisse>(); });
    General g;
    VERIFIER(g.m.poser_effet(2, 3, reg::code_module::compresseur) == Atelier::Suite::fait);
    fabrique::remplacer_effet(reg::code_module::compresseur, avant);
    g.passer(silence(3200));
    Releve r, dernier;
    while (g.m.relever(r)) dernier = r;
    VERIFIER(dernier.baisses[2][3] == 3 && dernier.baisses[2][2] == 0 && dernier.baisses[GENERAL][3] == 0);
    // Rien ne sonne plus sur sa piste : il ne baisse plus rien. Et le limiteur du général dit la sienne.
    g.m.regler(GENERAL, 0, id::general_plafond, -12);
    g.passer(sinus(1000, 0.5, 48000, 48000));
    while (g.m.relever(r)) dernier = r;
    VERIFIER(dernier.baisses[2][3] == 0);
    VERIFIER_PROCHE(dernier.baisse_limiteur, 6.13, 0.1);
}

ESSAI(fader_un_verrou_ne_claque_pas) {
    // Un pas qui verrouille le volume, le pano ou un envoi le fait sauter d'un coup (noyau/table.h), en pleine
    // note : le fader y va en 2 ms. Le saut du son reste à quelques dB de celui du sinus.
    struct Seq : Meneur {
        std::uint16_t id = 0;
        double valeur = 0;
        int tours = 0;
        void tour(Contexte&, FileEvenements& file) noexcept [[clang::nonblocking]] override {
            // Verrouillé au tour 150, au quart d'un tour ; rendu au tour 300.
            if (++tours != 150 && tours != 300) return;
            Evenement e;
            e.sorte = tours == 150 ? Sorte::Reglage : Sorte::ReglageRendu;
            e.quand = 17;
            e.id = id;
            e.valeur = valeur;
            file.ajouter(e);
        }
    };
    const double sinus_seul = en_db(2 * std::numbers::pi * 110 / 48000);
    for (const auto& [code, valeur] : {std::pair{id::tranche_volume, -90.0}, std::pair{id::tranche_volume, -12.0}, std::pair{id::tranche_pano, 100.0},
                                       std::pair{id::tranche_envoi_echo, 100.0}, std::pair{id::tranche_largeur, 0.0}}) {
        Etabli e({48000, 0, true, 1});
        Seq seq;
        seq.id = code;
        seq.valeur = valeur;
        e.note(0, 45, 127);
        e.rendre(0.05);
        e.moteur().mener(&seq);
        const Son s = e.rendre(0.6);
        VERIFIER(saut_db(s.g) < sinus_seul + 12);
        // Il y arrive, et en revient : le niveau tenu est le bon.
        const double attendu = code == id::tranche_volume ? valeur : (code == id::tranche_envoi_echo ? en_db(2) : 0);
        const Signal tenu(s.g.begin() + 12000, s.g.begin() + 18000), rendu(s.g.end() - 6000, s.g.end());
        if (code == id::tranche_pano || valeur == -90) VERIFIER(niveaux(tenu).crete_db < -150);
        else VERIFIER_PROCHE(niveaux(tenu).crete_db, attendu, 0.01);
        VERIFIER_PROCHE(niveaux(rendu).crete_db, 0, 0.01);
    }
}

// Les envois pris avant le pano (S46), comme sur la DS : une piste à droite aux trois quarts envoie des deux côtés
// autant qu'au centre, et son propre son n'en change pas, au bit près. Allumer et couper ne clique pas.
ESSAI(fader_les_envois_avant_le_pano) {
    auto jouer = [](double pano, double avant, double envoi) {
        Etabli e({48000, 0, true, 1});
        e.regler(0, "tranche.pano", pano);
        e.regler(0, "tranche.envoi_echo", envoi);
        e.regler(0, "tranche.envois_avant", avant);
        e.note(0, 45, 127);
        return e.rendre(0.5);
    };
    // Le retour, sans effet, rend ce qu'on lui envoie : l'envoi est ce qui s'ajoute au son direct.
    auto envoye = [&jouer](double pano, double avant) {
        const Son seul = jouer(pano, avant, 0), avec = jouer(pano, avant, 100);
        Signal g(seul.g.size()), d(seul.d.size());
        for (std::size_t i = 0; i < g.size(); i++) {
            g[i] = avec.g[i] - seul.g[i];
            d[i] = avec.d[i] - seul.d[i];
        }
        return std::pair(niveaux(g).rms_db, niveaux(d).rms_db);
    };
    const auto centre = envoye(0, 0), apres = envoye(75, 0), avant = envoye(75, 1);
    VERIFIER_PROCHE(apres.first, centre.first + en_db(0.25), 0.01);
    VERIFIER_PROCHE(apres.second, centre.second, 0.01);
    VERIFIER_PROCHE(avant.first, centre.first, 0.01);
    VERIFIER_PROCHE(avant.second, centre.second, 0.01);
    VERIFIER(empreinte(jouer(75, 0, 0)) == empreinte(jouer(75, 1, 0)));
    // Au centre, avant ou après, c'est le même envoi au bit près : un projet de la DS au centre ne change pas.
    VERIFIER(empreinte(jouer(0, 0, 60)) == empreinte(jouer(0, 1, 60)));

    Etabli e({48000, 0, true, 1});
    e.regler(0, "tranche.pano", 100);
    e.regler(0, "tranche.envoi_echo", 100);
    e.note(0, 45, 127);
    e.rendre(0.2);
    Son s = e.rendre(0.05);
    e.regler(0, "tranche.envois_avant", 1);
    const Son suite = e.rendre(0.1);
    s.g.insert(s.g.end(), suite.g.begin(), suite.g.end());
    VERIFIER(niveaux(s.g).crete_db > -1);
    VERIFIER(saut_db(s.g) < en_db(2 * std::numbers::pi * 110 / 48000) + 12);
}

BANC(general_son_cout) {
    // Dix secondes de bruit qui dépasse, avec et sans le bout du général.
    const Signal s = bruit(1.5, 480000, 3);
    Signal t(2 * s.size());
    double cout[2];
    for (int k = 0; k < 2; k++) {
        Atelier m(OptionsAtelier{48000, 0, 1, k == 1});
        for (std::size_t i = 0; i < s.size(); i++) t[2 * i] = t[2 * i + 1] = s[i];
        cout[k] = calcul_s([&] { m.ajouter(t.data(), s.size() / TOUR * TOUR); });
    }
    dire_cout("limiteur, intensité et vraie crête du général", cout[1] - cout[0], 10);
    dire_cout("le reste du moteur, au repos", cout[0], 10);
}

// ---- Le coupe-continu du général (S35) : le passe-haut à 5 Hz de la sortie de la console DS.
ESSAI(general_le_coupe_continu_est_celui_de_la_console) {
    // Coupé (par défaut) : le son passe au bit près, c'est general_sous_le_plafond_il_ne_touche_a_rien.
    // Allumé : la sortie de la console (« sortir », rendu.itcm.arm.c), qui garde 1 − 1/1024 de sa mémoire à
    // chaque trame de la DS. Le même filtre, écrit ici une seconde fois, à 48 kHz.
    General g;
    g.m.regler(GENERAL, 0, id::general_continu, 1);
    g.m.regler(GENERAL, 0, id::general_limiteur, 0);
    const Signal s = somme(bruit(0.2, 96000, 11), sinus(40, 0.3, 48000, 96000));
    const Signal sortie = g.passer(s);
    const int retard = g.m.retard() - g.m.alignement().avant_general();
    const double r = std::exp(-(33513982.0 / 1024) / (1024 * 48000.0));
    Signal attendu(s.size());
    double x1 = 0, y1 = 0;
    for (std::size_t i = 0; i < s.size(); i++) {
        y1 = r * (y1 + s[i] - x1);
        x1 = s[i];
        attendu[i] = y1;
    }
    VERIFIER(nul_db(attendu, sortie, retard) < -250);
    // Sa coupure : −3 dB à 5,09 Hz ; à 20 Hz, 0,27 dB de moins ; à 100 Hz, un centième.
    auto perte = [&](double hz) {
        General h;
        h.m.regler(GENERAL, 0, id::general_continu, 1);
        const Signal entre = sinus(hz, 0.5, 48000, 480000), sort = h.passer(entre);
        return niveaux(Signal(sort.end() - 240000, sort.end())).rms_db - niveaux(Signal(entre.end() - 240000, entre.end())).rms_db;
    };
    VERIFIER_PROCHE(perte(5.087), -3.01, 0.05);
    VERIFIER_PROCHE(perte(20), -0.27, 0.02);
    VERIFIER(perte(100) > -0.02);
}

ESSAI(general_le_coupe_continu_retire_le_continu) {
    // Un son qui n'est pas symétrique : un sinus et la moitié de sa crête en continu, une demi-seconde, puis
    // plus rien. Sans le coupe-continu, le continu reste tant que le son dure, puis tombe d'un coup.
    Signal s = sinus(200, 0.3, 48000, 2 * 48000);
    for (std::size_t i = 0; i < 48000; i++) s[i] += 0.15;
    for (std::size_t i = 48000; i < s.size(); i++) s[i] = 0;
    auto moyenne = [](const Signal& x, std::size_t de, std::size_t a) {
        double m = 0;
        for (std::size_t i = de; i < a; i++) m += x[i];
        return m / static_cast<double>(a - de);
    };
    double continu[2];
    for (int allume = 0; allume < 2; allume++) {
        General g;
        g.m.regler(GENERAL, 0, id::general_continu, allume);
        const Signal sortie = g.passer(s);
        // Le dernier quart de seconde du son, sur un nombre entier de périodes : ce qu'il reste de continu.
        continu[allume] = std::fabs(moyenne(sortie, 36000, 47520));
        // Puis le silence, pour de bon : la queue du filtre finit, et le général se rendort.
        g.passer(silence(48000));
        Releve r, dernier;
        while (g.m.relever(r)) dernier = r;
        VERIFIER(dernier.repos);
    }
    std::printf("    le continu d'un son dissymétrique (0,15) : %.4f sans le coupe-continu, %.1e avec\n", continu[0], continu[1]);
    VERIFIER_PROCHE(continu[0], 0.15, 0.001);
    VERIFIER(continu[1] < 1e-6);
}

ESSAI(general_le_coupe_continu_s_allume_sans_clic) {
    // Sur un sinus grave tenu : allumé puis coupé en pleine note, le saut du son reste celui du sinus.
    General g;
    const Signal avant = g.passer(sinus(110, 0.5, 48000, 9600));
    g.m.regler(GENERAL, 0, id::general_continu, 1);
    Signal tout = g.passer(sinus(110, 0.5, 48000, 9600));
    g.m.regler(GENERAL, 0, id::general_continu, 0);
    const Signal apres = g.passer(sinus(110, 0.5, 48000, 9600));
    tout.insert(tout.end(), apres.begin(), apres.end());
    VERIFIER(saut_db(tout) < saut_db(Signal(avant.begin() + 4800, avant.end())) + 1);
    // Coupé depuis 5 ms : de nouveau au bit près.
    const Signal s = bruit(0.3, 9600, 5), sortie = g.passer(s), suite = g.passer(silence(640));
    Signal fin = sortie;
    fin.insert(fin.end(), suite.begin(), suite.end());
    VERIFIER(nul_db(Signal(s.begin() + 1000, s.end()), Signal(fin.begin() + 1000 + 208, fin.begin() + 208 + static_cast<std::ptrdiff_t>(s.size()))) == SILENCE_DB);
}

BANC(s35_cout_du_coupe_continu) {
    // Dix secondes de bruit par le général, le coupe-continu coupé puis allumé.
    const Signal s = bruit(0.5, 480000, 3);
    Signal t(2 * s.size());
    double cout[2];
    for (int k = 0; k < 2; k++) {
        Atelier m(OptionsAtelier{48000, 0, 1, true});
        m.regler(GENERAL, 0, id::general_continu, k);
        for (std::size_t i = 0; i < s.size(); i++) t[2 * i] = t[2 * i + 1] = s[i];
        cout[k] = calcul_s([&] { m.ajouter(t.data(), s.size() / TOUR * TOUR); });
    }
    dire_cout("le coupe-continu du général", cout[1] - cout[0], 10);
}
