// TakoTakt Atelier : les quatre variations d'une piste (S510), au séquenceur. Ce que joue une piste qui en change est ce que
// joue le même morceau où on les a recopiées à la main, l'une derrière l'autre : événement par événement, hasard, swing,
// décalages, glissés, verrous et boucles de fûts compris. Et le moment où l'une prend la place de l'autre.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <string>
#include <vector>

#include "essai.h"
#include "outils/rendre.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;

namespace {

constexpr int MORCEAU = 255, MESURES = 4;
constexpr int DE_LA_SCENE = seq::Sequenceur::DE_LA_SCENE;
constexpr std::array<int, 2> KITS = {4, 9};
std::uint16_t scene_de(int rang) { return static_cast<std::uint16_t>(id::scene_variation_accords + rang); }
bool est_un_kit(int t) { return std::find(KITS.begin(), KITS.end(), t) != KITS.end(); }

// Huit pistes, dont deux kits ; soixante-quatre pas chacune, tout au hasard, et tout ce que chaque voie tire pour elle.
void morceau_au_hasard(seq::Morceau& m, Suite& s) {
    regler(m, MORCEAU, 0, id::morceau_tempo, s.entre(700, 1800) / 10.0);
    regler(m, MORCEAU, 0, id::morceau_swing, s.une_sur(3) ? 50 : s.entre(50, 75));
    regler(m, MORCEAU, 0, id::morceau_nb_accords, s.entre(1, 5));
    regler(m, MORCEAU, 0, id::morceau_nb_scenes, MESURES);
    for (int a = 0; a < 5; a++) {
        regler(m, MORCEAU, a, id::accord_fondamentale, s.entre(0, 11));
        regler(m, MORCEAU, a, id::accord_qualite, s.entre(0, 8));
        regler(m, MORCEAU, a, id::accord_duree, s.entre(1, 6));
    }
    for (int x = 0; x < MESURES; x++) {
        regler(m, MORCEAU, x, id::scene_cycle, 1);
        for (std::uint16_t c = 0; c < CIBLES; c++) regler(m, MORCEAU, x, static_cast<std::uint16_t>(id::scene_accords + c), s.une_sur(8) ? 0 : 1);
    }
    for (const int t : LES_PISTES) {
        const bool kit = est_un_kit(t);
        if (kit) regler(m, t, 0, id::piste_sorte, 1);
        regler(m, t, 0, id::motif_sens, s.entre(0, 5));
        regler(m, t, 0, id::motif_octaves, s.entre(1, 3));
        regler(m, t, 0, id::motif_longueur, s.une_sur(4) ? s.entre(1, 64) : 16 * s.entre(1, 3));
        regler(m, t, 0, id::motif_division, s.une_sur(2) ? 3 : s.entre(0, 4));
        regler(m, t, 0, id::motif_suit, s.entre(0, 1));
        regler(m, t, 0, id::motif_swing, s.une_sur(3) ? s.entre(50, 75) : 50);
        regler(m, t, 0, id::motif_humain, s.une_sur(2) ? s.entre(0, 100) : 0);
        regler(m, t, 0, id::motif_egrenage, s.une_sur(3) ? s.entre(1, 80) : 0);
        for (int f = 0; f < FUTS && kit; f++)
            if (s.une_sur(3)) regler(m, t, f, id::fut_jeu_longueur, s.entre(1, 64));
        for (int r = 0; r < (kit ? FUTS : 1) * seq::PAS; r++) {
            if (s.une_sur(kit ? 3 : 2)) continue;
            regler(m, t, r, kit ? id::frappe_actif : id::pas_actif, 1);
            regler(m, t, r, kit ? id::frappe_velocite : id::pas_velocite, s.entre(1, 127));
            regler(m, t, r, kit ? id::frappe_chance : id::pas_chance, s.une_sur(3) ? s.entre(20, 100) : 100);
            regler(m, t, r, kit ? id::frappe_roulement : id::pas_roulement, s.une_sur(4) ? s.entre(2, 4) : 1);
            regler(m, t, r, kit ? id::frappe_elan : id::pas_elan, s.entre(-60, 60));
            regler(m, t, r, kit ? id::frappe_decalage : id::pas_decalage, s.une_sur(3) ? s.entre(-50, 50) : 0);
            const auto n = kit ? seq::numero_de_la_frappe(t, r) : static_cast<std::uint16_t>(r);
            if (s.une_sur(4)) m.verrouiller(static_cast<std::uint8_t>(t), n, 1, id::saturation_gain, s.entre(1, 20));
            if (kit) {
                if (s.une_sur(4)) m.verrouiller(static_cast<std::uint8_t>(t), n, static_cast<std::uint16_t>(r / seq::PAS), id::fut_corps_accord, s.entre(40, 400));
                continue;
            }
            regler(m, t, r, id::pas_note, s.entre(40, 80));
            regler(m, t, r, id::pas_degre, s.entre(0, 5));
            regler(m, t, r, id::pas_duree, s.entre(1, 6));
            regler(m, t, r, id::pas_glisse, s.une_sur(4) ? 1 : 0);
            if (s.une_sur(4)) m.verrouiller(static_cast<std::uint8_t>(t), n, 0, id::filtre1_coupure, s.entre(100, 9000));
        }
    }
}

// La variation de chaque piste à chaque mesure.
using Suivies = std::array<std::array<int, MESURES>, TRANCHES>;
int impulsions(const seq::Morceau& m, int t) { return seq::DIVISIONS[m.motifs[static_cast<std::size_t>(t)].division]; }
// Le pas écrit qu'on doit entendre au pas k de cette voie.
int attendu(const seq::Morceau& m, const Suivies& v, int voie, int k) {
    const int t = seq::piste_de(voie), mesure = std::min(k * impulsions(m, t) / seq::IMPULSIONS_MESURE, MESURES - 1);
    return (v[static_cast<std::size_t>(t)][static_cast<std::size_t>(mesure)] * 16 + k % m.longueur_de(voie)) % seq::PAS;
}

// Le même morceau, sans variation : chaque rangée porte, de la première à la dernière mesure, une copie de ce que l'autre y
// joue. Sa boucle a soixante-quatre pas.
void recopier_a_la_main(const seq::Morceau& m, const Suivies& v, seq::Morceau& vers) {
    for (int voie = 0; voie < seq::VOIES; voie++) {
        const int t = seq::piste_de(voie);
        if (!m.vit(voie)) continue;
        for (int k = 0; k < seq::PAS; k++) {
            const seq::Pas& p = m.pas[static_cast<std::size_t>(voie)][static_cast<std::size_t>(attendu(m, v, voie, k))];
            seq::Pas& q = vers.pas[static_cast<std::size_t>(voie)][static_cast<std::size_t>(k)];
            q = p;
            q.verrous = seq::AUCUN_VERROU;
            const auto n = seq::est_un_fut(voie) ? seq::numero_de_la_frappe(t, seq::fut_de(voie) * seq::PAS + k) : static_cast<std::uint16_t>(k);
            for (std::uint16_t i = p.verrous; i != seq::AUCUN_VERROU; i = m.verrou(i).suivant)
                VERIFIER(vers.verrouiller(static_cast<std::uint8_t>(t), n, m.verrou(i).rang, m.verrou(i).id, m.verrou(i).valeur));
        }
    }
    for (const int t : LES_PISTES) {
        regler(vers, t, 0, id::motif_longueur, 64);
        for (int f = 0; f < FUTS; f++) regler(vers, t, f, id::fut_jeu_longueur, 0);
    }
}

std::string dit(const Evt& x) {
    const Evenement& e = x.e;
    char c[200];
    std::snprintf(c, sizeof c, "%lld : %d, note %d, rang %d, id %d, valeur %.9g, glisse %d, fraction %.6f, impulsion %.6f, frappe %d/%d", static_cast<long long>(x.t),
                  static_cast<int>(e.sorte), e.note, e.rang, e.id, e.valeur, e.glisse, e.fraction, e.impulsion, e.coup, e.coups);
    return c;
}

// Quelle variation joue au premier temps de chaque mesure : « A » à « D », « . » : rien.
struct UneBasse {
    static constexpr std::int64_t MESURE = 96000;   // à 120 BPM et 48 kHz
    static constexpr int BASSE = 1;
    Atelier a;
    explicit UneBasse(int depart = 0) {
        for (int v = 0; v < 4; v++) {
            regler(*a.morceau, BASSE, 16 * v, id::pas_actif, 1);
            regler(*a.morceau, BASSE, 16 * v, id::pas_note, 60 + v);
        }
        regler(*a.morceau, BASSE, 0, id::motif_sens, 5);
        regler(*a.morceau, BASSE, 0, id::motif_suit, 0);
        regler(*a.morceau, MORCEAU, 0, id::morceau_nb_scenes, 3);
        regler(*a.morceau, MORCEAU, 0, id::morceau_depart, depart);
        for (int s = 0; s < 3; s++) regler(*a.morceau, MORCEAU, s, id::scene_cycle, 3);
        regler(*a.morceau, MORCEAU, 1, id::scene_variation_basse, 2);      // la deuxième scène : B
    }
    void jusqua(double mesures) { a.jusqua(static_cast<std::int64_t>(mesures * MESURE), 512); }
    std::string entendu(std::int64_t depuis = 0) const {
        std::string s;
        for (std::int64_t t = depuis; t < a.t; t += MESURE) {
            char c = '.';
            for (const Evt& x : a.evts)
                if (x.e.sorte == Fait::NoteJouee && x.t >= t && x.t < t + MESURE) c = static_cast<char>('A' + x.e.note - 60);
            s += c;
        }
        return s;
    }
    seq::VariationDite dite() const { return a.s->place().variations[BASSE]; }
};

}  // namespace

ESSAI(variations_comme_recopiees_a_la_main) {
    std::size_t evenements = 0, frappes = 0, changees = 0;
    for (std::uint32_t graine = 1; graine <= 40; graine++) {
        Suite s(graine * 53);
        Atelier a, main;
        {
            Suite x(graine), y(graine);
            morceau_au_hasard(*a.morceau, x);
            morceau_au_hasard(*main.morceau, y);
        }
        // Ce qui les change : 0, la piste ; 1, le déroulé et ses scènes ; 2, la main ; 3, des scènes lancées dans la boucle,
        // et la main par-dessus.
        const int comment = static_cast<int>(graine % 4);
        Suivies v{};
        for (const int t : LES_PISTES)
            for (int x = 0; x < MESURES; x++) v[static_cast<std::size_t>(t)][static_cast<std::size_t>(x)] = comment == 0 && x > 0 ? v[static_cast<std::size_t>(t)][0] : s.entre(0, 3);
        std::array<std::array<bool, MESURES>, PISTES> a_la_main{};
        for (int i = 0; i < PISTES; i++) {
            const int t = LES_PISTES[static_cast<std::size_t>(i)];
            const auto& siennes = v[static_cast<std::size_t>(t)];
            const int sienne = comment == 0 ? siennes[0] : s.entre(0, 3);
            regler(*a.morceau, t, 0, id::motif_depart, sienne);
            for (int x = 0; x < MESURES; x++) {
                const auto m = static_cast<std::size_t>(x);
                changees += x > 0 && siennes[m] != siennes[m - 1];
                a_la_main[static_cast<std::size_t>(i)][m] = comment == 2 || (comment == 3 && s.une_sur(3));
                if (comment != 1 && comment != 3) continue;
                // Lancée à la main, la scène en dit une autre ; égale à celle de la piste, la scène n'en dit rien une fois sur deux.
                const int dite = a_la_main[static_cast<std::size_t>(i)][m] ? s.entre(0, 4) : (siennes[m] == sienne && s.une_sur(2) ? 0 : siennes[m] + 1);
                regler(*a.morceau, MORCEAU, x, scene_de(i), dite);
            }
        }
        recopier_a_la_main(*a.morceau, v, *main.morceau);
        a.charger();
        main.charger();
        const auto lancer = [&](int x) {
            if (comment == 3) {
                a.s->lancer_scene(x);
                main.s->lancer_scene(x);
            }
            for (int i = 0; i < PISTES; i++)
                if (a_la_main[static_cast<std::size_t>(i)][static_cast<std::size_t>(x)]) {
                    const int t = LES_PISTES[static_cast<std::size_t>(i)];
                    a.s->lancer_variation(t, v[static_cast<std::size_t>(t)][static_cast<std::size_t>(x)]);
                }
        };
        lancer(0);
        for (Atelier* q : {&a, &main}) {
            if (comment == 1) q->s->lire_deroule(0, 0);
            else q->s->lire(0);
        }
        const double mesure = a.s->par_impulsion() * seq::IMPULSIONS_MESURE;
        for (int x = 1; x < MESURES; x++) {
            // Demandé n'importe où dans la mesure d'avant, plus tôt que ce qu'un pas en avance décide.
            const auto quand = static_cast<std::int64_t>((x - 1 + s.entre(1, 80) / 100.0) * mesure);
            a.jusqua(quand, static_cast<std::uint32_t>(s.entre(1, 900)));
            main.jusqua(quand, 512);
            lancer(x);
        }
        for (Atelier* q : {&a, &main}) {
            q->jusqua(static_cast<std::int64_t>(MESURES * mesure) + 48000, 512);
            q->s->arreter();
            q->rendre(64);
            VERIFIER(q->en_ordre && q->s->oublies() == 0 && q->s->retenus() == 0);
        }
        for (const int t : LES_PISTES) {
            // Les soixante-quatre pas de la copie : deux mesures à la triple croche, quatre au moins sinon. Moins les deux derniers,
            // dont une note liée regarde le pas d'après, et ce qu'un pas de plus avance (70 ms).
            const int d = impulsions(*a.morceau, t);
            const double fin = std::min(MESURES * 96 / d, seq::PAS) * d / 96.0 * mesure - 2 * d / 96.0 * mesure - 0.08 * 48000;
            const auto les_siens = [&](const Atelier& q) {
                std::vector<Evt> l;
                for (const Evt& e : q.evts)
                    if (e.e.sorte != Fait::Scene && e.e.sorte != Fait::Arret && e.e.tranche == t && static_cast<double>(e.t) < fin) l.push_back(e);
                return l;
            };
            const std::vector<Evt> l = les_siens(a), k = les_siens(main);
            evenements += l.size();
            VERIFIER(l.size() == k.size());
            for (std::size_t i = 0; i < std::min(l.size(), k.size()); i++) {
                frappes += l[i].e.sorte == Fait::Frappe;
                // Une note dit le pas écrit qu'elle lit : les places de la console DS y sont.
                const bool pas = l[i].e.sorte != Fait::NoteJouee || l[i].e.pas - 1 == attendu(*a.morceau, v, seq::voie_de(t), k[i].e.pas - 1);
                if (dit(l[i]) == dit(k[i]) && pas) continue;
                echec(__FILE__, __LINE__, "morceau " + std::to_string(graine) + ", piste " + std::to_string(t) + " : « " + dit(l[i]) + " », et à la main « " + dit(k[i]) + " »" + (pas ? "" : ", d'un autre pas"));
                break;
            }
        }
    }
    if (au_banc) std::printf("    40 morceaux, %zu changements de variation, %zu événements dont %zu frappes, les mêmes\n", changees, evenements, frappes);
    VERIFIER(evenements > 20000 && frappes > 5000 && changees > 500);
}
SEQUENCE_AU_BANC(variations_comme_recopiees_a_la_main)

ESSAI(variations_partent_comme_une_scene) {
    const auto lancer = [](int depart, double quand) {
        UneBasse b(depart);
        b.a.charger();
        b.a.s->lire(0);
        b.jusqua(quand);
        b.a.s->lancer_variation(1, 2);
        const seq::VariationDite d = b.dite();
        VERIFIER(d.joue == 0 && d.attend == 2);
        b.jusqua(7);
        VERIFIER(b.dite() == (seq::VariationDite{2, -1, 0}));
        return b.entendu() + " " + std::to_string(d.mesure);
    };
    VERIFIER_TEXTE(lancer(0, 0.5), "ACCCCCC 1");        // la mesure suivante
    VERIFIER_TEXTE(lancer(0, 2), "AACCCCC 2");          // demandée juste avant : celle-ci
    VERIFIER_TEXTE(lancer(1, 0.5), "AAAACCC 4");        // aux quatre mesures
    VERIFIER_TEXTE(lancer(2, 0.5), "AAACCCC 3");        // à la fin du cycle (3)
    VERIFIER_TEXTE(lancer(2, 3.1), "AAAAAAC 6");

    // Redemandée, elle s'annule ; une autre la remplace ; ce qui n'existe pas ne fait rien.
    UneBasse b;
    b.a.charger();
    b.a.s->lire(0);
    b.jusqua(0.5);
    b.a.s->lancer_variation(1, 2);
    b.a.s->lancer_variation(1, 2);
    VERIFIER(b.dite().attend == -1);
    b.a.s->lancer_variation(1, 2);
    b.a.s->lancer_variation(1, 3);
    b.a.s->lancer_variation(1, 4);
    b.a.s->lancer_variation(1, -2);
    b.a.s->lancer_variation(5, 1);
    VERIFIER(b.dite().attend == 3);
    b.jusqua(1.5);
    VERIFIER_TEXTE(b.entendu(), "AD");
    // La boucle va d'un bout à l'autre : trente-deux pas depuis D lisent D, puis A.
    regler(b.a, 1, 0, id::motif_longueur, 32);
    b.jusqua(6);
    VERIFIER_TEXTE(b.entendu(), "ADDADA");
    // Rendue à sa scène, puis la piste elle-même change : tout de suite.
    b.a.s->lancer_variation(1, DE_LA_SCENE);
    VERIFIER(b.dite().joue == 3 && b.dite().attend == 0);
    b.jusqua(6.5);
    regler(b.a, 1, 0, id::motif_longueur, 16);
    regler(b.a, 1, 0, id::motif_depart, 2);
    VERIFIER(b.dite().joue == 2);
    b.jusqua(8);
    VERIFIER_TEXTE(b.entendu(6 * UneBasse::MESURE), "AC");
}

ESSAI(variations_et_les_scenes) {
    // Une scène qui part les remplace ; demandée après une variation, elle l'annule ; avant, la variation part avec elle.
    const auto jouer = [](auto&& demander) {
        UneBasse b;
        b.a.charger();
        b.a.s->lancer_variation(1, 3);              // à l'arrêt : tout de suite
        VERIFIER(b.dite().joue == 3);
        b.a.s->lire(0);
        b.jusqua(1.5);
        demander(*b.a.s);
        b.jusqua(4);
        return b.entendu();
    };
    VERIFIER_TEXTE(jouer([](seq::Sequenceur&) {}), "DDDD");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_scene(1); }), "DDBB");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_scene(2); }), "DDAA");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_variation(1, 2); s.lancer_scene(1); }), "DDBB");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_scene(1); s.lancer_variation(1, 2); }), "DDCC");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_scene(1); s.lancer_variation(1, DE_LA_SCENE); }), "DDBB");
    // Une case de la scène qui joue vaut tout de suite, celle d'une autre quand elle part.
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) {
        s.lancer_scene(1);
        VERIFIER(s.regler(255, 1, id::scene_variation_basse, 4));
    }), "DDDD");
    UneBasse b;
    b.a.charger();
    b.a.s->lire(0);
    b.jusqua(0.5);
    regler(b.a, MORCEAU, 0, id::scene_variation_basse, 3);
    b.jusqua(2);
    VERIFIER_TEXTE(b.entendu(), "AC");
    // Une scène qui change de rang emmène ce qu'elle en dit.
    VERIFIER(b.a.s->deplacer_scene(0, 2, 3) && b.dite().joue == 2);
    b.jusqua(3);
    VERIFIER_TEXTE(b.entendu(), "ACC");
}

ESSAI(variations_dans_le_deroule_et_a_l_arret) {
    // Trois scènes de trois mesures : la piste (A), B, la piste. Une variation demandée aux quatre mesures part au plus tard
    // avec la scène d'après, et l'emporte sur elle ; la suivante la remplace.
    UneBasse b(1);
    b.a.charger();
    b.a.s->lancer_variation(1, 3);
    b.a.s->lire_deroule(0, 0);
    VERIFIER(b.dite().joue == 0);
    b.jusqua(1.5);
    b.a.s->lancer_variation(1, 2);
    VERIFIER(b.dite() == (seq::VariationDite{0, 2, 3}));
    b.jusqua(9.5);
    VERIFIER_TEXTE(b.entendu(), "AAACCCAAA.");
    // À l'arrêt, la boucle retrouve la sienne, celle qui attendait ne part pas.
    VERIFIER(!b.a.s->place().lecture && b.dite() == (seq::VariationDite{3, -1, 0}));
    b.a.s->lire(0);
    b.a.rendre(100);
    b.a.s->lancer_variation(1, 1);
    b.a.s->arreter();
    VERIFIER(b.dite() == (seq::VariationDite{3, -1, 0}));
    // Un autre morceau n'en sait rien.
    b.a.charger();
    VERIFIER(b.dite() == (seq::VariationDite{0, -1, 0}));
}

// Ce que dure un tour du morceau ne compte que les pas que lit la variation.
ESSAI(variations_le_tour_du_morceau) {
    const auto m = std::make_unique<seq::Morceau>();
    regler(*m, MORCEAU, 0, id::morceau_nb_accords, 1);
    const auto tour = [&] { return outils::tour_du_morceau(*m, seq::TOUTES); };
    regler(*m, 1, 0, id::motif_longueur, 48);
    regler(*m, 1, 50, id::pas_actif, 1);
    VERIFIER(tour() == 1);
    regler(*m, 1, 0, id::motif_depart, 1);
    VERIFIER(tour() == 3);
    regler(*m, MORCEAU, 0, id::scene_variation_basse, 1);
    VERIFIER(tour() == 1);
}
