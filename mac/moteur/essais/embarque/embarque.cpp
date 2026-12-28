// TakoTakt Atelier : le moteur embarqué (S400). La bibliothèque telle que l'app la lie (atelier_embarque.h), dans le programme
// des essais, à côté du moteur du Mac : ses noms sont cachés, et son cœur de la DS est le sien. Toujours sans carte.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <string>
#include <thread>
#include <utility>
#include <vector>

#include <poll.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <unistd.h>

#include "atelier_embarque.h"
#include "ds/console.h"
#include "essai.h"
#include "lien/projet.h"
#include "lien/projet_par_messages.h"
#include "lien/regie.h"
#include "mesures/morceau.h"
#include "moteur_lance.h"
#include "noyau/modules.h"
#include "outils/importer.h"
#include "outils/lecture.h"
#include "outils/rendre.h"

using namespace atelier;
using namespace atelier::essais;
using lien::ProjetDit;

namespace {

namespace id = reg::id;
const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

// La démo, ses cinq pistes de ce côté : la DS (0) ou l'Atelier (1).
ProjetDit la_demo(double cote) {
    ProjetDit d = ProjetDit::depuis_ds(octets_de(DEMO));
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) d.noter(msg::Reglage{t, 0, id::piste_cote, cote});
    return d;
}

// Une app : le moteur sur un bout, elle sur l'autre.
struct Embarque {
    atelier_moteur* moteur = nullptr;
    App app;
    std::string pourquoi;

    std::atomic<int> departs{0}, arrets{0};         // ce que dit atelier_options.lecture

    Embarque() {
        int bouts[2] = {-1, -1};
        if (socketpair(AF_UNIX, SOCK_STREAM, 0, bouts) != 0) return;
        app.fd = bouts[0];
        const int un = 1;
        setsockopt(app.fd, SOL_SOCKET, SO_NOSIGPIPE, &un, sizeof un);
        atelier_options o = atelier_options_neuves();
        o.drapeaux = ATELIER_SANS_CARTE;
        o.lecture = [](void* pour, int joue) { (joue != 0 ? static_cast<Embarque*>(pour)->departs : static_cast<Embarque*>(pour)->arrets)++; };
        o.pour = this;
        char texte[256] = "";
        moteur = atelier_lancer(bouts[1], &o, texte, sizeof texte);
        pourquoi = texte;
        if (moteur == nullptr) close(bouts[1]);
    }
    ~Embarque() { atelier_arreter(moteur); }
    Embarque(const Embarque&) = delete;
    Embarque& operator=(const Embarque&) = delete;

    // Sans secret : la prise n'est qu'à elle.
    bool saluer() { return moteur != nullptr && app.saluer(""); }
    void ouvrir(const ProjetDit& p) { app.brut(p.en_trames()); }
    void lire(bool oui = true) { app.envoyer(msg::Transport{static_cast<std::uint8_t>(oui ? 1 : 0), 0}); }
    // La lecture, entendue au moins jusqu'à ce pas.
    bool arrive_au_pas(double pas) {
        msg::Position p;
        return app.guetter(p, [pas](const msg::Position& x) { return x.lecture == 1 && x.pas_morceau >= pas; });
    }
    atelier_etat etat() const {
        atelier_etat e;
        e.taille = sizeof e;
        atelier_regarder(moteur, &e);
        return e;
    }
    // Rend le morceau ; la fin de l'export, et la dernière place dite avant elle.
    msg::ExportFini exporter(const msg::Exporter& e, msg::Position* derniere = nullptr) {
        app.envoyer(e);
        msg::Message m;
        while (app.recevoir(m) == 1) {
            if (const auto* p = std::get_if<msg::Position>(&m); p != nullptr && derniere != nullptr) *derniere = *p;
            if (const auto* f = std::get_if<msg::ExportFini>(&m)) return *f;
        }
        return {0, "", "la prise s'est fermée"};
    }
};

// Ce que rend le moteur du Mac, seul.
std::vector<std::uint8_t> par_le_mac(const ProjetDit& p, const Dossier& d, int mesures, bool deroule = false) {
    outils::Rendu quoi;
    quoi.mesures = mesures;
    quoi.deroule = deroule;
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(p.en_trames(), d / "mac.wav", quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
    return octets_de(d / "mac.wav");
}

}  // namespace

ESSAI(embarque_se_lance_et_joue) {
    Embarque e;
    if (!e.saluer()) return echec(__FILE__, __LINE__, "pas de bonjour : " + e.pourquoi);
    // Aucun module du son ne s'est perdu en route : autant que dans le programme du Mac, et il y en a.
    VERIFIER(e.etat().modules == static_cast<std::uint32_t>(fabrique::inscrits()) && e.etat().modules > 30);
    e.ouvrir(la_demo(1));
    e.lire();
    VERIFIER(e.arrive_au_pas(4));
    VERIFIER(e.etat().ouverte == 1 && e.etat().frequence == 48000 && e.etat().appels > 0);
    // Un second moteur dans la même app : refusé, et le premier n'en sait rien.
    int bouts[2] = {-1, -1};
    VERIFIER(socketpair(AF_UNIX, SOCK_STREAM, 0, bouts) == 0);
    char pourquoi[64] = "";
    VERIFIER(atelier_lancer(bouts[1], nullptr, pourquoi, sizeof pourquoi) == nullptr && pourquoi[0] != 0);
    close(bouts[0]);
    close(bouts[1]);
    VERIFIER(atelier_lancer(-1, nullptr, nullptr, 0) == nullptr);
    e.app.envoyer(msg::Ping{42});
    msg::Pong p;
    VERIFIER(e.app.guetter(p) && p.jeton == 42);
}

ESSAI(embarque_prend_le_morceau_dans_la_foulee_du_bonjour) {
    // L'app n'a pas à attendre la réponse au bonjour : tout ce qu'elle écrit d'un trait se lit dans l'ordre.
    Embarque e;
    std::vector<std::uint8_t> d_un_trait;
    msg::coder(msg::Bonjour{msg::VERSION, "", "essais"}, d_un_trait);
    const std::vector<std::uint8_t> trames = la_demo(1).en_trames();
    d_un_trait.insert(d_un_trait.end(), trames.begin(), trames.end());
    msg::coder(msg::Transport{1, 0}, d_un_trait);
    e.app.brut(d_un_trait);
    msg::BonjourRetour r;
    VERIFIER(e.app.attendre(r) && e.arrive_au_pas(1));
}

ESSAI(embarque_s_arrete_avec_sa_prise) {
    // L'app ferme son bout, dit au revoir, ou écrit n'importe quoi : le moteur s'arrête de lui-même, et un autre peut partir.
    for (int k = 0; k < 3; k++) {
        Embarque e;
        VERIFIER(e.saluer());
        e.ouvrir(la_demo(0));
        e.lire();
        VERIFIER(e.arrive_au_pas(1));
        if (k == 0) {
            close(e.app.fd);
            e.app.fd = -1;
        } else {
            if (k == 1) e.app.envoyer(msg::AuRevoir{});
            else e.app.brut(std::vector<std::uint8_t>(64, 0xFF));
            msg::Message m;
            while (e.app.recevoir(m) == 1) {}
        }
        for (int ms = 0; ms < PATIENCE_MS && atelier_tourne(e.moteur) != 0; ms += 2) usleep(2000);
        VERIFIER(atelier_tourne(e.moteur) == 0);
        // La veille d'un moteur arrêté n'attend personne.
        atelier_veille(e.moteur, 1);
        VERIFIER(e.etat().ouverte == 0);
    }
}

ESSAI(embarque_en_veille_rien_ne_tourne) {
    Embarque e;
    VERIFIER(e.saluer());
    e.ouvrir(la_demo(1));
    e.lire();
    VERIFIER(e.arrive_au_pas(2));
    atelier_veille(e.moteur, 1);
    const atelier_etat avant = e.etat();
    VERIFIER(avant.dort == 1 && avant.ouverte == 0);
    // Une note, un réglage de carte : rien ne la rouvre. Les messages se lisent.
    e.app.envoyer(msg::Note{0, 60, 100});
    e.app.envoyer(msg::Sortie{"", 44100, 256});
    e.app.envoyer(msg::Ping{7});
    msg::Pong p;
    VERIFIER(e.app.guetter(p) && p.jeton == 7);
    usleep(50000);
    VERIFIER(e.etat().appels == avant.appels && e.etat().ouverte == 0);
    atelier_veille(e.moteur, 0);
    // Elle reprend où elle en était, sur la carte demandée entre-temps.
    VERIFIER(e.etat().ouverte == 1 && e.etat().dort == 0 && e.etat().frequence == 44100 && e.etat().bloc == 256);
    VERIFIER(e.arrive_au_pas(4));
    // Arrêtée en veille, elle ne repart pas ; demandée en veille, elle part au réveil.
    atelier_veille(e.moteur, 1);
    e.lire(false);
    atelier_veille(e.moteur, 0);
    VERIFIER(e.etat().ouverte == 0);
    atelier_veille(e.moteur, 1);
    e.lire();
    // Lu avant le réveil.
    e.app.envoyer(msg::Ping{8});
    VERIFIER(e.app.guetter(p) && p.jeton == 8);
    atelier_veille(e.moteur, 0);
    VERIFIER(e.etat().ouverte == 1 && e.arrive_au_pas(1));
}

// Attend que ce soit vrai de son état.
template <typename F>
bool devient(const Embarque& e, F&& vrai) {
    for (int ms = 0; ms < PATIENCE_MS; ms += 5) {
        if (vrai(e.etat())) return true;
        usleep(5000);
    }
    return false;
}

ESSAI(embarque_derriere_il_joue_puis_s_endort) {
    Embarque e;
    VERIFIER(e.saluer());
    e.ouvrir(la_demo(1));
    e.lire();
    VERIFIER(e.arrive_au_pas(2));
    VERIFIER(e.etat().lecture == 1 && e.departs == 1 && e.arrets == 0);
    // Derrière, il joue encore, bien plus longtemps que le silence qui l'endort.
    atelier_veille(e.moteur, ATELIER_DERRIERE);
    VERIFIER(e.arrive_au_pas(20) && e.etat().dort == 0 && e.etat().ouverte == 1);
    // Personne ne lit plus sa prise (la page est figée) : l'écran verrouillé l'arrête, il s'éteint et s'endort seul.
    atelier_lecture(e.moteur, 0);
    VERIFIER(devient(e, [](const atelier_etat& x) { return x.lecture == 0; }));
    VERIFIER(devient(e, [](const atelier_etat& x) { return x.dort == 1 && x.ouverte == 0; }));
    VERIFIER(e.arrets == 1);
    const std::uint64_t appels = e.etat().appels;
    usleep(100000);
    VERIFIER(e.etat().appels == appels);
    // Et le relance, endormi ; il joue, et se rendort de même.
    atelier_lecture(e.moteur, 1);
    VERIFIER(devient(e, [&](const atelier_etat& x) { return x.lecture == 1 && x.dort == 0 && x.ouverte == 1 && x.appels > appels; }));
    VERIFIER(e.departs == 2);
    atelier_lecture(e.moteur, 1);       // déjà : rien
    atelier_lecture(e.moteur, 0);
    VERIFIER(devient(e, [](const atelier_etat& x) { return x.dort == 1; }));
    // Devant : réveillé, arrêté, et il répond.
    atelier_veille(e.moteur, ATELIER_REVEIL);
    VERIFIER(e.etat().dort == 0 && e.etat().lecture == 0 && e.departs == 2 && e.arrets == 2);
    e.app.envoyer(msg::Ping{9});
    msg::Pong p;
    VERIFIER(e.app.guetter(p) && p.jeton == 9);
    // Derrière sans jouer : il dort aussitôt.
    atelier_veille(e.moteur, ATELIER_DERRIERE);
    VERIFIER(e.etat().dort == 1);
}

ESSAI(embarque_derriere_n_attend_pas_la_fin_de_la_reverbe) {
    // Un morceau plein d'effets, arrêté derrière : le moteur s'endort quand on n'entend plus rien, pas quand ses échos arrivent
    // enfin à zéro. Compté sur le son, jamais à l'horloge.
    Embarque e;
    VERIFIER(e.saluer());
    e.ouvrir(banc::la_demo_poussee());
    e.lire();
    VERIFIER(e.arrive_au_pas(16));
    atelier_veille(e.moteur, ATELIER_DERRIERE);
    atelier_lecture(e.moteur, 0);
    VERIFIER(devient(e, [](const atelier_etat& x) { return x.lecture == 0; }));
    const atelier_etat arrete = e.etat();
    VERIFIER(devient(e, [](const atelier_etat& x) { return x.dort == 1; }));
    const double reste = static_cast<double>(e.etat().appels - arrete.appels) * arrete.bloc / arrete.frequence;
    if (reste > 12) echec(__FILE__, __LINE__, "endormi " + std::to_string(reste) + " s après l'arrêt");
}

ESSAI(embarque_l_ecran_verrouille_reprend_le_morceau_ou_il_etait) {
    // Le déroulé, arrêté dans sa deuxième scène, repart de la mesure où il s'est arrêté ; la boucle, de son début.
    Embarque e;
    VERIFIER(e.saluer());
    ProjetDit p = la_demo(1);
    p.noter(msg::Reglage{reg::tranche::morceau, 0, id::morceau_nb_scenes, 3});
    for (std::uint16_t s = 0; s < 3; s++) p.noter(msg::Reglage{reg::tranche::morceau, s, id::scene_cycle, 2});
    e.ouvrir(p);
    e.app.envoyer(msg::LireDeroule{1, 1});
    msg::Deroule d;
    VERIFIER(e.app.guetter(d, [](const msg::Deroule& x) { return x.lecture == 1 && x.pas_scene > 18; }));
    atelier_lecture(e.moteur, 0);
    VERIFIER(e.app.guetter(d, [](const msg::Deroule& x) { return x.lecture == 0; }));
    VERIFIER(d.scene == 1 && d.mesure == 1);
    atelier_lecture(e.moteur, 1);
    VERIFIER(e.app.guetter(d, [](const msg::Deroule& x) { return x.lecture == 1; }));
    VERIFIER(d.scene == 1 && d.mesure == 1);
    e.lire();
    VERIFIER(e.arrive_au_pas(3));
    atelier_lecture(e.moteur, 0);
    msg::Position q;
    VERIFIER(e.app.guetter(q, [](const msg::Position& x) { return x.lecture == 0; }));
    atelier_lecture(e.moteur, 1);
    VERIFIER(e.app.guetter(q, [](const msg::Position& x) { return x.lecture == 1; }) && q.pas_morceau < 3);
}

ESSAI(embarque_la_veille_rend_le_meme_son) {
    // Le moteur entier, bloc par bloc : la démo, une veille au milieu. Du côté de l'Atelier, chaque échantillon est celui d'une
    // lecture sans veille.
    constexpr int AVANT = 90, APRES = 90, TAILLE = 512;
    std::vector<double> sans, avec;
    for (const bool veille : {false, true}) {
        Regie r(48000, TAILLE);
        const std::vector<std::uint8_t> trames = la_demo(1).en_trames();
        msg::Decoupeur decoupeur;
        decoupeur.ajouter(trames);
        std::vector<std::uint8_t> corps;
        while (decoupeur.suivante(corps)) {
            msg::Message m;
            std::uint16_t code = 0;
            if (msg::decoder(corps, m, code) == msg::Lu::ok) r.moteur->recu(m, code);
        }
        r.dire(msg::Transport{1, 0});
        r.rendre(AVANT);
        if (veille) {
            r.moteur->veiller(true);
            VERIFIER(r.sortie->rappel == nullptr && r.moteur->ronde() < 0);
            r.moteur->veiller(false);
            VERIFIER(r.sortie->rappel != nullptr);
        }
        r.rendre(APRES);
        (veille ? avec : sans) = r.g;
    }
    VERIFIER(sans.size() == avec.size() && sans.size() == static_cast<std::size_t>((AVANT + APRES) * TAILLE));
    double pire = 0, fort = 0;
    for (std::size_t i = 0; i < std::min(sans.size(), avec.size()); i++) {
        pire = std::max(pire, std::fabs(sans[i] - avec[i]));
        fort = std::max(fort, std::fabs(sans[i]));
    }
    if (pire > 0) std::printf("    la veille : au plus %.4g d'écart, sur une crête de %.3g\n", pire, fort);
    VERIFIER(pire == 0 && fort > 0.05);
}

ESSAI(embarque_deux_moteurs_ensemble) {
    // Un morceau sans piste du côté de la DS : l'un le joue, l'autre le rend, et le fichier est celui du moteur du Mac.
    const Dossier d;
    const ProjetDit p = la_demo(1);
    Embarque e;
    VERIFIER(e.saluer());
    e.ouvrir(p);
    e.lire();
    VERIFIER(e.arrive_au_pas(1));
    msg::Position derniere;
    const msg::ExportFini f = e.exporter({d / "ici.wav", 0, 0, 48000, 1}, &derniere);
    if (f.ok != 1) return echec(__FILE__, __LINE__, f.texte);
    VERIFIER(derniere.lecture == 1);            // la musique ne s'est pas arrêtée
    VERIFIER(octets_de(d / "ici.wav") == par_le_mac(p, d, 1));
    VERIFIER(e.arrive_au_pas(1));
}

ESSAI(embarque_l_export_prend_la_console) {
    // Un morceau repris de la DS : la console n'a qu'un état par programme. La musique s'arrête, l'export la prend et la rend.
    const Dossier d;
    ProjetDit p = la_demo(0);
    p.noter(msg::Reglage{reg::tranche::morceau, 0, id::morceau_nb_scenes, 1});       // un déroulé court
    Embarque e;
    VERIFIER(e.saluer());
    e.ouvrir(p);
    e.lire();
    VERIFIER(e.arrive_au_pas(1));
    e.app.envoyer(msg::Exporter{d / "ici.wav", 0, 0, 48000, 2});
    // Rien ne se joue entre-temps, et l'app apprend pourquoi ; ce qu'elle règle se fera au retour.
    e.lire();
    e.app.envoyer(msg::Exporter{d / "encore.wav", 0, 0, 48000, 2});
    e.app.envoyer(msg::Reglage{0, 0, id::tranche_muet, 0});
    msg::Position arretee;
    VERIFIER(e.app.guetter(arretee, [](const msg::Position& x) { return x.lecture == 0; }));
    msg::Erreur non;
    VERIFIER(e.app.guetter(non) && non.code == msg::erreur::sortie);
    msg::ExportFini f;
    VERIFIER(e.app.guetter(f) && f.ok == 0 && f.chemin == d / "encore.wav");
    VERIFIER(e.app.guetter(f) && f.ok == 1 && f.chemin == d / "ici.wav");
    VERIFIER(octets_de(d / "ici.wav") == par_le_mac(p, d, 2));
    // Piste par piste, puis le déroulé : autant de façons d'y mener, aucune n'arrête le programme.
    VERIFIER(e.exporter({d / "pistes", 1, 0, 48000, 1}).ok == 1 && d.liste("pistes").find("Chords") != std::string::npos);
    e.app.envoyer(msg::ExporterDeroule{d / "deroule.wav", 0, 0, 48000});
    VERIFIER(e.app.guetter(f) && f.ok == 1 && octets_de(d / "deroule.wav") == par_le_mac(p, d, 0, true));
    // Elle est revenue.
    e.lire();
    VERIFIER(e.arrive_au_pas(2));
    // Un .sds seul, que la console mène elle-même.
    e.app.envoyer(msg::DsProjet{{octets_de(DEMO)}});
    e.lire();
    VERIFIER(e.arrive_au_pas(1));
    VERIFIER(e.exporter({d / "seul.wav", 0, 0, 48000, 2}).ok == 1 && octets_de(d / "seul.wav") == par_le_mac(la_demo(0), d, 2));
    e.lire();
    VERIFIER(e.arrive_au_pas(1));
}

ESSAI(embarque_un_export_s_abandonne) {
    const Dossier d;
    {
        Embarque e;
        VERIFIER(e.saluer());
        e.ouvrir(la_demo(0));
        // Un autre morceau s'ouvre pendant que l'export tient la console : il s'arrête là, et le morceau joue.
        e.app.envoyer(msg::Exporter{d / "long.wav", 0, 0, 48000, 200});
        e.ouvrir(la_demo(1));
        e.lire();
        msg::ExportFini f;
        VERIFIER(e.app.guetter(f) && f.ok == 0 && !f.texte.empty());
        VERIFIER(e.arrive_au_pas(1));
        // Le moteur s'arrête pendant un export, la console prêtée ou non.
        e.app.envoyer(msg::Exporter{d / "long.wav", 0, 0, 48000, 200});
        msg::ExportAvance a;
        VERIFIER(e.app.guetter(a));
    }
    {
        Embarque e;
        VERIFIER(e.saluer());
        e.ouvrir(la_demo(0));
        e.app.envoyer(msg::Exporter{d / "long.wav", 0, 0, 48000, 200});
        msg::ExportAvance a;
        VERIFIER(e.app.guetter(a));
    }
    VERIFIER_TEXTE(d.liste(), "");
}

ESSAI(embarque_la_console_pretee_revient_comme_elle_etait) {
    // Ce que joue la console après un prêt est, au bit près, ce qu'elle aurait joué sans lui ; ses réglages compris (une piste
    // coupée, une écoutée seule, un tempo à virgule).
    std::vector<double> sorties[2];
    for (const bool prete : {false, true}) {
        Regie r(48000, 512);
        const std::vector<std::uint8_t> sds = octets_de(DEMO);
        r.dire(msg::ProjetDebut{});
        dire_le_projet(sds, [&r](const auto& m) { r.dire(m); });
        r.dire(msg::Reglage{reg::tranche::morceau, 0, id::morceau_tempo, 97.3});
        r.dire(msg::Reglage{1, 0, id::tranche_muet, 1});
        r.dire(msg::Reglage{2, 0, id::piste_cote, 1});
        r.dire(msg::ProjetFin{});
        r.dire(msg::Reglage{0, 0, id::tranche_solo, 1});
        r.dire(msg::Reglage{1, 0, id::tranche_solo, 1});
        r.rendre(1);
        if (prete) {
            ds::ConsoleDS& c = r.moteur->console().preter();
            c.charger_demo();
            c.lire(0);
            std::int16_t bloc[2 * ds::BLOC_DS];
            for (int i = 0; i < 2000; i++) c.rendre(bloc);
            r.moteur->console().reprendre();
        }
        r.dire(msg::Reglage{0, 0, id::tranche_solo, 0});
        r.dire(msg::Transport{1, 0});
        r.rendre(150);
        sorties[prete ? 1 : 0] = r.g;
    }
    VERIFIER(!sorties[0].empty() && sorties[0] == sorties[1]);
    VERIFIER(*std::max_element(sorties[0].begin(), sorties[0].end()) > 0.02);
}

ESSAI(embarque_les_plugins_gardent_leur_place) {
    // Un morceau du Mac qui porte un plugin, dont une place tient un bouton : il s'ouvre et joue, l'app apprend qu'il manque, et
    // son état revient tel quel, où qu'on déplace l'effet.
    const Dossier d;
    const std::string QUI(32, 'A');
    const std::vector<std::uint8_t> etat{'V', 'S', 'T', '3', 1, 2, 3, 0, 255};
    Embarque e;
    VERIFIER(e.saluer());
    std::vector<std::uint8_t> trames = la_demo(1).en_trames(), fin;
    msg::coder(msg::ProjetFin{}, fin);
    trames.resize(trames.size() - fin.size());
    msg::coder(msg::Effet{1, 2, reg::code_module::plugin}, trames);
    msg::coder(msg::Plugin{1, 2, QUI}, trames);
    msg::coder(msg::PluginEtat{1, 2, {etat}}, trames);
    msg::coder(msg::PluginTenir{1, 2, {{0, 12, 0.5}}}, trames);
    msg::coder(msg::Reglage{1, 2, reg::id::plugin_bouton1, 0.5}, trames);
    msg::coder(msg::Fil{1, 0, reg::source::lfo1, 2, reg::id::plugin_bouton1}, trames);
    msg::coder(msg::ProjetFin{}, trames);
    e.app.brut(trames);
    msg::PluginDit dit;
    VERIFIER(e.app.guetter(dit) && dit.id == QUI && dit.presence == 0 && dit.tranche == 1 && dit.emplacement == 2);
    e.app.envoyer(msg::EffetDeplacer{1, 2, 0});
    // Rien à en dire, et rien ne tombe.
    e.app.envoyer(msg::PluginBoutonsLire{1, 0});
    e.app.envoyer(msg::PluginValeurLire{1, 0, 12, 0.5});
    e.app.envoyer(msg::PluginEtatCharger{1, 0, {etat}});
    e.app.envoyer(msg::PluginEtatLire{1, 0});
    msg::PluginEtatDit rendu;
    VERIFIER(e.app.guetter(rendu) && rendu.id == QUI && rendu.etat.octets == etat && rendu.emplacement == 0);
    e.app.envoyer(msg::PluginsLire{0});
    msg::Plugins tous;
    VERIFIER(e.app.guetter(tous) && tous.trouves.empty() && tous.cherche == 0);
    e.lire();
    VERIFIER(e.arrive_au_pas(1));
    const msg::ExportFini f = e.exporter({d / "ici.wav", 0, 0, 48000, 1});
    if (f.ok != 1) return echec(__FILE__, __LINE__, f.texte);
    VERIFIER(octets_de(d / "ici.wav") == par_le_mac(la_demo(1), d, 1));     // l'emplacement laisse passer le son
}

ESSAI(embarque_importe_un_sds) {
    // Pendant qu'un moteur joue la DS, et de plusieurs fils à la fois.
    Embarque e;
    VERIFIER(e.saluer());
    e.ouvrir(la_demo(0));
    e.lire();
    const std::vector<std::uint8_t> sds = octets_de(DEMO);
    const std::string voulu = outils::importer_json(sds, "demo.sds");
    std::vector<std::thread> fils;
    std::atomic<int> bons{0};
    for (int k = 0; k < 3; k++)
        fils.emplace_back([&] {
            for (int i = 0; i < 10; i++) {
                std::size_t n = 0;
                char* json = atelier_importer(sds.data(), sds.size(), "demo.sds", &n);
                if (json != nullptr && std::string(json) == voulu && n == voulu.size()) bons++;
                atelier_liberer(json);
            }
        });
    for (std::thread& f : fils) f.join();
    VERIFIER(bons == 30 && !voulu.empty());
    std::size_t n = 9;
    VERIFIER(atelier_importer(sds.data(), 100, "coupé.sds", &n) == nullptr && n == 0);
    VERIFIER(e.arrive_au_pas(1));
    VERIFIER_TEXTE(atelier_version(), VERSION_MOTEUR);
}

// Les morceaux que joue le témoin dans le simulateur (temoin.mm), et celui des empreintes du Mac : leurs trames, dans
// build/temoin/. « demo » : l'accompagnement joué par la DS, le reste par l'Atelier.
BANC(embarque_trames) {
    const std::string dossier = chemin_moteur().substr(0, chemin_moteur().rfind('/')) + "/../temoin";
    mkdir(dossier.c_str(), 0755);
    ProjetDit demo = la_demo(1);
    for (std::uint8_t t = 0; t <= 2; t += 2) demo.noter(msg::Reglage{t, 0, id::piste_cote, 0});
    const std::pair<const char*, ProjetDit> TOUS[] = {{"demo", demo}, {"poussee", banc::la_demo_poussee()}};
    for (const auto& [nom, p] : TOUS) {
        const std::vector<std::uint8_t> o = p.en_trames();
        const std::string ou = dossier + "/" + nom + ".trames";
        FILE* f = std::fopen(ou.c_str(), "wb");
        if (f == nullptr || std::fwrite(o.data(), 1, o.size(), f) != o.size()) echec(__FILE__, __LINE__, ou);
        if (f != nullptr) std::fclose(f);
        std::printf("    %s : %zu octets\n", nom, o.size());
    }
}
