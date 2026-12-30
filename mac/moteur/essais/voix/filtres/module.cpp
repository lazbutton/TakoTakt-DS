// TakoTakt Atelier : le module des filtres dans son ensemble. Le routage, le mélange, un filtre qu'on
// éteint, la note liée, les lots, les deux côtés, ce qui déplace la coupure, et le module dans une voix.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <numbers>
#include <string>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/outils.h"
#include "voix/filtres/lois.h"
#include "voix/filtres/paillasse.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais_filtres;
namespace f = atelier::voix::filtres;

namespace {

constexpr std::size_t N = 1u << 15;

Signal son(double haute, std::uint64_t graine = 1) { return somme(scie(196, 0.4, haute, N, 20000), bruit(0.1, N, graine)); }

// Les deux filtres réglés pour l'essai : un Bas 24 résonant, un Haut.
void regler_un(Paillasse& p) {
    p.regler("filtre1.type", f::BAS24);
    p.regler("filtre1.coupure", 1800);
    p.regler("filtre1.reso", 60);
    p.regler("filtre1.saturation", 20);
}
void regler_deux(Paillasse& p) {
    p.regler("filtre2.actif", 1);
    p.regler("filtre2.type", f::HAUT);
    p.regler("filtre2.coupure", 400);
    p.regler("filtre2.reso", 30);
}

Signal retarde(const Signal& s, std::size_t n) {
    Signal r(s.size(), 0.0);
    for (std::size_t i = n; i < s.size(); i++) r[i] = s[i - n];
    return r;
}

bool fini(const Signal& s) {
    for (double x : s)
        if (!std::isfinite(x)) return false;
    return true;
}

}  // namespace

ESSAI(filtres_eteints_ils_ne_font_que_retarder) {
    // Chaque filtre a un échantillon de retard, allumé ou non. Éteints tous les deux : le son reçu, deux
    // échantillons plus tard en série, un seul en parallèle, au bit près.
    Paillasse p;
    p.regler("filtre1.actif", 0);
    const Signal entree = son(p.haute());
    VERIFIER(nul_db(retarde(entree, 2), p.passer(entree)) == SILENCE_DB);
    p.regler("filtres.routage", 1);
    p.note(60);
    VERIFIER(nul_db(retarde(entree, 1), p.passer(entree)) == SILENCE_DB);
}

ESSAI(filtres_en_serie_et_en_parallele) {
    Paillasse un, deux, serie, parallele;
    regler_un(un);
    deux.regler("filtre1.actif", 0);
    deux.regler("filtres.routage", 1);      // en parallèle : un seul échantillon de retard pour chacun
    un.regler("filtres.routage", 1);
    regler_deux(deux);
    regler_un(serie);
    regler_deux(serie);
    regler_un(parallele);
    regler_deux(parallele);
    parallele.regler("filtres.routage", 1);
    const Signal entree = son(un.haute());
    const Signal a = un.passer(entree), b = deux.passer(entree);
    // En série : le second filtre reçoit ce que rend le premier.
    Paillasse seul;
    seul.regler("filtre1.actif", 0);
    seul.regler("filtres.routage", 1);      // un seul échantillon de retard, celui du filtre 2
    regler_deux(seul);
    VERIFIER(nul_db(seul.passer(a), serie.passer(entree)) == SILENCE_DB);
    // En parallèle : les deux reçoivent l'entrée, et leurs sorties s'ajoutent.
    VERIFIER(nul_db(somme(a, b), parallele.passer(entree)) < -280);
}

ESSAI(filtres_le_melange) {
    // En série, le mélange dose le son filtré contre le son reçu (qui prend l'échantillon de retard du filtre).
    Paillasse plein, moitie;
    regler_un(plein);
    regler_un(moitie);
    moitie.regler("filtre1.melange", 40);
    const Signal entree = son(plein.haute());
    // Deux échantillons de retard en tout : celui du filtre 1, et celui de la place du filtre 2, éteint.
    const Signal filtre = plein.passer(entree), direct = retarde(entree, 2);
    Signal attendu(N);
    for (std::size_t i = 0; i < N; i++) attendu[i] = direct[i] + 0.4 * (filtre[i] - direct[i]);
    VERIFIER(nul_db(attendu, moitie.passer(entree)) < -280);
    // En parallèle, c'est le niveau de chaque filtre dans la somme.
    Paillasse p;
    regler_un(p);
    p.regler("filtre1.melange", 40);
    p.regler("filtres.routage", 1);
    Signal bas = filtre;
    for (double& x : bas) x *= 0.4;
    VERIFIER(nul_db(bas, retarde(p.passer(entree), 1)) < -280);      // un seul échantillon de retard en parallèle
}

ESSAI(filtres_la_note_liee_garde_la_memoire) {
    // Un filtre très résonant qu'on excite un instant sonne longtemps. Une note liée (ou reprise) ne
    // l'arrête pas ; une note neuve vide sa mémoire.
    for (int cas = 0; cas < 3; cas++) {
        Paillasse p, temoin;
        for (Paillasse* q : {&p, &temoin}) {
            q->regler("filtre1.coupure", 700);
            q->regler("filtre1.reso", 94);
        }
        const Signal tout = son(p.haute());
        const Signal coup(tout.begin(), tout.begin() + 4096);
        p.passer(coup);
        temoin.passer(coup);
        p.note(64, 100, cas == 0, cas == 1);
        const Signal suite = p.silence(8192), attendu = temoin.silence(8192);
        if (cas < 2) VERIFIER(niveaux(suite).crete_db > -40 && nul_db(attendu, suite) == SILENCE_DB);
        else VERIFIER(niveaux(suite).crete_db == SILENCE_DB);
    }
}

ESSAI(filtres_le_decoupage_en_lots_ne_change_rien) {
    // Des lots de 16 trames, d'une seule, ou de tailles au hasard : le même son, au bit près, pendant que
    // la coupure, la résonance et l'enveloppe bougent. Pour chaque type.
    for (int type = 0; type < f::NB_TYPES; type++) {
        std::uint64_t reference = 0;
        for (int lot : {16, 1, 7, 0}) {
            Paillasse p;
            p.lots(lot);
            p.regler("filtre1.type", type);
            p.regler("filtre1.env", 24);
            p.regler("filtre1.saturation", 35);
            p.mener("filtre1.coupure", [](double t) { return 300 * std::exp2(3 * std::sin(40 * t)); });
            p.mener("filtre1.reso", [](double t) { return 50 + 45 * std::sin(13 * t); });
            p.mener("filtre1.voyelle", [](double t) { return 50 + 50 * std::sin(9 * t); });
            p.mener_enveloppe([](double t) { return std::exp(-8 * t); });
            p.note(55);
            Son s;
            s.g = s.d = p.passer(son(p.haute()));
            VERIFIER(fini(s.g));
            if (lot == 16) reference = empreinte(s);
            else VERIFIER(empreinte(s) == reference);
        }
    }
}

ESSAI(filtres_les_deux_cotes) {
    // Tant que la gauche et la droite reçoivent le même son, un seul côté se calcule. Dès qu'elles
    // diffèrent, chacune a son filtre : son rendu est celui du même son passé seul, au bit près.
    for (int type = 0; type < f::NB_TYPES; type++) {
        Paillasse stereo, gauche, droite;
        for (Paillasse* p : {&stereo, &gauche, &droite}) {
            p->regler("filtre1.type", type);
            p->regler("filtre1.coupure", 900);
            p->regler("filtre1.reso", 70);
            p->regler("filtre1.saturation", 60);
            regler_deux(*p);
        }
        const Signal a = son(stereo.haute(), 1);
        Signal b = a;
        const Signal autre = son(stereo.haute(), 2);
        // La droite suit la gauche pendant la première moitié, puis s'en écarte.
        for (std::size_t i = N / 2; i < N; i++) b[i] = autre[i];
        const Son s = stereo.passer(a, b);
        VERIFIER(nul_db(gauche.passer(a), s.g) == SILENCE_DB);
        VERIFIER(nul_db(droite.passer(b), s.d) == SILENCE_DB);
    }
}

ESSAI(filtres_ce_qui_deplace_la_coupure) {
    // L'enveloppe, le clavier et la vélocité déplacent la coupure de ce que dit lois.h : un filtre qui
    // chante le fait entendre. La coupure à 300 Hz ; l'enveloppe à 0,5 pour 24 demi-tons, la note E4
    // (76) suivie à 50 %, la vélocité 127 à 60 %.
    struct Cas {
        double env, enveloppe, suivi, velocite;
        int note, frappe;
    };
    for (const Cas& c : {Cas{24, 0.5, 0, 0, 60, 100}, Cas{0, 0, 50, 0, 76, 100}, Cas{0, 0, 0, 60, 60, 127}, Cas{-12, 1, 100, 100, 48, 20}}) {
        Paillasse p;
        p.regler("filtre1.type", f::BAS12);
        p.regler("filtre1.coupure", 300);
        p.regler("filtre1.reso", 100);
        p.regler("filtre1.env", c.env);
        p.regler("filtre1.suivi", c.suivi);
        p.regler("filtre1.velocite", c.velocite);
        p.enveloppe(c.enveloppe);
        p.note(c.note, c.frappe);
        p.silence(static_cast<std::size_t>(2.5 * p.haute()));
        const Signal s = p.descendre(p.silence(static_cast<std::size_t>(1.1 * p.haute()))).depuis(0.05).g;
        const double attendu = 300 * std::exp2(f::decalage_dt(c.env, c.enveloppe, c.suivi, c.note, c.velocite, c.frappe / 127.0) / 12);
        VERIFIER(std::fabs(cents(hauteur_hz(s, 48000, attendu), attendu)) < 2);
    }
    // À 100 % de vélocité : de −23,4 à +23,4 demi-tons, autour de la vélocité 64.
    VERIFIER_PROCHE(f::decalage_dt(0, 0, 0, 60, 100, 1.0), 127 * 63 * 0.75 / 256, 1e-9);
    VERIFIER_PROCHE(f::decalage_dt(0, 0, 0, 60, 100, 64 / 127.0), 0, 1e-9);
}

ESSAI(filtres_allumer_et_eteindre_en_jouant_ne_claque_pas) {
    // Un filtre éteint pendant une note sort en 5 ms : le son rejoint le son reçu sans marche, puis lui
    // est égal. Un sinus grave, un Haut qui le retire presque entièrement : l'éteindre le fait revenir.
    Paillasse p;
    p.regler("filtre1.type", f::HAUT);
    p.regler("filtre1.coupure", 3000);
    p.mener("filtre1.actif", [](double t) { return t < 0.05 ? 1.0 : 0.0; });
    const auto n = static_cast<std::size_t>(0.1 * p.haute());
    const Signal entree = sinus(100, 0.8, p.haute(), n);
    const Signal s = p.passer(entree);
    // Le plus grand saut : la pente du sinus plus celle d'un fondu de 5 ms, pas davantage (à 1 dB près).
    const double pente = 0.8 * 2 * std::numbers::pi * 100 / p.haute() + 0.8 / (0.005 * p.haute());
    VERIFIER(saut_db(s) < en_db(pente) + 1);
    const auto apres = static_cast<std::ptrdiff_t>(0.06 * p.haute());
    const Signal direct = retarde(entree, 2);
    VERIFIER(nul_db(Signal(direct.begin() + apres, direct.end()), Signal(s.begin() + apres, s.end())) == SILENCE_DB);
}

ESSAI(filtres_tout_regler_n_importe_comment) {
    // Chaque réglage jeté d'un bout à l'autre de sa course toutes les quelques millisecondes, le type
    // compris, pendant qu'un son fort passe : jamais un nombre impossible, jamais un emballement.
    Paillasse p;
    p.lots(0);
    p.regler("filtre2.actif", 1);
    Hasard h(7);
    double crete = 0;
    for (int tour = 0; tour < 400; tour++) {
        for (const char* filtre : {"filtre1", "filtre2"}) {
            const std::string nom = filtre;
            p.regler(nom + ".type", static_cast<int>(h.unite() * static_cast<int>(f::NB_TYPES)));
            p.regler(nom + ".coupure", 20 * std::pow(1000.0, h.unite()));
            p.regler(nom + ".reso", 100 * h.unite());
            p.regler(nom + ".env", 72 * h.signe());
            p.regler(nom + ".suivi", 100 * h.unite());
            p.regler(nom + ".velocite", 100 * h.unite());
            p.regler(nom + ".saturation", h.unite() < 0.5 ? 0 : 100 * h.unite());
            p.regler(nom + ".voyelle", 100 * h.unite());
            p.regler(nom + ".bouche", 100 * h.unite());
            p.regler(nom + ".melange", 100 * h.unite());
            p.regler(nom + ".actif", h.unite() < 0.85 ? 1 : 0);
        }
        p.regler("filtres.routage", h.unite() < 0.5 ? 0 : 1);
        p.enveloppe(h.unite());
        if (h.unite() < 0.2) p.note(24 + static_cast<int>(h.unite() * 84), 1 + static_cast<int>(h.unite() * 126), h.unite() < 0.3);
        const Signal s = p.passer(somme(scie(98, 1.0, p.haute(), 2048, 60000), bruit(0.5, 2048, static_cast<std::uint64_t>(tour) + 1)));
        VERIFIER(fini(s));
        crete = std::max(crete, niveaux(s).crete_db);
    }
    VERIFIER(crete < 30);
}

ESSAI(filtres_dans_une_voix) {
    // Le module dans le moteur entier, quel que soit l'oscillateur que la voix emploie : fermer le filtre
    // assourdit la note, et rien d'impossible n'en sort.
    Etabli e;
    e.regler(0, "filtre1.type", f::BAS24);
    e.regler(0, "filtre1.coupure", 20000);
    e.note(0, 84, 110);
    const Son ouvert = e.rendre(0.5).depuis(0.2);
    e.neuf();
    e.regler(0, "filtre1.type", f::BAS24);
    e.regler(0, "filtre1.coupure", 60);
    e.note(0, 84, 110);
    const Son ferme = e.rendre(0.5).depuis(0.2);
    VERIFIER(fini(ouvert.g) && fini(ferme.g));
    VERIFIER(niveaux(ouvert.g).rms_db > -60);
    VERIFIER(niveaux(ferme.g).rms_db < niveaux(ouvert.g).rms_db - 40);
    VERIFIER(denormaux(ferme.g) == 0);
    // Un filtre qui chante se joue au clavier, à travers toute la voix : les deux filtres éteints puis
    // rallumés ne changent rien à sa justesse.
    e.neuf();
    e.regler(0, "filtre1.reso", 100);
    e.regler(0, "filtre1.coupure", 440 * std::exp2(-9 / 12.0));
    e.regler(0, "filtre1.suivi", 100);
    e.regler(0, "filtre1.type", f::BANDE);
    e.note(0, 93, 100);     // A5 : 1760 Hz
    const Son chante = e.rendre(3.0).depuis(2.0);
    VERIFIER(spectre(chante.g, 48000).pic(1700, 1820) > -60);
    VERIFIER(std::fabs(cents(hauteur_hz(chante.g, 48000, 1760), 1760)) < 2);
}
