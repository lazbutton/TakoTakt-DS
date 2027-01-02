// TakoTakt Atelier : deux cent cinquante-six pas, seize scènes, un son et un tempo par scène (S730, S831), au séquenceur. Les
// lettres E à P et la reprise d'une boucle dans les siennes ; le tempo d'une scène, à la place exacte de son premier temps ; ce que retient
// une scène, ce que le pas lui prend et lui rend, et ce qu'il en reste quand elle s'en va.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <map>
#include <string>
#include <tuple>
#include <utility>
#include <vector>

#include "essai.h"
#include "registre_gen.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;

namespace {

constexpr int BASSE = 1, BATTERIE = 4, MORCEAU = 255, KIT = 9;
constexpr std::int64_t MESURE = 96000;      // à 120 BPM et 48 kHz

// Une basse dont chaque lettre joue sa note, à son premier pas.
void les_lettres(Atelier& a, int depart, int longueur) {
    for (int v = 0; v < seq::VARIATIONS; v++) {
        VERIFIER(regler(*a.morceau, BASSE, 16 * v, id::pas_actif, 1));
        regler(*a.morceau, BASSE, 16 * v, id::pas_note, 60 + v);
    }
    regler(*a.morceau, BASSE, 0, id::motif_sens, 5);
    regler(*a.morceau, BASSE, 0, id::motif_suit, 0);
    regler(*a.morceau, BASSE, 0, id::motif_depart, depart);
    regler(*a.morceau, BASSE, 0, id::motif_longueur, longueur);
}
std::string lettres(const std::vector<Evt>& v, int mesures, int tranche = BASSE) {
    std::string s(static_cast<std::size_t>(mesures), '.');
    for (const Evt& x : v)
        if ((x.e.sorte == Fait::NoteJouee || x.e.sorte == Fait::Frappe) && x.e.tranche == tranche && x.t < mesures * MESURE)
            s[static_cast<std::size_t>(x.t / MESURE)] = static_cast<char>('A' + (x.e.sorte == Fait::Frappe ? static_cast<int>(std::lround(x.e.valeur)) - 100 : x.e.note - 60));
    return s;
}

// Des scènes de ces durées, chacune à son tempo (0 : celui du morceau).
void scenes(seq::Morceau& m, const std::vector<std::pair<int, double>>& s) {
    VERIFIER(regler(m, MORCEAU, 0, id::morceau_nb_scenes, static_cast<double>(s.size())));
    for (std::size_t i = 0; i < s.size(); i++) {
        regler(m, MORCEAU, static_cast<int>(i), id::scene_cycle, s[i].first);
        regler(m, MORCEAU, static_cast<int>(i), id::scene_tempo, s[i].second);
    }
}
std::string departs_de_scene(const std::vector<Evt>& v) {
    std::string s;
    for (const Evt& x : v) {
        if (x.e.sorte == Fait::Scene) s += (s.empty() ? "S" : " S") + std::to_string(x.e.rang) + "/" + std::to_string(x.t);
        if (x.e.sorte == Fait::Arret) return s + " ./" + std::to_string(x.t);
    }
    return s;
}
std::string en_clair(const Evt& x) {
    const Evenement& e = x.e;
    char c[200];
    std::snprintf(c, sizeof c, "%lld : %d, piste %d, note %d, rang %d, id %d, valeur %.9g, fraction %.6f, impulsion %.6f, frappe %d/%d", static_cast<long long>(x.t),
                  static_cast<int>(e.sorte), e.tranche, e.note, e.rang, e.id, e.valeur, e.fraction, e.impulsion, e.coup, e.coups);
    return c;
}

// Ce que chaque tranche tient d'autre que ses propres réglages, à cet instant compris.
using Tenus = std::map<std::tuple<int, int, int>, double>;
Tenus tenus(const std::vector<Evt>& v, std::int64_t a = std::numeric_limits<std::int64_t>::max()) {
    Tenus t;
    for (const Evt& x : v) {
        if (x.t > a) break;
        if (x.e.sorte == Fait::Reglage) t[{x.e.tranche, x.e.rang, x.e.id}] = x.e.valeur;
        if (x.e.sorte == Fait::ReglageRendu) t.erase({x.e.tranche, x.e.rang, x.e.id});
    }
    return t;
}
// La coupure de la basse, mesure après mesure ou à ces instants ; « . » : la sienne.
std::string coupure(const std::vector<Evt>& v, const std::vector<double>& mesures) {
    std::string s;
    for (const double m : mesures) {
        const Tenus t = tenus(v, static_cast<std::int64_t>(m * MESURE));
        const auto la = t.find({BASSE, 0, id::filtre1_coupure});
        s += (s.empty() ? "" : " ") + (la == t.end() ? std::string(".") : std::to_string(static_cast<int>(la->second)));
    }
    return s;
}
bool retenir(Atelier& a, int scene, double hertz, int tranche = BASSE) { return a.morceau->retenir(scene, static_cast<std::uint8_t>(tranche), 0, id::filtre1_coupure, hertz); }

// Un morceau où tout peut se jouer de travers : huit pistes, des pas en avance et en retard, des roulements, un swing.
void morceau_au_hasard(seq::Morceau& m, Suite& s) {
    regler(m, MORCEAU, 0, id::morceau_tempo, s.entre(700, 1800) / 10.0);
    regler(m, MORCEAU, 0, id::morceau_swing, s.une_sur(3) ? 50 : s.entre(50, 75));
    std::vector<std::pair<int, double>> l;
    for (int i = 0; i < 4; i++) l.emplace_back(1, s.une_sur(3) ? 0 : s.entre(40, 240));
    scenes(m, l);
    regler(m, KIT, 0, id::piste_sorte, 1);
    for (const int t : LES_PISTES) {
        const bool kit = t == KIT || t == BATTERIE;
        regler(m, t, 0, id::motif_longueur, s.une_sur(3) ? s.entre(1, 128) : 16);
        regler(m, t, 0, id::motif_depart, s.entre(0, seq::VARIATIONS - 1));
        regler(m, t, 0, id::motif_humain, s.une_sur(2) ? s.entre(0, 100) : 0);
        regler(m, t, 0, id::motif_egrenage, s.une_sur(3) ? s.entre(1, 80) : 0);
        for (int r = 0; r < (kit ? seq::FUTS : 1) * seq::PAS; r++) {
            if (s.une_sur(kit ? 3 : 2)) continue;
            regler(m, t, r, kit ? id::frappe_actif : id::pas_actif, 1);
            regler(m, t, r, kit ? id::frappe_roulement : id::pas_roulement, s.une_sur(4) ? s.entre(2, 4) : 1);
            regler(m, t, r, kit ? id::frappe_decalage : id::pas_decalage, s.une_sur(3) ? s.entre(-125, 125) : 0);
            if (!kit) regler(m, t, r, id::pas_duree, s.entre(1, 6));
            const auto n = kit ? seq::numero_de_la_frappe(t, r) : static_cast<std::uint16_t>(r);
            if (s.une_sur(4)) VERIFIER(m.verrouiller(static_cast<std::uint8_t>(t), n, 1, id::saturation_gain, s.entre(1, 20)));
        }
        for (int i = 0; i < 4; i++)
            if (s.une_sur(2)) VERIFIER(m.retenir(i, static_cast<std::uint8_t>(t), 1, id::saturation_gain, s.entre(21, 24)));
    }
}

}  // namespace

ESSAI(scenes_seize_lettres_et_la_reprise) {
    const auto jouer = [](int depart, int longueur) {
        Atelier a;
        les_lettres(a, depart, longueur);
        a.charger();
        a.s->lire(0);
        a.jusqua(9 * MESURE, 512);
        return lettres(a.evts, 9);
    };
    // Soixante-quatre pas au plus : dans la moitié où elle commence. De D elle passe à A, comme avant qu'il y ait E.
    VERIFIER_TEXTE(jouer(3, 32), "DADADADAD");
    VERIFIER_TEXTE(jouer(2, 64), "CDABCDABC");
    VERIFIER_TEXTE(jouer(4, 16), "EEEEEEEEE");
    VERIFIER_TEXTE(jouer(7, 32), "HEHEHEHEH");
    VERIFIER_TEXTE(jouer(5, 64), "FGHEFGHEF");
    VERIFIER_TEXTE(jouer(8, 16), "IIIIIIIII");
    VERIFIER_TEXTE(jouer(11, 32), "LILILILIL");
    VERIFIER_TEXTE(jouer(15, 48), "PMNPMNPMN");
    // Plus longue : dans les huit où elle commence. De H elle passe à A, comme avant qu'il y ait I.
    VERIFIER_TEXTE(jouer(0, 128), "ABCDEFGHA");
    VERIFIER_TEXTE(jouer(3, 128), "DEFGHABCD");
    VERIFIER_TEXTE(jouer(6, 80), "GHABCGHAB");
    VERIFIER_TEXTE(jouer(8, 128), "IJKLMNOPI");
    VERIFIER_TEXTE(jouer(14, 80), "OPIJKOPIJ");
    // Une boucle n'en a jamais plus : le registre le dit, et le rang des frappes d'un kit compte là-dessus (futs.h).
    for (const std::uint16_t i : {id::motif_longueur, id::fut_jeu_longueur}) VERIFIER(reg::trouver(i)->max == seq::PAS_PAR_TOUR);

    // Le tout dernier pas : son numéro tient, et ce qu'il verrouille se rend.
    Atelier der;
    regler(*der.morceau, BASSE, 255, id::pas_actif, 1);
    regler(*der.morceau, BASSE, 0, id::motif_suit, 0);
    regler(*der.morceau, BASSE, 0, id::motif_depart, 15);
    VERIFIER(der.morceau->verrouiller(BASSE, 255, 0, id::filtre1_coupure, 700));
    der.charger();
    der.s->lire(0);
    der.jusqua(MESURE, 512);
    VERIFIER(std::any_of(der.evts.begin(), der.evts.end(), [](const Evt& x) { return x.e.sorte == Fait::NoteJouee && x.e.pas == 256; }));
    VERIFIER(tenus(der.evts) == (Tenus{{{BASSE, 0, id::filtre1_coupure}, 700}}));
    VERIFIER(der.s->deverrouiller(BASSE, 255, 0, id::filtre1_coupure));
    der.rendre(512);
    VERIFIER(tenus(der.evts).empty());

    // Un fût dont la boucle dépasse sa moitié y va seul : les autres restent dans la leur. Ses frappes d'après la
    // soixante-quatrième sont à la suite des cinq cent douze d'avant.
    Atelier k;
    for (int v = 0; v < seq::VARIATIONS; v++)
        for (const int f : {0, 5}) {
            const int r = seq::rang_de_la_frappe(f, 16 * v);
            VERIFIER(r == v / 4 * 512 + f * 64 + 16 * (v % 4));
            VERIFIER(seq::fut_du_rang(r) == f && seq::pas_du_rang(r) == 16 * v);
            VERIFIER(regler(*k.morceau, BATTERIE, r, id::frappe_actif, 1));
            regler(*k.morceau, BATTERIE, r, id::frappe_velocite, 100 + v);
        }
    regler(*k.morceau, BATTERIE, 0, id::motif_longueur, 32);
    regler(*k.morceau, BATTERIE, 0, id::motif_depart, 3);
    regler(*k.morceau, BATTERIE, 5, id::fut_jeu_longueur, 128);
    k.charger();
    k.s->lire(0);
    k.jusqua(6 * MESURE, 512);
    const auto du_fut = [&k](int f) {
        std::vector<Evt> v;
        for (const Evt& x : k.evts)
            if (x.e.sorte == Fait::Frappe && x.e.rang == f) v.push_back(x);
        return lettres(v, 6, BATTERIE);
    };
    VERIFIER_TEXTE(du_fut(0), "DADADA");
    VERIFIER_TEXTE(du_fut(5), "DEFGHA");

    // Une lettre lancée à la main, ou par une case : E à P aussi ; au-delà, rien.
    Atelier m;
    les_lettres(m, 0, 16);
    m.charger();
    m.s->lire(0);
    m.jusqua(MESURE / 2, 512);
    m.s->lancer_variation(BASSE, 15);
    m.jusqua(MESURE * 3 / 2, 512);
    m.s->lancer_case(BASSE, 4);
    VERIFIER(m.s->place().cases[BASSE].attend == 4);
    m.jusqua(MESURE * 5 / 2, 512);
    m.s->lancer_variation(BASSE, 16);
    m.s->lancer_case(BASSE, seq::Sequenceur::SILENCE);
    m.jusqua(MESURE * 7 / 2, 512);
    m.s->lancer_case(BASSE, 10);
    m.jusqua(5 * MESURE, 512);
    VERIFIER_TEXTE(lettres(m.evts, 5), "APE.K");
}

ESSAI(scenes_seize_dans_le_deroule) {
    Atelier a;
    les_lettres(a, 0, 16);
    std::vector<std::pair<int, double>> l(16, {1, 0});
    scenes(*a.morceau, l);
    for (int i = 0; i < 16; i++) VERIFIER(regler(*a.morceau, MORCEAU, i, id::scene_variation_basse, 1 + i));
    VERIFIER(!regler(*a.morceau, MORCEAU, 16, id::scene_cycle, 1));
    a.charger();
    a.s->lire_deroule(0, 0);
    while (a.s->place().lecture && a.t < 20 * MESURE) a.rendre(512);
    a.rendre(512);
    VERIFIER_TEXTE(lettres(a.evts, 16), "ABCDEFGHIJKLMNOP");
    VERIFIER_TEXTE(departs_de_scene(a.evts).substr(0, 5), "S0/0 ");
    VERIFIER(a.evts.back().t <= 16 * MESURE);
}

// ---- Le tempo ----------------------------------------------------------------------------------------------------------------

ESSAI(scenes_a_leur_tempo) {
    // 120, puis 90 deux mesures, 240, et 40 (sous quoi rien ne descend) : chacune part où finit celle d'avant.
    const std::string attendu = "S0/0 S1/96000 S2/352000 S3/400000 ./688000";
    for (const std::uint32_t bloc : {37U, 64U, 480U, 4096U}) {
        Atelier a;
        les_lettres(a, 0, 16);
        for (int k = 0; k < 16; k++) regler(*a.morceau, BASSE, k, id::pas_actif, 1);
        scenes(*a.morceau, {{1, 0}, {2, 90}, {1, 240}, {1, 3}});
        a.charger();
        a.s->lire_deroule(0, 0);
        while (a.s->place().lecture && a.t < 900000) a.rendre(bloc);
        a.rendre(bloc);
        VERIFIER_TEXTE(departs_de_scene(a.evts), attendu);
        // Chaque double croche où elle doit être : la troisième mesure est au tempo de sa scène.
        std::vector<std::int64_t> notes;
        for (const Evt& x : a.evts)
            if (x.e.sorte == Fait::NoteJouee) notes.push_back(x.t);
        VERIFIER(notes.size() == 80);
        const std::array<std::pair<std::int64_t, int>, 5> MESURES = {{{0, 6000}, {96000, 8000}, {224000, 8000}, {352000, 3000}, {400000, 18000}}};
        for (std::size_t i = 0; i < notes.size() && notes.size() == 80; i++)
            VERIFIER(std::abs(notes[i] - (MESURES[i / 16].first + static_cast<std::int64_t>(i % 16) * MESURES[i / 16].second)) <= 1);
    }
    // Partir de la troisième scène, ou en lancer une : son tempo à elle. À l'arrêt, celui de la scène choisie se dit déjà.
    Atelier b;
    les_lettres(b, 0, 16);
    scenes(*b.morceau, {{1, 0}, {2, 90}, {1, 240}});
    b.charger();
    VERIFIER(b.s->place().tempo == 120);
    b.s->lire_deroule(2, 0);
    VERIFIER(b.s->place().tempo == 240);
    b.jusqua(60000, 512);
    // La fin d'un déroulé garde le tempo de sa dernière scène : ce qui sonne encore finit comme il a commencé.
    VERIFIER(!b.s->place().lecture && b.s->place().tempo == 240 && departs_de_scene(b.evts).ends_with("./48000"));
    b.s->lancer_scene(1);
    VERIFIER(b.s->place().tempo == 90);
    b.s->lire(0);
    b.jusqua(b.t + 1000, 512);
    b.s->lancer_scene(0);
    b.jusqua(b.t + 128000, 512);
    VERIFIER(b.s->place().tempo == 120 && b.s->place().scene == 0);
    // Le tempo du morceau, ou celui de la scène qui joue, bouge pendant qu'elle joue : tout de suite.
    regler(b, MORCEAU, 0, id::morceau_tempo, 100);
    VERIFIER(b.s->place().tempo == 100);
    regler(b, MORCEAU, 0, id::scene_tempo, 60);
    VERIFIER(b.s->place().tempo == 60 && b.s->par_impulsion() == 48000.0 / 24);
    regler(b, MORCEAU, 1, id::scene_tempo, 200);
    VERIFIER(b.s->place().tempo == 60);
    regler(b, MORCEAU, 0, id::scene_tempo, 0);
    VERIFIER(b.s->place().tempo == 100);
    // Une horloge reçue l'emporte, et rend le sien à la scène quand elle s'en va.
    b.s->mener(48000.0 * 60 / (130 * 24), 130);
    b.s->lancer_scene(1);
    b.jusqua(b.t + 200000, 512);
    VERIFIER(b.s->place().scene == 1 && b.s->place().tempo == 130 && std::abs(b.s->par_impulsion() - 48000.0 * 60 / (130 * 24)) < 1e-9);
    b.s->mener(0, 0);
    VERIFIER(b.s->place().tempo == 200);

    // La mesure comptée avant un départ l'est au tempo de la scène d'où l'on part.
    Atelier d;
    les_lettres(d, 0, 16);
    scenes(*d.morceau, {{1, 0}, {1, 60}});
    d.charger();
    d.s->metronome(false, true, 1);
    d.s->lire_deroule(1, 0);
    d.jusqua(5 * MESURE, 512);
    std::int64_t premiere = -1;
    for (const Evt& x : d.evts)
        if (x.e.sorte == Fait::NoteJouee && premiere < 0) premiere = x.t;
    VERIFIER(premiere == 192000);
}

ESSAI(scenes_la_taille_des_blocs_ne_change_rien) {
    std::size_t evenements = 0;
    for (std::uint32_t graine = 1; graine <= 12; graine++) {
        std::vector<Evt> temoin;
        for (const std::uint32_t bloc : {512U, 61U, 3000U}) {
            Suite s(graine * 71);
            Atelier a;
            morceau_au_hasard(*a.morceau, s);
            a.charger();
            a.s->lire_deroule(0, 0);
            while (a.s->place().lecture && a.t < 48000 * 30) a.rendre(bloc);
            a.rendre(3000);
            VERIFIER(a.en_ordre && a.s->oublies() == 0 && a.s->retenus() == 0 && !a.s->place().lecture);
            if (temoin.empty()) {
                temoin = a.evts;
                evenements += temoin.size();
                continue;
            }
            // Ce qui tombe au même instant n'a pas d'ordre promis : trié avant de comparer.
            std::vector<std::string> x, y;
            for (const Evt& e : temoin) x.push_back(en_clair(e));
            for (const Evt& e : a.evts) y.push_back(en_clair(e));
            std::sort(x.begin(), x.end());
            std::sort(y.begin(), y.end());
            for (std::size_t i = 0; i < std::max(x.size(), y.size()); i++)
                if (i >= x.size() || i >= y.size() || x[i] != y[i]) {
                    echec(__FILE__, __LINE__, "morceau " + std::to_string(graine) + ", blocs de " + std::to_string(bloc) + " : « " + (i < y.size() ? y[i] : "rien") + " », et par 512 « " + (i < x.size() ? x[i] : "rien") + " »");
                    break;
                }
        }
    }
    VERIFIER(evenements > 5000);
}

// ---- Le son ------------------------------------------------------------------------------------------------------------------

ESSAI(scenes_un_son_chacune) {
    // La première ne dit rien ; la deuxième 800 Hz ; la troisième 2000 ; la quatrième rien.
    const auto preparer = [](Atelier& a) {
        les_lettres(a, 0, 16);
        scenes(*a.morceau, {{1, 0}, {1, 0}, {1, 0}, {1, 0}});
        VERIFIER(retenir(a, 1, 800) && retenir(a, 2, 2000));
        a.charger();
    };
    Atelier a;
    preparer(a);
    a.s->lire_deroule(0, 0);
    a.jusqua(9 * MESURE / 2, 512);
    VERIFIER_TEXTE(coupure(a.evts, {0, 0.999, 1, 1.9999, 2, 2.9999, 3, 4.4}), ". . 800 800 2000 2000 . .");
    // Le réglage est dit avant les notes de son premier temps.
    for (const Evt& x : a.evts) {
        if (x.t < MESURE) continue;
        VERIFIER(x.e.sorte != Fait::NoteJouee);
        if (x.e.sorte == Fait::Reglage) break;
    }

    // Le pas l'emporte sur la scène, puis le lui rend ; et le garde si elle s'en va pendant qu'il le tient.
    Atelier b;
    les_lettres(b, 0, 16);
    for (const int k : {4, 8, 12}) regler(*b.morceau, BASSE, k, id::pas_actif, 1);
    b.morceau->verrouiller(BASSE, 4, 0, id::filtre1_coupure, 5000);
    b.morceau->verrouiller(BASSE, 12, 0, id::filtre1_coupure, 6000);
    scenes(*b.morceau, {{1, 0}, {1, 0}, {1, 0}});
    VERIFIER(retenir(b, 0, 800) && retenir(b, 1, 900));
    b.charger();
    b.s->lire_deroule(0, 0);
    b.jusqua(3 * MESURE - 1, 512);
    VERIFIER_TEXTE(coupure(b.evts, {0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75}), "800 5000 800 6000 900 5000 900 6000 . 5000 . 6000");

    // La boucle : la scène choisie, à l'arrêt déjà ; une autre lancée, au premier temps ; on règle pendant qu'elle joue.
    Atelier c;
    preparer(c);
    c.rendre(512);
    VERIFIER(tenus(c.evts).empty());
    c.s->lancer_scene(1);
    c.rendre(512);
    VERIFIER_TEXTE(coupure(c.evts, {9}), "800");
    c.s->lire(0);
    c.jusqua(c.t + MESURE / 2, 512);
    c.s->lancer_scene(2);
    c.jusqua(c.t + MESURE, 512);
    VERIFIER_TEXTE(coupure(c.evts, {9}), "2000");
    VERIFIER(c.s->retenir(2, BASSE, 0, id::filtre1_coupure, 2500) && c.s->retenir(1, BASSE, 0, id::filtre1_coupure, 700));
    c.rendre(512);
    VERIFIER_TEXTE(coupure(c.evts, {9}), "2500");
    c.s->arreter();
    c.rendre(512);
    VERIFIER_TEXTE(coupure(c.evts, {9}), "2500");
    VERIFIER(c.s->oublier(2, BASSE, 0, id::filtre1_coupure) && !c.s->oublier(2, BASSE, 0, id::filtre1_coupure));
    c.rendre(512);
    VERIFIER(tenus(c.evts).empty());
    // Une case lancée pour la piste seule n'en prend que la lettre.
    c.s->lire(0);
    c.s->lancer_case(BASSE, 1);
    c.jusqua(c.t + 2 * MESURE, 512);
    VERIFIER(tenus(c.evts).empty());
    // Une scène déplacée emmène son son ; retirée, celle qui prend sa place dit le sien.
    c.s->lancer_scene(1);
    c.jusqua(c.t + 2 * MESURE, 512);
    VERIFIER_TEXTE(coupure(c.evts, {99}), "700");
    VERIFIER(c.s->deplacer_scene(1, 3, 4));
    c.rendre(512);
    VERIFIER(c.s->place().scene == 3);
    VERIFIER_TEXTE(coupure(c.evts, {99}), "700");
    VERIFIER(c.s->deplacer_scene(3, 15, 3));
    c.rendre(512);
    VERIFIER(tenus(c.evts).empty());

    // Un effet change de place pendant que la scène tient son gain : l'ancienne place se rend, la neuve le prend.
    Atelier e;
    les_lettres(e, 0, 16);
    VERIFIER(e.morceau->retenir(0, BASSE, 1, id::saturation_gain, 12));
    e.charger();
    e.rendre(64);
    VERIFIER(tenus(e.evts) == (Tenus{{{BASSE, 1, id::saturation_gain}, 12}}));
    e.s->oublier(0, BASSE, 1, id::saturation_gain);
    e.s->retenir(0, BASSE, 2, id::saturation_gain, 12);
    e.rendre(64);
    VERIFIER(tenus(e.evts) == (Tenus{{{BASSE, 2, id::saturation_gain}, 12}}));
    // Redit à la même valeur : l'effet qui le portait a peut-être été remplacé.
    const std::size_t avant = e.evts.size();
    e.s->retenir(0, BASSE, 2, id::saturation_gain, 12);
    e.rendre(64);
    VERIFIER(e.evts.size() == avant + 1 && e.evts.back().e.sorte == Fait::Reglage);
    // Un départ redit tout : ce qui joue ne dépend pas de ce qu'une tranche a pu manquer.
    e.s->lire(0);
    e.rendre(64);
    VERIFIER(std::any_of(e.evts.begin() + static_cast<std::ptrdiff_t>(avant) + 1, e.evts.end(), [](const Evt& x) { return x.e.sorte == Fait::Reglage && x.e.valeur == 12; }));

    // Ce qu'une scène ne retient pas : ce qui ne se verrouille pas, une tranche qui n'est pas une piste, une scène de trop.
    seq::Morceau& m = *e.morceau;
    VERIFIER(!m.retenir(0, BASSE, 0, id::motif_longueur, 32) && !m.retenir(16, BASSE, 0, id::filtre1_coupure, 800) && !m.retenir(0, 7, 0, id::saturation_gain, 3));
    VERIFIER(!m.retenir(0, BATTERIE, 0, id::filtre1_coupure, 800) && m.retenir(0, BATTERIE, 3, id::fut_corps_accord, 90));
}

ESSAI(scenes_un_kit_et_un_instrument) {
    // Elle retient de quoi faire les deux : seul vaut ce que la piste est.
    Atelier a;
    a.morceau->retenir(0, KIT, 0, id::filtre1_coupure, 800);
    a.morceau->retenir(0, KIT, 2, id::fut_corps_accord, 90);
    a.morceau->retenir(0, KIT, 0, id::saturation_gain, 5);
    a.charger();
    a.rendre(64);
    VERIFIER(tenus(a.evts) == (Tenus{{{KIT, 0, id::filtre1_coupure}, 800}, {{KIT, 0, id::saturation_gain}, 5}}));
    regler(a, KIT, 0, id::piste_sorte, 1);
    a.evts.clear();
    a.rendre(64);
    const Tenus t = tenus(a.evts);
    VERIFIER(t.contains({KIT, 2, id::fut_corps_accord}) && t.contains({KIT, 0, id::saturation_gain}) && !t.contains({KIT, 0, id::filtre1_coupure}));
}

ESSAI(scenes_un_son_demesure) {
    // Plus de mille réglages d'un coup : dits en quelques blocs, jamais plus d'une part par bloc, et rien ne se perd quand la
    // file est trop petite.
    std::vector<std::tuple<int, int, std::uint16_t>> tous;
    for (const int t : LES_PISTES)
        for (const reg::Reglage& r : reg::REGLAGES)
            for (int rang = 0; r.se_verrouille && rang < 4 && tous.size() < 900; rang++)
                if (reg::adresse_valide(r, static_cast<std::uint8_t>(t), static_cast<std::uint16_t>(rang)) && seq::Morceau::a_lui(r, t == BATTERIE)) tous.emplace_back(t, rang, r.code);
    VERIFIER(tous.size() == 900);
    for (const std::size_t file : {std::size_t{4096}, std::size_t{50}}) {
        Atelier a;
        a.place.resize(file);
        scenes(*a.morceau, {{1, 0}, {1, 0}});
        for (const auto& [t, rang, i] : tous) VERIFIER(a.morceau->retenir(1, static_cast<std::uint8_t>(t), static_cast<std::uint16_t>(rang), i, reg::trouver(i)->max));
        a.charger();
        a.s->lancer_scene(1);
        std::size_t vus = 0;
        for (int i = 0; i < 40; i++) {
            a.rendre(64);
            VERIFIER(a.evts.size() - vus <= seq::Sequenceur::POSES_PAR_BLOC + 1);      // et le départ de la scène
            vus = a.evts.size();
        }
        VERIFIER(tenus(a.evts).size() == tous.size() && a.s->oublies() == 0);
        a.s->lancer_scene(0);
        for (int i = 0; i < 40; i++) a.rendre(64);
        VERIFIER(tenus(a.evts).empty());
    }
}
