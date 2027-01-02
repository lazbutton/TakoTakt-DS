// TakoTakt Atelier : les sections par les messages de l'app (S802). À l'ouverture d'un morceau et pendant qu'il joue, chaque scène
// joue sa suite d'accords ; la position dit l'accord par son rang entier ; section_lancer part à la prochaine barre ; et la boucle
// d'une scène s'exporte avec ses accords.
#include <cstddef>
#include <cstdint>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;
constexpr std::uint8_t MORCEAU = reg::tranche::morceau, BASSE = 1;
constexpr double MESURE = 96000 / 512.0;        // à 120 BPM et 48 kHz, en tours de la carte
constexpr std::uint16_t B = 16, C = 32;
const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

// Une basse en doubles croches sur l'accord ; A : C, deux mesures ; B : E puis F, une chacun ; C : G. Trois scènes de quatre
// mesures, une par suite ; une scène lancée attend huit mesures.
template <typename F>
void projet(F dire) {
    dire(msg::Reglages{BASSE, {{0, id::motif_sens, 5}, {0, id::motif_suit, 1}}});
    for (std::uint16_t k = 0; k < 16; k++) dire(msg::Reglage{BASSE, k, id::pas_actif, 1});
    dire(msg::Reglages{MORCEAU, {{0, id::morceau_nb_scenes, 3}, {0, id::morceau_depart, 3}, {0, id::morceau_nb_accords, 1}, {0, id::accord_duree, 8},
                                 {0, id::morceau_nb_accords_b, 2}, {B, id::accord_fondamentale, 4}, {B + 1, id::accord_fondamentale, 5},
                                 {0, id::morceau_nb_accords_c, 1}, {C, id::accord_fondamentale, 7}, {1, id::scene_suite, 1}, {2, id::scene_suite, 2}}});
    for (std::uint16_t s = 0; s < 3; s++) dire(msg::Reglage{MORCEAU, s, id::scene_cycle, 4});
}

struct Partie {
    Regie r;
    std::vector<msg::Position> places;
    std::vector<msg::Tours> tours;
    std::vector<msg::Ignore> ignores;
    std::vector<msg::Erreur> erreurs;
    Partie() {
        r.noter_les(places);
        r.noter_les(tours);
        r.noter_les(ignores);
        r.noter_les(erreurs);
        r.dire(msg::ProjetDebut{});
        projet([this](const auto& m) { r.dire(m); });
        r.dire(msg::ProjetFin{});
        r.rendre(4);
        r.espion->nombre = 0;
    }
    // Où en est ce qu'on entend. « position » en part trente fois par seconde à l'horloge du Mac, et non à celle de l'essai.
    const sequence::Place& ou() const { return r.moteur->place(); }
    void rendre(double mesures) { r.rendre(static_cast<int>(mesures * MESURE)); }
    // La fondamentale de chaque note, redite une fois quand elle dure.
    std::string entendu() const {
        std::string s;
        for (std::size_t i = 0; i < r.espion->nombre; i++) {
            const Evenement& e = r.espion->vus[i].e;
            if (e.sorte != atelier::Sorte::NoteJouee) continue;
            if (const char c = "CcDdEFfGgAaB"[e.note % 12]; s.empty() || s.back() != c) s += c;
        }
        return s;
    }
};

}  // namespace

ESSAI(sections_par_les_messages) {
    Partie p;
    p.r.dire(msg::LireDeroule{0, 0});
    p.rendre(1.3);
    VERIFIER(p.ou().accord == 0 && p.ou().scene == 0);
    // Elle part à la barre, quoi que dise morceau.depart ; redemandée, elle attend toujours.
    for (int fois = 0; fois < 3; fois++) {
        p.r.dire(msg::SectionLancer{1});
        p.rendre(0.1);
        VERIFIER(p.ou().scene_suivante == 1);
    }
    p.rendre(1);
    VERIFIER(p.ou().scene == 1 && p.ou().accord == B && p.ou().scene_suivante == -1);
    // D'où se comptent ses accords : la mesure où elle est partie.
    VERIFIER(!p.tours.empty() && p.tours.back().depuis == 2);
    p.rendre(1);
    VERIFIER(p.ou().accord == B + 1);
    VERIFIER_TEXTE(p.entendu(), "CEF");
    // « scene », elle, attend ses huit mesures, et s'annule redemandée.
    p.r.dire(msg::Scene{2});
    p.r.dire(msg::Scene{2});
    p.rendre(0.1);
    VERIFIER(p.ou().scene_suivante == -1);
    // Un accord, la suite d'une scène changés en jouant.
    p.r.dire(msg::Reglage{MORCEAU, 1, id::scene_suite, 2});
    p.rendre(0.3);
    VERIFIER(p.ou().accord == C);
    p.r.dire(msg::Reglage{MORCEAU, C, id::accord_fondamentale, 11});
    p.rendre(0.3);
    VERIFIER_TEXTE(p.entendu(), "CEFGB");
    // Une section qui n'existe pas : rien, et rien à en dire.
    p.r.dire(msg::SectionLancer{3});
    p.r.dire(msg::SectionLancer{255});
    p.rendre(0.1);
    VERIFIER(p.ou().scene_suivante == -1 && p.ignores.empty() && p.erreurs.empty() && !p.r.bloquee);
    // Pendant l'écoute d'un .sds, la console mène : elle n'en a pas.
    p.r.dire(msg::DsProjet{{octets_de(DEMO)}});
    p.r.dire(msg::SectionLancer{0});
    VERIFIER(p.ignores.size() == 1 && p.ignores[0].id == 57300);
}

ESSAI(sections_la_carte_fermee) {
    // Choisie à l'arrêt, sans sortie ouverte : elle part tout de suite, et se dit.
    Partie p;
    p.r.moteur->fermer();
    p.r.dire(msg::SectionLancer{2});
    VERIFIER(p.places.back().scene == 2 && p.places.back().accord == C && p.ignores.empty());
}

// L'export de la boucle qu'on entend : la première scène prend la suite de celle qui joue, comme son tempo.
ESSAI(sections_l_export_de_la_boucle) {
    lien::ProjetDit p, voulu;
    projet([&](const auto& m) {
        p.noter(m);
        voulu.noter(m);
    });
    for (std::uint16_t s = 0; s < 3; s++) voulu.noter(msg::Reglage{MORCEAU, s, id::scene_suite, s == 0 ? 1.0 : 0.0});
    const Dossier d;
    const auto rendre = [&](const std::vector<std::uint8_t>& trames, const char* nom) {
        outils::Rendu quoi;
        quoi.format = outils::FormatWav::flottant32;
        outils::Rendus faits;
        std::string pourquoi;
        if (!outils::rendre_projet(trames, d / nom, quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
        // Le tour est celui de sa suite : deux accords d'une mesure, ou un seul.
        return std::pair{lire_wav(d / nom), faits.mesures};
    };
    const auto [b, deux_mesures] = rendre(p.en_trames({}, {}, std::uint8_t{1}), "b.wav");
    const auto [v, autant] = rendre(voulu.en_trames(), "voulu.wav");
    const auto [c, une_mesure] = rendre(p.en_trames({}, {}, std::uint8_t{2}), "c.wav");
    VERIFIER(deux_mesures == 2 && autant == 2 && une_mesure == 1);
    VERIFIER(b.bon && !b.gauche.empty() && b.gauche == v.gauche && b.droite == v.droite && c.gauche != b.gauche);
    // Un morceau sans autre suite : pas un octet de plus.
    lien::ProjetDit nu;
    nu.noter(msg::Reglage{MORCEAU, 0, id::morceau_nb_scenes, 3});
    VERIFIER(nu.en_trames({}, {}, std::uint8_t{1}) == nu.en_trames());
}
