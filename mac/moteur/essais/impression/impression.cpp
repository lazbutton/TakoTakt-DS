// TakoTakt Atelier : un bras imprimé (PRINT, S642). L'AAC du système, le lecteur de boucles, et un bras vivant contre son
// imprimé, trame à trame.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <fstream>
#include <memory>
#include <numeric>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "impression/aac.h"
#include "impression/boucle.h"
#include "impression/imprimer.h"
#include "impression/lecteur.h"
#include "lien/projet.h"
#include "outils/lecture.h"
#include "outils/rendre.h"

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::impression;

namespace {

const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

double db(double x) { return 20 * std::log10(x + 1e-15); }

// Une boucle toute prête : un son qui se reconnaît à chaque trame.
std::shared_ptr<const Boucle> une_boucle(int trames, double impulsions, double frequence = 48000, double onde = 97) {
    auto b = std::make_shared<Boucle>();
    b->trames = trames;
    b->frequence = frequence;
    b->impulsions = impulsions;
    b->gain = 1.0 / 32767;
    const int n = trames + 2 * Boucle::MARGE;
    b->son.resize(static_cast<std::size_t>(2 * n));
    for (int i = 0; i < n; i++) {
        const int j = (i - Boucle::MARGE + trames) % trames;
        const double x = 2 * M_PI * std::round(trames / onde) * j / trames;
        b->son[static_cast<std::size_t>(2 * i)] = static_cast<std::int16_t>(std::lrint(20000 * std::sin(x)));
        b->son[static_cast<std::size_t>(2 * i + 1)] = static_cast<std::int16_t>(j % 20000);
    }
    return b;
}

// Le lecteur, mené comme par le séquenceur : une place à chaque double croche.
struct Mene {
    Lecteur lecteur;
    double par_impulsion, place = 0;
    std::vector<double> g, d;
    explicit Mene(double tempo, double carte = 48000) : par_impulsion(carte * 60 / (tempo * 24)) { lecteur.preparer(carte, 4096); }
    ~Mene() { lecteur.vider(); }
    void poser(int variation, std::shared_ptr<const Boucle> b) { delete lecteur.poser(variation, b ? new BoucleTenue{std::move(b)} : nullptr); }
    void rendre(int n) {
        double x[16] = {}, y[16] = {};
        lecteur.ajouter(x, y, n);
        g.insert(g.end(), x, x + n);
        d.insert(d.end(), y, y + n);
    }
    // Ces doubles croches, en lots de toutes les tailles.
    void jouer(int croches, int variation = 0) {
        for (int c = 0; c < croches; c++, place += 6) {
            const auto fin = static_cast<std::size_t>(std::ceil((place + 6) * par_impulsion - 1e-6));
            lecteur.placer(variation, static_cast<double>(g.size()) / par_impulsion);
            for (int lot = 1; g.size() < fin; lot = lot % 16 + 1) rendre(std::min<int>(lot, static_cast<int>(fin - g.size())));
        }
    }
};

}  // namespace

ESSAI(impression_aac_aller_et_retour) {
    // Deux sinus et un souffle, trois quarts de seconde.
    std::vector<float> son(2 * 36000);
    std::uint32_t h = 1;
    for (std::size_t i = 0; i < son.size() / 2; i++) {
        h = h * 1664525 + 1013904223;
        const double t = static_cast<double>(i) / 48000;
        son[2 * i] = static_cast<float>(0.5 * std::sin(2 * M_PI * 220 * t) + 0.02 * (static_cast<double>(h >> 16) / 32768 - 1));
        son[2 * i + 1] = static_cast<float>(0.4 * std::sin(2 * M_PI * 331 * t));
    }
    const std::vector<std::uint8_t> o = coder_aac(son, 48000);
    VERIFIER(!o.empty() && o.size() < son.size() * 2 / 5);
    const Decode r = decoder_aac(o, 1 << 20);
    VERIFIER(r.frequence == 48000 && r.son.size() >= son.size() + 2 * AMORCE);
    // L'amorce est bien celle qu'on dit : à une trame près, l'erreur remonte.
    const auto erreur = [&](int decale) {
        double e = 0, s = 0;
        for (std::size_t i = 4000; i < 30000; i++)
            for (std::size_t c = 0; c < 2; c++) {
                const double x = son[2 * i + c], y = r.son[2 * (i + static_cast<std::size_t>(AMORCE + decale)) + c];
                e += (x - y) * (x - y);
                s += x * x;
            }
        return 10 * std::log10(e / s);
    };
    VERIFIER(erreur(0) < -30);
    VERIFIER(erreur(-1) > erreur(0) + 3 && erreur(1) > erreur(0) + 3);

    // Ce qui n'en est pas : refusé, sans jamais lire dehors.
    VERIFIER(decoder_aac({}, 1 << 20).son.empty());
    VERIFIER(decoder_aac(o, 1000).son.empty());
    for (std::size_t n : {1u, 6u, 7u, 100u}) VERIFIER(decoder_aac(std::span(o).first(n), 1 << 20).son.empty());
    VERIFIER(decoder_aac(std::span(o).subspan(1), 1 << 20).son.empty());
    for (std::uint32_t k = 0; k < 200; k++) {
        std::vector<std::uint8_t> abime = o;
        for (int x = 0; x < 3; x++) {
            h = h * 1664525 + 1013904223;
            abime[(h >> 8) % abime.size()] = static_cast<std::uint8_t>(h);
        }
        const Decode d = decoder_aac(abime, 1 << 20);
        VERIFIER(std::all_of(d.son.begin(), d.son.end(), [](float v) { return std::isfinite(v); }));
    }
}

ESSAI(impression_boucle_refusee) {
    std::vector<float> son(2 * 30000, 0.1f);
    const std::vector<std::uint8_t> o = coder_aac(son, 48000);
    VERIFIER(boucle_de(o, 96, 20000, AMORCE, 0) != nullptr);
    VERIFIER(boucle_de(o, 0, 20000, AMORCE, 0) == nullptr);
    VERIFIER(boucle_de(o, 96, 40000, AMORCE, 0) == nullptr);
    VERIFIER(boucle_de(o, 96, 4'000'000'000u, AMORCE, 0) == nullptr);
    VERIFIER(boucle_de(o, 96, 20000, 4'000'000'000u, 0) == nullptr);
    VERIFIER(boucle_de(o, 96, 20000, AMORCE, std::nan("")) == nullptr && boucle_de(o, 96, 20000, AMORCE, 1e9) == nullptr);
}

ESSAI(impression_lecteur_a_son_tempo) {
    // 120, puis un tempo où la boucle n'a pas un nombre entier de trames : d'un bout à l'autre, aucune couture.
    for (const double tempo : {120.0, 133.7}) {
        const double exacte = 96 * 48000 * 60 / (tempo * 24);
        const auto b = une_boucle(static_cast<int>(std::lrint(exacte)), 96);
        Mene m(tempo);
        m.poser(0, b);
        m.jouer(16 * 9);
        // Passé son entrée, elle est telle quelle, à une trame près de là où est le morceau.
        int sauts = 0, avant = -1, ailleurs = 0;
        for (std::size_t i = 240; i < m.g.size(); i++) {
            const int la = static_cast<int>(std::lrint(m.d[i] * 32767)), attendu = static_cast<int>(static_cast<double>(i) - std::floor(static_cast<double>(i) / exacte) * exacte) % 20000;
            const int ecart = std::abs(la - attendu);
            ailleurs += std::min(ecart, 20000 - ecart) > 3;
            sauts += avant >= 0 && la != (avant + 1) % 20000 && la != 0;
            avant = la;
        }
        // (Autour du bout de la boucle, et quand un recalage d'une ou deux trames mêle les deux côtés de la dent de scie.)
        VERIFIER(ailleurs < 9 * 4 + 240);
        if (tempo == 120.0) VERIFIER(sauts <= 9 && ailleurs == 0);
        // Ni clic ni trou : le sinus reste un sinus.
        double pente = 0;
        for (std::size_t i = 300; i < m.g.size(); i++) pente = std::max(pente, std::fabs(m.g[i] - m.g[i - 1]));
        VERIFIER(pente < 1.02 * 20000.0 / 32767 * 2 * M_PI / 96);
    }
}

ESSAI(impression_lecteur_se_place) {
    const auto b = une_boucle(96000, 96), c = une_boucle(96000, 96, 48000, 41);
    // Parti au milieu : elle y est tout de suite, en 5 ms.
    Mene m(120);
    m.poser(0, b);
    m.poser(1, c);
    m.lecteur.placer(0, 48 + 960);
    for (int i = 0; i < 40; i++) m.rendre(16);
    VERIFIER_PROCHE(m.d[400] * 32767, 48400 % 20000, 1.01);
    VERIFIER(std::fabs(m.d[0]) < 1e-9);
    // Une variation sans boucle : elle s'éteint ; plus de nouvelles : aussi.
    for (const int v : {2, 0}) {
        Mene x(120);
        x.poser(0, b);
        x.jouer(4);
        if (v == 2) x.jouer(1, 2);
        else for (int i = 0; i < 100; i++) x.rendre(16);
        VERIFIER(std::fabs(x.g.back()) < 1e-12 && x.lecteur.au_repos());
    }
    // D'une variation à l'autre, d'une boucle à celle qui la remplace, ou à plus rien, en jouant : sans claquer.
    Mene y(120);
    y.poser(0, b);
    y.poser(1, c);
    y.jouer(3);
    y.jouer(3, 1);
    y.poser(1, une_boucle(96000, 96, 48000, 60));
    y.jouer(3, 1);
    y.poser(1, nullptr);
    y.jouer(2, 1);
    double pente = 0;
    for (std::size_t i = 1; i < y.g.size(); i++) pente = std::max(pente, std::fabs(y.g[i] - y.g[i - 1]));
    VERIFIER(pente < 0.62 * (2 * M_PI / 41 + 1.5 / 240 * 2));
    VERIFIER(y.lecteur.au_repos());
    // L'instrument de sa piste retarde : elle l'attend.
    Mene z(120);
    z.poser(0, b);
    z.lecteur.attendre(100);
    z.jouer(1);
    VERIFIER_PROCHE(z.d[1100] * 32767, 1000, 1.01);
}

ESSAI(impression_lecteur_a_un_autre_tempo) {
    // Chaque double croche part à l'heure du morceau, à la hauteur de la boucle ; plus lent, elle se tait en attendant.
    for (const double tempo : {100.0, 150.0}) {
        const auto b = une_boucle(96000, 96);       // imprimée à 120 : une double croche y fait 6 000 trames
        Mene m(tempo);
        m.poser(0, b);
        m.jouer(16);
        const double croche = 6 * m.par_impulsion;
        for (int k = 1; k < 16; k++) {
            const auto i = static_cast<std::size_t>(std::ceil(k * croche)) + 400;
            VERIFIER_PROCHE(m.d[i] * 32767, (k * 6000 + 400) % 20000, 2.01);
            if (tempo < 120) VERIFIER(std::fabs(m.d[static_cast<std::size_t>((k + 1) * croche) - 20]) < 1e-9);
        }
    }
    // Une carte à 44 100 : la hauteur, elle, ne bouge pas.
    Mene m(120, 44100);
    m.poser(0, une_boucle(96000, 96, 48000, 100));
    m.jouer(32);
    int passages = 0;
    for (std::size_t i = 4410; i < 4410 + 44100; i++) passages += m.g[i - 1] < 0 && m.g[i] >= 0;
    VERIFIER_PROCHE(passages, 480, 1);
}

namespace {

// La démo de la DS, toute du côté de l'Atelier ; « plus » la complète.
std::vector<std::uint8_t> projet(const std::vector<msg::Message>& plus, double tempo = 125) {
    lien::ProjetDit d = lien::ProjetDit::depuis_ds(octets_de(DEMO));
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) d.noter(msg::Reglage{t, 0, reg::id::piste_cote, 1});
    // Deux accords d'une mesure : la boucle est courte, l'essai aussi.
    d.noter(msg::Reglage{reg::tranche::morceau, 0, reg::id::morceau_nb_accords, 2});
    d.noter(msg::Reglage{reg::tranche::morceau, 0, reg::id::morceau_tempo, tempo});
    for (std::uint16_t a = 0; a < 2; a++) d.noter(msg::Reglage{reg::tranche::morceau, a, reg::id::accord_duree, 4});
    for (const msg::Message& m : plus) d.noter(m);
    return d.en_trames();
}
Wav piste(const std::vector<std::uint8_t>& trames, int tranche, int mesures) {
    Dossier d;
    outils::Rendu quoi;
    quoi.pistes = true;
    quoi.format = outils::FormatWav::flottant32;
    quoi.mesures = mesures;
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(trames, d / "pistes", quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
    return lire_wav(d / "pistes/" + std::to_string(tranche + 1) + " " + outils::nom_de_tranche(tranche) + ".wav");
}

}  // namespace

// Le même bras, vivant puis imprimé : au tour qui s'est imprimé, l'un est l'autre, à l'erreur de l'AAC près et à la trame près.
ESSAI(impression_vivant_et_imprime) {
    using namespace reg::id;
    const std::vector<msg::Message> effets = {msg::Effet{2, 0, reg::code_module::echo}, msg::Reglage{2, 0, echo_melange, 30}};
    for (const std::uint8_t t : {std::uint8_t{1}, std::uint8_t{2}}) {
        // À 125, une boucle a un nombre entier de trames ; à 127, non : elle s'écarte d'une trame ou deux, au plus.
        const bool juste = t == 2;
        const double sien = juste ? 125 : 127;
        const std::vector<std::uint8_t> vivant = projet(juste ? effets : std::vector<msg::Message>{}, sien);
        lien::ProjetLu lu;
        Atelier a(OptionsAtelier{48000, 0, 1, true, true});
        VERIFIER(lien::relire(vivant, a, lu));
        long accords = 0;
        for (std::size_t i = 0; i < lu.morceau->nb_accords[0]; i++) accords += lu.morceau->accords[i].duree * sequence::IMPULSIONS_NOIRE;
        const sequence::Motif& mo = lu.morceau->motifs[t];
        const auto impulsions = static_cast<std::uint32_t>(std::lcm(accords, static_cast<long>(mo.longueur) * sequence::DIVISIONS[mo.division]));
        std::vector<msg::PisteImprimee> faites;
        std::string pourquoi;
        VERIFIER(imprimer(vivant, {t, impulsions, {mo.depart}}, faites, pourquoi));
        VERIFIER_TEXTE(pourquoi, "");
        VERIFIER(faites.size() == 1);
        if (faites.size() != 1) return;
        const std::size_t n = faites[0].trames;
        const double tempo = lu.morceau->tempo, exacte = impulsions * 48000.0 * 60 / (tempo * 24);
        const auto tour = static_cast<std::size_t>(std::max(1.0, std::ceil(6 * 48000 / exacte)));
        const int mesures = static_cast<int>(std::ceil(static_cast<double>(tour + 2) * impulsions / 96.0));
        // Imprimé : ses effets sont dans la boucle, il n'en a plus ; son plugin non plus.
        std::vector<msg::Message> plus = {faites[0], msg::Reglage{t, 0, piste_imprime, 1}};
        const Wav v = piste(vivant, t, mesures), i = piste(projet(plus, sien), t, mesures);
        const auto debut = static_cast<std::size_t>(std::ceil(static_cast<double>(tour) * exacte - 1e-6));
        const auto ecart = [&](int decale) {
            double e = 0, s = 0;
            for (std::size_t k = 480; k < n - 480; k++) {
                const std::size_t x = debut + k;
                const double dg = v.gauche[x] - i.gauche[static_cast<std::size_t>(static_cast<std::ptrdiff_t>(x) + decale)];
                const double dd = v.droite[x] - i.droite[static_cast<std::size_t>(static_cast<std::ptrdiff_t>(x) + decale)];
                e += dg * dg + dd * dd;
                s += v.gauche[x] * v.gauche[x] + v.droite[x] * v.droite[x];
            }
            return 10 * std::log10(e / s);
        };
        std::printf("    piste %d : %zu trames, %zu Ko, écart %.1f dB (une trame à côté : %.1f, %.1f)\n", t, n, faites[0].octets.octets.size() / 1000, ecart(0), ecart(-1), ecart(1));
        VERIFIER((juste ? ecart(0) : std::min({ecart(-2), ecart(-1), ecart(0), ecart(1), ecart(2)})) < -20);
        if (juste) VERIFIER(ecart(0) < ecart(-1) && ecart(0) < ecart(1));
        // Les deux autres tours sont le même, à un dernier chiffre près : rien ne dérive, rien ne se recale.
        double pire = 0;
        for (std::size_t k = 480; k < n - 480; k++) pire = std::max(pire, std::fabs(i.gauche[debut + k] - i.gauche[debut + n + k]));
        std::printf("      d'un tour à l'autre : %.1f dB\n", db(pire));
        if (juste) VERIFIER(db(pire) < -90);
        // À la couture, pas de saut que le son ne fasse ailleurs.
        double la = 0, ailleurs = 0;
        for (std::size_t k = 1; k < n; k++) {
            const double s = std::fabs(i.gauche[debut + k] - i.gauche[debut + k - 1]);
            (k < 240 ? la : ailleurs) = std::max(k < 240 ? la : ailleurs, s);
        }
        VERIFIER(la <= 1.5 * ailleurs);
    }
}

// Une variation qui n'a pas de boucle joue ses notes, par ses voix et ses effets : au bit près le bras vivant. Et ces effets, là
// pour elle, ne touchent pas une boucle, où ils sont déjà.
ESSAI(impression_une_variation_sans_boucle_joue_ses_notes) {
    using namespace reg::id;
    constexpr std::uint8_t T = 2;
    const auto avec = [](std::vector<msg::Message> l, const std::vector<msg::Message>& encore) {
        l.insert(l.end(), encore.begin(), encore.end());
        return l;
    };
    // Un écho qui dure, et un limiteur, qui retarde tout ce qu'il laisse passer. Une phrase à elle en B.
    std::vector<msg::Message> effets = {msg::Effet{T, 0, reg::code_module::echo}, msg::Reglage{T, 0, echo_melange, 60}, msg::Effet{T, 1, reg::code_module::limiteur}, msg::Reglage{T, 0, motif_longueur, 16}}, bras = {effets.back()};
    for (std::uint16_t i = 16; i < 32; i++) {
        const msg::Reglage un{T, i, pas_actif, i % 5 == 0 ? 1.0 : 0.0};
        effets.push_back(un);
        bras.push_back(un);
    }
    std::vector<msg::PisteImprimee> faites;
    std::string pourquoi;
    VERIFIER(imprimer(projet(effets), {T, 192, {0}}, faites, pourquoi));
    VERIFIER_TEXTE(pourquoi, "");
    VERIFIER(faites.size() == 1);
    if (faites.size() != 1) return;
    const std::vector<msg::Message> imprime = {faites[0], msg::Reglage{T, 0, piste_imprime, 1}};
    const auto pire = [](const Wav& x, const Wav& y, std::size_t decale = 0) {
        double e = 0;
        for (std::size_t k = 0; k + decale < std::min(x.gauche.size(), y.gauche.size()); k++) e = std::max({e, std::fabs(x.gauche[k + decale] - y.gauche[k]), std::fabs(x.droite[k + decale] - y.droite[k])});
        return db(e);
    };
    const auto crete = [](const Wav& x) { return db(std::fabs(*std::max_element(x.gauche.begin(), x.gauche.end(), [](double u, double v) { return std::fabs(u) < std::fabs(v); }))); };

    const msg::Message en_b = msg::Reglage{T, 0, motif_depart, 1};
    const Wav vivant = piste(projet(avec(effets, {en_b})), T, 4), sans = piste(projet(avec(avec(effets, {en_b}), imprime)), T, 4);
    std::printf("    en B, sans boucle : %.0f dB du vivant (crête %.1f dB)\n", pire(vivant, sans), crete(vivant));
    VERIFIER(crete(vivant) > -40);
    VERIFIER(pire(vivant, sans) < -200);

    const Wav nue = piste(projet(avec(bras, imprime)), T, 4), entouree = piste(projet(avec(effets, imprime)), T, 4);
    std::printf("    en A, sa boucle avec ses effets autour ou non : %.0f dB (crête %.1f dB)\n", pire(nue, entouree), crete(nue));
    VERIFIER(crete(nue) > -40);
    VERIFIER(pire(nue, entouree) < -200);

    // La boucle de B arrivée, elle la joue ; ôtée, ses notes reviennent.
    msg::PisteImprimee b = faites[0];
    b.variation = 1;
    VERIFIER(pire(piste(projet(avec(avec(bras, {en_b, b}), imprime)), T, 4), nue) < -200);
    // Et celle de P, la dernière (S831), de même.
    msg::PisteImprimee der = faites[0];
    der.variation = 15;
    VERIFIER(pire(piste(projet(avec(avec(bras, {msg::Reglage{T, 0, motif_depart, 15}, der}), imprime)), T, 4), nue) < -200);
    msg::PisteImprimee rien;
    rien.tranche = T;
    rien.variation = 1;
    VERIFIER(pire(vivant, piste(projet(avec(avec(effets, {en_b, b}), avec(imprime, {rien}))), T, 4)) < -200);
}

// Une impression qui ne peut pas se faire le dit, et ne rend rien.
ESSAI(impression_refus) {
    std::vector<msg::PisteImprimee> faites;
    std::string pourquoi;
    const std::vector<std::uint8_t> p = projet({});
    VERIFIER(!imprimer(p, {1, 1 << 20, {0}}, faites, pourquoi) && faites.empty() && !pourquoi.empty());
    VERIFIER(!imprimer(p, {reg::tranche::batterie, 384, {0}}, faites, pourquoi) && faites.empty());
    VERIFIER(!imprimer(p, {1, 384, {0, 1}}, faites, pourquoi, [](double x) { return x < 0.3; }) && faites.empty());
    // Une variation vide n'a pas de boucle, et ce n'est pas un échec.
    pourquoi.clear();
    VERIFIER(imprimer(p, {1, 384, {3}}, faites, pourquoi) && faites.empty() && pourquoi.empty());
}
