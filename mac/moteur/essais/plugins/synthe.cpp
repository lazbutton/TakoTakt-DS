// TakoTakt Atelier : un synthé en plugin à la place des voix d'une piste (S641). Ses notes tombent à leur trame, aucune ne reste,
// son retard se rattrape, l'export rend ce qu'on entend, et s'il manque ou plante la piste retrouve ses voix. Avec le synthé
// d'essai (vst3/synthe.cpp), qui tient un journal de ce qu'on lui joue et plante si on lui parle de travers.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <ctime>
#include <fstream>
#include <string>
#include <utility>
#include <variant>
#include <vector>

#include <dlfcn.h>

#include "essai.h"
#include "impression/imprimer.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "moteur_lance.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "plugins/outils_plugins.h"
#include "plugins/rangement.h"
#include "plugins/un_moteur.h"

using namespace atelier;
using namespace atelier::banc;
using namespace atelier::essais;

using Fait = atelier::Sorte;

namespace {

enum : int { LEVEL, SOUND, RELEASE, LATE, ODD, ILL, BEND, WHEEL, TOUCH, NOMBRE };
constexpr std::uint8_t LUI = RANG_DU_SYNTHE;
constexpr std::uint32_t NUMERO = 100;           // de son premier réglage

// La même que chez lui.
struct Dite {
    long long trame;
    double velocite, niveau;
    int note, numero;
};
struct Prise {
    template <typename F>
    static F* prendre(const char* nom) {
        static void* const m = dlopen((plugins_de("synthes") + "/Synthe.vst3/Contents/MacOS/Synthe").c_str(), RTLD_LAZY);
        auto* f = m != nullptr ? reinterpret_cast<F*>(dlsym(m, nom)) : nullptr;
        if (f == nullptr) echec(__FILE__, __LINE__, std::string("le synthé d'essai n'a pas ") + nom);
        return f;
    }
    static int vivants() { return prendre<int()>("essai_synthe_vivants")(); }
    static int tenues(int k = 0) { return prendre<int(int)>("essai_synthe_tenues")(k); }
    static double valeur(int rang, int k = 0) { return prendre<double(int, int)>("essai_synthe_valeur")(k, rang); }
    static void tourner(int rang, double v) { prendre<void(int, int, double)>("essai_synthe_tourner")(0, rang, v); }
    static std::vector<Dite> journal(int k = 0) {
        auto* f = prendre<int(int, void*, int)>("essai_synthe_journal");
        std::vector<Dite> tout(static_cast<std::size_t>(std::max(f(k, nullptr, 0), 0)));
        f(k, tout.data(), static_cast<int>(tout.size()));
        return tout;
    }
};

std::vector<std::uint8_t> etat_du_synthe(const std::vector<std::pair<int, double>>& valeurs) {
    double v[NOMBRE] = {};
    v[LEVEL] = 1;
    v[BEND] = 0.5;
    for (const auto& [rang, x] : valeurs) v[rang] = x;
    std::vector<std::uint8_t> o(sizeof v);
    std::memcpy(o.data(), v, sizeof v);
    return plugins::ecrire_etat(SYNTHE, o, {});
}

// Un moteur lit ses dossiers en naissant : ils sont là avant lui.
struct SesDossiers {
    DesPlugins ici{{"synthes", "boutons"}};
};
struct AvecSynthe : SesDossiers, UnMoteur {
    std::vector<msg::PluginsSynthes> synthes;
    explicit AvecSynthe(bool comme_l_export = false) : UnMoteur(comme_l_export) {
        noter_les(synthes);
        dire(msg::PluginsLire{0});
        VERIFIER(attendre([&] { return !listes.empty() && listes.back().cherche == 0; }));
    }
};

// Un morceau de deux pistes : la première a le synthé (vide : ses voix), la seconde ses voix. Seize pas ; « swing », en %.
std::vector<msg::Message> un_duo(const std::string& synthe, const std::vector<std::uint8_t>& etat = {}, const std::vector<msg::Message>& encore = {}, double swing = 62) {
    std::vector<msg::Message> m = {msg::ProjetDebut{}};
    if (!synthe.empty()) {
        m.push_back(msg::PisteSynthe{0, 1});
        m.push_back(msg::Plugin{0, LUI, synthe});
        if (!etat.empty()) m.push_back(msg::PluginEtat{0, LUI, {etat}});
    }
    for (const std::uint8_t t : {std::uint8_t{0}, std::uint8_t{1}}) {
        m.push_back(msg::Reglage{t, 0, id::motif_suit, 0});
        m.push_back(msg::Reglage{t, 0, id::motif_sens, 5});
        for (std::uint16_t p = 0; p < 16; p++) {
            if (t == 1 && p % 4 != 0) continue;
            if (t == 0 && p % 3 == 2) continue;
            m.push_back(msg::Reglage{t, p, id::pas_actif, 1});
            m.push_back(msg::Reglage{t, p, id::pas_note, 48.0 + p % 5 + 12 * t});
        }
    }
    m.push_back(msg::Reglage{reg::tranche::morceau, 0, id::morceau_swing, swing});
    m.push_back(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    m.insert(m.end(), encore.begin(), encore.end());
    m.push_back(msg::ProjetFin{});
    return m;
}

// Ce que le séquenceur a décidé pour cette piste, et ce qui en est arrivé au synthé : les mêmes notes, aux mêmes trames.
int comparer(const UnMoteur& m, const std::vector<Dite>& journal, std::uint8_t tranche = 0) {
    std::size_t k = 0;
    int justes = 0;
    for (std::size_t i = 0; i < m.espion->nombre && k < journal.size(); i++) {
        const Espion::Vu& v = m.espion->vus[i];
        if (v.e.tranche != tranche || (v.e.sorte != Fait::NoteJouee && v.e.sorte != Fait::NoteRelachee)) continue;
        const Dite& d = journal[k++];
        const bool part = v.e.sorte == Fait::NoteJouee;
        if (static_cast<std::uint64_t>(d.trame) != v.trame || d.note != v.e.note || part != (d.velocite > 0) || (part && std::fabs(d.velocite - v.e.valeur / 127) > 1e-6)) {
            echec(__FILE__, __LINE__, "la note " + std::to_string(v.e.note) + " décidée à " + std::to_string(v.trame) + " est arrivée (" + std::to_string(d.note) + ") à " + std::to_string(d.trame));
            return justes;
        }
        justes++;
    }
    return justes;
}

Signal depuis(const UnMoteur& m, std::size_t debut) { return {m.g.begin() + static_cast<std::ptrdiff_t>(debut), m.g.end()}; }

}  // namespace

ESSAI(plugins_synthe_une_note_tombe_a_sa_trame) {
    // Seize pas avec du swing, à trois tempos qui ne tombent pas rond : chaque note, chaque fin arrive au synthé à la trame où le
    // séquenceur l'a mise. Un pas verrouille Level : la note l'a dès sa première trame, et la suivante a repris la base.
    AvecSynthe m;
    for (const double tempo : {97.3, 143.7, 251.1}) {
        std::vector<msg::Message> encore = {msg::PluginTenir{0, LUI, {{0, NUMERO + LEVEL, 0.8}}}, msg::Reglage{0, LUI, id::plugin_bouton1, 0.8},
                                            msg::Verrou{0, 4, LUI, id::plugin_bouton1, 0.25, 1}, msg::Reglage{reg::tranche::morceau, 0, id::morceau_tempo, tempo}};
        dire_tout(m, un_duo(SYNTHE, etat_du_synthe({}), encore));
        VERIFIER(m.la(LA));
        m.rendre(2);
        m.espion->nombre = 0;
        m.dire(msg::Transport{1, 0});
        m.rendre(500);
        const std::vector<Dite> journal = Prise::journal();
        const int justes = comparer(m, journal);
        VERIFIER(justes > 40);
        int bas = 0;
        for (const Dite& d : journal) {
            if (d.velocite <= 0) continue;
            // Le pas 4 joue 52 (48 + 4 % 5) ; les pas 9 aussi, sans verrou.
            const bool verrouillee = std::fabs(d.niveau - 0.25) < 1e-12;
            bas += verrouillee ? 1 : 0;
            if (!verrouillee && std::fabs(d.niveau - 0.8) > 1e-12) echec(__FILE__, __LINE__, "une note à mi-chemin : " + std::to_string(d.niveau));
            VERIFIER(!verrouillee || d.note == 52);
        }
        VERIFIER(bas >= 2);
        std::printf("    %.1f BPM : %d notes et fins à leur trame, %d avec le réglage de leur pas\n", tempo, justes, bas);
        m.dire(msg::Transport{0, 0});
        m.rendre(4);
        VERIFIER(Prise::tenues() == 0);
    }
    // Un arpège sur les accords du morceau, et une main au clavier par-dessus : ses notes à elle arrivent au bloc suivant.
    dire_tout(m, un_duo(SYNTHE, etat_du_synthe({}), {msg::Reglage{0, 0, id::motif_suit, 1}, msg::Reglage{0, 0, id::motif_sens, 0}}));
    VERIFIER(m.la(LA));
    m.rendre(2);
    m.espion->nombre = 0;
    m.dire(msg::Transport{1, 0});
    m.rendre(300);
    const int arpege = comparer(m, Prise::journal());
    VERIFIER(arpege > 20);
    const std::size_t avant = Prise::journal().size();
    m.dire(msg::Note{0, 100, 90});
    m.rendre(1);
    std::vector<Dite> journal = Prise::journal();
    VERIFIER(std::any_of(journal.begin() + static_cast<std::ptrdiff_t>(avant), journal.end(), [](const Dite& d) { return d.note == 100 && std::fabs(d.velocite - 90 / 127.0) < 1e-6; }));
    m.dire(msg::Note{0, 100, 0});
    m.dire(msg::Transport{0, 0});
    m.rendre(4);
    VERIFIER(Prise::tenues() == 0 && m.erreurs.empty());
    std::printf("    un arpège : %d notes et fins à leur trame\n", arpege);
}

BANC(plugins_synthe_cout) {
    // Ce que coûte l'hôte lui-même, avec un synthé qui ne calcule presque rien : une piste, seize pas, dix secondes de musique.
    for (const bool lui : {false, true}) {
        AvecSynthe m;
        dire_tout(m, un_duo(lui ? SYNTHE : "", lui ? etat_du_synthe({}) : std::vector<std::uint8_t>{}));
        if (lui) VERIFIER(m.la(LA));
        m.dire(msg::Transport{1, 0});
        m.rendre(100);
        const std::clock_t debut = std::clock();
        m.rendre(static_cast<int>(10 * 48000 / 512));
        std::printf("    %s : %.2f %% d'un cœur, tout le moteur compris\n", lui ? "le synthé d'essai" : "ses voix", 10.0 * static_cast<double>(std::clock() - debut) / CLOCKS_PER_SEC);
    }
}

ESSAI(plugins_synthe_son_retard_se_rattrape) {
    // Sans retard, puis avec 4 096 trames : les deux pistes et leurs notes tombent toujours ensemble. Le même son, plus tard.
    Signal sons[2];
    int retards[2] = {};
    for (int k = 0; k < 2; k++) {
        AvecSynthe m;
        dire_tout(m, un_duo(SYNTHE, etat_du_synthe({{SOUND, 1}, {RELEASE, 0.02}, {LATE, k * 0.5}})));
        VERIFIER(m.la(LA) && m.dits.back().retard == static_cast<std::uint32_t>(TOUR + k * 4096));
        m.rendre(20);
        const std::size_t debut = m.g.size();
        m.dire(msg::Transport{1, 0});
        m.rendre(200);
        sons[k] = depuis(m, debut);
        retards[k] = m.moteur->atelier().retard();
    }
    VERIFIER(retards[1] - retards[0] == 4096 && niveaux(sons[0]).crete_db > -30);
    const double nul = nul_db(sons[0], sons[1], 4096);
    std::printf("    avec 4096 trames de retard contre sans : %.0f dB\n", nul);
    VERIFIER(nul < -120);
}

ESSAI(plugins_synthe_aucune_note_ne_reste) {
    // De longues notes, tenues par des pas, un clavier, un arpège ; puis tout ce qui les interrompt. (Le synthé d'essai plante si une
    // fin lui arrive sans son début, ou deux fois.)
    AvecSynthe m;
    std::vector<msg::Message> encore;
    for (std::uint16_t p = 0; p < 16; p++) encore.push_back(msg::Reglage{0, p, id::pas_duree, 6});
    encore.push_back(msg::Reglage{reg::tranche::morceau, 0, id::morceau_nb_scenes, 2});
    // La seconde scène ne joue pas la piste.
    encore.push_back(msg::Reglage{reg::tranche::morceau, 1, id::scene_accords, 0});
    dire_tout(m, un_duo(SYNTHE, etat_du_synthe({}), encore));
    VERIFIER(m.la(LA));
    const auto tient = [&m] {
        for (int k = 0; k < 400 && Prise::tenues() == 0; k++) m.rendre(1);
        return Prise::tenues() > 0;
    };
    const auto rien = [&m](int blocs = 4) {
        m.rendre(blocs);
        return Prise::tenues() == 0;
    };
    const auto jouer = [&] {
        m.dire(msg::Transport{1, 0});
        VERIFIER(tient());
    };
    // On arrête.
    jouer();
    m.dire(msg::Transport{0, 0});
    VERIFIER(rien());
    // Le clavier, puis « tout relâcher ».
    for (const int n : {60, 64, 67, 60}) m.dire(msg::Note{0, static_cast<std::uint8_t>(n), 100});
    m.rendre(2);
    VERIFIER(Prise::tenues() == 3);
    m.dire(msg::Note{0, 64, 0});
    m.rendre(2);
    VERIFIER(Prise::tenues() == 2);
    m.dire(msg::ToutRelacher{});
    VERIFIER(rien());
    // Une scène où la piste ne joue pas : ce qui y sonne finit, puis plus rien n'y part.
    jouer();
    m.dire(msg::Scene{1});
    m.rendre(500);
    VERIFIER(rien());
    m.dire(msg::Transport{0, 0});
    m.dire(msg::Scene{0});
    m.rendre(4);
    // Un autre morceau prend la place : le synthé d'avant s'en va avec ses notes, celui d'après n'en a pas hérité.
    jouer();
    dire_tout(m, un_duo(SYNTHE, etat_du_synthe({}), encore));
    m.rendre(8);
    m.moteur->ronde();
    VERIFIER(Prise::vivants() == 1 && Prise::tenues() == 0);
    // La piste devient un kit pendant qu'il tient des notes, et redevient un instrument : il l'apprend en revenant.
    jouer();
    m.dire(msg::Reglage{0, 0, id::piste_sorte, 1});
    m.rendre(4);
    m.dire(msg::Transport{0, 0});
    m.dire(msg::Reglage{0, 0, id::piste_sorte, 0});
    VERIFIER(rien(8));
    // On l'ôte : il n'est plus là, et les voix jouent.
    jouer();
    m.dire(msg::PisteSynthe{0, 0});
    m.rendre(200);
    m.moteur->ronde();
    VERIFIER(Prise::vivants() == 0 && m.moteur->plugins().vide() && niveaux(m.bout(48000)).crete_db > -30);
    VERIFIER(m.erreurs.empty() && m.decrochages() == 0);
}

ESSAI(plugins_synthe_absent_les_voix_jouent_au_bit_pres) {
    // Pas de synthé ; un synthé qui manque ; un effet mis là par erreur : la piste rend les mêmes octets. Et rien n'est perdu.
    Signal sons[3];
    for (int k = 0; k < 3; k++) {
        AvecSynthe m;
        const std::vector<std::uint8_t> etat = etat_du_gain(0.1, 0, 0, INCONNU);
        dire_tout(m, un_duo(k == 0 ? "" : (k == 1 ? INCONNU : BOUTONS), k == 1 ? etat : std::vector<std::uint8_t>{}));
        if (k == 1) VERIFIER(m.la(MANQUE) && m.etat_de(0, LUI) == etat);
        const std::size_t debut = m.g.size();
        m.dire(msg::Transport{1, 0});
        m.rendre(200);
        sons[k] = depuis(m, debut);
        VERIFIER(m.erreurs.empty());
    }
    VERIFIER(niveaux(sons[0]).crete_db > -20 && sons[0] == sons[1] && sons[0] == sons[2]);
    // Un effet n'est pas un synthé, un synthé n'est pas un effet : chacun le dit.
    std::string pourquoi;
    VERIFIER(plugins::Plugin::charger(le_plugin(GAIN), 48000, false, pourquoi, true) == nullptr);
    VERIFIER_TEXTE(pourquoi, "It is not an instrument: it takes no notes, or no sound comes out");
    VERIFIER(plugins::Plugin::charger(le_plugin(SYNTHE), 48000, false, pourquoi) == nullptr);
    VERIFIER_TEXTE(pourquoi, "It is not an effect: no sound goes in, or none comes out");
    // Une piste seulement.
    UnMoteur m;
    for (const int t : {PISTE_BATTERIE, RETOUR_ECHO, GENERAL}) m.dire(msg::PisteSynthe{static_cast<std::uint8_t>(t), 1});
    VERIFIER(m.erreurs.size() == 3 && m.erreurs[0].code == msg::erreur::adresse && m.moteur->plugins().vide());
}

ESSAI(plugins_synthe_arriver_partir_en_jouant) {
    // La piste joue ses voix ; le synthé arrive, change de retard, s'en va, revient, dix fois : que du son, aucun décrochage, et après
    // chaque arrivée ses notes tombent encore à leur trame.
    AvecSynthe m;
    dire_tout(m, un_duo(""));
    m.dire(msg::Transport{1, 0});
    m.rendre(20);
    for (int k = 0; k < 10; k++) {
        m.dire(msg::PisteSynthe{0, 1});
        m.dire(msg::Plugin{0, LUI, SYNTHE});
        m.dire(msg::PluginEtat{0, LUI, {etat_du_synthe({{SOUND, 1}, {RELEASE, 0.01 * k}})}});
        m.rendre(25);
        VERIFIER(Prise::vivants() == 1 && !Prise::journal().empty());
        if (k % 2 == 0) Prise::tourner(LATE, 0.01 * k);
        m.rendre(25);
        if (k % 3 == 0) m.etat_de(0, LUI);
        m.dire(msg::PisteSynthe{0, 0});
        m.rendre(10);
    }
    VERIFIER(m.erreurs.empty() && m.decrochages() == 0 && Prise::vivants() == 0);
    VERIFIER(std::all_of(m.g.begin(), m.g.end(), [](double v) { return std::fabs(v) <= 4; }));
}

ESSAI(plugins_synthe_les_molettes_et_ce_qui_le_mene) {
    // Un clavier plie la hauteur, pousse la modulation, appuie : le synthé, qui dit quel réglage les suit, les reçoit. Un LFO, la force
    // de la note mènent un bouton qu'une place tient ; et la place l'emporte sur la molette.
    AvecSynthe m;
    dire_tout(m, un_duo(SYNTHE, etat_du_synthe({})));
    VERIFIER(m.la(LA));
    m.dire(msg::Note{0, 60, 64});
    m.dire(msg::Molette{0, reg::molette::hauteur, 1});
    m.dire(msg::Molette{0, reg::molette::modulation, 0.5});
    m.dire(msg::Molette{0, reg::molette::toucher, 0.25});
    m.rendre(40);
    VERIFIER_PROCHE(Prise::valeur(BEND), 1, 1e-3);
    VERIFIER_PROCHE(Prise::valeur(WHEEL), 0.5, 1e-3);
    VERIFIER_PROCHE(Prise::valeur(TOUCH), 0.25, 1e-3);
    m.dire(msg::Molette{0, reg::molette::hauteur, 0});
    m.rendre(40);
    VERIFIER_PROCHE(Prise::valeur(BEND), 0.5, 1e-3);
    // La force de la note (64 sur 127) mène Release, par la deuxième place ; Wheel, tenu, ne suit plus la molette.
    m.dire(msg::PluginTenir{0, LUI, {{0, NUMERO + WHEEL, 0.9}, {1, NUMERO + RELEASE, 0}}});
    m.dire(msg::Fil{0, 0, reg::source::velocite, LUI, id::plugin_bouton2});
    m.dire(msg::Reglage{0, 0, id::fil_quantite, 100});
    m.dire(msg::Molette{0, reg::molette::modulation, 0.1f});
    m.rendre(20);
    VERIFIER_PROCHE(Prise::valeur(WHEEL), 0.9, 1e-6);
    VERIFIER_PROCHE(Prise::valeur(RELEASE), 64 / 127.0, 1e-3);
    // Tourné dans sa fenêtre, il vient à sa place, et l'état gardé le dit.
    Prise::tourner(WHEEL, 0.4);
    m.rendre(4);
    VERIFIER_PROCHE(Prise::valeur(WHEEL), 0.4, 1e-6);
    plugins::EtatLu lu;
    const std::vector<std::uint8_t> etat = m.etat_de(0, LUI);
    VERIFIER(plugins::lire_etat(etat, lu) && lu.calcul.size() == NOMBRE * sizeof(double));
    double v[NOMBRE] = {};
    std::memcpy(v, lu.calcul.data(), std::min(sizeof v, lu.calcul.size()));
    VERIFIER_PROCHE(v[WHEEL], 0.4, 1e-6);
    VERIFIER_PROCHE(v[RELEASE], 0, 1e-9);           // sa base, et non ce qu'en fait la note
    m.dire(msg::ToutRelacher{});
    m.rendre(4);
    VERIFIER(Prise::tenues() == 0 && m.erreurs.empty());
}

ESSAI(plugins_synthe_ranger_les_effets_ne_le_touche_pas) {
    // Il est au rang 8, hors des emplacements. Deux effets changent de place pendant qu'il joue ; dans le fondu, un de ses boutons
    // bouge, et une place change de bouton : tout lui arrive à lui, ce qui le mène le mène encore, et aucune note ne se décale.
    AvecSynthe m;
    const std::vector<msg::Message> encore = {
        msg::PluginTenir{0, LUI, {{0, NUMERO + WHEEL, 0.3}, {1, NUMERO + RELEASE, 0}}}, msg::Reglage{0, LUI, id::plugin_bouton1, 0.3},
        msg::Fil{0, 0, reg::source::velocite, LUI, id::plugin_bouton2}, msg::Reglage{0, 0, id::fil_quantite, 100},
        msg::Effet{0, 0, reg::code_module::egaliseur}, msg::Effet{0, 1, reg::code_module::saturation}, msg::Effet{0, 2, reg::code_module::largeur}};
    dire_tout(m, un_duo(SYNTHE, etat_du_synthe({}), encore));
    VERIFIER(m.la(LA));
    m.rendre(2);
    m.espion->nombre = 0;
    m.dire(msg::Transport{1, 0});
    m.rendre(60);
    VERIFIER_PROCHE(Prise::valeur(WHEEL), 0.3, 1e-6);
    m.dire(msg::EffetDeplacer{0, 0, 1});
    m.dire(msg::EffetDeplacer{0, 1, 2});
    m.dire(msg::Reglage{0, LUI, id::plugin_bouton1, 0.7});
    m.rendre(1);
    m.dire(msg::PluginTenir{0, LUI, {{0, NUMERO + WHEEL, 0.7}, {1, NUMERO + RELEASE, 0}, {2, NUMERO + TOUCH, 0.6}}});
    m.rendre(40);
    VERIFIER_PROCHE(Prise::valeur(WHEEL), 0.7, 1e-6);
    VERIFIER_PROCHE(Prise::valeur(TOUCH), 0.6, 1e-6);
    VERIFIER_PROCHE(Prise::valeur(RELEASE), 100 / 127.0, 1e-3);     // la force des pas neufs
    m.dire(msg::EffetDeplacer{0, 2, 0});
    m.rendre(200);
    VERIFIER_PROCHE(Prise::valeur(WHEEL), 0.7, 1e-6);
    VERIFIER_PROCHE(Prise::valeur(RELEASE), 100 / 127.0, 1e-3);
    VERIFIER(comparer(m, Prise::journal()) > 10);
    m.dire(msg::Transport{0, 0});
    m.rendre(4);
    VERIFIER(Prise::tenues() == 0 && m.erreurs.empty());
}
ESSAI(plugins_synthe_se_repose_puis_repart) {
    // Longtemps après sa dernière note il ne coûte plus rien, et le moteur peut dormir ; la note suivante l'éveille à sa trame.
    AvecSynthe m;
    dire_tout(m, un_duo(SYNTHE, etat_du_synthe({{RELEASE, 0.5}})));
    VERIFIER(m.la(LA));
    m.dire(msg::Note{0, 60, 100});
    m.rendre(4);
    m.dire(msg::Note{0, 60, 0});
    m.rendre(4);
    plugins::Loge* loge = m.moteur->plugins().loge(0, LUI);
    VERIFIER(loge != nullptr);
    if (loge == nullptr) return;
    VERIFIER(!m.moteur->atelier().au_repos());
    m.rendre(static_cast<int>(9 * 48000 / 512));
    const std::uint32_t blocs = loge->blocs();
    m.rendre(20);
    VERIFIER(loge->blocs() == blocs && m.moteur->atelier().au_repos());
    m.espion->nombre = 0;
    const std::size_t deja = Prise::journal().size();
    m.dire(msg::Transport{1, 0});
    m.rendre(100);
    std::vector<Dite> journal = Prise::journal();
    journal.erase(journal.begin(), journal.begin() + static_cast<std::ptrdiff_t>(deja));
    VERIFIER(comparer(m, journal) > 6);
}

ESSAI(plugins_synthe_ce_qui_n_est_pas_du_son_s_ecarte) {
    // Il rend n'importe quoi, trois fois : il s'en va, les voix reviennent, et rien de cela n'est sorti.
    AvecSynthe m;
    dire_tout(m, un_duo(SYNTHE, etat_du_synthe({{ILL, 1}})));
    VERIFIER(m.la(LA));
    m.dire(msg::Transport{1, 0});
    for (int k = 0; k < 200 && (m.dits.empty() || m.dits.back().presence != ECARTE); k++) m.rendre(4);
    VERIFIER(m.dits.back().presence == ECARTE);
    VERIFIER_TEXTE(m.dits.back().pourquoi, "It kept sending out something that is not sound");
    m.rendre(200);
    VERIFIER(std::all_of(m.g.begin(), m.g.end(), [](double v) { return std::isfinite(v) && std::fabs(v) <= 4; }) && niveaux(m.bout(48000)).crete_db > -30);
}

ESSAI(plugins_synthe_l_export_rend_ce_qu_on_entend) {
    // Des notes, un pas verrouillé, un bouton qu'on vient de tourner dans sa fenêtre : le fichier est celui de la lecture, et deux exports
    // donnent les mêmes octets. Puis le vrai chemin, par l'app et l'autre processus.
    const std::vector<msg::Message> encore = {msg::PluginTenir{0, LUI, {{0, NUMERO + LEVEL, 0.7}}}, msg::Reglage{0, LUI, id::plugin_bouton1, 0.7}, msg::Verrou{0, 4, LUI, id::plugin_bouton1, 0.3, 1}};
    const std::vector<msg::Message> morceau = un_duo(SYNTHE, etat_du_synthe({{SOUND, 1}, {RELEASE, 0.05}, {LATE, 0.1}}), encore);
    AvecSynthe m(true);
    dire_tout(m, morceau);
    VERIFIER(m.la(LA));
    Prise::tourner(LEVEL, 0.45);
    m.rendre(12);
    const std::size_t debut = m.g.size();
    m.dire(msg::Transport{1, 0});
    m.rendre(200);
    std::vector<std::uint8_t> trames;
    chacun(morceau, [&trames](const auto& x) {
        // Ce qu'en dit l'app est d'avant le geste ; le moteur y met le sien.
        if constexpr (!std::is_same_v<std::decay_t<decltype(x)>, msg::Plugin> && !std::is_same_v<std::decay_t<decltype(x)>, msg::PluginEtat> && !std::is_same_v<std::decay_t<decltype(x)>, msg::PluginTenir>)
            msg::coder(x, trames);
    });
    // (Le réglage de la place suit le bouton : le moteur le sait, ces trames non.)
    trames.clear();
    chacun(un_duo(SYNTHE, {}, {msg::Reglage{0, LUI, id::plugin_bouton1, 0.45}, msg::Verrou{0, 4, LUI, id::plugin_bouton1, 0.3, 1}}), [&trames](const auto& x) {
        if constexpr (!std::is_same_v<std::decay_t<decltype(x)>, msg::Plugin>) msg::coder(x, trames);
    });
    m.moteur->plugins().ajouter_a(trames, {});
    Dossier d;
    outils::Rendus faits;
    std::string pourquoi;
    outils::Rendu quoi;
    quoi.mesures = 1;
    quoi.format = outils::FormatWav::flottant32;
    Son fichiers[2];
    for (int k = 0; k < 2; k++) {
        const std::string vers = d / (std::to_string(k) + ".wav");
        VERIFIER(outils::rendre_projet(trames, vers, quoi, faits, pourquoi));
        const Wav w = lire_wav(vers);
        fichiers[k] = {w.gauche, w.droite, 48000};
    }
    VERIFIER(niveaux(fichiers[0].g).crete_db > -30 && empreinte(fichiers[0]) == empreinte(fichiers[1]));
    const Signal joue = depuis(m, debut);
    Signal fichier = fichiers[0].g;
    fichier.resize(std::min<std::size_t>(fichier.size(), 80000));
    const double nul = nul_db(fichier, joue, retard_de(fichier, joue, 4096));
    std::printf("    l'export contre la lecture : %.0f dB\n", nul);
    VERIFIER(nul < -90);
    VERIFIER(Prise::vivants() == 1);

    // Par la prise, avec et sans lui : ce n'est pas le même son. (Ni la même fin : chacun s'éteint à son heure.)
    Signal par_l_app[2];
    for (int k = 0; k < 2; k++) {
        essais::Moteur moteur;
        App app;
        VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
        dire_tout(app, k == 0 ? un_duo("") : morceau);
        msg::PluginDit la;
        if (k == 1) VERIFIER(app.guetter(la, [](const msg::PluginDit& x) { return x.presence == LA && x.emplacement == LUI; }));
        const std::string vers = d / ("app" + std::to_string(k) + ".wav");
        app.envoyer(msg::Exporter{vers, 0, 1, 48000, 1});
        msg::ExportFini fini;
        VERIFIER(app.guetter(fini));
        if (fini.ok != 1) echec(__FILE__, __LINE__, fini.texte);
        par_l_app[k] = lire_wav(vers).gauche;
        app.envoyer(msg::AuRevoir{});
        VERIFIER(moteur.attendre_fin() == 0);
    }
    par_l_app[0].resize(par_l_app[1].size());
    VERIFIER(niveaux(par_l_app[1]).crete_db > -30 && nul_db(par_l_app[0], par_l_app[1]) > -20);
}

// PRINT (S642) : le bras rendu en une boucle, son retard rattrapé, l'une contre l'autre à la trame près ; deux fois les mêmes
// octets ; puis par la prise, pendant qu'un autre projet est là.
ESSAI(plugins_synthe_s_imprime_a_sa_place) {
    const DesPlugins ici({"synthes"});
    const std::vector<msg::Message> accords = {msg::Reglage{reg::tranche::morceau, 0, id::morceau_nb_accords, 1}, msg::Reglage{reg::tranche::morceau, 0, id::accord_duree, 4}};
    const std::vector<msg::Message> morceau = un_duo(SYNTHE, etat_du_synthe({{SOUND, 1}, {RELEASE, 0.05}, {LATE, 0.1}, {LEVEL, 0.6}}), accords, 50);
    std::vector<std::uint8_t> trames;
    chacun(morceau, [&trames](const auto& x) { msg::coder(x, trames); });
    // La liste des plugins, que l'autre processus prend au moteur qui le lance.
    essais::Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    dire_tout(app, morceau);
    msg::PluginDit la;
    VERIFIER(app.guetter(la, [](const msg::PluginDit& x) { return x.presence == LA && x.emplacement == LUI; }));

    std::vector<msg::PisteImprimee> faites[2];
    std::string pourquoi;
    for (auto& f : faites) VERIFIER(impression::imprimer(trames, {0, 96, {0}}, f, pourquoi));
    VERIFIER_TEXTE(pourquoi, "");
    VERIFIER(faites[0].size() == 1 && faites[1].size() == 1);
    if (faites[0].size() != 1 || faites[1].size() != 1) return;
    VERIFIER(faites[0][0].octets.octets == faites[1][0].octets.octets && faites[0][0].trames == 96000);
    // Le vivant et l'imprimé, au même tour : le quatrième, celui qui s'est rendu.
    std::vector<msg::Message> avec = accords;
    avec.emplace_back(faites[0][0]);
    avec.emplace_back(msg::Reglage{0, 0, id::piste_imprime, 1});
    Dossier d;
    Signal sons[2];
    for (int k = 0; k < 2; k++) {
        std::vector<std::uint8_t> t = trames;
        if (k == 1) {
            t.clear();
            chacun(un_duo("", {}, avec, 50), [&t](const auto& x) { msg::coder(x, t); });
        }
        outils::Rendu quoi;
        quoi.pistes = true;
        quoi.mesures = 5;
        quoi.format = outils::FormatWav::flottant32;
        outils::Rendus faits;
        const std::string vers = d / std::to_string(k);
        VERIFIER(outils::rendre_projet(t, vers, quoi, faits, pourquoi));
        const Signal tout = lire_wav(vers + "/1 " + outils::nom_de_tranche(0) + ".wav").gauche;
        VERIFIER(tout.size() >= 4 * 96000);
        if (tout.size() < 4 * 96000) return;
        sons[k] = {tout.begin() + 3 * 96000 + 480, tout.begin() + 4 * 96000 - 480};
    }
    const double nul = nul_db(sons[1], sons[0]);
    std::printf("    l'imprimé contre le vivant : %.1f dB, %zu Ko\n", nul, faites[0][0].octets.octets.size() / 1000);
    VERIFIER(niveaux(sons[0]).crete_db > -30 && nul < -25);
    VERIFIER(retard_de(sons[1], sons[0], 512) == 0);

    // Par la prise : ses boucles, les mêmes ; un projet vide l'arrête ; un second rendu en même temps se refuse.
    app.envoyer(msg::Imprimer{7, 0, 96, 1, {trames}});
    app.envoyer(msg::Imprimer{8, 0, 96, 1, {trames}});
    msg::ImpressionFinie fini;
    VERIFIER(app.guetter(fini) && fini.jeton == 8 && fini.ok == 0 && !fini.texte.empty());
    msg::Imprimee b;
    VERIFIER(app.guetter(b) && b.jeton == 7 && b.variation == 0 && b.octets.octets == faites[0][0].octets.octets);
    VERIFIER(app.guetter(fini) && fini.jeton == 7 && fini.ok == 1);
    app.envoyer(msg::Imprimer{9, 0, 96, 1, {trames}});
    app.envoyer(msg::Imprimer{9, 0, 0, 0, {}});
    VERIFIER(app.guetter(fini) && fini.jeton == 9 && fini.ok == 0);
    // Les seize lettres (S831) : A, et P où rien n'est écrit. Les mêmes réponses, le même abandon.
    app.envoyer(msg::ImprimerLettres{11, 0, 96, 1u << 15 | 1, {trames}});
    VERIFIER(app.guetter(b) && b.jeton == 11 && b.variation == 0 && b.octets.octets == faites[0][0].octets.octets);
    VERIFIER(app.guetter(fini) && fini.jeton == 11 && fini.ok == 1);
    app.envoyer(msg::ImprimerLettres{12, 0, 96, 1, {trames}});
    app.envoyer(msg::ImprimerLettres{12, 0, 0, 0, {}});
    VERIFIER(app.guetter(fini) && fini.jeton == 12 && fini.ok == 0);
    // Il plante à la première note : l'impression le dit, et la musique n'en sait rien.
    std::vector<std::uint8_t> plante;
    chacun(un_duo(SYNTHE, etat_du_synthe({{ODD, 1}}), accords, 50), [&plante](const auto& x) { msg::coder(x, plante); });
    app.envoyer(msg::Imprimer{10, 0, 96, 1, {plante}});
    VERIFIER(app.guetter(fini) && fini.jeton == 10 && fini.ok == 0 && !fini.texte.empty());
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

ESSAI(plugins_synthe_plante_et_la_musique_repart_sans_lui) {
    // Sa première note fait tomber le moteur. Celui que l'app relance l'écarte : la piste joue avec ses voix, l'état n'est pas perdu.
    const DesPlugins ici({"synthes"});
    const std::vector<std::uint8_t> etat = etat_du_synthe({{ODD, 1}});
    const std::vector<msg::Message> morceau = un_duo(SYNTHE, etat);
    {
        essais::Moteur moteur;
        App app;
        VERIFIER(moteur.lancer(SECRET, true) && app.connecter(moteur.chemin) && app.saluer());
        dire_tout(app, morceau);
        msg::PluginDit dit;
        VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence == LA; }));
        app.envoyer(msg::Transport{1, 0});
        VERIFIER(moteur.attendre_fin() > 128);
    }
    essais::Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    dire_tout(app, morceau);
    msg::PluginDit dit;
    VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence != ATTEND; }));
    VERIFIER(dit.presence == ECARTE && dit.id == SYNTHE && dit.nom == "Essai Synth" && dit.emplacement == LUI);
    app.envoyer(msg::Transport{1, 0});
    msg::Niveaux n;
    VERIFIER(app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[0].crete_g > -30; }));
    app.envoyer(msg::PluginEtatLire{0, LUI});
    msg::PluginEtatDit rendu;
    VERIFIER(app.guetter(rendu) && rendu.etat.octets == etat);
    app.envoyer(msg::AuRevoir{});
    moteur.attendre_fin();
}

ESSAI(plugins_synthe_a_sa_liste_a_lui) {
    // Les synthés ne se mêlent pas aux effets ; et une liste gardée par l'app d'avant, qui ne les connaissait pas, se refait sans oublier
    // ceux qu'on avait écartés.
    const DesPlugins ici({"essai", "synthes"});
    std::ofstream(ici.garde / "plugins.json") << R"({"version": 1, "paquets": [{"chemin": ")" << plugins_de("synthes") << R"(/Synthe.vst3", "date": "1", "plugins": [], "pourquoi": ""}], "ecartes": [{"id": ")"
                                              << MONO << R"(", "pourquoi": "It crashed the sound engine"}], "soupconnes": []})";
    UnMoteur m;
    std::vector<msg::PluginsSynthes> synthes;
    m.noter_les(synthes);
    m.dire(msg::PluginsLire{0});
    VERIFIER(m.attendre([&] { return !m.listes.empty() && m.listes.back().cherche == 0; }));
    // (Celui de « essai » se dit un synthé, et n'en est pas un : c'est en le chargeant qu'on l'apprend.)
    VERIFIER(synthes.size() == m.listes.size() && synthes.back().trouves.size() == 2);
    const auto lui = std::find_if(synthes.back().trouves.begin(), synthes.back().trouves.end(), [](const msg::PluginTrouve& t) { return t.id == SYNTHE; });
    VERIFIER(lui != synthes.back().trouves.end() && lui->genres == "Instrument|Synth" && lui->nom == "Essai Synth");
    const auto& effets = m.listes.back().trouves;
    VERIFIER(effets.size() >= 2 && std::none_of(effets.begin(), effets.end(), [](const msg::PluginTrouve& t) { return plugins::est_un_synthe(t.genres); }));
    m.dire(msg::Effet{0, 0, PLUGIN});
    m.dire(msg::Plugin{0, 0, MONO});
    VERIFIER(m.la(ECARTE));
    VERIFIER(plugins::est_un_effet("") && plugins::est_un_effet("Fx|Instrument") && plugins::est_un_synthe("Fx|Instrument") && !plugins::est_un_effet("Instrument|Drum"));
}
