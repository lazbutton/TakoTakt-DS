// TakoTakt Atelier : les sections (S802), au séquenceur. Chaque scène lit sa suite d'accords, et avec morceau.repart, rejoue ses
// motifs et ses accords depuis leur premier pas. Ce que joue un tel morceau est ce que joue le même, déroulé à la main en une
// seule suite et des motifs d'un trait : événement par événement, hasard, swing, décalages, glissés, verrous, conditions et
// boucles de fûts compris. Puis l'endroit exact où l'accord change, et ce que fait section_lancer.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <initializer_list>
#include <string>
#include <tuple>
#include <vector>

#include "essai.h"
#include "outils/rendre.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;

namespace {

constexpr int MORCEAU = 255, BASSE = 1, KIT = 4, KIT_DE_PLUS = 9;
constexpr int TEMPS = 4;                // par mesure

std::uint16_t nombre_de(int suite) { return static_cast<std::uint16_t>(suite == 0 ? int{id::morceau_nb_accords} : id::morceau_nb_accords_b + suite - 1); }

// --- Un morceau au hasard, et le même écrit à la main --------------------------------------------------------------------

constexpr int MESURES = 8;              // ce que tiennent les cent vingt-huit pas de la copie, à la double croche
constexpr int COMPAREES = 6;            // moins ce que regarde une note de deux mesures

struct Scene {
    int debut = 0, cycle = 0, suite = 0;
};

// Ce que dit la condition au tour « tour » de la scène, comptée ici sans rien de moteur/src.
bool a_lieu(int condition, int tour) {
    switch (condition) {
        case 1: return tour == 0;
        case 2: return tour > 0;
        case 6: return tour % 2 == 0;
        case 7: return tour % 2 == 1;
        default: return true;
    }
}

// Ce qui est à tous les deux : les scènes, les réglages des motifs. Les pas, les suites et « repart » sont au premier seul.
struct AuHasard {
    Atelier a, main;
    std::vector<Scene> scenes;
    bool repart = false;

    template <typename F>
    void les_deux(F faire) {
        faire(*a.morceau);
        faire(*main.morceau);
    }
    const Scene& scene_a(int mesure) const {
        for (const Scene& s : scenes)
            if (mesure < s.debut + s.cycle) return s;
        return scenes.back();
    }

    // « liees » : des notes longues qui ne tiennent qu'une part de leur dernier pas, à moins que le suivant glisse. Il faut donc
    // savoir, en les jouant, ce qui jouera quand elles finiront : toutes les scènes font alors jouer tout le monde, parce que la
    // copie, comptée depuis le début du morceau, ne voit une coupure qu'à une mesure.
    AuHasard(std::uint32_t graine, bool les_suites, bool repart_, bool liees) : repart(repart_) {
        Suite s(graine * 97);
        for (int debut = 0; debut < MESURES + 2;) {
            const int cycle = s.entre(1, 3);
            scenes.push_back({debut, cycle, les_suites ? (s.une_sur(4) ? 0 : s.entre(1, 15)) : 0});
            debut += cycle;
        }
        const double tempo = s.entre(700, 1800) / 10.0, swing = s.une_sur(3) ? 50 : s.entre(50, 75);
        les_deux([&](seq::Morceau& m) {
            regler(m, MORCEAU, 0, id::morceau_tempo, tempo);
            regler(m, MORCEAU, 0, id::morceau_swing, swing);
            regler(m, MORCEAU, 0, id::morceau_nb_scenes, static_cast<double>(scenes.size()));
        });
        regler(*a.morceau, MORCEAU, 0, id::morceau_repart, repart ? 1 : 0);
        for (int x = 0; x < static_cast<int>(scenes.size()); x++) {
            const Scene& sc = scenes[static_cast<std::size_t>(x)];
            regler(*a.morceau, MORCEAU, x, id::scene_suite, sc.suite);
            les_deux([&](seq::Morceau& m) { regler(m, MORCEAU, x, id::scene_cycle, sc.cycle); });
            for (std::uint16_t c = 0; c < CIBLES; c++) {
                const int joue = !liees && s.une_sur(10) ? 0 : 1;
                les_deux([&](seq::Morceau& m) { regler(m, MORCEAU, x, static_cast<std::uint16_t>(id::scene_accords + c), joue); });
            }
        }
        les_accords(s);
        for (const int t : {0, BASSE, 2, 3, KIT, 8, KIT_DE_PLUS}) une_piste(s, t, liees);
    }

    // Les seize suites, puis ce qu'on en entend de bout en bout : la suite A du second. Un accord que coupe une section y est
    // coupé ; un accord d'A qu'aucune section ne coupe y est entier.
    void les_accords(Suite& s) {
        struct Bout {
            int suite, place, temps;
        };
        std::vector<Bout> bout;
        for (int essai = 0; essai == 0 || bout.size() > 16; essai++) {
            bout.clear();
            const int au_moins = std::min(1 + essai, 6);
            for (int suite = 0; suite < 16; suite++) {
                const int n = s.entre(1, 5);
                regler(*a.morceau, MORCEAU, 0, nombre_de(suite), n);
                for (int k = 0; k < 16; k++) {
                    const int rang = suite * 16 + k;
                    regler(*a.morceau, MORCEAU, rang, id::accord_fondamentale, s.entre(0, 11));
                    regler(*a.morceau, MORCEAU, rang, id::accord_qualite, s.entre(0, 8));
                    regler(*a.morceau, MORCEAU, rang, id::accord_renversement, s.entre(0, 3));
                    regler(*a.morceau, MORCEAU, rang, id::accord_duree, s.entre(au_moins, 9));
                }
            }
            int avant = -1, depuis = 0;
            for (int temps = 0; temps < MESURES * TEMPS; temps++) {
                const Scene& sc = scene_a(temps / TEMPS);
                const int origine = sc.suite != 0 || repart ? sc.debut * TEMPS : 0;
                const auto duree = [&](int k) { return int{a.morceau->accords[static_cast<std::size_t>(sc.suite * 16 + k)].duree}; };
                // Pas à pas : où en est la suite, comptée de là.
                int k = 0, reste = 0;
                for (int i = origine; i < temps; i++)
                    if (++reste == duree(k)) {
                        reste = 0;
                        k = (k + 1) % a.morceau->nb_accords[static_cast<std::size_t>(sc.suite)];
                    }
                const int rang = sc.suite * 16 + k;
                if (rang != avant || temps - reste != depuis) bout.push_back({sc.suite, k, 0});
                bout.back().temps++;
                avant = rang;
                depuis = temps - reste;
            }
        }
        regler(*main.morceau, MORCEAU, 0, id::morceau_nb_accords, static_cast<double>(bout.size()));
        for (std::size_t i = 0; i < bout.size(); i++) {
            main.morceau->accords[i] = a.morceau->accords[static_cast<std::size_t>(bout[i].suite * 16 + bout[i].place)];
            main.morceau->accords[i].duree = static_cast<std::uint8_t>(bout[i].temps);
        }
    }

    void une_piste(Suite& s, int t, bool liees) {
        const bool kit = t == KIT || t == KIT_DE_PLUS;
        const int division = s.une_sur(2) ? 3 : s.entre(0, 3), d = seq::DIVISIONS[static_cast<std::size_t>(division)];
        const int sens = s.entre(0, 5), octaves = s.entre(1, 3), suit = s.une_sur(4) ? 0 : 1, sien = s.une_sur(3) ? s.entre(50, 75) : 50;
        const int humain = s.une_sur(2) ? s.entre(0, 100) : 0, egrenage = s.une_sur(3) ? s.entre(1, 60) : 0;
        les_deux([&](seq::Morceau& m) {
            if (kit) regler(m, t, 0, id::piste_sorte, 1);
            regler(m, t, 0, id::motif_division, division);
            regler(m, t, 0, id::motif_sens, sens);
            regler(m, t, 0, id::motif_octaves, octaves);
            regler(m, t, 0, id::motif_suit, suit);
            regler(m, t, 0, id::motif_swing, sien);
            regler(m, t, 0, id::motif_humain, humain);
            regler(m, t, 0, id::motif_egrenage, egrenage);
        });
        const int commune = s.entre(1, 64), variation = s.entre(0, 3);
        regler(*a.morceau, t, 0, id::motif_longueur, commune);
        regler(*a.morceau, t, 0, id::motif_depart, variation);
        regler(*main.morceau, t, 0, id::motif_longueur, MESURES * 96 / d);
        for (int f = 0; f < (kit ? FUTS : 1); f++) {
            const int propre = kit && s.une_sur(3) ? s.entre(1, 64) : 0, boucle = propre > 0 ? propre : commune;
            if (kit) regler(*a.morceau, t, f, id::fut_jeu_longueur, propre);
            struct UnPas {
                bool ecrit = false;
                int v = 0, condition = 0, chance = 0, fois = 0, elan = 0, ms = 0, coupure = 0, note = 0, degre = 0, duree = 0, part = 100, glisse = 0;
            };
            std::array<UnPas, 64> pas{};
            const auto poser = [&](seq::Morceau& m, int i, const UnPas& p, int condition) {
                const int rang = kit ? seq::rang_de_la_frappe(f, i) : i;
                regler(m, t, rang, kit ? id::frappe_actif : id::pas_actif, 1);
                regler(m, t, rang, kit ? id::frappe_velocite : id::pas_velocite, p.v);
                regler(m, t, rang, kit ? id::frappe_chance : id::pas_chance, p.chance);
                regler(m, t, rang, kit ? id::frappe_roulement : id::pas_roulement, p.fois);
                regler(m, t, rang, kit ? id::frappe_elan : id::pas_elan, p.elan);
                regler(m, t, rang, kit ? id::frappe_decalage : id::pas_decalage, p.ms);
                regler(m, t, rang, kit ? id::frappe_condition : id::pas_condition, condition);
                if (!kit) {
                    regler(m, t, rang, id::pas_note, p.note);
                    regler(m, t, rang, id::pas_degre, p.degre);
                    regler(m, t, rang, id::pas_duree, p.duree);
                    regler(m, t, rang, id::pas_part, p.part);
                    regler(m, t, rang, id::pas_glisse, p.glisse);
                }
                const auto n = kit ? seq::numero_de_la_frappe(t, rang) : static_cast<std::uint16_t>(rang);
                if (p.coupure > 0) VERIFIER(m.verrouiller(static_cast<std::uint8_t>(t), n, 1, id::saturation_gain, p.coupure));
            };
            for (int i = 0; i < 64; i++) {
                if (s.une_sur(kit ? 3 : 2)) continue;
                constexpr std::array<int, 5> CONDITIONS = {0, 1, 2, 6, 7};
                UnPas& p = pas[static_cast<std::size_t>(i)];
                // (Sans repartir, le moteur ne compte pas le tour d'un pas lointain : il l'a toujours lu depuis la section qui joue.)
                p = {true, s.entre(1, 127), (!liees || repart) && s.une_sur(3) ? CONDITIONS[static_cast<std::size_t>(s.entre(0, 4))] : 0, s.une_sur(3) ? s.entre(20, 100) : 100,
                     s.une_sur(4) ? s.entre(2, 4) : 1, s.entre(-60, 60), s.une_sur(3) ? s.entre(-125, 125) : 0, s.une_sur(4) ? s.entre(1, 20) : 0,
                     s.entre(40, 80), s.entre(0, 5), s.entre(1, liees && s.une_sur(2) ? 192 / d : 6), liees ? s.entre(10, 100) : 100, s.une_sur(liees ? 2 : 4) ? 1 : 0};
                poser(*a.morceau, i, p, p.condition);
            }
            // La copie : à chaque pas du morceau, celui qu'on doit y entendre, compté un à un depuis le début de sa boucle.
            for (int k = 0; k < MESURES * 96 / d; k++) {
                const int debut = scene_a(k * d / 96).debut * 96 / d;
                int i = 0;
                for (int j = repart ? debut : 0; j < k; j++) i = i + 1 == boucle ? 0 : i + 1;
                const UnPas& p = pas[static_cast<std::size_t>((variation * 16 + i) % 64)];
                if (p.ecrit && a_lieu(p.condition, (k - debut) / boucle)) poser(*main.morceau, k, p, 0);
            }
        }
    }
};

std::string dit(const Evt& x) {
    const Evenement& e = x.e;
    char c[200];
    std::snprintf(c, sizeof c, "%lld : %d, tranche %d, note %d, rang %d, id %d, valeur %.9g, glisse %d, fraction %.6f, impulsion %.6f, frappe %d/%d", static_cast<long long>(x.t),
                  static_cast<int>(e.sorte), e.tranche, e.note, e.rang, e.id, e.valeur, e.glisse, e.fraction, e.impulsion, e.coup, e.coups);
    return c;
}

}  // namespace

ESSAI(sections_comme_deroulees_a_la_main) {
    std::size_t evenements = 0, changements = 0, positions = 0;
    for (std::uint32_t graine = 1; graine <= 60; graine++) {
        // Des suites ; des sections qui repartent ; les deux. Dans le déroulé, puis lancées une à une dans la boucle.
        const bool les_suites = graine % 3 != 1, repart = graine % 3 != 0, a_la_main = graine % 2 == 0;
        AuHasard h(graine, les_suites, repart, !a_la_main && graine % 4 == 1);
        const double mesure = 4 * 60 * 48000 / h.a.morceau->tempo;
        for (Atelier* q : {&h.a, &h.main}) {
            q->charger();
            if (a_la_main) q->s->lire(0);
            else q->s->lire_deroule(0, 0);
        }
        Suite s(graine);
        for (std::size_t x = 1; x < h.scenes.size(); x++) {
            const int debut = h.scenes[x].debut;
            changements += debut < COMPAREES;
            // Un peu avant sa barre, mais avant tout pas en avance (145 ms au plus) qui y est écrit ; loin des places d'un pas.
            const auto quand = static_cast<std::int64_t>((debut - s.entre(30, 80) / 100.0) * mesure);
            h.a.jusqua(quand, static_cast<std::uint32_t>(s.entre(1, 900)));
            h.main.jusqua(quand, 512);
            if (a_la_main) {
                h.a.s->lancer_section(static_cast<int>(x));
                h.main.s->lancer_scene(static_cast<int>(x));
            }
            const seq::Place p = h.a.s->place(), q = h.main.s->place();
            if (p.pas / 16 >= MESURES) break;
            const seq::Accord &v = h.a.morceau->accords[static_cast<std::size_t>(p.accord)], &w = h.main.morceau->accords[static_cast<std::size_t>(q.accord)];
            VERIFIER(v.fondamentale == w.fondamentale && v.qualite == w.qualite && v.renversement == w.renversement);
            VERIFIER(p.accord / 16 == h.scenes[x - 1].suite && p.depuis == h.scenes[x - 1].debut && p.scene == static_cast<int>(x) - 1);
            positions++;
        }
        for (Atelier* q : {&h.a, &h.main}) {
            q->jusqua(static_cast<std::int64_t>(MESURES * mesure), 512);
            q->s->arreter();
            q->rendre(64);
            VERIFIER(q->en_ordre && q->s->oublies() == 0 && q->s->retenus() == 0);
        }
        const auto les_siens = [&](const Atelier& q) {
            std::vector<Evt> l;
            for (const Evt& e : q.evts)
                if (static_cast<double>(e.t) < COMPAREES * mesure) l.push_back(e);
            return l;
        };
        const std::vector<Evt> l = les_siens(h.a), k = les_siens(h.main);
        evenements += l.size();
        for (std::size_t i = 0; i < std::min(l.size(), k.size()); i++) {
            if (dit(l[i]) == dit(k[i])) continue;
            echec(__FILE__, __LINE__, "morceau " + std::to_string(graine) + " : « " + dit(l[i]) + " », et à la main « " + dit(k[i]) + " »");
            break;
        }
        VERIFIER(l.size() == k.size());
    }
    if (au_banc) std::printf("    60 morceaux, %zu changements de section, %zu événements, les mêmes ; l'accord dit juste %zu fois\n", changements, evenements, positions);
    VERIFIER(evenements > 20000 && changements > 100 && positions > 150);
}
SEQUENCE_AU_BANC(sections_comme_deroulees_a_la_main)

// --- L'endroit exact ------------------------------------------------------------------------------------------------------

namespace {

constexpr std::int64_t MESURE = 96000, CROCHE = 6000;       // à 120 BPM et 48 kHz

// Une basse qui suit les accords, une note par double croche. La suite A : C puis D, deux mesures chacun ; B : E puis F, une
// mesure ; C : G, A et B, une mesure. Trois scènes de deux mesures, une par suite.
struct UneBasse {
    Atelier a;
    explicit UneBasse(bool repart = false) {
        seq::Morceau& m = *a.morceau;
        for (int k = 0; k < 16; k++) regler(m, BASSE, k, id::pas_actif, 1);
        regler(m, BASSE, 0, id::motif_sens, 5);
        regler(m, BASSE, 0, id::motif_suit, 1);
        regler(m, MORCEAU, 0, id::morceau_repart, repart ? 1 : 0);
        regler(m, MORCEAU, 0, id::morceau_nb_scenes, 3);
        suite(m, 0, {0, 2}, 8);
        suite(m, 1, {4, 5}, 4);
        suite(m, 2, {7, 9, 11}, 4);
        for (int s = 0; s < 3; s++) {
            regler(m, MORCEAU, s, id::scene_cycle, 2);
            regler(m, MORCEAU, s, id::scene_suite, s);
        }
    }
    static void suite(seq::Morceau& m, int quelle, std::initializer_list<int> fondamentales, int temps) {
        regler(m, MORCEAU, 0, nombre_de(quelle), static_cast<double>(fondamentales.size()));
        int k = quelle * 16;
        for (const int f : fondamentales) {
            regler(m, MORCEAU, k, id::accord_fondamentale, f);
            regler(m, MORCEAU, k++, id::accord_duree, temps);
        }
    }
    void lire(int scene) {
        a.charger();
        a.s->lire_deroule(scene, 0);
    }
    void jusqua(double mesures) { a.jusqua(static_cast<std::int64_t>(mesures * static_cast<double>(MESURE)), 512); }
    // Une lettre par mesure : l'accord de ses seize notes ; « ? » : elles n'ont pas toutes le même, ou il en manque.
    std::string entendu(std::int64_t depuis = 0) const {
        std::string s;
        for (std::int64_t t = depuis; t < a.t; t += MESURE) {
            int n = 0, hauteur = -1;
            bool une = true;
            for (const Evt& x : a.evts) {
                if (x.e.sorte != Fait::NoteJouee || x.t < t || x.t >= t + MESURE) continue;
                une = une && x.t == t + n * CROCHE && (hauteur < 0 || x.e.note % 12 == hauteur);
                hauteur = x.e.note % 12;
                n++;
            }
            s += n == 0 ? '.' : (n == 16 && une ? "CcDdEFfGgAaB"[hauteur] : '?');
        }
        return s;
    }
};

}  // namespace

ESSAI(sections_l_accord_change_a_la_barre) {
    // Le déroulé : chaque section a les siens, dès sa première note, à l'échantillon.
    UneBasse a;
    a.lire(0);
    a.jusqua(8);
    VERIFIER_TEXTE(a.entendu(), "CCEFGA..");
    // Parti d'une autre section, ou de son milieu : ce qu'elle joue quand on l'atteint.
    for (const auto& [scene, mesure, attendu] : {std::tuple{1, 0, "EFGA"}, std::tuple{1, 1, "FGA"}, std::tuple{2, 1, "A"}, std::tuple{0, 1, "CEFGA"}}) {
        UneBasse b;
        b.a.charger();
        b.a.s->lire_deroule(scene, mesure);
        b.jusqua(static_cast<double>(std::string(attendu).size()));
        VERIFIER_TEXTE(b.entendu(), attendu);
    }
    // Une section qui tourne reprend les siens à chaque tour ; son dernier accord, coupé, ne déborde pas.
    UneBasse c;
    c.lire(2);
    c.a.s->tenir(1);
    c.jusqua(6);
    VERIFIER_TEXTE(c.entendu(), "GAGAGA");
    // La boucle, de n'importe quelle mesure : la suite d'une section part avec elle, et tourne. Celle d'A reste à sa place.
    UneBasse d;
    d.a.charger();
    d.a.s->lancer_scene(2);
    d.a.s->lire(5);
    d.jusqua(4);
    VERIFIER_TEXTE(d.entendu(), "GABG");
    VERIFIER(d.a.s->place().accord == 2 * 16 + 1 && d.a.s->place().depuis == 5);
    UneBasse e;
    e.a.charger();
    e.a.s->lire(3);
    e.jusqua(4);
    VERIFIER_TEXTE(e.entendu(), "DCCD");
    // Sauf si les sections repartent.
    UneBasse f(true);
    f.a.charger();
    f.a.s->lire(3);
    f.jusqua(4);
    VERIFIER_TEXTE(f.entendu(), "CCDD");
    // L'horloge d'une autre machine reprend au milieu d'une mesure : elle est la première de la section.
    UneBasse g(true);
    g.a.charger();
    g.a.s->lancer_scene(1);
    g.a.s->reprendre(3.5 * 96);
    VERIFIER(g.a.s->place().accord == 16);
    g.jusqua(1);
    std::string notes;
    for (const Evt& x : g.a.evts)
        if (x.e.sorte == Fait::NoteJouee) notes += "CcDdEFfGgAaB"[x.e.note % 12];
    VERIFIER_TEXTE(notes, "EEEEEEEEFFFFFFFF");
    // Un accord, un nombre d'accords, la suite d'une scène changés en jouant : au pas qui vient.
    UneBasse h;
    h.lire(1);
    h.jusqua(0.99);
    regler(h.a, MORCEAU, 1, id::scene_suite, 2);
    h.jusqua(1.99);
    regler(h.a, MORCEAU, 2 * 16, id::accord_fondamentale, 1);
    h.jusqua(3.99);
    VERIFIER_TEXTE(h.entendu(), "EAcA");
}

ESSAI(sections_les_motifs_repartent) {
    // Un motif de trois mesures sous des sections de deux : sa première note de chaque mesure dit laquelle joue.
    const auto jouer = [](bool repart, int scene = 0, int mesure = 0, int tenue = 0) {
        Atelier a;
        seq::Morceau& m = *a.morceau;
        regler(m, MORCEAU, 0, id::morceau_repart, repart ? 1 : 0);
        regler(m, MORCEAU, 0, id::morceau_nb_scenes, 3);
        for (int s = 0; s < 3; s++) regler(m, MORCEAU, s, id::scene_cycle, 2);
        regler(m, BASSE, 0, id::motif_sens, 5);
        regler(m, BASSE, 0, id::motif_suit, 0);
        regler(m, BASSE, 0, id::motif_longueur, 48);
        regler(m, KIT, 0, id::motif_longueur, 48);
        for (int k = 0; k < 3; k++) {
            regler(m, BASSE, 16 * k, id::pas_actif, 1);
            regler(m, BASSE, 16 * k, id::pas_note, 60 + k);
            regler(m, KIT, seq::rang_de_la_frappe(k, 16 * k), id::frappe_actif, 1);
        }
        a.charger();
        a.s->tenir(tenue);
        a.s->lire_deroule(scene, mesure);
        a.jusqua(6 * MESURE, 512);
        std::string s;
        for (const Evt& x : a.evts) {
            if (x.e.sorte == Fait::NoteJouee) s += static_cast<char>('1' + x.e.note - 60);
            if (x.e.sorte == Fait::Frappe) s += static_cast<char>('a' + x.e.rang);
        }
        return s;
    };
    VERIFIER_TEXTE(jouer(false), "1a2b3c1a2b3c");
    VERIFIER_TEXTE(jouer(true), "1a2b1a2b1a2b");
    // Parti du milieu d'une section : ce qu'elle joue quand on l'atteint.
    VERIFIER_TEXTE(jouer(false, 1, 1), "1a2b3c");
    VERIFIER_TEXTE(jouer(true, 1, 1), "2b1a2b");
    // Une section qui tourne reprend les siens à chaque tour ; sans repartir, la boucle passe par-dessus.
    VERIFIER_TEXTE(jouer(false, 1, 0, 1), "3c1a2b3c1a2b");
    VERIFIER_TEXTE(jouer(true, 1, 0, 1), "1a2b1a2b1a2b");
    VERIFIER_TEXTE(jouer(true, 1, 1, 1), "2b1a2b1a2b1a");
}

// Une note ne tient qu'une part de son dernier pas, sauf si le suivant glisse : elle le sait en partant, et le pas où elle finit
// peut être à une section qui ne commence que deux barres plus loin.
ESSAI(sections_une_longue_note_avant_un_glisse) {
    struct Cas {
        bool glisse = false;            // le premier pas du motif glisse
        int tenue = 0, lettre = 0;      // la section tourne ; ce que joue la suivante
        bool muette = false;            // la suivante fait taire la piste
        bool au_32 = false;             // le pas 32 glisse, mais aucune section de deux mesures ne va jusqu'à lui
        bool retard = false;            // le pas 31 joue, retenu de 100 ms : il n'est pas décidé quand finirait la part
    };
    // Un motif de trois mesures, des sections de deux. Le pas 8 tient vingt-quatre pas, et finit donc au premier de la section
    // suivante. Rend l'instant où sa note finit, en doubles croches.
    const auto fin = [](const Cas& c) {
        Atelier a;
        seq::Morceau& m = *a.morceau;
        regler(m, MORCEAU, 0, id::morceau_repart, 1);
        regler(m, MORCEAU, 0, id::morceau_nb_scenes, 3);
        for (int s = 0; s < 3; s++) regler(m, MORCEAU, s, id::scene_cycle, 2);
        regler(m, MORCEAU, 1, id::scene_variation_basse, c.lettre);
        regler(m, MORCEAU, 1, id::scene_basse, c.muette ? 0 : 1);
        regler(m, BASSE, 0, id::motif_sens, 5);
        regler(m, BASSE, 0, id::motif_suit, 0);
        regler(m, BASSE, 0, id::motif_longueur, 48);
        for (const int k : {0, 8, 31, 32, 48}) {
            regler(m, BASSE, k, id::pas_actif, k == 31 ? c.retard : (k != 32 || c.au_32));
            regler(m, BASSE, k, id::pas_note, 60 + k);
        }
        regler(m, BASSE, 8, id::pas_duree, 24);
        regler(m, BASSE, 8, id::pas_part, 50);
        regler(m, BASSE, 0, id::pas_glisse, c.glisse);
        regler(m, BASSE, 32, id::pas_glisse, c.au_32);
        regler(m, BASSE, 31, id::pas_decalage, 100);
        a.charger();
        a.s->tenir(c.tenue);
        a.s->lire_deroule(0, 0);
        a.jusqua(3 * MESURE, 512);
        for (const Evt& x : a.evts)
            if (x.e.sorte == Fait::NoteRelachee && x.e.note == 68) return static_cast<double>(x.t) / static_cast<double>(CROCHE);
        return -1.0;
    };
    for (const int tenue : {0, 1}) {        // la section suivante, ou la même qui recommence
        VERIFIER_PROCHE(fin({.glisse = true, .tenue = tenue}), 32, 1e-9);           // il glisse : elle tient jusqu'à lui
        VERIFIER_PROCHE(fin({.glisse = false, .tenue = tenue}), 31.5, 1e-9);        // la moitié de son dernier pas
        VERIFIER_PROCHE(fin({.glisse = true, .tenue = tenue, .retard = true}), 32, 1e-9);
        VERIFIER_PROCHE(fin({.glisse = false, .tenue = tenue, .au_32 = true}), 31.5, 1e-9);
    }
    // Ce que dit la section qui vient : une autre lettre (D, dont le premier pas ne glisse pas), ou elle fait taire la piste.
    for (const bool retard : {false, true}) {
        VERIFIER_PROCHE(fin({.glisse = true, .lettre = 4, .retard = retard}), 31.5, 1e-9);
        VERIFIER_PROCHE(fin({.glisse = true, .muette = true, .retard = retard}), 31.5, 1e-9);
    }
}

// Un pas écrit avant la barre et entendu après est à la section d'avant ; écrit après et entendu avant, à celle qui vient. Une
// scène qui change de place entre les deux emmène sa suite.
ESSAI(sections_un_pas_retenu_et_un_pas_en_avance) {
    const auto jouer = [](int pas, double ms, auto&& entre) {
        UneBasse b;
        seq::Morceau& m = *b.a.morceau;
        for (int k = 0; k < 16; k++) regler(m, BASSE, k, id::pas_actif, k == pas);
        // La dernière en dure deux : après la fin du morceau, plus rien ne part.
        for (int s = 0; s < 3; s++) regler(m, MORCEAU, s, id::scene_cycle, s == 2 ? 2 : 1);
        regler(m, MORCEAU, 0, id::morceau_tempo, 240);      // une double croche : 3 000 échantillons ; une mesure : 48 000
        regler(m, BASSE, pas, id::pas_decalage, ms);
        b.lire(0);
        b.a.jusqua(48000 + 512, 64);
        entre(b.a);
        b.a.jusqua(3 * 48000 + 24000, 64);
        std::string s;
        for (const Evt& x : b.a.evts)
            if (x.e.sorte == Fait::NoteJouee) s += std::string(1, "CcDdEFfGgAaB"[x.e.note % 12]) + std::to_string(x.t) + " ";
        return s;
    };
    const auto rien = [](Atelier&) {};
    // 125 ms : 6 000 échantillons. Le dernier pas de chaque mesure passe la barre, et garde son accord.
    VERIFIER_TEXTE(jouer(15, 125, rien), "C51000 E99000 G147000 ");
    // Le premier la devance.
    VERIFIER_TEXTE(jouer(0, -125, rien), "C0 E42000 G90000 A138000 ");
    // Entre la barre et lui, sa scène s'en va à la fin du morceau, puis hors du morceau : il joue toujours le sien.
    VERIFIER_TEXTE(jouer(15, 125, [](Atelier& a) { VERIFIER(a.s->deplacer_scene(0, 2, 3)); }), "C51000 E99000 G147000 ");
    VERIFIER_TEXTE(jouer(15, 125, [](Atelier& a) { VERIFIER(a.s->deplacer_scene(0, 5, 2)); }), "C51000 E99000 G147000 ");
}

// --- Lancer une section -----------------------------------------------------------------------------------------------------

ESSAI(sections_partent_a_la_prochaine_barre) {
    const auto partie = [](int depart, bool deroule, auto&& ordre) {
        UneBasse b;
        regler(*b.a.morceau, MORCEAU, 0, id::morceau_depart, depart);
        for (int s = 0; s < 3; s++) regler(*b.a.morceau, MORCEAU, s, id::scene_cycle, 4);
        b.a.charger();
        if (deroule) b.a.s->lire_deroule(0, 0);
        else b.a.s->lire(0);
        b.jusqua(1.3);
        ordre(*b.a.s, [&b](double mesures) { b.jusqua(mesures); });
        b.jusqua(6);
        return b.entendu();
    };
    // Quoi que dise morceau.depart, huit mesures ou la fin du cycle ; « scene », lui, l'attend.
    for (const int depart : {0, 1, 2, 3}) {
        VERIFIER_TEXTE(partie(depart, false, [](seq::Sequenceur& s, auto&&) { s.lancer_section(2); }), "CCGABG");
        VERIFIER_TEXTE(partie(depart, true, [](seq::Sequenceur& s, auto&&) { s.lancer_section(2); }), "CCGABG");
    }
    VERIFIER_TEXTE(partie(3, false, [](seq::Sequenceur& s, auto&&) { s.lancer_scene(2); }), "CCDDCC");
    // Redemandée pendant qu'elle attend, elle attend toujours ; une autre la remplace ; « scene » l'annule encore.
    VERIFIER_TEXTE(partie(3, false, [](seq::Sequenceur& s, auto&& jusqua) {
        for (const double ici : {1.4, 1.5, 1.6}) {
            s.lancer_section(2);
            VERIFIER(s.place().scene_suivante == 2);
            jusqua(ici);
        }
    }), "CCGABG");
    VERIFIER_TEXTE(partie(3, false, [](seq::Sequenceur& s, auto&&) {
        s.lancer_section(2);
        s.lancer_section(1);
    }), "CCEFEF");
    VERIFIER_TEXTE(partie(3, false, [](seq::Sequenceur& s, auto&&) {
        s.lancer_section(2);
        s.lancer_scene(2);
        VERIFIER(s.place().scene_suivante == -1);
    }), "CCDDCC");
    // Elle attendait la huitième mesure : la voilà à la prochaine barre.
    VERIFIER_TEXTE(partie(3, false, [](seq::Sequenceur& s, auto&&) {
        s.lancer_scene(2);
        s.lancer_section(2);
    }), "CCGABG");
    // Une variation demandée après elle part avec elle, et le reste quand on redemande la section.
    VERIFIER_TEXTE(partie(0, false, [](seq::Sequenceur& s, auto&&) {
        s.lancer_section(2);
        s.lancer_variation(BASSE, 1);           // B : rien n'y est écrit
        s.lancer_section(2);
    }), "CC....");
    // De même quand morceau.depart est loin : ce qu'on demande après une section part avec elle, et non huit mesures après.
    VERIFIER_TEXTE(partie(3, false, [](seq::Sequenceur& s, auto&&) {
        s.lancer_section(2);
        s.lancer_variation(BASSE, 1);
        VERIFIER(s.place().variations[BASSE].attend == 1 && s.place().variations[BASSE].mesure == 2);
    }), "CC....");
    VERIFIER_TEXTE(partie(3, true, [](seq::Sequenceur& s, auto&&) {
        s.lancer_section(2);
        s.lancer_case(BASSE, seq::Sequenceur::SILENCE);
    }), "CC....");
    // « scene », la variation qui part avec elle dans huit mesures, puis la section : les deux viennent à la prochaine barre.
    VERIFIER_TEXTE(partie(3, false, [](seq::Sequenceur& s, auto&&) {
        s.lancer_scene(2);
        s.lancer_variation(BASSE, 1);
        s.lancer_section(2);
    }), "CC....");
    // Sans section qui attend, une variation garde son départ.
    VERIFIER_TEXTE(partie(3, false, [](seq::Sequenceur& s, auto&&) { s.lancer_variation(BASSE, 1); }), "CCDDCC");
    // La même, relancée, repart de son premier accord.
    VERIFIER_TEXTE(partie(0, false, [](seq::Sequenceur& s, auto&& jusqua) {
        s.lancer_section(2);
        jusqua(3.3);
        s.lancer_section(2);
    }), "CCGAGA");
    // Une section qui n'existe pas : rien. Dans le déroulé, l'ordre reprend après elle.
    VERIFIER_TEXTE(partie(0, false, [](seq::Sequenceur& s, auto&&) {
        s.lancer_section(3);
        s.lancer_section(-1);
    }), "CCDDCC");
    UneBasse b;
    b.lire(0);
    b.jusqua(0.5);
    b.a.s->lancer_section(1);
    b.jusqua(6);
    VERIFIER_TEXTE(b.entendu(), "CEFGA.");
    // À l'arrêt : tout de suite, comme une scène.
    UneBasse c;
    c.a.charger();
    c.a.s->lancer_section(1);
    VERIFIER(c.a.s->place().scene == 1 && c.a.s->place().scene_suivante == -1);
    c.a.s->lire(0);
    c.jusqua(2);
    VERIFIER_TEXTE(c.entendu(), "EF");
}

// Une piste imprimée lit sa boucle à la place où en est sa section, quand les sections repartent.
ESSAI(sections_une_piste_imprimee) {
    for (const bool repart : {false, true}) {
        UneBasse b(repart);
        b.a.morceau->imprimer(BASSE, 0, true);
        regler(*b.a.morceau, BASSE, 0, id::piste_imprime, 1);
        b.lire(0);
        b.jusqua(6);
        int dites = 0;
        for (const Evt& x : b.a.evts) {
            if (x.e.sorte != Fait::Imprime) continue;
            const double place = static_cast<double>(x.t) / (static_cast<double>(MESURE) / 96);
            VERIFIER_PROCHE(x.e.valeur, repart ? std::fmod(place, 2 * 96) : place, 1e-6);
            dites++;
        }
        VERIFIER(dites == 6 * 16);
    }
}

// Le tour de la boucle qu'on exporte est celui de la première scène, donc de sa suite.
ESSAI(sections_le_tour_du_morceau) {
    UneBasse b;
    const auto tour = [&] { return outils::tour_du_morceau(*b.a.morceau, seq::TOUTES); };
    VERIFIER(tour() == 4);
    regler(*b.a.morceau, MORCEAU, 0, id::scene_suite, 2);
    VERIFIER(tour() == 3);
    regler(*b.a.morceau, MORCEAU, 0, id::scene_suite, 1);
    VERIFIER(tour() == 2);
    // Tenue, elle reprend ses accords à chaque cycle de deux mesures ; son motif de trois passe par-dessus, à moins de repartir.
    regler(*b.a.morceau, MORCEAU, 0, id::scene_suite, 2);
    const auto tenue = [&] { return outils::tour_du_morceau(*b.a.morceau, seq::TOUTES, true); };
    VERIFIER(tenue() == 2);
    regler(*b.a.morceau, BASSE, 0, id::motif_longueur, 48);
    VERIFIER(tenue() == 6);
    regler(*b.a.morceau, MORCEAU, 0, id::morceau_repart, 1);
    VERIFIER(tenue() == 2);
}
