// TakoTakt Atelier : ce que partagent les essais du séquenceur. Le même morceau joué par
// source/coeur/sequenceur.c et par le séquenceur Atelier, et de quoi comparer ce qu'ils ont joué.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <map>
#include <memory>
#include <string>
#include <utility>
#include <vector>

extern "C" {
#include <sequenceur.h>
#include "projet.h"
#include "synthe.h"
}

#include "ds/console.h"
#include "essai.h"
#include "sequence/depuis_ds.h"
#include "sequence/sequenceur.h"

namespace atelier::essais {

namespace seq = atelier::sequence;
using Fait = atelier::Sorte;    // essai.h a sa propre Sorte

// Ce que mesure un essai se dit au banc (make -C mac banc), qui relance l'essai ; l'essai, lui, se tait.
inline bool au_banc = false;
#define SEQUENCE_AU_BANC(essai)      \
    BANC(essai##_mesures) {          \
        au_banc = true;              \
        cas_##essai();               \
        au_banc = false;             \
    }

// Une note qui part ou finit, ou une frappe. « t » : en trames de la DS depuis le départ.
struct Joue {
    double t = 0;
    bool debut = true;
    int piste = 0;
    int note = 0;           // batterie : le fût
    double velocite = 0;
};

// Ce qu'on demande pendant la lecture, au début d'un bloc de la DS.
struct Ordre {
    enum Quoi { scene, couper, basculer, seule } quoi = scene;
    long bloc = 0;
    int cible = 0;          // une scène, une cible, ou −1 : plus d'écoute seule
};

struct Partie {
    long blocs = 0;                 // la durée ; puis l'arrêt
    std::vector<Ordre> ordres;      // par bloc croissant
};

// Une suite de nombres au hasard, la même sur toute machine.
struct Suite {
    std::uint32_t etat;
    explicit Suite(std::uint32_t graine) : etat(graine * 2654435761u + 1) {}
    int entre(int bas, int haut) { return bas + static_cast<int>((hasard_suivant(&etat) >> 8) % static_cast<std::uint32_t>(haut - bas + 1)); }
    bool une_sur(int n) { return entre(1, n) == 1; }
};

// Un projet au hasard, qui passe par projet_valider : des valeurs de musique, et parfois n'importe quoi.
inline projet_t projet_au_hasard(std::uint32_t graine) {
    Suite s(graine);
    projet_t p;
    projet_vide(&p);
    p.tempo = static_cast<std::uint16_t>(s.une_sur(10) ? s.entre(0, 65535) : s.entre(40, 240));
    p.swing = static_cast<std::uint8_t>(s.une_sur(3) ? 50 : s.entre(48, 77));
    p.nb_accords = static_cast<std::uint8_t>(s.une_sur(4) ? s.entre(1, 16) : s.entre(1, 5));
    for (accord_t& a : p.accords)
        a = {static_cast<std::uint8_t>(s.entre(0, 11)), static_cast<std::uint8_t>(s.entre(0, NB_QUALITES - 1)),
             static_cast<std::uint8_t>(s.entre(0, 3)), static_cast<std::uint8_t>(s.entre(0, 3)),
             static_cast<std::int8_t>(s.une_sur(4) ? s.entre(-2, 8) : s.entre(2, 4)),
             static_cast<std::uint8_t>(s.une_sur(2) ? 4 : s.entre(1, 16))};
    auto rangee = [&s](pas_t* pas, bool de_basse) {
        const int densite = s.entre(1, 5), chances = s.entre(0, 3), longues = s.entre(1, 6);
        for (int i = 0; i < PAS_MAX; i++)
            pas[i] = {static_cast<std::uint8_t>(s.entre(1, 5) <= densite),
                      static_cast<std::uint8_t>(de_basse ? s.entre(0, NB_CHOIX_BASSE - 1) : (s.une_sur(8) ? s.entre(0, 255) : s.entre(48, 84))),
                      static_cast<std::uint8_t>(s.entre(0, 130)),
                      static_cast<std::uint8_t>(s.une_sur(longues) ? s.entre(0, 17) : 1),
                      static_cast<std::uint8_t>(chances == 0 && s.une_sur(3) ? s.entre(0, 100) : 100)};
    };
    auto longueur = [&s] { return static_cast<std::uint8_t>(s.une_sur(2) ? 16 << s.entre(0, 2) : s.entre(1, PAS_MAX)); };
    for (int t = 0; t < NB_PISTES; t++) {
        piste_t& pi = p.pistes[t];
        rangee(pi.pas, t == PISTE_BASSE);
        pi.longueur = longueur();
        pi.octave = static_cast<std::int8_t>(s.une_sur(3) ? s.entre(-4, 4) : 0);
        pi.muet = s.une_sur(8);
        pi.mode = static_cast<std::uint8_t>(s.entre(0, 3));
        pi.etendue = static_cast<std::uint8_t>(s.entre(1, 3));
    }
    for (auto& fut : p.batterie.pas) rangee(fut, false);
    p.batterie.longueur = longueur();
    p.batterie.muet = s.une_sur(8);
    p.batterie.muets = static_cast<std::uint8_t>(s.une_sur(4) ? s.entre(0, 7) : 0);
    p.nb_scenes = static_cast<std::uint8_t>(s.entre(1, NB_SCENES));
    p.depart = static_cast<std::uint8_t>(s.entre(0, NB_DEPARTS - 1));
    for (int i = 0; i < p.nb_scenes; i++) {
        scene_nouvelle(&p.scenes[i], i + 1, static_cast<std::uint8_t>(s.entre(0, 255)));
        p.scenes[i].cycle = static_cast<std::uint8_t>(s.une_sur(2) ? s.entre(1, 4) : s.entre(1, 64));
    }
    if (projet_valider(&p) == 0) p.tempo = 0;
    return p;
}

// Ce que dure une impulsion, en trames de la DS.
inline double trames_par_impulsion(const projet_t& p) { return ds::FREQUENCE_DS * 60 / (p.tempo * PPQN); }

// Le premier bloc à partir de celui-ci dont le bord est loin (3 trames) de tout ce que la DS décide :
// un ordre donné là tombe du même côté pour les deux séquenceurs.
inline long bloc_calme(const projet_t& p, long bloc) {
    const double impulsion = trames_par_impulsion(p), pas_impair = std::fmod((p.swing - SWING_DROIT) * 0.12, 1.0);
    for (;; bloc++) {
        const double x = std::fmod(static_cast<double>(bloc) * BLOC / impulsion, 1.0), marge = 3 / impulsion;
        auto loin = [x, marge](double a) { return std::min({std::fabs(x - a), std::fabs(x - a - 1), std::fabs(x - a + 1)}) > marge; };
        if (loin(0) && loin(pas_impair)) return bloc;
    }
}

inline long blocs_des_mesures(const projet_t& p, double mesures) {
    return bloc_calme(p, static_cast<long>(mesures * 96 * trames_par_impulsion(p) / BLOC));
}

// Joue le projet sur la DS. Chaque piste sort en MIDI, sur son canal : le séquenceur y date chaque
// message à la trame (le synthé, lui, prend les notes au début du bloc). « synthe » : les pistes jouent
// aussi le synthé, et ce qu'il reçoit va dans « au_synthe », daté comme il le reçoit.
inline std::vector<Joue> jouer_ds(const projet_t& projet, const Partie& partie, std::vector<Joue>* au_synthe = nullptr) {
    static projet_t p;      // le cœur en garde l'adresse
    p = projet;
    p.horloge = p.envoi_horloge = 0;
    const auto sortie = static_cast<std::uint8_t>(SORTIE_MIDI | (au_synthe != nullptr ? SORTIE_SYNTHE : 0));
    for (int t = 0; t < NB_PISTES; t++) {
        p.pistes[t].canal = static_cast<std::uint8_t>(t);
        p.pistes[t].sortie = sortie;
    }
    p.batterie.canal = PISTE_BATTERIE;
    p.batterie.sortie = sortie;
    synthe_init();
    synthe_processeur(PROC_LEGER);
    seq_init(&p);
    seq_solo(-1);
    std::vector<Joue> joues;
    const std::uint32_t debut = moteur_trames_sorties();
    auto relever = [&] {
        midi_horodate_t e;
        while (seq_midi_horodate(&e) != 0) {
            const int piste = e.m[0] & 15;
            const bool on = (e.m[0] & 0xF0) == 0x90;
            if (piste == PISTE_BATTERIE && !on) continue;
            joues.push_back({static_cast<double>(e.trame - debut), on, piste, piste == PISTE_BATTERIE ? fut_de_note(e.m[1]) : e.m[1],
                             static_cast<double>(on ? e.m[2] : 0)});
        }
        seq_miroir_t m;
        while (au_synthe != nullptr && seq_miroir_lire(&m) != 0) {
            const auto t = static_cast<double>((m.date ? m.trame : moteur_trames_sorties()) - debut);
            if (m.type == SEQ_M_ON) au_synthe->push_back({t, true, m.a, m.b, static_cast<double>(m.c)});
            if (m.type == SEQ_M_OFF) au_synthe->push_back({t, false, m.a, m.b, 0});
            if (m.type == SEQ_M_FRAPPE) au_synthe->push_back({t, true, PISTE_BATTERIE, m.a, static_cast<double>(m.b)});
        }
    };
    if (au_synthe != nullptr) seq_miroir_capter(true);
    seq_lecture();
    std::size_t o = 0;
    for (long b = 0; b < partie.blocs; b++) {
        for (; o < partie.ordres.size() && partie.ordres[o].bloc <= b; o++) {
            const Ordre& x = partie.ordres[o];
            if (x.quoi == Ordre::scene) {
                const int tous_les[3] = {1, 4, p.scenes[seq_scene_jouee()].cycle};
                seq_scene(x.cible, tous_les[p.depart]);
            }
            if (x.quoi == Ordre::couper) seq_couper(x.cible, false);
            if (x.quoi == Ordre::basculer) seq_couper(x.cible, true);
            if (x.quoi == Ordre::seule) seq_solo(x.cible);
        }
        std::int16_t son[2 * BLOC];
        moteur_rendre(son, BLOC);
        relever();
    }
    seq_arret();
    relever();
    seq_miroir_capter(false);
    return joues;
}

// Ce que rend le séquenceur Atelier : les événements, leur instant compté depuis le départ.
struct Evt {
    std::int64_t t = 0;
    Evenement e;
};

// Un séquenceur et son morceau, joué bloc par bloc.
struct Atelier {
    std::unique_ptr<seq::Morceau> morceau = std::make_unique<seq::Morceau>();
    std::unique_ptr<seq::Sequenceur> s = std::make_unique<seq::Sequenceur>();
    std::vector<Evenement> place = std::vector<Evenement>(4096);
    std::vector<Evt> evts;
    std::int64_t t = 0;
    bool en_ordre = true;       // triés, et chacun dans son bloc

    explicit Atelier(double frequence = 48000) { s->preparer(frequence); }
    void charger() { s->charger(morceau.get()); }
    void rendre(std::uint32_t n) {
        FileEvenements f{place.data(), static_cast<std::uint32_t>(place.size())};
        s->avancer(n, f);
        for (std::uint32_t i = 0; i < f.nombre; i++) {
            en_ordre = en_ordre && f.place[i].quand < n && (i == 0 || f.place[i - 1].quand <= f.place[i].quand);
            evts.push_back({t + f.place[i].quand, f.place[i]});
        }
        t += n;
    }
    // Jusqu'à cet instant, par blocs de cette taille au plus.
    void jusqua(std::int64_t fin, std::uint32_t bloc) {
        while (t < fin) rendre(static_cast<std::uint32_t>(std::min<std::int64_t>(fin - t, bloc)));
    }
};

inline bool regler(seq::Morceau& m, int tranche, int rang, std::uint16_t id, double v) {
    return m.regler(static_cast<std::uint8_t>(tranche), static_cast<std::uint16_t>(rang), id, v);
}
inline bool regler(Atelier& a, int tranche, int rang, std::uint16_t id, double v) {
    return a.s->regler(static_cast<std::uint8_t>(tranche), static_cast<std::uint16_t>(rang), id, v);
}

// Les notes et les frappes, en trames de la DS.
inline std::vector<Joue> en_notes(const std::vector<Evt>& evts, double frequence) {
    std::vector<Joue> v;
    for (const Evt& x : evts) {
        const double t = static_cast<double>(x.t) * ds::FREQUENCE_DS / frequence;
        if (x.e.sorte == Fait::NoteJouee) v.push_back({t, true, x.e.tranche, x.e.note, x.e.valeur});
        if (x.e.sorte == Fait::NoteRelachee) v.push_back({t, false, x.e.tranche, x.e.note, 0});
        if (x.e.sorte == Fait::Frappe) v.push_back({t, true, x.e.tranche, x.e.rang, x.e.valeur});
    }
    return v;
}

// La même partie, par le séquenceur Atelier.
inline std::vector<Joue> jouer_atelier(const projet_t& p, const Partie& partie, double frequence, std::uint32_t bloc, bool* en_ordre = nullptr) {
    Atelier a(frequence);
    seq::remplir_depuis_ds(p, *a.morceau);
    a.charger();
    a.s->lire(0);
    auto instant = [frequence](long b) { return static_cast<std::int64_t>(std::ceil(static_cast<double>(b) * BLOC * frequence / ds::FREQUENCE_DS - 1e-6)); };
    for (const Ordre& o : partie.ordres) {
        a.jusqua(instant(o.bloc), bloc);
        if (o.quoi == Ordre::scene) a.s->lancer_scene(o.cible);
        if (o.quoi == Ordre::basculer) a.s->basculer_a_la_mesure(o.cible);
        if (o.quoi == Ordre::couper) {
            const bool jouait = (a.s->jouent() >> o.cible & 1) != 0;
            if (o.cible < seq::PISTES) regler(a, o.cible, 0, reg::id::tranche_muet, jouait);
            else regler(a, seq::BATTERIE, o.cible - seq::PISTES, reg::id::fut_jeu_muet, jouait);
        }
        if (o.quoi == Ordre::seule)
            for (int c = 0; c < seq::CIBLES; c++) a.s->ecouter_seule(c, c == o.cible);
    }
    a.jusqua(instant(partie.blocs), bloc);
    a.s->arreter();
    a.rendre(1);
    if (en_ordre != nullptr) *en_ordre = a.en_ordre;
    return en_notes(a.evts, frequence);
}

inline std::string texte(const Joue& j) {
    char c[120];
    std::snprintf(c, sizeof c, "piste %d, %s %d, vélocité %g, trame %.1f", j.piste, j.debut ? "note" : "fin de", j.note, j.velocite, j.t);
    return c;
}

// Ce qu'a montré une comparaison : l'écart le plus grand, en trames, et les accidents de la DS.
struct Ecart {
    double avant = 0, apres = 0;
    std::size_t notes = 0, accidents = 0;
};

// Un accident de la DS, que l'Atelier ne reprend pas. evts_traiter (sequenceur.c) parcourt son tableau
// d'événements pendant que demarrer_note en retire : le dernier prend la place libre, parfois avant
// l'endroit où en est le parcours. S'il était dû, il attend l'impulsion suivante. Seules des notes
// égrenées y passent. Elles partent alors une impulsion trop tard ; et de deux notes à la même hauteur
// au même instant (butées à 0 ou à 127), n'importe laquelle est la dernière, et donne sa fin.
// Compte ces accidents s'ils expliquent toute la différence entre ces deux suites ; sinon, rend faux.
inline bool accidentel(const std::vector<Joue>& ds, const std::vector<Joue>& atelier, double impulsion, double tolerance, std::size_t& accidents) {
    if (ds.size() != atelier.size()) return false;
    std::size_t vus = 0;
    std::vector<double> velocites[2];
    for (std::size_t i = 0; i < ds.size(); i++) {
        const Joue &a = ds[i], &b = atelier[i];
        const bool butee = a.note == 0 || a.note == 127;
        const double d = a.t - b.t;
        if (a.debut != b.debut || (a.velocite != b.velocite && !butee)) return false;
        const bool juste = std::fabs(d) <= tolerance, tard = std::fabs(d - impulsion) <= tolerance;
        if (!juste && !tard && !(butee && !a.debut && std::fabs(d) <= 3 * impulsion + tolerance)) return false;
        vus += juste && a.velocite == b.velocite ? 0 : 1;
        velocites[0].push_back(a.velocite);
        velocites[1].push_back(b.velocite);
    }
    // Les mêmes notes, dans un ordre ou dans l'autre.
    for (auto& v : velocites) std::sort(v.begin(), v.end());
    if (velocites[0] != velocites[1]) return false;
    accidents += vus;
    return true;
}

// Les deux ont-ils joué pareil ? Note par note : les mêmes départs et les mêmes fins, dans le même
// ordre, à [−avant, +apres] trames près, à la même vélocité. Rend la première différence, ou rien.
// « impulsion » (en trames) : celle d'un projet dont les accords sont égrenés, où la DS a ses accidents.
inline std::string comparer(const std::vector<Joue>& ds, const std::vector<Joue>& atelier, double avant, double apres, Ecart& ecart,
                            double impulsion = 0) {
    std::map<std::pair<int, int>, std::pair<std::vector<Joue>, std::vector<Joue>>> par_note;
    for (const Joue& j : ds) par_note[{j.piste, j.note}].first.push_back(j);
    for (const Joue& j : atelier) par_note[{j.piste, j.note}].second.push_back(j);
    for (const auto& [quoi, deux] : par_note) {
        const auto& [a, b] = deux;
        std::string faux;
        Ecart ici;
        for (std::size_t i = 0; i < std::max(a.size(), b.size()) && faux.empty(); i++) {
            const double d = i < a.size() && i < b.size() ? b[i].t - a[i].t : 0;
            if (i >= a.size()) faux = "de trop : " + texte(b[i]);
            else if (i >= b.size()) faux = "il manque : " + texte(a[i]);
            else if (a[i].debut != b[i].debut || a[i].velocite != b[i].velocite || d < -avant || d > apres)
                faux = "la DS : " + texte(a[i]) + " ; l'Atelier : " + texte(b[i]);
            ici.avant = std::max(ici.avant, -d);
            ici.apres = std::max(ici.apres, d);
        }
        ecart.notes += a.size();
        if (faux.empty()) {
            ecart.avant = std::max(ecart.avant, ici.avant);
            ecart.apres = std::max(ecart.apres, ici.apres);
        } else if (impulsion <= 0 || quoi.first != PISTE_ACCORDS || !accidentel(a, b, impulsion, avant, ecart.accidents)) {
            return faux;
        }
    }
    return "";
}

}  // namespace atelier::essais
