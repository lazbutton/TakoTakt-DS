// TakoTakt Atelier : ce qui doit rester vrai de tout morceau, tout réglé au hasard. La taille des blocs
// ne change rien ; aucune note ne reste tenue, aucun verrou posé ; une file pleine ne perd rien ; deux
// fils se parlent sans s'attendre.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <ctime>
#include <functional>
#include <memory>
#include <set>
#include <thread>
#include <tuple>
#include <utility>
#include <vector>

#include "essai.h"
#include "sequence/commandes.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

const std::vector<const reg::Reglage*>& verrouillables(int tranche) {
    static std::vector<const reg::Reglage*> v[2];
    auto& w = v[tranche == seq::BATTERIE ? 1 : 0];
    if (w.empty())
        for (const reg::Reglage& r : reg::REGLAGES)
            if (r.se_verrouille && reg::adresse_valide(r, static_cast<std::uint8_t>(tranche), 0)) w.push_back(&r);
    return w;
}

// Une valeur au hasard, dans ses bornes ou un peu dehors.
double au_hasard(const reg::Reglage& r, Suite& s) { return r.min + (r.max - r.min) * s.entre(-5, 105) / 100.0; }

// Tout réglage de ce qui se joue, à son adresse ; une fois sur « rare ».
template <typename Dire>
void tout_regler(Suite& s, int rare, const Dire& dire) {
    for (const reg::Reglage& r : reg::REGLAGES) {
        const std::string_view id = r.id, module = id.substr(0, id.find('.'));
        if (module != "motif" && module != "pas" && module != "frappe" && module != "accord" && module != "scene" && module != "morceau" &&
            id != "tranche.muet" && id != "fut_jeu.muet") continue;
        const bool rythme = module == "motif" || module == "morceau";
        for (int t : {0, 1, 2, 3, 4, 8, 9, 10, 255})
            for (std::uint16_t rang = 0; rang < 1024 && reg::adresse_valide(r, static_cast<std::uint8_t>(t), rang); rang++)
                if (s.une_sur(rythme ? 2 : (id.ends_with(".actif") ? 2 : rare)) && (!id.ends_with("muet") || s.une_sur(5)))
                    dire(static_cast<std::uint8_t>(t), rang, r.code, au_hasard(r, s));
    }
}

// « sons » : ses scènes retiennent des réglages, les mêmes que ceux des pas (S730).
void morceau_au_hasard(seq::Morceau& m, std::uint32_t graine, bool sons = false) {
    Suite s(graine);
    tout_regler(s, 6, [&m](std::uint8_t t, std::uint16_t rang, std::uint16_t id, double v) { m.regler(t, rang, id, v); });
    m.regler(255, 0, reg::id::morceau_tempo, s.entre(400, 2400) / 10.0);
    for (int n = 0; n < 400; n++) {
        const int t = LES_PISTES[static_cast<std::size_t>(s.entre(0, PISTES - 1))];
        const auto& tous = verrouillables(t);
        const reg::Reglage& r = *tous[static_cast<std::size_t>(s.entre(0, static_cast<int>(tous.size()) - 1))];
        m.verrouiller(static_cast<std::uint8_t>(t), static_cast<std::uint16_t>(s.entre(0, t == 4 ? 1023 : 127)),
                      static_cast<std::uint16_t>(reg::adresse_valide(r, static_cast<std::uint8_t>(t), 2) ? s.entre(0, 2) : 0), r.code, au_hasard(r, s));
        if (sons && n % 2 == 0) m.retenir(s.entre(0, 15), static_cast<std::uint8_t>(t), 0, r.code, au_hasard(r, s));
    }
}

// Ce qu'on fait pendant la lecture, au hasard, toujours aux mêmes instants (un multiple de 4 096).
void agir(seq::Sequenceur& q, Suite& s, bool sons = false) {
    for (int n = s.entre(0, 3); n > 0; n--) {
        const int t = LES_PISTES[static_cast<std::size_t>(s.entre(0, PISTES - 1))];
        const auto tranche = static_cast<std::uint8_t>(t);
        const auto pas = static_cast<std::uint16_t>(s.entre(0, t == 4 ? 1023 : 127));
        const auto& tous = verrouillables(t);
        const reg::Reglage& r = *tous[static_cast<std::size_t>(s.entre(0, static_cast<int>(tous.size()) - 1))];
        switch (s.entre(0, sons ? 16 : 12)) {
            case 0: q.regler(255, 0, reg::id::morceau_tempo, s.entre(400, 2400) / 10.0); break;
            case 1: q.regler(tranche, 0, reg::id::motif_division, s.entre(0, 4)); break;
            case 2: q.regler(tranche, 0, reg::id::motif_longueur, s.entre(1, 128)); break;
            case 3: q.lancer_scene(s.entre(0, 15)); break;
            case 4: q.basculer_a_la_mesure(s.entre(0, seq::CIBLES - 1)); break;
            case 5: {
                // Une piste, ou un fût par son réglage.
                const int cible = s.entre(0, seq::CIBLES - 1);
                const bool seule = s.une_sur(4);
                if (cible < CIBLE_FUT || cible >= CIBLE_DE_PLUS) q.ecouter_seule(cible, seule);
                else q.regler(4, static_cast<std::uint16_t>(cible - CIBLE_FUT), reg::id::fut_jeu_solo, seule);
                break;
            }
            case 6: q.regler(tranche, 0, reg::id::tranche_muet, s.entre(0, 1)); break;
            case 7: q.verrouiller(tranche, pas, 0, r.code, au_hasard(r, s)); break;
            case 8: q.deverrouiller(tranche, pas, 0, r.code); break;
            case 9: q.regler(tranche, pas, t == 4 ? reg::id::frappe_actif : reg::id::pas_actif, s.entre(0, 1)); break;
            case 10: q.regler(tranche, pas, t == 4 ? reg::id::frappe_decalage : reg::id::pas_decalage, s.entre(-50, 50)); break;
            case 11: q.lancer_variation(t, s.entre(seq::Sequenceur::DE_LA_SCENE, 7)); break;
            case 13:
            case 14: q.retenir(q.place().scene, tranche, 0, r.code, au_hasard(r, s)); break;
            case 15: q.oublier(q.place().scene, tranche, 0, r.code); break;
            case 16: q.regler(255, static_cast<std::uint16_t>(s.entre(0, 15)), reg::id::scene_tempo, s.entre(0, 240)); break;
            default:
                if (s.une_sur(6)) q.lire(s.entre(0, 40));
                else q.regler(255, 0, reg::id::morceau_swing, s.entre(50, 75));
        }
    }
}

using Cle = std::tuple<std::int64_t, int, int, int, int, int, double>;
Cle cle(const Evt& x) { return {x.t, static_cast<int>(x.e.sorte), x.e.tranche, x.e.note, x.e.rang, x.e.id, x.e.valeur}; }

// Les règles que tout ce qui sort respecte. Rend la première enfreinte.
struct Regles {
    bool sons = false;      // les scènes en retiennent : ce qu'elles disent reste à l'arrêt
    std::set<std::pair<int, int>> tenues;
    std::set<std::tuple<int, int, int>> verrous;
    std::string passer(const Evt& x) {
        const Evenement& e = x.e;
        const std::pair note{static_cast<int>(e.tranche), static_cast<int>(e.note)};
        const std::tuple ou{static_cast<int>(e.tranche), static_cast<int>(e.rang), static_cast<int>(e.id)};
        const std::string quand = " à " + std::to_string(x.t);
        switch (e.sorte) {
            case Fait::NoteJouee:
                if (!est_instrument(e.tranche) || e.note > 127 || !(e.valeur >= 1 && e.valeur <= 127)) return "une note fausse" + quand;
                if (!tenues.insert(note).second) return "une note rejouée sans finir" + quand;
                break;
            case Fait::NoteRelachee:
                if (tenues.erase(note) == 0) return "la fin d'une note qui ne sonne pas" + quand;
                break;
            case Fait::Frappe:
                if (e.tranche != 4 || e.rang > 7 || !(e.valeur >= 1 && e.valeur <= 127)) return "une frappe fausse" + quand;
                break;
            case Fait::Reglage: {
                const reg::Reglage* r = reg::trouver(e.id);
                if (r == nullptr || !r->se_verrouille || !reg::adresse_valide(*r, e.tranche, e.rang) || reg::borner(*r, e.valeur) != e.valeur) return "un verrou faux" + quand;
                verrous.insert(ou);
                break;
            }
            case Fait::ReglageRendu:
                if (verrous.erase(ou) == 0) return "un verrou rendu sans être posé" + quand;
                break;
            case Fait::Scene:
                if (e.rang > 15) return "une scène fausse" + quand;
                break;
            case Fait::Arret:
                if (!tenues.empty() || (!sons && !verrous.empty())) return "un arrêt qui laisse quelque chose" + quand;
                break;
            case Fait::Clic: return "un clic que personne n'a demandé" + quand;
            case Fait::Pas: return "un pas que personne n'a demandé" + quand;
            case Fait::Imprime: return "une place dite à une piste qui n'est pas imprimée" + quand;
        }
        return "";
    }
};

// « deroule » : ses scènes s'enchaînent, courtes ; à la fin du morceau, il repart de l'une d'elles.
std::vector<Evt> partie_libre(std::uint32_t graine, std::uint32_t bloc, bool& en_ordre, std::uint32_t& oublies, bool deroule = false) {
    Atelier a;
    a.place.resize(16384);
    const bool sons = graine % 2 == 0;
    morceau_au_hasard(*a.morceau, graine, sons);
    Suite s(graine + 77);
    if (deroule) regler(*a.morceau, 255, 0, reg::id::morceau_nb_scenes, s.entre(1, 8));
    for (int i = 0; deroule && i < 8; i++) regler(*a.morceau, 255, i, reg::id::scene_cycle, s.entre(1, 2));
    a.charger();
    if (deroule) a.s->lire_deroule(0, 0);
    else a.s->lire(0);
    for (int k = 0; k < 160; k++) {
        a.jusqua((k + 1) * 4096, bloc);
        agir(*a.s, s, sons);
        if (!deroule) continue;
        if (!a.s->place().lecture || s.une_sur(25)) a.s->lire_deroule(s.entre(0, 7), s.entre(0, 1));
        if (s.une_sur(6)) a.s->regler(255, static_cast<std::uint16_t>(s.entre(0, 7)), reg::id::scene_cycle, s.entre(1, 3));
        if (s.une_sur(6)) a.s->regler(255, static_cast<std::uint16_t>(s.entre(0, 7)), static_cast<std::uint16_t>(reg::id::scene_accords + s.entre(0, CIBLES - 1)), s.entre(0, 1));
    }
    a.s->arreter();
    a.rendre(1);
    en_ordre = a.en_ordre;
    oublies = a.s->oublies() + a.s->retenus();
    return a.evts;
}

}  // namespace

namespace {

// Quarante morceaux au hasard, malmenés de même, par blocs de toute taille.
void la_taille_des_blocs(bool deroule) {
    std::size_t evenements = 0, fins = 0;
    int rates = 0;
    for (std::uint32_t g = 1; g <= 40; g++) {
        std::vector<Evt> reference;
        for (std::uint32_t bloc : {32u, 64u, 512u, 4096u, 1u, 333u}) {
            if (bloc == 1 && g > 3) continue;
            bool en_ordre = false;
            std::uint32_t oublies = 1;
            const std::vector<Evt> v = partie_libre(g, bloc, en_ordre, oublies, deroule);
            VERIFIER(en_ordre && oublies == 0);
            if (reference.empty()) {
                reference = v;
                evenements += v.size();
                Regles regles;
                regles.sons = g % 2 == 0;
                for (const Evt& x : v)
                    if (const std::string faux = regles.passer(x); !faux.empty()) {
                        if (++rates <= 5) echec(__FILE__, __LINE__, "morceau " + std::to_string(g) + " : " + faux);
                        break;
                    }
                // Arrêté, le déroulé redit la scène de la boucle, et ce qu'elle retient d'autre.
                VERIFIER(!v.empty() && (v.back().e.sorte == Fait::Arret || (deroule && v.back().e.sorte == Fait::Scene) || (g % 2 == 0 && v.back().t + 1 >= 160 * 4096)));
                for (const Evt& x : v) fins += x.e.sorte == Fait::Arret ? 1 : 0;
                continue;
            }
            const auto [x, y] = std::mismatch(v.begin(), v.end(), reference.begin(), reference.end(), [](const Evt& a, const Evt& b) { return cle(a) == cle(b); });
            if (x == v.end() && y == reference.end()) continue;
            if (++rates <= 5)
                echec(__FILE__, __LINE__, "morceau " + std::to_string(g) + ", blocs de " + std::to_string(bloc) + " : différent vers " +
                                              std::to_string(y != reference.end() ? y->t : x->t));
        }
    }
    if (au_banc)
        std::printf("    40 morceaux au hasard, %zu événements, %zu arrêts, les mêmes par blocs de 32, 64, 333, 512 et 4 096 (et de 1 pour trois)\n", evenements, fins);
    VERIFIER(rates == 0 && evenements > 15000);
    VERIFIER(!deroule || fins > 100);
}

}  // namespace

ESSAI(sequence_la_taille_des_blocs_ne_change_rien) { la_taille_des_blocs(false); }
SEQUENCE_AU_BANC(sequence_la_taille_des_blocs_ne_change_rien)

ESSAI(deroule_la_taille_des_blocs_ne_change_rien) { la_taille_des_blocs(true); }
SEQUENCE_AU_BANC(deroule_la_taille_des_blocs_ne_change_rien)

ESSAI(sequence_une_file_pleine_ne_perd_rien) {
    for (std::uint32_t g : {3u, 4u, 5u}) {
        auto jouer = [g](std::size_t place) {
            Atelier a;
            morceau_au_hasard(*a.morceau, g);
            a.place.resize(place);
            a.charger();
            a.s->lire(0);
            a.jusqua(48000 * 8, 64);
            // La file s'élargit : ce qui était en retard part, puis tout joue comme avant.
            a.place.resize(4096);
            a.jusqua(48000 * 9, 64);
            a.s->arreter();
            for (int i = 0; i < 400; i++) a.rendre(64);
            return std::pair{a.evts, a.s->retenus()};
        };
        const auto [large, aucun] = jouer(4096);
        const auto [serree, retenus] = jouer(2);
        VERIFIER(aucun == 0 && retenus > 0);
        // Les mêmes notes et les mêmes frappes, jamais plus tôt, et rien de tenu à la fin.
        auto compter = [](const std::vector<Evt>& v) {
            std::map<std::tuple<int, int, int>, int> c;
            for (const Evt& x : v)
                if (x.e.sorte == Fait::NoteJouee || x.e.sorte == Fait::Frappe) c[{x.e.tranche, x.e.note, x.e.rang}]++;
            return c;
        };
        VERIFIER(compter(large) == compter(serree));
        Regles regles;
        for (const Evt& x : serree)
            if (const std::string faux = regles.passer(x); !faux.empty()) {
                echec(__FILE__, __LINE__, faux);
                break;
            }
        VERIFIER(!serree.empty() && serree.back().e.sorte == Fait::Arret);
    }
}

ESSAI(deroule_une_file_pleine_a_la_fin_ne_perd_rien) {
    // Le morceau finit sur des notes tenues et des verrous, et la file n'a qu'une place : tout finit, puis l'arrêt.
    Atelier a;
    for (int t = 0; t < 4; t++) {
        regler(*a.morceau, t, 0, reg::id::motif_sens, 4);
        regler(*a.morceau, t, 14, reg::id::pas_actif, 1);
        regler(*a.morceau, t, 14, reg::id::pas_duree, 9);
        a.morceau->verrouiller(static_cast<std::uint8_t>(t), 14, 0, reg::id::filtre1_coupure, 700);
    }
    regler(*a.morceau, 255, 0, reg::id::scene_cycle, 1);
    a.place.resize(1);
    a.charger();
    a.s->lire_deroule(0, 0);
    a.jusqua(96000 + 64 * 40, 64);
    Regles regles;
    int notes = 0, arrets = 0;
    for (const Evt& x : a.evts) {
        VERIFIER_TEXTE(regles.passer(x), "");
        notes += x.e.sorte == Fait::NoteJouee ? 1 : 0;
        arrets += x.e.sorte == Fait::Arret ? 1 : 0;
    }
    VERIFIER(notes == 12 && arrets == 1 && a.s->retenus() > 0 && !a.s->place().lecture && a.s->place().pas == 16);
}

ESSAI(sequence_a_vide_et_a_l_arret) {
    // Sans morceau, à l'arrêt : rien, et rien ne casse.
    Atelier a;
    a.s->lire(3);
    a.s->lancer_scene(0);
    VERIFIER(!regler(a, 0, 0, reg::id::pas_actif, 1));
    a.rendre(512);
    a.s->arreter();
    a.rendre(512);
    VERIFIER(a.evts.empty() && !a.s->place().lecture);
    a.charger();
    a.rendre(512);
    VERIFIER(a.evts.empty());
    VERIFIER(a.s->charger(nullptr) == a.morceau.get());
    // La fréquence change en lecture : elle continue de là où elle en est, et chaque frappe tombe juste.
    regler(*a.morceau, 4, 0, reg::id::frappe_actif, 1);
    a.charger();
    a.s->lire(1);
    a.jusqua(a.t + 48000, 512);
    a.s->preparer(96000);
    VERIFIER(a.s->place().lecture);
    VERIFIER_PROCHE(a.s->place().pas, 16 + 8, 1e-9);
    a.evts.clear();
    // Une seconde de jouée sur les deux que dure la mesure : la suivante vient une seconde plus tard.
    const std::int64_t change = a.t;
    a.jusqua(change + 96000 + 192001, 512);
    VERIFIER(a.evts.size() == 2 && a.evts[0].t == change + 96000 && a.evts[1].t == change + 96000 + 192000);
    a.s->arreter();
    a.rendre(1);
    VERIFIER(a.evts.back().e.sorte == Fait::Arret);
}

ESSAI(sequence_une_carte_qui_change_de_frequence) {
    // La même mélodie, d'abord à 48 kHz, puis à 44,1, à 96 : des notes tenues, un pas tiré en arrière, un
    // autre poussé, un verrou et du swing. À la milliseconde, rien ne bouge.
    auto jouer = [](bool change) {
        Atelier a;
        regler(*a.morceau, 255, 0, reg::id::morceau_swing, 63);
        regler(*a.morceau, 3, 0, reg::id::motif_sens, 5);
        regler(*a.morceau, 3, 0, reg::id::motif_suit, 0);
        for (int i = 0; i < 16; i++) {
            regler(*a.morceau, 3, i, reg::id::pas_actif, 1);
            regler(*a.morceau, 3, i, reg::id::pas_note, 60 + i);
            regler(*a.morceau, 3, i, reg::id::pas_duree, 1 + i % 5);
            regler(*a.morceau, 3, i, reg::id::pas_decalage, i % 3 == 0 ? -40 : (i % 3 == 1 ? 40 : 0));
        }
        a.morceau->verrouiller(3, 5, 0, reg::id::filtre1_coupure, 500);
        a.charger();
        a.s->lire(0);
        std::vector<std::pair<double, Evenement>> v;
        const double frequences[] = {48000, 44100, 96000, 48000};
        double t0 = 0;
        for (int k = 0; k < 4; k++) {
            const double f = change ? frequences[k] : 48000;
            a.s->preparer(f);
            // 0,48 s : un nombre entier de trames à chaque fréquence, au milieu de plusieurs notes.
            const auto debut = a.t;
            a.evts.clear();
            a.jusqua(debut + static_cast<std::int64_t>(std::lround(0.48 * f)), 64);
            for (const Evt& e : a.evts) v.push_back({t0 + (static_cast<double>(e.t - debut) - e.e.fraction) / f, e.e});
            t0 += 0.48;
        }
        return v;
    };
    const auto a = jouer(false), b = jouer(true);
    VERIFIER(a.size() == b.size() && a.size() > 30);
    double pire = 0;
    for (std::size_t i = 0; i < std::min(a.size(), b.size()); i++) {
        VERIFIER(a[i].second.sorte == b[i].second.sorte && a[i].second.note == b[i].second.note && a[i].second.valeur == b[i].second.valeur);
        pire = std::max(pire, std::fabs(a[i].first - b[i].first));
    }
    // L'instant exact est le même, à une fraction d'échantillon près quand il tombe pile au changement.
    VERIFIER(pire < 1.5 / 44100);
}

ESSAI(sequence_deux_fils_se_parlent) {
    // Un fil envoie des réglages par paires et des morceaux entiers ; l'autre joue. Une paire arrive
    // toujours ensemble, tout arrive dans l'ordre, et chaque morceau revient une fois.
    seq::Commandes c(256);
    seq::Sequenceur s;
    std::atomic<bool> fini{false};
    std::atomic<int> rates{0}, vus{0};
    std::thread son([&] {
        std::vector<Evenement> place(1024);
        double avant = 0;
        // Jusqu'au dernier envoi compris, le seul à 240 : il peut attendre encore dans la file.
        while (!fini.load(std::memory_order_acquire) || s.place().tempo < 240) {
            c.appliquer(s);
            FileEvenements f{place.data(), 1024};
            s.avancer(64, f);
            // Le tempo monte d'envoi en envoi, et la batterie est coupée un envoi sur deux : l'un dit l'autre.
            const double tempo = s.place().tempo;
            if (tempo != avant) {
                vus++;
                const bool coupee = (s.jouent() >> seq::BATTERIE & 1) == 0;
                if (tempo < avant || coupee != (std::lround((tempo - 40) / 200 * 3999) % 2 == 1)) rates++;
            }
            avant = tempo;
            std::this_thread::yield();
        }
    });
    using Quoi = seq::Commande::Quoi;
    auto insister = [](const std::function<bool()>& f) {
        while (!f()) std::this_thread::yield();
    };
    int rendus = 0;
    for (int i = 0; i < 4000; i++) {
        const double v = 40 + 200.0 * i / 3999;
        if (i % 100 == 0) {
            auto m = std::make_unique<seq::Morceau>();
            regler(*m, 255, 0, reg::id::morceau_tempo, v);
            insister([&] { return c.charger(m); });
            VERIFIER(m == nullptr);
            insister([&] { return c.envoyer({.quoi = Quoi::lire, .rang = 0}); });
        }
        const seq::Commande deux[2] = {{.quoi = Quoi::regler, .tranche = 4, .rang = 0, .id = reg::id::tranche_muet, .valeur = static_cast<double>(i & 1)},
                                       {.quoi = Quoi::regler, .tranche = 255, .rang = 0, .id = reg::id::morceau_tempo, .valeur = v}};
        insister([&] { return c.envoyer(deux); });
        while (c.rendu()) rendus++;
    }
    fini.store(true, std::memory_order_release);
    son.join();
    while (c.rendu()) rendus++;
    const std::unique_ptr<seq::Morceau> dernier(s.charger(nullptr));
    VERIFIER(rates == 0 && vus > 1);
    VERIFIER(rendus == 39 && dernier != nullptr && dernier->tempo == 240 && dernier->muets == 1 << seq::BATTERIE);
    // Trop d'un coup : rien ne part.
    const std::vector<seq::Commande> trop(257);
    VERIFIER(!c.envoyer(trop) && c.envoyer(std::span(trop).first(256)) && !c.envoyer(trop[0]));
}

// En temps de calcul du fil, pas à l'horloge : la machine peut être chargée.
BANC(sequence_cout) {
    auto mesurer = [](const char* quoi, seq::Morceau& m, std::uint32_t bloc) {
        seq::Sequenceur s;
        std::vector<Evenement> place(4096);
        s.charger(&m);
        s.lire(0);
        std::size_t n = 0;
        const std::uint32_t blocs = 48000 * 60 / bloc;
        const std::uint64_t t = clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID);
        for (std::uint32_t i = 0; i < blocs; i++) {
            FileEvenements f{place.data(), 4096};
            s.avancer(bloc, f);
            n += f.nombre;
        }
        const double ns = static_cast<double>(clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID) - t);
        std::printf("    %-34s blocs de %-4u %7.4f %% d'un cœur, %6zu événements par minute\n", quoi, bloc, ns / 60e9 * 100, n);
    };
    projet_t p;
    projet_defaut(&p);
    auto demo = std::make_unique<seq::Morceau>(), hasard = std::make_unique<seq::Morceau>();
    seq::remplir_depuis_ds(p, *demo);
    morceau_au_hasard(*hasard, 3);
    for (std::uint32_t bloc : {32u, 512u}) {
        mesurer("la démo", *demo, bloc);
        mesurer("un morceau qui se sert de tout", *hasard, bloc);
    }
}
