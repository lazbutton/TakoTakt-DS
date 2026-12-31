// TakoTakt Atelier : le déroulé, le morceau lu scène après scène. Il dure ce que disent ses cycles, à l'échantillon ;
// chaque scène y joue ce qu'elle joue seule ; rien ne reste collé à une frontière ; et la boucle retrouve son état.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <map>
#include <memory>
#include <string>
#include <tuple>
#include <utility>
#include <vector>

#include "essai.h"
#include "sequence/maquettes.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;

namespace {

constexpr int MELODIE = 3, BATTERIE = 4, MORCEAU = 255;
constexpr std::int64_t MESURE = 96000;      // à 120 BPM et 48 kHz

void les_maquettes(seq::Morceau& m) {
    dire_les_maquettes([&m](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { VERIFIER(m.regler(t, rang, i, v)); });
}

// L'échantillon où tombe cette mesure.
std::int64_t instant(double mesures, double frequence, double tempo) {
    return static_cast<std::int64_t>(std::ceil(mesures * 240 * frequence / tempo - 1e-6));
}

// Des scènes de ces durées ; « jouent » : pour chacune, ses pistes (« 0123b »).
void scenes(seq::Morceau& m, const std::vector<std::pair<int, std::string>>& s) {
    regler(m, MORCEAU, 0, id::morceau_nb_scenes, static_cast<double>(s.size()));
    for (std::size_t i = 0; i < s.size(); i++) {
        regler(m, MORCEAU, static_cast<int>(i), id::scene_cycle, s[i].first);
        for (int c = 0; c < CIBLE_FUT; c++)
            regler(m, MORCEAU, static_cast<int>(i), static_cast<std::uint16_t>(id::scene_accords + c),
                   s[i].second.find("0123b"[c]) != std::string::npos ? 1 : 0);
    }
}
// Une piste qui joue la note de ses pas ; un pas.
void melodie(seq::Morceau& m, int tranche = MELODIE) {
    regler(m, tranche, 0, id::motif_sens, 5);
    regler(m, tranche, 0, id::motif_suit, 0);
}
void pas(seq::Morceau& m, int k, int note, int duree = 1, int tranche = MELODIE) {
    regler(m, tranche, k, id::pas_actif, 1);
    regler(m, tranche, k, id::pas_note, note);
    regler(m, tranche, k, id::pas_duree, duree);
}
void kick(seq::Morceau& m) { regler(m, BATTERIE, 0, id::frappe_actif, 1); }

// En clair, les instants en centièmes de mesure : « S1/200 » la scène 1 à la mesure 2, « x/200 » le kick, « +60/300 »,
// « -60/325 », « =/293 » un verrou, « ~/300 » rendu, « ./400 » l'arrêt, où l'on s'arrête (la scène que retrouve la
// boucle vient après lui).
std::string dire(const std::vector<Evt>& v, const std::string& quoi = "Sx+-=~.") {
    std::string s;
    for (const Evt& x : v) {
        std::string mot;
        switch (x.e.sorte) {
            case Fait::Scene: mot = "S" + std::to_string(x.e.rang); break;
            case Fait::Frappe: mot = "x"; break;
            case Fait::NoteJouee: mot = "+" + std::to_string(x.e.note); break;
            case Fait::NoteRelachee: mot = "-" + std::to_string(x.e.note); break;
            case Fait::Reglage: mot = "="; break;
            case Fait::ReglageRendu: mot = "~"; break;
            case Fait::Arret: mot = "."; break;
            case Fait::Imprime: mot = "#"; break;
            case Fait::Clic: mot = "t"; break;
            case Fait::Pas: mot = "p"; break;
        }
        if (quoi.find(mot[0]) == std::string::npos) continue;
        const double c = 100 * static_cast<double>(x.t) / static_cast<double>(MESURE);
        char t[32];
        std::snprintf(t, sizeof t, c == std::floor(c) ? "/%.0f" : "/%.2f", c);
        s += (s.empty() ? "" : " ") + mot + t;
        if (x.e.sorte == Fait::Arret) break;
    }
    return s;
}

// Lu jusqu'à ce qu'il s'arrête de lui-même, ou ce nombre de mesures.
void jusqu_au_bout(Atelier& a, double mesures_au_plus, std::uint32_t bloc = 512) {
    const std::int64_t au_plus = a.t + static_cast<std::int64_t>(mesures_au_plus * MESURE);
    while (a.t < au_plus && a.s->place().lecture) a.rendre(bloc);
    a.rendre(bloc);
}

// Ce qui part (les notes, les frappes) : l'instant, la piste, la note ou le fût, la vélocité.
using Depart = std::tuple<std::int64_t, int, int, double>;
std::vector<Depart> departs(const std::vector<Evt>& v, std::int64_t de, std::int64_t a, std::int64_t moins) {
    std::vector<Depart> d;
    for (const Evt& x : v)
        if ((x.e.sorte == Fait::NoteJouee || x.e.sorte == Fait::Frappe) && x.t >= de && x.t < a)
            d.emplace_back(x.t - moins, x.e.tranche, x.e.sorte == Fait::Frappe ? x.e.rang : x.e.note, x.e.valeur);
    std::sort(d.begin(), d.end());
    return d;
}
// Les mêmes, à un échantillon près (l'arrondi de deux départs différents).
bool memes(const std::vector<Depart>& a, const std::vector<Depart>& b) {
    std::map<std::pair<int, int>, std::pair<std::vector<Depart>, std::vector<Depart>>> par_note;
    for (const Depart& x : a) par_note[{std::get<1>(x), std::get<2>(x)}].first.push_back(x);
    for (const Depart& x : b) par_note[{std::get<1>(x), std::get<2>(x)}].second.push_back(x);
    for (const auto& [quoi, deux] : par_note) {
        const auto& [x, y] = deux;
        if (x.size() != y.size()) return false;
        for (std::size_t i = 0; i < x.size(); i++)
            if (std::abs(std::get<0>(x[i]) - std::get<0>(y[i])) > 1 || std::get<3>(x[i]) != std::get<3>(y[i])) return false;
    }
    return true;
}

// Rien n'est resté : chaque note a fini, chaque verrou est rendu.
bool tout_rendu(const std::vector<Evt>& v) {
    std::map<std::tuple<int, int, int, int>, int> tenus;
    for (const Evt& x : v) {
        const Evenement& e = x.e;
        if (e.sorte == Fait::NoteJouee) tenus[{0, e.tranche, e.note, 0}]++;
        if (e.sorte == Fait::NoteRelachee) tenus[{0, e.tranche, e.note, 0}]--;
        if (e.sorte == Fait::Reglage) tenus[{1, e.tranche, e.rang, e.id}] = 1;
        if (e.sorte == Fait::ReglageRendu) tenus[{1, e.tranche, e.rang, e.id}] = 0;
    }
    return std::all_of(tenus.begin(), tenus.end(), [](const auto& x) { return x.second == 0; });
}

}  // namespace

// ---- La promesse : le morceau des maquettes dure ce que disent ses cycles, à l'échantillon.

ESSAI(deroule_les_maquettes_durent_leurs_cycles) {
    for (const auto& [frequence, tempo] : {std::pair{48000.0, 124.0}, {44100.0, 124.0}, {96000.0, 87.3}, {48000.0, 174.0}, {48000.0, 120.0}}) {
        std::vector<Evt> reference;
        for (std::uint32_t bloc : {512u, 64u, 441u}) {
            Atelier a(frequence);
            les_maquettes(*a.morceau);
            regler(*a.morceau, MORCEAU, 0, id::morceau_tempo, tempo);
            VERIFIER(a.morceau->debut_de(0) == 0 && a.morceau->debut_de(3) == 40 && a.morceau->debut_de(6) == 72);
            a.charger();
            a.s->lire_deroule(0, 0);
            const std::int64_t fin = instant(72, frequence, tempo);
            a.jusqua(fin + 48000, bloc);
            VERIFIER(a.en_ordre && !a.s->place().lecture && tout_rendu(a.evts));
            VERIFIER_PROCHE(a.s->place().pas, 72 * 16, 0.001);       // l'échantillon d'après la fin exacte
            VERIFIER(a.s->place().deroule.pas == 8 * 16);
            // Chaque scène à sa mesure, puis l'arrêt ; et rien après lui que la scène que retrouve la boucle.
            std::size_t k = 0;
            int mesures = 0;
            std::int64_t arret = -1;
            for (const Evt& x : a.evts) {
                if (arret >= 0) VERIFIER(x.e.sorte == Fait::Scene && x.t == arret);
                if (x.e.sorte == Fait::Arret) arret = x.t;
                if (x.e.sorte != Fait::Scene || arret >= 0) continue;
                VERIFIER(k < SCENES_MAQUETTES.size() && x.e.rang == k && x.t == instant(mesures, frequence, tempo));
                mesures += SCENES_MAQUETTES[std::min<std::size_t>(k++, 5)];
            }
            VERIFIER(k == 6 && mesures == 72 && arret == fin);
            if (au_banc && bloc == 512)
                std::printf("    %g Hz, %g BPM : %zu événements, l'arrêt à l'échantillon %lld, attendu %lld\n", frequence, tempo, a.evts.size(),
                            static_cast<long long>(arret), static_cast<long long>(fin));
            // La taille des blocs n'y change rien.
            if (reference.empty()) reference = a.evts;
            VERIFIER(reference.size() > 3000);
            VERIFIER(std::equal(a.evts.begin(), a.evts.end(), reference.begin(), reference.end(), [](const Evt& x, const Evt& y) {
                return x.t == y.t && x.e.sorte == y.e.sorte && x.e.tranche == y.e.tranche && x.e.note == y.e.note && x.e.rang == y.e.rang && x.e.valeur == y.e.valeur;
            }));
        }
    }
}
SEQUENCE_AU_BANC(deroule_les_maquettes_durent_leurs_cycles)

// Chaque scène du déroulé joue ce que joue la boucle, lancée sur cette scène à la même place : mêmes notes, mêmes
// frappes, mêmes instants, le swing, le hasard, les pas décalés et les accords égrenés compris. Et partir d'une scène
// joue la fin du morceau entier.
ESSAI(deroule_chaque_scene_joue_ce_qu_elle_joue_seule) {
    const auto preparer = [](Atelier& a) {
        seq::Morceau& m = *a.morceau;
        les_maquettes(m);
        regler(m, MORCEAU, 0, id::morceau_tempo, 120);
        regler(m, MORCEAU, 0, id::morceau_swing, 61.5);
        regler(m, 0, 0, id::motif_egrenage, 23);
        for (int t = 0; t < 5; t++) regler(m, t, 0, id::motif_humain, 40);
        for (int k = 0; k < 64; k++) {
            regler(m, 2, k, id::pas_chance, 60);
            regler(m, MELODIE, k, id::pas_decalage, k % 3 == 0 ? -45 : 20);
            regler(m, BATTERIE, 2 * 64 + k, id::frappe_chance, 50);
            regler(m, BATTERIE, 2 * 64 + k, id::frappe_roulement, 1 + k % 3);
        }
        a.charger();
    };
    Atelier tout;
    preparer(tout);
    tout.s->lire_deroule(0, 0);
    jusqu_au_bout(tout, 80);
    VERIFIER(tout_rendu(tout.evts));
    std::size_t notes = 0;
    int debut = 0;
    for (std::size_t k = 0; k < SCENES_MAQUETTES.size(); k++) {
        const int duree = SCENES_MAQUETTES[k];
        // Près d'une frontière, un pas décalé tombe d'un côté ou de l'autre : on laisse un temps de chaque côté.
        const std::int64_t de = debut * MESURE + MESURE / 4, a = (debut + duree) * MESURE - MESURE / 4;
        const std::vector<Depart> joue = departs(tout.evts, de, a, debut * MESURE);
        Atelier seule;
        preparer(seule);
        seule.s->lancer_scene(static_cast<int>(k));
        seule.s->lire(debut);
        seule.jusqua(duree * MESURE, 512);
        VERIFIER(!joue.empty() && memes(joue, departs(seule.evts, MESURE / 4, duree * MESURE - MESURE / 4, 0)));
        Atelier depuis;
        preparer(depuis);
        depuis.s->lire_deroule(static_cast<int>(k), 0);
        VERIFIER(depuis.s->place().pas == debut * 16);
        jusqu_au_bout(depuis, 80);
        VERIFIER(memes(departs(tout.evts, de, 72 * MESURE, debut * MESURE), departs(depuis.evts, MESURE / 4, 72 * MESURE, 0)));
        notes += joue.size();
        debut += duree;
    }
    VERIFIER(notes > 2500);
}

// Un projet de la DS, ses scènes enchaînées : ce que joue la DS quand on y lance chaque scène pour la fin du cycle.
ESSAI(deroule_comme_la_ds_dont_on_lance_chaque_scene) {
    std::size_t notes = 0, scenes_jouees = 0;
    for (std::uint32_t g = 1; g <= 60; g++) {
        projet_t p = projet_au_hasard(g);
        Suite s(g + 5000);
        for (piste_t& t : p.pistes) {
            t.muet = 0;
            for (pas_t& x : t.pas) x.prob = x.prob < 100 ? 0 : 100;
            if (t.mode == ARP_HASARD) t.mode = 0;
        }
        p.batterie.muet = p.batterie.muets = 0;
        for (auto& f : p.batterie.pas)
            for (pas_t& x : f) x.prob = x.prob < 100 ? 0 : 100;
        int mesures = 0;
        for (int i = 0; i < p.nb_scenes; i++) mesures += p.scenes[i].cycle = static_cast<std::uint8_t>(s.entre(1, 5));
        p.depart = 2;
        // La DS part avec les coupures de la première scène, puis chacune se demande dans la dernière mesure de celle
        // d'avant. (La même deux fois de suite la relance : c'en est une autre ici.)
        projet_t q = p;
        projet_faire_jouer(&q, p.scenes[0].jouent);
        const double par_mesure = 96 * trames_par_impulsion(p);
        Partie partie;
        int debut = 0;
        for (int i = 0; i + 1 < p.nb_scenes; i++) {
            debut += p.scenes[i].cycle;
            partie.ordres.push_back({Ordre::scene, bloc_calme(p, static_cast<long>((debut - 0.5) * par_mesure / BLOC)), i + 1});
        }
        partie.blocs = blocs_des_mesures(p, mesures + 0.1);
        std::vector<Joue> ds = jouer_ds(q, partie);
        Atelier a(ds::FREQUENCE_DS);
        seq::remplir_depuis_ds(p, *a.morceau);
        a.charger();
        a.s->lire_deroule(0, 0);
        a.jusqua(static_cast<std::int64_t>((mesures + 0.5) * par_mesure), 512);
        VERIFIER(!a.s->place().lecture && tout_rendu(a.evts));
        std::vector<Joue> atelier = en_notes(a.evts, ds::FREQUENCE_DS);
        // La DS, elle, ne s'arrête pas là : on compare jusqu'à la fin.
        const double fin = mesures * par_mesure - 3;
        for (auto* v : {&ds, &atelier}) std::erase_if(*v, [fin](const Joue& j) { return j.t >= fin; });
        Ecart e;
        const std::string d = comparer(ds, atelier, 2, 2, e);
        if (!d.empty()) echec(__FILE__, __LINE__, "projet " + std::to_string(g) + " : " + d);
        notes += e.notes;
        scenes_jouees += p.nb_scenes;
    }
    if (au_banc) std::printf("    60 projets, %zu scènes enchaînées, %zu départs et fins, aucun écart\n", scenes_jouees, notes);
    VERIFIER(notes > 50000 && scenes_jouees > 200);
}
SEQUENCE_AU_BANC(deroule_comme_la_ds_dont_on_lance_chaque_scene)

// ---- Rien ne reste collé à une frontière.

ESSAI(deroule_une_note_passe_la_frontiere) {
    // Une note de six pas au dernier temps d'une scène, dans la suivante qui la fait taire : elle finit à son heure. Au
    // bout du morceau, elle finit avec lui.
    Atelier a;
    melodie(*a.morceau);
    pas(*a.morceau, 12, 60, 6);
    scenes(*a.morceau, {{1, "3"}, {1, "b"}, {1, "3"}});
    a.charger();
    a.s->lire_deroule(0, 0);
    jusqu_au_bout(a, 5);
    VERIFIER_TEXTE(dire(a.evts), "S0/0 +60/75 S1/100 -60/112.50 S2/200 +60/275 -60/300 ./300");
    // Liée au premier pas de la scène suivante, qui se tait : la liaison ne la retient pas.
    Atelier b;
    melodie(*b.morceau);
    pas(*b.morceau, 0, 64);
    regler(*b.morceau, MELODIE, 0, id::pas_glisse, 1);
    pas(*b.morceau, 12, 60, 4);
    scenes(*b.morceau, {{1, "3"}, {1, "b"}});
    b.charger();
    b.s->lire_deroule(0, 0);
    jusqu_au_bout(b, 5);
    VERIFIER_TEXTE(dire(b.evts, "+-."), "+64/0 -64/6.25 +60/75 -60/100 ./200");
}

ESSAI(deroule_un_verrou_passe_la_frontiere_sans_rester_colle) {
    // Le pas 14 verrouille ; la piste joue aussi au pas 4. La scène suivante la fait taire quatre mesures : le verrou
    // finit au pas 4, là où il aurait fini si elle avait joué. Elle revient : il se pose et se rend comme avant.
    const auto preparer = [](Atelier& a) {
        melodie(*a.morceau);
        pas(*a.morceau, 4, 60);
        pas(*a.morceau, 14, 62);
        a.morceau->verrouiller(MELODIE, 14, 0, id::filtre1_coupure, 800);
        kick(*a.morceau);
        scenes(*a.morceau, {{1, "3b"}, {4, "b"}, {1, "3"}});
        a.charger();
    };
    Atelier a;
    preparer(a);
    a.s->lire_deroule(0, 0);
    jusqu_au_bout(a, 8);
    VERIFIER_TEXTE(dire(a.evts, "=~."), "=/87.50 ~/125 =/587.50 ~/600 ./600");
    // Coupée à la main pendant que sa scène la joue : de même.
    Atelier b;
    preparer(b);
    regler(b, MORCEAU, 0, id::scene_cycle, 4);
    b.s->lire_deroule(0, 0);
    b.jusqua(95000, 512);
    regler(b, MELODIE, 0, id::tranche_muet, 1);
    b.jusqua(3 * MESURE, 512);
    VERIFIER_TEXTE(dire(b.evts, "=~+"), "+60/25 =/87.50 +62/87.50 ~/125");
    // Un fût : le verrou de son propre son, tenu d'une frappe à l'autre.
    Atelier c;
    kick(*c.morceau);
    c.morceau->verrouiller(BATTERIE, 0, 0, id::fut_corps_accord, 40);
    regler(*c.morceau, BATTERIE, 8, id::frappe_actif, 1);
    scenes(*c.morceau, {{1, "b"}, {3, "3"}});
    regler(*c.morceau, BATTERIE, 0, id::motif_longueur, 24);
    c.charger();
    c.s->lire_deroule(0, 0);
    jusqu_au_bout(c, 6);
    VERIFIER_TEXTE(dire(c.evts, "x=~."), "=/0 x/0 ~/50 x/50 ./400");
    // La boucle, elle, garde le sien, comme avant : le déroulé n'y change rien.
    Atelier d;
    preparer(d);
    d.s->lire(0);
    d.jusqua(MESURE / 2, 512);
    d.s->lancer_scene(1);
    d.jusqua(4 * MESURE, 512);
    VERIFIER_TEXTE(dire(d.evts, "=~."), "=/87.50");
}

ESSAI(deroule_un_accord_egrene_et_un_pas_en_avance) {
    // Un accord égrené au tout dernier pas : ce qui part dans la scène suivante finit aussi. Au bout du morceau, ce qui
    // partirait après la fin ne part pas.
    Atelier a;
    regler(*a.morceau, 0, 0, id::motif_sens, 4);
    regler(*a.morceau, 0, 0, id::motif_egrenage, 100);
    regler(*a.morceau, 0, 15, id::pas_actif, 1);
    scenes(*a.morceau, {{1, "0"}, {2, "b"}, {1, "0"}});
    a.charger();
    a.s->lire_deroule(0, 0);
    jusqu_au_bout(a, 6);
    VERIFIER(tout_rendu(a.evts));
    VERIFIER_TEXTE(dire(a.evts, "+."), "+60/93.75 +64/98.75 +67/103.75 +60/393.75 +64/398.75 ./400");
    // Le premier pas, tiré de 40 ms : il part avant sa scène, s'il y joue ; et avant la fin du morceau, il ne part pas.
    Atelier b;
    melodie(*b.morceau);
    pas(*b.morceau, 0, 60);
    pas(*b.morceau, 0, 48, 1, 1);
    melodie(*b.morceau, 1);
    for (int t : {1, MELODIE}) regler(*b.morceau, t, 0, id::pas_decalage, -40);
    scenes(*b.morceau, {{1, "1"}, {1, "3"}, {1, "13"}});
    b.charger();
    b.s->lire_deroule(0, 0);
    jusqu_au_bout(b, 5);
    VERIFIER_TEXTE(dire(b.evts, "S+."), "S0/0 +48/0 +60/98 S1/100 +48/198 +60/198 S2/200 ./300");
}

// ---- Ce qu'on lui fait pendant qu'il joue.

ESSAI(deroule_une_scene_lancee_a_la_main) {
    // Quatre scènes de 3, 6, 2 et 1 mesures ; un ordre à cet instant, puis l'ordre des scènes reprend.
    const auto lancer = [](int depart, double quand, std::vector<int> ordres) {
        Atelier a;
        kick(*a.morceau);
        scenes(*a.morceau, {{3, "b"}, {6, "b"}, {2, "b"}, {1, "b"}});
        regler(*a.morceau, MORCEAU, 0, id::morceau_depart, depart);
        a.charger();
        a.s->lire_deroule(0, 0);
        a.jusqua(static_cast<std::int64_t>(quand * MESURE), 512);
        for (int o : ordres) a.s->lancer_scene(o);
        jusqu_au_bout(a, 40);
        VERIFIER(tout_rendu(a.evts));
        return dire(a.evts, "S.");
    };
    VERIFIER_TEXTE(lancer(0, 50, {}), "S0/0 S1/300 S2/900 S3/1100 ./1200");
    VERIFIER_TEXTE(lancer(0, 0.5, {2}), "S0/0 S2/100 S3/300 ./400");                    // à la mesure
    VERIFIER_TEXTE(lancer(1, 4.5, {3}), "S0/0 S1/300 S3/700 ./800");                    // à ses quatre mesures
    VERIFIER_TEXTE(lancer(1, 7.5, {0}), "S0/0 S1/300 S0/900 S1/1200 S2/1800 S3/2000 ./2100");    // sa fin vient avant les huit
    VERIFIER_TEXTE(lancer(1, 0.5, {2}), "S0/0 S2/300 S3/500 ./600");                    // et avant les quatre
    VERIFIER_TEXTE(lancer(2, 3.5, {0}), "S0/0 S1/300 S0/900 S1/1200 S2/1800 S3/2000 ./2100");    // à la fin
    // Pendant la dernière : le morceau continue de là, au lieu de finir.
    VERIFIER_TEXTE(lancer(0, 11.5, {2}), "S0/0 S1/300 S2/900 S3/1100 S2/1200 S3/1400 ./1500");
    VERIFIER_TEXTE(lancer(2, 11.5, {3}), "S0/0 S1/300 S2/900 S3/1100 S3/1200 ./1300");
    // Redemandée, elle s'annule : l'ordre reprend. Celle qui n'existe pas ne fait rien.
    VERIFIER_TEXTE(lancer(0, 0.5, {2, 2}), "S0/0 S1/300 S2/900 S3/1100 ./1200");
    VERIFIER_TEXTE(lancer(0, 0.5, {7}), "S0/0 S1/300 S2/900 S3/1100 ./1200");
    // La même : elle repart de son début.
    VERIFIER_TEXTE(lancer(0, 0.5, {0}), "S0/0 S0/100 S1/400 S2/1000 S3/1200 ./1300");
}

ESSAI(deroule_une_partie_tenue_tourne) {
    // Deux scènes de 2 et 3 mesures, puis une d'une. « ordres » : à cet instant (en mesures), ce qu'on tient, ou la scène lancée.
    struct Ordre {
        double quand;
        int tenir, lancer = -1;
    };
    const auto jouer = [](const std::vector<Ordre>& ordres, double au_plus) {
        Atelier a;
        kick(*a.morceau);
        scenes(*a.morceau, {{2, "b"}, {3, "b"}, {1, "b"}});
        regler(*a.morceau, MORCEAU, 0, id::morceau_depart, 0);
        a.charger();
        a.s->lire_deroule(0, 0);
        for (const Ordre& o : ordres) {
            a.jusqua(static_cast<std::int64_t>(o.quand * MESURE), 512);
            if (o.lancer >= 0) a.s->lancer_scene(o.lancer);
            else a.s->tenir(o.tenir);
        }
        a.jusqua(static_cast<std::int64_t>(au_plus * MESURE) - 512, 512);
        return dire(a.evts, "S.");
    };
    VERIFIER_TEXTE(jouer({}, 9), "S0/0 S1/200 S2/500 ./600");
    // Celle qui joue, puis rendue : le morceau reprend son chemin à la fin de son cycle.
    VERIFIER_TEXTE(jouer({{0.5, 1}}, 9), "S0/0 S0/200 S0/400 S0/600 S0/800");
    VERIFIER_TEXTE(jouer({{0.5, 1}, {4.5, 0}}, 20), "S0/0 S0/200 S0/400 S1/600 S2/900 ./1000");
    // La dernière seulement : le morceau y va, et ne finit pas.
    VERIFIER_TEXTE(jouer({{0.5, 2}}, 9), "S0/0 S1/200 S2/500 S2/600 S2/700 S2/800");
    VERIFIER_TEXTE(jouer({{5.5, 1}, {7.5, 0}}, 20), "S0/0 S1/200 S2/500 S2/600 S2/700 ./800");
    // Une scène lancée à la main part quand même, et c'est elle qui tourne ensuite.
    VERIFIER_TEXTE(jouer({{0.5, 1}, {2.5, 0, 1}}, 10), "S0/0 S0/200 S1/300 S1/600 S1/900");
    // Ce qu'on en dit : elle se suit elle-même, sans avoir été demandée.
    Atelier a;
    kick(*a.morceau);
    scenes(*a.morceau, {{2, "b"}, {3, "b"}});
    a.charger();
    a.s->lire_deroule(0, 0);
    a.s->tenir(1);
    a.jusqua(MESURE / 2, 512);
    VERIFIER(a.s->place().deroule.suivante == 0 && !a.s->place().deroule.demandee && a.s->fin() > 1e9);
    // La boucle, elle, n'a pas de fin à tenir.
    a.s->lire(0);
    a.jusqua(8 * MESURE, 512);
    VERIFIER(a.s->place().lecture && a.s->place().scene == 0);
}

ESSAI(deroule_une_seule_scene_et_les_bords) {
    // Une seule scène : elle joue son cycle, puis s'arrête. Un départ ailleurs qu'au début ; plus loin que la scène ;
    // une scène qui n'existe pas.
    const auto lire = [](std::vector<std::pair<int, std::string>> s, int scene, int mesure) {
        Atelier a;
        kick(*a.morceau);
        scenes(*a.morceau, s);
        a.charger();
        a.s->lire_deroule(scene, mesure);
        const double depart = a.s->place().pas / 16;
        jusqu_au_bout(a, 40);
        return dire(a.evts, "Sx.") + " de " + std::to_string(static_cast<int>(depart));
    };
    VERIFIER_TEXTE(lire({{2, "b"}}, 0, 0), "S0/0 x/0 x/100 ./200 de 0");
    VERIFIER_TEXTE(lire({{1, ""}}, 0, 0), "S0/0 ./100 de 0");
    VERIFIER_TEXTE(lire({{3, "b"}, {2, "b"}}, 0, 2), "S0/0 x/0 S1/100 x/100 x/200 ./300 de 2");
    VERIFIER_TEXTE(lire({{3, "b"}, {2, "b"}}, 0, 99), "S0/0 x/0 S1/100 x/100 x/200 ./300 de 2");
    VERIFIER_TEXTE(lire({{3, "b"}, {2, "b"}}, 1, 0), "S1/0 x/0 x/100 ./200 de 3");
    VERIFIER_TEXTE(lire({{3, "b"}, {2, "b"}}, 2, 0), " de 0");
    // Un morceau neuf, sans rien y régler : sa scène de huit mesures. Sans morceau : rien.
    Atelier a;
    a.s->lire_deroule(0, 0);
    VERIFIER(!a.s->place().lecture);
    a.charger();
    a.s->lire_deroule(0, 0);
    jusqu_au_bout(a, 20);
    VERIFIER_TEXTE(dire(a.evts, "S."), "S0/0 ./800");
    // À la fin, la place reste à la fin ; relu, il repart du début ; en pleine lecture aussi.
    VERIFIER(a.s->place().pas == 128 && a.s->place().deroule.fini);
    a.s->lire_deroule(0, 0);
    a.jusqua(a.t + MESURE, 512);
    a.s->lire_deroule(0, 0);
    VERIFIER(a.s->place().pas == 0 && a.s->place().deroule.lecture && !a.s->place().deroule.fini);
}

ESSAI(deroule_l_arret_rend_la_boucle) {
    // La boucle a sa scène et ses coupures ; le déroulé passe, s'arrête en plein milieu : elle les retrouve.
    Atelier a;
    kick(*a.morceau);
    melodie(*a.morceau);
    melodie(*a.morceau, 1);
    pas(*a.morceau, 0, 60, 14);
    pas(*a.morceau, 0, 48, 1, 1);
    scenes(*a.morceau, {{1, "b"}, {4, "3"}, {1, "1"}});
    a.charger();
    a.s->lancer_scene(1);
    a.rendre(64);
    a.evts.clear();
    a.t = 0;
    a.s->lire_deroule(0, 0);
    a.jusqua(MESURE * 3 / 2, 512);
    regler(a, 1, 0, id::tranche_muet, 1);       // coupée pendant le déroulé : elle l'est aussi dans la boucle
    a.s->lancer_scene(2);                       // demandée, elle ne part pas
    a.s->arreter();
    const seq::Deroule la = a.s->place().deroule;
    VERIFIER(!la.lecture && !la.fini && la.scene == 1 && la.pas == 8 && la.mesures == 4);
    VERIFIER(a.s->place().scene == 1 && a.s->place().scene_suivante == -1);
    VERIFIER((a.s->jouent() & 0x1F) == 0x08);
    a.rendre(64);
    VERIFIER_TEXTE(dire(a.evts), "S0/0 x/0 S1/100 +60/100 -60/150 ./150");
    VERIFIER(a.evts.back().e.sorte == Fait::Scene && a.evts.back().e.rang == 1 && a.evts.back().e.valeur == a.s->jouent());
    // Rétablie, elle joue dans la boucle ; et la boucle ne s'arrête ni ne change de scène.
    regler(a, 1, 0, id::tranche_muet, 0);
    a.evts.clear();
    a.t = 0;
    a.s->lire(0);
    a.jusqua(9 * MESURE, 512);
    VERIFIER(a.s->place().lecture && a.s->place().scene == 1 && !a.s->place().deroule.lecture);
    VERIFIER(dire(a.evts, "S.") == "S1/0" && dire(a.evts, "+").find("+48/800") != std::string::npos);
    // « lire » pendant le déroulé : la boucle, avec son état à elle.
    a.s->lire_deroule(2, 0);
    a.rendre(64);
    VERIFIER((a.s->jouent() & 0x1F) == 0x02);
    a.s->lire(0);
    VERIFIER((a.s->jouent() & 0x1F) == 0x0A && a.s->place().scene == 1);
    // Un autre morceau : plus rien de celui-ci.
    VERIFIER(a.s->charger(a.morceau.get()) == a.morceau.get() && a.s->place().deroule == seq::Deroule{});
}

ESSAI(deroule_ce_qui_est_coupe_le_reste) {
    // Une piste coupée l'est dans toutes les scènes, jusqu'à ce qu'on la rétablisse. Une case de la scène qui joue
    // s'entend tout de suite. L'écoute seule l'emporte.
    Atelier a;
    kick(*a.morceau);
    melodie(*a.morceau);
    for (int k : {0, 4, 8, 12}) pas(*a.morceau, k, 60);
    regler(*a.morceau, MELODIE, 0, id::tranche_muet, 1);
    scenes(*a.morceau, {{1, "3b"}, {1, "3b"}, {2, "3b"}, {1, "b"}});
    a.charger();
    a.s->lire_deroule(0, 0);
    a.jusqua(MESURE * 9 / 4 + 100, 64);
    regler(a, MELODIE, 0, id::tranche_muet, 0);
    a.jusqua(MESURE * 11 / 4 + 100, 64);
    regler(a, MORCEAU, 2, id::scene_melodie, 0);
    regler(a, MORCEAU, 3, id::scene_melodie, 1);
    a.jusqua(MESURE * 13 / 4 + 100, 64);
    regler(a, MORCEAU, 2, id::scene_batterie, 0);
    regler(a, MORCEAU, 2, id::scene_melodie, 1);
    jusqu_au_bout(a, 5);
    VERIFIER_TEXTE(dire(a.evts, "x+."), "x/0 x/100 x/200 +60/250 +60/275 x/300 +60/350 +60/375 +60/400 x/400 +60/425 +60/450 +60/475 ./500");
    // Rétablir une piste que la scène ne joue pas ne la fait pas jouer.
    Atelier b;
    kick(*b.morceau);
    scenes(*b.morceau, {{2, "3"}});
    b.charger();
    b.s->lire_deroule(0, 0);
    regler(b, BATTERIE, 0, id::tranche_muet, 1);
    regler(b, BATTERIE, 0, id::tranche_muet, 0);
    b.jusqua(MESURE / 2, 512);
    regler(b, BATTERIE, 0, id::tranche_solo, 1);
    jusqu_au_bout(b, 5);
    VERIFIER_TEXTE(dire(b.evts, "x."), "x/100 ./200");
}

ESSAI(deroule_un_fut_isole_l_emporte_sur_la_scene) {
    // Le kick (fût 0) et la caisse (fût 1) à chaque mesure, une mélodie ; la première scène ne joue ni la batterie ni le
    // kick, la seconde joue tout. Le kick isolé s'entend dans les deux, seul ; relâché, chaque scène reprend la main.
    const auto fait = [](bool deroule) {
        Atelier a;
        kick(*a.morceau);
        regler(*a.morceau, BATTERIE, 64, id::frappe_actif, 1);
        melodie(*a.morceau);
        pas(*a.morceau, 0, 60);
        scenes(*a.morceau, {{3, "3"}, {2, "3b"}});
        regler(*a.morceau, MORCEAU, 0, id::scene_fut1, 0);
        // Isolé d'avance, dans le morceau : un projet le rouvre ainsi.
        regler(*a.morceau, BATTERIE, 0, id::fut_jeu_solo, 1);
        a.charger();
        if (!deroule) a.s->lancer_scene(0);
        if (deroule) a.s->lire_deroule(0, 0);
        else a.s->lire(0);
        std::string s;
        const auto jusqu = [&](double mesures) { a.jusqua(static_cast<std::int64_t>(mesures * static_cast<double>(MESURE)), 64); };
        jusqu(1.5);
        regler(a, BATTERIE, 0, id::fut_jeu_solo, 0);
        jusqu(2.5);
        regler(a, BATTERIE, 0, id::fut_jeu_solo, 1);
        if (!deroule) a.s->lancer_scene(1);
        jusqu(3.5);
        regler(a, BATTERIE, 0, id::fut_jeu_solo, 0);
        jusqu(4.5);
        for (const Evt& x : a.evts) {
            if (x.e.sorte != Fait::Frappe && x.e.sorte != Fait::NoteJouee) continue;
            s += (s.empty() ? "" : " ") + std::to_string(x.t / MESURE) + (x.e.sorte == Fait::NoteJouee ? "m" : x.e.rang == 0 ? "k" : "c");
        }
        return s;
    };
    for (bool deroule : {false, true}) VERIFIER_TEXTE(fait(deroule), "0k 1k 2m 3k 4m 4k 4c");
}

ESSAI(deroule_les_scenes_changent_pendant_qu_il_joue) {
    // Une durée raccourcie sous ce qui est déjà joué : la suivante part à la mesure qui vient. Rallongée : plus tard.
    // Des scènes retirées : la fin vient ; ajoutées : le morceau continue.
    const auto jouer = [](auto&& change) {
        Atelier a;
        kick(*a.morceau);
        scenes(*a.morceau, {{4, "b"}, {4, "b"}, {4, "b"}});
        a.charger();
        a.s->lire_deroule(0, 0);
        a.jusqua(MESURE * 5 / 2, 512);
        change(a);
        jusqu_au_bout(a, 60);
        return dire(a.evts, "S.");
    };
    VERIFIER_TEXTE(jouer([](Atelier& a) { regler(a, MORCEAU, 0, id::scene_cycle, 1); }), "S0/0 S1/300 S2/700 ./1100");
    VERIFIER_TEXTE(jouer([](Atelier& a) { regler(a, MORCEAU, 0, id::scene_cycle, 6); }), "S0/0 S1/600 S2/1000 ./1400");
    VERIFIER_TEXTE(jouer([](Atelier& a) { regler(a, MORCEAU, 0, id::morceau_nb_scenes, 1); }), "S0/0 ./400");
    VERIFIER_TEXTE(jouer([](Atelier& a) {
        regler(a, MORCEAU, 0, id::morceau_nb_scenes, 4);
        regler(a, MORCEAU, 3, id::scene_cycle, 1);
    }), "S0/0 S1/400 S2/800 S3/1200 ./1300");
    VERIFIER_TEXTE(jouer([](Atelier& a) {
        regler(a, MORCEAU, 0, id::scene_cycle, 1);
        regler(a, MORCEAU, 0, id::morceau_nb_scenes, 1);
    }), "S0/0 ./300");
    // Une scène demandée, puis retirée : elle ne part pas.
    VERIFIER_TEXTE(jouer([](Atelier& a) {
        a.s->lancer_scene(2);
        regler(a, MORCEAU, 0, id::morceau_nb_scenes, 2);
    }), "S0/0 S1/400 ./800");
    // Le tempo et la fréquence de la carte changent : les mesures restent les siennes.
    VERIFIER_TEXTE(jouer([](Atelier& a) { regler(a, MORCEAU, 0, id::morceau_tempo, 240); }), "S0/0 S1/325 S2/525 ./725");
    Atelier a;
    kick(*a.morceau);
    scenes(*a.morceau, {{2, "b"}, {1, "b"}});
    a.charger();
    a.s->lire_deroule(0, 0);
    a.jusqua(MESURE, 512);
    a.s->preparer(96000);
    a.jusqua(5 * MESURE + 1000, 512);
    VERIFIER_TEXTE(dire(a.evts, "S."), "S0/0 S1/300 ./500");
}

ESSAI(deroule_suit_une_scene_deplacee) {
    // Quatre scènes de 4, 3, 2 et 1 mesures, à leurs durées près reconnaissables ; à la mesure et demie de la deuxième, un
    // ordre. La lecture reste sur la scène qui joue, à sa mesure ; ce qui la suit est ce que dit le nouvel ordre.
    const auto jouer = [](auto&& change) {
        Atelier a;
        kick(*a.morceau);
        scenes(*a.morceau, {{4, "b"}, {3, "b"}, {2, "b"}, {1, "b"}});
        a.charger();
        a.s->lire_deroule(0, 0);
        a.jusqua(MESURE * 11 / 2, 512);
        const seq::Deroule avant = a.s->place().deroule;
        change(a);
        const seq::Deroule apres = a.s->place().deroule;
        VERIFIER(avant.pas == apres.pas);
        jusqu_au_bout(a, 60);
        VERIFIER(tout_rendu(a.evts));
        return dire(a.evts, "S.");
    };
    // Elle passe la première : les trois autres suivent, celle d'avant comprise.
    VERIFIER_TEXTE(jouer([](Atelier& a) { VERIFIER(a.s->deplacer_scene(1, 0, 4)); }), "S0/0 S1/400 S1/700 S2/1100 S3/1300 ./1400");
    // La dernière : le morceau finit avec elle.
    VERIFIER_TEXTE(jouer([](Atelier& a) { VERIFIER(a.s->deplacer_scene(1, 3, 4)); }), "S0/0 S1/400 ./700");
    // Une autre lui passe devant, puis derrière : son rang change, pas elle.
    VERIFIER_TEXTE(jouer([](Atelier& a) { VERIFIER(a.s->deplacer_scene(3, 0, 4)); }), "S0/0 S1/400 S3/700 ./900");
    VERIFIER_TEXTE(jouer([](Atelier& a) { VERIFIER(a.s->deplacer_scene(0, 3, 4)); }), "S0/0 S1/400 S1/700 S2/900 S3/1000 ./1400");
    // Une scène insérée avant elle (la dernière place y va), une autre retirée : elle joue toujours.
    VERIFIER_TEXTE(jouer([](Atelier& a) { VERIFIER(a.s->deplacer_scene(7, 0, 5)); }), "S0/0 S1/400 S3/700 S4/900 ./1000");
    VERIFIER_TEXTE(jouer([](Atelier& a) { VERIFIER(a.s->deplacer_scene(0, 7, 3)); }), "S0/0 S1/400 S1/700 S2/900 ./1000");
    // Retirée elle-même : la suivante prend sa place, et y finit ses deux mesures.
    VERIFIER_TEXTE(jouer([](Atelier& a) { VERIFIER(a.s->deplacer_scene(1, 7, 3)); }), "S0/0 S1/400 S2/600 ./700");
    // Celle qui attend est la même après, ou n'attend plus si elle est retirée.
    VERIFIER_TEXTE(jouer([](Atelier& a) {
        a.s->lancer_scene(3);
        VERIFIER(a.s->deplacer_scene(3, 0, 4) && a.s->place().scene_suivante == 0);
    }), "S0/0 S1/400 S0/600 S1/700 S2/1100 S3/1400 ./1600");
    VERIFIER_TEXTE(jouer([](Atelier& a) {
        a.s->lancer_scene(3);
        VERIFIER(a.s->deplacer_scene(3, 7, 3) && a.s->place().scene_suivante == -1);
    }), "S0/0 S1/400 S2/700 ./900");
    // Une place qui n'existe pas : rien.
    VERIFIER_TEXTE(jouer([](Atelier& a) { VERIFIER(!a.s->deplacer_scene(1, 16, 4) && !a.s->deplacer_scene(-1, 0, 4)); }), "S0/0 S1/400 S2/700 S3/900 ./1000");
    // À l'arrêt : là où le morceau s'est arrêté, et la scène que la boucle retrouve.
    Atelier a;
    kick(*a.morceau);
    scenes(*a.morceau, {{4, "b"}, {3, "3"}, {2, "b"}});
    a.charger();
    a.s->lancer_scene(1);
    a.s->lire_deroule(2, 1);
    a.rendre(512);
    VERIFIER(a.s->deplacer_scene(1, 0, 3));
    a.s->arreter();
    VERIFIER(a.s->place().scene == 0 && a.s->place().deroule.scene == 2 && (a.s->jouent() & 0x1F) == 0x08);
    VERIFIER(a.s->deplacer_scene(2, 0, 3) && a.s->place().scene == 1 && a.s->place().deroule.scene == 0);
}

ESSAI(deroule_dit_ou_il_en_est) {
    Atelier a;
    kick(*a.morceau);
    scenes(*a.morceau, {{2, "b"}, {6, "b"}, {3, "b"}});
    a.charger();
    VERIFIER(a.s->place().deroule == seq::Deroule{});
    a.s->lire(0);
    a.jusqua(MESURE, 512);
    VERIFIER(a.s->place().deroule == seq::Deroule{});       // la boucle n'en dit rien
    const auto la = [&a](double mesures) {
        const std::int64_t debut = a.t;
        a.jusqua(debut + static_cast<std::int64_t>(mesures * MESURE), 64);
        const seq::Deroule d = a.s->place().deroule;
        char c[120];
        std::snprintf(c, sizeof c, "%s scène %d, %g pas sur %d mesures, puis %d%s dans %d", d.lecture ? "joue" : (d.fini ? "fini" : "arrêté"), d.scene, d.pas,
                      d.mesures, d.suivante, d.demandee ? " demandée" : "", d.reste);
        return std::string(c);
    };
    a.s->lire_deroule(0, 0);
    VERIFIER_TEXTE(la(0), "joue scène 0, 0 pas sur 2 mesures, puis 1 dans 2");
    VERIFIER_TEXTE(la(1.5), "joue scène 0, 24 pas sur 2 mesures, puis 1 dans 1");
    VERIFIER_TEXTE(la(0.75), "joue scène 1, 4 pas sur 6 mesures, puis 2 dans 6");
    regler(a, MORCEAU, 0, id::morceau_depart, 1);
    a.s->lancer_scene(0);
    VERIFIER_TEXTE(la(0), "joue scène 1, 4 pas sur 6 mesures, puis 0 demandée dans 4");
    VERIFIER(a.s->place().scene_suivante == 0);
    a.s->lancer_scene(0);
    VERIFIER_TEXTE(la(4), "joue scène 1, 68 pas sur 6 mesures, puis 2 dans 2");
    a.s->lancer_scene(1);       // ses huit mesures viendraient après sa fin
    VERIFIER_TEXTE(la(0), "joue scène 1, 68 pas sur 6 mesures, puis 1 demandée dans 2");
    a.s->lancer_scene(1);
    VERIFIER_TEXTE(la(4), "joue scène 2, 36 pas sur 3 mesures, puis -1 dans 1");
    VERIFIER_TEXTE(la(1), "fini scène 2, 48 pas sur 3 mesures, puis -1 dans 0");
    a.s->lire_deroule(1, 3);
    VERIFIER_TEXTE(la(0.25), "joue scène 1, 52 pas sur 6 mesures, puis 2 dans 3");
    a.s->arreter();
    VERIFIER_TEXTE(la(0), "arrêté scène 1, 52 pas sur 6 mesures, puis 2 dans 3");
}
