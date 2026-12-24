// TakoTakt Atelier : les trois pistes de plus (les tranches 8 à 10), par les messages de l'app.
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/projet.h"
#include "lien/projet_par_messages.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "mesures/morceau.h"
#include "moteur_lance.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;
const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

constexpr std::uint8_t MORCEAU = reg::tranche::morceau;

outils::Rendus rendre(const lien::ProjetDit& p, const std::string& vers, bool pistes, std::optional<std::uint32_t> jouent = {}) {
    outils::Rendu quoi;
    quoi.format = outils::FormatWav::flottant32;
    quoi.mesures = 2;
    quoi.pistes = pistes;
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(p.en_trames(jouent), vers, quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
    return faits;
}

banc::Son lu(const std::string& chemin) {
    Wav w = lire_wav(chemin);
    VERIFIER(w.bon);
    return {w.gauche, w.droite, static_cast<double>(w.frequence)};
}

std::vector<std::string> noms(const outils::Rendus& r) {
    std::vector<std::string> v;
    for (const std::string& f : r.fichiers) v.push_back(f.substr(f.rfind('/') + 1));
    return v;
}

}  // namespace

// Tout ce qu'une piste reçoit, envoyé à chacune des trois : aucune erreur, et rien d'ignoré.
ESSAI(pistes_de_plus_tout_ce_que_dit_l_app_se_prend) {
    Regie r;
    std::vector<msg::Erreur> erreurs;
    std::vector<msg::Ignore> ignores;
    r.noter_les(erreurs);
    r.noter_les(ignores);
    for (int passe = 0; passe < 2; passe++) {
        // D'abord dans un projet qui se construit, puis en jouant.
        if (passe == 0) r.dire(msg::ProjetDebut{});
        for (std::uint8_t t = reg::tranche::piste6; t <= reg::tranche::piste8; t++) {
            r.dire(msg::Effet{t, 0, reg::code_module::saturation});
            r.dire(msg::Effet{t, 3, reg::code_module::echo});
            r.dire(msg::EffetDeplacer{t, 3, 1});
            r.dire(msg::Fil{t, 0, reg::source::lfo1, 0, id::filtre1_coupure});
            r.dire(msg::LfoDessin{t, 0, {{0, 0, 0}, {0.5F, 1, 0}}});
            r.dire(msg::Reglages{t, {{0, id::fil_quantite, 40}, {0, id::filtre1_coupure, 900}, {0, id::motif_longueur, 32}, {3, id::pas_actif, 1}, {3, id::pas_note, 64},
                                     {0, id::saturation_gain, 6}, {2, id::macro_valeur, 50}, {0, id::tranche_muet, 1}, {0, id::tranche_solo, 0}, {0, id::piste_cote, 0},
                                     {0, id::tranche_volume, -6}, {0, id::suiveur_source, 5}}});
            r.dire(msg::Verrou{t, 3, 0, id::filtre1_coupure, 1200, 1});
            r.dire(msg::Verrou{t, 3, 0, id::filtre1_coupure, 0, 0});
        }
        for (std::uint16_t s = 0; s < 8; s++)
            for (const std::uint16_t i : {id::scene_piste6, id::scene_piste7, id::scene_piste8}) r.dire(msg::Reglage{MORCEAU, s, i, 0});
        if (passe == 0) r.dire(msg::ProjetFin{});
        r.rendre(4);
        for (std::uint8_t t = reg::tranche::piste6; t <= reg::tranche::piste8; t++) {
            r.dire(msg::MidiPiste{t});
            r.dire(msg::Note{t, 60, 100});
            r.dire(msg::Molette{t, reg::molette::modulation, 0.5F});
            r.dire(msg::Ecoute{t, 1});
        }
        r.dire(msg::Transport{1, 0});
        r.rendre(20);
        for (std::uint8_t t = reg::tranche::piste6; t <= reg::tranche::piste8; t++) r.dire(msg::Note{t, 60, 0});
        r.dire(msg::Transport{0, 0});
        r.rendre(4);
    }
    VERIFIER(erreurs.empty());
    VERIFIER(ignores.empty());
    for (const msg::Erreur& e : erreurs) echec(__FILE__, __LINE__, e.texte);
}

// Ce que l'app en apprend : les messages d'avant n'en portent que le total des voix, la suite dit le reste.
ESSAI(pistes_de_plus_ce_que_dit_le_moteur) {
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    app.envoyer(msg::ProjetDebut{});
    app.envoyer(msg::Reglage{9, 0, id::osc1_onde, 3});
    app.envoyer(msg::Effet{9, 2, reg::code_module::compresseur});
    app.envoyer(msg::Fil{9, 0, reg::source::lfo1, 0, id::filtre1_coupure});
    app.envoyer(msg::Reglages{9, {{0, id::fil_quantite, 5}, {0, id::lfo1_vitesse, 3}}});
    app.envoyer(msg::Reglage{10, 0, id::tranche_muet, 1});
    app.envoyer(msg::ProjetFin{});
    msg::JouentSuite j;
    VERIFIER(app.guetter(j));
    VERIFIER(j == (msg::JouentSuite{8, {1, 1, 0}}));
    app.envoyer(msg::Note{9, 69, 127});
    msg::BaissesSuite b;
    VERIFIER(app.guetter(b, [](const msg::BaissesSuite& x) { return x.premiere == 8 && x.tranches.size() == 3 && x.tranches[1].points.size() == 8 && x.tranches[1].points[2] > 1; }));
    VERIFIER(b.tranches[0].points[2] == 0 && b.tranches[1].points[0] == 0);
    app.envoyer(msg::Ecoute{9, 1});
    msg::Sondes o;
    VERIFIER(app.guetter(o, [](const msg::Sondes& x) { return x.etages.size() == 6 && x.etages[1].points.size() == 128; }) && o.tranche == 9);
    msg::Modulations m;
    VERIFIER(app.guetter(m, [](const msg::Modulations& x) { return x.phases[0] > 0; }) && m.tranche == 9);
    msg::SpectresSuite sp;
    const auto fort = [](const msg::Courbe& c) { return *std::max_element(c.points.begin(), c.points.end()) > -30; };
    VERIFIER(app.guetter(sp, [&](const msg::SpectresSuite& x) { return x.premiere == 8 && x.tranches.size() == 3 && fort(x.tranches[1]); }));
    VERIFIER(!fort(sp.tranches[0]) && !fort(sp.tranches[2]));
    msg::NiveauxSuite n;
    VERIFIER(app.guetter(n, [](const msg::NiveauxSuite& x) { return x.premiere == 8 && x.tranches.size() == 3 && x.tranches[1].crete_g > -30; }));
    VERIFIER(n.tranches[1].rms_g > -40 && n.tranches[1].rms_g <= n.tranches[1].crete_g && n.tranches[0].crete_g == -200 && n.tranches[2].rms_d == -200);
    // Relâchée : une voix de moins, puis le silence, dit une fois.
    app.envoyer(msg::Note{9, 69, 0});
    msg::VoixSuite v;
    VERIFIER(app.guetter(v, [](const msg::VoixSuite& x) { return x.premiere == 8 && x.pistes == std::vector<std::uint8_t>{0, 0, 0}; }));
    VERIFIER(app.guetter(n, [](const msg::NiveauxSuite& x) { return x.tranches[1].crete_g == -200; }));
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

ESSAI(pistes_de_plus_les_scenes_et_les_coupures) {
    Regie r;
    std::vector<msg::JouentSuite> dits;
    std::vector<msg::Jouent> d_avant;
    r.noter_les(dits);
    r.noter_les(d_avant);
    r.dire(msg::ProjetDebut{});
    for (std::uint8_t t = PISTE_DE_PLUS; t < TRANCHES; t++) r.dire(msg::Reglages{t, {{0, id::pas_actif, 1}, {4, id::pas_actif, 1}, {8, id::pas_actif, 1}, {12, id::pas_actif, 1}}});
    r.dire(msg::Reglage{MORCEAU, 0, id::morceau_nb_scenes, 2});
    r.dire(msg::Reglage{MORCEAU, 1, id::scene_piste7, 0});
    r.dire(msg::ProjetFin{});
    VERIFIER(!dits.empty() && dits.back() == (msg::JouentSuite{8, {1, 1, 1}}));
    const std::size_t avant = d_avant.size();
    // Une scène choisie à l'arrêt, puis lue : la septième piste ne joue pas, les deux autres si.
    r.dire(msg::Scene{1});
    r.rendre(12);
    VERIFIER(dits.back() == (msg::JouentSuite{8, {1, 0, 1}}));
    VERIFIER(d_avant.size() == avant);          // rien n'a changé pour les cinq premières
    r.dire(msg::Transport{1, 0});
    r.rendre(200);                              // deux secondes : seize pas
    int notes[3] = {};
    for (std::size_t i = 0; i < r.espion->nombre; i++)
        if (const Evenement& e = r.espion->vus[i].e; e.sorte == atelier::Sorte::NoteJouee) notes[e.tranche - 8]++;
    VERIFIER(notes[0] >= 4 && notes[1] == 0 && notes[2] >= 4);
    // Coupée, puis rétablie, en jouant : l'app l'apprend quand on l'entend.
    r.dire(msg::Reglage{10, 0, id::tranche_muet, 1});
    r.rendre(12);
    VERIFIER(dits.back() == (msg::JouentSuite{8, {1, 0, 0}}));
    r.dire(msg::Reglage{10, 0, id::tranche_muet, 0});
    r.dire(msg::Reglage{9, 0, id::tranche_muet, 0});
    r.rendre(12);
    VERIFIER(dits.back() == (msg::JouentSuite{8, {1, 1, 1}}));
}

ESSAI(pistes_de_plus_seule_elle_tait_la_console) {
    // La démo toute à la DS, et une piste de plus : écoutée seule, elle fait taire la console, qui ne la connaît pas.
    Regie r;
    r.dire(msg::ProjetDebut{});
    dire_le_projet(octets_de(DEMO), [&r](const auto& m) { r.dire(m); });
    r.dire(msg::Reglage{8, 0, id::melange_osc1, 30});
    r.dire(msg::ProjetFin{});
    r.dire(msg::Transport{1, 0});
    const auto niveau = [&r](int blocs) {
        const auto avant = static_cast<std::ptrdiff_t>(r.g.size());
        r.rendre(blocs);
        return banc::niveaux({r.g.begin() + avant, r.g.end()}).crete_db;
    };
    VERIFIER(niveau(100) > -30);
    r.dire(msg::Reglage{8, 0, id::tranche_solo, 1});
    r.rendre(12);
    VERIFIER(niveau(60) < -200);
    r.dire(msg::Note{8, 69, 127});
    VERIFIER(niveau(60) > -30);
    r.dire(msg::Note{8, 69, 0});
    // Une des cinq aussi : la console la joue, et elle seule.
    r.dire(msg::Reglage{0, 0, id::tranche_solo, 1});
    VERIFIER(niveau(200) > -40);
    r.dire(msg::Reglage{0, 0, id::tranche_solo, 0});
    r.dire(msg::Reglage{8, 0, id::tranche_solo, 0});
    VERIFIER(niveau(100) > -30);
    VERIFIER(r.decrochages() == 0);
}

ESSAI(pistes_de_plus_au_clavier_midi) {
    Regie r;
    r.dire(msg::MidiLire{});
    r.dire(msg::MidiPiste{9});
    r.dire(msg::Note{9, 40, 100});          // la carte s'ouvre
    r.rendre(2);
    std::vector<msg::NoteJouee> jouees;
    r.noter_les(jouees);
    const auto jouer = [&r](int note) {
        r.midi->jouer("clavier", Regie::tops(r.heure), {0x90, note, 90});
        r.rendre(4);
        r.midi->jouer("clavier", Regie::tops(r.heure), {0x80, note, 0});
        r.rendre(4);
    };
    jouer(60);
    r.dire(msg::MidiEntree{"clavier", 1, 10, 0});       // une piste fixe
    jouer(62);
    VERIFIER(jouees.size() == 4);
    if (jouees.size() == 4) VERIFIER(jouees[0].tranche == 9 && jouees[1].tranche == 9 && jouees[2].tranche == 10 && jouees[2].note == 62 && jouees[3].velocite == 0);
}

ESSAI(pistes_huit_s_exportent_une_par_fichier) {
    Dossier d;
    lien::ProjetDit p = banc::la_demo_poussee_a_huit();
    // Sans effets sur les pistes : le temps d'un essai. Les retours et leurs envois restent ; limiteur coupé, la somme des
    // fichiers est le morceau.
    for (const std::uint8_t t : LES_PISTES)
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) p.noter(msg::Effet{t, e, 0});
    p.noter(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    p.noter(msg::Reglage{2, 0, id::piste_cote, 0});         // l'arpège à la DS : les deux côtés
    rendre(p, d / "tout.wav", false);
    const outils::Rendus pistes = rendre(p, d / "pistes", true);
    VERIFIER(noms(pistes) == (std::vector<std::string>{"1 Accords.wav", "2 Basse.wav", "3 Arpège.wav", "4 Mélodie.wav", "5 Batterie.wav", "6 Écho.wav",
                                                      "7 Réverbe.wav", "9 Piste 6.wav", "10 Piste 7.wav", "11 Piste 8.wav"}));
    const banc::Son tout = lu(d / "tout.wav");
    banc::Son somme{banc::silence(tout.g.size()), banc::silence(tout.g.size()), 48000};
    for (const std::string& f : pistes.fichiers) {
        const banc::Son x = lu(f);
        VERIFIER(banc::niveaux(x.g).crete_db > -60);
        for (std::size_t i = 0; i < std::min(x.g.size(), somme.g.size()); i++) somme.g[i] += x.g[i];
    }
    VERIFIER(banc::nul_db(tout.g, somme.g) < -100);
    // Les coupures de la scène qui joue : la septième piste n'a plus de fichier.
    const auto sans = noms(rendre(p, d / "sans", true, sequence::TOUTES & ~(1u << cible_de_piste(9))));
    VERIFIER(sans.size() == 9 && std::find(sans.begin(), sans.end(), "10 Piste 7.wav") == sans.end());
}
