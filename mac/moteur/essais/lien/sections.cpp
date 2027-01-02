// TakoTakt Atelier : les sections par les messages de l'app (S802). À l'ouverture d'un morceau et pendant qu'il joue, chaque scène
// joue sa suite d'accords ; la position dit l'accord par son rang entier ; section_lancer part à la prochaine barre ; et la boucle
// d'une scène s'exporte avec ses accords.
#include <cstddef>
#include <cstdint>
#include <fstream>
#include <memory>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/export.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "mesures/banc.h"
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
    // « scene », elle, attend ses huit mesures (ici, la fin de la section, dans le déroulé), et s'annule redemandée.
    p.r.dire(msg::Scene{2});
    p.rendre(0.1);
    VERIFIER(p.ou().scene_suivante == 2);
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

// --- La boucle qu'on exporte est celle qu'on entend ---------------------------------------------------------------------------

namespace {

// Ce que le moteur demanderait de rendre : gardé, et rien ne se lance.
struct ExportNote final : lien::Export {
    struct Notes {
        std::vector<std::uint8_t> projet;
        lien::Demande demande;
    };
    explicit ExportNote(Notes& n) : notes(n) {}
    bool ici() const override { return false; }
    bool en_cours() const override { return false; }
    bool lancer(std::vector<std::uint8_t> projet, const lien::Demande& d, std::string& pourquoi) override {
        notes = {std::move(projet), d};
        pourquoi = "noté";
        return false;
    }
    int fd() const override { return -1; }
    Etat lire() override { return {}; }
    void abandonner() override {}
    Notes& notes;
};

Wav rendu(const ExportNote::Notes& n, const std::string& vers) {
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(n.projet, vers, lien::rendu_de(n.demande), faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
    return lire_wav(vers);
}

// Une basse de deux mesures, la tonique puis la quinte ; A : C, deux mesures ; B : E et F, une chacun ; C : G, A et B. Trois
// sections de deux mesures. De quoi entendre aussi ce qu'une section a de plus : un fût qu'elle tait, son énergie, du hasard.
template <typename F>
void projet_des_boucles(bool repart, F dire) {
    for (std::uint8_t t = 0; t < 5; t++) dire(msg::Reglage{t, 0, id::piste_cote, 1});
    dire(msg::Reglages{BASSE, {{0, id::motif_sens, 5}, {0, id::motif_suit, 1}, {0, id::motif_longueur, 32}, {0, id::motif_humain, 40}}});
    for (std::uint16_t k = 0; k < 32; k += 4) dire(msg::Reglages{BASSE, {{k, id::pas_actif, 1}, {k, id::pas_degre, k < 16 ? 0.0 : 2.0}, {k, id::pas_duree, 3}}});
    dire(msg::Reglages{reg::tranche::batterie, {{0, id::motif_longueur, 32}, {0, id::frappe_actif, 1}, {24, id::frappe_actif, 1}}});
    for (std::uint16_t k = 0; k < 32; k += 2) dire(msg::Reglages{reg::tranche::batterie, {{static_cast<std::uint16_t>(64 + k), id::frappe_actif, 1}, {static_cast<std::uint16_t>(128 + k), id::frappe_actif, 1}}});
    dire(msg::Reglages{MORCEAU, {{0, id::morceau_nb_scenes, 3}, {0, id::morceau_repart, repart ? 1.0 : 0.0}, {0, id::morceau_nb_accords, 1}, {0, id::accord_duree, 8},
                                 {0, id::morceau_nb_accords_b, 2}, {B, id::accord_fondamentale, 4}, {B + 1, id::accord_fondamentale, 5},
                                 {0, id::morceau_nb_accords_c, 3}, {C, id::accord_fondamentale, 7}, {C + 1, id::accord_fondamentale, 9}, {C + 2, id::accord_fondamentale, 11},
                                 {1, id::scene_suite, 1}, {2, id::scene_suite, 2}, {1, id::scene_fut3, 0}, {2, id::scene_fut2, 0}, {2, id::scene_energie, 30}}});
    for (std::uint16_t s = 0; s < 3; s++) dire(msg::Reglage{MORCEAU, s, id::scene_cycle, 2});
}

// Ce morceau, lu depuis le silence par « lire », puis exporté pendant qu'il joue : quatre mesures de l'un et de l'autre. Le
// moteur a le calcul de l'export, et la carte se rouvre comme lui avant sa première trame : les mêmes octets, ou un écart.
template <typename F>
void comparer_a_la_lecture(const std::string& nom, bool repart, int scene, F lire, int depuis, bool tenue) {
    ExportNote::Notes notes;
    Regie r(48000, 512, false, true, std::make_unique<ExportNote>(notes));
    r.moteur->fermer();
    r.dire(msg::ProjetDebut{});
    projet_des_boucles(repart, [&r](const auto& m) { r.dire(m); });
    r.dire(msg::ProjetFin{});
    r.dire(msg::Scene{static_cast<std::uint8_t>(scene)});
    r.dire(msg::Sortie{"main", 48000, 512});
    r.rendre(8);
    const std::size_t debut = r.g.size();
    lire(r);
    r.rendre(1);
    const auto retard = static_cast<std::size_t>(r.moteur->atelier().retard());
    // Demandé dès la première mesure : une section qui tourne se compte ensuite d'un autre tour, et son hasard aussi.
    r.rendre(static_cast<int>((96000 + retard) / 512) + 1);
    const Dossier d;
    r.dire(msg::Exporter{d / "x.wav", 0, 1, 48000, 4});
    r.rendre(3 * 96000 / 512 + 1);
    VERIFIER(!r.bloquee && r.decrochages() == 0 && notes.demande.mesures == 4);
    VERIFIER(notes.demande.depuis == depuis && notes.demande.tenue == tenue);
    const Wav w = rendu(notes, d / "x.wav");
    // À la fin du fichier tout s'arrête, quand la lecture continue : on compare ce qui la précède, moins les cinq millisecondes
    // où les filtres du suréchantillonnage annoncent déjà la note d'après.
    constexpr std::size_t N = 4 * 96000 - 240;
    VERIFIER(w.bon && w.gauche.size() >= N && r.g.size() >= debut + retard + N && banc::niveaux(w.gauche).crete_db > -30);
    std::size_t i = 0;
    while (i < N && i < w.gauche.size() && r.g[debut + retard + i] == w.gauche[i] && r.d[debut + retard + i] == w.droite[i]) i++;
    if (i < N) echec(__FILE__, __LINE__, nom + " : l'export s'écarte de ce qu'on entend à la trame " + std::to_string(i));
}

}  // namespace

ESSAI(sections_l_export_est_la_boucle_qu_on_entend) {
    for (const bool repart : {false, true}) {
        const std::string ou = repart ? ", les sections repartent" : "";
        // La boucle, partie d'une mesure impaire : la basse en est à sa quinte, et la suite à son premier accord.
        comparer_a_la_lecture("la boucle" + ou, repart, 1, [](Regie& r) { r.dire(msg::Transport{1, 1}); }, 1, false);
        // Trois accords sous une section de deux mesures : dans la boucle ils passent tous ; une section tenue les reprend.
        comparer_a_la_lecture("la boucle de trois" + ou, repart, 2, [](Regie& r) { r.dire(msg::Transport{1, 3}); }, 3, false);
        comparer_a_la_lecture("la section tenue" + ou, repart, 0, [](Regie& r) {
            r.dire(msg::PartieTenue{1});
            r.dire(msg::LireDeroule{2, 0});
        }, 4, true);
    }
}

// Ce que le moteur demande au programme qu'il lance est ce qu'il rendrait lui-même.
ESSAI(sections_l_export_par_la_ligne_de_commande) {
    lien::ProjetDit p;
    projet_des_boucles(false, [&p](const auto& m) { p.noter(m); });
    const Dossier d;
    const std::vector<std::uint8_t> trames = p.en_trames(std::uint32_t{sequence::TOUTES}, {}, std::uint8_t{2});
    std::ofstream(d / "x.trames", std::ios::binary).write(reinterpret_cast<const char*>(trames.data()), static_cast<std::streamsize>(trames.size()));
    const auto ligne = [&](const std::string& mots) { return commander("'" + chemin_moteur() + "' --rendre '" + (d / "x.trames") + "' '" + (d / "x.wav") + "' --messages --format 32" + mots, d).code; };
    std::vector<std::vector<std::uint8_t>> tous;
    for (const auto& [depuis, tenue] : {std::pair{0, false}, std::pair{3, false}, std::pair{3, true}}) {
        const Wav w = rendu({trames, {.vers = d / "ici.wav", .bits = 32, .mesures = 4, .depuis = depuis, .tenue = tenue}}, d / "ici.wav");
        VERIFIER(w.bon && ligne(" --mesures 4 --depuis " + std::to_string(depuis) + (tenue ? " --tenue" : "")) == 0);
        tous.push_back(octets_de(d / "x.wav"));
        VERIFIER(tous.back() == octets_de(d / "ici.wav"));
    }
    VERIFIER(tous[0] != tous[1] && tous[1] != tous[2]);
    // Le déroulé part du début, et va jusqu'au bout.
    for (const char* mal : {" --deroule --depuis 2", " --deroule --tenue", " --depuis -1"}) VERIFIER(ligne(mal) == 2);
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
