// TakoTakt Atelier : la prise du moteur, son secret, et son arrêt quand l'entrée standard se ferme.
#include "moteur_lance.h"

#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>

using namespace atelier;
using namespace atelier::essais;

ESSAI(moteur_bonjour_et_au_revoir) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    VERIFIER(moteur.prise_la());
    struct stat s {};
    VERIFIER(stat(moteur.chemin.c_str(), &s) == 0 && (s.st_mode & 077) == 0);   // la prise n'est qu'à nous
    App app;
    VERIFIER(app.connecter(moteur.chemin));
    VERIFIER(app.saluer());
    app.envoyer(msg::Ping{0xCAFE});
    msg::Pong pong;
    VERIFIER(app.attendre(pong) && pong.jeton == 0xCAFE);
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
    VERIFIER(!moteur.prise_la());
}

ESSAI(moteur_ignore_et_note_ce_qu_il_ne_connait_pas) {
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    // Un réglage inconnu : ignoré et noté, jamais une erreur.
    app.envoyer(msg::Reglage{2, 0, 65535, 1.0});
    msg::Ignore ignore;
    VERIFIER(app.attendre(ignore) && ignore == (msg::Ignore{0, 2, 0, 65535}));
    // Un réglage connu : rien à redire (le ping qui suit reçoit la première réponse).
    app.envoyer(msg::Reglage{0, 0, reg::id::filtre1_coupure, 3300.0});
    app.envoyer(msg::Ping{1});
    msg::Pong pong;
    VERIFIER(app.attendre(pong) && pong.jeton == 1);
    // Un réglage connu hors de sa portée : une erreur d'adresse.
    app.envoyer(msg::Reglage{4, 0, reg::id::filtre1_coupure, 3300.0});
    msg::Erreur erreur;
    VERIFIER(app.attendre(erreur) && erreur.code == msg::erreur::adresse);
    // Plusieurs d'un coup : seul l'inconnu est noté.
    app.envoyer(msg::Reglages{0, {{0, reg::id::osc1_fin, 4.0}, {0, 65000, 1.0}}});
    VERIFIER(app.attendre(ignore) && ignore == (msg::Ignore{0, 0, 0, 65000}));
    // Un message d'un code inconnu : sauté et noté, et la suite se lit.
    app.brut({5, 0, 0, 0, 0xE7, 0x03, 9, 9, 9});
    VERIFIER(app.attendre(ignore) && ignore == (msg::Ignore{1, 0, 0, 999}));
    // Ce que l'app veut regarder : pris sans un mot (ce qui suit le verrait).
    app.envoyer(msg::Ecoute{0, 1});
    app.envoyer(msg::Ecoute{255, 0});
    // Un verrou : pris sans un mot. D'un réglage inconnu : ignoré. Hors de sa portée, sur un pas qui n'existe
    // pas, ou d'un réglage qui ne se verrouille pas : une erreur.
    app.envoyer(msg::Verrou{0, 0, 0, reg::id::filtre1_coupure, 800, 1});
    app.envoyer(msg::Verrou{0, 0, 0, reg::id::filtre1_coupure, 0, 0});
    app.envoyer(msg::Verrou{0, 0, 3, 65000, 800, 1});
    VERIFIER(app.attendre(ignore) && ignore == (msg::Ignore{0, 0, 3, 65000}));
    for (const msg::Verrou& mal : {msg::Verrou{4, 0, 0, reg::id::filtre1_coupure, 800, 1}, msg::Verrou{0, reg::nb::pas, 0, reg::id::filtre1_coupure, 800, 1},
                                   msg::Verrou{0, 0, 0, reg::id::tranche_muet, 1, 1}}) {
        app.envoyer(mal);
        VERIFIER(app.attendre(erreur) && erreur.code == msg::erreur::adresse);
    }
    // Un effet que personne ne fait encore (ou d'une sorte inconnue) : noté, avec sa place. Hors des
    // tranches : une erreur d'adresse.
    app.envoyer(msg::Effet{0, 2, 200});
    VERIFIER(app.attendre(ignore) && ignore == (msg::Ignore{2, 0, 2, 200}));
    app.envoyer(msg::Effet{reg::tranche::NOMBRE, 0, 0});
    VERIFIER(app.attendre(erreur) && erreur.code == msg::erreur::adresse);
    app.envoyer(msg::Ping{2});
    VERIFIER(app.attendre(pong) && pong.jeton == 2);
}

ESSAI(moteur_refuse_un_secret_faux) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    {
        App intrus;
        VERIFIER(intrus.connecter(moteur.chemin));
        intrus.envoyer(msg::Bonjour{msg::VERSION, "0123456789abcdef0123456789abcdeX", "intrus"});
        msg::Message m;
        VERIFIER(intrus.recevoir(m) == 0);      // la prise se ferme, sans un mot
    }
    {
        App sans_bonjour;
        VERIFIER(sans_bonjour.connecter(moteur.chemin));
        sans_bonjour.envoyer(msg::Ping{1});
        msg::Message m;
        VERIFIER(sans_bonjour.recevoir(m) == 0);
    }
    {
        App vieille;
        VERIFIER(vieille.connecter(moteur.chemin));
        vieille.envoyer(msg::Bonjour{static_cast<std::uint16_t>(msg::VERSION + 1), SECRET, "trop neuve"});
        msg::Erreur erreur;
        VERIFIER(vieille.attendre(erreur) && erreur.code == msg::erreur::version);
    }
    // Le moteur tourne toujours, et la bonne app entre.
    App app;
    VERIFIER(app.connecter(moteur.chemin) && app.saluer());
}

ESSAI(moteur_survit_a_une_trame_cassee) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    {
        App app;
        VERIFIER(app.connecter(moteur.chemin) && app.saluer());
        app.brut({0xFF, 0xFF, 0xFF, 0xFF, 1, 2});
        msg::Erreur erreur;
        VERIFIER(app.attendre(erreur) && erreur.code == msg::erreur::protocole);
        msg::Message m;
        VERIFIER(app.recevoir(m) == 0);
    }
    {
        App app;
        VERIFIER(app.connecter(moteur.chemin) && app.saluer());
        app.brut({3, 0, 0, 0, 12, 0, 1});       // un réglage tronqué
        msg::Erreur erreur;
        VERIFIER(app.attendre(erreur) && erreur.code == msg::erreur::protocole);
    }
    App app;
    VERIFIER(app.connecter(moteur.chemin) && app.saluer());
}

ESSAI(moteur_une_seule_app) {
    Moteur moteur;
    App app, seconde;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    VERIFIER(seconde.connecter(moteur.chemin));
    seconde.envoyer(msg::Bonjour{msg::VERSION, SECRET, "seconde"});
    msg::Message m;
    VERIFIER(seconde.recevoir(m) == 0);
    app.envoyer(msg::Ping{3});
    msg::Pong pong;
    VERIFIER(app.attendre(pong) && pong.jeton == 3);
}

// Un autre programme du même utilisateur, qui sait même le secret : ce n'est pas l'app.
ESSAI(moteur_n_ecoute_que_l_app_qui_l_a_lance) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    std::vector<std::uint8_t> bonjour;
    msg::coder(msg::Bonjour{msg::VERSION, SECRET, "intrus"}, bonjour);
    const std::string fichier = moteur.dossier + "-bonjour";
    std::FILE* f = std::fopen(fichier.c_str(), "wbx");
    VERIFIER(f != nullptr && std::fwrite(bonjour.data(), 1, bonjour.size(), f) == bonjour.size());
    VERIFIER(f != nullptr && std::fclose(f) == 0);
    // « nc », de macOS : il se connecte, dit bonjour, et rend ce qu'on lui répond.
    std::FILE* nc = popen(("/usr/bin/nc -U '" + moteur.chemin + "' < '" + fichier + "' 2>&1").c_str(), "r");
    std::string dit;
    for (int c = 0; nc != nullptr && (c = std::fgetc(nc)) != EOF;) dit.push_back(static_cast<char>(c));
    VERIFIER(nc != nullptr && pclose(nc) >= 0);
    std::remove(fichier.c_str());
    VERIFIER(dit.find(VERSION_MOTEUR) == std::string::npos && dit.size() < 6);
    // Sa place est restée libre.
    App app;
    VERIFIER(app.connecter(moteur.chemin) && app.saluer());
}

ESSAI(moteur_ne_montre_pas_son_secret) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    // Ses arguments et son environnement, que tout programme de l'utilisateur peut lire.
    std::FILE* ps = popen(("/bin/ps -wwE -o command= -p " + std::to_string(moteur.pid)).c_str(), "r");
    std::string dit;
    for (int c = 0; ps != nullptr && (c = std::fgetc(ps)) != EOF;) dit.push_back(static_cast<char>(c));
    VERIFIER(ps != nullptr && pclose(ps) == 0);
    VERIFIER(dit.find("--prise") != std::string::npos && dit.find(SECRET) == std::string::npos);
}

ESSAI(moteur_ne_garde_rien_avant_le_bonjour) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    {
        // Une trame de seize mégaoctets, annoncée puis donnée peu à peu : la prise se ferme au premier kilo-octet.
        App app;
        VERIFIER(app.connecter(moteur.chemin));
        app.brut({0xFF, 0xFF, 0xFF, 0, 1, 0});
        app.brut(std::vector<std::uint8_t>(4096, 0));
        msg::Message m;
        VERIFIER(app.recevoir(m) == 0);
    }
    App app;
    VERIFIER(app.connecter(moteur.chemin) && app.saluer());
}

ESSAI(moteur_s_arrete_quand_l_entree_se_ferme) {
    // L'app partie ou plantée, le système ferme l'entrée standard du moteur : il s'arrête seul.
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    moteur.fermer_entree();
    VERIFIER(moteur.attendre_fin() == 0);
    VERIFIER(!moteur.prise_la());
    // Le dossier de la prise, fait pour elle seule, part avec elle : rien ne reste.
    struct stat s {};
    VERIFIER(stat(moteur.dossier.c_str(), &s) != 0);
    msg::Message m;
    VERIFIER(app.recevoir(m) == 0);
}

ESSAI(moteur_s_arrete_au_signal) {
    Moteur moteur;
    VERIFIER(moteur.lancer());
    kill(moteur.pid, SIGTERM);
    VERIFIER(moteur.attendre_fin() == 0);
    VERIFIER(!moteur.prise_la());
}

ESSAI(moteur_sans_secret_ne_part_pas) {
    Moteur moteur;
    VERIFIER(!moteur.lancer("court", true));
    VERIFIER(moteur.attendre_fin() == 2);
    VERIFIER(!moteur.prise_la());
}
