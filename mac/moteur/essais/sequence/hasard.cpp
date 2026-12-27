// TakoTakt Atelier : le hasard du séquenceur. Les chances sortent dans les mêmes proportions que sur la
// DS, pas par pas, sur mille mesures ; l'arpège au hasard et l'humain restent dans leurs bornes.
#include "essai.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

constexpr int MILLE = 1000;
constexpr int TOUR_DS = 16;        // pas

// Combien de fois chaque pas du tour a joué, et combien de fois deux tours de suite.
struct Compte {
    std::vector<int> fois = std::vector<int>(TOUR_DS), suites = std::vector<int>(TOUR_DS);
};

Compte compter(const std::vector<Joue>& v, int piste, int note, double par_pas) {
    std::vector<bool> joue(static_cast<std::size_t>(MILLE + 2) * TOUR_DS);
    for (const Joue& j : v)
        if (j.debut && j.piste == piste && (note < 0 || j.note == note)) joue[static_cast<std::size_t>(j.t / par_pas + 0.5)] = true;
    Compte c;
    for (std::size_t k = 0; k < static_cast<std::size_t>(MILLE) * TOUR_DS; k++) {
        c.fois[k % TOUR_DS] += joue[k] ? 1 : 0;
        c.suites[k % TOUR_DS] += joue[k] && joue[k + TOUR_DS] ? 1 : 0;
    }
    return c;
}

// À moins de cinq écarts-types de ce que veut la probabilité.
bool juste(int fois, double p, double n = MILLE) { return std::fabs(fois - n * p) <= 5 * std::sqrt(n * p * (1 - p)) + 1e-9; }

}  // namespace

ESSAI(sequence_les_chances_sortent_comme_sur_la_ds) {
    projet_t p;
    projet_vide(&p);
    p.tempo = 240;
    const int chances[TOUR_DS] = {0, 1, 5, 10, 20, 25, 33, 40, 50, 60, 66, 75, 90, 95, 99, 100};
    for (int i = 0; i < TOUR_DS; i++) {
        const auto c = static_cast<std::uint8_t>(chances[i]), autre = static_cast<std::uint8_t>(chances[TOUR_DS - 1 - i]);
        p.pistes[PISTE_MELODIE].pas[i] = {1, 60, 100, 1, c};
        p.pistes[PISTE_BASSE].pas[i] = {1, BASSE_FOND, 100, 1, autre};
        p.batterie.pas[FUT_KICK][i] = {1, 0, 100, 1, autre};
        p.batterie.pas[FUT_CHARLEY][i] = {1, 0, 100, 1, c};
    }
    Partie partie;
    partie.blocs = blocs_des_mesures(p, MILLE + 1);      // la dernière mesure compte ses suites dans celle d'après
    const double par_pas = trames_par_impulsion(p) * TICKS_PAS;
    const std::vector<Joue> ds = jouer_ds(p, partie), at = jouer_atelier(p, partie, 48000, 4096);
    double pire = 0;
    for (auto [piste, note, inverse] : {std::tuple{PISTE_MELODIE, 60, false}, {PISTE_BASSE, -1, true}, {::PISTE_BATTERIE, static_cast<int>(FUT_KICK), true},
                                        {::PISTE_BATTERIE, static_cast<int>(FUT_CHARLEY), false}}) {
        const Compte a = compter(ds, piste, note, par_pas), b = compter(at, piste, note, par_pas);
        for (int i = 0; i < TOUR_DS; i++) {
            const auto k = static_cast<std::size_t>(i);
            const double c = chances[inverse ? TOUR_DS - 1 - i : i] / 100.0;
            VERIFIER(juste(a.fois[k], c));
            VERIFIER(juste(b.fois[k], c));
            VERIFIER(std::fabs(a.fois[k] - b.fois[k]) <= 5 * std::sqrt(2 * MILLE * c * (1 - c)) + 1e-9);
            // Un tour ne dit rien du suivant.
            VERIFIER(juste(b.suites[k], c * c));
            pire = std::max(pire, std::fabs(b.fois[k] - a.fois[k]) / MILLE);
        }
    }
    if (au_banc)
        std::printf("    64 pas, 1 000 mesures : au plus %.1f points d'écart avec la DS\n", 100 * pire);
    // D'une piste à l'autre non plus : la mélodie et le charley ont les mêmes chances, pas les mêmes sorties.
    std::size_t ensemble = 0;
    std::vector<bool> melodie(static_cast<std::size_t>(MILLE + 2) * TOUR_DS);
    for (const Joue& j : at)
        if (j.debut && j.piste == PISTE_MELODIE) melodie[static_cast<std::size_t>(j.t / par_pas + 0.5)] = true;
    for (const Joue& j : at) {
        const auto k = static_cast<std::size_t>(j.t / par_pas + 0.5);
        ensemble += j.piste == ::PISTE_BATTERIE && j.note == FUT_CHARLEY && k % TOUR_DS == 8 && k < static_cast<std::size_t>(MILLE) * TOUR_DS && melodie[k] ? 1 : 0;
    }
    VERIFIER(juste(static_cast<int>(ensemble), 0.25));
}
SEQUENCE_AU_BANC(sequence_les_chances_sortent_comme_sur_la_ds)

ESSAI(sequence_l_arpege_au_hasard_comme_sur_la_ds) {
    // Un accord de quatre notes sur deux octaves : huit notes, chacune une fois sur huit.
    projet_t p;
    projet_vide(&p);
    p.tempo = 240;
    p.nb_accords = 1;
    p.accords[0] = {0, 3, 0, 0, 3, 4};
    p.pistes[PISTE_ARPEGE].mode = ARP_HASARD;
    p.pistes[PISTE_ARPEGE].etendue = 2;
    for (int i = 0; i < TOUR_DS; i++) p.pistes[PISTE_ARPEGE].pas[i] = {1, 0, 100, 1, 100};
    Partie partie;
    partie.blocs = blocs_des_mesures(p, MILLE);
    std::map<int, int> notes[2];
    const std::vector<Joue> deux[2] = {jouer_ds(p, partie), jouer_atelier(p, partie, 48000, 4096)};
    for (int q = 0; q < 2; q++) {
        for (const Joue& j : deux[q])
            if (j.debut) notes[q][j.note]++;
        VERIFIER(notes[q].size() == 8);
        for (const auto& [note, fois] : notes[q]) VERIFIER(juste(fois, 0.125, MILLE * TOUR_DS));
    }
    for (const auto& [note, fois] : notes[0]) VERIFIER(notes[1].contains(note));
}

ESSAI(sequence_l_humain_reste_dans_ses_bornes) {
    auto jouer = [](double humain, std::uint64_t graine) {
        Atelier a(48000);
        a.s->semer(graine);
        for (int i = 0; i < TOUR_DS; i++) {
            regler(*a.morceau, 3, i, reg::id::pas_actif, 1);
            regler(*a.morceau, 4, 64 + i, reg::id::frappe_actif, 1);
        }
        for (int t : {3, 4}) regler(*a.morceau, t, 0, reg::id::motif_humain, humain);
        a.charger();
        a.s->lire(0);
        a.jusqua(48000 * 120, 512);
        return a.evts;
    };
    const std::vector<Evt> droit = jouer(0, 1), souple = jouer(50, 1), encore = jouer(50, 1), autre = jouer(50, 2);
    // Un pas vaut 6 000 échantillons à 120 BPM ; à 50 %, au plus 10 ms et 15 de vélocité.
    auto mesurer = [](const std::vector<Evt>& v, double& ms, double& velocite, double& moyenne) {
        ms = velocite = moyenne = 0;
        int n = 0;
        for (const Evt& e : v) {
            if (e.t < 3000 || (e.e.sorte != Fait::NoteJouee && e.e.sorte != Fait::Frappe)) continue;
            const double d = (static_cast<double>(e.t) - 6000 * std::round(static_cast<double>(e.t) / 6000)) / 48;
            ms = std::max(ms, std::fabs(d));
            velocite = std::max(velocite, std::fabs(e.e.valeur - 100));
            moyenne += d;
            n++;
        }
        moyenne /= n;
    };
    double ms = 0, velocite = 0, moyenne = 0;
    mesurer(droit, ms, velocite, moyenne);
    VERIFIER(ms == 0 && velocite == 0);
    mesurer(souple, ms, velocite, moyenne);
    VERIFIER(ms > 9.5 && ms <= 10.03 && velocite > 14.5 && velocite <= 15);
    VERIFIER(std::fabs(moyenne) < 0.5);
    // La même graine rejoue la même chose ; une autre, non. Et pas une note de plus ou de moins.
    auto pareils = [](const std::vector<Evt>& x, const std::vector<Evt>& y) {
        return x.size() == y.size() && std::equal(x.begin(), x.end(), y.begin(), [](const Evt& a, const Evt& b) { return a.t == b.t && a.e.valeur == b.e.valeur; });
    };
    VERIFIER(pareils(souple, encore) && !pareils(souple, autre));
    auto departs = [](const std::vector<Evt>& v) { return std::count_if(v.begin(), v.end(), [](const Evt& e) { return e.e.sorte == Fait::NoteJouee || e.e.sorte == Fait::Frappe; }); };
    VERIFIER(std::abs(departs(souple) - departs(droit)) <= 2);
}
