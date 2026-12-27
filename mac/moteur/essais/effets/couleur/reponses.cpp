// TakoTakt Atelier : ce que font l'Égaliseur, le Filtre, les Bits, l'Anneau et l'Exciteur, contre ce qu'ils disent.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

#include "effets/couleur/bandes.h"
#include "effets/couleur/outils_couleur.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::banc::couleur;
using effets::couleur::SorteBande;

namespace {

std::string bande(int b, const char* quoi) { return "egaliseur.bande" + std::to_string(b + 1) + "_" + quoi; }

// L'écart à la théorie, au pire, des quatre bandes et du coupe-bas ensemble, là où la courbe est au-dessus de −50 dB.
double ecart_egaliseur(const Reglages& r, double frequence) {
    double v[17] = {};
    for (int b = 0; b < 4; b++)
        for (int q = 0; q < 4; q++) v[b * 4 + q] = reg::trouver(std::string_view(bande(b, std::vector<const char*>{"type", "frequence", "gain", "largeur"}[static_cast<std::size_t>(q)])))->defaut;
    v[16] = 20;
    for (const auto& [id, valeur] : r) v[ports::effet(reg::trouver(std::string_view(id))->code)] = valeur;
    std::vector<double> hz = frequences_log(20, 20000, 90);
    const std::vector<double> mesure = reponse_db("egaliseur", r, hz, frequence);
    double pire = 0, haut = -400, bas = 400;
    for (std::size_t i = 0; i < hz.size(); i++) {
        double gain = v[16] > 20 ? effets::couleur::gain_theorique(SorteBande::coupe_bas, v[16], 0, 1, hz[i]) : 1;
        for (int b = 0; b < 4; b++) gain *= effets::couleur::gain_theorique(static_cast<SorteBande>(static_cast<int>(v[b * 4])), v[b * 4 + 1], v[b * 4 + 2], v[b * 4 + 3], hz[i]);
        haut = std::max(haut, mesure[i]);
        bas = std::min(bas, mesure[i]);
        if (en_db(gain) > -50) pire = std::max(pire, std::fabs(mesure[i] - en_db(gain)));
    }
    // La courbe n'est pas plate : c'est bien l'égaliseur qui a été mesuré.
    VERIFIER(haut - bas > 2);
    return pire;
}

}  // namespace

// Chaque sorte de bande seule, d'un bout à l'autre de ses réglages.
ESSAI(couleur_egaliseur_suit_la_theorie) {
    static const char* NOMS[] = {"plateau bas", "cloche", "plateau haut", "coupe-bas", "coupe-haut"};
    for (int t = 0; t < 5; t++) {
        double pire = 0;
        for (const double f : {60.0, 1000.0, 7000.0, 14000.0, 20000.0})
            for (const double db : {-12.0, 12.0})
                for (const double largeur : {0.1, 1.0, 4.0}) {
                    if (t >= 3 && db > 0) continue;
                    pire = std::max(pire, ecart_egaliseur({{bande(1, "type"), t}, {bande(1, "frequence"), f}, {bande(1, "gain"), db}, {bande(1, "largeur"), largeur}}, 48000));
                }
        VERIFIER(pire < 0.1);
        std::printf("    %-12s : %.3f dB d'écart à la théorie, au pire\n", NOMS[t], pire);
    }
}

// Les quatre ensemble, au hasard, aux trois fréquences de carte.
ESSAI(couleur_egaliseur_quatre_bandes) {
    for (const double f : {44100.0, 48000.0, 96000.0}) {
        Hasard h(12);
        double pire = 0;
        for (int fois = 0; fois < 12; fois++) {
            Reglages r = {{"egaliseur.coupe_bas", fois % 3 == 0 ? 20 : 20 * std::pow(100.0, h.unite())}};
            for (int b = 0; b < 4; b++) {
                r.emplace_back(bande(b, "type"), static_cast<double>(h.suivant() % (fois % 2 == 0 ? 3 : 5)));
                r.emplace_back(bande(b, "frequence"), 20 * std::pow(1000.0, h.unite()));
                r.emplace_back(bande(b, "gain"), 12 * h.signe());
                r.emplace_back(bande(b, "largeur"), 0.1 * std::pow(40.0, h.unite()));
            }
            pire = std::max(pire, ecart_egaliseur(r, f));
        }
        VERIFIER(pire < 0.1);
        std::printf("    quatre bandes et le coupe-bas, à %.0f Hz : %.3f dB, au pire\n", f, pire);
    }
    // À plat, rien ne change.
    const Signal s = bruit(0.5, 9600, 4);
    const Son egal = passer_effet("egaliseur", {}, des_deux(s));
    VERIFIER(nul_db(des_deux(s).g, egal.g, EffetNu("egaliseur").retard()) < -10);
}

ESSAI(couleur_filtre_reponses) {
    auto gain = [](const Reglages& r, double hz) {
        std::vector<double> ou = {hz};
        return reponse_db("fx_filtre", r, ou)[0];
    };
    for (const double c : {200.0, 1000.0, 6000.0}) {
        auto type = [c](int t, double reso = 0) { return Reglages{{"fx_filtre.type", t}, {"fx_filtre.coupure", c}, {"fx_filtre.reso", reso}}; };
        // À la coupure, sans résonance : −3 dB. Une octave plus loin : 12 ou 24 dB par octave.
        for (const int t : {0, 1, 2}) VERIFIER_PROCHE(gain(type(t), c), -3.01, 0.05);
        VERIFIER_PROCHE(gain(type(0), 2 * c) - gain(type(0), c / 8), -12.3, 0.8);
        VERIFIER_PROCHE(gain(type(1), 2 * c) - gain(type(1), c / 8), -24.1, 1.6);
        VERIFIER_PROCHE(gain(type(2), c / 2) - gain(type(2), std::min(20000.0, 8 * c)), -12.3, 0.8);
        VERIFIER_PROCHE(gain(type(3, 50), c), 0, 0.05);
        VERIFIER(gain(type(4), c) < -60 && gain(type(4), c / 8) > -0.2);
        // La résonance monte la coupure au-dessus du reste.
        VERIFIER(gain(type(0, 80), c) > gain(type(0, 80), c / 8) + 20);
        // Le peigne : une dent à chaque multiple, un creux entre deux.
        for (const int k : {1, 2, 3}) VERIFIER(gain(type(5, 50), k * c) > gain(type(5, 50), (k - 0.5) * c) + 20);
    }
    // Le formant : la coupure va de OU à I ; le deuxième formant monte.
    auto parle = [&](double c, double hz) { return gain({{"fx_filtre.type", 6}, {"fx_filtre.coupure", c}, {"fx_filtre.reso", 50}}, hz); };
    VERIFIER(parle(200, 750) > parle(200, 1500) + 6);
    VERIFIER(parle(4000, 2300) > parle(4000, 1000) + 6);
    // Sans saturation, aucune harmonique.
    const Etrangeres e = repliement_exact("fx_filtre", {{"fx_filtre.reso", 70}, {"fx_filtre.coupure", 1500}}, Onde::sinus, 1000, 0.7);
    VERIFIER(e.pire_db < -200);
}

// Le LFO du filtre calé sur le tempo lit sa place dans le morceau : dix minutes plus tard, il y est encore.
ESSAI(couleur_filtre_lfo_ne_derive_pas) {
    const Reglages r = {{"fx_filtre.synchro", 1}, {"fx_filtre.division", 11}, {"fx_filtre.profondeur", 24}, {"fx_filtre.coupure", 800}};
    // À 125 BPM, un triolet de croche fait 7 680 trames : dix minutes en font 3 750.
    const Son s = des_deux(periodique(Onde::scie, 41, 0.5, 48000, 7680 * 4));
    EffetNu debut("fx_filtre", r), loin("fx_filtre", r);
    debut.ctx.tempo = loin.ctx.tempo = 125;
    debut.ctx.lecture = loin.ctx.lecture = true;
    loin.lues = 7680ull * 3750;
    VERIFIER(nul_db(debut.passer(s).depuis(0.1).g, loin.passer(s).depuis(0.1).g) < -120);
}

ESSAI(couleur_filtre_suiveur) {
    // Un son fort ouvre le filtre, un son faible non.
    auto aigu = [](double amplitude, double suiveur) {
        const Son s = passer_effet("fx_filtre", {{"fx_filtre.coupure", 300}, {"fx_filtre.suiveur", suiveur}}, des_deux(periodique(Onde::scie, 41, amplitude, 48000, 48000)));
        return spectre_exact(s.g)[41 * 21] - en_db(amplitude);
    };
    VERIFIER(aigu(0.8, 100) > aigu(0.8, 0) + 20);
    VERIFIER(aigu(0.8, 100) > aigu(0.01, 100) + 12);
    VERIFIER(aigu(0.8, -100) < aigu(0.8, 0) - 10);
}

// Les Bits : un échantillonnage grossier fait des images à k fois sa fréquence, plus et moins le son, avec la
// hauteur que donne une valeur tenue. Rien d'autre : ce que la carte replierait n'y est pas.
ESSAI(couleur_bits_images_a_leur_place) {
    const double case_hz = 48000.0 / N_EXACT;
    const int son = 341;                            // 999 Hz
    for (const int prise : {2389, 4001, 9001}) {    // 7 kHz, 11,7 kHz, 26,4 kHz
        const Signal s = periodique(Onde::sinus, son, 0.5, 48000, 30000 + N_EXACT);
        const std::vector<double> db = spectre_exact(passer_effet("bits", {{"bits.frequence", prise * case_hz}}, des_deux(s)).g);
        std::vector<bool> attendue(db.size(), false);
        double ecart = 0;
        const int fin = static_cast<int>(20000 / case_hz);
        for (int k = 0; k * prise - son <= fin; k++)
            for (const int c : {k * prise - son, k * prise + son}) {
                if (c <= 0 || c > fin) continue;
                attendue[static_cast<std::size_t>(c)] = true;
                const double x = 3.141592653589793 * c / prise;
                ecart = std::max(ecart, std::fabs(db[static_cast<std::size_t>(c)] - en_db(0.5 * std::fabs(std::sin(x) / x))));
            }
        double pire = SILENCE_DB;
        for (int c = 1; c <= fin; c++)
            if (!attendue[static_cast<std::size_t>(c)]) pire = std::max(pire, db[static_cast<std::size_t>(c)]);
        VERIFIER(ecart < 0.05);
        VERIFIER(pire - en_db(0.5) < -90);
        std::printf("    Bits à %5.0f Hz : ses images à %.3f dB près, rien d'autre au-dessus de %.1f dB\n", prise * case_hz, ecart, pire - en_db(0.5));
    }
}

ESSAI(couleur_bits_marches) {
    // Quatre bits : des marches de 1/8, et pas d'autre valeur (à la fréquence de la carte).
    const Signal s = passer_effet("bits", {{"bits.bits", 4}}, des_deux(sinus(100, 0.9, 48000, 9600))).g;
    double pire = 0;
    for (const double v : s) pire = std::max(pire, std::fabs(v * 8 - std::round(v * 8)));
    VERIFIER(pire < 1e-9);
    // Le bruit de dispersion rend une valeur plus petite qu'une demi-marche, que l'arrondi seul effacerait.
    const Signal faible = sinus(3000.0 * 48000 / N_EXACT / 8, 0.03, 48000, 48000 + N_EXACT);
    auto raie = [&](double bruit) { return spectre_exact(passer_effet("bits", {{"bits.bits", 4}, {"bits.tremblement", bruit}}, des_deux(faible)).g)[375]; };
    VERIFIER(raie(0) < -200);
    VERIFIER_PROCHE(raie(100), en_db(0.03), 1);
    // Seize bits, rien de réduit : transparent, à l'arrondi près.
    const Signal b = bruit(0.5, 9600, 8);
    VERIFIER(nul_db(b, passer_effet("bits", {}, des_deux(b)).g, EffetNu("bits").retard()) < -80);
}

// L'Anneau : chaque harmonique de l'onde, plus et moins le son. Rien d'autre.
ESSAI(couleur_anneau_bandes_laterales) {
    const double case_hz = 48000.0 / N_EXACT;
    static const char* NOMS[] = {"sinus", "triangle", "carré", "scie"};
    const int fin = static_cast<int>(20000 / case_hz);
    for (int onde = 0; onde < 4; onde++) {
        double pire = SILENCE_DB, ecart = 0;
        for (const int porteuse : {75, 613, 1601})      // 220 Hz, 1,8 kHz, 4,7 kHz
            for (const int son : {341, 5003}) {         // 1 kHz, 14,7 kHz
                const Signal s = periodique(Onde::sinus, son, 0.5, 48000, 20000 + N_EXACT);
                const std::vector<double> db = spectre_exact(passer_effet("anneau", {{"anneau.frequence", porteuse * case_hz}, {"anneau.onde", onde}}, des_deux(s)).g);
                std::vector<bool> attendue(db.size(), false);
                for (int h = 1; h * porteuse - son <= fin && (onde != 0 || h == 1); h++) {
                    if ((onde == 1 || onde == 2) && h % 2 == 0) continue;
                    // La hauteur d'une harmonique de l'onde : 1 ; 8/π²h² ; 4/πh ; 2/πh.
                    const double a = onde == 0 ? 1 : (onde == 1 ? 0.8105694691387022 / (h * h) : (onde == 2 ? 1.2732395447351628 : 0.6366197723675814) / h);
                    for (const int c : {std::abs(h * porteuse - son), h * porteuse + son}) {
                        if (c <= 0 || c > fin) continue;
                        attendue[static_cast<std::size_t>(c)] = true;
                        if (h * porteuse < 8 * fin / 10) ecart = std::max(ecart, std::fabs(db[static_cast<std::size_t>(c)] - en_db(0.25 * a)));
                    }
                }
                for (int c = 1; c <= fin; c++)
                    if (!attendue[static_cast<std::size_t>(c)]) pire = std::max(pire, db[static_cast<std::size_t>(c)]);
            }
        VERIFIER(pire - en_db(0.5) < -90);
        VERIFIER(ecart < 0.15);
        std::printf("    Anneau %-8s : ses bandes à %.2f dB près, rien d'autre au-dessus de %.1f dB\n", NOMS[onde], ecart, pire - en_db(0.5));
    }
}

ESSAI(couleur_anneau_suit_la_note) {
    // La fréquence réglée est celle du C3 : une octave plus haut, elle double. Sans note, le réglage tel quel.
    const Signal s = periodique(Onde::sinus, 1001, 0.5, 48000, 4000 + N_EXACT);
    double note[LOT_MAX];
    std::fill_n(note, LOT_MAX, 72.0);
    for (const bool suit : {false, true}) {
        EffetNu e("anneau", {{"anneau.frequence", 100 * 48000.0 / N_EXACT}, {"anneau.suivi", suit}});
        e.hauteur = note;
        const std::vector<double> db = spectre_exact(e.passer(des_deux(s)).g);
        VERIFIER_PROCHE(db[suit ? 1201 : 1101], en_db(0.25), 0.05);
        VERIFIER(db[suit ? 1101 : 1201] < -100);
    }
}

ESSAI(couleur_exciteur_harmoniques) {
    const int son = 1707;       // 5 kHz
    for (const double amplitude : {0.5, 0.005}) {
        const Signal s = periodique(Onde::sinus, son, amplitude, 48000, 48000 + N_EXACT);
        for (int h = 0; h < 3; h++) {
            const std::vector<double> db = spectre_exact(passer_effet("exciteur", {{"exciteur.harmoniques", h}, {"exciteur.quantite", 100}}, des_deux(s)).g);
            const double une = db[1707] - en_db(amplitude), deux = db[2 * 1707] - en_db(amplitude), trois = db[3 * 1707] - en_db(amplitude);
            // Le son d'origine ne bouge pas ; à 100 %, chaque harmonique est environ 3 dB dessous, que le son soit fort ou faible.
            VERIFIER_PROCHE(une, 0, 0.6);
            if (h != 1) VERIFIER_PROCHE(deux, -3.1, 1.2);
            else VERIFIER(deux < -60);
            if (h != 0) VERIFIER_PROCHE(trois, -3.1, 1.2);
            else VERIFIER(trois < -60);
            std::printf("    Exciteur, son à %.0f dB, harmoniques %d : x1 %+.2f, x2 %.2f, x3 %.2f dB\n", en_db(amplitude), h, une, deux, trois);
        }
    }
    // Ses graves : un son de 60 Hz gagne des harmoniques qu'une petite enceinte rend.
    const Signal g = periodique(Onde::sinus, 21, 0.5, 48000, 48000 + N_EXACT);
    const std::vector<double> sans = spectre_exact(passer_effet("exciteur", {{"exciteur.quantite", 0}}, des_deux(g)).g),
                              avec_graves = spectre_exact(passer_effet("exciteur", {{"exciteur.quantite", 0}, {"exciteur.graves", 100}, {"exciteur.harmoniques", 2}}, des_deux(g)).g);
    VERIFIER(sans[42] < -200 && avec_graves[42] > -20 && avec_graves[63] > -20);
}

// Les graves de la Saturation restent propres sous la fréquence réglée ; tout ouverts, ils ne changent rien.
ESSAI(couleur_saturation_graves_propres) {
    auto harmonique3 = [](double graves) {
        const std::vector<double> db = spectre_exact(passer_effet("saturation", {{"saturation.gain", 18}, {"saturation.genre", 2}, {"saturation.graves", graves}}, des_deux(periodique(Onde::sinus, 21, 0.7, 48000, 67200 + N_EXACT))).g);
        return db[63] - db[21];
    };
    VERIFIER(harmonique3(20) > -20);
    VERIFIER(harmonique3(400) < harmonique3(20) - 15);
}

// Le biais fait des harmoniques paires, et le silence reste le silence.
ESSAI(couleur_biais) {
    auto paire = [](const char* module, double biais) {
        const std::string m = module;
        const std::vector<double> db = spectre_exact(passer_effet(m, {{m + ".gain", 6}, {m + ".biais", biais}, {"saturation.genre", 2}}, des_deux(periodique(Onde::sinus, 101, 0.4, 48000, 67200 + N_EXACT))).g);
        return db[202] - db[101];
    };
    VERIFIER(paire("pli", 0) < -120 && paire("pli", 50) > -20);
    VERIFIER(paire("saturation", 50) > paire("saturation", 0) + 15);
    for (const char* m : {"saturation", "pli"}) VERIFIER(niveaux(passer_effet(m, {{std::string(m) + ".biais", 100}}, des_deux(silence(4800))).g).crete_db < -280);
}
