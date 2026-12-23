// TakoTakt Atelier : Break et Roulement (live/jeu.h), par le séquenceur seul. Ce que le geste ne touche pas joue comme
// sans lui, au même échantillon ; ce qu'il retient ou ajoute tombe sur la grille du morceau.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <iterator>
#include <vector>

#include "essai.h"
#include "registre_gen.h"
#include "sequence/maquettes.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;
namespace geste = reg::geste;

constexpr int BASSE = 1, BATTERIE_ = 4, KICK = 0, CAISSE = 1;

// Le morceau des maquettes, sur la scène qui joue tout.
struct UnePartie {
    double frequence;
    essais::Atelier a;
    explicit UnePartie(double f = 48000, double tempo = 124, double swing = 50) : frequence(f), a(f) {
        dire_les_maquettes([this](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { a.morceau->regler(t, rang, i, v); });
        a.morceau->regler(255, 0, id::morceau_tempo, tempo);
        a.morceau->regler(255, 0, id::morceau_swing, swing);
        a.charger();
    }
    double pas() const { return 60 * frequence / (a.morceau->tempo * 4); }        // une double croche, en échantillons
    void jusqu_au_pas(double p) { a.jusqua(static_cast<std::int64_t>(std::ceil(p * pas())), 64); }
};

bool du_fut(const Evt& x, int f) { return x.e.sorte == Fait::Frappe && x.e.tranche == BATTERIE_ && x.e.rang == f; }
bool de_la_basse(const Evt& x) { return x.e.tranche == BASSE && (x.e.sorte == Fait::NoteJouee || x.e.sorte == Fait::NoteRelachee); }

template <typename F>
std::vector<Evt> ceux(const std::vector<Evt>& tous, F garder) {
    std::vector<Evt> v;
    std::copy_if(tous.begin(), tous.end(), std::back_inserter(v), garder);
    return v;
}
bool memes(const std::vector<Evt>& a, const std::vector<Evt>& b) {
    return std::equal(a.begin(), a.end(), b.begin(), b.end(), [](const Evt& x, const Evt& y) {
        return x.t == y.t && x.e.sorte == y.e.sorte && x.e.tranche == y.e.tranche && x.e.rang == y.e.rang && x.e.note == y.e.note && x.e.valeur == y.e.valeur;
    });
}

}  // namespace

ESSAI(live_break_coupe_le_kick_et_la_basse) {
    UnePartie temoin, p;
    for (UnePartie* x : {&temoin, &p}) x->a.s->lire(0);
    // Pris au milieu de la deuxième mesure, rendu au milieu de la quatrième.
    temoin.jusqu_au_pas(96);
    p.jusqu_au_pas(24.5);
    p.a.s->doser(geste::break_, 0.5);
    const std::int64_t pris = p.a.t;
    p.jusqu_au_pas(56.5);
    p.a.s->doser(geste::break_, 0);
    const std::int64_t rendu = p.a.t;
    p.jusqu_au_pas(96);
    // Le reste joue comme si de rien n'était, à l'échantillon.
    const auto le_reste = [](const Evt& x) { return !du_fut(x, KICK) && !de_la_basse(x); };
    VERIFIER(memes(ceux(p.a.evts, le_reste), ceux(temoin.a.evts, le_reste)));
    // Eux : rien pendant le geste, les mêmes avant et après.
    const auto kick = [](const Evt& x) { return du_fut(x, KICK); };
    const auto dehors = [&](const Evt& x) { return kick(x) && (x.t < pris || x.t >= rendu); };
    VERIFIER(memes(ceux(p.a.evts, kick), ceux(temoin.a.evts, dehors)));
    VERIFIER(ceux(temoin.a.evts, kick).size() >= ceux(p.a.evts, kick).size() + 8);
    // La basse qui sonnait finit au moment du geste, et aucune ne part.
    int tenues = 0;
    for (const Evt& x : p.a.evts) {
        if (!de_la_basse(x)) continue;
        if (x.e.sorte == Fait::NoteJouee) VERIFIER(x.t < pris || x.t >= rendu);
        if (x.t <= pris) tenues += x.e.sorte == Fait::NoteJouee ? 1 : -1;
    }
    VERIFIER(tenues == 0);
    // Un kick isolé se tait aussi : c'est le geste du moment.
    p.a.s->ecouter_seule(BASSE, true);
    p.a.s->doser(geste::break_, 1);
    p.a.evts.clear();
    p.jusqu_au_pas(128);
    VERIFIER(ceux(p.a.evts, [](const Evt& x) { return x.e.sorte == Fait::NoteJouee; }).empty());
}

ESSAI(live_le_roulement_tombe_sur_la_grille) {
    // Chaque coup, contre la grille du morceau comptée du départ, pendant une minute : à l'échantillon près.
    for (const double tempo : {87.3, 124.0, 174.0})
        for (const double dose : {0.5, 1.0}) {
            UnePartie p(48000, tempo);
            p.a.s->lire(0);
            p.jusqu_au_pas(2.3);
            p.a.s->doser(geste::roulement, dose);
            const double pas = p.pas() / (dose > 0.7 ? 2 : 1);
            p.a.jusqua(60 * 48000, 64);
            const std::vector<Evt> coups = ceux(p.a.evts, [&](const Evt& x) { return du_fut(x, CAISSE) && x.t > static_cast<std::int64_t>(2.3 * p.pas()); });
            const auto premier = static_cast<std::int64_t>(dose > 0.7 ? 5 : 3);
            double pire = 0;
            bool monte = true;
            for (std::size_t k = 0; k < coups.size(); k++) {
                pire = std::max(pire, std::fabs(static_cast<double>(coups[k].t) - static_cast<double>(premier + static_cast<std::int64_t>(k)) * pas));
                monte = monte && (k == 0 ? coups[k].e.valeur == 50 : coups[k].e.valeur >= coups[k - 1].e.valeur) && coups[k].e.valeur <= 127;
            }
            const auto attendus = static_cast<std::size_t>(60 * 48000 / pas) - static_cast<std::size_t>(premier);
            std::printf("    %.1f BPM, 1/%d : %zu coups, à %.2f échantillon au pire, de %.0f à %.0f\n", tempo, dose > 0.7 ? 32 : 16, coups.size(), pire,
                        coups.empty() ? 0 : coups.front().e.valeur, coups.empty() ? 0 : coups.back().e.valeur);
            VERIFIER(pire <= 1 && monte && !coups.empty() && coups.back().e.valeur == 127);
            VERIFIER(coups.size() >= attendus && coups.size() <= attendus + 1);
        }
}

ESSAI(live_le_roulement_prend_la_place_de_la_caisse) {
    UnePartie temoin, p;
    for (UnePartie* x : {&temoin, &p}) x->a.s->lire(0);
    temoin.jusqu_au_pas(64);
    p.jusqu_au_pas(16.5);
    p.a.s->doser(geste::roulement, 0.5);
    p.jusqu_au_pas(32.5);
    p.a.s->doser(geste::roulement, 0);
    p.jusqu_au_pas(64);
    // Seize coups, un par double croche, et pas un du motif par-dessus ; tout le reste est intact.
    const auto caisse = [&](const Evt& x) { return du_fut(x, CAISSE) && x.t > static_cast<std::int64_t>(16.5 * p.pas()) && x.t < static_cast<std::int64_t>(32.5 * p.pas()); };
    VERIFIER(ceux(p.a.evts, caisse).size() == 16);
    const auto pas_la_caisse = [](const Evt& x) { return !du_fut(x, CAISSE); };
    VERIFIER(memes(ceux(p.a.evts, pas_la_caisse), ceux(temoin.a.evts, pas_la_caisse)));
    // Rendu, le motif de la caisse reprend tel quel.
    const auto apres = [&](const Evt& x) { return du_fut(x, CAISSE) && x.t > static_cast<std::int64_t>(32.5 * p.pas()); };
    VERIFIER(!ceux(p.a.evts, apres).empty() && memes(ceux(p.a.evts, apres), ceux(temoin.a.evts, apres)));
}

ESSAI(live_le_roulement_suit_le_swing_et_la_pression) {
    // Avec du swing, un coup impair tombe où tomberait le pas. La pression passe à la triple croche, puis en revient,
    // sans coup double ni trou.
    UnePartie p(48000, 124, 62);
    p.a.s->lire(0);
    p.a.s->doser(geste::roulement, 0.5);
    p.jusqu_au_pas(8.9);
    p.a.s->doser(geste::roulement, 0.8);
    p.jusqu_au_pas(16.9);
    p.a.s->doser(geste::roulement, 0.7);            // pas encore assez relâché
    p.jusqu_au_pas(20.9);
    p.a.s->doser(geste::roulement, 0.6);
    p.jusqu_au_pas(28.9);
    std::vector<double> ou;
    for (const Evt& x : p.a.evts)
        if (du_fut(x, CAISSE)) ou.push_back(static_cast<double>(x.t) / p.pas());
    // Au swing de 62 %, l'impair d'une paire tombe à 1,24 pas.
    std::vector<double> attendus;
    for (int k = 0; k < 58; k++) {
        const double place = 0.5 * k, paire = std::floor(place / 2) * 2, x = place - paire;
        const bool fin = place > 8.5 && place < 21;
        if (!fin && k % 2 != 0) continue;
        attendus.push_back(paire + (x < 1 ? x * 1.24 : 1.24 + (x - 1) * 0.76));
    }
    VERIFIER(ou.size() == attendus.size());
    for (std::size_t k = 0; k < std::min(ou.size(), attendus.size()); k++) VERIFIER_PROCHE(ou[k], attendus[k], 2 / p.pas());
}

ESSAI(live_les_gestes_du_jeu_passent_l_arret_et_le_projet) {
    UnePartie p;
    p.a.s->doser(geste::roulement, 0.5);
    p.a.s->doser(geste::break_, 0.5);
    p.a.jusqua(48000, 64);
    VERIFIER(p.a.evts.empty() && !p.a.s->roule());         // à l'arrêt, rien ne roule
    const auto coups = [&] { return ceux(p.a.evts, [](const Evt& x) { return du_fut(x, CAISSE); }).size(); };
    const auto kicks = [&] { return ceux(p.a.evts, [](const Evt& x) { return du_fut(x, KICK); }).size(); };
    for (int fois = 0; fois < 2; fois++) {
        p.a.evts.clear();
        p.a.s->lire(0);
        const std::int64_t debut = p.a.t;
        p.a.jusqua(debut + static_cast<std::int64_t>(std::ceil(15.5 * p.pas())), 64);
        VERIFIER(coups() == 16 && kicks() == 0 && p.a.s->roule());
        p.a.s->arreter();
        p.a.jusqua(p.a.t + 6400, 64);
    }
    // Le déroulé s'arrête au bout, roulement tenu : le coup de la mesure d'après ne part pas.
    p.a.s->regler(255, 0, id::morceau_nb_scenes, 1);
    p.a.s->regler(255, 0, id::scene_cycle, 1);
    p.a.evts.clear();
    p.a.s->lire_deroule(0, 0);
    p.a.jusqua(p.a.t + static_cast<std::int64_t>(40 * p.pas()), 64);
    VERIFIER(coups() == 16 && !p.a.s->place().lecture);
}

ESSAI(live_la_taille_des_blocs_ne_change_pas_le_jeu) {
    const auto jouer = [](std::uint32_t bloc) {
        UnePartie p(48000, 143.7, 57);
        p.a.s->lire(0);
        // Les gestes tombent à des multiples de 4 096, que toutes ces tailles divisent.
        for (int k = 0; k < 40; k++) {
            p.a.s->doser(k % 3 == 0 ? geste::break_ : geste::roulement, k % 5 == 0 ? 0 : 0.2 * (k % 5) + 0.15);
            p.a.jusqua((k + 1) * 8192, bloc);
        }
        return p.a.evts;
    };
    const std::vector<Evt> un = jouer(64);
    VERIFIER(un.size() > 200);
    for (const std::uint32_t bloc : {1u, 16u, 512u, 4096u}) VERIFIER(memes(jouer(bloc), un));
}
