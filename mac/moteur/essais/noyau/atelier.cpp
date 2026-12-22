// TakoTakt Atelier : le moteur Atelier, avec les modules d'exemple de l'ossature. Les notes et leurs
// voix, la grille, les effets dans leurs emplacements, les faders, un projet changé, les deux côtés,
// et le même son en un fil ou en cinq. RealtimeSanitizer (make -C mac essais) y vérifie que rien
// n'attend dans le fil du son.
#include <algorithm>
#include <cmath>
#include <numbers>

#include "effets/exemple/gain.h"
#include "essai.h"
#include "mesures/banc.h"
#include "mesures/charge.h"

using namespace atelier;
using namespace atelier::banc;

namespace {

OptionsEtabli exemples(double frequence = 48000, int fils = 0) { return {frequence, fils, true, 1}; }

// Le dernier relevé du moteur.
Releve releve(Etabli& e) {
    Releve r, dernier;
    while (e.moteur().relever(r)) dernier = r;
    return dernier;
}

// Le plus grand saut que fait un sinus de cette note et de cette amplitude, en dB.
double saut_d_un_sinus(int note, double amplitude, double frequence) {
    return en_db(2 * std::numbers::pi * 440 * std::exp2((note - 69) / 12.0) * amplitude / frequence);
}

// Un gain d'exemple qui retarde de 100 trames, à la place de la Saturation.
std::unique_ptr<Effet> gain_en_retard() { return effets::gain_d_exemple(ports::effet(reg::id::saturation_sortie), 100); }

}  // namespace

ESSAI(atelier_une_note_juste_et_au_bon_niveau) {
    for (double f : {44100.0, 48000.0, 96000.0}) {
        Etabli e(exemples(f));
        e.note(0, 69, 127);
        const Son s = e.rendre(1.0);
        // Le sinus d'exemple : A3 à 440 Hz, à pleine échelle, pareil des deux côtés, et rien d'autre.
        const Signal tenu = s.depuis(0.3).g;
        VERIFIER_PROCHE(cents(hauteur_hz(tenu, f, 440), 440), 0, 0.01);
        VERIFIER_PROCHE(raie_db(tenu, f, 440), 0, 0.001);
        VERIFIER(nul_db(s.g, s.d) == SILENCE_DB);
        VERIFIER(repliement(tenu, f, 440).pire_db < -150);
        const Releve r = releve(e);
        VERIFIER(r.voix_total == 1 && r.voix[0] == 1 && !r.repos);
        VERIFIER_PROCHE(en_db(r.tranches[0].crete[0]), 0, 0.01);
        VERIFIER_PROCHE(en_db(r.tranches[GENERAL].crete[1]), 0, 0.01);
        // Relâchée : elle s'éteint en 100 ms (la relâche par défaut), et sa voix est rendue.
        e.relacher(0, 69);
        const Son fin = e.rendre(0.5);
        VERIFIER(instant_ms(fin.g, f, 0.02, true) < 110);
        VERIFIER(niveaux(fin.depuis(0.3).g).crete_db == SILENCE_DB);
        const Releve apres = releve(e);
        VERIFIER(apres.voix_total == 0 && apres.repos);
    }
}

ESSAI(atelier_une_note_tombe_a_l_echantillon) {
    // Le séquenceur fait jouer une note à la trame 10 d'un tour, ou à la trame 37 : le même son, 27 trames
    // plus tard, à l'échantillon, quel que soit le découpage en lots.
    struct Seq : Meneur {
        std::uint32_t quand = 0;
        int tours = 0;
        void tour(Contexte&, FileEvenements& file) noexcept [[clang::nonblocking]] override {
            if (tours++ != 3) return;
            Evenement e;
            e.quand = quand;
            e.sorte = Sorte::NoteJouee;
            e.tranche = 1;
            e.note = 84;
            e.valeur = 100;
            file.ajouter(e);
            // Un verrou au milieu de la note, rendu plus loin : la coupure du passe-bas d'exemple.
            e.sorte = Sorte::Reglage;
            e.quand = quand + 20;
            e.id = reg::id::filtre1_coupure;
            e.valeur = 500;
            file.ajouter(e);
        }
    };
    Son rendus[2];
    for (int k = 0; k < 2; k++) {
        Etabli e(exemples());
        Seq seq;
        seq.quand = k == 0 ? 10 : 37;
        e.rendre(0);
        e.moteur().mener(&seq);
        rendus[k] = e.rendre(0.1);
    }
    Signal tard(rendus[1].g.begin() + 27, rendus[1].g.end());
    VERIFIER(niveaux(rendus[0].g).crete_db > -20);
    VERIFIER(nul_db(Signal(rendus[0].g.begin(), rendus[0].g.end() - 27), tard) == SILENCE_DB);
    // Le verrou s'entend : le C5 (1 047 Hz) passe sous une coupure de 500 Hz.
    Etabli sans(exemples());
    sans.note(1, 84, 100);
    VERIFIER(niveaux(rendus[0].depuis(0.05).g).rms_db < niveaux(sans.rendre(0.1).depuis(0.05).g).rms_db - 6);
}

ESSAI(atelier_32_voix_et_une_de_plus) {
    Etabli e(exemples());
    for (int t = 0; t < 4; t++) e.regler(t, "melange.osc1", 3);
    for (int t = 0; t < 4; t++)
        for (int k = 0; k < 8; k++) e.note(t, 48 + 2 * k + t, 127);
    e.rendre(0.3);
    Releve r = releve(e);
    VERIFIER(r.voix_total == 32 && r.voix[0] == 8 && r.voix[3] == 8);
    // Une 33e : la plus ancienne lui laisse sa voix, sans clic (elle s'éteint en 2 ms).
    e.note(2, 72, 127);
    const Son s = e.rendre(0.3);
    r = releve(e);
    VERIFIER(r.voix_total == 32 && r.voix[0] == 7 && r.voix[2] == 9);
    double borne = 0;
    for (int t = 0; t < 4; t++)
        for (int k = 0; k < 8; k++) borne += std::pow(10.0, saut_d_un_sinus(48 + 2 * k + t, 0.03, 48000) / 20);
    VERIFIER(saut_db(s.g) < en_db(borne) + 1);
    // Tout relâcher : toutes rendues.
    for (int t = 0; t < 4; t++) {
        Evenement arret;
        arret.sorte = Sorte::Arret;
        arret.tranche = static_cast<std::uint8_t>(t);
        e.moteur().jouer(arret);
    }
    e.rendre(0.5);
    VERIFIER(releve(e).voix_total == 0);
}

ESSAI(atelier_mono_legato_et_glisse) {
    Etabli e(exemples());
    e.regler(0, "melange.jeu", 1);
    e.regler(0, "melange.glisse", 100);
    e.note(0, 57, 127);
    e.rendre(0.3);
    // Mono : la seconde note reprend la même voix, et la hauteur glisse en 100 ms.
    e.note(0, 69, 127);
    const Son glisse = e.rendre(0.05);
    const Son arrivee = e.rendre(0.4);
    VERIFIER(releve(e).voix_total == 1);
    VERIFIER_PROCHE(cents(hauteur_hz(arrivee.depuis(0.1).g, 48000, 440), 440), 0, 0.05);
    const double milieu = hauteur_hz(glisse.depuis(0.03).g, 48000, 300);
    VERIFIER(milieu > 240 && milieu < 420);
    // La dernière relâchée, la première encore tenue : la voix y revient.
    e.relacher(0, 69);
    const Son retour = e.rendre(0.5);
    VERIFIER(releve(e).voix_total == 1);
    VERIFIER_PROCHE(cents(hauteur_hz(retour.depuis(0.2).g, 48000, 220), 220), 0, 0.05);
    e.relacher(0, 57);
    e.rendre(0.3);
    VERIFIER(releve(e).voix_total == 0);
    // Legato : la note liée ne fait pas repartir l'enveloppe (le son ne retombe pas à zéro).
    e.neuf();
    e.regler(0, "melange.jeu", 2);
    e.regler(0, "env_ampli.attaque", 100);
    e.note(0, 57, 127);
    e.rendre(0.3);
    e.note(0, 64, 127);
    const Signal volume = enveloppe(e.rendre(0.1).g, 48000, 5);
    VERIFIER(*std::min_element(volume.begin(), volume.end()) > 0.9);
    VERIFIER(releve(e).voix_total == 1);
}

ESSAI(atelier_la_grille_mene_les_reglages_a_chaque_echantillon) {
    Etabli e(exemples());
    // Le passe-bas d'exemple fermé à 200 Hz sous un A4 (880 Hz) : presque rien ne passe.
    e.regler(0, "filtre1.coupure", 200);
    e.note(0, 81, 127);
    const double ferme = niveaux(e.rendre(0.3).depuis(0.1).g).rms_db;
    VERIFIER(ferme < -20);
    // Un fil de la macro 1 vers la coupure, à 100 % : la macro l'ouvre en grand.
    e.fil(0, 0, reg::source::macro1, "filtre1.coupure", 100);
    e.rendre(0.05);
    VERIFIER_PROCHE(niveaux(e.rendre(0.2).g).rms_db, ferme, 0.1);
    e.regler(0, "macro.valeur", 100, 0);
    const Son monte = e.rendre(0.3);
    VERIFIER(niveaux(monte.depuis(0.1).g).rms_db > -3.2);
    // Ni saut, ni cassure : la coupure, qui traverse sept octaves en dix millisecondes, ne laisse dans le
    // son qu'à peine plus de pente et de courbure qu'un sinus tenu.
    VERIFIER(saut_db(monte.g) < saut_d_un_sinus(81, 1, 48000) + 1.5);
    VERIFIER(cassure_db(monte.g) < 2 * saut_d_un_sinus(81, 1, 48000) + 3);
    // Le fil retiré : la coupure revient.
    e.moteur().poser_fil(0, 0, reg::source::aucune, 0, 0);
    e.rendre(0.05);
    VERIFIER_PROCHE(niveaux(e.rendre(0.2).g).rms_db, ferme, 0.1);
    // Une source de voix : la vélocité ferme le volume de la voix (−100 %), note par note.
    e.neuf();
    e.fil(1, 5, reg::source::velocite, "ampli.volume", -100);
    e.regler(1, "ampli.velocite", 0);
    e.note(1, 60, 127);
    VERIFIER(niveaux(e.rendre(0.2).g).crete_db < -100);
    e.note(1, 72, 64);
    VERIFIER_PROCHE(niveaux(e.rendre(0.2).depuis(0.1).g).crete_db, en_db(1 - 64 / 127.0), 0.05);
}

ESSAI(atelier_un_effet_dans_son_emplacement) {
    const GainALaPlaceDeLaSaturation gain;
    Etabli e(exemples());
    VERIFIER(e.effet(0, 0, "saturation"));
    e.regler(0, "saturation.sortie", -6, 0);
    e.note(0, 69, 127);
    VERIFIER_PROCHE(raie_db(e.rendre(0.5).depuis(0.2).g, 48000, 440), -6, 0.001);
    // Le mélange est fait par l'emplacement : à 50 %, la moitié du chemin entre l'entrée et le son traité.
    e.regler(0, "saturation.melange", 50, 0);
    VERIFIER_PROCHE(raie_db(e.rendre(0.5).depuis(0.2).g, 48000, 440), en_db(0.5 * (1 + std::pow(10.0, -6 / 20.0))), 0.001);
    // Coupé, puis remis : sans clic, et le son d'entrée passe tel quel.
    e.regler(0, "saturation.melange", 100, 0);
    e.rendre(0.1);
    e.regler(0, "emplacement.actif", 0, 0);
    const Son coupe = e.rendre(0.3);
    VERIFIER_PROCHE(raie_db(coupe.depuis(0.1).g, 48000, 440), 0, 0.001);
    VERIFIER(saut_db(coupe.g) < saut_d_un_sinus(69, 1, 48000) + 0.1);
    e.regler(0, "emplacement.actif", 1, 0);
    VERIFIER(saut_db(e.rendre(0.3).g) < saut_d_un_sinus(69, 1, 48000) + 0.1);
    // Retiré en jouant : sans clic non plus ; un autre posé à sa place repart de ses valeurs par défaut.
    VERIFIER(e.effet(0, 0, ""));
    const Son retire = e.rendre(0.3);
    VERIFIER(saut_db(retire.g) < saut_d_un_sinus(69, 1, 48000) + 0.1);
    VERIFIER_PROCHE(raie_db(retire.depuis(0.1).g, 48000, 440), 0, 0.001);
    VERIFIER(e.effet(0, 0, "saturation"));
    VERIFIER_PROCHE(raie_db(e.rendre(0.3).depuis(0.1).g, 48000, 440), 0, 0.001);
    // Un effet que personne ne fait : refusé, rien ne change.
    VERIFIER(e.moteur().poser_effet(0, 1, reg::code_module::reverbe) == Atelier::Suite::inconnu || fabrique::effet(reg::code_module::reverbe));
    VERIFIER(e.moteur().regler(0, 4, reg::id::echo_temps, 100) == Atelier::Suite::pas_pour_lui);
}

ESSAI(atelier_deux_effets_deplaces) {
    const GainALaPlaceDeLaSaturation gain;
    Etabli e(exemples());
    VERIFIER(e.effet(0, 0, "saturation") && e.effet(0, 3, "saturation"));
    e.regler(0, "saturation.sortie", -6, 0);
    e.regler(0, "saturation.sortie", -12, 3);
    e.note(0, 69, 127);
    VERIFIER_PROCHE(raie_db(e.rendre(0.4).depuis(0.2).g, 48000, 440), -18, 0.001);
    // Le premier va à la place 3 : l'autre glisse à la 2, chacun avec ses réglages. Sans clic.
    VERIFIER(e.moteur().deplacer_effet(0, 0, 3) == Atelier::Suite::fait);
    const Son s = e.rendre(0.4);
    VERIFIER(saut_db(s.g) < saut_d_un_sinus(69, 1, 48000) + 0.1);
    VERIFIER_PROCHE(raie_db(s.depuis(0.2).g, 48000, 440), -18, 0.001);
    VERIFIER(e.moteur().sorte(0, 2) == reg::code_module::saturation && e.moteur().sorte(0, 0) == 0);
    e.regler(0, "saturation.sortie", 0, 3);        // celui qui faisait −6
    VERIFIER_PROCHE(raie_db(e.rendre(0.4).depuis(0.2).g, 48000, 440), -12, 0.001);
}

ESSAI(atelier_le_retard_d_un_effet_est_compense_dans_son_emplacement) {
    // Le gain d'exemple, en retard de 100 trames. À 50 %, le son d'entrée est retardé d'autant : les deux
    // s'ajoutent en phase, sans peigne. La batterie complète des effets (mesurer_effet) le voit.
    const fabrique::FaitEffet avant = fabrique::remplacer_effet(reg::code_module::saturation, gain_en_retard);
    const MesuresEffet m = mesurer_effet("saturation", {{"saturation.sortie", -6}});
    fabrique::remplacer_effet(reg::code_module::saturation, avant);
    VERIFIER(m.retard_annonce == 100 && m.retard_mesure == 100);
    VERIFIER(m.nul_a_zero_db == SILENCE_DB && m.coupe_db == SILENCE_DB);
    VERIFIER(m.denormaux == 0);
    VERIFIER(m.clic_db < m.clic_reference_db + 20);
    VERIFIER(m.cout < 0.01);
    // Passer un son dans un effet, pour toute autre mesure : ici le gain seul, sans retard.
    const GainALaPlaceDeLaSaturation gain;
    Son entree{sinus(1000, 0.5, 48000, 9600), sinus(1000, 0.25, 48000, 9600), 48000};
    const Son sortie = passer_effet("saturation", {{"saturation.sortie", 6}}, entree);
    VERIFIER_PROCHE(raie_db(sortie.depuis(0.1).g, 48000, 1000), en_db(0.5) + 6, 0.001);
    VERIFIER_PROCHE(raie_db(sortie.depuis(0.1).d, 48000, 1000), en_db(0.25) + 6, 0.001);
}

ESSAI(atelier_les_faders_muet_et_ecoute_seule) {
    Etabli e(exemples());
    e.regler(0, "tranche.volume", -6);
    e.regler(0, "tranche.pano", 50);
    e.note(0, 69, 127);
    Son s = e.rendre(0.4).depuis(0.2);
    VERIFIER_PROCHE(raie_db(s.g, 48000, 440), -6 + en_db(0.5), 0.001);
    VERIFIER_PROCHE(raie_db(s.d, 48000, 440), -6, 0.001);
    // Le volume glisse, le muet descend en 5 ms : aucun clic.
    e.regler(0, "tranche.volume", 0);
    e.regler(0, "tranche.pano", 0);
    VERIFIER(saut_db(e.rendre(0.2).d) < saut_d_un_sinus(69, 1, 48000) + 0.1);
    e.regler(0, "tranche.muet", 1);
    s = e.rendre(0.2);
    VERIFIER(saut_db(s.g) < saut_d_un_sinus(69, 1, 48000) + 0.1 && niveaux(s.depuis(0.1).g).crete_db == SILENCE_DB);
    // Comme sur la DS : coupée et écoutée seule, elle s'entend ; les autres se taisent.
    e.note(1, 76, 127);
    e.regler(0, "tranche.solo", 1);
    s = e.rendre(0.4).depuis(0.2);
    VERIFIER_PROCHE(raie_db(s.g, 48000, 440), 0, 0.001);
    VERIFIER(raie_db(s.g, 48000, 659.255) < -150);
    e.regler(0, "tranche.solo", 0);
    s = e.rendre(0.4).depuis(0.2);
    VERIFIER(raie_db(s.g, 48000, 440) < -150);
    VERIFIER_PROCHE(raie_db(s.g, 48000, 659.255), 0, 0.001);
    // Les envois : la piste 1 part à 50 % vers le retour Écho, qui (sans effet) la rend au général.
    e.regler(1, "tranche.envoi_echo", 50);
    VERIFIER_PROCHE(raie_db(e.rendre(0.4).depuis(0.2).g, 48000, 659.255), en_db(1.5), 0.001);
    const Releve r = releve(e);
    VERIFIER_PROCHE(en_db(r.tranches[RETOUR_ECHO].crete[0]), en_db(0.5), 0.01);
    VERIFIER(r.tranches[RETOUR_REVERBE].crete[0] == 0);
}

ESSAI(atelier_un_projet_change_sans_bloquer_ni_cliquer) {
    Etabli e(exemples());
    e.note(0, 69, 127);
    e.rendre(0.2);
    // Un autre projet se construit à côté : rien ne change à ce qui joue.
    Atelier& m = e.moteur();
    m.projet_debut();
    m.regler(0, 0, reg::id::tranche_volume, -90);
    m.regler(1, 0, reg::id::melange_osc1, 50);
    const Son pendant = e.rendre(0.2);
    VERIFIER_PROCHE(raie_db(pendant.g, 48000, 440), 0, 0.001);
    // Il prend la place : le son d'avant s'éteint en 3 ms, sans clic, ses voix sont rendues.
    m.projet_fin();
    const Son bascule = e.rendre(0.2);
    VERIFIER(saut_db(bascule.g) < saut_d_un_sinus(69, 1, 48000) + 0.1);
    VERIFIER(instant_ms(bascule.g, 48000, 0.01, true) < 6);
    VERIFIER(releve(e).voix_total == 0);
    // Le nouveau projet joue avec ses réglages, partis des valeurs par défaut.
    e.note(0, 69, 127);
    e.note(1, 69, 127);
    VERIFIER_PROCHE(raie_db(e.rendre(0.4).depuis(0.2).g, 48000, 440), en_db(0.5), 0.001);
    // Ce que le fil du son a rendu est libéré ici (AddressSanitizer veille).
    m.ramasser();
    // Le tempo du projet arrive au contexte.
    m.regler(reg::tranche::morceau, 0, reg::id::morceau_tempo, 133.3);
    e.rendre(0.01);
    VERIFIER(m.contexte().tempo == 133.3);
    VERIFIER(m.regler(0, 0, 65000, 1) == Atelier::Suite::inconnu);
    VERIFIER(m.regler(4, 0, reg::id::filtre1_coupure, 100) == Atelier::Suite::hors_portee);
    VERIFIER(m.regler(0, 3, reg::id::pas_note, 60) == Atelier::Suite::pas_pour_lui);
    // Le dessin d'un LFO : gardé pour la piste, remplacé, retiré ; rien ne fuit.
    const Dessin::Point points[3] = {{0, 0, 0}, {0.5f, 1, 0}, {1, 0, 0}};
    VERIFIER(m.dessiner(1, 2, points, 3) == Atelier::Suite::fait && m.dessiner(1, 2, points, 2) == Atelier::Suite::fait);
    e.rendre(0.01);
    VERIFIER(m.dessiner(1, 2, nullptr, 0) == Atelier::Suite::fait && m.dessiner(1, 4, points, 3) == Atelier::Suite::hors_portee);
    e.rendre(0.01);
}

ESSAI(atelier_une_piste_passe_du_cote_ds_sans_clic) {
    Etabli e(exemples());
    e.note(2, 69, 127);
    e.rendre(0.2);
    VERIFIER(!e.moteur().cote_ds(2));
    // Le bouton DS / Atelier : la piste passe à la console. Ses notes sont relâchées, pas coupées.
    e.regler(2, "piste.cote", 0);
    const Son s = e.rendre(0.3);
    VERIFIER(e.moteur().cote_ds(2));
    VERIFIER(saut_db(s.g) < saut_d_un_sinus(69, 1, 48000) + 0.1);
    VERIFIER(instant_ms(s.g, 48000, 0.02, true) > 50 && niveaux(s.depuis(0.2).g).crete_db == SILENCE_DB);
    VERIFIER(releve(e).voix_total == 0);
    // Ce que le séquenceur lui fait jouer part alors vers la console, avec sa trame.
    struct Seq : Meneur {
        int tours = 0;
        void tour(Contexte&, FileEvenements& file) noexcept [[clang::nonblocking]] override {
            if (tours++ != 2) return;
            Evenement n;
            n.quand = 5;
            n.sorte = Sorte::NoteJouee;
            n.note = 60;
            n.valeur = 90;
            for (std::uint8_t t : {std::uint8_t{2}, std::uint8_t{3}}) {
                n.tranche = t;
                file.ajouter(n);
            }
        }
    } seq;
    const std::uint64_t debut = e.moteur().trames();
    e.moteur().mener(&seq);
    const Son apres = e.rendre(0.2);
    PourLaDS pour;
    VERIFIER(e.moteur().vers_la_ds().tirer(pour) && pour.evenement.tranche == 2 && pour.evenement.note == 60);
    VERIFIER(pour.trame == debut + 2 * TOUR + 5);
    VERIFIER(!e.moteur().vers_la_ds().tirer(pour));
    // La piste 3, restée du côté Atelier, la joue elle-même.
    const Releve r = releve(e);
    VERIFIER(niveaux(apres.g).crete_db > -4 && r.voix[3] == 1 && r.voix[2] == 0);
}

ESSAI(atelier_le_son_de_la_console_passe_par_le_general) {
    // La carte : ce qui entre (le son de la console DS) ressort mêlé aux pistes de l'Atelier. Rien ne
    // joue : il ressort tel quel, sans retard si les blocs sont des multiples de 64 trames.
    Atelier m(OptionsAtelier{48000, 0, 1});
    const Signal entree = bruit(0.5, 2 * 1920, 5);
    Signal tampon = entree;
    m.ajouter(tampon.data(), 1920);
    VERIFIER(nul_db(entree, tampon) < -300);
    // Le volume du général s'y applique.
    m.regler(GENERAL, 0, reg::id::tranche_volume, -6);
    Signal passe(2 * 48000, 0.25);
    m.ajouter(passe.data(), 48000);
    VERIFIER_PROCHE(passe[2 * 47999], 0.25 * std::pow(10.0, -6 / 20.0), 1e-12);
    // Un bloc qui ne tombe pas sur un tour : le même son, 64 trames plus tard, désormais.
    Atelier decale(OptionsAtelier{48000, 0, 1});
    Signal a = entree;
    std::size_t fait = 0;
    for (std::size_t n : {100u, 441u, 64u, 512u, 803u}) {
        decale.ajouter(a.data() + 2 * fait, n);
        fait += n;
    }
    Signal g_entree(1920), g_sortie(1920);
    for (std::size_t i = 0; i < 1920; i++) {
        g_entree[i] = entree[2 * i];
        g_sortie[i] = a[2 * i];
    }
    VERIFIER(retard_de(Signal(g_entree.begin(), g_entree.begin() + 1024), g_sortie, 200) == 64);
    VERIFIER(nul_db(Signal(g_entree.begin(), g_entree.end() - 64), Signal(g_sortie.begin() + 64, g_sortie.end())) < -300);
}

ESSAI(atelier_la_carte_change_de_frequence) {
    Etabli e(exemples(48000));
    e.regler(0, "tranche.volume", -6);
    e.note(0, 69, 127);
    e.rendre(0.1);
    // La carte passe à 96 kHz : tout est préparé à nouveau, les réglages restent.
    e.moteur().frequence(96000);
    VERIFIER(e.moteur().contexte().facteur == 4);
    e.note(0, 69, 127);
    Signal g(48000), d(48000);
    e.moteur().rendre(g.data(), d.data(), g.size());
    const Signal tenu(g.begin() + 24000, g.end());
    VERIFIER_PROCHE(cents(hauteur_hz(tenu, 96000, 440), 440), 0, 0.01);
    VERIFIER_PROCHE(raie_db(tenu, 96000, 440), -6, 0.001);
}

ESSAI(atelier_la_charge_rend_la_meme_empreinte_en_un_fil_et_en_un_fil_par_piste) {
    const GainALaPlaceDeLaSaturation gain;
    std::uint64_t empreintes[3];
    double crete = 0;
    int k = 0;
    for (int fils : {0, 4, 0}) {
        Etabli e(options_de_charge(48000, fils));
        poser_la_charge(e);
        const Son s = rendre_la_charge(e, 2);
        empreintes[k++] = empreinte(s);
        crete = niveaux(s.g).crete_db;
        const Releve r = releve(e);
        VERIFIER(r.voix_total == 32 && r.voix[PISTE_BATTERIE] > 0);
        VERIFIER(e.moteur().perdus() == 0);
    }
    // Du son, sans saturer ; et le même, au bit près, seul ou à cinq fils, d'une fois sur l'autre.
    VERIFIER(crete > -20 && crete < 0);
    VERIFIER(empreintes[0] == empreintes[1]);
    VERIFIER(empreintes[0] == empreintes[2]);
    // Une autre graine : la batterie et les voix d'exemple ne tirent rien au hasard, le son est le même.
    // (Les vrais modules, eux, en dépendront : même graine, même fichier.)
}
