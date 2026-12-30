// TakoTakt Atelier : ce que retient une scène (S730), par les messages de l'app : à l'ouverture d'un morceau et pendant qu'il
// joue, ce qui se refuse, une piste qui change de sorte, une scène déplacée, et l'export de la boucle ou du déroulé.
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <map>
#include <string>
#include <tuple>
#include <vector>

#include "essai.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "moteur_lance.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "protocole_gen.h"
#include "registre_gen.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;
constexpr std::uint8_t MORCEAU = reg::tranche::morceau, BASSE = 1;

// Une basse en doubles croches, deux scènes d'une mesure, la seconde plus sourde et à 60 à la noire.
template <typename F>
void projet(F dire, bool deux_sons = true) {
    dire(msg::Reglages{BASSE, {{0, id::motif_sens, 5}, {0, id::motif_suit, 0}, {0, id::filtre1_coupure, 8000}, {0, id::fut_modele, 0}}});
    for (std::uint16_t k = 0; k < 16; k++) dire(msg::Reglage{BASSE, k, id::pas_actif, 1});
    dire(msg::Effet{BASSE, 0, reg::code_module::saturation});
    dire(msg::Reglages{MORCEAU, {{0, id::morceau_nb_scenes, 2}, {0, id::scene_cycle, 1}, {1, id::scene_cycle, 1}}});
    if (!deux_sons) return;
    dire(msg::Reglage{MORCEAU, 1, id::scene_tempo, 60});
    dire(msg::VerrouScene{1, BASSE, 0, id::filtre1_coupure, 200, 1});
}

using Tenus = std::map<std::tuple<int, int, int>, double>;
Tenus tenus(const Regie& r) {
    Tenus t;
    for (std::size_t i = 0; i < r.espion->nombre; i++) {
        const Evenement& e = r.espion->vus[i].e;
        if (e.sorte == atelier::Sorte::Reglage) t[{e.tranche, e.rang, e.id}] = e.valeur;
        if (e.sorte == atelier::Sorte::ReglageRendu) t.erase({e.tranche, e.rang, e.id});
    }
    return t;
}
const Tenus SOURDE = {{{BASSE, 0, id::filtre1_coupure}, 200}};

// Ce qui passe au-dessus de 1 kHz : une différence d'un échantillon à l'autre, en gros.
double aigu(const std::vector<double>& g, std::size_t de, std::size_t a) {
    double s = 0;
    for (std::size_t i = std::max<std::size_t>(de, 1); i < std::min(a, g.size()); i++) s += (g[i] - g[i - 1]) * (g[i] - g[i - 1]);
    return std::sqrt(s / static_cast<double>(a - de));
}

outils::Rendus rendre(const std::vector<std::uint8_t>& trames, const std::string& vers, bool deroule) {
    outils::Rendu quoi;
    quoi.format = outils::FormatWav::flottant32;
    quoi.mesures = 2;
    quoi.deroule = deroule;
    outils::Rendus faits;
    std::string pourquoi;
    if (!outils::rendre_projet(trames, vers, quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
    return faits;
}

}  // namespace

ESSAI(scenes_leur_son_par_les_messages) {
    Regie r;
    std::vector<msg::Erreur> erreurs;
    std::vector<msg::Ignore> ignores;
    r.noter_les(erreurs);
    r.noter_les(ignores);
    r.dire(msg::ProjetDebut{});
    projet([&r](const auto& m) { r.dire(m); });
    r.dire(msg::ProjetFin{});
    r.rendre(8);
    VERIFIER(tenus(r).empty());
    r.dire(msg::Scene{1});
    r.rendre(8);
    VERIFIER(tenus(r) == SOURDE);
    r.dire(msg::Transport{1, 0});
    r.rendre(188);
    // Une double croche à soixante à la noire : un quart de seconde.
    std::vector<std::uint64_t> notes;
    for (std::size_t i = 0; i < r.espion->nombre; i++)
        if (r.espion->vus[i].e.sorte == atelier::Sorte::NoteJouee) notes.push_back(r.espion->vus[i].trame);
    VERIFIER(notes.size() >= 4 && notes[3] - notes[0] == 36000);
    const double sourd = aigu(r.g, r.g.size() - 24000, r.g.size());
    r.dire(msg::VerrouScene{1, BASSE, 0, id::filtre1_coupure, 0, 0});
    r.rendre(188);
    const double clair = aigu(r.g, r.g.size() - 24000, r.g.size());
    VERIFIER(tenus(r).empty() && sourd > 0 && clair > 3 * sourd);

    // Reposé pendant qu'elle joue, puis la scène change de place : elle emmène son son.
    r.dire(msg::VerrouScene{1, BASSE, 0, id::filtre1_coupure, 200, 1});
    r.dire(msg::SceneDeplacer{1, 0, 2});
    r.rendre(8);
    VERIFIER(tenus(r) == SOURDE);
    r.dire(msg::VerrouScene{0, BASSE, 0, id::filtre1_coupure, 0, 0});
    r.rendre(8);
    VERIFIER(tenus(r).empty() && erreurs.empty() && ignores.empty());

    // Ce qui n'a pas de sens se dit ; un réglage qu'on ne connaît pas s'ignore.
    r.dire(msg::VerrouScene{16, BASSE, 0, id::filtre1_coupure, 200, 1});
    r.dire(msg::VerrouScene{0, 5, 0, id::saturation_gain, 200, 1});
    r.dire(msg::VerrouScene{0, BASSE, 0, id::motif_longueur, 32, 1});
    r.dire(msg::VerrouScene{0, reg::tranche::batterie, 0, id::filtre1_coupure, 200, 1});
    VERIFIER(erreurs.size() == 4 && ignores.empty());
    r.dire(msg::VerrouScene{0, BASSE, 0, 60000, 200, 1});
    VERIFIER(ignores.size() == 1 && ignores[0].id == 60000);
    r.dire(msg::VerrouScene{15, BASSE, 0, id::filtre1_coupure, 200, 1});
    VERIFIER(erreurs.size() == 4 && !r.bloquee);
}

ESSAI(scenes_un_projet_qui_s_ouvre_en_jouant) {
    // La première scène retient déjà : son premier bloc l'entend, et un second projet ne garde rien du premier.
    Regie r;
    for (int tour = 0; tour < 3; tour++) {
        r.dire(msg::ProjetDebut{});
        projet([&r](const auto& m) { r.dire(m); }, false);
        if (tour != 1) r.dire(msg::VerrouScene{0, BASSE, 0, id::filtre1_coupure, 200, 1});
        r.dire(msg::ProjetFin{});
        r.rendre(4);
        r.dire(msg::Transport{1, 0});
        r.rendre(188);
        r.espion->nombre = 0;
        r.dire(msg::Transport{1, 0});
        r.rendre(4);
        VERIFIER(tenus(r) == (tour != 1 ? SOURDE : Tenus{}));
        const double a = aigu(r.g, r.g.size() - 24000, r.g.size());
        VERIFIER(tour != 1 ? a < 0.02 : a > 0);
        r.dire(msg::Transport{0, 0});
        r.rendre(8);
    }
    VERIFIER(!r.bloquee);
}

ESSAI(scenes_l_export) {
    lien::ProjetDit p, une;
    projet([&](const auto& m) { p.noter(m); });
    projet([&](const auto& m) { une.noter(m); }, false);
    // La boucle de la seconde scène : comme si le morceau n'avait qu'elle, à son tempo et avec son son.
    une.noter(msg::Reglage{MORCEAU, 0, id::scene_tempo, 60});
    une.noter(msg::VerrouScene{0, BASSE, 0, id::filtre1_coupure, 200, 1});
    VERIFIER(p.en_trames({}, {}, std::uint8_t{1}) == une.en_trames());
    VERIFIER(p.en_trames({}, {}, std::uint8_t{0}) != une.en_trames() && p.en_trames() != une.en_trames());

    // Le déroulé dure une mesure à 120, une à 60, et sa seconde moitié est plus sourde ; la boucle suit le tempo de sa scène.
    const Dossier vers;
    const outils::Rendus d = rendre(p.en_trames(), vers / "deroule.wav", true);
    const Wav w = lire_wav(vers / "deroule.wav");
    VERIFIER(w.bon && std::abs(d.mesures - 2) < 1e-9);
    VERIFIER(w.gauche.size() >= 96000 + 192000);
    const double clair = aigu(w.gauche, 24000, 90000), sourd = aigu(w.gauche, 110000, 280000);
    VERIFIER(clair > 3 * sourd && sourd > 0);
    rendre(p.en_trames({}, {}, std::uint8_t{1}), vers / "boucle.wav", false);
    const Wav b = lire_wav(vers / "boucle.wav");
    VERIFIER(b.bon && b.gauche.size() >= 2 * 192000 && aigu(b.gauche, 24000, 280000) < clair / 3);
}
