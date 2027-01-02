// TakoTakt Atelier : le déroulé par les messages de l'app. Ce que le moteur en joue est ce que joue le séquenceur seul ;
// ce qu'il en exporte est, octet pour octet, ce qu'il en joue ; et il dit où il en est.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <string>
#include <type_traits>
#include <vector>

#include "lien/projet_par_messages.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "moteur_lance.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "sequence/maquettes.h"
#include "sequence/outils_sequence.h"

using namespace atelier;
using namespace atelier::essais;
using lien::ProjetDit;

namespace {

namespace id = reg::id;
constexpr std::uint8_t MORCEAU = 255;

// Le morceau des maquettes. « cote » : 1, l'Atelier ; 0, la console DS. « court » : ses quatre premières scènes, d'une
// mesure chacune, en quatre secondes, avec ce qui se fait entendre au-delà d'une frontière (des notes tenues, un
// verrou, du swing, du hasard).
constexpr std::size_t COURT = 4 * 48000;
template <typename F>
void projet(double cote, bool court, F dire) {
    for (std::uint8_t t = 0; t < 5; t++) dire(msg::Reglage{t, 0, id::piste_cote, cote});
    dire_les_maquettes([&dire](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { dire(msg::Reglage{t, rang, i, v}); });
    if (!court) return;
    dire(msg::Reglage{MORCEAU, 0, id::morceau_tempo, 240});
    dire(msg::Reglage{MORCEAU, 0, id::morceau_nb_scenes, 4});
    dire(msg::Reglage{MORCEAU, 0, id::morceau_swing, 58});
    for (std::uint16_t s = 0; s < 4; s++) dire(msg::Reglage{MORCEAU, s, id::scene_cycle, 1});
    dire(msg::Reglage{3, 0, id::motif_humain, 30});
    for (std::uint16_t k = 0; k < 64; k += 16) dire(msg::Reglage{1, static_cast<std::uint16_t>(k + 14), id::pas_duree, 7});
    dire(msg::Verrou{1, 14, 0, id::filtre1_coupure, 300, 1});
    dire(msg::Reglage{2, 0, id::pas_chance, 50});
}

// Des effets qui durent, sur une piste, un retour et le général.
template <typename F>
void poser_des_effets(F dire) {
    dire(msg::Effet{0, 0, reg::code_module::chorus});
    dire(msg::Effet{1, 1, reg::code_module::saturation});
    dire(msg::Reglage{1, 1, id::saturation_gain, 9});
    // L'export prend la plus haute qualité ; la lecture, celle du projet.
    dire(msg::Reglage{1, 1, id::saturation_qualite, reg::trouver(id::saturation_qualite)->max});
    dire(msg::Effet{RETOUR_ECHO, 0, reg::code_module::echo});
    dire(msg::Reglage{RETOUR_ECHO, 0, id::echo_retour, 20});
    dire(msg::Reglage{3, 0, id::tranche_envoi_echo, 50});
    dire(msg::Fil{2, 0, reg::source::lfo1, 0, id::filtre1_coupure});
    dire(msg::Reglage{2, 0, id::fil_quantite, 25});
}

ProjetDit dit(double cote, bool court) {
    ProjetDit p;
    projet(cote, court, [&p](const auto& m) { p.noter(m); });
    return p;
}

outils::Rendu du_deroule(outils::FormatWav format = outils::FormatWav::flottant32, bool pistes = false) {
    outils::Rendu r;
    r.format = format;
    r.deroule = true;
    r.pistes = pistes;
    return r;
}
outils::Rendus rendre(const ProjetDit& p, const std::string& vers, const outils::Rendu& quoi) {
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(p.en_trames(), vers, quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
    return faits;
}

// Ce que l'espion a vu depuis cette trame est ce que joue le séquenceur seul, un par un, au même échantillon.
std::string comparer(const Espion& e, std::size_t premier, std::uint64_t depart, const std::vector<Evt>& attendu) {
    std::size_t i = premier;
    for (const Evt& x : attendu) {
        const std::string ou = "l'événement " + std::to_string(i - premier);
        if (i >= e.nombre) return ou + " manque";
        const Espion::Vu& v = e.vus[i++];
        if (v.trame != depart + static_cast<std::uint64_t>(x.t) || v.e.sorte != x.e.sorte || v.e.tranche != x.e.tranche || v.e.note != x.e.note ||
            v.e.rang != x.e.rang || v.e.valeur != x.e.valeur)
            return ou + " diffère";
    }
    return i == e.nombre ? "" : std::to_string(e.nombre - i) + " événements de trop";
}

// Le même morceau, le même déroulé : l'export, et ce que la carte reçoit quand on le lit par ses messages, le moteur au
// calcul de l'export. Rend les trames comparées ; 0 : un écart.
std::size_t la_lecture_et_l_export(const ProjetDit& p, const std::string& vers) {
    const outils::Rendus faits = rendre(p, vers, du_deroule());
    const Wav fichier = lire_wav(vers);
    // La carte fermée, le projet se pose ; rouverte, 64 tours, comme l'export avant sa première trame.
    Regie r(48000, 512, false, true);
    r.moteur->fermer();
    msg::Decoupeur decoupeur;
    decoupeur.ajouter(p.en_trames());
    std::vector<std::uint8_t> corps;
    while (decoupeur.suivante(corps)) {
        msg::Message m;
        std::uint16_t code = 0;
        if (msg::decoder(corps, m, code) == msg::Lu::ok) r.moteur->recu(m, code);
    }
    r.dire(msg::Sortie{"main", 48000, 512});
    r.rendre(8);
    const std::size_t debut = r.g.size();
    r.dire(msg::LireDeroule{0, 0});
    r.rendre(1);
    const std::size_t retard = static_cast<std::size_t>(r.moteur->atelier().retard()), n = fichier.gauche.size();
    r.rendre(static_cast<int>((n + retard) / 512) + 1);
    VERIFIER(!r.bloquee && r.decrochages() == 0 && !r.moteur->place().lecture && r.moteur->place().deroule.fini);
    VERIFIER(n > 48000 && r.g.size() >= debut + retard + n && banc::niveaux(fichier.gauche).crete_db > -30);
    std::size_t i = 0;
    while (i < n && r.g[debut + retard + i] == fichier.gauche[i] && r.d[debut + retard + i] == fichier.droite[i]) i++;
    if (i < n) {
        echec(__FILE__, __LINE__, "l'export s'écarte de la lecture à la trame " + std::to_string(i) + " sur " + std::to_string(n));
        return 0;
    }
    // Après la dernière trame du fichier, la lecture s'est tue aussi.
    VERIFIER(std::all_of(r.g.begin() + static_cast<std::ptrdiff_t>(debut + retard + n), r.g.end(), [](double x) { return std::fabs(x) < 1e-7; }));
    VERIFIER(faits.secondes == static_cast<double>(n) / 48000);
    return n;
}

}  // namespace

// ---- La promesse : ce qu'on exporte est ce qu'on entend.

ESSAI(deroule_l_export_est_la_lecture_octet_pour_octet) {
    Dossier d;
    ProjetDit p = dit(1, true);
    poser_des_effets([&p](const auto& m) { p.noter(m); });
    const std::size_t n = la_lecture_et_l_export(p, d / "x.wav");
    VERIFIER(n > COURT && n < COURT + 48000 * 5);
}

// Des sections à leurs accords, qui repartent de leur premier pas (S802) : l'export rend encore ce qu'on entend.
ESSAI(deroule_l_export_des_sections_est_la_lecture) {
    Dossier d;
    const auto des_sections = [](bool suites, bool repart) {
        ProjetDit p = dit(1, true);
        for (std::uint16_t s = 1; s < 4 && suites; s++) {
            p.noter(msg::Reglage{MORCEAU, s, id::scene_suite, static_cast<double>(s)});
            p.noter(msg::Reglage{MORCEAU, 0, static_cast<std::uint16_t>(id::morceau_nb_accords_b + s - 1), 2});
            for (std::uint16_t k = 0; k < 2; k++) {
                p.noter(msg::Reglage{MORCEAU, static_cast<std::uint16_t>(s * 16 + k), id::accord_fondamentale, static_cast<double>((3 * s + 5 * k) % 12)});
                p.noter(msg::Reglage{MORCEAU, static_cast<std::uint16_t>(s * 16 + k), id::accord_duree, 2});
            }
        }
        if (repart) p.noter(msg::Reglage{MORCEAU, 0, id::morceau_repart, 1});
        return p;
    };
    VERIFIER(la_lecture_et_l_export(des_sections(true, true), d / "x.wav") > COURT);
    // Et l'un comme l'autre s'y entendent : trois fichiers, trois sons.
    rendre(des_sections(false, false), d / "sans.wav", du_deroule());
    rendre(des_sections(true, false), d / "suites.wav", du_deroule());
    const Wav deux = lire_wav(d / "x.wav"), sans = lire_wav(d / "sans.wav"), suites = lire_wav(d / "suites.wav");
    VERIFIER(deux.gauche != sans.gauche && suites.gauche != sans.gauche && deux.gauche != suites.gauche);
    // La première section n'a rien de changé : la suite du morceau, comptée de son début. Une mesure à 240 : 48 000 trames.
    VERIFIER(std::equal(sans.gauche.begin(), sans.gauche.begin() + 44000, suites.gauche.begin()) && std::equal(sans.gauche.begin(), sans.gauche.begin() + 44000, deux.gauche.begin()));
}

// Le morceau des maquettes en entier : 72 mesures à 124 BPM.
ESSAI_DE_MESURE(deroule_l_export_des_maquettes_est_la_lecture) {
    Dossier d;
    const std::size_t n = la_lecture_et_l_export(dit(1, false), d / "maquettes.wav");
    if (au_banc) std::printf("    %zu trames, les mêmes octets ; le morceau en dure 6689033\n", n);
    VERIFIER(n >= 6689033 && n < 6689033 + 48000 * 5);
}
SEQUENCE_AU_BANC(deroule_l_export_des_maquettes_est_la_lecture)

// Des deux côtés, les notes sont celles du séquenceur seul, et l'export dure le morceau.
ESSAI(deroule_les_messages_jouent_ce_que_joue_le_sequenceur) {
    for (double cote : {1.0, 0.0}) {
        Regie r(cote > 0 ? 48000 : 44100, cote > 0 ? 512 : 441, true);
        auto m = std::make_unique<seq::Morceau>();
        r.dire(msg::ProjetDebut{});
        projet(cote, true, [&](const auto& x) {
            r.dire(x);
            using X = std::decay_t<decltype(x)>;
            if constexpr (std::is_same_v<X, msg::Reglage>) m->regler(x.tranche, x.rang, x.id, x.valeur);
            else m->verrouiller(x.tranche, x.pas, x.cible_rang, x.cible_id, x.valeur);
        });
        r.dire(msg::ProjetFin{});
        r.rendre(4);
        const std::size_t premier = r.espion->nombre;
        r.dire(msg::LireDeroule{0, 0});
        const std::uint64_t depart = r.trames();
        const double frequence = r.sortie->ouverte.frequence;
        r.rendre(static_cast<int>(12 * frequence / r.sortie->ouverte.bloc));
        essais::Atelier a(frequence);
        *a.morceau = *m;
        a.charger();
        a.s->lire_deroule(0, 0);
        a.jusqua(static_cast<std::int64_t>(r.trames() - depart), 64);
        VERIFIER(a.evts.size() > 250 && !a.s->place().lecture);
        VERIFIER_TEXTE(comparer(*r.espion, premier, depart, a.evts), "");
        VERIFIER(!r.bloquee && r.decrochages() == 0 && r.moteur->atelier().perdus() == 0);
        // Plus rien ne sonne, et la boucle rejoue tout : le déroulé ne lui a rien laissé de sa dernière scène.
        VERIFIER(banc::niveaux({r.g.end() - 4096, r.g.end()}).crete_db < -90);
        VERIFIER(r.moteur->conducteur().jouent() == seq::TOUTES);
    }
}

// ---- Un fût isolé, dans des scènes qui ne le jouent pas.

namespace {

// Le morceau court ; aucune de ses scènes ne joue la batterie, coupée, son kick aussi.
constexpr std::uint8_t BATTERIE = 4;
ProjetDit sans_batterie(double cote) {
    ProjetDit p = dit(cote, true);
    for (std::uint16_t s = 0; s < 4; s++) {
        p.noter(msg::Reglage{MORCEAU, s, id::scene_batterie, 0});
        p.noter(msg::Reglage{MORCEAU, s, id::scene_fut1, 0});
    }
    p.noter(msg::Reglage{BATTERIE, 0, id::tranche_muet, 1});
    p.noter(msg::Reglage{BATTERIE, 0, id::fut_jeu_muet, 1});
    return p;
}
// Le même, où seul le kick joue parce que tout le reste est coupé : ce qu'on doit entendre en l'isolant.
ProjetDit le_kick_seul(double cote) {
    ProjetDit p = dit(cote, true);
    for (std::uint8_t t = 0; t < 4; t++) p.noter(msg::Reglage{t, 0, id::tranche_muet, 1});
    for (std::uint16_t f = 1; f < FUTS; f++) p.noter(msg::Reglage{BATTERIE, f, id::fut_jeu_muet, 1});
    for (std::uint16_t s = 0; s < 4; s++) {
        p.noter(msg::Reglage{MORCEAU, s, id::scene_batterie, 1});
        p.noter(msg::Reglage{MORCEAU, s, id::scene_fut1, 1});
    }
    return p;
}

}  // namespace

ESSAI(deroule_l_export_suit_un_fut_isole) {
    // Des deux côtés, le déroulé et la boucle : ce qui s'écrit est, à l'échantillon, le kick seul.
    Dossier d;
    for (double cote : {1.0, 0.0})
        for (bool deroule : {true, false}) {
            outils::Rendu quoi = du_deroule();
            quoi.deroule = deroule;
            quoi.mesures = deroule ? 0 : 2;
            ProjetDit p = sans_batterie(cote);
            p.noter(msg::Reglage{BATTERIE, 0, id::fut_jeu_solo, 1});
            rendre(p, d / "isole.wav", quoi);
            rendre(le_kick_seul(cote), d / "seul.wav", quoi);
            const Wav isole = lire_wav(d / "isole.wav"), seul = lire_wav(d / "seul.wav");
            VERIFIER(banc::niveaux(seul.gauche).crete_db > -30);
            VERIFIER(isole.gauche == seul.gauche && isole.droite == seul.droite);
        }
    // Et ce fichier est ce qu'on entend en le lisant.
    ProjetDit p = sans_batterie(1);
    p.noter(msg::Reglage{BATTERIE, 0, id::fut_jeu_solo, 1});
    VERIFIER(la_lecture_et_l_export(p, d / "lu.wav") > COURT);
}

ESSAI(deroule_le_tour_d_un_fut_isole) {
    // La boucle exportée sans dire ses mesures dure le tour de ce qu'on entend. Un arpège de trois mesures, tu, n'y
    // compte plus : douze mesures avec lui, quatre pour le kick seul.
    Dossier d;
    outils::Rendu quoi = du_deroule();
    quoi.deroule = false;
    ProjetDit p = dit(1, true);
    p.noter(msg::Reglage{2, 0, id::motif_longueur, 48});
    VERIFIER(rendre(p, d / "tout.wav", quoi).mesures == 12);
    p.noter(msg::Reglage{BATTERIE, 0, id::fut_jeu_solo, 1});
    VERIFIER(rendre(p, d / "kick.wav", quoi).mesures == 4);
    p.noter(msg::Reglage{2, 0, id::tranche_solo, 1});
    VERIFIER(rendre(p, d / "deux.wav", quoi).mesures == 12);
}

ESSAI(deroule_un_fut_isole_en_jouant) {
    // Isolé pendant que ça joue, des deux côtés, avec la basse isolée puis sans elle ; relâché, tout revient. À chaque
    // fois, ce qu'on entend est ce que joue le moteur quand on coupe tout le reste à la main.
    struct Etape {
        std::uint8_t tranche;       // ce qu'on isole, ou qu'on rend
        std::uint16_t id;
        double valeur;
        unsigned pistes;            // ce qui doit s'entendre : un bit par piste, et le kick
        bool kick;
    };
    constexpr Etape ETAPES[] = {{BATTERIE, id::fut_jeu_solo, 0, 0xF, false}, {BATTERIE, id::fut_jeu_solo, 1, 0, true}, {1, id::tranche_solo, 1, 2, true},
                                {BATTERIE, id::fut_jeu_solo, 0, 2, false},   {1, id::tranche_solo, 0, 0xF, false}};
    // À chaque étape, une seconde pour que les queues passent, puis une à comparer. (Une seule console
    // de la DS par processus : l'un après l'autre.)
    const auto jouer = [&](double cote, bool deroule, bool isoler) {
        Regie r(48000, 512);
        r.dire(msg::ProjetDebut{});
        projet(cote, true, [&r](const auto& x) { r.dire(x); });
        for (std::uint16_t s = 0; s < 4; s++) {
            r.dire(msg::Reglage{MORCEAU, s, id::scene_cycle, 4});
            for (std::uint16_t c = 0; c < 4; c++) r.dire(msg::Reglage{MORCEAU, s, static_cast<std::uint16_t>(id::scene_accords + c), 1});
            r.dire(msg::Reglage{MORCEAU, s, id::scene_batterie, 0});
            r.dire(msg::Reglage{MORCEAU, s, id::scene_fut1, 1});
        }
        r.dire(msg::ProjetFin{});
        if (deroule) r.dire(msg::LireDeroule{0, 0});
        else {
            r.dire(msg::Scene{0});
            r.dire(msg::Transport{1, 0});
        }
        std::vector<std::vector<double>> entendu;
        for (const Etape& e : ETAPES) {
            if (isoler) r.dire(msg::Reglage{e.tranche, 0, e.id, e.valeur});
            else {
                for (std::uint8_t t = 0; t < 4; t++) r.dire(msg::Reglage{t, 0, id::tranche_muet, (e.pistes >> t & 1) != 0 ? 0.0 : 1.0});
                for (std::uint16_t f = 1; f < FUTS; f++) r.dire(msg::Reglage{BATTERIE, f, id::fut_jeu_muet, 1});
                for (std::uint16_t s = 0; s < 4; s++) r.dire(msg::Reglage{MORCEAU, s, id::scene_batterie, e.kick ? 1.0 : 0.0});
                r.dire(msg::Reglage{BATTERIE, 0, id::tranche_muet, e.kick ? 0.0 : 1.0});
            }
            r.rendre(200);
            entendu.emplace_back(r.g.end() - 94 * 512, r.g.end());
        }
        VERIFIER(!r.bloquee && r.decrochages() == 0);
        return entendu;
    };
    // L'Atelier dans le déroulé, la console dans la boucle : l'essai d'avant croise les deux.
    for (double cote : {1.0, 0.0}) {
        const auto isole = jouer(cote, cote > 0, true), coupe = jouer(cote, cote > 0, false);
        for (std::size_t i = 0; i < isole.size(); i++) {
            const banc::Niveaux a = banc::niveaux(isole[i]), b = banc::niveaux(coupe[i]);
            VERIFIER(b.crete_db > -40);
            if (cote == 0) {
                // La console coupe net les voisines d'une piste écoutée seule, et laisse finir celles d'une piste coupée :
                // ses voix n'ont plus la même phase ensuite. On y compare le niveau.
                if (!(std::fabs(a.rms_db - b.rms_db) < 0.5))
                    echec(__FILE__, __LINE__, "la console, étape " + std::to_string(i) + " : " + std::to_string(a.rms_db - b.rms_db) + " dB d'écart");
            } else if (const double reste = banc::nul_db(coupe[i], isole[i]); !(reste < -80))
                echec(__FILE__, __LINE__, "l'Atelier, étape " + std::to_string(i) + " : il reste " +
                                              std::to_string(reste) + " dB");
        }
    }
}

// ---- L'export du déroulé.

ESSAI(deroule_l_export_et_ses_pistes) {
    // Un projet des deux côtés (l'écho de la console a son fichier), limiteur coupé : la somme des pistes est le morceau,
    // et chacune dure au moins ses quatre mesures, silences compris.
    Dossier d;
    ProjetDit p = dit(1, true);
    p.noter(msg::Reglage{0, 0, id::piste_cote, 0});
    p.noter(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    // Une scène où rien ne joue, au milieu.
    for (std::uint16_t c = 0; c < seq::CIBLES; c++) p.noter(msg::Reglage{MORCEAU, 1, static_cast<std::uint16_t>(id::scene_accords + c), 0});
    const outils::Rendus tout = rendre(p, d / "tout.wav", du_deroule());
    VERIFIER(tout.mesures == 4);
    const Wav w = lire_wav(d / "tout.wav");
    VERIFIER(w.gauche.size() >= COURT && w.gauche.size() < COURT + 48000 * 6);
    const outils::Rendus pistes = rendre(p, d / "pistes", du_deroule(outils::FormatWav::flottant32, true));
    VERIFIER_TEXTE(d.liste("pistes"), "1 Chords.wav,2 Bass.wav,3 Arp.wav,4 Melody.wav,5 Drums.wav,6 Echo.wav");
    std::vector<double> somme(w.gauche.size());
    for (const std::string& f : pistes.fichiers) {
        const Wav x = lire_wav(f);
        VERIFIER(x.gauche.size() >= COURT && x.gauche.size() <= somme.size());
        for (std::size_t i = 0; i < std::min(somme.size(), x.gauche.size()); i++) somme[i] += x.gauche[i];
    }
    VERIFIER(banc::nul_db(w.gauche, somme) < -100);
    // Une piste coupée l'est d'un bout à l'autre : pas de fichier.
    p.noter(msg::Reglage{3, 0, id::tranche_muet, 1});
    rendre(p, d / "coupee", du_deroule(outils::FormatWav::flottant32, true));
    VERIFIER_TEXTE(d.liste("coupee"), "1 Chords.wav,2 Bass.wav,3 Arp.wav,5 Drums.wav,6 Echo.wav");
}

ESSAI(deroule_l_export_suit_une_scene_deplacee) {
    // Le projet dont on a déplacé, inséré, retiré une scène est celui qu'on aurait écrit ainsi : ce que l'export en lit
    // est la même suite d'octets.
    const auto ecrit = [](std::vector<int> cycles) {
        ProjetDit p;
        p.noter(msg::Reglage{MORCEAU, 0, id::morceau_nb_scenes, static_cast<double>(cycles.size())});
        for (std::uint16_t s = 0; s < cycles.size(); s++) {
            p.noter(msg::Reglage{MORCEAU, s, id::scene_cycle, static_cast<double>(cycles[s])});
            p.noter(msg::Reglage{MORCEAU, s, id::scene_basse, static_cast<double>(cycles[s] % 2)});
        }
        return p;
    };
    ProjetDit p = ecrit({1, 2, 3, 4});
    p.noter(msg::SceneDeplacer{3, 1, 4});
    VERIFIER(p.en_trames() == ecrit({1, 4, 2, 3}).en_trames());
    p.noter(msg::SceneDeplacer{0, 2, 4});
    VERIFIER(p.en_trames() == ecrit({4, 2, 1, 3}).en_trames());
    p.noter(msg::SceneDeplacer{8, 0, 4});
    p.noter(msg::SceneDeplacer{0, 8, 4});
    VERIFIER(p.en_trames() == ecrit({4, 2, 1, 3}).en_trames());
}

ESSAI(deroule_les_messages_suivent_une_scene_deplacee) {
    // Par les messages, carte ouverte puis fermée : l'app apprend le nouveau rang de la scène, à la même mesure.
    Regie r;
    projet(1, true, [&r](const auto& m) { r.dire(m); });
    for (std::uint16_t s = 0; s < 4; s++) r.dire(msg::Reglage{MORCEAU, s, id::scene_cycle, 4});
    r.dire(msg::LireDeroule{2, 1});
    r.rendre(20);
    const sequence::Deroule avant = r.moteur->place().deroule;
    r.dire(msg::SceneDeplacer{2, 0, 4});
    r.rendre(1);
    const sequence::Deroule apres = r.moteur->place().deroule;
    VERIFIER(avant.lecture && avant.scene == 2 && apres.lecture && apres.scene == 0 && apres.suivante == 1);
    VERIFIER(apres.pas > avant.pas && apres.pas < avant.pas + 1);
    r.dire(msg::Transport{0, 0});
    r.rendre(4);
    r.moteur->fermer();
    r.dire(msg::SceneDeplacer{0, 3, 4});
    VERIFIER(!r.moteur->place().deroule.lecture && r.moteur->place().deroule.scene == 3);
    // Pendant qu'un projet se dit, c'est de ses scènes à lui qu'il s'agit.
    r.dire(msg::ProjetDebut{});
    r.dire(msg::Reglage{MORCEAU, 0, id::morceau_nb_scenes, 3});
    r.dire(msg::Reglage{MORCEAU, 2, id::scene_cycle, 7});
    r.dire(msg::SceneDeplacer{2, 0, 3});
    r.dire(msg::ProjetFin{});
    r.dire(msg::LireDeroule{0, 0});
    r.rendre(4);
    VERIFIER(r.moteur->place().deroule.mesures == 7 && r.moteur->place().deroule.scene == 0);
}

ESSAI(deroule_par_la_ligne_de_commande) {
    Dossier d;
    const std::string demo = std::string(ATELIER_VECTEURS) + "/import/demo.sds", moteur = "'" + chemin_moteur() + "' --rendre '" + demo + "' '" + (d / "x.wav") + "'";
    for (const char* mal : {" --deroule --mesures 2", " --deroule --ds"}) VERIFIER(commander(moteur + mal, d).code == 2);
    VERIFIER_TEXTE(d.liste(), "");
}

// ---- Le moteur lancé pour de vrai : ce qu'il en dit à l'app.

ESSAI(moteur_dit_son_deroule) {
    Dossier d;
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    app.envoyer(msg::ProjetDebut{});
    projet(1, true, [&app](const auto& m) { app.envoyer(m); });
    app.envoyer(msg::ProjetFin{});
    app.envoyer(msg::LireDeroule{0, 0});
    // Il avance, sans reculer ni sauter une scène, et finit au bout.
    msg::Deroule x;
    double avant = -1;
    bool juste = true;
    std::string vues;
    VERIFIER(app.guetter(x, [&](const msg::Deroule& m) {
        const double ici = m.scene * 16 + m.pas_scene;
        juste = juste && ici >= avant && m.mesures == 1 && m.mesure == 0 && m.pas_scene <= 16.01 && m.suivante == (m.scene < 3 ? m.scene + 1 : 255) && m.demandee == 0;
        juste = juste && m.reste == (m.fini != 0 ? 0 : 1);
        avant = ici;
        if (vues.empty() || vues.back() != static_cast<char>('0' + m.scene)) vues += static_cast<char>('0' + m.scene);
        return m.lecture == 0;
    }));
    VERIFIER(juste && x.fini == 1 && x.scene == 3 && x.pas_scene == 16);
    VERIFIER_TEXTE(vues, "0123");
    // Arrêté par l'app : là où il en était, et pas fini.
    app.envoyer(msg::LireDeroule{1, 0});
    VERIFIER(app.guetter(x, [](const msg::Deroule& m) { return m.lecture == 1 && m.pas_scene > 2; }) && x.scene == 1);
    app.envoyer(msg::Transport{0, 0});
    VERIFIER(app.guetter(x, [](const msg::Deroule& m) { return m.lecture == 0; }) && x.fini == 0 && x.scene >= 1);
    // L'export du déroulé, pendant que joue sa première scène, qui coupe la basse et la mélodie : c'est le rendu du
    // projet, et rien de cette scène n'y passe dans les autres.
    app.envoyer(msg::LireDeroule{0, 0});
    VERIFIER(app.guetter(x, [](const msg::Deroule& m) { return m.lecture == 1 && m.scene == 0 && m.pas_scene > 2; }));
    app.envoyer(msg::ExporterDeroule{d / "x.wav", 0, 0, 0});
    msg::ExportFini f;
    VERIFIER(app.guetter(f) && f.ok == 1 && f.texte.empty());
    rendre(dit(1, true), d / "y.wav", du_deroule(outils::FormatWav::entier24));
    VERIFIER(octets_de(d / "x.wav").size() > 500000 && octets_de(d / "x.wav") == octets_de(d / "y.wav"));
    for (const msg::ExporterDeroule& mal : {msg::ExporterDeroule{"x.wav", 0, 0, 48000}, {d / "z.wav", 2, 0, 48000}, {d / "z.wav", 0, 3, 48000}, {d / "z.wav", 0, 0, 5}}) {
        app.envoyer(mal);
        VERIFIER(app.guetter(f) && f.ok == 0 && !f.texte.empty() && f.chemin == mal.chemin);
    }
    // L'écoute d'un .sds : la console mène, elle n'a pas de déroulé.
    app.envoyer(msg::DsProjet{{octets_de(std::string(ATELIER_VECTEURS) + "/import/demo.sds")}});
    app.envoyer(msg::LireDeroule{0, 0});
    msg::Ignore i;
    VERIFIER(app.guetter(i) && i.quoi == 1 && i.id == 6200);
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

ECOUTE(deroule_les_maquettes) {
    outils::Rendus faits = rendre(dit(1, false), dossier_ecoute() + "/deroule-maquettes.wav", du_deroule(outils::FormatWav::entier24));
    std::printf("    %s : %d mesures, %.2f s\n", faits.fichiers.at(0).c_str(), faits.mesures, faits.secondes);
}
