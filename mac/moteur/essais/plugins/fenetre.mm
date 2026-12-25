// TakoTakt Atelier : la fenêtre d'un plugin. AUCUNE NE SE VOIT : sans la carte son, le moteur crée la fenêtre, le plugin d'essai
// s'y attache, et rien n'est mis à l'écran. Chaque essai le vérifie au passage (fenetre_de).
//
// Dans l'essai d'abord, où l'on peut cliquer la case ; puis dans le vrai moteur lancé, dont la boucle tourne pour de bon.
// Avant tout le reste : les en-têtes d'AppKit prennent DBL_MAX sans le demander, et le clang de LLVM ne le donne plus une fois
// passé par <cmath>.
#include <cfloat>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <ctime>
#include <memory>
#include <string>
#include <thread>
#include <vector>

#include <dlfcn.h>
#include <mach/mach.h>
#include <mach/mach_time.h>
#include <malloc/malloc.h>
#include <pthread.h>

#import <AppKit/AppKit.h>

#include "essai.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "moteur_lance.h"
#include "plugins/cocoa.h"
#include "plugins/fenetre.h"
#include "plugins/outils_plugins.h"
#include "plugins/rangement.h"
#include "plugins/un_moteur.h"

using namespace atelier;
using namespace atelier::essais;
using namespace std::chrono_literals;

namespace {

enum : int { FERMEE, OUVERTE, S_OUVRE };
// Comment se tient la fenêtre du plugin d'essai (vst3/vue.h).
constexpr double LENTE = 0.010, SE_COCHE = 0.015, REFUSE_DE_S_OUVRIR = 0.020, DEMANDE_EN_S_OUVRANT = 0.025, DEMANDE = 0.030, PLANTE = 0.035, SANS_REPONSE = 0.040;

// Un moteur dont les plugins sont déjà trouvés, avec le plugin d'essai au troisième emplacement de la première piste.
struct AvecUnPlugin : UnMoteur {
    explicit AvecUnPlugin(double gain = 0.5, double vue = 0) {
        dire(msg::PluginsLire{0});
        VERIFIER(attendre([this] { return !listes.empty() && listes.back().cherche == 0; }));
        dire_tout(*this, un_morceau(GAIN, etat_du_gain(gain, 0, vue)));
        VERIFIER(la(LA));
    }
    plugins::Plugin* plugin(std::uint8_t tranche, std::uint8_t emplacement) {
        plugins::Loge* l = moteur->plugins().loge(tranche, emplacement);
        return l != nullptr ? l->plugin() : nullptr;
    }
    // La fenêtre de cet emplacement, ou nulle. Elle ne se voit pas.
    NSWindow* fenetre_de(std::uint8_t tranche, std::uint8_t emplacement) {
        plugins::Plugin* p = plugin(tranche, emplacement);
        if (p == nullptr || p->fenetre() == nullptr) return nil;
        NSWindow* f = (__bridge NSWindow*)p->fenetre()->cocoa();
        VERIFIER(!f.visible);
        return f;
    }
    NSWindow* ouvrir(std::uint8_t tranche = 0, std::uint8_t emplacement = 2, const std::string& piste = "Bass") {
        fenetres.clear();
        dire(msg::PluginOuvrir{tranche, emplacement, piste});
        VERIFIER(!fenetres.empty() && fenetres.back().etat == OUVERTE && fenetres.back().tranche == tranche && fenetres.back().emplacement == emplacement);
        NSWindow* f = fenetre_de(tranche, emplacement);
        VERIFIER(f != nil);
        return f;
    }
    // La dernière chose dite des fenêtres : celle-ci s'est fermée.
    bool dite_fermee(std::uint8_t tranche, std::uint8_t emplacement) const {
        return !fenetres.empty() && fenetres.back() == msg::PluginFenetre{tranche, emplacement, FERMEE, {}};
    }
};

NSButton* case_de(NSWindow* f) {
    for (NSView* v in f.contentView.subviews)
        if ([v isKindOfClass:NSButton.class]) return (NSButton*)v;
    return nil;
}
bool cochee(NSWindow* f) { return case_de(f).state == NSControlStateValueOn; }

// Les vues du plugin d'essai qui vivent encore, d'après lui.
int vues_vivantes() {
    void* m = dlopen((plugins_de("essai") + "/Essai.vst3/Contents/MacOS/Essai").c_str(), RTLD_NOLOAD | RTLD_LAZY);
    const auto f = m != nullptr ? reinterpret_cast<int (*)()>(dlsym(m, "essai_vues_vivantes")) : nullptr;
    if (f == nullptr) echec(__FILE__, __LINE__, "le plugin d'essai n'est pas chargé");
    return f != nullptr ? f() : -1;
}

std::size_t memoire_prise() {
    malloc_statistics_t s{};
    malloc_zone_statistics(nullptr, &s);
    return s.size_in_use;
}

// Un vrai moteur lancé, une app d'essai qui lui parle, et le plugin d'essai qui joue.
struct LanceAvecUnPlugin {
    essais::Moteur moteur;
    App app;
    explicit LanceAvecUnPlugin(double vue, bool muet = false) {
        VERIFIER(moteur.lancer(SECRET, muet) && app.connecter(moteur.chemin) && app.saluer());
        dire_tout(app, un_morceau(GAIN, etat_du_gain(0.5, 0, vue)));
        msg::PluginDit dit;
        VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence == LA; }));
    }
    bool ouvrir() {
        app.envoyer(msg::PluginOuvrir{0, 2, "Bass"});
        return fenetre(OUVERTE);
    }
    bool fenetre(int etat) {
        msg::PluginFenetre f;
        return app.guetter(f, [etat](const msg::PluginFenetre& x) { return x.etat == etat; });
    }
    double gain() {
        app.envoyer(msg::PluginEtatLire{0, 2});
        msg::PluginEtatDit e;
        return app.guetter(e) ? reglages_du_gain(e.etat.octets).gain : -1;
    }
    // Le pong arrive avant que la fenêtre en soit à « etat » : le moteur a répondu pendant ce temps-là.
    bool pong_avant(int etat) {
        app.envoyer(msg::Ping{77});
        for (msg::Message m; app.recevoir(m) == 1;) {
            if (const auto* p = std::get_if<msg::Pong>(&m)) return p->jeton == 77;
            if (const auto* f = std::get_if<msg::PluginFenetre>(&m); f != nullptr && f->etat == etat) return false;
        }
        return false;
    }
};

}  // namespace

ESSAI(plugins_fenetre_s_ouvre_et_se_ferme) {
    const DesPlugins ici;
    AvecUnPlugin m;
    NSWindow* f = m.ouvrir();
    VERIFIER(m.fenetres.size() == 2 && m.fenetres.front().etat == S_OUVRE);
    VERIFIER_TEXTE(f.title.UTF8String, "Éssai Gain — Bass");
    VERIFIER(case_de(f) != nil && !cochee(f) && vues_vivantes() == 1);
    VERIFIER(NSWidth(f.contentView.frame) == 240 && NSHeight(f.contentView.frame) == 80);
    // Ni icône dans le Dock, ni menu.
    VERIFIER(NSApp.activationPolicy == NSApplicationActivationPolicyAccessory && NSApp.mainMenu == nil && !NSApp.active);

    // Déjà ouverte : la même, sous le nom que porte la piste maintenant.
    VERIFIER(m.ouvrir(0, 2, "") == f && m.fenetres.size() == 1 && vues_vivantes() == 1);
    VERIFIER_TEXTE(f.title.UTF8String, "Éssai Gain");

    m.fenetres.clear();
    m.dire(msg::PluginFermer{0, 2});
    VERIFIER(m.fenetres.size() == 1 && m.dite_fermee(0, 2) && m.fenetre_de(0, 2) == nil && vues_vivantes() == 0);
    m.dire(msg::PluginFermer{0, 2});
    m.dire(msg::PluginFermer{99, 99});
    VERIFIER(m.fenetres.size() == 1);

    // L'utilisateur la ferme : par son bouton, ou par ⌘W. Le moteur la défait à la ronde.
    for (const bool clavier : {false, true}) {
        f = m.ouvrir();
        if (clavier) {
            NSEvent* w = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:NSEventModifierFlagCommand timestamp:0 windowNumber:f.windowNumber
                                           context:nil characters:@"w" charactersIgnoringModifiers:@"w" isARepeat:NO keyCode:13];
            VERIFIER([f performKeyEquivalent:w]);
        } else {
            [f close];
        }
        VERIFIER(vues_vivantes() == 1);
        m.moteur->ronde();
        VERIFIER(m.dite_fermee(0, 2) && vues_vivantes() == 0);
    }
    VERIFIER(m.erreurs.empty());
}

ESSAI(plugins_fenetre_qui_ne_s_ouvre_pas) {
    const DesPlugins ici;
    AvecUnPlugin m(0.5, REFUSE_DE_S_OUVRIR);
    const auto refusee = [&m](std::uint8_t tranche, std::uint8_t emplacement, const std::string& pourquoi) {
        m.fenetres.clear();
        m.dire(msg::PluginOuvrir{tranche, emplacement, "Bass"});
        VERIFIER(!m.fenetres.empty() && m.fenetres.back().etat == FERMEE);
        if (!m.fenetres.empty()) VERIFIER_TEXTE(m.fenetres.back().pourquoi, pourquoi);
    };
    refusee(0, 2, "It did not open its window");
    VERIFIER(vues_vivantes() == 0);
    refusee(0, 3, "There is no plugin here to show");
    refusee(99, 99, "There is no plugin here to show");
    m.dire(msg::Effet{0, 3, PLUGIN});
    refusee(0, 3, "There is no plugin here to show");
    m.dire(msg::Plugin{0, 3, INCONNU});
    refusee(0, 3, "There is no plugin here to show");
    m.dire(msg::Plugin{0, 3, MONO});
    refusee(0, 3, "This plugin has no window of its own");
    VERIFIER(m.erreurs.empty());
}

ESSAI(plugins_fenetre_ce_qu_on_y_tourne_revient_a_l_app) {
    const DesPlugins ici;
    std::vector<std::uint8_t> etat;
    {
        AvecUnPlugin m;
        // Chargé, puis son état donné, sa fenêtre ouverte : rien de tout cela n'est un geste.
        NSWindow* f = m.ouvrir();
        for (int k = 0; k < 20; k++) {
            m.moteur->ronde();
            std::this_thread::sleep_for(5ms);
        }
        VERIFIER(m.changes.empty());

        const double haut = NSMaxY(f.frame);
        [case_de(f) performClick:nil];
        const auto depuis = std::chrono::steady_clock::now();
        VERIFIER(m.attendre([&m] { return !m.changes.empty(); }));
        VERIFIER(std::chrono::steady_clock::now() - depuis < 1s);
        VERIFIER(m.changes.front() == (msg::PluginChange{0, 2}));
        // La dernière fois qu'on le dit, plus rien ne bouge : l'état est le bon.
        std::size_t dits = 0;
        for (int k = 0; k < 120; k++) {
            if (m.changes.size() != dits) etat = m.etat_de(0, 2);
            dits = m.changes.size();
            m.moteur->ronde();
            std::this_thread::sleep_for(5ms);
        }
        VERIFIER(reglages_du_gain(etat).gain == 0.25 && dits <= 2);
        // Elle voulait plus de place : elle l'a, et sa barre de titre n'a pas bougé.
        VERIFIER(NSHeight(f.contentView.frame) == 120 && NSMaxY(f.frame) == haut);

        // On tourne sans s'arrêter pendant une seconde : quatre fois au plus, et une dernière.
        m.changes.clear();
        for (const auto debut = std::chrono::steady_clock::now(); std::chrono::steady_clock::now() - debut < 1s;) {
            [case_de(f) performClick:nil];
            m.moteur->ronde();
            std::this_thread::sleep_for(5ms);
        }
        for (int k = 0; k < 120; k++) {
            m.moteur->ronde();
            std::this_thread::sleep_for(5ms);
        }
        VERIFIER(m.changes.size() >= 2 && m.changes.size() <= 7);

        // Une annulation, dans l'app : l'état d'avant revient, la fenêtre le montre, et ce n'est pas un geste.
        if (!cochee(f)) [case_de(f) performClick:nil];
        VERIFIER(cochee(f));
        m.changes.clear();
        m.dire(msg::PluginEtat{0, 2, {etat_du_gain(0.5, 0.25)}});
        VERIFIER(!cochee(f));
        for (int k = 0; k < 120; k++) {
            m.moteur->ronde();
            std::this_thread::sleep_for(5ms);
        }
        VERIFIER(m.changes.empty() && reglages_du_gain(m.etat_de(0, 2)).gain == 0.5);
    }
    // Le morceau rouvert, dans un moteur neuf, avec l'état que l'app a gardé.
    AvecUnPlugin m;
    dire_tout(m, un_morceau(GAIN, etat));
    VERIFIER(cochee(m.ouvrir()) && reglages_du_gain(m.etat_de(0, 2)).gain == 0.25);
}

ESSAI(plugins_fenetre_se_ferme_avec_ce_qui_la_porte) {
    const DesPlugins ici;
    AvecUnPlugin m;
    m.dire(msg::Transport{1, 0});
    m.rendre(4);
    const auto poser = [&m] {
        m.dire(msg::Effet{0, 2, PLUGIN});
        m.dire(msg::Plugin{0, 2, GAIN});
        m.rendre(2);
    };
    // Un autre effet, plus d'effet, un autre plugin, le même rechargé.
    m.ouvrir();
    m.dire(msg::Effet{0, 2, reg::code_module::saturation});
    VERIFIER(m.dite_fermee(0, 2) && vues_vivantes() == 0);
    m.rendre(4);
    poser();
    m.ouvrir();
    m.dire(msg::Effet{0, 2, 0});
    VERIFIER(m.dite_fermee(0, 2) && vues_vivantes() == 0);
    m.rendre(4);
    poser();
    m.ouvrir();
    m.dire(msg::Plugin{0, 2, MONO});
    VERIFIER(m.dite_fermee(0, 2) && vues_vivantes() == 0);
    m.rendre(4);
    poser();
    m.ouvrir();
    m.dire(msg::Plugin{0, 2, GAIN});
    VERIFIER(m.dite_fermee(0, 2) && vues_vivantes() == 0 && m.fenetre_de(0, 2) == nil);

    // Déplacé, elle le suit, et on n'en dit rien : c'est l'app qui l'a déplacé.
    NSWindow* f = m.ouvrir();
    m.fenetres.clear();
    m.dire(msg::EffetDeplacer{0, 2, 5});
    m.rendre(2);
    VERIFIER(m.fenetres.empty() && m.fenetre_de(0, 5) == f && m.fenetre_de(0, 2) == nil);
    [case_de(f) performClick:nil];
    m.changes.clear();
    VERIFIER(m.attendre([&m] { return !m.changes.empty(); }) && m.changes.back().emplacement == 5);
    // Relancé parce que son retard change, elle reste.
    m.dire(msg::PluginEtat{0, 5, {etat_du_gain(0.5, 0.1)}});
    m.rendre(4);
    VERIFIER(m.fenetre_de(0, 5) == f);

    // Un autre morceau : elle se ferme quand il arrive, pas avant.
    m.dire(msg::ProjetDebut{});
    VERIFIER(m.fenetre_de(0, 5) == f);
    m.fenetres.clear();
    m.dire(msg::ProjetFin{});
    VERIFIER(m.dite_fermee(0, 5) && vues_vivantes() == 0);
    m.rendre(4);

    // Le moteur qui finit, une fenêtre ouverte.
    dire_tout(m, un_morceau(GAIN, {}));
    m.ouvrir();
    m.rendre(2);
    m.moteur.reset();
    VERIFIER(vues_vivantes() == 0);
    m.moteur = std::make_unique<lien::Moteur>(m.serveur, false);        // la régie en veut un pour finir
}

ESSAI(plugins_fenetre_cent_fois) {
    // Ni vue, ni fenêtre, ni mémoire ne reste.
    const DesPlugins ici;
    AvecUnPlugin m;
    std::vector<NSWindow* __weak> vues;
    std::size_t avant = 0;
    for (int k = 0; k < 130; k++) {
        // Les trente premières : ce que Cocoa garde pour lui, une fois pour toutes.
        if (k == 30) avant = memoire_prise();
        @autoreleasepool {
            NSWindow* f = m.ouvrir();
            vues.push_back(f);
            if (k % 3 == 0) [case_de(f) performClick:nil];
            plugins::cocoa::attendre({}, 0);
        }
        @autoreleasepool {
            if (k % 2 == 0) m.dire(msg::PluginFermer{0, 2});
            else m.dire(msg::Plugin{0, 2, GAIN});
            m.moteur->ronde();
            plugins::cocoa::attendre({}, 0);
        }
        if (k % 10 == 0) m.changes.clear(), m.dits.clear();
    }
    VERIFIER(vues_vivantes() == 0);
    VERIFIER(std::all_of(vues.begin(), vues.end(), [](NSWindow* __weak f) { return f == nil; }));
    const double restes = (static_cast<double>(memoire_prise()) - static_cast<double>(avant)) / 100;
    std::printf("    %.0f octets de plus à chaque fois\n", restes);
    VERIFIER(banc::sous_sanitaire() || restes < 2000);
}

ESSAI(plugins_fenetre_le_son_ne_l_attend_pas) {
    // Un autre fil joue le morceau pendant que le fil principal ouvre et ferme une fenêtre qui met 0,3 s à s'ouvrir. Le son est
    // celui d'un moteur sans fenêtre, au bit près : pas un bloc n'est passé sans le plugin.
    const DesPlugins ici;
    std::vector<float> sons[2];
    int blocs_en_tout = 0;
    for (int k = 0; k < 2; k++) {
        AvecUnPlugin m(0.25, LENTE);
        m.dire(msg::Transport{1, 0});
        std::atomic<bool> assez{k == 1};
        std::atomic<int> faits{0};
        std::thread son([&] {
            constexpr std::uint32_t N = 512;
            std::vector<float> t(2 * N);
            while (k == 0 ? !assez : faits < blocs_en_tout) {
                // La console remplit son anneau dans son fil à elle.
                while (m.moteur->console().attente() < m.moteur->console().avance()) std::this_thread::sleep_for(200us);
                m.sortie->rappel->remplir({t.data(), 2}, {t.data() + 1, 2}, N, 0);
                sons[k].insert(sons[k].end(), t.begin(), t.end());
                faits++;
            }
        });
        if (k == 0) {
            int pendant = 0;
            for (int fois = 0; fois < 3; fois++) {
                while (faits < 20 * (fois + 1)) std::this_thread::sleep_for(1ms);
                const int avant = faits;
                m.ouvrir();
                pendant += faits - avant;
                m.dire(msg::PluginFermer{0, 2});
            }
            VERIFIER(pendant > 0);
            std::printf("    %d blocs joués pendant que trois fenêtres s'ouvraient\n", pendant);
            assez = true;
        }
        son.join();
        blocs_en_tout = faits;
        VERIFIER(m.decrochages() == 0);
    }
    VERIFIER(sons[0].size() == sons[1].size() && sons[0] == sons[1]);
    VERIFIER(std::any_of(sons[0].begin(), sons[0].end(), [](float v) { return v > 0.01f; }));
}

ESSAI(plugins_fenetre_retient_sa_place) {
    const DesPlugins ici;
    const NSRect ecran = NSScreen.screens.count > 0 ? NSScreen.screens.firstObject.visibleFrame : NSMakeRect(0, 0, 1440, 900);
    const NSPoint la = NSMakePoint(std::floor(NSMinX(ecran)) + 120, std::floor(NSMaxY(ecran)) - 90);
    const auto coin = [](NSWindow* f) { return NSMakePoint(NSMinX(f.frame), NSMaxY(f.frame)); };
    {
        AvecUnPlugin m;
        [m.ouvrir() setFrameTopLeftPoint:la];
        m.dire(msg::PluginFermer{0, 2});
        VERIFIER(NSEqualPoints(coin(m.ouvrir()), la));
        // Avec son emplacement ; et le même plugin, ailleurs, ne se pose pas pile dessus.
        m.dire(msg::EffetDeplacer{0, 2, 4});
        m.dire(msg::Effet{8, 0, PLUGIN});
        m.dire(msg::Plugin{8, 0, GAIN});
        m.dire(msg::PluginFermer{0, 4});
        VERIFIER(NSEqualPoints(coin(m.ouvrir(0, 4)), la));
        VERIFIER(NSEqualPoints(coin(m.ouvrir(8, 0)), NSMakePoint(la.x + 24, la.y - 24)));
        // Chacun retrouve la sienne.
        m.dire(msg::PluginFermer{8, 0});
        m.dire(msg::PluginFermer{0, 4});
        VERIFIER(NSEqualPoints(coin(m.ouvrir(8, 0)), NSMakePoint(la.x + 24, la.y - 24)));
        m.dire(msg::PluginFermer{8, 0});
    }
    {
        // Un moteur neuf, donc l'app relancée.
        AvecUnPlugin m;
        NSWindow* f = m.ouvrir();
        VERIFIER(NSEqualPoints(coin(f), NSMakePoint(la.x + 24, la.y - 24)));
        // Sur un écran qui n'est plus là : elle revient où on la voit.
        [f setFrameTopLeftPoint:NSMakePoint(50000, 50000)];
        m.dire(msg::PluginFermer{0, 2});
        f = m.ouvrir();
        VERIFIER(NSScreen.screens.count == 0 || NSContainsRect(NSScreen.screens.firstObject.frame, f.frame));
        // L'utilisateur tire un coin : le plugin dit jusqu'où, et l'apprend.
        const NSSize tiree = [f.delegate windowWillResize:f toSize:NSMakeSize(1000, 700)];
        VERIFIER(NSWidth([f contentRectForFrameRect:NSMakeRect(0, 0, tiree.width, tiree.height)]) == 400);
        [f setContentSize:NSMakeSize(320, 80)];
        [case_de(f) performClick:nil];      // il redemande plus de haut, de la largeur qu'il a apprise
        VERIFIER(NSWidth(f.contentView.frame) == 320 && NSHeight(f.contentView.frame) == 120);
    }
}

ESSAI(plugins_fenetre_dans_le_vrai_moteur) {
    const DesPlugins ici;
    LanceAvecUnPlugin l(SE_COCHE);
    // La case se coche d'une minuterie : la boucle de Cocoa tourne.
    VERIFIER(l.ouvrir());
    msg::PluginChange change;
    VERIFIER(l.app.guetter(change) && change == (msg::PluginChange{0, 2}));
    VERIFIER(l.gain() == 0.25);
    l.app.envoyer(msg::PluginFermer{0, 2});
    VERIFIER(l.fenetre(FERMEE));

    // Le plugin pose une question en s'ouvrant : le moteur répond à l'app, et ce qu'elle dit d'autre attend, dans l'ordre.
    l.app.envoyer(msg::PluginEtat{0, 2, {etat_du_gain(0.5, 0, DEMANDE_EN_S_OUVRANT)}});
    l.app.envoyer(msg::PluginOuvrir{0, 2, "Bass"});
    VERIFIER(l.fenetre(S_OUVRE));
    l.app.envoyer(msg::PluginEtat{0, 2, {etat_du_gain(0.375)}});
    l.app.envoyer(msg::PluginFermer{0, 2});
    VERIFIER(l.pong_avant(OUVERTE));
    VERIFIER(l.fenetre(OUVERTE) && l.fenetre(FERMEE) && l.gain() == 0.375);

    // La même question, fenêtre ouverte, comme un bouton qu'on tient : tout se fait, sauf retirer ce plugin.
    l.app.envoyer(msg::PluginEtat{0, 2, {etat_du_gain(0.5, 0, DEMANDE)}});
    VERIFIER(l.ouvrir() && l.app.guetter(change));
    VERIFIER(l.gain() == 0.4);
    l.app.envoyer(msg::Transport{1, 0});
    msg::Position p;
    VERIFIER(l.app.guetter(p, [](const msg::Position& x) { return x.lecture == 1; }));
    l.app.envoyer(msg::Effet{0, 2, 0});
    VERIFIER(l.pong_avant(FERMEE));
    VERIFIER(l.fenetre(FERMEE));

    l.app.envoyer(msg::AuRevoir{});
    VERIFIER(l.moteur.attendre_fin() == 0 && !l.moteur.prise_la());
}

ESSAI(plugins_fenetre_l_app_part_pendant_une_question) {
    const DesPlugins ici;
    msg::PluginChange change;
    {
        // Elle dit au revoir : la question finie, le moteur finit comme d'habitude.
        LanceAvecUnPlugin l(DEMANDE);
        VERIFIER(l.ouvrir() && l.app.guetter(change));
        l.app.envoyer(msg::AuRevoir{});
        l.moteur.fermer_entree();
        VERIFIER(l.moteur.attendre_fin() == 0 && !l.moteur.prise_la());
    }
    // Elle plante, et personne ne répondra : aucun moteur ne reste derrière.
    LanceAvecUnPlugin l(SANS_REPONSE);
    VERIFIER(l.ouvrir() && l.app.guetter(change));
    l.moteur.fermer_entree();
    VERIFIER(l.moteur.attendre_fin() == 0 && !l.moteur.prise_la());
}

ESSAI(plugins_fenetre_qui_fait_tomber_le_moteur) {
    const DesPlugins ici;
    {
        LanceAvecUnPlugin l(PLANTE, true);
        l.app.envoyer(msg::PluginOuvrir{0, 2, "Bass"});
        VERIFIER(l.moteur.attendre_fin() > 128);
    }
    // Celui que l'app relance sait qui c'était.
    essais::Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    dire_tout(app, un_morceau(GAIN, etat_du_gain(0.5)));
    msg::PluginDit dit;
    VERIFIER(app.guetter(dit, [](const msg::PluginDit& x) { return x.presence != ATTEND; }) && dit.presence == ECARTE);
    VERIFIER_TEXTE(dit.pourquoi, "It crashed the sound engine");
}

namespace {

// Ce que Core Audio donne au fil de la carte : du calcul promis à chaque période, avant tout le reste.
void priorite_du_son(double periode_s) {
    mach_timebase_info_data_t base{};
    mach_timebase_info(&base);
    const auto tops = [&base](double s) { return static_cast<std::uint32_t>(s * 1e9 * base.denom / base.numer); };
    thread_time_constraint_policy_data_t p{tops(periode_s), tops(periode_s / 2), tops(periode_s), 1};
    thread_policy_set(pthread_mach_thread_np(pthread_self()), THREAD_TIME_CONSTRAINT_POLICY, reinterpret_cast<thread_policy_t>(&p), THREAD_TIME_CONSTRAINT_POLICY_COUNT);
}

double calcul_de_ce_fil() {
    timespec t{};
    clock_gettime(CLOCK_THREAD_CPUTIME_ID, &t);
    return static_cast<double>(t.tv_sec) + static_cast<double>(t.tv_nsec) * 1e-9;
}

}  // namespace

BANC(plugins_fenetre_aucun_lot_en_retard) {
    // À l'heure de l'horloge, donc une mesure. Un fil joue des blocs de 128 trames à l'heure de la carte, pendant que le fil
    // principal ouvre et ferme des fenêtres sans s'arrêter ; puis sans fenêtre, pour comparer. À la priorité du son, comme
    // avec une carte ; et à l'ordinaire, comme avec --sans-son : là, le système fait attendre un bloc pour n'importe qui.
    const DesPlugins ici;
    constexpr std::uint32_t N = 128;
    constexpr double PERIODE_S = N / 48000.0;
    constexpr int TOURS = 3;
    for (const bool du_son : {false, true}) {
        double pire[2] = {}, calcul[2] = {};
        int retards[2] = {}, blocs[2] = {}, ouvertures = 0;
        AvecUnPlugin m(0.5);
        m.dire(msg::Sortie{"main", 48000, N});
        m.dire(msg::Transport{1, 0});
        m.moteur->atelier().equipe().rejoindre(nullptr, du_son ? PERIODE_S : 0);
        for (int k = 0; k < 2 * TOURS; k++) {
            const int avec = k % 2;
            std::atomic<bool> assez{false};
            std::thread son([&] {
                if (du_son) priorite_du_son(PERIODE_S);
                std::vector<float> t(2 * N);
                auto quand = std::chrono::steady_clock::now();
                const auto periode = std::chrono::duration_cast<std::chrono::steady_clock::duration>(std::chrono::duration<double>(PERIODE_S));
                for (int b = 0; !assez; b++) {
                    std::this_thread::sleep_until(quand);
                    const auto debut = std::chrono::steady_clock::now();
                    const double avant = calcul_de_ce_fil();
                    m.sortie->rappel->remplir({t.data(), 2}, {t.data() + 1, 2}, N, 0);
                    const double pris = std::chrono::duration<double>(std::chrono::steady_clock::now() - debut).count();
                    quand += periode;
                    if (quand < debut) quand = debut;
                    if (b < 20) continue;       // le fil arrive
                    pire[avec] = std::max(pire[avec], pris);
                    calcul[avec] = std::max(calcul[avec], calcul_de_ce_fil() - avant);
                    retards[avec] += pris > PERIODE_S ? 1 : 0;
                    blocs[avec]++;
                }
            });
            for (const auto debut = std::chrono::steady_clock::now(); std::chrono::steady_clock::now() - debut < 4s;) {
                if (avec == 1) {
                    m.ouvrir();
                    plugins::cocoa::attendre({}, 0);
                    m.dire(msg::PluginFermer{0, 2});
                    ouvertures++;
                } else {
                    std::this_thread::sleep_for(10ms);
                }
                m.moteur->ronde();
            }
            assez = true;
            son.join();
        }
        std::printf("    %s\n", du_son ? "à la priorité du son" : "à la priorité ordinaire");
        for (int avec = 0; avec < 2; avec++)
            std::printf("      %s : pire bloc %5.1f %% de sa période (dont calcul %5.1f %%), %d en retard sur %d%s\n", avec == 1 ? "des fenêtres  " : "aucune fenêtre", 100 * pire[avec] / PERIODE_S,
                        100 * calcul[avec] / PERIODE_S, retards[avec], blocs[avec], avec == 1 ? (", " + std::to_string(ouvertures) + " ouvertures").c_str() : "");
        VERIFIER(!du_son || retards[1] == 0);
    }
}
