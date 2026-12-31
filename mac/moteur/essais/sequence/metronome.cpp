// TakoTakt Atelier : le métronome et son décompte (S721). Il ne change rien à ce qui joue ; il tombe, dans ce que reçoit la
// carte, à la trame de la noire qu'on entend ; et rien de ce qui garde le son du morceau ne l'entend.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <iterator>
#include <memory>
#include <vector>

#include "essai.h"
#include "lien/regie.h"
#include "live/boucle_rejouee.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
namespace id = reg::id;
using Seul = atelier::essais::Atelier;      // le séquenceur, sans moteur autour

namespace {

constexpr int MORCEAU = 255, BASSE = 1, KIT = 4;

bool pareil(const Evt& x, const Evt& y, std::int64_t plus_tard = 0) {
    return x.t + plus_tard == y.t && x.e.sorte == y.e.sorte && x.e.tranche == y.e.tranche && x.e.note == y.e.note && x.e.rang == y.e.rang && x.e.valeur == y.e.valeur &&
           x.e.fraction == y.e.fraction;
}

std::vector<Evt> sans_les_clics(const std::vector<Evt>& v) {
    std::vector<Evt> r;
    std::copy_if(v.begin(), v.end(), std::back_inserter(r), [](const Evt& x) { return x.e.sorte != Fait::Clic; });
    return r;
}
std::vector<Evt> clics(const std::vector<Evt>& v) {
    std::vector<Evt> r;
    std::copy_if(v.begin(), v.end(), std::back_inserter(r), [](const Evt& x) { return x.e.sorte == Fait::Clic; });
    return r;
}

// Un kit et une basse au hasard, sur deux scènes de deux mesures.
void ecrire(seq::Morceau& m, std::uint32_t graine, double tempo) {
    Suite s(graine);
    regler(m, MORCEAU, 0, id::morceau_nb_scenes, 2);
    for (int c = 0; c < 2; c++) regler(m, MORCEAU, c, id::scene_cycle, 2);
    regler(m, MORCEAU, 0, id::morceau_tempo, tempo);
    regler(m, MORCEAU, 0, id::morceau_swing, s.entre(50, 75));
    for (int f = 0; f < FUTS; f++)
        for (int i = 0; i < 16; i++) {
            if (s.une_sur(2)) continue;
            regler(m, KIT, seq::rang_de_la_frappe(f, i), id::frappe_actif, 1);
            regler(m, KIT, seq::rang_de_la_frappe(f, i), id::frappe_decalage, s.une_sur(3) ? s.entre(-125, 125) : 0);
        }
    for (int i = 0; i < 16; i++) {
        regler(m, BASSE, i, id::pas_actif, s.entre(0, 1));
        regler(m, BASSE, i, id::pas_decalage, s.une_sur(3) ? s.entre(-125, 125) : 0);
    }
}

constexpr double CARTE = 48000;
std::int64_t noire(int k, double tempo) { return static_cast<std::int64_t>(std::ceil(k * 60 / tempo * CARTE - 1e-6)); }
// La mesure comptée, au tour entier.
std::int64_t compte(double tempo) { return static_cast<std::int64_t>(std::ceil(4 * 60 / tempo * CARTE / TOUR - 1e-6)) * TOUR; }

}  // namespace

ESSAI(metronome_bat_les_noires_et_ne_change_rien) {
    for (std::uint32_t graine = 1; graine <= 30; graine++) {
        Suite s(graine);
        const double tempo = 40 + s.entre(0, 20000) / 100.0;
        const int depart = s.entre(0, 3);
        Seul temoin, a;
        for (Seul* x : {&temoin, &a}) {
            ecrire(*x->morceau, graine, tempo);
            x->charger();
        }
        a.s->metronome(true, false, 0.5);
        const std::uint32_t bloc = static_cast<std::uint32_t>(s.entre(1, 900));
        for (Seul* x : {&temoin, &a}) {
            if (graine % 2 == 0) x->s->lire_deroule(depart / 2, depart % 2);
            else x->s->lire(depart);
            x->jusqua(noire(13, tempo) + 1, bloc);
        }
        const std::vector<Evt> reste = sans_les_clics(a.evts), battus = clics(a.evts);
        VERIFIER(a.en_ordre && reste.size() == temoin.evts.size() && reste.size() > 10);
        for (std::size_t i = 0; i < std::min(reste.size(), temoin.evts.size()); i++) VERIFIER(pareil(temoin.evts[i], reste[i]));
        // Dans le déroulé, il s'arrête avec le morceau : pas de clic sur sa fin.
        const int attendus = graine % 2 == 0 ? std::min(14, (4 - depart) * 4) : 14;
        VERIFIER(static_cast<int>(battus.size()) == attendus);
        for (std::size_t k = 0; k < battus.size(); k++)
            VERIFIER(battus[k].t == noire(static_cast<int>(k), tempo) && battus[k].e.rang == (k % 4 == 0 ? 0 : 1) && std::fabs(battus[k].e.valeur - (k % 4 == 0 ? 0.5 : 0.35)) < 1e-12);
    }
    // Allumé puis éteint en pleine lecture : les noires qui viennent, et plus aucune.
    Seul a;
    a.charger();
    a.s->lire(0);
    a.jusqua(30000, 64);
    a.s->metronome(true, false, 1);
    a.jusqua(80000, 64);
    a.s->metronome(false, false, 1);
    a.jusqua(200000, 64);
    const std::vector<Evt> battus = clics(a.evts);
    VERIFIER(battus.size() == 2 && battus[0].t == 48000 && battus[1].t == 72000);
}

ESSAI(metronome_le_decompte_retarde_le_meme_morceau) {
    for (std::uint32_t graine = 1; graine <= 30; graine++) {
        Suite s(graine);
        const double tempo = 40 + s.entre(0, 20000) / 100.0;
        const bool deroule = graine % 2 == 0, bat = s.une_sur(2);
        const int depart = s.entre(0, 3);
        Seul temoin, a;
        for (Seul* x : {&temoin, &a}) {
            ecrire(*x->morceau, graine, tempo);
            x->charger();
            if (x == &a) x->s->metronome(bat, true, 0.5);
            if (deroule) x->s->lire_deroule(depart / 2, depart % 2);
            else x->s->lire(depart);
        }
        const std::int64_t retard = compte(tempo), duree = noire(9, tempo);
        // Ce qu'on en dit : la lecture, arrêtée sur son premier pas, et ce qu'il reste à compter.
        const seq::Place p = a.s->place();
        VERIFIER(p.lecture && !p.avance() && p.pas == depart * 16 && p.decompte >= 96 && p.decompte < 97);
        temoin.jusqua(duree, TOUR);
        // Des blocs de toute taille : le départ peut tomber au milieu de l'un d'eux.
        const std::uint32_t bloc = static_cast<std::uint32_t>(s.entre(1, 900));
        a.jusqua(retard / 2, bloc);
        VERIFIER(a.s->place().pas == depart * 16 && !a.s->place().avance());
        a.jusqua(retard - 1, bloc);
        VERIFIER(!a.s->place().avance());
        a.jusqua(retard, bloc);
        VERIFIER(a.s->place().avance() && a.s->place().pas == depart * 16);
        a.jusqua(retard + duree, bloc);
        const std::vector<Evt> reste = sans_les_clics(a.evts), battus = clics(a.evts);
        VERIFIER(a.en_ordre && reste.size() == temoin.evts.size() && reste.size() > 6);
        // La scène du départ se dit tout de suite ; ses notes, une mesure plus tard.
        for (std::size_t i = 0; i < std::min(reste.size(), temoin.evts.size()); i++)
            VERIFIER(pareil(temoin.evts[i], reste[i], temoin.evts[i].e.sorte == Fait::Scene && i == 0 ? 0 : retard));
        const std::size_t apres = bat ? static_cast<std::size_t>(deroule ? std::min(9, (4 - depart) * 4) : 9) : 0;
        VERIFIER(battus.size() == 4 + apres);
        for (int k = 0; k < 4; k++) {
            const Evt& c = battus.at(static_cast<std::size_t>(k));
            VERIFIER(c.e.rang == (k == 0 ? 0 : 1) && std::llabs(c.t - (retard - noire(4 - k, tempo))) <= 1);
        }
    }
}

ESSAI(metronome_quand_il_compte_et_quand_il_ne_compte_pas) {
    const auto neuf = [](double tempo) {
        auto a = std::make_unique<Seul>();
        ecrire(*a->morceau, 7, tempo);
        a->charger();
        a->s->metronome(false, true, 1);
        return a;
    };
    const auto joue = [](const Seul& a) { return std::count_if(a.evts.begin(), a.evts.end(), [](const Evt& x) { return x.e.sorte == Fait::Frappe || x.e.sorte == Fait::NoteJouee; }); };
    // Déjà en lecture, il repart sans compter ; pendant qu'il compte, aussi. Une horloge reçue qui reprend, de même.
    auto a = neuf(120);
    a->s->lire(0);
    a->jusqua(20032, 64);
    VERIFIER(!a->s->place().avance() && joue(*a) == 0);
    a->s->lire(1);
    VERIFIER(a->s->place().avance());
    a->s->lire_deroule(1, 0);
    VERIFIER(a->s->place().avance());
    a->s->arreter();
    a->s->reprendre(96);
    VERIFIER(a->s->place().avance());
    a->s->arreter();
    a->s->mener(900, 133);
    a->s->lire(0);
    VERIFIER(a->s->place().avance());
    // Arrêté pendant qu'il compte : rien n'a joué, plus un clic, et le départ d'après compte de nouveau quatre temps.
    a = neuf(120);
    a->s->lire(0);
    a->jusqua(32000, 64);
    a->s->arreter();
    VERIFIER(!a->s->place().lecture && a->s->place().decompte == 0);
    a->jusqua(300032, 64);
    VERIFIER(joue(*a) == 0 && clics(a->evts).size() == 2);
    a->evts.clear();
    a->s->lire(0);
    a->jusqua(300032 + 95000, 64);
    VERIFIER(joue(*a) == 0 && clics(a->evts).size() == 4);
    // Le tempo change pendant qu'il compte : les temps qui restent sont au nouveau, et le premier temps tombe avec eux.
    a = neuf(120);
    a->s->metronome(true, true, 1);
    a->s->lire(0);
    a->jusqua(36032, 64);
    regler(*a, MORCEAU, 0, id::morceau_tempo, 60);
    a->jusqua(400000, 64);
    std::vector<Evt> battus = clics(a->evts);
    VERIFIER(battus.size() > 7 && battus[4].e.rang == 0);
    for (std::size_t k = 3; k < 7; k++) VERIFIER(std::llabs(battus[k].t - battus[k - 1].t - 48000) <= 1);
    // Une scène lancée pendant qu'il compte part avec lui.
    a = neuf(120);
    regler(*a, MORCEAU, 0, id::morceau_depart, 1);
    a->s->lire(0);
    a->jusqua(10048, 64);
    a->s->lancer_scene(1);
    a->jusqua(96000 + 64, 64);
    VERIFIER(a->s->place().scene == 1 && a->s->place().depuis == 0);
    // Un doigt posé sur un fût qui roule frappe comme à l'arrêt, puis roule avec le morceau.
    a = neuf(120);
    a->s->lire(0);
    a->jusqua(10048, 64);
    a->s->rouler_un_fut(KIT, 2, 1, 90);
    a->jusqua(95936, 64);
    VERIFIER(joue(*a) == 1);
    a->jusqua(96064, 64);
    VERIFIER(std::any_of(a->evts.begin(), a->evts.end(), [](const Evt& x) { return x.t == 96000 && x.e.sorte == Fait::Frappe && x.e.rang == 2; }));
    // Un autre morceau : il compte encore.
    auto b = std::make_unique<seq::Morceau>();
    a->s->charger(b.get());
    a->s->lire(0);
    VERIFIER(a->s->place().decompte >= 96);
    a->s->charger(nullptr);
}

// ---- Dans le moteur entier.

ESSAI(metronome_sort_avec_la_noire_qu_on_entend_et_nulle_part_ailleurs) {
    constexpr double TEMPO = 127;
    // Des blocs qui ne tombent pas sur un tour, aussi : la sortie prend alors un tour de plus.
    for (const std::uint32_t bloc : {512u, 480u}) {
        // Une régie à la fois : le cœur de la DS n'a qu'un état.
        struct Passage {
            std::size_t debut = 0;
            std::vector<double> son;
            double vraie_crete = 0;
            essais_live::Prise prise;
        };
        Passage deux[2];
        for (Passage& x : deux) {
            Regie r(CARTE, bloc);
            essais_live::poser_les_maquettes(r, TEMPO);
            // Une piste et le général en retard.
            r.dire(msg::Effet{1, 0, reg::code_module::saturation});
            r.dire(msg::Effet{GENERAL, 0, reg::code_module::saturation});
            r.rendre(8);
            if (&x == &deux[1]) r.dire(msg::Metronome{1, 0, 0.5f});
            // La vraie crête de toute la lecture : le moteur lit ses relevés à l'heure de l'horloge, donc on
            // les prend avant lui, sans quoi leur découpage change d'un passage à l'autre.
            r.avant_la_ronde = [&] {
                Releve v;
                while (r.moteur->atelier().relever(v)) x.vraie_crete = std::max(x.vraie_crete, v.vraie_crete);
            };
            x.debut = essais_live::lire_jusqu_a(r, TEMPO, 4.5);
            r.avant_la_ronde = nullptr;
            VERIFIER(r.moteur->atelier().retard() > 0);
            x.son = r.g;
            x.prise = essais_live::attraper(r);
        }
        const Passage &sans = deux[0], &avec = deux[1];
        VERIFIER(sans.debut == avec.debut && sans.son.size() == avec.son.size());
        // Ce que la carte reçoit de plus : des clics, et rien d'autre.
        std::vector<std::size_t> battus;
        double crete[2] = {0, 0};
        std::size_t dernier = 0;
        for (std::size_t i = 0; i < std::min(sans.son.size(), avec.son.size()); i++) {
            const double plus = std::fabs(avec.son[i] - sans.son[i]);
            if (plus < 1e-6) continue;
            if (battus.empty() || i > dernier + 1000) battus.push_back(i);
            dernier = i;
            double& c = crete[battus.size() % 4 == 1 ? 0 : 1];
            c = std::max(c, plus);
        }
        VERIFIER(battus.size() >= 18 && battus.size() <= 19);
        for (std::size_t k = 0; k < battus.size(); k++) VERIFIER(battus[k] == avec.debut + static_cast<std::size_t>(noire(static_cast<int>(k), TEMPO)));
        VERIFIER_PROCHE(crete[0], 0.5, 1e-6);
        VERIFIER_PROCHE(crete[1], 0.35, 1e-6);
        // Ni les niveaux ni attraper ne l'entendent. (L'export : essais/live/moteur.cpp.)
        VERIFIER(sans.vraie_crete > 0 && sans.vraie_crete == avec.vraie_crete);
        VERIFIER(sans.prise.faite() && avec.prise.faite() && sans.prise.octets == avec.prise.octets && !sans.prise.octets[0].empty());
    }
}

ESSAI(metronome_le_decompte_dans_le_moteur_et_ce_qu_en_sait_l_app) {
    constexpr double TEMPO = 120;
    Regie r;
    essais_live::poser_les_maquettes(r, TEMPO);
    r.rendre(4);
    std::vector<msg::Tours> tours;
    r.noter_les(tours);
    r.dire(msg::Metronome{0, 1, 0.8f});
    const std::size_t debut = r.g.size();
    r.dire(msg::Transport{1, 0});
    r.rendre(188 + 40);        // une mesure est 187,5 blocs
    const auto retard = static_cast<std::size_t>(r.moteur->atelier().retard());
    // Quatre clics, puis le morceau, une mesure plus tard ; entre eux, rien.
    std::vector<std::size_t> bruits;
    std::size_t dernier = 0;
    for (std::size_t i = debut; i < debut + retard + 96000 + 64; i++) {
        if (std::fabs(r.g[i]) < 1e-4) continue;     // le limiteur du général sonne un rien avant le premier coup
        if (bruits.empty() || i > dernier + 1000) bruits.push_back(i);
        dernier = i;
    }
    VERIFIER(bruits.size() == 5);
    for (std::size_t k = 0; k < std::min<std::size_t>(bruits.size(), 4); k++) VERIFIER(bruits[k] == debut + retard + k * 24000);
    VERIFIER(bruits.size() == 5 && bruits[4] + TOUR >= debut + retard + 96000);
    // L'app voit compter 4, 3, 2, 1, puis le départ.
    std::vector<int> dits;
    for (const msg::Tours& t : tours)
        if (dits.empty() || dits.back() != t.decompte) dits.push_back(t.decompte);
    VERIFIER((dits == std::vector<int>{4, 3, 2, 1, 0}));
    VERIFIER(!tours.empty() && tours.back().depuis == 0 && tours.back().jusqua == 65535 && tours.back().fills.size() == LES_PISTES.size());
    // Une scène demandée : la boucle sait quand elle finira. À l'arrêt, plus rien ne se compte.
    r.dire(msg::Scene{0});
    r.rendre(20);
    VERIFIER(!tours.empty() && tours.back().jusqua != 65535);
    r.dire(msg::Transport{0, 0});
    r.rendre(20);
    VERIFIER(!tours.empty() && tours.back().depuis == 0 && tours.back().jusqua == 65535 && tours.back().decompte == 0);
}
