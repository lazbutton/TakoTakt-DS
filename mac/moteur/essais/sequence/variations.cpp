// TakoTakt Atelier : les quatre variations d'une piste (S510), au séquenceur. Ce que joue une piste qui en change est ce que
// joue le même morceau où on les a recopiées à la main, l'une derrière l'autre : événement par événement, hasard, swing,
// décalages, glissés, verrous et boucles de fûts compris. Et le moment où l'une prend la place de l'autre. Puis les cases :
// ce qu'on lance pour une seule piste est ce que joueraient des scènes écrites à la main.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <string>
#include <utility>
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

// Huit pistes, dont deux kits ; deux cent cinquante-six pas chacune, tout au hasard, et tout ce que chaque voie tire pour elle.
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
        regler(m, t, 0, id::motif_longueur, s.une_sur(4) ? s.entre(1, s.une_sur(2) ? 128 : 64) : 16 * s.entre(1, 3));
        regler(m, t, 0, id::motif_division, s.une_sur(2) ? 3 : s.entre(0, 4));
        regler(m, t, 0, id::motif_suit, s.entre(0, 1));
        regler(m, t, 0, id::motif_swing, s.une_sur(3) ? s.entre(50, 75) : 50);
        regler(m, t, 0, id::motif_humain, s.une_sur(2) ? s.entre(0, 100) : 0);
        regler(m, t, 0, id::motif_egrenage, s.une_sur(3) ? s.entre(1, 80) : 0);
        for (int f = 0; f < FUTS && kit; f++)
            if (s.une_sur(3)) regler(m, t, f, id::fut_jeu_longueur, s.entre(1, s.une_sur(4) ? 128 : 64));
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
                if (s.une_sur(4)) m.verrouiller(static_cast<std::uint8_t>(t), n, static_cast<std::uint16_t>(seq::fut_du_rang(r)), id::fut_corps_accord, s.entre(40, 400));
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
    // Pas à pas : au bout de ses quatre lettres, A à D, E à H, I à L ou M à P, elle en reprend le début ; plus longue, au bout de
    // ses huit, A à H ou I à P.
    const int tour = std::max(int{m.motifs[static_cast<std::size_t>(t)].longueur}, m.longueur_de(voie)) > 64 ? 128 : 64;
    int ici = v[static_cast<std::size_t>(t)][static_cast<std::size_t>(mesure)] * 16;
    for (int i = k % m.longueur_de(voie); i > 0; i--)
        if (++ici % tour == 0) ici -= tour;
    return ici;
}

// Le même morceau, sans variation : chaque rangée porte, de la première à la dernière mesure, une copie de ce que l'autre y
// joue. Sa boucle a soixante-quatre pas.
void recopier_a_la_main(const seq::Morceau& m, const Suivies& v, seq::Morceau& vers) {
    for (int voie = 0; voie < seq::VOIES; voie++) {
        const int t = seq::piste_de(voie);
        if (!m.vit(voie)) continue;
        for (int k = 0; k < 64; k++) {
            const seq::Pas& p = m.pas[static_cast<std::size_t>(voie)][static_cast<std::size_t>(attendu(m, v, voie, k))];
            seq::Pas& q = vers.pas[static_cast<std::size_t>(voie)][static_cast<std::size_t>(k)];
            q = p;
            q.verrous = seq::AUCUN_VERROU;
            const auto n = seq::est_un_fut(voie) ? seq::numero_de_la_frappe(t, seq::rang_de_la_frappe(seq::fut_de(voie), k)) : static_cast<std::uint16_t>(k);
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
            for (int x = 0; x < MESURES; x++) v[static_cast<std::size_t>(t)][static_cast<std::size_t>(x)] = comment == 0 && x > 0 ? v[static_cast<std::size_t>(t)][0] : s.entre(0, seq::VARIATIONS - 1);
        std::array<std::array<bool, MESURES>, PISTES> a_la_main{};
        for (int i = 0; i < PISTES; i++) {
            const int t = LES_PISTES[static_cast<std::size_t>(i)];
            const auto& siennes = v[static_cast<std::size_t>(t)];
            const int sienne = comment == 0 ? siennes[0] : s.entre(0, seq::VARIATIONS - 1);
            regler(*a.morceau, t, 0, id::motif_depart, sienne);
            for (int x = 0; x < MESURES; x++) {
                const auto m = static_cast<std::size_t>(x);
                changees += x > 0 && siennes[m] != siennes[m - 1];
                a_la_main[static_cast<std::size_t>(i)][m] = comment == 2 || (comment == 3 && s.une_sur(3));
                if (comment != 1 && comment != 3) continue;
                // Lancée à la main, la scène en dit une autre ; égale à celle de la piste, la scène n'en dit rien une fois sur deux.
                const int dite = a_la_main[static_cast<std::size_t>(i)][m] ? s.entre(0, seq::VARIATIONS) : (siennes[m] == sienne && s.une_sur(2) ? 0 : siennes[m] + 1);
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
            const double fin = std::min(MESURES * 96 / d, 64) * d / 96.0 * mesure - 2 * d / 96.0 * mesure - 0.08 * 48000;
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
    b.a.s->lancer_variation(1, 16);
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

// --- Une case de scène pour une seule piste -------------------------------------------------------

namespace {

constexpr int SILENCE = seq::Sequenceur::SILENCE;
constexpr std::uint16_t LES_FUTS_DU_MASQUE = 0xFF << CIBLE_FUT;
std::uint16_t cible(int t) { return static_cast<std::uint16_t>(1u << cible_de_piste(t)); }

// Ce que joue le morceau à une mesure, tel qu'une scène l'écrirait.
struct Etat {
    std::uint16_t jouent = 0;
    std::array<int, TRANCHES> lettres{};
    double energie = 0;
};
Etat de_la_scene(const seq::Morceau& m, int x) {
    Etat e;
    e.jouent = m.scenes[static_cast<std::size_t>(x)].jouent;
    e.energie = m.scenes[static_cast<std::size_t>(x)].energie;
    for (const int t : LES_PISTES) e.lettres[static_cast<std::size_t>(t)] = m.variation_de(t, x);
    return e;
}
// La loi d'une case, écrite une seconde fois : ce qu'elle change à ce qu'une scène dirait de cette piste.
void poser_la_case(Etat& e, const Etat& scene, int t, int quoi) {
    const auto k = static_cast<std::size_t>(t);
    if (quoi == SILENCE) {
        e.jouent = static_cast<std::uint16_t>(e.jouent & ~cible(t));
        return;
    }
    e.lettres[k] = quoi == DE_LA_SCENE ? scene.lettres[k] : quoi;
    e.jouent = static_cast<std::uint16_t>((e.jouent & ~cible(t)) | (quoi == DE_LA_SCENE ? scene.jouent & cible(t) : cible(t)));
    if (t != seq::BATTERIE) return;
    std::uint16_t futs = scene.jouent & LES_FUTS_DU_MASQUE;
    if (futs == 0 && quoi != DE_LA_SCENE) futs = LES_FUTS_DU_MASQUE;
    e.jouent = static_cast<std::uint16_t>((e.jouent & ~LES_FUTS_DU_MASQUE) | futs);
}

}  // namespace

ESSAI(cases_comme_des_scenes_ecrites_a_la_main) {
    std::size_t evenements = 0, lancees = 0, silences = 0, entrees = 0;
    for (std::uint32_t graine = 1; graine <= 40; graine++) {
        Suite s(graine * 71);
        // 0 : la boucle, sur une seule scène ; 1 : le déroulé, une scène par mesure ; 2 : la boucle, où des scènes partent aussi.
        const int comment = static_cast<int>(graine % 3);
        Atelier a, main;
        for (Atelier* q : {&a, &main}) {
            Suite x(graine + 500), y(graine * 97);
            seq::Morceau& m = *q->morceau;
            morceau_au_hasard(m, x);
            // La batterie d'une scène, parfois sans un seul fût ; des pistes et des fûts coupés à la main ; de l'énergie.
            for (int k = 0; k < MESURES; k++) {
                for (int f = 0; f < FUTS; f++)
                    if (y.une_sur(4) || k == 1) regler(m, MORCEAU, k, static_cast<std::uint16_t>(id::scene_fut1 + f), 0);
                for (int i = 0; i < PISTES; i++) {
                    if (y.une_sur(3)) regler(m, MORCEAU, k, static_cast<std::uint16_t>(id::scene_accords + cible_de_piste(LES_PISTES[static_cast<std::size_t>(i)])), 0);
                    regler(m, MORCEAU, k, scene_de(i), y.entre(0, 4));
                }
                if (graine % 2 == 0) regler(m, MORCEAU, k, id::scene_energie, y.entre(-30, 30));
            }
            for (const int t : LES_PISTES) {
                if (y.une_sur(5)) regler(m, t, 0, id::tranche_muet, 1);
                if (graine % 2 == 0 && est_un_kit(t)) regler(m, t, 0, id::motif_energie, y.entre(-40, 40));
            }
            if (y.une_sur(2)) regler(m, seq::BATTERIE, y.entre(0, 7), id::fut_jeu_muet, 1);
        }
        // Ce qu'on lance, mesure après mesure ; et ce que cela donne, écrit dans les scènes de l'autre.
        std::array<std::vector<std::pair<int, int>>, MESURES> cases;
        std::array<bool, MESURES> scene_part{};
        Etat e = de_la_scene(*a.morceau, 0), ici = e;
        std::array<Etat, MESURES> voulus{};
        voulus[0] = e;
        for (int x = 1; x < MESURES; x++) {
            const auto k = static_cast<std::size_t>(x);
            scene_part[k] = comment == 1 || (comment == 2 && s.une_sur(2));
            if (scene_part[k]) e = ici = de_la_scene(*a.morceau, x);
            for (const int t : LES_PISTES) {
                if (s.une_sur(2)) continue;
                const int quoi = s.une_sur(3) ? SILENCE : (s.une_sur(5) ? DE_LA_SCENE : s.entre(0, 3));
                cases[k].emplace_back(t, quoi);
                entrees += quoi != SILENCE && (e.jouent & cible(t)) == 0;
                silences += quoi == SILENCE && (e.jouent & cible(t)) != 0;
                poser_la_case(e, ici, t, quoi);
                lancees++;
            }
            voulus[k] = e;
        }
        for (int x = 0; x < MESURES; x++) {
            const Etat& v = voulus[static_cast<std::size_t>(x)];
            for (int c = 0; c < CIBLES; c++) regler(*main.morceau, MORCEAU, x, static_cast<std::uint16_t>(id::scene_accords + c), v.jouent >> c & 1);
            for (int i = 0; i < PISTES; i++) regler(*main.morceau, MORCEAU, x, scene_de(i), v.lettres[LES_PISTES[static_cast<std::size_t>(i)]] + 1);
            regler(*main.morceau, MORCEAU, x, id::scene_energie, v.energie);
        }
        const std::uint16_t muets = comment == 1 ? a.morceau->muets : std::uint16_t{0};
        a.charger();
        main.charger();
        for (Atelier* q : {&a, &main}) {
            if (comment == 1) {
                q->s->lire_deroule(0, 0);
            } else {
                q->s->lancer_scene(0);
                q->s->lire(0);
            }
        }
        const double mesure = a.s->par_impulsion() * seq::IMPULSIONS_MESURE;
        for (int x = 1; x <= MESURES; x++) {
            const auto quand = static_cast<std::int64_t>((x - 1 + s.entre(15, 80) / 100.0) * mesure);
            a.jusqua(quand, static_cast<std::uint32_t>(s.entre(1, 900)));
            main.jusqua(quand, 512);
            const auto joue = static_cast<std::uint16_t>(voulus[static_cast<std::size_t>(x - 1)].jouent & ~muets);
            VERIFIER(a.s->jouent() == joue && main.s->jouent() == joue);
            if (x == MESURES) break;
            const auto k = static_cast<std::size_t>(x);
            if (comment == 2 && scene_part[k]) a.s->lancer_scene(x);
            for (const auto& [t, quoi] : cases[k]) {
                // Une demande remplacée, ou annulée puis refaite, ne laisse rien.
                if (s.une_sur(4)) a.s->lancer_variation(t, s.entre(0, 3));
                if (s.une_sur(4)) a.s->lancer_case(t, (quoi + 2) % 5);
                a.s->lancer_case(t, quoi);
            }
            if (comment != 1) main.s->lancer_scene(x);
        }
        for (Atelier* q : {&a, &main}) {
            q->jusqua(static_cast<std::int64_t>((MESURES - 0.05) * mesure), 512);
            q->s->arreter();
            q->rendre(64);
            VERIFIER(q->en_ordre && q->s->oublies() == 0 && q->s->retenus() == 0);
        }
        const auto sans_les_scenes = [](const Atelier& q) {
            std::vector<Evt> l;
            for (const Evt& x : q.evts)
                if (x.e.sorte != Fait::Scene) l.push_back(x);
            return l;
        };
        const std::vector<Evt> l = sans_les_scenes(a), k = sans_les_scenes(main);
        evenements += l.size();
        VERIFIER(l.size() == k.size());
        for (std::size_t i = 0; i < std::min(l.size(), k.size()); i++) {
            if (l[i].e.tranche == k[i].e.tranche && l[i].e.pas == k[i].e.pas && dit(l[i]) == dit(k[i])) continue;
            echec(__FILE__, __LINE__, "morceau " + std::to_string(graine) + ", piste " + std::to_string(l[i].e.tranche) + " : « " + dit(l[i]) + " », et par des scènes, piste " + std::to_string(k[i].e.tranche) + " : « " + dit(k[i]) + " »");
            break;
        }
    }
    if (au_banc) std::printf("    40 morceaux, %zu cases (%zu font entrer une piste, %zu la font taire), %zu événements, les mêmes\n", lancees, entrees, silences, evenements);
    VERIFIER(evenements > 20000 && entrees > 60 && silences > 60);
}
SEQUENCE_AU_BANC(cases_comme_des_scenes_ecrites_a_la_main)

ESSAI(cases_les_regles) {
    using Case = seq::CaseDite;
    // La première scène tait la basse, la deuxième la joue (B), la troisième aussi (A).
    struct Muette : UneBasse {
        explicit Muette(int depart = 0) : UneBasse(depart) {
            regler(*a.morceau, MORCEAU, 0, id::scene_basse, 0);
            a.charger();
            a.s->lancer_scene(0);
            a.s->lire(0);
        }
        Case attend() const { return a.s->place().cases[BASSE]; }
        bool joue() const { return (a.s->jouent() >> cible_de_piste(BASSE) & 1) != 0; }
    };
    // Une lettre la fait entrer, à la mesure ; rien la fait sortir ; sa scène la reprend.
    Muette b;
    b.jusqua(0.5);
    b.a.s->lancer_case(1, 2);
    VERIFIER(b.attend() == (Case{2, 1}) && b.dite().attend == 2 && !b.joue());
    b.jusqua(2.5);
    VERIFIER(b.attend() == Case{} && b.joue() && b.dite().joue == 2);
    b.a.s->lancer_case(1, SILENCE);
    VERIFIER(b.attend() == (Case{SILENCE, 3}) && b.dite().attend == -1);
    b.jusqua(3.5);
    VERIFIER(!b.joue());
    // Une variation seule ne fait pas entrer ; la case, si. Elles partagent la même attente.
    b.a.s->lancer_variation(1, 3);
    b.jusqua(4.5);
    b.a.s->lancer_case(1, 1);
    b.a.s->lancer_variation(1, 0);
    VERIFIER(b.attend() == Case{} && b.dite().attend == 0);
    b.a.s->lancer_case(1, 0);
    VERIFIER(b.attend() == (Case{0, 5}));
    b.jusqua(5.5);
    // Redemandée, elle s'annule ; ce qui n'existe pas ne fait rien.
    b.a.s->lancer_case(1, SILENCE);
    b.a.s->lancer_case(1, SILENCE);
    b.a.s->lancer_case(1, SILENCE + 1);
    b.a.s->lancer_case(6, 1);
    VERIFIER(b.attend() == Case{});
    b.jusqua(6.5);
    b.a.s->lancer_case(1, DE_LA_SCENE);
    VERIFIER(b.attend() == (Case{DE_LA_SCENE, 7}));
    b.jusqua(8);
    VERIFIER_TEXTE(b.entendu(), ".CC..AA.");

    // Le moment que dit le morceau ; dans le déroulé, au plus tard à la fin de la scène.
    Muette quatre(1);
    quatre.jusqua(0.5);
    quatre.a.s->lancer_case(1, 3);
    VERIFIER(quatre.attend() == (Case{3, 4}));
    quatre.a.s->lire_deroule(1, 0);
    quatre.jusqua(1);
    quatre.a.s->lancer_case(1, SILENCE);
    VERIFIER(quatre.attend() == (Case{SILENCE, 6}));

    // Une scène qui part emporte tout ; demandée après la case, elle l'annule ; avant, la case part avec elle.
    const auto jouer = [](auto&& demander) {
        Muette m;
        m.jusqua(0.5);
        m.a.s->lancer_case(1, 3);
        m.jusqua(1.5);
        demander(*m.a.s);
        m.jusqua(4);
        return m.entendu();
    };
    VERIFIER_TEXTE(jouer([](seq::Sequenceur&) {}), ".DDD");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_scene(1); }), ".DBB");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_case(1, SILENCE); s.lancer_scene(1); }), ".DBB");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_scene(1); s.lancer_case(1, SILENCE); }), ".D..");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_scene(1); s.lancer_case(1, DE_LA_SCENE); }), ".DBB");
    VERIFIER_TEXTE(jouer([](seq::Sequenceur& s) { s.lancer_scene(1); s.lancer_case(1, 2); }), ".DCC");

    // À l'arrêt : tout de suite. Un arrêt oublie ce qui attendait, un autre morceau tout.
    Muette c;
    c.a.s->arreter();
    c.a.s->lancer_case(1, 1);
    VERIFIER(c.joue() && c.dite().joue == 1 && c.attend() == Case{});
    c.a.s->lire(0);
    c.jusqua(0.5);
    c.a.s->lancer_case(1, SILENCE);
    c.a.s->arreter();
    VERIFIER(c.joue() && c.attend() == Case{});
    c.a.charger();
    VERIFIER(c.dite().joue == 0);
}

ESSAI(cases_coupee_a_la_main_seule_et_break) {
    // Une piste coupée à la main : comme une scène qui part, la case la rétablit dans la boucle, pas dans le déroulé.
    const auto jouer = [](bool deroule, auto&& pendant) {
        UneBasse b;
        regler(*b.a.morceau, 1, 0, id::tranche_muet, 1);
        b.a.charger();
        if (deroule) b.a.s->lire_deroule(0, 0);
        else b.a.s->lire(0);
        b.jusqua(0.5);
        b.a.s->lancer_case(1, 2);
        b.jusqua(1.5);
        pendant(b);
        b.jusqua(3);
        return b.entendu();
    };
    const auto rien = [](UneBasse&) {};
    VERIFIER_TEXTE(jouer(false, rien), ".CC");
    VERIFIER_TEXTE(jouer(true, rien), "...");
    // Rétablie pendant que la case tient, elle la joue ; coupée de nouveau, elle se tait : dans les deux.
    VERIFIER_TEXTE(jouer(true, [](UneBasse& b) { regler(b.a, 1, 0, id::tranche_muet, 0); }), "..C");
    VERIFIER_TEXTE(jouer(false, [](UneBasse& b) { regler(b.a, 1, 0, id::tranche_muet, 1); }), ".C.");
    // Un réglage du morceau ne défait pas la case, dans le déroulé non plus.
    UneBasse d;
    regler(*d.a.morceau, MORCEAU, 0, id::scene_basse, 0);
    d.a.charger();
    d.a.s->lire_deroule(0, 0);
    d.jusqua(0.5);
    d.a.s->lancer_case(1, 3);
    d.jusqua(1.5);
    regler(d.a, MORCEAU, 0, id::scene_accords, 0);
    VERIFIER(d.a.s->deplacer_scene(1, 2, 3));
    d.jusqua(4);
    VERIFIER_TEXTE(d.entendu(), ".DDA");        // la scène d'après, elle, emporte tout
    // L'écoute seule d'une autre, puis Break : ils l'emportent.
    VERIFIER_TEXTE(jouer(false, [](UneBasse& b) { regler(b.a, 0, 0, id::tranche_solo, 1); }), ".C.");
    VERIFIER_TEXTE(jouer(false, [](UneBasse& b) { b.a.s->doser(reg::geste::break_, 1); }), ".C.");
}

ESSAI(cases_la_batterie_entre_avec_ses_futs) {
    const auto entrer = [](int futs, int quoi, bool deroule) {
        Atelier a;
        for (int f = 0; f < FUTS; f++) {
            regler(*a.morceau, seq::BATTERIE, f * 64, id::frappe_actif, 1);
            regler(*a.morceau, MORCEAU, 0, static_cast<std::uint16_t>(id::scene_fut1 + f), futs >> f & 1);
        }
        regler(*a.morceau, MORCEAU, 0, id::scene_batterie, 0);
        regler(*a.morceau, seq::BATTERIE, 1, id::fut_jeu_muet, 1);
        // L'énergie compte les fûts qui jouent : elle passe par les mêmes.
        regler(*a.morceau, seq::BATTERIE, 0, id::motif_energie, 10);
        a.charger();
        if (deroule) {
            a.s->lire_deroule(0, 0);
        } else {
            a.s->lancer_scene(0);
            a.s->lire(0);
        }
        a.jusqua(48000, 512);
        a.s->lancer_case(seq::BATTERIE, quoi);
        a.jusqua(96000 + 48000, 512);
        int entendus = 0;
        for (const Evt& x : a.evts)
            if (x.e.sorte == Fait::Frappe) entendus |= 1 << x.e.rang;
        return entendus;
    };
    VERIFIER(entrer(0b101, 0, false) == 0b101);     // ceux que dit sa scène, que la main ait coupé ou non
    VERIFIER(entrer(0b111, 0, false) == 0b111);
    VERIFIER(entrer(0, 0, false) == 0xFF);          // aucun : tous
    VERIFIER(entrer(0b101, DE_LA_SCENE, false) == 0 && entrer(0b101, SILENCE, false) == 0);
    VERIFIER(entrer(0b111, 0, true) == 0b101 && entrer(0, 0, true) == 0b11111101);      // le déroulé garde ce que la main coupe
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
