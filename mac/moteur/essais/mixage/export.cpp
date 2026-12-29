// TakoTakt Atelier : l'export. Ce qu'on a changé dans l'Atelier est dans le fichier ; deux exports font le même ;
// la somme des pistes séparées est le morceau ; et le calcul y est plus fin qu'en jouant.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <string>
#include <string_view>
#include <type_traits>
#include <utility>
#include <variant>
#include <vector>

#include "effets/dynamique/outils_dynamique.h"
#include "essai.h"
#include "lien/projet.h"
#include "lien/projet_par_messages.h"
#include "mesures/banc.h"
#include "moteur_lance.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
using lien::ProjetDit;

namespace {

namespace id = reg::id;
using LeMoteur = ::atelier::Atelier;      // les essais du séquenceur ont le leur
const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

// La démo, telle que l'app l'ouvre, puis ce qu'on y change.
ProjetDit la_demo(double cote) {
    ProjetDit d = ProjetDit::depuis_ds(octets_de(DEMO));
    for (std::uint8_t t = 0; t < 5; t++) d.noter(msg::Reglage{t, 0, id::piste_cote, cote});
    return d;
}

banc::Son lu(const std::string& chemin) {
    Wav w = lire_wav(chemin);
    VERIFIER(w.bon);
    return {w.gauche, w.droite, static_cast<double>(w.frequence)};
}

outils::Rendus rendre(const ProjetDit& p, const std::string& vers, outils::Rendu quoi) {
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(p.en_trames(), vers, quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
    return faits;
}

outils::Rendu flottant(int mesures, bool pistes = false) {
    outils::Rendu r;
    r.format = outils::FormatWav::flottant32;
    r.mesures = mesures;
    r.pistes = pistes;
    return r;
}

// La somme de tous les fichiers d'un dossier.
banc::Son somme_de(const outils::Rendus& r, std::size_t n) {
    banc::Son s{banc::silence(n), banc::silence(n), 48000};
    for (const std::string& f : r.fichiers) {
        const banc::Son x = lu(f);
        for (std::size_t i = 0; i < std::min(n, x.g.size()); i++) {
            s.g[i] += x.g[i];
            s.d[i] += x.d[i];
        }
    }
    return s;
}

// Un projet qui se sert de tout : les deux côtés, des effets qui retardent, un retour, des envois, des verrous.
ProjetDit un_projet_plein() {
    ProjetDit d = la_demo(1);
    d.noter(msg::Reglage{2, 0, id::piste_cote, 0});         // l'arpège reste à la DS
    d.noter(msg::Effet{0, 0, reg::code_module::saturation});
    d.noter(msg::Reglage{0, 0, id::saturation_gain, 12});
    d.noter(msg::Effet{1, 2, reg::code_module::limiteur});
    d.noter(msg::Effet{RETOUR_ECHO, 0, reg::code_module::fx_filtre});
    d.noter(msg::Reglage{0, 0, id::tranche_envoi_echo, 60});
    d.noter(msg::Reglage{reg::tranche::batterie, 1, id::fut_couleur_echo, 50});
    d.noter(msg::Reglage{1, 0, id::tranche_pano, -30});
    d.noter(msg::Fil{0, 0, reg::source::lfo1, 0, id::filtre1_coupure});
    d.noter(msg::Reglage{0, 0, id::fil_quantite, 20});
    d.noter(msg::Verrou{1, 0, 0, id::filtre1_coupure, 700, 1});
    d.noter(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    return d;
}

}  // namespace

ESSAI(export_la_somme_des_pistes_est_le_morceau) {
    // Limiteur coupé : la somme des fichiers est le morceau, sous −100 dB. Du côté DS aussi, où le cœur ne sort
    // que le mélange.
    Dossier d;
    ProjetDit ds = la_demo(0);
    ds.noter(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    int k = 0;
    for (const ProjetDit& p : {ds, un_projet_plein()}) {
        const std::string n = std::to_string(k++);
        rendre(p, d / (n + ".wav"), flottant(2));
        const banc::Son tout = lu(d / (n + ".wav"));
        const outils::Rendus pistes = rendre(p, d / ("pistes" + n), flottant(2, true));
        VERIFIER(pistes.fichiers.size() == 6);
        const banc::Son somme = somme_de(pistes, tout.g.size());
        VERIFIER(banc::niveaux(tout.g).crete_db > -20);
        VERIFIER(banc::nul_db(tout.g, somme.g) < -100 && banc::nul_db(tout.d, somme.d) < -100);
    }
}

ESSAI(export_deux_fois_le_meme_fichier) {
    Dossier d;
    const ProjetDit p = un_projet_plein();
    outils::Rendu quoi;
    quoi.mesures = 1;
    rendre(p, d / "a.wav", quoi);
    rendre(p, d / "b.wav", quoi);
    const std::vector<std::uint8_t> a = octets_de(d / "a.wav");
    VERIFIER(a.size() > 100000 && a == octets_de(d / "b.wav"));
    quoi.frequence = 96000;
    quoi.format = outils::FormatWav::flottant32;
    rendre(p, d / "c.wav", quoi);
    const Wav w = lire_wav(d / "c.wav");
    VERIFIER(w.bon && w.frequence == 96000 && w.bits == 32);
    // Les mêmes notes, au même instant, à une autre fréquence : le même niveau. (Contre un fichier flottant : ce
    // projet dépasse 0 dB, son limiteur coupé, et le 24 bits l'écrête.)
    quoi.frequence = 48000;
    rendre(p, d / "d.wav", quoi);
    VERIFIER_PROCHE(banc::niveaux(w.gauche).rms_db, banc::niveaux(lire_wav(d / "d.wav").gauche).rms_db, 0.1);
}

ESSAI(moteur_exporte_un_pas_change_dans_l_atelier) {
    // Par les messages, comme l'app : la démo ouverte, un pas ajouté à la mélodie sur chaque côté, un effet, puis
    // l'export pendant que ça joue. Le fichier a changé là où le pas joue, et nulle part avant.
    Dossier d;
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    for (double cote : {0.0, 1.0}) {
        app.envoyer(msg::ProjetDebut{});
        dire_le_projet(octets_de(DEMO), [&app](const auto& m) { app.envoyer(m); });
        for (std::uint8_t t = 0; t < 5; t++) app.envoyer(msg::Reglage{t, 0, id::piste_cote, cote});
        for (std::uint16_t i = 0; i < 64; i++) app.envoyer(msg::Reglage{3, i, id::pas_actif, 0});
        app.envoyer(msg::ProjetFin{});
        app.envoyer(msg::Transport{1, 0});
        msg::ExportFini f;
        app.envoyer(msg::Exporter{d / "avant.wav", 0, 1, 48000, 1});
        VERIFIER(app.guetter(f) && f.ok == 1);
        // Le pas 9 : 124 BPM, 0,121 s par pas.
        app.envoyer(msg::Reglages{3, {{8, id::pas_actif, 1}, {8, id::pas_note, 84}, {8, id::pas_velocite, 127}, {8, id::pas_duree, 4}, {0, id::tranche_muet, 0}}});
        app.envoyer(msg::Exporter{d / "apres.wav", 0, 1, 48000, 1});
        VERIFIER(app.guetter(f) && f.ok == 1);
        const banc::Son avant = lu(d / "avant.wav"), apres = lu(d / "apres.wav");
        const auto pas = static_cast<std::size_t>(8 * 15 * 48000 / 124.0);
        std::size_t premier = 0;
        while (premier < std::min(avant.g.size(), apres.g.size()) && avant.g[premier] == apres.g[premier] && avant.d[premier] == apres.d[premier]) premier++;
        // À l'instant du pas, moins ce que les filtres annoncent d'une attaque et le bloc de la DS.
        VERIFIER(premier + 300 > pas && premier < pas + 600);
        VERIFIER(banc::nul_db(avant.g, apres.g) > -60);
        // Une coupure envoyée juste avant l'export y est déjà.
        app.envoyer(msg::Reglage{3, 0, id::tranche_muet, 1});
        app.envoyer(msg::Exporter{d / "coupee.wav", 0, 1, 48000, 1});
        VERIFIER(app.guetter(f) && f.ok == 1);
        const banc::Son coupee = lu(d / "coupee.wav");
        VERIFIER(banc::nul_db(avant.g, coupee.g) == banc::SILENCE_DB);
    }
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

ESSAI(export_le_projet_se_redit_tel_quel) {
    // Des messages au hasard, effets déplacés, fils et verrous retirés compris : un moteur qui les a reçus et un
    // autre qui n'a eu que leur redite jouent le même son, au bit près. Et la redite d'une redite est la même.
    for (std::uint32_t graine = 1; graine <= 6; graine++) {
        Suite s(graine);
        std::vector<msg::Message> messages;
        const std::uint8_t sortes[] = {0, reg::code_module::saturation, reg::code_module::compresseur, reg::code_module::egaliseur, reg::code_module::pli};
        for (int k = 0; k < 120; k++) {
            const auto t = static_cast<std::uint8_t>(s.entre(0, 1));
            const auto e = static_cast<std::uint8_t>(s.entre(0, 7));
            switch (s.entre(0, 7)) {
                case 0: messages.push_back(msg::Effet{t, e, sortes[s.entre(0, 4)]}); break;
                case 1: messages.push_back(msg::EffetDeplacer{t, e, static_cast<std::uint8_t>(s.entre(0, 7))}); break;
                case 2: messages.push_back(msg::Reglage{t, e, id::saturation_gain, static_cast<double>(s.entre(0, 24))}); break;
                case 3: messages.push_back(msg::Reglage{t, e, id::compresseur_seuil, static_cast<double>(-s.entre(0, 50))}); break;
                case 4: messages.push_back(msg::Reglages{t, {{0, id::filtre1_coupure, 200.0 * s.entre(1, 40)}, {0, id::tranche_volume, -1.0 * s.entre(0, 12)}}}); break;
                case 5:
                    messages.push_back(msg::Fil{t, e, static_cast<std::uint8_t>(s.une_sur(3) ? static_cast<int>(reg::source::aucune) : reg::source::lfo1), 0, id::filtre1_coupure});
                    messages.push_back(msg::Reglage{t, e, id::fil_quantite, static_cast<double>(s.entre(-50, 50))});
                    break;
                case 6: messages.push_back(msg::Reglage{t, e, id::emplacement_actif, static_cast<double>(s.entre(0, 1))}); break;
                default: messages.push_back(msg::Reglage{t, 0, id::lfo1_vitesse, static_cast<double>(s.entre(1, 9))}); break;
            }
        }
        // Une adresse fausse, un réglage inconnu : oubliés.
        messages.push_back(msg::Reglage{200, 0, id::filtre1_coupure, 1});
        messages.push_back(msg::Reglage{0, 0, 65000, 1});
        ProjetDit dit, redit;
        for (const msg::Message& m : messages) dit.noter(m);
        const std::vector<std::uint8_t> trames = dit.en_trames();
        msg::Decoupeur decoupeur;
        decoupeur.ajouter(trames);
        std::vector<std::uint8_t> directes, corps;
        while (decoupeur.suivante(corps)) {
            msg::Message m;
            std::uint16_t code = 0;
            VERIFIER(msg::decoder(corps, m, code) == msg::Lu::ok);
            redit.noter(m);
        }
        VERIFIER(redit.en_trames() == trames);
        msg::coder(msg::ProjetDebut{}, directes);
        for (const msg::Message& m : messages) 
            std::visit([&directes]<typename M>(const M& x) {
                if constexpr (!std::is_same_v<M, std::monostate>) msg::coder(x, directes);
            }, m);
        msg::coder(msg::ProjetFin{}, directes);
        banc::Son sons[2];
        for (int k = 0; k < 2; k++) {
            LeMoteur a(OptionsAtelier{48000, 0, 1});
            lien::ProjetLu projet;
            VERIFIER(lien::relire(k == 0 ? directes : trames, a, projet));
            a.a_l_arret();
            // Le premier a posé et retiré des effets en chemin : leurs fondus passent avant la première note.
            sons[k].g.resize(9600);
            sons[k].d.resize(9600);
            a.rendre(sons[k].g.data(), sons[k].d.data(), 9600);
            for (std::uint8_t t : {std::uint8_t{0}, std::uint8_t{1}}) {
                Evenement e;
                e.sorte = Fait::NoteJouee;
                e.tranche = t;
                e.note = static_cast<std::uint8_t>(57 + t);
                e.valeur = 100;
                a.jouer(e);
            }
            a.rendre(sons[k].g.data(), sons[k].d.data(), 9600);
        }
        VERIFIER(banc::niveaux(sons[0].g).crete_db > -60);
        VERIFIER(banc::nul_db(sons[0].g, sons[1].g) == banc::SILENCE_DB);
    }
}

ESSAI(export_un_echo_sans_fin_finit) {
    // Un écho au plus fort, qui durerait une minute : trente secondes après la dernière mesure, un fondu l'arrête.
    std::vector<std::uint8_t> sds = octets_a_changer(DEMO);
    sds[32 + 8] = 16;       // echo_temps
    sds[32 + 9] = 127;      // echo_retour
    sds[32] = 60;           // tempo
    Dossier d;
    const outils::Rendus r = rendre(ProjetDit::depuis_ds(sds), d / "x.wav", flottant(1));
    VERIFIER_PROCHE(r.secondes, 4 + outils::QUEUE_MAX_S, 0.01);
    const banc::Son s = lu(d / "x.wav");
    const double avant = banc::niveaux(s.depuis(31, 1).g).crete_db, fin = banc::niveaux(s.depuis(r.secondes - 0.001).g).crete_db;
    VERIFIER(avant > -60 && fin < avant - 40);
}

ESSAI(chaine_un_effet_remplace_avant_d_avoir_joue) {
    // Deux effets posés coup sur coup au même endroit, un compresseur derrière : il compresse comme si le premier
    // n'était jamais venu.
    banc::Signal sons[2];
    for (int k = 0; k < 2; k++) {
        LeMoteur a(OptionsAtelier{48000, 0, 1});
        a.poser_effet(0, 5, reg::code_module::compresseur);
        for (int fois = 0; fois <= k; fois++) a.poser_effet(0, 4, reg::code_module::egaliseur);
        banc::Signal g(9600), d(9600);
        a.rendre(g.data(), d.data(), 9600);
        Evenement e;
        e.sorte = Fait::NoteJouee;
        e.note = 57;
        e.valeur = 127;
        a.jouer(e);
        a.rendre(g.data(), d.data(), 9600);
        sons[k] = g;
    }
    VERIFIER(banc::niveaux(sons[0]).crete_db > -20);
    VERIFIER(banc::nul_db(sons[0], sons[1]) == banc::SILENCE_DB);
}

ESSAI(export_le_tour_est_celui_de_la_ds) {
    // Le même nombre de mesures que la console, pour la démo et des projets au hasard.
    for (std::uint32_t g = 0; g <= 60; g++) {
        const projet_t p = g == 0 ? projet_de(octets_de(DEMO)) : projet_au_hasard(g);
        const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
        ds::ConsoleDS c;
        VERIFIER(c.charger({o, sizeof p}));
        auto m = std::make_unique<sequence::Morceau>();
        sequence::remplir_depuis_ds(p, *m);
        // Une piste que la DS envoie seulement en MIDI n'y compte pas ; l'Atelier la joue.
        bool sonnent = (p.batterie.sortie & SORTIE_SYNTHE) != 0;
        for (const piste_t& t : p.pistes) sonnent = sonnent && (t.sortie & SORTIE_SYNTHE) != 0;
        if (sonnent) VERIFIER(outils::tour_du_morceau(*m, sequence::TOUTES & ~static_cast<std::uint32_t>(m->muets)) == c.tour());
    }
}

ESSAI(export_la_dispersion_est_un_souffle_constant) {
    // Un sinus d'un dernier chiffre et demi : arrondi, il ferait des marches ; dispersé, il reste un sinus, dans un
    // souffle de −144,5 dB. Et le silence reste le silence.
    Dossier d;
    std::string pourquoi;
    const double lsb = 1.0 / 8388608;
    banc::Signal s = banc::sinus(997, 1.5 * lsb, 48000, 96000);
    s.resize(96480, 0.0);
    double pire[2];
    for (int k = 0; k < 2; k++) {
        outils::EcritureWav w;
        VERIFIER(w.ouvrir(d / "x.wav", 48000, outils::FormatWav::entier24, pourquoi, k == 1));
        VERIFIER(w.ecrire(s.data(), s.data(), s.size()) && w.terminer(pourquoi));
        const Wav r = lire_wav(d / "x.wav");
        VERIFIER(std::all_of(r.gauche.end() - 480, r.gauche.end(), [](double x) { return x == 0; }));
        pire[k] = banc::distorsion_db(banc::Signal(r.gauche.begin(), r.gauche.begin() + 65536), 48000, 997);
        if (k == 0) continue;
        double e = 0;
        for (std::size_t i = 0; i < 96000; i++) e += (r.gauche[i] - s[i]) * (r.gauche[i] - s[i]);
        VERIFIER_PROCHE(10 * std::log10(e / 96000), 20 * std::log10(lsb * std::sqrt(0.25)), 0.1);
    }
    VERIFIER(pire[1] < pire[0] - 10);
}

namespace {

// Une scie saturée, tenue, par l'export (hors ligne) ou en jouant : la plus forte raie étrangère.
double repliement(bool hors_ligne, std::uint16_t gain, double db) {
    LeMoteur a(OptionsAtelier{48000, 0, 1, false, hors_ligne});
    ProjetDit d;
    d.noter(msg::Effet{0, 0, static_cast<std::uint8_t>(gain >> 8)});
    d.noter(msg::Reglage{0, 0, gain, db});
    d.noter(msg::Reglage{0, 0, id::filtre1_actif, 0});
    d.noter(msg::Reglage{0, 0, id::tranche_volume, -12});
    lien::ProjetLu projet;
    VERIFIER(lien::relire(d.en_trames(), a, projet));
    a.a_l_arret();
    Evenement e;
    e.sorte = Fait::NoteJouee;
    e.note = 84;
    e.valeur = 127;
    a.jouer(e);
    banc::Signal g(48000 * 2), dr(g.size());
    a.rendre(g.data(), dr.data(), g.size());
    return banc::repliement(banc::Signal(g.begin() + 24000, g.end()), 48000, 440 * std::exp2(15 / 12.0)).pire_db;
}

}  // namespace

ESSAI(export_ce_qui_sature_y_est_plus_fin) {
    // Au réglage de départ (quatre fois en jouant) : l'export, à seize, replie bien moins.
    const double jeu = repliement(false, id::saturation_gain, 18), fichier = repliement(true, id::saturation_gain, 18);
    VERIFIER(fichier < -120 && fichier < jeu - 5);
}

ESSAI(export_les_voix_y_sonnent_pareil) {
    // Le calcul est deux fois plus fin, le son est le même : chaque harmonique d'une voix à 0,02 dB près. Le bruit,
    // lui, n'est pas le même tirage : à 0,2 dB près en tout.
    for (double bruit : {0.0, 20.0}) {
        banc::Signal sons[2];
        for (int k = 0; k < 2; k++) {
            LeMoteur a(OptionsAtelier{48000, 0, 1, false, k == 1});
            VERIFIER(a.contexte().facteur == (k == 0 ? 8 : 16));
            a.regler(0, 0, id::filtre1_coupure, 2500);
            a.regler(0, 0, id::filtre1_reso, 40);
            a.regler(0, 0, id::melange_bruit, bruit);
            Evenement e;
            e.sorte = Fait::NoteJouee;
            e.note = 48;
            e.valeur = 100;
            a.jouer(e);
            banc::Signal g(96000), d(g.size());
            a.rendre(g.data(), d.data(), g.size());
            sons[k].assign(g.begin() + 24000, g.end());
        }
        VERIFIER_PROCHE(banc::niveaux(sons[0]).rms_db, banc::niveaux(sons[1]).rms_db, 0.2);
        for (int h : {1, 2, 5, 12, 40})
            if (bruit == 0) VERIFIER_PROCHE(banc::raie_db(sons[0], 48000, 130.8128 * h), banc::raie_db(sons[1], 48000, 130.8128 * h), 0.02);
    }
}

BANC(export_mesures) {
    Dossier d;
    for (const char* e : {"saturation.gain", "distorsion.gain", "pli.gain"}) {
        const std::uint16_t code = reg::trouver(std::string_view(e))->code;
        std::printf("    %-16s +18 dB, C5 : %.0f dB en jouant, %.0f à l'export\n", e, repliement(false, code, 18), repliement(true, code, 18));
    }
    int k = 0;
    ProjetDit ds = la_demo(0);
    ds.noter(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    for (const auto& [nom, p] : {std::pair{"la démo, côté DS", ds}, std::pair{"un projet plein", un_projet_plein()}}) {
        const std::string n = std::to_string(k++);
        outils::Rendus r;
        const double calcul = banc::calcul_s([&] { r = rendre(p, d / (n + ".wav"), flottant(4)); });
        const banc::Son tout = lu(d / (n + ".wav"));
        const banc::Son somme = somme_de(rendre(p, d / ("p" + n), flottant(4, true)), tout.g.size());
        std::printf("    %s : %.1f s de son en %.1f s de calcul ; %.1f LUFS ; la somme des pistes à %.0f dB du morceau\n", nom, r.secondes, calcul, r.intensite,
                    banc::nul_db(tout.g, somme.g));
    }
}

ECOUTE(export_la_demo) {
    std::string pourquoi;
    outils::Rendus faits;
    for (double cote : {0.0, 1.0})
        VERIFIER(outils::rendre_projet(la_demo(cote).en_trames(), dossier_ecoute() + (cote > 0 ? "/demo-atelier.wav" : "/demo-export.wav"), {}, faits, pourquoi));
}
