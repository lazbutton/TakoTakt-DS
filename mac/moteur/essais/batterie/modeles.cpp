// TakoTakt Atelier : les modèles des fûts, leur coût, et de quoi les entendre.
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iterator>

#include "batterie/outils_batterie.h"
#include "noyau/surech.h"

using namespace atelier;
using namespace atelier::banc;
namespace id = reg::id;

namespace {

const char* const NOMS_ATELIER[FUTS][4] = {{"Tonnerre", "Carton", "Tôle", "Cœur"}, {"Planche", "Ruelle", "Papier", "Acier"},  {"Fil", "Sable", "Verre", "Vapeur"},
                                           {"Long", "Soie", "Rouille", "Marée"},   {"Salle", "Foule", "Doigts", "Gifle"},      {"Peau", "Sol", "Laser", "Tambour"},
                                           {"Bois", "Bloc", "Cencerro", "Goutte"}, {"Cloche", "Disque", "Crash", "Gong"}};

// Le milieu du spectre, en Hz : où se tient l'énergie.
double centre_hz(const Signal& s) {
    const Spectre x = spectre(s, 48000);
    double e = 0, m = 0;
    for (std::size_t i = 1; i < x.db.size(); i++) {
        const double p = std::pow(10, x.db[i] / 10);
        e += p;
        m += p * std::log2(static_cast<double>(i) * x.pas);
    }
    return std::exp2(m / e);
}

void ajouter(Son& a, const Son& b) {
    a.g.insert(a.g.end(), b.g.begin(), b.g.end());
    a.d.insert(a.d.end(), b.d.begin(), b.d.end());
}

double cout(const std::vector<std::pair<int, batterie::Valeurs>>& kit, double secondes = 4) {
    Etabli e;
    for (const auto& [f, v] : kit) poser(e, f, v);
    e.rendre(0.2);
    double t = 0;
    for (int k = 0; k < static_cast<int>(secondes * 4); k++) {
        for (const auto& [f, v] : kit) e.frapper(f, 100);
        t += calcul_s([&] { e.rendre(0.25); });
    }
    return t;
}

}  // namespace

ESSAI(batterie_les_modeles_de_l_atelier) {
    // Chacun finit au même niveau, ne sature pas la sortie, et ne ressemble à aucun autre de son fût.
    Plateau p;
    for (int f = 0; f < FUTS; f++) {
        double centres[4] = {}, durees[4] = {};
        for (int m = 0; m < 4; m++) {
            const Son s = p.frappe(f, batterie::modele(f, 4 + m), 1.5, 127);
            const double crete = std::max(niveaux(s.g).crete_db, niveaux(s.d).crete_db);
            centres[m] = centre_hz(s.mono());
            durees[m] = duree_ms(s.mono(), 48000);
            if (essais::dossier_ecoute().empty() && std::getenv("DETAIL") != nullptr)
                std::printf("    %-8s %-10s crête %6.1f dB, énergie %6.1f dB, %7.0f ms, centre %6.0f Hz\n", NOMS_FUTS[f], NOMS_ATELIER[f][m], crete, energie_db(s.g) - energie_db(Signal(48000, 1)), durees[m], centres[m]);
            VERIFIER(crete < -4.5 && crete > -9);
        }
        for (int a = 0; a < 4; a++)
            for (int b = 0; b < a; b++) VERIFIER(std::fabs(std::log2(centres[a] / centres[b])) > 0.1 || std::fabs(std::log2(durees[a] / durees[b])) > 0.25);
    }
}

ESSAI(batterie_modeles_json_dit_la_meme_chose) {
    // Le fichier que lit l'app. Pour le refaire : MODELES=<fichier> atelier-essais batterie_modeles_json
    const std::string voulu = batterie::modeles_en_json();
    if (const char* ou = std::getenv("MODELES")) std::ofstream(ou) << voulu;
    std::ifstream f(std::string(ATELIER_VECTEURS) + "/../../moteur/src/batterie/modeles.json");
    const std::string lu((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
    // Le même texte, et les mêmes nombres à un cheveu près : une autre bibliothèque de calcul arrondit autrement.
    const char *a = lu.c_str(), *b = voulu.c_str();
    auto nombre = [](char c) { return (c >= '0' && c <= '9') || c == '-'; };
    bool pareil = !lu.empty();
    while (pareil && (*a != 0 || *b != 0)) {
        if (nombre(*a) && nombre(*b)) {
            char *fa = nullptr, *fb = nullptr;
            const double x = std::strtod(a, &fa), y = std::strtod(b, &fb);
            pareil = fa != a && fb != b && std::fabs(x - y) <= 0.02 * std::fabs(y) + 1e-9;
            a = fa;
            b = fb;
        } else {
            pareil = *a++ == *b++;
        }
    }
    VERIFIER(pareil);
}

ESSAI(batterie_rien_ne_se_replie) {
    // Ce qui fabrique des harmoniques : le triangle, le carré, et chaque saturation à fond, à 48 kHz. Un son
    // tenu, haut pour un fût ; tout ce qui n'est pas une de ses harmoniques jusqu'à 20 kHz est du repliement.
    Plateau p;
    const double f0 = 1318.51;
    auto mesurer = [&](const char* nom, batterie::Valeurs plus, double visee) {
        batterie::Valeurs v = {{id::fut_couches, 1}, {id::fut_corps_accord, f0}, {id::fut_corps_chute, 0}, {id::fut_corps_declin, 10000}};
        v.insert(v.end(), plus.begin(), plus.end());
        // Le déclin élargit chaque raie : on le défait.
        Signal s = p.frappe(0, v, 1).depuis(0.2, 0.7).g;
        for (std::size_t i = 0; i < s.size(); i++) s[i] *= std::pow(10, 3 * static_cast<double>(i) / 480000);
        const Repliement r = repliement(s, 48000, f0);
        std::printf("    %-10s %.0f dB (à %.0f Hz)\n", nom, r.pire_db, r.pire_hz);
        VERIFIER(r.pire_db < visee);
    };
    mesurer("Sinus", {}, -110);
    mesurer("Triangle", {{id::fut_corps_onde, 1}}, -100);
    mesurer("Carré", {{id::fut_corps_onde, 2}}, -90);
    const char* const genres[] = {"Lampe", "Bande", "Diode", "Dure"};
    for (int g = 0; g < 4; g++) mesurer(genres[g], {{id::fut_couleur_genre, double(g)}, {id::fut_couleur_saturation, 100}}, -90);
}

ESSAI(batterie_memes_couches_a_toute_frequence) {
    // La hauteur, la durée et le niveau ne dépendent pas de la carte. (Un bruit n'y tire pas les mêmes valeurs : à
    // un décibel et demi près pour les sons qui n'en ont que quelques millisecondes.)
    const batterie::Valeurs kick = en_couches(0, 0, {}), clap = en_couches(1, 1, {}), charley = en_couches(2, 0, {});
    double e[3][3];
    double duree = 0;
    const double cartes[3] = {48000, 44100, 96000};
    for (int c = 0; c < 3; c++) {
        Plateau p(cartes[c]);
        int k = 0;
        for (const auto& [fut, v] : {std::pair{0, &kick}, std::pair{1, &clap}, std::pair{2, &charley}}) {
            const Son s = p.frappe(fut, *v, 0.6);
            // Ce qui s'entend : à 96 kHz, un bruit en a encore au-dessus de 20 kHz, qu'on retire d'abord.
            Signal x = s.g;
            if (cartes[c] == 96000) {
                Descente moitie(48000, 2, static_cast<int>(x.size() / 2));
                Signal d = x, g(x.size() / 2), rien(x.size() / 2);
                moitie.passer(x.data(), d.data(), static_cast<int>(g.size()), g.data(), rien.data());
                x = g;
            }
            e[c][k++] = energie_db(x) - 10 * std::log10(std::min(cartes[c], 48000.0));
            // Le son du kick seul, le retard du moteur ôté.
            if (fut != 0) continue;
            const double d = duree_ms(s.g, cartes[c]) - p.retard_ms();
            if (c == 0) duree = d;
            VERIFIER_PROCHE(d, duree, 0.1);
        }
        VERIFIER_PROCHE(e[c][0], e[0][0], 0.02);
        VERIFIER_PROCHE(e[c][1], e[0][1], 1.5);
        VERIFIER_PROCHE(e[c][2], e[0][2], 1.5);
        std::printf("    %.0f Hz : kick %.2f, clap %.2f, charley %.2f dB\n", cartes[c], e[c][0], e[c][1], e[c][2]);
    }
}

BANC(batterie_cout) {
    std::vector<std::pair<int, batterie::Valeurs>> ds, couches, atelier;
    for (int f = 0; f < FUTS; f++) {
        ds.emplace_back(f, tel_quel(f % 4, batterie::reglages_ds_neufs(f)));
        couches.emplace_back(f, en_couches(f, f % 4, batterie::reglages_ds_neufs(f)));
        atelier.emplace_back(f, batterie::modele(f, 4));
    }
    // Quatre frappes de chaque fût par seconde. Ce que coûte le moteur sans elles est ôté.
    Etabli repos;
    repos.rendre(0.3);
    const double rien = calcul_s([&] { repos.rendre(4); });
    dire_cout("batterie, huit fûts DS tels quels", cout(ds) - rien, 4);
    dire_cout("batterie, huit fûts DS en couches", cout(couches) - rien, 4);
    dire_cout("batterie, huit fûts de l'Atelier", cout(atelier) - rien, 4);
    dire_cout("batterie, trois fûts de l'Atelier", cout({atelier[0], atelier[1], atelier[2]}) - rien, 4);
    // Un fût qui ne s'arrête pas, couche par couche.
    auto un = [&](const char* nom, batterie::Valeurs v) {
        v.push_back({id::fut_couches, 1});
        Etabli e;
        poser(e, 0, v);
        e.frapper(0, 100);
        e.rendre(0.1);
        dire_cout(nom, calcul_s([&] { e.rendre(4); }) - rien, 4);
    };
    const batterie::Valeurs corps = {{id::fut_corps_declin, 10000}};
    un("  un fût : le corps", corps);
    un("  un fût : le bruit, stéréo", {{id::fut_corps_actif, 0}, {id::fut_bruit_niveau, 50}, {id::fut_bruit_declin, 10000}, {id::fut_bruit_stereo, 50}});
    un("  un fût : le métal", {{id::fut_corps_actif, 0}, {id::fut_bruit_sorte, 2}, {id::fut_bruit_niveau, 50}, {id::fut_bruit_declin, 10000}});
    un("  un fût : le corps saturé", {{id::fut_corps_declin, 10000}, {id::fut_couleur_saturation, 50}});
    // Un son de la DS à calculer tout de suite : le pire instant du fil du son.
    std::vector<std::int16_t> t(batterie::SON_DS_MAX);
    double pire = 0;
    for (int m = 0; m < 12; m++) {
        batterie::CalculDs c;
        const double s = calcul_s([&] {
                             for (int k = 0; k < 20; k++) {
                                 c.commencer({m / 4, m % 4, 64, 127, 64}, t.data());
                                 c.avancer(60000);
                             }
                         }) / 20;
        pire = std::max(pire, s);
    }
    std::printf("  le plus long calcul d'un son de la DS : %.0f µs\n", 1e6 * pire);
}

ECOUTE(batterie_futs) {
    // Chaque son de la DS, tel quel puis en couches (deux frappes chacun) ; chaque modèle de l'Atelier.
    for (int f = 0; f < FUTS; f++) {
        Plateau p;
        for (int m = 0; m < 4; m++) {
            if (f < 3) {
                const batterie::ReglagesDs r = batterie::reglages_ds_neufs(f);
                Son s;
                for (int k = 0; k < 2; k++) ajouter(s, p.frappe(f, tel_quel(m, r), 0.6, 110));
                for (int k = 0; k < 2; k++) ajouter(s, p.frappe(f, en_couches(f, m, r), 0.6, 110));
                ecouter("batterie", std::to_string(f + 1) + " " + nom_de(f, m) + ", DS puis Atelier", s);
            }
            Son s;
            for (int velocite : {110, 60, 110, 110}) ajouter(s, p.frappe(f, batterie::modele(f, 4 + m), velocite == 60 ? 0.4 : (f == 7 ? 2.0 : 0.8), velocite));
            ecouter("batterie", std::to_string(f + 1) + " " + NOMS_FUTS[f] + " " + NOMS_ATELIER[f][m] + ", Atelier", s);
        }
    }
}

ECOUTE(batterie_kits) {
    // Deux mesures à 124, par les quatre kits de l'Atelier puis par la DS : la même partition.
    const char* const motif[FUTS] = {"X...x..x..X.....", "....X.......X..x", "x.xxx.x.x.xxx.x.", "..............X.", "............x...", ".........x.x....", "...x..x....x..x.", "X..............."};
    for (int kit = 0; kit < 5; kit++) {
        Etabli e;
        for (int f = 0; f < FUTS; f++) {
            if (kit < 4) poser(e, f, batterie::modele(f, 4 + kit));
            else if (f < 3) poser(e, f, tel_quel(0, batterie::reglages_ds_neufs(f)));
            if (f == 2 || f == 3) e.regler(PISTE_BATTERIE, "fut.groupe", 1, f);
        }
        Son s;
        for (int pas = 0; pas < 64; pas++) {
            for (int f = 0; f < (kit < 4 ? FUTS : 3); f++) {
                const char c = motif[f][pas % 16];
                if (c != '.' && (f != 7 || pas == 0)) e.frapper(f, c == 'X' ? 112 : 70);
            }
            ajouter(s, e.rendre(60.0 / 124 / 4));
        }
        ajouter(s, e.rendre(1.5));
        ecouter("batterie", kit < 4 ? "Kit " + std::to_string(kit + 1) + " de l'Atelier" : "Kit de la DS", s);
    }
}
