// TakoTakt Atelier : ce que S35 a donné au moteur pour que les sons de la DS y sonnent comme sur la console,
// essayé dans le moteur lui-même. Les voix entières d'un unisson, le bruit de la DS, la glisse en
// exponentielle, la coupure bornée après l'enveloppe. Chacun se choisit par un réglage : un son qui ne s'en
// sert pas ne change pas. La comparaison avec la console : tels_quels.cpp et tableau.cpp.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "registre_gen.h"
#include "tels_quels/comparaison.h"

extern "C" {
#include "synthe_interne.h"
}

using namespace atelier;
using namespace atelier::banc;
using atelier::tels_quels::Jeu;
using atelier::tels_quels::Options;
using atelier::tels_quels::Rendus;

namespace {

constexpr double FREQUENCE = 48000;
double hz_de(double note) { return 440 * std::exp2((note - 69) / 12); }

// Deux scies désaccordées (un unisson de trois), sans filtre : de quoi juger les gains et les côtés.
void unisson_de_trois(Etabli& e) {
    e.regler(0, "osc1.unisson", 3);
    e.regler(0, "osc1.ecart", 18);
    e.regler(0, "osc1.stereo", 60);
    e.regler(0, "osc2.actif", 1);
    e.regler(0, "osc2.onde", 1);
    e.regler(0, "osc2.unisson", 3);
    e.regler(0, "osc2.ecart", 18);
    e.regler(0, "osc2.stereo", 60);
    e.regler(0, "melange.osc1", 60);
    e.regler(0, "melange.osc2", 40);
}

// La fréquence d'un sinus autour de l'instant « t », d'après ses passages par zéro sur ±« demi » secondes.
double frequence_vers(const Signal& s, double t, double demi = 0.006) {
    const auto de = static_cast<std::size_t>(std::max(0.0, t - demi) * FREQUENCE), a = std::min(s.size() - 1, static_cast<std::size_t>((t + demi) * FREQUENCE));
    double premier = -1, dernier = -1;
    int passages = 0;
    for (std::size_t i = de + 1; i <= a; i++) {
        if (!(s[i - 1] < 0 && s[i] >= 0)) continue;
        const double ou = static_cast<double>(i - 1) + s[i - 1] / (s[i - 1] - s[i]);
        if (premier < 0) premier = ou;
        dernier = ou;
        passages++;
    }
    return passages > 1 ? (passages - 1) * FREQUENCE / (dernier - premier) : 0;
}
double note_de(double hz) { return 69 + 12 * std::log2(hz / 440); }

}  // namespace

// ---- Une seule voix : « Voix » ou « Oscillateurs », le même son au bit près.
ESSAI(voix_entieres_une_seule_ne_change_rien) {
    std::uint64_t empreintes[2];
    for (int mode = 0; mode < 2; mode++) {
        Etabli e;
        e.regler(0, "melange.unisson", mode);
        e.regler(0, "melange.sub", 60);
        e.regler(0, "melange.bruit", 30);
        e.regler(0, "filtre1.saturation", 40);
        e.note(0, 57, 110);
        empreintes[mode] = empreinte(e.rendre(0.5));
    }
    VERIFIER(empreintes[0] == empreintes[1]);
}

// ---- Devant un filtre qui n'est pas de la DS, et sans sous-oscillateur ni bruit, des voix entières sont
// leur somme : les mêmes écarts, les mêmes côtés, les mêmes gains que l'unisson des oscillateurs.
ESSAI(voix_entieres_les_gains_et_les_cotes_de_l_unisson) {
    Son rendus[2];
    for (int mode = 0; mode < 2; mode++) {
        Etabli e;
        unisson_de_trois(e);
        e.regler(0, "melange.unisson", mode);
        e.note(0, 60, 110);
        rendus[mode] = e.rendre(0.6);
    }
    VERIFIER(nul_db(rendus[0].g, rendus[1].g) < -250 && nul_db(rendus[0].d, rendus[1].d) < -250);
    // Étalées : les deux côtés ne sont pas les mêmes.
    VERIFIER(nul_db(rendus[1].g, rendus[1].d) > -40);
}

// ---- Chaque voix entière a son sous-oscillateur, désaccordé avec elle : deux raies qui battent, là où
// l'unisson des oscillateurs n'en a qu'une, à la note juste.
ESSAI(voix_entieres_un_sous_oscillateur_par_voix) {
    const double ecart = 40, note = 72, sub = hz_de(note - 12);
    double raies[2][3];
    for (int mode = 0; mode < 2; mode++) {
        Etabli e;
        e.regler(0, "filtre1.actif", 0);
        e.regler(0, "osc1.unisson", 2);
        e.regler(0, "osc1.ecart", ecart);
        e.regler(0, "melange.osc1", 0);
        e.regler(0, "melange.sub", 100);
        e.regler(0, "melange.sub_onde", 0);     // un sinus
        e.regler(0, "melange.unisson", mode);
        e.note(0, static_cast<int>(note), 127);
        const Signal s = e.rendre(3.0).depuis(0.5).mono();
        const double f[3] = {sub * std::exp2(-ecart / 1200), sub, sub * std::exp2(ecart / 1200)};
        for (int k = 0; k < 3; k++) raies[mode][k] = raie_db(s, FREQUENCE, f[k]);
    }
    // Oscillateurs : une raie au centre. Voix : une de chaque côté, au gain d'un unisson de deux (−2,5 dB), rien au centre.
    VERIFIER(raies[0][1] > raies[0][0] + 40 && raies[0][1] > raies[0][2] + 40);
    VERIFIER(raies[1][0] > raies[1][1] + 40 && raies[1][2] > raies[1][1] + 40);
    VERIFIER_PROCHE(raies[1][0], raies[0][1] + 20 * std::log10(0.75), 0.1);
    VERIFIER_PROCHE(raies[1][2], raies[1][0], 0.05);
}

// ---- La saturation d'un filtre de type DS, voix par voix : deux scies désaccordées saturées à part gardent
// leurs harmoniques ; saturées ensemble, leur somme fabrique entre elles des raies qui n'y étaient pas.
ESSAI(voix_entieres_chacune_sa_saturation) {
    const double ecart = 50, note = 60, f0 = hz_de(note);
    double entre[2], harmonique[2];
    for (int mode = 0; mode < 2; mode++) {
        Etabli e;
        e.regler(0, "osc1.unisson", 2);
        e.regler(0, "osc1.ecart", ecart);
        e.regler(0, "filtre1.type", 7);
        e.regler(0, "filtre1.coupure", 14000);
        e.regler(0, "filtre1.saturation", 50);
        e.regler(0, "melange.unisson", mode);
        e.note(0, static_cast<int>(note), 127);
        const Signal s = e.rendre(3.0).depuis(0.5).mono();
        // La troisième harmonique de chaque voix, et ce que leur mélange fabrique : 2·f1 + f2, entre les deux.
        const double f1 = f0 * std::exp2(-ecart / 1200), f2 = f0 * std::exp2(ecart / 1200);
        harmonique[mode] = raie_db(s, FREQUENCE, 3 * f1);
        entre[mode] = raie_db(s, FREQUENCE, 2 * f1 + f2);
    }
    std::printf("    2·f1 + f2 sous la 3e harmonique : %.0f dB devant un seul filtre, %.0f dB voix par voix\n", entre[0] - harmonique[0], entre[1] - harmonique[1]);
    VERIFIER(entre[0] > harmonique[0] - 50);
    VERIFIER(entre[1] < harmonique[1] - 100);
}

// ---- Le bruit de la DS : le blanc, qui s'arrête à 16,4 kHz. Le même niveau dans ce qu'on entend.
ESSAI(bruit_de_la_ds_s_arrete_a_16_khz) {
    Signal bruits[2];
    for (int sorte : {0, 3}) {
        Etabli e;
        e.regler(0, "filtre1.actif", 0);
        e.regler(0, "melange.osc1", 0);
        e.regler(0, "melange.bruit", 100);
        e.regler(0, "melange.bruit_sorte", sorte);
        e.note(0, 60, 127);
        bruits[sorte == 0 ? 0 : 1] = e.rendre(8.0).depuis(0.5).g;
    }
    auto bande = [](const Signal& s, double de, double a) {
        const Spectre sp = spectre(s, FREQUENCE);
        double p = 0;
        for (auto i = static_cast<std::size_t>(de / sp.pas); i < static_cast<std::size_t>(a / sp.pas) && i < sp.db.size(); i++) p += std::pow(10.0, sp.db[i] / 10);
        return 10 * std::log10(p);
    };
    const double grave = bande(bruits[1], 200, 4000) - bande(bruits[0], 200, 4000), aigu = bande(bruits[1], 8000, 12000) - bande(bruits[0], 8000, 12000);
    const double au_dela = bande(bruits[1], 21000, 23000) - bande(bruits[0], 21000, 23000);
    std::printf("    le bruit de la DS contre le blanc : %+.2f dB de 200 Hz à 4 kHz, %+.2f de 8 à 12 kHz, %+.1f de 21 à 23 kHz\n", grave, aigu, au_dela);
    // Deux tirages sur huit secondes : à 0,3 dB près par bande.
    VERIFIER(std::fabs(grave) < 0.3 && std::fabs(aigu) < 0.3);
    VERIFIER(au_dela < -15);
    // Un oscillateur en onde Bruit le prend aussi.
    Signal osc[2];
    for (int sorte : {0, 3}) {
        Etabli e;
        e.regler(0, "filtre1.actif", 0);
        e.regler(0, "osc1.onde", 4);
        e.regler(0, "melange.bruit_sorte", sorte);
        e.note(0, 60, 127);
        osc[sorte == 0 ? 0 : 1] = e.rendre(4.0).depuis(0.5).g;
    }
    VERIFIER(bande(osc[1], 21000, 23000) - bande(osc[0], 21000, 23000) < -15);
    VERIFIER(std::fabs(bande(osc[1], 200, 4000) - bande(osc[0], 200, 4000)) < 0.4);
}

// ---- La glisse en exponentielle : au bout d'une constante de temps (la moitié de « Glisse »), il reste 1/e
// de l'écart ; puis elle arrive, à la note juste. La droite, elle, est à mi-chemin à la moitié, et arrivée au bout.
ESSAI(glisse_en_exponentielle) {
    const double glisse_ms = 400, de = 60, a = 72;
    for (int loi = 0; loi < 2; loi++) {
        Etabli e;
        e.regler(0, "osc1.onde", 3);
        e.regler(0, "filtre1.actif", 0);
        e.regler(0, "melange.jeu", 2);
        e.regler(0, "melange.glisse", glisse_ms);
        e.regler(0, "melange.glisse_loi", loi);
        e.note(0, static_cast<int>(de), 127);
        e.rendre(0.3);
        const int retard = e.moteur().retard();
        e.note(0, static_cast<int>(a), 127);
        Signal s = e.rendre(3.5).g;
        s.erase(s.begin(), s.begin() + retard);
        const double a_tau = note_de(frequence_vers(s, 0.2)), au_bout = note_de(frequence_vers(s, 0.4)), fini = note_de(frequence_vers(s, 3.2, 0.1));
        if (loi == 0) {
            VERIFIER_PROCHE(a_tau, de + (a - de) * 0.5, 0.05);
            VERIFIER_PROCHE(au_bout, a, 0.05);
        } else {
            VERIFIER_PROCHE(a_tau, a - (a - de) / std::numbers::e, 0.05);
            VERIFIER_PROCHE(au_bout, a - (a - de) / (std::numbers::e * std::numbers::e), 0.05);
        }
        VERIFIER_PROCHE(fini, a, 0.0005);
    }
}

// ---- Contre la console : une note, puis une autre sans relâcher. La hauteur suit celle de la console tout
// le long de la glisse (S14 n'avait qu'une note à la fois, et la glisse de l'Atelier y allait tout droit).
//
// La console compte l'écart en 256es de demi-ton et en garde une part à chaque bloc, arrondie vers le bas.
// Quand cette part ne retire plus une unité entière (sous « seuil » unités), une glisse qui descend finit
// tout droit, une unité par bloc ; une glisse qui MONTE ne bouge plus : elle reste sous sa note, de 13
// centièmes à P_GLISSE 80, de 52 à 110. L'Atelier ne copie pas ce défaut : il arrive.
ESSAI(tels_quels_la_glisse_suit_la_console) {
    patch_t p = PREREGLAGES[prereglage_nomme("Flûte")].patch;
    p.p[P_FORME1] = p.p[P_FORME2] = FORME_SINUS;
    p.p[P_JEU] = JEU_LEGATO;
    p.p[P_LFO_HAUTEUR] = p.p[P_LFO_FILTRE] = p.p[P_TREMOLO] = 0;
    p.p[P_ENV_MOD] = 64;
    p.p[P_BRUIT] = p.p[P_SUB] = p.p[P_UNISSON] = 0;
    p.p[P_FILTRE] = FILTRE_BAS;
    p.p[P_COUPURE] = 127;
    p.p[P_AS] = 127;
    for (int glisse : {60, 80, 110}) {
        p.p[P_GLISSE] = static_cast<std::uint8_t>(glisse);
        // Sa durée (un millième de l'écart au bout), et le seuil où le calcul de la console n'avance plus d'une unité.
        const double duree_s = 0.005 * std::pow(400.0, glisse / 127.0), reste_par_bloc = std::pow(0.001, BLOC / (duree_s * FREQ_ECH));
        const double seuil_centiemes = 100 / (1 - reste_par_bloc) / 256;
        // La console du moteur retarde l'onde de 0,7 ms (ses oscillateurs fins) : sans eux, les deux hauteurs
        // se lisent au même instant.
        Options o;
        o.oscillateurs_fins = false;
        // En descendant : la même courbe, à ce que la console arrondit près.
        Jeu descend{72, 110, 2.0, 0.2};
        descend.puis = 60;
        descend.puis_s = 0.3;
        double pire[2] = {0, 0};
        for (int loi = 1; loi >= 0; loi--) {
            o.glisse_droite = loi == 0;
            const Rendus r = tels_quels::rendre(p, descend, o);
            for (double t = 0.32; t < 1.9; t += 0.01) {
                const double ds = frequence_vers(r.console.g, t), ici = frequence_vers(r.atelier.g, t);
                if (ds > 0 && ici > 0) pire[loi] = std::max(pire[loi], std::fabs(cents(ici, ds)));
            }
        }
        // En montant : la console s'arrête sous la note, l'Atelier y arrive.
        o.glisse_droite = false;
        Jeu monte{60, 110, 2.0, 0.2};
        monte.puis = 72;
        monte.puis_s = 0.3;
        const Rendus r = tels_quels::rendre(p, monte, o);
        const double accord = outils::accord_de_la_console();
        const double ds_fin = cents(frequence_vers(r.console.g, 1.9, 0.05), hz_de(72)) - accord, ici_fin = cents(frequence_vers(r.atelier.g, 1.9, 0.05), hz_de(72)) - accord;
        std::printf("    P_GLISSE %3d : en descendant, %.1f centièmes au pire (tout droit : %.0f) ; en montant, la console finit à %+.1f centièmes de sa note (seuil : %.1f), l'Atelier à %+.2f\n",
                    glisse, pire[1], pire[0], ds_fin, seuil_centiemes, ici_fin);
        // Douze demi-tons à parcourir. Ce qui sépare les deux : le grain de la console, qui avance d'un bloc
        // d'une milliseconde à la fois (un quart de milliseconde, là où la glisse va le plus vite), et son
        // arrondi vers le bas, qui la presse à la fin (un peu plus de la moitié de son seuil).
        const double pente_par_ms = 1200 * std::log(1000.0) / (1000 * duree_s);
        VERIFIER(pire[1] < 0.25 * pente_par_ms + 0.55 * seuil_centiemes);
        // Tout droit, avec le même retard moyen : plus d'un demi-ton d'écart en chemin.
        VERIFIER(pire[0] > 100);
        VERIFIER_PROCHE(ds_fin, -seuil_centiemes, 1.5);
        VERIFIER(std::fabs(ici_fin) < 0.5);
    }
}

// ---- La coupure d'un filtre de type DS se borne après l'enveloppe. Un fil la mène deux octaves au-dessus
// du haut de sa course, l'enveloppe la redescend de trois : la console borne leur somme (une octave sous le
// haut de la course). Bornée avant l'enveloppe, comme pour les autres types, elle tombe trois octaves dessous.
ESSAI(coupure_bornee_apres_l_enveloppe) {
    auto harmonique = [](int type, bool mene) {
        Etabli e;
        e.regler(0, "filtre1.type", type);
        e.regler(0, "filtre1.coupure", 12000);
        e.regler(0, "filtre1.env", -36);
        e.regler(0, "filtre1.velocite", 0);
        e.regler(0, "env_filtre.attaque", 0);
        e.regler(0, "env_filtre.maintien", 100);
        e.regler(0, "ampli.velocite", 0);
        // La vélocité, à fond, vaut 1 : un fil de 20 % pousse la coupure de deux octaves (un cinquième des dix de sa course).
        if (mene) e.fil(0, 0, reg::source::velocite, "filtre1.coupure", 20);
        e.note(0, 48, 127);
        // La trentième harmonique d'une scie sur C2 : 3,9 kHz.
        return raie_db(e.rendre(2.0).depuis(0.5).g, FREQUENCE, 30 * hz_de(48));
    };
    // Type DS : sans le fil, 12 kHz moins trois octaves (1,5 kHz) ; avec, 48 kHz moins trois octaves (6 kHz) :
    // l'harmonique à 3,9 kHz passe. Bornée avant (à 20 kHz), elle serait à 2,5 kHz, et l'harmonique 8 dB plus bas.
    const double ds_sans = harmonique(7, false), ds_avec = harmonique(7, true);
    std::printf("    DS bas : l'harmonique à 3,9 kHz remonte de %.1f dB quand le fil mène la coupure au-delà de sa course\n", ds_avec - ds_sans);
    VERIFIER(ds_avec - ds_sans > 14);
    // Un Bas 12 : la coupure menée reste dans sa course (20 kHz), comme avant ; 2,5 kHz après l'enveloppe.
    const double bas_sans = harmonique(0, false), bas_avec = harmonique(0, true);
    VERIFIER(bas_avec - bas_sans > 3 && bas_avec - bas_sans < ds_avec - ds_sans - 5);
}

// ---- Un son avec son écho, contre la console : l'envoi du son, l'écho du projet sur le retour Écho.
ESSAI(tels_quels_un_son_avec_son_echo) {
    Options o;
    o.echo = true;
    for (const char* nom : {"Pluck", "Kalimba", "Flûte"}) {
        patch_t p = PREREGLAGES[prereglage_nomme(nom)].patch;
        p.p[P_ECHO] = 90;
        // Une note brève, puis deux secondes : cinq répétitions.
        const Jeu jeu{60, 110, 0.12, 2.0};
        const tels_quels::Ecarts e = tels_quels::mesurer(p, jeu, tels_quels::rendre(p, jeu, o));
        std::printf("    %-8s avec son écho : niveau %+.2f dB, enveloppe %+.2f dB\n", nom, e.niveau, e.enveloppe);
        VERIFIER(std::fabs(e.enveloppe) <= tels_quels::VISEE_ENVELOPPE);
    }
}

// Une piste décentrée (S46) : la console envoie à l'écho avant son pano, et avant l'étalement de son unisson.
// L'import le dit (tranche.envois_avant, envoyer_les_voix_entieres). L'écho seul, chaque côté, contre elle.
ESSAI(tels_quels_l_echo_d_une_piste_decentree) {
    Options avec, sans;
    avec.echo = true;
    // L'écho seul : le son avec lui, moins le même sans lui. Le niveau de chaque côté.
    auto echo_db = [](const Son& a, const Son& b) {
        Signal g(std::min(a.g.size(), b.g.size())), d(g.size());
        for (std::size_t i = 0; i < g.size(); i++) {
            g[i] = a.g[i] - b.g[i];
            d[i] = a.d[i] - b.d[i];
        }
        return std::pair(niveaux(g).rms_db, niveaux(d).rms_db);
    };
    // Un son sans unisson, à gauche, au centre et à droite ; puis deux, trois et quatre voix étalées, que la console
    // envoie chacune entière.
    struct Cas {
        int unisson, stereo, pan;
    };
    double pire = 0;
    for (const Cas& c : {Cas{0, 0, 20}, Cas{0, 0, 64}, Cas{0, 0, 115}, Cas{1, 127, 64}, Cas{2, 92, 20}, Cas{2, 127, 64}, Cas{3, 60, 115}}) {
        patch_t p = PREREGLAGES[prereglage_nomme("Pluck")].patch;
        p.p[P_ECHO] = 60;
        p.p[P_PAN] = static_cast<std::uint8_t>(c.pan);
        p.p[P_UNISSON] = static_cast<std::uint8_t>(c.unisson);
        p.p[P_STEREO] = static_cast<std::uint8_t>(c.stereo);
        p.p[P_ECART] = 90;
        // Un unisson bat : tenu une seconde, à plusieurs hauteurs, il ne dit plus la phase d'où partent ses voix.
        p.p[P_AS] = 127;
        double g = 0, d = 0;
        const int notes = c.unisson == 0 ? 1 : 4;
        for (int k = 0; k < notes; k++) {
            const Jeu jeu{60 + 5 * k, 110, 1.0, 1.5};
            const Rendus a = tels_quels::rendre(p, jeu, avec), b = tels_quels::rendre(p, jeu, sans);
            const auto [ds_g, ds_d] = echo_db(a.console, b.console);
            const auto [ici_g, ici_d] = echo_db(a.atelier, b.atelier);
            g += (ici_g - ds_g) / notes;
            d += (ici_d - ds_d) / notes;
        }
        std::printf("    %d voix, stéréo %3d, pano %3d, l'écho seul : %+.2f dB à gauche, %+.2f à droite\n", c.unisson + 1, c.stereo, c.pan, g, d);
        pire = std::max({pire, std::fabs(g), std::fabs(d)});
    }
    VERIFIER(pire < 0.5);
}

// ---- Ce que coûtent les ajouts de S35 (make -C mac banc ; atelier-essais --banc s35). Huit notes tenues
// d'un son de la DS, dix secondes : la différence entre deux façons de le jouer, par note.
namespace {

// Huit notes tenues du son « nom », traduit par l'import ; « regler » retouche ses réglages. Rend le temps
// de calcul de dix secondes de son.
template <class F>
double cout_de(const patch_t& son, F&& regler) {
    const outils::SonAtelier a = outils::importer_son(son.p, 100);
    Etabli e;
    auto nom = [](std::uint16_t id) { return std::string(reg::trouver(id)->id); };
    for (const outils::Valeur& v : a.son) e.regler(0, nom(v.id), v.valeur);
    int place = 0;
    for (const outils::Fil& f : a.fils) {
        e.fil(0, place, f.source, nom(f.cible), f.quantite);
        e.regler(0, "fil.sens", f.autour ? 1 : 0, place);
        e.regler(0, "fil.decalage", f.decalage, place);
        e.regler(0, "fil.lissage", f.lissage, place);
        place++;
    }
    e.regler(0, "env_ampli.maintien", 100);
    regler(e);
    for (int n = 0; n < 8; n++) e.note(0, 48 + 3 * n, 100);
    e.rendre(0.5);
    return calcul_s([&] { e.rendre(10); });
}

patch_t usine(const char* nom) { return PREREGLAGES[prereglage_nomme(nom)].patch; }

}  // namespace

BANC(s35_couts) {
    constexpr int NOTES = 8;
    auto rien = [](Etabli&) {};
    auto oscillateurs = [](Etabli& e) { e.regler(0, "melange.unisson", 0); };
    // Un unisson de voix entières, contre le même devant un seul filtre.
    for (const char* nom : {"Reese", "Accordéon", "Stab quinte"}) {
        const patch_t p = usine(nom);
        const double voix = cout_de(p, rien), somme = cout_de(p, oscillateurs);
        std::printf("    %-12s (unisson de %d, stéréo %3d, saturation %3d)\n", nom, p.p[P_UNISSON] + 1, p.p[P_STEREO], p.p[P_SATURATION]);
        dire_cout("      une note, en voix entières", voix / NOTES, 10);
        dire_cout("      une note, devant un seul filtre (avant S35)", somme / NOTES, 10);
    }
    // Un unisson de quatre, saturé, au centre puis étalé : le plus cher que la DS sache demander.
    patch_t quatre = usine("Reese");
    quatre.p[P_UNISSON] = 3;
    for (int stereo : {0, 100}) {
        quatre.p[P_STEREO] = static_cast<std::uint8_t>(stereo);
        std::printf("    Reese à quatre voix, stéréo %d\n", stereo);
        dire_cout("      une note, en voix entières", cout_de(quatre, rien) / NOTES, 10);
        dire_cout("      une note, devant un seul filtre (avant S35)", cout_de(quatre, oscillateurs) / NOTES, 10);
    }
    // Le bruit de la DS contre le blanc.
    const patch_t souffle = usine("Souffle");
    dire_cout("    Souffle : une note, le bruit de la DS", cout_de(souffle, rien) / NOTES, 10);
    dire_cout("    Souffle : une note, le bruit blanc (avant S35)", cout_de(souffle, [](Etabli& e) { e.regler(0, "melange.bruit_sorte", 0); }) / NOTES, 10);
    const patch_t caisse = usine("Caisse");
    dire_cout("    Caisse : une note, le bruit de la DS", cout_de(caisse, rien) / NOTES, 10);
    dire_cout("    Caisse : une note, le bruit blanc (avant S35)", cout_de(caisse, [](Etabli& e) { e.regler(0, "melange.bruit_sorte", 0); }) / NOTES, 10);
    // Un son sans unisson ni bruit : rien ne change.
    const patch_t pluck = usine("Pluck");
    dire_cout("    Pluck : une note (réglages de S35)", cout_de(pluck, rien) / NOTES, 10);
    dire_cout("    Pluck : une note (réglages d'avant)", cout_de(pluck, [](Etabli& e) {
                  e.regler(0, "melange.unisson", 0);
                  e.regler(0, "melange.bruit_sorte", 0);
                  e.regler(0, "melange.glisse_loi", 0);
              }) / NOTES, 10);
}

// ---- À écouter (mac/build/ecoute/tels-quels/) : ce que S35 change, la console puis l'Atelier.
ECOUTE(s35) {
    auto l_un_puis_l_autre = [](const std::string& nom, const Rendus& r) {
        Son s = r.console;
        s.g.insert(s.g.end(), r.atelier.g.begin(), r.atelier.g.end());
        s.d.insert(s.d.end(), r.atelier.d.begin(), r.atelier.d.end());
        ecouter("tels-quels", nom, s);
    };
    // Une glisse d'une octave, en montant puis en descendant (la console reste sous sa note en montant).
    patch_t lead = usine("Lead chant");
    lead.p[P_GLISSE] = 100;
    lead.p[P_JEU] = JEU_LEGATO;
    for (const auto& [de, a] : {std::pair{60, 72}, std::pair{72, 60}}) {
        Jeu jeu{de, 100, 2.0, 0.5};
        jeu.puis = a;
        jeu.puis_s = 0.4;
        l_un_puis_l_autre(std::string("S35 glisse ") + (a > de ? "qui monte" : "qui descend") + ", DS puis Atelier", tels_quels::rendre(lead, jeu));
    }
    // Un unisson saturé : les voix entières, puis ce que c'était avant (la somme des voix devant un seul filtre).
    Options avant;
    avant.voix_entieres = false;
    for (const char* nom : {"Reese", "Accordéon", "Stab quinte"}) {
        const Jeu jeu{60, 100, 1.5, 0.8};
        l_un_puis_l_autre(std::string("S35 ") + nom + ", DS puis Atelier", tels_quels::rendre(usine(nom), jeu));
        ecouter("tels-quels", std::string("S35 ") + nom + ", l'Atelier d'avant", tels_quels::rendre(usine(nom), jeu, avant).atelier);
    }
    // Un son avec son écho.
    Options echo;
    echo.echo = true;
    patch_t pluck = usine("Pluck");
    pluck.p[P_ECHO] = 90;
    l_un_puis_l_autre("S35 Pluck avec son écho, DS puis Atelier", tels_quels::rendre(pluck, Jeu{60, 100, 0.12, 2.5}, echo));
}
