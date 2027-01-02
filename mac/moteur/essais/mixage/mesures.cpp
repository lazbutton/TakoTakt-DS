// TakoTakt Atelier : ce que le moteur dit de plus à l'écran (S812), contre des valeurs connues. Le niveau à chaque étage d'un
// bras, la place de chaque enveloppe, le temps que prend chacun, l'intensité de ce qu'un export vient d'écrire ; et, quand
// personne ne regarde, rien.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <string>
#include <tuple>
#include <utility>
#include <variant>
#include <vector>

#include "effets/dynamique/crete.h"
#include "effets/exemple/gain.h"
#include "essai.h"
#include "lien/projet.h"
#include "mesures/banc.h"
#include "mixage/etages.h"
#include "mixage/intensite.h"
#include "mixage/spectre.h"
#include "moteur_lance.h"
#include "outils/lecture.h"
#include "outils/rendre.h"

using namespace atelier;
using namespace atelier::essais;
using lien::ProjetDit;

namespace {

namespace id = reg::id;
const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

// Un gain à la place de la Saturation, le temps d'un essai.
struct AvecUnGain {
    fabrique::FaitEffet avant = fabrique::remplacer_effet(reg::code_module::saturation, effets::gain_pour_saturation);
    ~AvecUnGain() { fabrique::remplacer_effet(reg::code_module::saturation, avant); }
};

// Un sinus tenu, à 50 % de volume ; −6 dB au deuxième emplacement, +3 au cinquième.
void un_bras(banc::Etabli& e) {
    e.regler(0, "osc1.onde", 3);
    e.regler(0, "ampli.volume", 50);
    e.regler(0, "ampli.velocite", 0);
    e.regler(0, "env_ampli.maintien", 100);
    VERIFIER(e.effet(0, 1, "saturation") && e.effet(0, 4, "saturation"));
    e.regler(0, "saturation.sortie", -6, 1);
    e.regler(0, "saturation.sortie", 3, 4);
}

// Les relevés en attente : le dernier, et leurs niveaux ajoutés.
struct Releves {
    Releve dernier;
    mixage::NiveauxDesEtages etages;
    mixage::Niveaux sortie;
    int combien = 0;
};
Releves relever(Atelier& a, int tranche) {
    Releves s;
    for (Releve r; a.relever(r);) {
        s.dernier = r;
        s.etages.suivre(r.etages);
        const mixage::Niveaux& n = r.tranches[static_cast<std::size_t>(tranche)];
        for (std::size_t c = 0; c < 2; c++) {
            s.sortie.crete[c] = std::max(s.sortie.crete[c], n.crete[c]);
            s.sortie.energie[c] += n.energie[c];
        }
        s.sortie.trames += n.trames;
        s.combien++;
    }
    return s;
}
double efficace(const mixage::Niveaux& n, int cote = 0) { return std::sqrt(n.energie[cote] / static_cast<double>(n.trames)); }

// Un fichier, relu et mesuré sans rien savoir de celui qui l'a écrit.
outils::FichierMesure mesurer_le_fichier(const std::string& chemin) {
    const Wav w = lire_wav(chemin);
    VERIFIER(w.bon);
    mixage::MesureK k;
    k.preparer(w.frequence);
    mixage::Intensite intensite;
    effets::dynamique::CreteEntre entre;
    outils::FichierMesure m{chemin, 0, 0};
    for (std::size_t i = 0; i < w.gauche.size() + effets::dynamique::CreteEntre::DEMI; i++) {
        const bool la = i < w.gauche.size();
        const double g = la ? w.gauche[i] : 0, d = la ? w.droite[i] : 0;
        mixage::DixiemeK dixieme;
        if (la && k.lire(&g, &d, 1, dixieme)) intensite.ajouter(dixieme);
        double cg = 0, cd = 0;
        entre.lire(g, d, true, cg, cd);
        m.vraie_crete = std::max({m.vraie_crete, cg, cd});
    }
    m.intensite = intensite.morceau();
    return m;
}

ProjetDit la_demo() {
    ProjetDit d = ProjetDit::depuis_ds(octets_de(DEMO));
    for (std::uint8_t t = 0; t < PISTES_DE_LA_DS; t++) d.noter(msg::Reglage{t, 0, id::piste_cote, 1});
    return d;
}

}  // namespace

ESSAI(mesures_le_niveau_apres_chaque_etage) {
    const AvecUnGain gain;
    banc::Etabli e({48000, 0, false, 1});
    un_bras(e);
    e.moteur().mesurer(0, false);
    e.note(0, 69, 127);
    e.rendre(0.3);
    relever(e.moteur(), 0);
    e.rendre(0.5);
    const Releves r = relever(e.moteur(), 0);
    VERIFIER(r.combien > 20 && r.dernier.mesuree == 0);
    const mixage::NiveauxDesEtages& n = r.etages;
    for (int c = 0; c < 2; c++) {
        VERIFIER_PROCHE(n.melange.crete[c], 1, 0.01);
        VERIFIER_PROCHE(efficace(n.melange, c), std::sqrt(0.5), 0.005);
        VERIFIER_PROCHE(efficace(n.entree, c) / efficace(n.filtres, c), 0.5, 1e-3);
        // Un emplacement vide : ce qui y entre. Les deux autres, leur gain.
        VERIFIER(n.effets[0].crete[c] == n.entree.crete[c] && n.effets[0].energie[c] == n.entree.energie[c]);
        VERIFIER_PROCHE(banc::en_db(efficace(n.effets[1], c) / efficace(n.entree, c)), -6, 1e-3);
        VERIFIER(n.effets[2].energie[c] == n.effets[1].energie[c] && n.effets[3].energie[c] == n.effets[1].energie[c]);
        VERIFIER_PROCHE(banc::en_db(efficace(n.effets[4], c) / efficace(n.entree, c)), -3, 1e-3);
        VERIFIER(n.effets[7].crete[c] == n.effets[4].crete[c]);
        // Le fader à 0 dB : ce qui sort de la tranche.
        VERIFIER_PROCHE(efficace(n.effets[7], c), efficace(r.sortie, c), 1e-9);
        VERIFIER_PROCHE(n.effets[7].crete[c], r.sortie.crete[c], 1e-9);
    }
    // Deux notes : les voix se mesurent ensemble, leurs énergies s'ajoutent.
    e.note(0, 76, 127);
    e.rendre(0.3);
    relever(e.moteur(), 0);
    e.rendre(0.5);
    const Releves deux = relever(e.moteur(), 0);
    VERIFIER_PROCHE(efficace(deux.etages.melange), 1, 0.01);
    VERIFIER_PROCHE(efficace(deux.etages.entree) / efficace(deux.etages.filtres), 0.5, 1e-3);
    // Plus personne : plus rien.
    e.moteur().mesurer(-1, false);
    e.rendre(0.1);
    relever(e.moteur(), 0);
    e.rendre(0.1);
    const Releves rien = relever(e.moteur(), 0);
    VERIFIER(rien.combien > 0 && rien.dernier.mesuree == -1 && rien.etages.entree.trames == 0);
}

ESSAI(mesures_le_niveau_d_un_kit_et_d_un_retour) {
    // Ni l'un ni l'autre n'a de voix à nous : ce qui entre dans leurs effets, et la suite.
    banc::Etabli e({48000, 0, false, 1});
    e.regler(PISTE_BATTERIE, "tranche.envoi_echo", 100);
    for (const int t : {PISTE_BATTERIE, RETOUR_ECHO}) {
        e.moteur().mesurer(t, false);
        e.rendre(0.1);
        relever(e.moteur(), t);
        e.frapper(0, 127);
        e.rendre(0.3);
        const Releves r = relever(e.moteur(), t);
        VERIFIER(r.dernier.mesuree == t && r.etages.melange.crete[0] == 0 && r.etages.filtres.crete[0] == 0);
        VERIFIER(r.etages.entree.crete[0] > 0.01 && r.etages.effets[7].crete[0] > 0.01);
        // Celles d'une batterie et d'un retour n'ont pas d'enveloppe à dire.
        for (const OuEnveloppe& o : r.dernier.enveloppes.toutes) VERIFIER(o.segment == 0 && o.niveau == 0);
    }
}

ESSAI(mesures_ne_changent_rien_au_son) {
    // Le même jeu, mesuré ou non, dans un fil ou dans quatre : le même son, au bit près. Un unisson de voix entières, dont la
    // somme se refait pour la mesure, et des effets qu'on déplace.
    for (const int fils : {0, 3}) {
        std::uint64_t empreintes[2] = {};
        for (int k = 0; k < 2; k++) {
            banc::Etabli e({48000, fils, false, 1});
            e.regler(0, "melange.unisson", 1);
            e.regler(0, "osc1.unisson", 5);
            e.regler(0, "filtre1.coupure", 900);
            e.fil(0, 0, reg::source::env_mod, "filtre1.coupure", 30);
            VERIFIER(e.effet(0, 0, "saturation") && e.effet(0, 3, "chorus") && e.effet(1, 0, "distorsion"));
            if (k == 1) e.moteur().mesurer(0, true);
            banc::Son s;
            for (int n = 0; n < 6; n++) {
                e.note(n % 2, 50 + 3 * n, 110);
                if (n == 3) e.moteur().deplacer_effet(0, 0, 3);
                const banc::Son x = e.rendre(0.11);
                s.g.insert(s.g.end(), x.g.begin(), x.g.end());
                s.d.insert(s.d.end(), x.d.begin(), x.d.end());
            }
            s.frequence = 48000;
            VERIFIER(banc::niveaux(s.g).crete_db > -40);
            empreintes[k] = banc::empreinte(s);
            const Releves r = relever(e.moteur(), 0);
            VERIFIER((r.etages.melange.crete[0] > 0) == (k == 1));
        }
        VERIFIER(empreintes[0] == empreintes[1]);
    }
}

ESSAI(mesures_ou_en_est_chaque_enveloppe) {
    // Des droites : la place et la valeur se calculent de tête.
    banc::Etabli e({48000, 0, false, 1});
    const std::pair<const char*, double> reglages[] = {{"delai", 50}, {"attaque", 100}, {"palier", 40}, {"declin", 200}, {"maintien", 60}, {"relache", 150}, {"courbe", 100}, {"courbe_attaque", 0}};
    for (const auto& [nom, v] : reglages) e.regler(0, std::string("env_ampli.") + nom, v);
    e.regler(0, "env_filtre.delai", 1000);
    e.moteur().mesurer(0, false);
    e.rendre(0.05);
    for (const OuEnveloppe& o : relever(e.moteur(), 0).dernier.enveloppes.toutes) VERIFIER(o.segment == 0 && o.place == 0 && o.niveau == 0);

    // Ce qu'elle doit être, tant de millisecondes après la note.
    const auto voulue = [](double ms) -> OuEnveloppe {
        if (ms < 50) return {1, ms / 50, 0};
        if (ms < 150) return {2, (ms - 50) / 100, (ms - 50) / 100};
        if (ms < 190) return {3, (ms - 150) / 40, 1};
        if (ms < 390) return {4, (ms - 190) / 200, 1 - 0.4 * (ms - 190) / 200};
        return {5, 0, 0.6};
    };
    std::vector<int> segments;
    const auto suivre = [&](double secondes, std::uint64_t depart, const auto& attendue) {
        for (const std::uint64_t fin = e.moteur().trames() + static_cast<std::uint64_t>(secondes * 48000); e.moteur().trames() < fin;) {
            e.rendre(TOUR / 48000.0);
            for (Releve r; e.moteur().relever(r);) {
                const OuEnveloppe &o = r.enveloppes.toutes[0], v = attendue(static_cast<double>(r.trame - depart) / 48);
                VERIFIER(o.segment == v.segment);
                VERIFIER_PROCHE(o.place, v.place, 0.002);
                VERIFIER_PROCHE(o.niveau, v.niveau, 0.002);
                // Celle du filtre attend encore ; celle de la modulation, qu'aucun fil ne mène, est au repos.
                VERIFIER(r.enveloppes.toutes[1].segment == (v.segment > 0 ? 1 : 0) && r.enveloppes.toutes[2].segment == 0);
                if (segments.empty() || segments.back() != o.segment) segments.push_back(o.segment);
            }
        }
    };
    std::uint64_t depart = e.moteur().trames();
    e.note(0, 60, 127);
    suivre(0.45, depart, voulue);
    depart = e.moteur().trames();
    e.regler(0, "env_filtre.relache", 1000);
    e.relacher(0, 60);
    for (Releve r; e.moteur().relever(r);) {}
    std::vector<int> fin;
    for (int k = 0; k < 40; k++) {
        e.rendre(0.005);
        for (Releve r; e.moteur().relever(r);) {
            const double ms = static_cast<double>(r.trame - depart) / 48;
            const OuEnveloppe& o = r.enveloppes.toutes[0];
            fin.push_back(o.segment);
            if (o.segment != 6) continue;
            VERIFIER_PROCHE(o.place, ms / 150, 0.002);
            VERIFIER_PROCHE(o.niveau, 0.6 * (1 - ms / 150), 0.002);
        }
    }
    VERIFIER(segments == (std::vector<int>{1, 2, 3, 4, 5}));
    VERIFIER(!fin.empty() && fin.front() == 6 && fin.back() == 0);
    // Un fil s'en sert : la troisième tourne.
    e.fil(0, 0, reg::source::env_mod, "filtre1.coupure", 10);
    e.note(0, 60, 127);
    e.rendre(0.05);
    VERIFIER(relever(e.moteur(), 0).dernier.enveloppes.toutes[2].segment > 0);
}

ESSAI(mesures_le_temps_que_prend_chaque_bras) {
    for (const int fils : {0, 3}) {
        banc::Etabli e({48000, fils, false, 1});
        for (int n = 0; n < 6; n++) e.note(0, 48 + 4 * n, 100);
        e.rendre(0.1);
        for (int t = 0; t < TRANCHES; t++) VERIFIER(e.moteur().tops_de(t) == 0);
        e.moteur().mesurer(-1, true);
        e.rendre(1);
        // Six voix contre un bras qui ne joue rien.
        VERIFIER(e.moteur().tops_de(0) > 3 * e.moteur().tops_de(1));
        for (int t = 0; t < TRANCHES; t++) VERIFIER(e.moteur().tops_de(t) > 0);
        e.moteur().mesurer(-1, false);
        const std::uint64_t avant = e.moteur().tops_de(0);
        e.rendre(0.1);
        VERIFIER(e.moteur().tops_de(0) == avant);
    }
}

ESSAI(mesures_arrivent_a_l_app) {
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    app.envoyer(msg::ProjetDebut{});
    app.envoyer(msg::Reglages{0, {{0, id::osc1_onde, 3}, {0, id::ampli_volume, 50}, {0, id::ampli_velocite, 0}, {0, id::env_ampli_maintien, 100}, {0, id::env_ampli_attaque, 0}, {0, id::env_ampli_relache, 30}}});
    app.envoyer(msg::ProjetFin{});
    app.envoyer(msg::EcouteMesures{0, 1});
    app.envoyer(msg::Note{0, 69, 127});
    msg::NiveauxEtages n;
    VERIFIER(app.guetter(n, [](const msg::NiveauxEtages& x) { return x.etapes.size() == 4 && x.etapes[3].rms_g > -9.04F; }));
    VERIFIER(n.tranche == 0 && n.effets.size() == EMPLACEMENTS && n.etapes[0] == (msg::Niveau{-200, -200, -200, -200}));
    VERIFIER_PROCHE(n.etapes[1].crete_g, 0, 0.1);
    VERIFIER_PROCHE(n.etapes[3].crete_g, -6.02, 0.1);
    VERIFIER_PROCHE(n.effets[7].rms_d, -9.03, 0.1);
    msg::Enveloppes v;
    VERIFIER(app.guetter(v, [](const msg::Enveloppes& x) { return x.segments.size() == 3 && x.segments[0] == 5; }));
    VERIFIER(v.tranche == 0 && v.niveaux[0] == 1 && v.places[0] == 0 && v.segments[2] == 0);
    msg::ChargeBras c;
    VERIFIER(app.guetter(c, [](const msg::ChargeBras& x) { return x.parts.size() == TRANCHES && x.parts[0] > 0; }));
    VERIFIER(c.parts[0] > c.parts[1]);
    // La note s'éteint : les deux le disent, puis se taisent.
    app.envoyer(msg::Note{0, 69, 0});
    VERIFIER(app.guetter(v, [](const msg::Enveloppes& x) { return x.segments == (std::vector<std::uint8_t>{0, 0, 0}); }));
    VERIFIER(app.guetter(n, [](const msg::NiveauxEtages& x) { return x.effets[7].crete_g == -200; }));
    app.envoyer(msg::EcouteMesures{255, 0});
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

ESSAI(mesures_l_intensite_est_celle_du_fichier) {
    Dossier d;
    // Son général poussé de 12 dB, sans limiteur : il dépasse la pleine échelle, et un fichier de 16 ou 24 bits l'écrête.
    ProjetDit fort = la_demo();
    fort.noter(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    fort.noter(msg::Reglage{GENERAL, 0, id::tranche_volume, 12});
    int k = 0;
    for (const auto& [projet, format, pistes] : {std::tuple{la_demo(), outils::FormatWav::entier24, false}, std::tuple{la_demo(), outils::FormatWav::entier16, true},
                                                 std::tuple{fort, outils::FormatWav::entier24, false}, std::tuple{fort, outils::FormatWav::flottant32, false}}) {
        outils::Rendu quoi;
        quoi.format = format;
        quoi.mesures = 2;
        quoi.pistes = pistes;
        outils::Rendus faits;
        std::string pourquoi;
        VERIFIER(outils::rendre_projet(projet.en_trames(), d / std::to_string(k++), quoi, faits, pourquoi));
        VERIFIER(faits.fichiers_mesures.size() == faits.fichiers.size() && faits.fichiers.size() >= (pistes ? 5u : 1u));
        for (std::size_t f = 0; f < faits.fichiers_mesures.size(); f++) {
            const outils::FichierMesure &dite = faits.fichiers_mesures[f], lue = mesurer_le_fichier(faits.fichiers[f]);
            VERIFIER(dite.chemin == faits.fichiers[f]);
            VERIFIER_PROCHE(dite.intensite, lue.intensite, 0.1);
            VERIFIER_PROCHE(banc::en_db(dite.vraie_crete), banc::en_db(lue.vraie_crete), 0.1);
            VERIFIER(lue.intensite > -70);
        }
    }
}

ESSAI(mesures_la_ligne_d_un_export_se_relit) {
    outils::FichierMesure f;
    VERIFIER(outils::lire_la_mesure(outils::ligne_de_mesure({"/un dossier/9 Track 6.wav", -14.5, 0.875}), f));
    VERIFIER(f.chemin == "/un dossier/9 Track 6.wav" && f.intensite == -14.5 && f.vraie_crete == 0.875);
    for (const char* x : {"", "avance 0.25", "mesure", "mesure -14", "mesure -14 0.5", "ecrit /tmp/x.wav"}) VERIFIER(!outils::lire_la_mesure(x, f));
}

ESSAI(mesures_d_un_export_arrivent_avant_sa_fin) {
    Dossier d;
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    app.envoyer(msg::ProjetDebut{});
    app.envoyer(msg::Reglages{0, {{0, id::osc1_onde, 3}, {0, id::pas_actif, 1}, {0, id::pas_note, 69}, {0, id::pas_duree, 16}}});
    app.envoyer(msg::ProjetFin{});
    app.envoyer(msg::Exporter{d / "un.wav", 0, 0, 48000, 2});
    // Un seul fichier, puis les bras séparés, un par fichier.
    for (const bool pistes : {false, true}) {
        if (pistes) app.envoyer(msg::Exporter{d / "bras", 1, 0, 48000, 2});
        std::vector<msg::ExportMesure> mesures;
        msg::ExportFini fini;
        for (msg::Message m; app.recevoir(m) == 1;) {
            if (const auto* x = std::get_if<msg::ExportMesure>(&m)) mesures.push_back(*x);
            if (const auto* x = std::get_if<msg::ExportFini>(&m)) {
                fini = *x;
                break;
            }
        }
        VERIFIER(fini.ok == 1 && mesures.size() == 1);
        for (const msg::ExportMesure& m : mesures) {
            VERIFIER(m.chemin == (pistes ? fini.chemin + "/1 Chords.wav" : fini.chemin));
            const outils::FichierMesure lue = mesurer_le_fichier(m.chemin);
            VERIFIER_PROCHE(m.intensite, lue.intensite, 0.1);
            VERIFIER_PROCHE(m.crete, banc::en_db(lue.vraie_crete), 0.1);
        }
    }
    // Un export qui échoue n'a rien à mesurer.
    app.envoyer(msg::Exporter{"/nulle/part/x.wav", 0, 0, 48000, 1});
    for (msg::Message m; app.recevoir(m) == 1;) {
        VERIFIER(!std::holds_alternative<msg::ExportMesure>(m));
        if (const auto* x = std::get_if<msg::ExportFini>(&m)) {
            VERIFIER(x->ok == 0);
            break;
        }
    }
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

ESSAI(mesures_l_onde_d_un_son_pousse_n_a_pas_de_plateau) {
    std::vector<float> s;
    for (int i = 0; i < 8192; i++) s.push_back(static_cast<float>(1.8 * std::sin(6.283185307179586 * 220 * i / 48000)));
    double longueur = 0;
    const double debut = mixage::place_de_l_onde(s, 48000, 220, longueur);
    const std::vector<float> o = mixage::onde(s, debut, longueur, 128);
    VERIFIER_PROCHE(*std::max_element(o.begin(), o.end()), 1.8, 0.01);
    VERIFIER_PROCHE(*std::min_element(o.begin(), o.end()), -1.8, 0.01);
}
