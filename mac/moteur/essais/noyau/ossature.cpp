// TakoTakt Atelier : les pièces de l'ossature, une à une. Les ports, la table des réglages et son
// lissage, le hasard semé, la file entre deux fils, l'équipe, la grille.
#include <cmath>
#include <set>
#include <thread>

#include "essai.h"
#include "noyau/equipe.h"
#include "noyau/grille.h"
#include "noyau/outils.h"
#include "noyau/ports.h"
#include "noyau/table.h"
#include "noyau/tranche.h"
#include "voix/modulation/fil.h"

using namespace atelier;

ESSAI(ports_chaque_reglage_a_sa_place) {
    // Chaque réglage que joue le moteur a un port, et deux réglages n'ont jamais le même. Aller et retour.
    std::set<int> pris;
    int effets = 0;
    for (std::size_t i = 0; i < reg::NB_REGLAGES; i++) {
        const reg::Reglage& r = reg::REGLAGES[i];
        const bool d_effet = r.portee == reg::Portee::effet && (r.code >> 8) != reg::code_module::emplacement;
        if (d_effet) {
            // Un module d'effet tient dans ses 32 places.
            VERIFIER(ports::effet(r.code) < ports::PAR_EFFET);
            effets++;
        }
        for (std::uint16_t rang : {std::uint16_t{0}, std::uint16_t{3}}) {
            const int port = ports::de(r, rang);
            switch (r.portee) {
                case reg::Portee::son:
                case reg::Portee::piste:
                case reg::Portee::tranche:
                case reg::Portee::general:
                    VERIFIER((port >= 0) == (rang == 0));
                    if (rang == 0) VERIFIER(port == ports::piste(r.code) && port < ports::nb_piste());
                    break;
                case reg::Portee::effet:
                case reg::Portee::macro:
                case reg::Portee::fut: VERIFIER(port >= 0); break;
                default: VERIFIER(port == -1); break;
            }
            if (port < 0) continue;
            VERIFIER(port < ports::total());
            // Deux réglages d'effets différents partagent les places d'un emplacement : c'est la sorte qui tranche.
            if (!d_effet) VERIFIER(pris.insert(port).second);
            VERIFIER(ports::reglage_de(port, static_cast<std::uint8_t>(r.code >> 8)) == &r);
        }
    }
    VERIFIER(effets > 200);
    VERIFIER(ports::de(*reg::trouver(reg::id::emplacement_actif), 2) == ports::effets(2) + ports::ACTIF);
    VERIFIER(ports::de(*reg::trouver(reg::id::fut_corps_accord), 5) == ports::futs(5) + ports::fut(reg::id::fut_corps_accord));
    VERIFIER(ports::de(*reg::trouver(reg::id::macro_valeur), 7) == ports::macro(7));
    VERIFIER(ports::piste(reg::id::pas_note) == -1 && ports::fut(reg::id::filtre1_coupure) == -1);
}

ESSAI(table_part_des_valeurs_par_defaut_et_glisse) {
    Table t(48000);
    const int coupure = ports::piste(reg::id::filtre1_coupure), onde = ports::piste(reg::id::osc1_onde);
    t.avancer(LOT_MAX);
    VERIFIER(t.vue()[coupure][0] == 20000 && t.vue()[coupure][LOT_MAX - 1] == 20000);
    VERIFIER(t.vue()[ports::piste(reg::id::filtre2_actif)][0] == 0 && t.vue()[ports::piste(reg::id::env_filtre_maintien)][0] == 0);
    // Un réglage continu glisse en dix millisecondes, sans un saut ; un choix saute.
    t.poser(coupure, 1000);
    t.poser(onde, 3);
    double avant = 20000, plus_grand_pas = 0;
    int trames = 0;
    for (int lot = 0; lot < 100; lot++) {
        const int n = 1 + lot % LOT_MAX;       // des lots de toutes les tailles
        t.avancer(n);
        for (int i = 0; i < n; i++) {
            const double v = t.vue()[coupure][i];
            plus_grand_pas = std::max(plus_grand_pas, std::fabs(v - avant));
            if (v != 1000) trames++;
            avant = v;
            VERIFIER(t.vue()[onde][i] == 3);
        }
    }
    VERIFIER(trames == 479 && avant == 1000);
    VERIFIER_PROCHE(plus_grand_pas, 19000.0 / 480, 1e-6);
    VERIFIER(t.vue()[coupure][LOT_MAX - 1] == 1000 && t.valeur(coupure) == 1000);
    // Un verrou saute, et garde la valeur du projet pour la rendre, même si elle change entre-temps.
    t.verrouiller(coupure, 5000);
    t.avancer(4);
    VERIFIER(t.vue()[coupure][0] == 5000);
    t.poser(coupure, 300);
    t.avancer(4);
    VERIFIER(t.vue()[coupure][0] == 5000);
    t.rendre(coupure);
    t.avancer(4);
    VERIFIER(t.vue()[coupure][0] == 300);
    // Un effet posé : ses réglages à leurs valeurs par défaut ; déplacé : ils le suivent.
    t.sorte(1, reg::code_module::saturation);
    t.poser(ports::effets(1) + ports::effet(reg::id::saturation_gain), 18, true);
    t.sorte(2, reg::code_module::echo);
    t.avancer(LOT_MAX);
    VERIFIER(t.vue()[ports::effets(1) + ports::effet(reg::id::saturation_sortie)][0] == 0);
    VERIFIER(t.vue()[ports::effets(1) + ports::ACTIF][0] == 1);
    VERIFIER(t.vue()[ports::effets(2) + ports::effet(reg::id::echo_temps)][3] == 250);
    t.deplacer(1, 3);
    t.avancer(LOT_MAX);
    VERIFIER(t.sorte(1) == reg::code_module::echo && t.sorte(2) == 0 && t.sorte(3) == reg::code_module::saturation);
    VERIFIER(t.vue()[ports::effets(3) + ports::effet(reg::id::saturation_gain)][5] == 18);
    VERIFIER(t.vue()[ports::effets(1) + ports::effet(reg::id::echo_temps)][5] == 250);
}

ESSAI(hasard_seme_donne_toujours_la_meme_suite) {
    Hasard a(42), b(42), c(43);
    double somme = 0;
    bool pareil = true, autre = false;
    for (int i = 0; i < 100000; i++) {
        const double x = a.unite();
        pareil = pareil && x == b.unite();
        autre = autre || x != c.unite();
        VERIFIER(x >= 0 && x < 1);
        somme += x;
    }
    VERIFIER(pareil && autre);
    VERIFIER_PROCHE(somme / 100000, 0.5, 0.005);
    // La suite ne dépend ni de la machine ni du compilateur : ses premières valeurs sont écrites ici.
    Hasard h(1);
    VERIFIER(h.suivant() == 0xCFC5D07F6F03C29Bull && h.suivant() == 0xBF424132963FE08Dull);
    VERIFIER(graine_de(1, 2, 3) == graine_de(1, 2, 3) && graine_de(1, 2, 3) != graine_de(1, 2, 4) && graine_de(1, 2, 3) != graine_de(1, 3, 3));
}

ESSAI(file_entre_deux_fils) {
    File<int> f(64);
    int v = 0;
    VERIFIER(!f.tirer(v));
    for (int i = 0; i < 64; i++) VERIFIER(f.pousser(i));
    VERIFIER(!f.pousser(99) && f.attente() == 64);
    long somme = 0;
    std::thread lecteur([&] {
        int lu = 0, x = 0;
        while (lu < 200000)
            if (f.tirer(x)) {
                somme += x;
                lu++;
            }
    });
    for (int i = 64; i < 200000;)
        if (f.pousser(i)) i++;
    lecteur.join();
    VERIFIER(somme == 199999L * 200000 / 2);
}

namespace {
struct Compte {
    std::atomic<int> fois[16] = {};
    static void tache(void* moi, int rang) noexcept [[clang::nonblocking]] { static_cast<Compte*>(moi)->fois[rang].fetch_add(1); }
};
}  // namespace

ESSAI(equipe_fait_chaque_tache_une_fois) {
    for (int fils : {0, 1, 4}) {
        Equipe e(fils);
        Compte c;
        for (int tour = 0; tour < 5000; tour++) e.faire(Compte::tache, &c, 1 + tour % 7);
        e.rejoindre(nullptr, 0);
        for (int tour = 0; tour < 5000; tour++) e.faire(Compte::tache, &c, 5);
        for (int rang = 0; rang < 7; rang++) {
            int attendu = 0;
            for (int tour = 0; tour < 5000; tour++) attendu += rang < 1 + tour % 7 ? 1 : 0;
            VERIFIER(c.fois[rang].load() == attendu + (rang < 5 ? 5000 : 0));
        }
    }
}

ESSAI(grille_mene_les_sources_aux_reglages) {
    // Trois fils : une macro vers une fréquence (en octaves), une enveloppe vers une hauteur (son étendue
    // propre), un LFO vers un pano (en ligne droite). Un quatrième vise un effet qui n'est pas posé : il attend.
    FilPose fils[FILS];
    fils[0] = {reg::source::macro1, 0, reg::id::filtre1_coupure};
    fils[3] = {reg::source::env_mod, 0, reg::id::osc1_fin};
    fils[7] = {reg::source::lfo1, 0, reg::id::tranche_pano};
    fils[9] = {reg::source::lfo1, 2, reg::id::saturation_gain};
    fils[10] = {reg::source::lfo2, 0, reg::id::filtre1_coupure};
    std::uint8_t sortes[EMPLACEMENTS] = {};
    PlanGrille* plan = compiler_grille(fils, 0, sortes);
    VERIFIER(plan != nullptr && plan->nb_voix == 2 && plan->nb_piste == 1 && plan->nb_liens == 4 && plan->perdus == 0);
    ReglagesFil reglages[FILS];
    reglages[0].quantite = 50;
    reglages[3].quantite = 25;
    reglages[7].quantite = 100;
    reglages[7].sens = 1;
    double un[LOT_MAX], moins[LOT_MAX], base[LOT_MAX], sortie[LOT_MAX];
    for (int i = 0; i < LOT_MAX; i++) {
        un[i] = i / 15.0;
        moins[i] = -0.5;
    }
    const double* sources[SOURCES] = {};
    sources[reg::source::macro1] = un;
    sources[reg::source::env_mod] = un;
    sources[reg::source::lfo1] = moins;
    for (int k = 0; k < plan->nb_voix; k++) {
        const PlanGrille::Cible& c = plan->voix[k];
        if (c.port == ports::piste(reg::id::filtre1_coupure)) {
            // 50 % de la course d'une fréquence de 20 Hz à 20 kHz : cinq octaves environ, à chaque trame.
            std::fill_n(base, LOT_MAX, 200.0);
            mener(*plan, c, reglages, sources, base, LOT_MAX, sortie);
            for (int i = 0; i < LOT_MAX; i++) VERIFIER_PROCHE(sortie[i], 200 * std::pow(1000.0, 0.5 * un[i]), 1e-9);
        } else {
            // 25 % de 4 800 cents : une octave, au-delà de la course de la cellule (±100).
            VERIFIER(c.port == ports::piste(reg::id::osc1_fin));
            std::fill_n(base, LOT_MAX, 10.0);
            mener(*plan, c, reglages, sources, base, LOT_MAX, sortie);
            VERIFIER_PROCHE(sortie[15], 10 + 1200, 1e-9);
            VERIFIER_PROCHE(sortie[0], 10, 1e-9);
        }
    }
    // Le pano, autour de sa valeur : −0,5 × 100 % × 200 de course, borné à −100.
    std::fill_n(base, LOT_MAX, 20.0);
    mener(*plan, plan->piste[0], reglages, sources, base, LOT_MAX, sortie);
    VERIFIER_PROCHE(sortie[0], -80, 1e-9);
    delete plan;
    // L'effet posé : le fil qui l'attendait entre dans le plan.
    sortes[2] = reg::code_module::saturation;
    plan = compiler_grille(fils, 0, sortes);
    VERIFIER(plan != nullptr && plan->nb_piste == 2 && plan->nb_liens == 5);
    delete plan;
    FilPose aucun[FILS];
    VERIFIER(compiler_grille(aucun, 0, sortes) == nullptr);
    // Le sens d'un fil : une source d'un seul signe pousse de 0 à la quantité, ou de part et d'autre.
    ReglagesFil f;
    f.quantite = 40;
    VERIFIER_PROCHE(modulation::doser(f, reg::source::env_mod, 1), 0.4, 1e-12);
    VERIFIER_PROCHE(modulation::doser(f, reg::source::lfo1, -1), 0, 1e-12);
    f.sens = 1;
    VERIFIER_PROCHE(modulation::doser(f, reg::source::env_mod, 0), -0.4, 1e-12);
    VERIFIER_PROCHE(modulation::doser(f, reg::source::lfo1, -1), -0.4, 1e-12);
}

namespace {
// Un instrument qui ne fait que noter ce qu'on lui donne.
struct Temoin : Instrument {
    Lot vu;
    int lots = 0, evenements = 0;
    std::uint32_t debuts[TOUR] = {};
    void preparer(const Contexte&) override {}
    void evenement(const Evenement&) noexcept [[clang::nonblocking]] override { evenements++; }
    void rendre(const Lot& lot, const SortieInstrument& s) noexcept [[clang::nonblocking]] override {
        vu = lot;
        debuts[lots++] = static_cast<std::uint32_t>(lot.debut);
        for (int i = 0; i < lot.n; i++) s.gauche[i] = s.droite[i] = 0.5;
    }
    int voix() const noexcept [[clang::nonblocking]] override { return 1; }
    bool au_repos() const noexcept [[clang::nonblocking]] override { return false; }
};
}  // namespace

ESSAI(tranche_decoupe_le_tour_aux_evenements) {
    Contexte ctx;
    ctx.regler(48000);
    auto* temoin = new Temoin();
    Tranche t(2, ctx, std::unique_ptr<Instrument>(temoin));
    // Sans événement : quatre lots de seize trames.
    t.rendre(ctx, nullptr, true);
    VERIFIER(temoin->lots == 4 && temoin->debuts[1] == 16 && temoin->vu.n == 16 && temoin->vu.nh == 128 && temoin->vu.tranche == 2);
    VERIFIER(t.sortie(0)[0] == 0.5 && t.sortie(1)[63] == 0.5);
    // Une note à la trame 21, un verrou à la 40 : un lot commence à chacune, et le verrou y saute.
    Evenement note;
    note.quand = 21;
    note.sorte = Sorte::NoteJouee;
    Evenement verrou;
    verrou.quand = 40;
    verrou.sorte = Sorte::Reglage;
    verrou.id = reg::id::filtre1_coupure;
    verrou.valeur = 700;
    t.recevoir(note);
    t.recevoir(verrou);
    temoin->lots = 0;
    t.rendre(ctx, nullptr, true);
    const std::uint32_t attendus[] = {0, 16, 21, 37, 40, 56};
    VERIFIER(temoin->evenements == 1 && temoin->lots == 6);
    for (int i = 0; i < 6; i++) VERIFIER(temoin->debuts[i] == attendus[i]);
    VERIFIER(temoin->vu.r[ports::piste(reg::id::filtre1_coupure)][0] == 700);
    // Le dessin d'un LFO arrive aux modules par le lot ; l'ancien est rendu pour être libéré.
    VERIFIER(temoin->vu.dessins[1] == nullptr);
    auto* dessin = new Dessin();
    dessin->nombre = 3;
    VERIFIER(t.dessiner(1, dessin) == nullptr && t.dessiner(9, nullptr) == nullptr);
    t.rendre(ctx, nullptr, true);
    VERIFIER(temoin->vu.dessins[1] == dessin && temoin->vu.dessins[1]->nombre == 3 && temoin->vu.dessins[0] == nullptr);
    // Coupée : le fader descend en 5 ms, sans rien changer à ce que joue l'instrument.
    for (int tour = 0; tour < 5; tour++) t.rendre(ctx, nullptr, false);
    VERIFIER(t.sortie(0)[63] == 0 && t.ecoute(0)[63] == 0.5);
}
