// TakoTakt Atelier : un bras imprimé, joué en LIVE sur un téléphone. Geste par geste, le même bras vivant puis imprimé, dans le
// moteur entier, par ses messages : ce qui s'entend, et ce qui ne s'entend pas. L'écran des bras s'appuie sur ce tableau
// (LISEZMOI.md, « Un bras imprimé, geste par geste »).
//
// Tout est rendu bloc par bloc, sans horloge : le même essai rend le même son.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "impression/boucle.h"
#include "impression/imprimer.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "live/boucle_rejouee.h"
#include "outils/lecture.h"

using namespace atelier;
using namespace atelier::essais;
using lien::ProjetDit;

namespace {

namespace id = reg::id;
namespace geste = reg::geste;

constexpr std::uint8_t BASSE = 1, ARPEGE = 2;
constexpr double TEMPO = 125;               // une double croche : 5 760 trames, onze blocs et quart
constexpr int BLOC_ICI = 512, MESURE = 180;     // des blocs : une mesure, juste
constexpr double RIEN_DB = -200;
constexpr double PAREIL = -180;             // au bit près : rien, contre le niveau du bras
// Un bras imprimé ne revient pas toujours au bit près : pour les mêmes octets, le décodeur du système rend l'un ou l'autre de
// deux sons, selon l'endroit où ses tampons tombent (un cran de 16 bits, sur 663 échantillons de 383 000 : mesuré ici).
constexpr double PAREIL_IMPRIME = -100;

double en_db(double x) { return x > 0 ? std::max(20 * std::log10(x), RIEN_DB) : RIEN_DB; }

// La démo, du côté de l'Atelier, deux accords d'une mesure. Seul ce bras sonne ; il a une phrase en A et une autre en B, que
// joue la scène 2 ; et celle de C, qui ne s'imprime pas. La batterie et les autres sont là, muets.
ProjetDit un_bras(std::uint8_t t, const std::vector<msg::Message>& plus = {}) {
    ProjetDit d = ProjetDit::depuis_ds(octets_de(std::string(ATELIER_VECTEURS) + "/import/demo.sds"));
    constexpr std::uint8_t M = reg::tranche::morceau;
    for (std::uint8_t p = 0; p < PISTES_DE_LA_DS; p++) {
        d.noter(msg::Reglage{p, 0, id::piste_cote, 1});
        d.noter(msg::Reglage{p, 0, id::tranche_muet, p == t ? 0.0 : 1.0});
    }
    d.noter(msg::Reglage{M, 0, id::morceau_tempo, TEMPO});
    d.noter(msg::Reglage{M, 0, id::morceau_nb_accords, 2});
    d.noter(msg::Reglage{M, 0, id::morceau_nb_scenes, 2});
    d.noter(msg::Reglage{M, 0, id::morceau_depart, 0});
    for (std::uint16_t k = 0; k < 2; k++) {
        d.noter(msg::Reglage{M, k, id::accord_duree, 4});
        d.noter(msg::Reglage{M, k, id::scene_cycle, 4});
        for (std::uint16_t p = 0; p < PISTES_DE_LA_DS; p++) d.noter(msg::Reglage{M, k, static_cast<std::uint16_t>(id::scene_accords + p), p == t ? 1.0 : 0.0});
        d.noter(msg::Reglage{M, k, static_cast<std::uint16_t>(id::scene_variation_accords + t), k + 1.0});
    }
    d.noter(msg::Reglage{t, 0, id::motif_longueur, 16});
    for (std::uint16_t i = 0; i < 16; i++) {
        d.noter(msg::Reglage{t, i, id::pas_actif, i % 2 == 0 ? 1.0 : 0.0});
        d.noter(msg::Reglage{t, i, id::pas_duree, 1});
        d.noter(msg::Reglage{t, static_cast<std::uint16_t>(16 + i), id::pas_actif, i % 5 == 0 ? 1.0 : 0.0});
        d.noter(msg::Reglage{t, static_cast<std::uint16_t>(16 + i), id::pas_duree, 2});
        d.noter(msg::Reglage{t, static_cast<std::uint16_t>(32 + i), id::pas_actif, i % 4 == 0 ? 1.0 : 0.0});
    }
    for (const msg::Message& m : plus) d.noter(m);
    return d;
}

// Ce même bras, qui joue ses boucles.
ProjetDit imprime(std::uint8_t t, const std::vector<msg::Message>& plus = {}) {
    ProjetDit d = un_bras(t, plus);
    std::vector<msg::PisteImprimee> faites;
    std::string pourquoi;
    if (!impression::imprimer(d.en_trames(), {t, 192, {0, 1}}, faites, pourquoi) || faites.size() != 2) echec(__FILE__, __LINE__, "pas imprimé : " + pourquoi);
    for (const msg::PisteImprimee& b : faites) d.noter(b);
    d.noter(msg::Reglage{t, 0, id::piste_imprime, 1});
    return d;
}

void ouvrir(Regie& r, const ProjetDit& p) {
    const std::vector<std::uint8_t> trames = p.en_trames();
    msg::Decoupeur decoupeur;
    decoupeur.ajouter(trames);
    std::vector<std::uint8_t> corps;
    while (decoupeur.suivante(corps)) {
        msg::Message m;
        std::uint16_t code = 0;
        if (msg::decoder(corps, m, code) == msg::Lu::ok) r.moteur->recu(m, code);
        else echec(__FILE__, __LINE__, "un message ne se relit pas");
    }
}

using Faire = std::function<void(Regie&)>;
struct Son2 {
    std::vector<double> g, d;
};
// Deux mesures, le geste pendant deux, puis deux sans lui. Le geste est pris au quart d'une double croche, et rendu de même.
constexpr int AVANT = 2 * MESURE + 3, PENDANT = 2 * MESURE, APRES = 2 * MESURE - 3;
// « d_avance » : avant de lire (viser des pistes : le Gel tient ce qui vient de passer).
Son2 jouer(const ProjetDit& p, const Faire& prendre, const Faire& rendre, const Faire& d_avance = {}) {
    Regie r(48000, BLOC_ICI);
    ouvrir(r, p);
    if (d_avance) d_avance(r);
    r.dire(msg::Transport{1, 0});
    r.rendre(AVANT);
    if (prendre) prendre(r);
    r.rendre(PENDANT);
    if (rendre) rendre(r);
    r.rendre(APRES);
    return {std::move(r.g), std::move(r.d)};
}

// Le niveau d'un passage, en blocs ; et ce qui sépare deux sons, sous le premier.
double niveau(const Son2& s, int de, int a) {
    double e = 0;
    for (auto i = static_cast<std::size_t>(de * BLOC_ICI); i < static_cast<std::size_t>(a * BLOC_ICI); i++) e += s.g[i] * s.g[i] + s.d[i] * s.d[i];
    return en_db(std::sqrt(e / (2.0 * (a - de) * BLOC_ICI)));
}
double ecart(const Son2& a, const Son2& b, int de, int fin) {
    double e = 0;
    for (auto i = static_cast<std::size_t>(de * BLOC_ICI); i < static_cast<std::size_t>(fin * BLOC_ICI); i++) e += (a.g[i] - b.g[i]) * (a.g[i] - b.g[i]) + (a.d[i] - b.d[i]) * (a.d[i] - b.d[i]);
    return en_db(std::sqrt(e / (2.0 * (fin - de) * BLOC_ICI))) - niveau(a, de, fin);
}
// Tant de millisecondes après ce bloc, plus rien (« la » faux), ou de nouveau quelque chose.
double quand_ms(const Son2& s, int bloc, bool la) {
    constexpr std::size_t FENETRE = 48;
    std::size_t dernier = static_cast<std::size_t>(bloc * BLOC_ICI);
    for (std::size_t i = dernier; i + FENETRE < s.g.size(); i += FENETRE) {
        double e = 0;
        for (std::size_t k = i; k < i + FENETRE; k++) e = std::max({e, std::fabs(s.g[k]), std::fabs(s.d[k])});
        if (la && e > 1e-3) return static_cast<double>(i - static_cast<std::size_t>(bloc * BLOC_ICI)) / 48;
        if (!la && e > 1e-3) dernier = i + FENETRE;
        if (!la && i > dernier + 24000) break;
    }
    return static_cast<double>(dernier - static_cast<std::size_t>(bloc * BLOC_ICI)) / 48;
}

// Un geste sur les deux : ce que chacun devient.
struct Vu {
    double vivant[3], imprime[3];       // le niveau avant, pendant, après
    double pareil[3];                   // l'imprimé contre le vivant
    double bouge_vivant, bouge_imprime;     // ce que le geste y change, contre le même sans lui
};
struct Bras {
    std::uint8_t t;
    ProjetDit vivant, imprime;
    Son2 v, i;                          // sans geste
};
Bras preparer(std::uint8_t t, const std::vector<msg::Message>& plus = {}) {
    Bras b{t, un_bras(t, plus), ::imprime(t, plus), {}, {}};
    b.v = jouer(b.vivant, {}, {});
    b.i = jouer(b.imprime, {}, {});
    return b;
}
Vu voir(const Bras& b, const std::string& quoi, const Faire& prendre, const Faire& rendre, const Faire& d_avance = {}, Son2* garde_v = nullptr, Son2* garde_i = nullptr) {
    Son2 v = jouer(b.vivant, prendre, rendre, d_avance), i = jouer(b.imprime, prendre, rendre, d_avance);
    // Loin des bords du geste : une demi-mesure après.
    const int de[3] = {MESURE, AVANT + MESURE / 2, AVANT + PENDANT + MESURE}, a[3] = {AVANT, AVANT + PENDANT, AVANT + PENDANT + APRES};
    Vu x{};
    for (int k = 0; k < 3; k++) {
        x.vivant[k] = niveau(v, de[k], a[k]);
        x.imprime[k] = niveau(i, de[k], a[k]);
        x.pareil[k] = ecart(v, i, de[k], a[k]);
    }
    x.bouge_vivant = ecart(b.v, v, de[1], a[1]);
    x.bouge_imprime = ecart(b.i, i, de[1], a[1]);
    std::printf("    %-34s vivant %6.1f %6.1f %6.1f | imprimé %6.1f %6.1f %6.1f dB | écart %5.0f %5.0f %5.0f | le geste change %5.0f, %5.0f\n", quoi.c_str(), x.vivant[0], x.vivant[1], x.vivant[2],
                x.imprime[0], x.imprime[1], x.imprime[2], x.pareil[0], x.pareil[1], x.pareil[2], x.bouge_vivant, x.bouge_imprime);
    if (garde_v != nullptr) *garde_v = std::move(v);
    if (garde_i != nullptr) *garde_i = std::move(i);
    return x;
}

Faire dose(std::uint8_t g, double d) {
    return [=](Regie& r) { r.dire(msg::LiveDose{g, static_cast<float>(d)}); };
}
Faire viser(std::uint8_t g, std::uint8_t pistes) {
    return [=](Regie& r) { r.dire(msg::LiveViser{g, pistes}); };
}
void entete(std::uint8_t t) {
    std::printf("    -- %s : le niveau avant, pendant et après ; l'imprimé contre le vivant ; ce que le geste change à chacun\n", t == BASSE ? "la basse (tranche 1)" : "l'arpège (tranche 2)");
}
Faire regler(std::uint8_t t, std::uint16_t i, double v) {
    return [=](Regie& r) { r.dire(msg::Reglage{t, 0, i, v}); };
}

// Ce qui passe sur ce qui sort : le même effet, au même niveau, visé ou non.
void les_effets(std::uint8_t t) {
    const Bras b = preparer(t);
    const auto bit = static_cast<std::uint8_t>(1 << rang_de_piste(t));
    entete(t);
    const Vu nu = voir(b, "rien", {}, {});
    // Au tour qui s'est imprimé, l'un est l'autre : aux deux autres, ses oscillateurs sont ailleurs, et le niveau est le même.
    VERIFIER(nu.pareil[2] < -12 && nu.bouge_vivant <= PAREIL && nu.bouge_imprime <= PAREIL_IMPRIME);
    for (const auto& [nom, g, d] : {std::tuple{"FILTER", geste::filtre, 0.8}, {"STUTTER", geste::gel, 0.5}, {"WASH", geste::infini, 0.5}, {"ECHO", geste::echo, 0.5}, {"SPACE", geste::reverbe, 0.5}, {"CRUSH", geste::bits, 0.8}})
        for (const std::uint8_t pistes : {std::uint8_t{255}, bit}) {
            const Vu x = voir(b, std::string(nom) + (pistes == 255 ? "" : ", ce bras visé"), dose(g, d), dose(g, 0), pistes == 255 ? Faire{} : viser(g, pistes));
            VERIFIER(x.bouge_vivant > -30 && x.bouge_imprime > -30);
            VERIFIER(std::fabs(x.vivant[1] - x.imprime[1]) < 3 && std::fabs(x.vivant[2] - x.imprime[2]) < 1.5);
        }
}
// Ce que tient le séquenceur, le mixage, et ce qu'on tourne dans le son.
void le_reste(std::uint8_t t) {
    const Bras b = preparer(t);
    entete(t);
    Son2 v, i;
    const Vu casse = voir(b, "BREAK", dose(geste::break_, 0.5), dose(geste::break_, 0), {}, &v, &i);
    if (t == BASSE) {
        std::printf("      le vivant se tait en %.0f ms et revient en %.0f ; l'imprimé en %.0f et %.0f\n", quand_ms(v, AVANT, false), quand_ms(v, AVANT + PENDANT, true), quand_ms(i, AVANT, false),
                    quand_ms(i, AVANT + PENDANT, true));
        VERIFIER(casse.vivant[1] <= RIEN_DB && casse.imprime[1] <= RIEN_DB);
        VERIFIER(quand_ms(i, AVANT, false) < 140 && quand_ms(i, AVANT + PENDANT, true) < 140);
    } else {
        VERIFIER(casse.bouge_vivant <= PAREIL && casse.bouge_imprime <= PAREIL_IMPRIME);
    }
    VERIFIER(std::fabs(casse.vivant[2] - casse.imprime[2]) < 1);
    // La caisse de la batterie, qui n'est pas ce bras : elle s'entend par-dessus.
    const Vu roule = voir(b, "ROLL", dose(geste::roulement, 0.5), dose(geste::roulement, 0));
    VERIFIER(roule.bouge_imprime > -30 && std::fabs(roule.vivant[1] - roule.imprime[1]) < 1.5);
    const Vu muet = voir(b, "coupé (MIX)", regler(t, id::tranche_muet, 1), regler(t, id::tranche_muet, 0));
    VERIFIER(muet.imprime[1] <= RIEN_DB && muet.imprime[2] > -60);
    const Vu volume = voir(b, "volume, 12 dB de moins (MIX)", regler(t, id::tranche_volume, -12), regler(t, id::tranche_volume, 0));
    VERIFIER(std::fabs((volume.imprime[1] - volume.imprime[0]) - (volume.vivant[1] - volume.vivant[0])) < 0.5);
    voir(b, "envoi à la réverbe", regler(t, id::tranche_envoi_reverbe, 80), regler(t, id::tranche_envoi_reverbe, 0));
    // Ce qui est déjà dans la boucle : tourner le son n'y fait plus rien.
    const Vu son = voir(b, "un bouton de SOUND (coupure)", regler(t, id::filtre1_coupure, 200), regler(t, id::filtre1_coupure, 4000));
    VERIFIER(son.bouge_vivant > -30 && son.bouge_imprime <= PAREIL_IMPRIME);
    const Vu effet = voir(b, "un effet posé (SOUND, FX)", [t](Regie& r) { r.dire(msg::Effet{t, 0, reg::code_module::distorsion}); }, [t](Regie& r) { r.dire(msg::Effet{t, 0, 0}); });
    VERIFIER(effet.bouge_vivant > -30 && std::fabs(effet.imprime[1] - effet.imprime[0]) < 0.2);
    const Vu clavier = voir(b, "une note du clavier, par-dessus", [t](Regie& r) { r.dire(msg::Note{t, 72, 110}); }, [t](Regie& r) { r.dire(msg::Note{t, 72, 0}); });
    VERIFIER(clavier.bouge_imprime > -30);
    // Une scène, une variation, un autre tempo.
    const Vu scene = voir(b, "la scène 2, puis la 1", [](Regie& r) { r.dire(msg::Scene{1}); }, [](Regie& r) { r.dire(msg::Scene{0}); }, {}, &v, &i);
    VERIFIER(scene.bouge_vivant > -30 && scene.bouge_imprime > -30 && std::fabs(scene.vivant[1] - scene.imprime[1]) < 1.5);
    const Vu sans = voir(b, "la variation C, sans boucle", [t](Regie& r) { r.dire(msg::PisteVariation{t, 2}); }, [t](Regie& r) { r.dire(msg::PisteVariation{t, 255}); });
    // Ses notes, par ses voix : le bras vivant. (Ses oscillateurs n'ont pas tourné jusque-là : ils ne sont pas au même endroit.)
    VERIFIER(sans.imprime[1] > -60 && std::fabs(sans.vivant[1] - sans.imprime[1]) < 0.5);
    voir(b, "le tempo, 125 à 135", [](Regie& r) { r.dire(msg::Reglage{255, 0, id::morceau_tempo, 135}); }, [](Regie& r) { r.dire(msg::Reglage{255, 0, id::morceau_tempo, TEMPO}); });
}

}  // namespace

// À deux bras : Break ne tait que la tranche 1. En quatre essais, pour les passer de front.
ESSAI(embarque_imprime_effets_basse) { les_effets(BASSE); }
ESSAI(embarque_imprime_effets_arpege) { les_effets(ARPEGE); }
ESSAI(embarque_imprime_gestes_basse) { le_reste(BASSE); }
ESSAI(embarque_imprime_gestes_arpege) { le_reste(ARPEGE); }

// LOOP : une scène qui tourne sur elle-même, le téléphone fermé ou non. Et CATCH, qui prend ce bras comme les autres.
ESSAI(embarque_imprime_loop_et_catch) {
    const Bras b = {BASSE, un_bras(BASSE), imprime(BASSE), {}, {}};
    double tours[2][3], pris[2];
    for (const bool boucles : {false, true}) {
        Regie r(48000, BLOC_ICI);
        ouvrir(r, boucles ? b.imprime : b.vivant);
        r.dire(msg::LireDeroule{1, 0});
        r.dire(msg::PartieTenue{1});
        r.rendre(12 * MESURE);
        const Son2 s{r.g, r.d};
        // La scène 2 dure quatre mesures : trois fois elle-même, et jamais un trou d'une double croche à ses départs.
        for (int k = 0; k < 3; k++) tours[boucles][k] = niveau(s, 4 * k * MESURE + 2, 4 * (k + 1) * MESURE);
        VERIFIER(ecart(s, {{s.g.begin() + 4 * MESURE * BLOC_ICI, s.g.end()}, {s.d.begin() + 4 * MESURE * BLOC_ICI, s.d.end()}}, 4 * MESURE + 20, 7 * MESURE) < (boucles ? -60 : 10));
        const essais_live::Prise p = essais_live::attraper(r, 2);
        VERIFIER(p.faite());
        double e = 0;
        std::size_t n = 0;
        for (std::size_t k = 0; k < 8 && p.faite(); k++)
            for (std::uint32_t i = 0; i < p.dite.trames[k]; i++, n++) e += p.lire(k, i, 0) * p.lire(k, i, 0) + p.lire(k, i, 1) * p.lire(k, i, 1);
        const double prise = en_db(std::sqrt(e / (2.0 * static_cast<double>(std::max<std::size_t>(n, 1))))) + p.dite.gain;
        const int la = static_cast<int>(r.g.size()) / BLOC_ICI;
        const double entendu = niveau({r.g, r.d}, la - 2 * MESURE, la);
        std::printf("    %s : LOOP, trois tours %.1f %.1f %.1f dB ; CATCH prend %.1f dB, on entendait %.1f\n", boucles ? "imprimé" : "vivant ", tours[boucles][0], tours[boucles][1], tours[boucles][2], prise, entendu);
        pris[boucles] = prise - entendu;
    }
    for (int k = 0; k < 3; k++) VERIFIER(std::fabs(tours[0][k] - tours[1][k]) < 1);
    VERIFIER(std::fabs(pris[0] - pris[1]) < 0.5);       // autant de l'un que de l'autre
}
