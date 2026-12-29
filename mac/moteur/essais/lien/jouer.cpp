// TakoTakt Atelier : le moteur entier, mené par ses messages, comme l'app le mènera. Une sortie muette
// tient lieu de carte : le temps passe, rien ne s'entend.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

#include "ds/console.h"
#include "lien/projet_par_messages.h"
#include "moteur_lance.h"
#include "outils/lecture.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

// Le moteur lancé, l'app connectée, la démo chargée.
struct Scene {
    Moteur moteur;
    App app;
    bool prete = false;
    Scene() {
        prete = moteur.lancer() && app.connecter(moteur.chemin) && app.saluer();
        app.envoyer(msg::DsProjet{{octets_de(DEMO)}});
        msg::Position p;
        prete = prete && app.attendre(p) && p.lecture == 0 && p.pas_morceau == 0 && p.tempo == 124;
    }
};

}  // namespace

ESSAI(moteur_joue_la_demo) {
    Scene s;
    VERIFIER(s.prete);
    // L'écho sans répétitions : l'essai attend le silence à la fin, et elles dureraient cinq secondes.
    std::vector<std::uint8_t> sds = octets_a_changer(DEMO);
    sds[32 + 9] = 0;        // echo_retour
    s.app.envoyer(msg::DsProjet{{sds}});
    s.app.envoyer(msg::Transport{1, 0});
    // La position avance, sans jamais reculer, et se dit pareil de toutes ses façons.
    msg::Position p;
    double avant = -1;
    bool recule = false, juste = true;
    VERIFIER(s.app.guetter(p, [&](const msg::Position& x) {
        recule = recule || x.pas_morceau < avant;
        avant = x.pas_morceau;
        int pas = static_cast<int>(x.pas_morceau);
        juste = juste && x.mesure == pas / 16 && x.temps == pas % 16 / 4 && x.pas == pas % 4 && x.scene_suivante == 255 && x.tempo == 124;
        return x.lecture == 1 && x.pas_morceau > 5;
    }));
    VERIFIER(!recule && juste);
    msg::Voix v;
    VERIFIER(s.app.guetter(v, [](const msg::Voix& x) { return x.total >= 4 && x.pistes.size() == 5 && x.pistes[0] >= 4; }));
    msg::Niveaux n;
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches.size() == 8 && x.tranches[7].crete_g > -30 && x.tranches[0].rms_g > -60; }));
    if (n.tranches.size() != 8) return;     // le guet l'a dit : la suite les lit une à une
    VERIFIER(n.futs.size() == 3 && n.tranches[6].crete_g == -200);
    // L'intensité et la vraie crête de ce qui sort : la démo fait autour de −16 LUFS, et le plafond tient.
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.intensite > -24 && x.intensite_morceau > -24; }));
    VERIFIER(n.intensite < -10 && n.intensite_morceau < -10 && n.vraie_crete < -0.3f && n.vraie_crete > -12);
    VERIFIER(n.tranches[7].crete_g <= 0 && n.tranches[7].rms_g < n.tranches[7].crete_g);
    msg::Charge c;
    VERIFIER(s.app.guetter(c, [](const msg::Charge& x) { return x.part > 0; }));
    VERIFIER(c.crete >= c.part);
    // De la troisième mesure.
    s.app.envoyer(msg::Transport{1, 2});
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.mesure == 2 && x.accord == 1; }));
    // L'arrêt : la position le dit, puis tout s'éteint, et les niveaux finissent au silence.
    s.app.envoyer(msg::Transport{0, 0});
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.lecture == 0; }));
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) {
        return std::all_of(x.tranches.begin(), x.tranches.end(), [](const msg::Niveau& t) { return t.crete_g == -200 && t.crete_d == -200; });
    }));
    // Au repos, il ne dit plus rien de lui-même : le pong est ce qui suit la dernière charge.
    VERIFIER(s.app.guetter(c));
    s.app.envoyer(msg::Ping{9});
    msg::Pong pong;
    VERIFIER(s.app.guetter(pong) && pong.jeton == 9);
    s.app.envoyer(msg::AuRevoir{});
    VERIFIER(s.moteur.attendre_fin() == 0);
}

ESSAI(moteur_au_clavier_et_aux_pads) {
    Scene s;
    msg::Voix v;
    s.app.envoyer(msg::Note{3, 72, 100});
    VERIFIER(s.prete && s.app.guetter(v, [](const msg::Voix& x) { return x.total > 0 && x.pistes[3] == x.total; }));
    s.app.envoyer(msg::Note{3, 72, 0});
    VERIFIER(s.app.guetter(v, [](const msg::Voix& x) { return x.total == 0; }));
    s.app.envoyer(msg::Frappe{0, 127});
    msg::Niveaux n;
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.futs[0] > -20 && x.futs[1] == -200 && x.tranches[4].crete_g > -20; }));
    s.app.envoyer(msg::Note{0, 60, 100});
    s.app.envoyer(msg::Note{0, 64, 100});
    VERIFIER(s.app.guetter(v, [](const msg::Voix& x) { return x.pistes[0] >= 2; }));
    s.app.envoyer(msg::ToutRelacher{});
    VERIFIER(s.app.guetter(v, [](const msg::Voix& x) { return x.total == 0; }));
    // Ce que la DS n'a pas ne fait rien, sans rien casser.
    s.app.envoyer(msg::Note{200, 60, 100});
    s.app.envoyer(msg::Note{0, 255, 255});
    s.app.envoyer(msg::Frappe{7, 100});
    s.app.envoyer(msg::Scene{255});
    s.app.envoyer(msg::Ping{1});
    msg::Pong pong;
    VERIFIER(s.app.guetter(pong));
}

ESSAI(moteur_regle_la_console) {
    Scene s;
    VERIFIER(s.prete);
    // Une scène choisie avant de jouer, sortie encore fermée : elle part tout de suite, et se dit.
    msg::Position p;
    s.app.envoyer(msg::Scene{2});
    VERIFIER(s.app.attendre(p) && p.scene == 2 && p.lecture == 0);
    s.app.envoyer(msg::Reglage{255, 0, reg::id::morceau_tempo, 180.4});
    for (std::uint8_t t = 0; t < 4; t++) s.app.envoyer(msg::Reglage{t, 0, reg::id::tranche_muet, 1});
    s.app.envoyer(msg::Transport{1, 0});
    msg::Niveaux n;
    // La batterie seule joue, à 180.
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[4].crete_g > -20; }));
    for (std::size_t t = 0; t < 4; t++) VERIFIER(n.tranches[t].crete_g == -200);
    VERIFIER(s.app.guetter(p) && p.tempo == 180);
    // La basse revient, seule à s'entendre.
    s.app.envoyer(msg::Reglages{1, {{0, reg::id::tranche_muet, 0}, {0, reg::id::tranche_solo, 1}}});
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[1].crete_g > -40 && x.tranches[4].crete_g == -200; }));
    // Une scène : l'Intro, au premier temps de la mesure suivante.
    s.app.envoyer(msg::Scene{0});
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.scene_suivante == 0; }));
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.scene_suivante == 255 && x.scene == 0; }));
}

ESSAI(moteur_un_projet_entier) {
    // Comme l'app l'envoie : projet_debut, le .sds, les réglages, projet_fin. La basse et le kick sont
    // coupés dans le .sds, pas dans le projet : ils s'entendent.
    std::vector<std::uint8_t> sds = octets_de(DEMO);
    {
        ds::ConsoleDS c;
        c.charger(sds);
        c.couper(1, true);
        c.couper_fut(0, true);
        sds = c.projet();
    }
    Scene s;
    s.app.envoyer(msg::Transport{1, 0});
    msg::Position p;
    VERIFIER(s.prete && s.app.guetter(p, [](const msg::Position& x) { return x.pas_morceau > 1; }));
    s.app.envoyer(msg::ProjetDebut{});
    dire_le_projet(sds, [&s](const auto& m) { s.app.envoyer(m); });
    s.app.envoyer(msg::Reglage{255, 0, reg::id::morceau_tempo, 200.5});
    s.app.envoyer(msg::Reglage{1, 0, reg::id::tranche_muet, 0});
    s.app.envoyer(msg::Reglage{4, 0, reg::id::fut_jeu_muet, 0});
    for (std::uint8_t t : {std::uint8_t{0}, std::uint8_t{2}, std::uint8_t{3}}) s.app.envoyer(msg::Reglage{t, 0, reg::id::tranche_muet, 1});
    // Tant qu'il n'est pas fini, celui d'avant joue toujours.
    const double la = p.pas_morceau;
    VERIFIER(s.app.guetter(p, [la](const msg::Position& x) { return x.pas_morceau > la + 1; }) && p.lecture == 1 && p.tempo == 124);
    s.app.envoyer(msg::ProjetFin{});
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.lecture == 0; }) && p.pas_morceau == 0 && p.tempo == 200.5f);
    s.app.envoyer(msg::Transport{1, 0});
    msg::Niveaux n;
    VERIFIER(s.app.guetter(n, [](const msg::Niveaux& x) { return x.tranches[1].crete_g > -40; }));
    float plus_fort = -200;
    VERIFIER(s.app.guetter(n, [&](const msg::Niveaux& x) {
        plus_fort = std::max(plus_fort, x.futs[0]);
        return x.futs[1] > -40;
    }));
    VERIFIER(plus_fort > -40);
    VERIFIER(n.tranches[0].crete_g == -200 && n.tranches[2].crete_g == -200 && n.tranches[3].crete_g == -200);
    // Un projet sans .sds : la console oublie celui d'avant, et se tait. Un .sds illisible : pareil, dit.
    s.app.envoyer(msg::ProjetDebut{});
    s.app.envoyer(msg::DsProjet{{{1, 2, 3}}});
    msg::Erreur e;
    VERIFIER(s.app.guetter(e) && e.code == msg::erreur::projet_ds);
    s.app.envoyer(msg::ProjetFin{});
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.lecture == 0; }) && p.tempo == 120);
    s.app.envoyer(msg::ProjetFin{});        // sans début : rien
    s.app.envoyer(msg::Transport{1, 0});
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.pas_morceau > 3; }));
    msg::Voix v;
    s.app.envoyer(msg::Note{0, 60, 100});
    VERIFIER(s.app.guetter(v, [](const msg::Voix& x) { return x.total > 0; }) && v.pistes[1] == 0 && v.pistes[4] == 0);
}

ESSAI(moteur_un_projet_illisible_ne_change_rien) {
    Scene s;
    s.app.envoyer(msg::Transport{1, 0});
    msg::Position p;
    VERIFIER(s.prete && s.app.guetter(p, [](const msg::Position& x) { return x.pas_morceau > 2; }));
    s.app.envoyer(msg::DsProjet{{{1, 2, 3}}});
    msg::Erreur e;
    VERIFIER(s.app.guetter(e) && e.code == msg::erreur::projet_ds);
    const double la = p.pas_morceau;
    VERIFIER(s.app.guetter(p, [la](const msg::Position& x) { return x.lecture == 1 && x.pas_morceau > la + 1; }));
    // Un autre projet, en jouant : il s'arrête, au début, et rien de l'ancien ne revient après.
    s.app.envoyer(msg::DsProjet{{octets_de(DEMO)}});
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.lecture == 0; }) && p.pas_morceau == 0);
    s.app.envoyer(msg::Transport{1, 0});
    bool vieille = false;
    double avant = 0;
    VERIFIER(s.app.guetter(p, [&](const msg::Position& x) {
        vieille = vieille || x.pas_morceau < avant || x.pas_morceau > avant + 3;
        avant = x.pas_morceau;
        return x.pas_morceau > 4;
    }));
    VERIFIER(!vieille);
}

ESSAI(moteur_dit_ses_sorties) {
    Scene s;
    s.app.envoyer(msg::SortiesLire{});
    msg::Sorties o;
    VERIFIER(s.prete && s.app.guetter(o));
    // Sans son, une seule, fausse : aucune carte n'est même regardée.
    VERIFIER(o.liste.size() == 1 && o.liste[0].id == "muette" && o.id == "muette" && o.frequence == 48000 && o.bloc == 512);
    s.app.envoyer(msg::Sortie{"", 96000, 128});
    VERIFIER(s.app.guetter(o) && o.frequence == 96000 && o.bloc == 128);
    s.app.envoyer(msg::Transport{1, 0});
    msg::Position p;
    VERIFIER(s.app.guetter(p, [](const msg::Position& x) { return x.pas_morceau > 2; }));
    // Changée en jouant : la lecture continue de là où elle en était.
    s.app.envoyer(msg::Sortie{"muette", 44100, 1024});
    VERIFIER(s.app.guetter(o) && o.frequence == 44100 && o.bloc == 1024);
    const double la = p.pas_morceau;
    VERIFIER(s.app.guetter(p, [la](const msg::Position& x) { return x.lecture == 1 && x.pas_morceau > la + 1; }));
    // Une sortie qui n'est pas là : une erreur, et celle d'avant reste.
    s.app.envoyer(msg::Sortie{"partie", 0, 0});
    msg::Erreur e;
    VERIFIER(s.app.guetter(e) && e.code == msg::erreur::sortie);
    VERIFIER(s.app.guetter(o) && o.id == "muette" && o.frequence == 44100 && o.bloc == 1024);
}

ESSAI(moteur_exporte_ce_que_rend_rendre) {
    Dossier d;
    Scene s;
    VERIFIER(commander("'" + chemin_moteur() + "' --rendre '" + DEMO + "' '" + (d / "rendu.wav") + "'", d).code == 0);
    // Pendant que la musique joue : elle ne s'arrête pas.
    s.app.envoyer(msg::Transport{1, 0});
    s.app.envoyer(msg::Exporter{d / "export.wav", 0, 0, 48000, 0});
    msg::ExportFini f;
    VERIFIER(s.prete && s.app.guetter(f));
    VERIFIER(f.ok == 1 && f.texte.empty() && f.chemin == (d / "export.wav"));
    std::vector<std::uint8_t> rendu = octets_de(d / "rendu.wav");
    VERIFIER(rendu.size() > 1000000 && rendu == octets_de(d / "export.wav"));
    msg::Position p;
    VERIFIER(s.app.guetter(p) && p.lecture == 1);
    // Les pistes, dans un dossier, telles qu'on les entend : la mélodie est coupée. L'écho a son fichier.
    s.app.envoyer(msg::Reglage{3, 0, reg::id::tranche_muet, 1});
    s.app.envoyer(msg::Exporter{d / "pistes", 1, 1, 44100, 1});
    VERIFIER(s.app.guetter(f) && f.ok == 1);
    VERIFIER_TEXTE(d.liste("pistes"), "1 Chords.wav,2 Bass.wav,3 Arp.wav,5 Drums.wav,6 Echo.wav");
    Wav w = lire_wav(d / "pistes/5 Drums.wav");
    VERIFIER(w.bon && w.bits == 32 && w.frequence == 44100);
    // Ce qui ne se peut pas : dit, avec sa raison.
    const msg::Exporter MAL[] = {{"/nulle/part/x.wav", 0, 0, 48000, 1}, {"x.wav", 0, 0, 48000, 1}, {d / "x.wav", 0, 0, 5, 1}, {d / "x.wav", 9, 0, 48000, 1}};
    for (const msg::Exporter& mal : MAL) {
        s.app.envoyer(mal);
        VERIFIER(s.app.guetter(f) && f.ok == 0 && !f.texte.empty() && f.chemin == mal.chemin);
    }
    VERIFIER_TEXTE(d.liste(), "export.wav,pistes,rendu.wav");
}

ESSAI(moteur_un_export_a_la_fois_et_abandonne) {
    Dossier d;
    {
        Scene s;
        // Trente mille mesures : assez long pour être encore en route.
        s.app.envoyer(msg::Exporter{d / "long.wav", 0, 0, 44100, 30000});
        msg::ExportAvance a;
        VERIFIER(s.prete && s.app.guetter(a));
        s.app.envoyer(msg::Exporter{d / "autre.wav", 0, 0, 48000, 1});
        msg::ExportFini f;
        VERIFIER(s.app.guetter(f) && f.ok == 0 && f.chemin == (d / "autre.wav"));
        s.app.envoyer(msg::AuRevoir{});
        VERIFIER(s.moteur.attendre_fin() == 0);
    }
    // Le moteur parti, l'export l'est aussi, et n'a rien laissé.
    VERIFIER_TEXTE(d.liste(), "");
}

ESSAI(moteur_n_attend_pas_une_app_qui_ne_lit_plus) {
    // L'app ne lit plus rien pendant qu'il joue ; le moteur suit toujours ce qui le tient en vie.
    Scene s;
    s.app.envoyer(msg::Transport{1, 0});
    for (std::uint32_t i = 0; i < 60000; i++) {
        std::vector<std::uint8_t> o;
        msg::coder(msg::Ping{i}, o);
        // Sans attendre : l'app non plus ne se bloque pas.
        if (send(s.app.fd, o.data(), o.size(), MSG_DONTWAIT) != static_cast<ssize_t>(o.size())) break;
    }
    usleep(100000);
    s.moteur.fermer_entree();
    VERIFIER(s.prete && s.moteur.attendre_fin() == 0);
}
