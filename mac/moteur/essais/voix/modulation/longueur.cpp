// TakoTakt Atelier : la longueur d'un son (ampli.longueur, « Decay »). Ce qu'elle multiplie et ce qu'elle laisse ; la durée
// d'une note à −60 dB ; tournée pendant une note ; et le verrou d'un pas, qui n'est que pour la note de ce pas.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/regie.h"
#include "noyau/table.h"
#include "voix/enveloppes/longueur.h"
#include "voix/modulation/courbe.h"
#include "voix/modulation/outils_modulation.h"

using namespace atelier;
using namespace atelier::banc;
using Fait = atelier::Sorte;        // celle des événements ; essai.h a la sienne

namespace {

constexpr double TROIS[] = {0.25, 1, 4};

// Combien de temps une descente de « ms » reste au-dessus de −60 dB de son départ, quand elle va à zéro.
double a_moins_60(double ms) { return ms * modulation::chemin_inverse(1 - 0.001, modulation::RAIDEUR); }

// Un sinus de 4 186 Hz : le volume s'y lit à chaque crête, huit fois par milliseconde. « percute » : la note est
// tenue et s'éteint par son déclin ; sinon elle est tenue au plein, puis lâchée. Rend sa durée à −60 dB, en ms :
// depuis son départ, ou depuis qu'on la lâche.
double duree_d_une_note(double longueur, bool percute, double declin_ms, double relache_ms) {
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "env_ampli.declin", declin_ms);
    e.regler(0, "env_ampli.relache", relache_ms);
    e.regler(0, "env_ampli.maintien", percute ? 0 : 100);
    e.regler(0, "ampli.longueur", longueur);
    e.note(0, 108, 127);
    if (percute) return instant_ms(e.rendre(0.05 + declin_ms * longueur / 1000).g, 48000, 0.001, true);
    e.rendre(0.1);
    e.relacher(0, 108);
    return instant_ms(e.rendre(0.05 + relache_ms * longueur / 1000).g, 48000, 0.001, true);
}

// Des notes, des verrous et leur retour, chacun à sa trame, sur la piste 0.
struct Partition : Meneur {
    struct Ligne {
        std::uint64_t trame;
        Evenement e;
    };
    std::vector<Ligne> lignes;
    std::uint64_t debut = 0;

    void noter(std::uint64_t trame, Fait sorte, int note, double valeur = 0, std::uint16_t id = 0, std::uint16_t rang = 0) {
        Evenement e;
        e.sorte = sorte;
        e.note = static_cast<std::uint8_t>(note);
        e.valeur = valeur;
        e.id = id;
        e.rang = rang;
        lignes.push_back({trame, e});
    }
    void note(std::uint64_t de, std::uint64_t a, int n) {
        noter(de, Fait::NoteJouee, n, 100);
        noter(a, Fait::NoteRelachee, n);
    }
    void verrou(std::uint64_t de, std::uint64_t a, std::uint16_t id, double valeur, std::uint16_t rang = 0) {
        noter(de, Fait::Reglage, 0, valeur, id, rang);
        noter(a, Fait::ReglageRendu, 0, 0, id, rang);
    }
    // Comme le séquenceur : à la même trame, les fins de notes, les verrous rendus, puis posés, puis les notes.
    void ranger() {
        const auto ordre = [](Fait f) { return f == Fait::NoteRelachee ? 0 : (f == Fait::ReglageRendu ? 1 : (f == Fait::Reglage ? 2 : 3)); };
        std::stable_sort(lignes.begin(), lignes.end(), [&](const Ligne& a, const Ligne& b) {
            return a.trame != b.trame ? a.trame < b.trame : ordre(a.e.sorte) < ordre(b.e.sorte);
        });
    }
    void tour(Contexte&, FileEvenements& file) noexcept [[clang::nonblocking]] override {
        for (const Ligne& l : lignes)
            if (l.trame >= debut && l.trame < debut + TOUR) {
                Evenement e = l.e;
                e.quand = static_cast<std::uint32_t>(l.trame - debut);
                file.ajouter(e);
            }
        debut += TOUR;
    }
};

// Ce que joue une partition, sur un son qu'on règle d'abord. Un sinus par note, sans hasard : les voix s'ajoutent, et
// le son de deux notes est la somme de ce que chacune fait seule.
template <typename F>
Son jouer(Partition p, F regler, double secondes = 1.5) {
    Etabli e;
    voix_nue(e, 0);
    e.regler(0, "ampli.volume", 20);
    e.regler(0, "env_ampli.declin", 400);
    e.regler(0, "env_ampli.maintien", 0);
    e.regler(0, "env_ampli.relache", 300);
    regler(e);
    e.rendre(0);
    p.ranger();
    e.moteur().mener(&p);
    Son s = e.rendre(secondes);
    e.moteur().mener(nullptr);
    return s;
}
constexpr auto rien = [](Etabli&) {};

// Une macro qui mène la longueur, de ×0,25 à ×4, ×1 à la moitié : ce que câblera S212.
void cabler_la_macro(Etabli& e, double valeur) {
    e.fil(0, 0, reg::source::macro1, "ampli.longueur", 50);
    e.regler(0, "fil.sens", 1, 0);
    e.regler(0, "macro.valeur", valeur, 0);
}

double clic(const Son& s) { return cassure_db(s.g) - niveaux(s.g).crete_db; }

}  // namespace

ESSAI(longueur_les_durees_a_moins_60_db) {
    for (const bool percute : {true, false}) {
        double un = 0;
        std::array<double, 3> ms{};
        for (std::size_t k = 0; k < 3; k++) {
            ms[k] = duree_d_une_note(TROIS[k], percute, 400, 400);
            const double attendu = a_moins_60(400 * TROIS[k]);
            // L'attaque (1 ms) et le retard du filtre de retour s'ajoutent, les mêmes aux trois.
            VERIFIER_PROCHE(ms[k], attendu, 0.01 * attendu + 3);
            if (TROIS[k] == 1) un = ms[k];
        }
        std::printf("    %s : %.1f ms à ×0,25, %.1f à ×1, %.1f à ×4 (soit ×%.3f et ×%.3f)\n",
                    percute ? "400 ms de déclin, la note tenue " : "400 ms de relâche, la note lâchée", ms[0], ms[1], ms[2], ms[0] / un, ms[2] / un);
        VERIFIER_PROCHE(ms[0] / un, 0.25, 0.01);
        VERIFIER_PROCHE(ms[2] / un, 4, 0.04);
    }
}

ESSAI(longueur_ce_qu_elle_multiplie_et_ce_qu_elle_laisse) {
    // Chaque étape de chaque enveloppe, à la trame près. Celle de la modulation ne la connaît pas.
    const struct {
        std::uint8_t numero;
        std::string nom;
        bool suit;
    } enveloppes[] = {{reg::source::env_ampli, "env_ampli", true}, {reg::source::env_filtre, "env_filtre", true}, {reg::source::env_mod, "env_mod", false}};
    for (const auto& env : enveloppes)
        for (const double longueur : TROIS) {
            const double fois = env.suit ? longueur : 1;
            SourceSeule s(env.numero, 44100);
            const std::pair<const char*, double> durees[] = {{".delai", 7}, {".attaque", 11}, {".palier", 13}, {".declin", 40}, {".relache", 60}};
            for (const auto& [id, ms] : durees) s.regler(env.nom + id, ms);
            s.regler(env.nom + ".maintien", 30);
            s.regler("ampli.longueur", longueur);
            s.attaquer();
            const Signal v = s.rendre(0.3);
            const auto ici = [&](auto juste) { return static_cast<double>(std::find_if(v.begin(), v.end(), juste) - v.begin()) + 1; };
            VERIFIER_PROCHE(ici([](double x) { return x > 0; }), 7 * 44.1, 1.001);
            const double haut = ici([](double x) { return x == 1; });
            VERIFIER_PROCHE(haut, 18 * 44.1, 1.001);
            const double fin_du_palier = ici([&, vu = false](double x) mutable { return (vu = vu || x == 1) && x < 1; });
            VERIFIER_PROCHE(fin_du_palier, 31 * 44.1, 1.001);
            const double pose = ici([&, vu = false](double x) mutable { return (vu = vu || x == 1) && x == 0.3; });
            VERIFIER_PROCHE(pose, (31 + 40 * fois) * 44.1, 1.001);
            s.relacher();
            const Signal r = s.rendre(0.3);
            VERIFIER_PROCHE(static_cast<double>(std::find(r.begin(), r.end(), 0.0) - r.begin()) + 1, 60 * fois * 44.1, 1.001);
        }
    // Une boucle garde son temps, quelle que soit la longueur ; la relâche, après elle, la suit.
    for (const double longueur : TROIS) {
        SourceSeule s(reg::source::env_ampli, 44100);
        s.regler("env_ampli.attaque", 10);
        s.regler("env_ampli.palier", 5);
        s.regler("env_ampli.declin", 35);
        s.regler("env_ampli.maintien", 0);
        s.regler("env_ampli.boucle", 1);
        s.regler("env_ampli.relache", 60);
        s.regler("ampli.longueur", longueur);
        s.attaquer();
        const Signal v = s.rendre(1.012);
        int tours = 0;
        for (std::size_t i = 1; i < v.size(); i++) tours += v[i - 1] < 1 && v[i] == 1 ? 1 : 0;
        VERIFIER(tours == 21);          // un tous les 50 ms, le premier à 10
        s.relacher();
        const Signal r = s.rendre(0.3);
        VERIFIER_PROCHE(static_cast<double>(std::find(r.begin(), r.end(), 0.0) - r.begin()) + 1, 60 * longueur * 44.1, 1.001);
    }
}

ESSAI(longueur_a_un_rien_ne_change) {
    // Un son dont tout bouge : deux enveloppes, un filtre, un LFO. Le réglage dit, un fil au repos, une macro au milieu
    // de sa course : les mêmes octets que sans.
    const auto rendre = [](auto poser) {
        Etabli e;
        e.regler(0, "melange.bruit", 20);
        e.regler(0, "filtre1.coupure", 500);
        e.regler(0, "filtre1.env", 40);
        e.regler(0, "env_filtre.declin", 300);
        e.regler(0, "env_ampli.maintien", 30);
        e.fil(0, 4, reg::source::lfo1, "osc1.fin", 5);
        poser(e);
        e.note(0, 45, 110);
        e.note(0, 52, 80);
        Son s = e.rendre(0.4);
        e.relacher(0, 45);
        const Son fin = e.rendre(0.3);
        s.g.insert(s.g.end(), fin.g.begin(), fin.g.end());
        s.d.insert(s.d.end(), fin.d.begin(), fin.d.end());
        return empreinte(s);
    };
    const std::uint64_t sans = rendre(rien);
    VERIFIER(rendre([](Etabli& e) { e.regler(0, "ampli.longueur", 1); }) == sans);
    VERIFIER(rendre([](Etabli& e) { e.fil(0, 0, reg::source::macro1, "ampli.longueur", 80); }) == sans);
    VERIFIER(rendre([](Etabli& e) { cabler_la_macro(e, 50); }) == sans);
    VERIFIER(rendre([](Etabli& e) { e.regler(0, "ampli.longueur", 1.1); }) != sans);
}

ESSAI(longueur_une_macro_la_mene) {
    // La macro de S212 : tout en bas ×0,25, au milieu ×1, tout en haut ×4.
    const auto duree = [](double macro) {
        Etabli e;
        voix_nue(e, 0);
        e.regler(0, "env_ampli.declin", 200);
        e.regler(0, "env_ampli.maintien", 0);
        cabler_la_macro(e, macro);
        e.note(0, 108, 127);
        return instant_ms(e.rendre(1).g, 48000, 0.001, true);
    };
    const double bas = duree(0), milieu = duree(50), haut = duree(100);
    std::printf("    la macro à 0, 50 et 100 %% : %.1f, %.1f et %.1f ms\n", bas, milieu, haut);
    VERIFIER_PROCHE(bas, a_moins_60(50), 4);
    VERIFIER_PROCHE(milieu, a_moins_60(200), 4);
    VERIFIER_PROCHE(haut, a_moins_60(800), 10);
}

ESSAI(longueur_tournee_pendant_une_note_elle_ne_claque_pas) {
    // Un A1 qui s'éteint, par son déclin ou par sa relâche, pendant qu'on tourne la molette d'un bout à l'autre, à des
    // instants qui ne tombent pas sur l'onde. Contre le même qu'on laisse, et contre celui dont le volume change de même.
    double pire = SILENCE_DB, reference = SILENCE_DB;
    for (const bool percute : {true, false})
        for (const bool par_macro : {false, true})
            for (const bool tourner : {false, true}) {
                Etabli e;
                voix_nue(e, 0);
                e.regler(0, "env_ampli.attaque", 20);
                e.regler(0, "env_ampli.declin", 900);
                e.regler(0, "env_ampli.relache", 900);
                e.regler(0, "env_ampli.maintien", percute ? 0 : 100);
                if (par_macro) cabler_la_macro(e, 50);
                e.note(0, 45, 127);
                e.rendre(0.1);
                if (!percute) e.relacher(0, 45);
                Son s = e.rendre(0.003);
                for (int k = 0; k < 24; k++) {
                    const bool long_ = k % 2 != 0;
                    if (tourner && par_macro) e.regler(0, "macro.valeur", long_ ? 100 : 0, 0);
                    else if (tourner) e.regler(0, "ampli.longueur", long_ ? 4 : 0.25);
                    const Son suite = e.rendre(0.0137);
                    s.g.insert(s.g.end(), suite.g.begin(), suite.g.end());
                }
                double& ou = tourner ? pire : reference;
                ou = std::max(ou, clic(s));
            }
    std::printf("    la plus forte cassure, sous la crête : %.1f dB sans y toucher, %.1f en tournant\n", reference, pire);
    VERIFIER(pire < std::max(-30.0, reference + 6));        // « sans_clic » du banc
    VERIFIER(pire < reference + 1);                         // et bien mieux : rien ne s'y voit
}

ESSAI(longueur_elle_vaut_pour_les_notes_qui_sonnent_deja) {
    // Tournée au cinquième d'un déclin d'une seconde : ce qui reste à descendre va quatre fois plus vite, ou quatre fois
    // moins. Et de même pour une note déjà lâchée.
    for (const bool percute : {true, false})
        for (const double longueur : {0.25, 4.0}) {
            Etabli e;
            voix_nue(e, 0);
            e.regler(0, "env_ampli.attaque", 0);
            e.regler(0, "env_ampli.declin", 1000);
            e.regler(0, "env_ampli.relache", 1000);
            e.regler(0, "env_ampli.maintien", percute ? 0 : 100);
            e.note(0, 108, 127);
            if (!percute) {
                e.rendre(0.1);
                e.relacher(0, 108);
            }
            e.rendre(0.2);
            e.regler(0, "ampli.longueur", longueur);
            e.rendre(0.02);
            // Où en est la descente (de 0 à 1) : 200 ms à ×1, 10 pendant que la molette y va, 10 à sa valeur. Puis le temps
            // qu'elle met de 20 à 40 dB plus bas.
            constexpr double K = modulation::RAIDEUR;
            const double la = 0.2 + 0.01 * std::log(longueur) / (longueur - 1) + 0.01 / longueur, ici = 1 - modulation::chemin(la, K);
            const Signal v = e.rendre(3).g;
            const double de = instant_ms(v, 48000, 0.1, true), a = instant_ms(v, 48000, 0.01, true);
            const double attendu = 1000 * longueur * (modulation::chemin_inverse(1 - 0.01 * ici, K) - modulation::chemin_inverse(1 - 0.1 * ici, K));
            VERIFIER_PROCHE((a - de) / attendu, 1, 0.01);
        }
}

ESSAI(longueur_un_verrou_n_est_que_pour_la_note_de_son_pas) {
    // Trois notes à un pas d'écart, dont les queues se recouvrent ; celle du milieu est verrouillée. Le verrou tombe
    // avec sa note et se rend au pas suivant, comme au séquenceur. Le même juge pour le réglage et pour une macro.
    constexpr std::uint64_t PAS = 6011, DEBUT = 1003;       // rien ne tombe au début d'un tour ni d'un lot
    const std::uint64_t pas[] = {DEBUT, DEBUT + PAS, DEBUT + 2 * PAS};
    const int notes[] = {57, 64, 71};
    for (const bool par_macro : {false, true})
        for (const double part : {0.0, 1.0}) {              // au plus court, au plus long
            const double longueur = part > 0 ? 4 : 0.25, macro = 100 * part;
            const std::uint16_t id = par_macro ? reg::id::macro_valeur : reg::id::ampli_longueur;
            const double valeur = par_macro ? macro : longueur;
            const auto cablee = [&](double v) { return [v, par_macro](Etabli& e) { if (par_macro) cabler_la_macro(e, v); }; };
            const auto reglee = [&](Etabli& e) { par_macro ? cabler_la_macro(e, macro) : e.regler(0, "ampli.longueur", longueur); };
            const auto seule = [&](int k) {
                Partition p;
                p.note(pas[k], pas[k] + PAS / 2, notes[k]);
                return p;
            };
            // La note du verrou : au bit près celle d'une piste réglée ainsi d'un bout à l'autre, queue comprise.
            Partition sienne = seule(1);
            sienne.verrou(pas[1], pas[2], id, valeur);
            VERIFIER(empreinte(jouer(sienne, cablee(50))) == empreinte(jouer(seule(1), reglee)));
            // Celle d'avant sonne encore : elle n'en sait rien. Celle d'après non plus.
            for (const int k : {0, 2}) {
                Partition autre = seule(k);
                autre.verrou(pas[1], pas[2], id, valeur);
                VERIFIER(empreinte(jouer(autre, cablee(50))) == empreinte(jouer(seule(k), cablee(50))));
            }
            // Les trois ensemble : la somme de ce que chacune fait seule.
            Partition toutes;
            for (int k = 0; k < 3; k++) toutes.note(pas[k], pas[k] + PAS / 2, notes[k]);
            toutes.verrou(pas[1], pas[2], id, valeur);
            const Signal attendu = somme(somme(jouer(seule(0), cablee(50)).g, jouer(seule(1), reglee).g), jouer(seule(2), cablee(50)).g);
            VERIFIER(nul_db(attendu, jouer(toutes, cablee(50)).g) < -200);
            // Deux pas verrouillés de suite, chacun le sien : le second ne rend pas le premier.
            Partition deux = seule(1);
            deux.verrou(pas[1], pas[2] + PAS, id, valeur);
            deux.noter(pas[2], Fait::Reglage, 0, par_macro ? 80 : 2, id);
            VERIFIER(empreinte(jouer(deux, cablee(50))) == empreinte(jouer(seule(1), reglee)));
        }
}

ESSAI(longueur_une_note_liee_prend_le_verrou_de_son_pas) {
    // Legato : la voix va à la note du pas verrouillé sans repartir. C'est elle qu'on entend, elle a sa longueur.
    const auto duree = [](bool verrou) {
        Partition p;
        p.noter(1000, Fait::NoteJouee, 100, 100);
        p.noter(5000, Fait::NoteJouee, 108, 100);
        p.noter(5000 + 960, Fait::NoteRelachee, 100);
        p.noter(9000, Fait::NoteRelachee, 108);
        if (verrou) p.verrou(5000, 11000, reg::id::ampli_longueur, 0.25);
        const Son s = jouer(p, [](Etabli& e) {
            e.regler(0, "melange.jeu", 2);
            e.regler(0, "env_ampli.maintien", 100);
        });
        return instant_ms(s.depuis(9000 / 48000.0).g, 48000, 0.001, true);
    };
    VERIFIER_PROCHE(duree(false), a_moins_60(300), 5);
    VERIFIER_PROCHE(duree(true), a_moins_60(75), 5);
}

ESSAI(longueur_au_sequenceur_le_verrou_s_entend_a_son_pas) {
    // Le moteur entier, par ses messages : quatre notes par mesure, la deuxième verrouillée au plus court. Un tour du
    // motif après l'autre, la durée de chacune.
    using namespace atelier::essais;
    Regie r(48000, 256);
    r.dire(msg::ProjetDebut{});
    r.dire(msg::Reglage{255, 0, reg::id::morceau_tempo, 120});
    std::vector<msg::Valeur> son{{0, reg::id::osc1_onde, 3},          {0, reg::id::osc1_phase, 1},          {0, reg::id::filtre1_actif, 0},
                                 {0, reg::id::env_ampli_attaque, 1},  {0, reg::id::env_ampli_maintien, 0}, {0, reg::id::env_ampli_declin, 300},
                                 {0, reg::id::env_ampli_relache, 300}, {0, reg::id::ampli_volume, 50}};
    for (std::uint16_t pas = 0; pas < 16; pas += 4) {
        son.push_back({pas, reg::id::pas_actif, 1});
        son.push_back({pas, reg::id::pas_note, 96});
        son.push_back({pas, reg::id::pas_duree, 3});
    }
    r.dire(msg::Reglages{3, son});
    r.dire(msg::Reglages{3, {{0, reg::id::motif_suit, 0}, {0, reg::id::motif_sens, 5}}});
    r.dire(msg::Verrou{3, 4, 0, reg::id::ampli_longueur, 0.25, 1});
    r.dire(msg::ProjetFin{});
    r.rendre(4);
    const std::size_t debut = r.g.size();
    r.dire(msg::Transport{1, 0});
    r.rendre(4 * 96000 / 256);
    // Un temps : 24 000 trames. À −40 dB de sa crête, où en est chaque note ?
    std::vector<double> ms;
    for (std::size_t k = 0; k + 1 < 16 && debut + (k + 1) * 24000 <= r.g.size(); k++) {
        const Signal temps(r.g.begin() + static_cast<long>(debut + k * 24000 + 300), r.g.begin() + static_cast<long>(debut + (k + 1) * 24000));
        ms.push_back(instant_ms(temps, 48000, 0.01, true));
    }
    VERIFIER(ms.size() >= 14);
    for (std::size_t k = 0; k < ms.size(); k++) {
        const bool verrouillee = k % 4 == 1;
        if (k < 4) std::printf("    le temps %zu : %.1f ms à −40 dB%s\n", k + 1, ms[k], verrouillee ? ", verrouillé à ×0,25" : "");
        VERIFIER_PROCHE(ms[k], verrouillee ? 50 : 200, 8);
    }
}

ESSAI(longueur_la_voix_sait_un_verrou_d_une_molette) {
    // La voix seule devant une vraie table, au hasard : des molettes tournées de peu ou de beaucoup, des verrous posés au
    // repos ou en pleine course, des notes, des lots de toutes les tailles. Ce qu'elle doit valoir est tenu à côté, par
    // qui sait ce qui est un verrou.
    Hasard h(202);
    const int port = ports::piste(reg::id::ampli_longueur);
    int verrous = 0, lots = 0, faux = 0;
    for (const double f : {44100.0, 48000.0, 96000.0}) {
        Table table(f);
        Contexte ctx;
        ctx.regler(f);
        const std::vector<double> zero(LOT_MAX, 0.0);
        std::array<const double*, SOURCES> bus{};
        bus.fill(zero.data());
        voix::Longueur voix;
        double projet = 1, sienne = 1, suivie = 1;          // sa longueur, et la dernière qu'elle a vue en suivant la piste
        bool verrou = false, suit = true;
        int tourne = 0;                                     // les trames qui restent à la molette pour arriver
        const auto une_valeur = [&] { return 0.25 * std::exp2(4 * h.unite()); };
        for (int k = 0; k < 4000; k++) {
            const double coup = h.unite();
            bool rendu = false;
            if (coup < 0.25) {
                projet = coup < 0.1 ? std::clamp(projet * (1 + 0.02 * h.signe()), 0.25, 4.0) : une_valeur();
                table.poser(port, projet);
                if (!verrou) tourne = static_cast<int>(LISSAGE_S * f);      // sous un verrou, la table la garde pour après
            } else if (coup < 0.45) {
                // Un verrou, un sur deux avec sa note. Un verrou d'un centième d'écart passerait pour une molette, sans
                // que rien ne s'entende : ici, tous comptent.
                double v = une_valeur();
                while (std::fabs(v - table.valeur(port)) < 0.02) v = une_valeur();
                table.verrouiller(port, v);
                verrou = true;
                verrous++;
                tourne = 0;
                suit = h.unite() < 0.5;
                if (suit) {
                    voix.attaquer();
                    sienne = v;
                }
            } else if (coup < 0.65 && verrou && std::fabs(projet - table.valeur(port)) > 0.02) {
                table.rendre(port);
                verrou = false;
                rendu = !suit && suivie == projet;          // tout est comme avant : elle suivra au lot suivant
                suit = false;
                if (h.unite() < 0.5) {
                    voix.attaquer();
                    suit = true;
                    rendu = false;
                }
            }
            for (int i = 1 + static_cast<int>(60 * h.unite()); i > 0; i--) {
                const int n = 1 + static_cast<int>(LOT_MAX * h.unite());
                table.avancer(n);
                Lot lot;
                lot.ctx = &ctx;
                lot.n = n;
                lot.r = table.vue();
                lot.bus = bus.data();
                const double ici = lot.r[port][0];
                voix.avancer(lot, nullptr, nullptr, ici);
                suit = suit || tourne > 0;
                if (suit) sienne = ici;
                if (suit || rendu) suivie = lot.r[port][n - 1];
                suit = suit || rendu;
                rendu = false;
                tourne = std::max(0, tourne - n);
                lots++;
                if (voix.valeurs()[0] != sienne && faux++ == 0) std::printf("    %g Hz, coup %d : %.4f au lieu de %.4f\n", f, k, voix.valeurs()[0], sienne);
            }
        }
    }
    std::printf("    %d verrous, %d lots : %d où la voix n'a pas la longueur de sa note\n", verrous, lots, faux);
    VERIFIER(verrous > 1500 && faux == 0);
}

BANC(longueur_relaches_courtes) {
    // Au plus court, une relâche déjà brève (celles des sons d'usine : 6 ms pour 8 bits, 15 pour Clavinet, 31 pour les
    // basses) coupe-t-elle l'onde ? Un A1 lâché à seize endroits de son onde ; la plus forte cassure, sous sa crête.
    for (const double relache : {6.25, 15.6, 31.4, 100.0}) {
        for (const double longueur : TROIS) {
            double pire = SILENCE_DB;
            for (int k = 0; k < 16; k++) {
                Etabli e;
                voix_nue(e, 0);
                e.regler(0, "env_ampli.relache", relache);
                e.regler(0, "ampli.longueur", longueur);
                e.note(0, 45, 127);
                const double crete = niveaux(e.rendre(0.1 + 0.0006 * k).g).crete_db;
                e.relacher(0, 45);
                pire = std::max(pire, cassure_db(e.rendre(0.05).g) - crete);
            }
            std::printf("    %6.2f ms × %.2f : %.1f dB\n", relache, longueur, pire);
        }
    }
}

BANC(longueur_cout) {
    // Trente-deux voix tenues, la longueur au repos, menée par une macro, puis par un LFO qui la bouge à chaque lot.
    for (const int cas : {0, 1, 2}) {
        double mieux = 1e9;
        for (int fois = 0; fois < 5; fois++) {
            Etabli e;
            for (int t = 0; t < 4; t++) {
                e.regler(t, "env_ampli.declin", 8000);
                e.regler(t, "env_ampli.maintien", 0);
                if (cas > 0) e.fil(t, 0, cas == 1 ? reg::source::macro1 : reg::source::lfo1, "ampli.longueur", 30);
                for (int k = 0; k < 8; k++) e.note(t, 40 + 3 * k, 90);
            }
            e.rendre(0.1);
            mieux = std::min(mieux, calcul_s([&] { e.rendre(2); }));
        }
        dire_cout(cas == 0 ? "32 voix, la longueur au repos" : (cas == 1 ? "une macro la mène" : "un LFO la mène"), mieux, 2);
    }
}

ECOUTE(longueur_une_note_et_un_pas) {
    // La même note à ×0,25, ×1 et ×4 ; puis une ligne de basse, son cinquième pas verrouillé au plus long.
    const auto son = [](Etabli& e) {
        e.regler(0, "osc1.unisson", 3);
        e.regler(0, "osc1.ecart", 9);
        e.regler(0, "melange.sub", 30);
        e.regler(0, "filtre1.coupure", 260);
        e.regler(0, "filtre1.reso", 25);
        e.regler(0, "filtre1.env", 48);
        e.regler(0, "env_filtre.declin", 350);
        e.regler(0, "env_ampli.declin", 600);
        e.regler(0, "env_ampli.maintien", 0);
        e.regler(0, "env_ampli.relache", 250);
        e.regler(0, "ampli.volume", 60);
    };
    Son trois;
    for (const double longueur : TROIS) {
        Etabli e;
        son(e);
        e.regler(0, "ampli.longueur", longueur);
        e.note(0, 48, 110);
        const Son s = e.rendre(longueur > 1 ? 3.0 : 1.2);
        trois.g.insert(trois.g.end(), s.g.begin(), s.g.end());
        trois.d.insert(trois.d.end(), s.d.begin(), s.d.end());
    }
    ecouter("longueur", "une note a x0,25, x1 et x4", trois);
    Partition p;
    const int ligne[] = {36, 36, 48, 36, 39, 36, 46, 43};
    for (std::uint64_t k = 0; k < 32; k++) p.note(100 + k * 6000, 100 + k * 6000 + 2500, ligne[k % 8]);
    for (std::uint64_t mesure = 0; mesure < 4; mesure++) p.verrou(100 + (mesure * 8 + 4) * 6000, 100 + (mesure * 8 + 5) * 6000, reg::id::ampli_longueur, 4);
    ecouter("longueur", "une basse a x0,35, un pas verrouille a x4", jouer(p, [&](Etabli& e) {
                son(e);
                e.regler(0, "ampli.longueur", 0.35);
            }, 4.5));
}
