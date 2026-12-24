// TakoTakt Atelier : un kit sur une autre piste que la batterie (S116), par les messages de l'app : ce qui s'en prend, ce
// que le moteur en dit, les claviers, l'écoute seule d'un fût, l'export et l'écoute d'un .sds.
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <string>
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
using Fait = atelier::Sorte;
constexpr std::uint8_t BATTERIE = reg::tranche::batterie;
const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

double crete(const Regie& r, std::size_t depuis) { return banc::niveaux({r.g.begin() + static_cast<std::ptrdiff_t>(depuis), r.g.end()}).crete_db; }
double en_rendant(Regie& r, int blocs) {
    const std::size_t avant = r.g.size();
    r.rendre(blocs);
    return crete(r, avant);
}

std::size_t frappes(const Regie& r, int tranche, int fut, std::size_t depuis = 0) {
    std::size_t n = 0;
    for (std::size_t i = depuis; i < r.espion->nombre; i++) {
        const Evenement& e = r.espion->vus[i].e;
        n += e.sorte == Fait::Frappe && e.tranche == tranche && e.rang == fut ? 1 : 0;
    }
    return n;
}

// Quatre frappes de ce fût, sur seize pas.
msg::Reglages motif(std::uint8_t t, int fut) {
    msg::Reglages m{t, {}};
    for (int k = 0; k < 16; k += 4) m.valeurs.push_back({static_cast<std::uint16_t>(fut * 64 + k), id::frappe_actif, 1});
    return m;
}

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

}  // namespace

ESSAI(kits_tout_ce_que_dit_l_app_se_prend) {
    Regie r;
    std::vector<msg::Erreur> erreurs;
    std::vector<msg::Ignore> ignores;
    r.noter_les(erreurs);
    r.noter_les(ignores);
    for (int passe = 0; passe < 2; passe++) {
        if (passe == 0) r.dire(msg::ProjetDebut{});
        for (const std::uint8_t t : LES_PISTES) {
            if (t != BATTERIE) {
                // Dans n'importe quel ordre : une adresse ne dépend pas de ce qu'est la piste.
                r.dire(msg::VerrouFrappe{t, 3 * 64 + 5, 3, id::fut_corps_accord, 200, 1});
                r.dire(msg::Verrou{t, 5, 0, id::filtre1_coupure, 900, 1});
                r.dire(msg::Reglage{t, 0, id::piste_sorte, 1});
            }
            r.dire(msg::Effet{t, 0, reg::code_module::saturation});
            r.dire(msg::Fil{t, 0, reg::source::velocite, 2, id::fut_corps_accord});
            r.dire(msg::Reglages{t, {{0, id::fil_quantite, 40}, {2, id::fut_modele, 4}, {2, id::fut_corps_accord, 90}, {7, id::fut_couleur_echo, 30}, {0, id::motif_longueur, 32},
                                     {511, id::frappe_actif, 1}, {130, id::frappe_velocite, 64}, {1, id::fut_jeu_muet, 1}, {1, id::fut_jeu_solo, 0}, {2, id::macro_valeur, 50}, {0, id::suiveur_source, 5}}});
            r.dire(msg::VerrouFrappe{t, 511, 7, id::fut_bruit_coupure, 2000, 1});
            r.dire(msg::VerrouFrappe{t, 511, 0, id::saturation_gain, 6, 1});
            r.dire(msg::VerrouFrappe{t, 511, 0, id::saturation_gain, 0, 0});
            r.dire(msg::FrappePiste{t, 2, 100});
        }
        if (passe == 0) r.dire(msg::ProjetFin{});
        r.rendre(4);
        r.dire(msg::Transport{1, 0});
        r.rendre(20);
        r.dire(msg::Transport{0, 0});
        r.rendre(4);
    }
    VERIFIER(ignores.empty());
    for (const msg::Erreur& e : erreurs) echec(__FILE__, __LINE__, e.texte);
    // Ce qui n'a pas de sens se dit : la frappe d'un pas qui n'existe pas, le réglage d'un instrument sous une frappe, celui
    // d'un fût sous un pas, un pas au-delà du dernier.
    for (const msg::VerrouFrappe& v : {msg::VerrouFrappe{8, 512, 0, id::fut_corps_accord, 90, 1}, msg::VerrouFrappe{8, 0, 0, id::filtre1_coupure, 90, 1}, msg::VerrouFrappe{5, 0, 0, id::saturation_gain, 3, 1}})
        r.dire(v);
    r.dire(msg::Verrou{8, 0, 0, id::fut_corps_accord, 90, 1});
    r.dire(msg::Verrou{8, 64, 0, id::filtre1_coupure, 900, 1});
    VERIFIER(erreurs.size() == 5 && std::all_of(erreurs.begin(), erreurs.end(), [](const msg::Erreur& e) { return e.code == msg::erreur::adresse; }));
    // Un pad sur une piste qui n'est pas un kit : rien, pas même une erreur.
    r.dire(msg::Reglage{8, 0, id::piste_sorte, 0});
    r.rendre(200);
    VERIFIER(en_rendant(r, 100) < -100);
    r.dire(msg::FrappePiste{8, 0, 127});
    r.dire(msg::FrappePiste{6, 0, 127});
    VERIFIER(en_rendant(r, 20) < -100 && erreurs.size() == 5 && ignores.empty());
}

// La crête de ses fûts, tant qu'il sonne, puis une fois au silence. Ceux de la batterie restent dans « niveaux ».
ESSAI(kits_ce_que_dit_le_moteur) {
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    app.envoyer(msg::ProjetDebut{});
    app.envoyer(msg::Reglage{9, 0, id::piste_sorte, 1});
    app.envoyer(msg::ProjetFin{});
    app.envoyer(msg::FrappePiste{9, 5, 127});
    msg::NoteJouee j;
    VERIFIER(app.guetter(j));
    msg::NiveauxFuts n;
    VERIFIER(app.guetter(n, [](const msg::NiveauxFuts& x) { return x.futs.size() == 8 && x.futs[5] > -20; }));
    VERIFIER(n.tranche == 9 && n.futs[0] == -200 && n.futs[7] == -200);
    msg::VoixSuite v;
    VERIFIER(app.guetter(v, [](const msg::VoixSuite& x) { return x.pistes == std::vector<std::uint8_t>{0, 0, 0}; }));
    VERIFIER(app.guetter(n, [](const msg::NiveauxFuts& x) { return x.tranche == 9 && std::all_of(x.futs.begin(), x.futs.end(), [](float f) { return f == -200; }); }));
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

// Un clavier y frappe des fûts, comme sur la batterie ; la note que tenait l'instrument d'avant finit sans rien laisser.
ESSAI(kits_au_clavier_midi) {
    Regie r;
    std::vector<msg::NoteJouee> jouees;
    r.dire(msg::MidiLire{});
    r.dire(msg::MidiPiste{0});
    r.dire(msg::Note{0, 40, 100});          // la carte s'ouvre
    r.dire(msg::Note{0, 40, 0});
    r.rendre(2);
    r.noter_les(jouees);
    const auto touche = [&r](int note, bool pressee, int canal = 0, const char* qui = "clavier") {
        r.midi->jouer(qui, Regie::tops(r.heure), {(pressee ? 0x90 : 0x80) | canal, note, pressee ? 90 : 0});
        r.rendre(4);
    };
    touche(60, true);                       // une note de l'instrument, tenue
    r.dire(msg::Reglage{0, 0, id::piste_sorte, 1});
    r.rendre(20);
    touche(60, false);
    std::size_t ici = r.espion->nombre;
    touche(62, true);                       // le Ré au-dessus de C3 : la deuxième touche blanche, la caisse
    touche(62, false);
    touche(42, true);                       // la note General MIDI du charley
    VERIFIER(frappes(r, 0, 1, ici) == 1 && frappes(r, 0, 2, ici) == 1 && frappes(r, BATTERIE, 1, ici) == 0);
    VERIFIER(jouees.size() == 4 && jouees[0].note == 60 && jouees[2].tranche == 0 && jouees[2].note == 1 && jouees[3].note == 2);
    // Un fût coupé s'y tait, comme ses pas ; et le canal 10 d'une session parle toujours de la batterie.
    r.dire(msg::Reglage{0, 1, id::fut_jeu_muet, 1});
    ici = r.espion->nombre;
    touche(62, true);
    VERIFIER(frappes(r, 0, 1, ici) == 0);
    touche(38, true, 9, "ds");
    VERIFIER(frappes(r, BATTERIE, 1, ici) == 1);
    // Une session qui joue la piste de son canal : le premier est à présent un kit.
    touche(36, true, 0, "ds");
    VERIFIER(frappes(r, 0, 0, ici) == 1);
    // Redevenue un instrument, elle reprend des notes. Un autre projet : ce sont ses pistes.
    r.dire(msg::Reglage{0, 0, id::piste_sorte, 0});
    ici = r.espion->nombre;
    touche(62, true);
    VERIFIER(r.espion->nombre > ici && r.espion->vus[ici].e.sorte == Fait::NoteJouee);
    touche(62, false);
    r.dire(msg::Reglage{0, 0, id::piste_sorte, 1});
    r.dire(msg::ProjetDebut{});
    r.dire(msg::ProjetFin{});
    r.rendre(4);
    ici = r.espion->nombre;
    touche(62, true);
    VERIFIER(r.espion->nombre > ici && r.espion->vus[ici].e.sorte == Fait::NoteJouee);
}

// Un fût écouté seul : le mixage tait les autres pistes, la batterie et la console comprises. S'il n'y a plus de kit, elles
// reviennent.
ESSAI(kits_un_fut_ecoute_seul) {
    Regie r;
    r.dire(msg::ProjetDebut{});
    dire_le_projet(octets_de(DEMO), [&r](const auto& m) { r.dire(m); });       // toute à la DS
    r.dire(msg::Reglage{9, 0, id::piste_sorte, 1});
    r.dire(motif(9, 0));
    r.dire(motif(9, 1));
    r.dire(msg::ProjetFin{});
    r.dire(msg::Note{1, 45, 0});
    r.dire(msg::Transport{1, 0});
    VERIFIER(en_rendant(r, 100) > -30);
    r.dire(msg::Reglage{9, 1, id::fut_jeu_solo, 1});
    r.rendre(60);
    const std::size_t ici = r.espion->nombre;
    r.rendre(200);
    VERIFIER(frappes(r, 9, 1, ici) >= 3 && frappes(r, 9, 0, ici) == 0);
    VERIFIER(!r.moteur->atelier().entend_la_console());
    r.dire(msg::Reglage{9, 0, id::piste_sorte, 0});
    r.rendre(60);
    VERIFIER(r.moteur->atelier().entend_la_console() && en_rendant(r, 100) > -30);
    // Redevenu un kit, son fût est toujours isolé ; rendu, tout s'entend.
    r.dire(msg::Reglage{9, 0, id::piste_sorte, 1});
    r.rendre(20);
    VERIFIER(!r.moteur->atelier().entend_la_console());
    r.dire(msg::Reglage{9, 1, id::fut_jeu_solo, 0});
    r.rendre(20);
    VERIFIER(r.moteur->atelier().entend_la_console());
    VERIFIER(r.decrochages() == 0);
}

// Une piste de la DS qui devient un kit quitte la console ; et l'écoute d'un .sds rend à celle-ci ses cinq pistes.
ESSAI(kits_et_la_console) {
    Regie r;
    const std::vector<std::uint8_t> demo = octets_de(DEMO);
    r.dire(msg::ProjetDebut{});
    dire_le_projet(demo, [&r](const auto& m) { r.dire(m); });
    r.dire(msg::Reglage{0, 0, id::piste_sorte, 1});     // les accords, du côté DS dans ce projet
    r.dire(motif(0, 0));
    r.dire(msg::ProjetFin{});
    VERIFIER(!r.moteur->atelier().cote_ds(0) && r.moteur->atelier().cote_ds(1));
    r.dire(msg::Transport{1, 0});
    r.rendre(200);
    VERIFIER(frappes(r, 0, 0) >= 4);
    for (std::size_t i = 0; i < r.espion->nombre; i++) VERIFIER(!(r.espion->vus[i].e.sorte == Fait::NoteJouee && r.espion->vus[i].e.tranche == 0));
    r.dire(msg::Transport{0, 0});
    r.dire(msg::DsProjet{{demo}});
    r.rendre(4);
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) VERIFIER(r.moteur->atelier().cote_ds(t));
    r.dire(msg::Transport{1, 0});
    VERIFIER(en_rendant(r, 100) > -30 && r.decrochages() == 0);
}

ESSAI(kits_s_exportent_une_piste_par_fichier) {
    Dossier d;
    lien::ProjetDit p = banc::la_demo_poussee_a_huit(2);
    for (const std::uint8_t t : LES_PISTES)
        for (std::uint8_t e = 0; e < EMPLACEMENTS; e++) p.noter(msg::Effet{t, e, 0});
    p.noter(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    // Un verrou sur une de ses frappes, un autre sur le pas de même rang de l'instrument qu'elle pourrait être.
    p.noter(msg::VerrouFrappe{8, 0, 0, id::fut_corps_accord, 400, 1});
    p.noter(msg::Verrou{8, 0, 0, id::filtre1_coupure, 400, 1});
    rendre(p, d / "tout.wav", false);
    const outils::Rendus pistes = rendre(p, d / "pistes", true);
    std::vector<std::string> noms;
    for (const std::string& f : pistes.fichiers) noms.push_back(f.substr(f.rfind('/') + 1));
    VERIFIER(noms.size() == 10 && std::find(noms.begin(), noms.end(), "5 Batterie.wav") != noms.end() && std::find(noms.begin(), noms.end(), "9 Piste 6.wav") != noms.end());
    const banc::Son tout = lu(d / "tout.wav");
    banc::Son somme{banc::silence(tout.g.size()), banc::silence(tout.g.size()), 48000};
    for (const std::string& f : pistes.fichiers) {
        const banc::Son x = lu(f);
        VERIFIER(banc::niveaux(x.g).crete_db > -60);
        for (std::size_t i = 0; i < std::min(x.g.size(), somme.g.size()); i++) somme.g[i] += x.g[i];
    }
    VERIFIER(banc::nul_db(tout.g, somme.g) < -100);
    // Relu puis redit, le même projet ; et le même fichier.
    rendre(p, d / "encore.wav", false);
    VERIFIER(banc::nul_db(tout.g, lu(d / "encore.wav").g) == banc::SILENCE_DB);
    // Son verrou s'entend : sans lui, le premier kick n'est pas le même.
    lien::ProjetDit sans = p;
    sans.noter(msg::VerrouFrappe{8, 0, 0, id::fut_corps_accord, 0, 0});
    rendre(sans, d / "sans", true);
    VERIFIER(banc::nul_db(lu(d / "pistes/9 Piste 6.wav").g, lu(d / "sans/9 Piste 6.wav").g) > -60);
    VERIFIER(banc::nul_db(lu(d / "pistes/5 Batterie.wav").g, lu(d / "sans/5 Batterie.wav").g) == banc::SILENCE_DB);
    // Coupé par la scène qui joue, il n'a plus de fichier.
    VERIFIER(rendre(p, d / "coupe", true, sequence::TOUTES & ~(1u << cible_de_piste(8))).fichiers.size() == 9);
}
