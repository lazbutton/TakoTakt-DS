// TakoTakt Atelier : le live dans le moteur entier, par ses messages. Ce qu'on tient s'entend sur tout ce qui sort, la
// console DS comprise ; rien n'en va au projet ni à l'export ; et la largeur de ce qui sort se dit à l'app.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>

#include "essai.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "moteur_lance.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "sequence/maquettes.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

namespace id = reg::id;
namespace geste = reg::geste;
constexpr std::uint8_t MORCEAU = 255, BASSE = 1, BATTERIE_ = 4;

// Le morceau des maquettes, à la scène qui joue tout ; « cote » : 1, l'Atelier ; 0, la console DS.
template <typename F>
void projet(double cote, F dire) {
    for (std::uint8_t t = 0; t < 5; t++) dire(msg::Reglage{t, 0, id::piste_cote, cote});
    dire_les_maquettes([&dire](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { dire(msg::Reglage{t, rang, i, v}); });
}

struct Scene : Regie {
    explicit Scene(double cote = 1) {
        dire(msg::ProjetDebut{});
        projet(cote, [this](const auto& m) { dire(m); });
        dire(msg::ProjetFin{});
        rendre(4);
    }
    void doser(std::uint8_t g, float d) { dire(msg::LiveDose{g, d}); }
    void regler(std::uint8_t t, std::uint16_t i, double v) { dire(msg::Reglage{t, 0, i, v}); }
    // Ce qui sort pendant tant de secondes.
    banc::Son ecouter(double secondes) {
        const std::size_t avant = g.size();
        rendre(static_cast<int>(secondes * 48000 / 512));
        return {{g.begin() + static_cast<std::ptrdiff_t>(avant), g.end()}, {d.begin() + static_cast<std::ptrdiff_t>(avant), d.end()}, 48000};
    }
};
double rms(const banc::Son& s) { return banc::niveaux(s.g).rms_db; }

}  // namespace

ESSAI(live_un_pad_change_ce_qui_sort_et_le_rend) {
    // Des deux côtés : le son de la console passe aussi par là.
    for (const double cote : {1.0, 0.0}) {
        Scene s(cote);
        s.dire(msg::Transport{1, 0});
        s.ecouter(0.5);
        const auto aigus = [](const banc::Son& x) { return banc::spectre({x.g.end() - 65536, x.g.end()}, 48000).pic(5000, 16000); };
        const double avant = aigus(s.ecouter(2));
        s.doser(geste::filtre, 0.9f);
        s.ecouter(0.2);
        const double ferme = aigus(s.ecouter(2));
        s.doser(geste::filtre, 0);
        s.ecouter(0.2);
        const double apres = aigus(s.ecouter(2));
        std::printf("    côté %.0f, au-dessus de 5 kHz : %.0f dB, fermé %.0f dB, rendu %.0f dB\n", cote, avant, ferme, apres);
        VERIFIER(ferme < avant - 40 && std::fabs(apres - avant) < 6);
    }
}

ESSAI(live_le_roulement_s_entend_meme_coupe) {
    for (const double cote : {1.0, 0.0}) {
        Scene s(cote);
        for (std::uint8_t t = 0; t < 5; t++) s.regler(t, id::tranche_muet, 1);
        s.dire(msg::Transport{1, 0});
        s.ecouter(1);
        VERIFIER(rms(s.ecouter(0.5)) < -90);
        s.doser(geste::roulement, 0.5f);
        s.ecouter(0.3);
        const double roule = rms(s.ecouter(1));
        // Une autre piste écoutée seule : le geste s'entend quand même, comme sur la DS (seq_roulement).
        s.regler(BASSE, id::tranche_solo, 1);
        s.doser(geste::break_, 0.5f);
        s.ecouter(0.5);
        const double seule = rms(s.ecouter(1));
        s.regler(BASSE, id::tranche_solo, 0);
        s.doser(geste::roulement, 0);
        s.ecouter(2);
        const double rendu = rms(s.ecouter(0.5));
        std::printf("    côté %.0f, tout coupé : le roulement %.0f dB ; la basse écoutée seule %.0f dB ; rendu %.0f dB\n", cote, roule, seule, rendu);
        VERIFIER(roule > -50 && rendu < -90);
        // Du côté DS, non : la console écarte elle-même la batterie dès qu'une autre piste est écoutée seule.
        VERIFIER(cote > 0 ? seule > -50 : seule < -90);
        VERIFIER(!s.bloquee && s.moteur->atelier().perdus() == 0);
    }
}

ESSAI(live_le_hachoir_laisse_passer_les_attaques) {
    // Un coup de caisse à chaque double croche, sur une piste que des effets retardent : haché, chacun garde son attaque.
    for (const double tempo : {87.3, 124.0, 174.0}) {
        const auto jouer = [tempo](float dose) {
            Scene s;
            for (std::uint8_t t = 0; t < 4; t++) s.regler(t, id::tranche_muet, 1);
            s.dire(msg::Reglage{MORCEAU, 0, id::morceau_tempo, tempo});
            for (std::uint16_t f = 0; f < 8; f++)
                for (std::uint16_t k = 0; k < 64; k++) s.dire(msg::Reglage{BATTERIE_, static_cast<std::uint16_t>(f * 64 + k), id::frappe_actif, f == 1 ? 1.0 : 0.0});
            s.dire(msg::Effet{BATTERIE_, 0, reg::code_module::limiteur});
            s.doser(geste::hachoir, dose);
            s.ecouter(0.2);
            s.dire(msg::Transport{1, 0});
            return s.ecouter(4).g;
        };
        const banc::Signal plein = jouer(0), hache = jouer(0.5f);
        const double pas = 60 * 48000 / tempo / 4;
        // La première attaque dit où tombe la grille ; l'énergie des dix millisecondes d'après, coup par coup.
        std::size_t premier = 0;
        while (premier < plein.size() && std::fabs(plein[premier]) < 0.01) premier++;
        double pire = 0;
        int coups = 0;
        for (double t = static_cast<double>(premier) + 4 * pas; t + pas < static_cast<double>(plein.size()); t += pas, coups++) {
            const auto i = static_cast<std::ptrdiff_t>(t);
            const auto energie = [i](const banc::Signal& s) { return banc::niveaux({s.begin() + i, s.begin() + i + 480}).rms_db; };
            pire = std::min(pire, energie(hache) - energie(plein));
        }
        std::printf("    %.1f BPM : %d attaques, %.1f dB de perdus au pire\n", tempo, coups, -pire);
        VERIFIER(coups > 15 && pire > -3);
        VERIFIER(banc::niveaux(hache).rms_db < banc::niveaux(plein).rms_db - 0.2);
    }
}

ESSAI(live_les_doses_passent_d_un_projet_a_l_autre) {
    Scene s;
    s.doser(geste::filtre, 1);
    s.doser(geste::break_, 1);
    s.dire(msg::ProjetDebut{});
    projet(1, [&s](const auto& m) { s.dire(m); });
    s.dire(msg::ProjetFin{});
    s.dire(msg::Transport{1, 0});
    const std::size_t premier = s.espion->nombre;
    const banc::Son x = s.ecouter(3);
    VERIFIER(rms(x) > -60 && banc::spectre({x.g.end() - 65536, x.g.end()}, 48000).pic(5000, 16000) < -80);
    for (std::size_t i = premier; i < s.espion->nombre; i++) {
        const Evenement& e = s.espion->vus[i].e;
        VERIFIER(!(e.sorte == atelier::Sorte::Frappe && e.rang == 0) && !(e.sorte == atelier::Sorte::NoteJouee && e.tranche == BASSE));
    }
}

ESSAI(live_au_repos_le_moteur_sonne_comme_avant) {
    // Tous les gestes pris et rendus à l'arrêt, puis le morceau : au bit près celui d'un moteur où rien ne s'est passé.
    const auto jouer = [](bool gestes) {
        Scene s;
        for (std::uint8_t g = 0; gestes && g < reg::geste::NOMBRE; g++) s.doser(g, 0.6f);
        s.ecouter(0.5);
        for (std::uint8_t g = 0; g < reg::geste::NOMBRE; g++) s.doser(g, 0);
        s.ecouter(4);
        s.dire(msg::Transport{1, 0});
        return s.ecouter(3);
    };
    const banc::Son sans = jouer(false), avec = jouer(true);
    VERIFIER(rms(sans) > -40 && sans.g == avec.g && sans.d == avec.d);
}

// ---- Le moteur lancé pour de vrai.

ESSAI(live_la_largeur_de_ce_qui_sort) {
    // Un son tenu : d'un seul côté, rien de commun ; au centre, tout ; élargi par le milieu retardé, bien moins ; tourné
    // d'un demi-tour, les deux voies se contredisent.
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    app.envoyer(msg::ProjetDebut{});
    app.envoyer(msg::ProjetFin{});
    const auto attendre = [&app](const char* quoi, float bas, float haut) {
        msg::Largeur m;
        const bool vu = app.guetter(m, [=](const msg::Largeur& x) { return x.commun >= bas && x.commun <= haut; });
        std::printf("    %-24s %.2f\n", quoi, static_cast<double>(m.commun));
        VERIFIER(vu);
    };
    app.envoyer(msg::Reglage{0, 0, id::tranche_pano, -100});
    app.envoyer(msg::Note{0, 60, 110});
    attendre("d'un seul côté", -0.02f, 0.02f);
    app.envoyer(msg::Reglage{0, 0, id::tranche_pano, 0});
    attendre("au centre", 0.99f, 1);
    app.envoyer(msg::Effet{0, 0, reg::code_module::largeur});
    app.envoyer(msg::Reglage{0, 0, id::largeur_decalage, 12});
    app.envoyer(msg::Reglage{0, 0, id::largeur_largeur, 200});
    attendre("élargi", -0.9f, 0.7f);
    // Le silence : les mêmes.
    app.envoyer(msg::Note{0, 60, 0});
    attendre("le silence", 1, 1);
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}

ESSAI(live_ne_s_exporte_pas_et_le_16_bits) {
    Dossier d;
    Moteur moteur;
    App app;
    VERIFIER(moteur.lancer() && app.connecter(moteur.chemin) && app.saluer());
    lien::ProjetDit p;
    app.envoyer(msg::ProjetDebut{});
    projet(1, [&](const auto& m) {
        app.envoyer(m);
        p.noter(m);
    });
    app.envoyer(msg::ProjetFin{});
    // Tout est tenu pendant l'export, et le métronome bat : le fichier est celui du projet.
    for (std::uint8_t g = 0; g < reg::geste::NOMBRE; g++) app.envoyer(msg::LiveDose{g, 1});
    app.envoyer(msg::Metronome{1, 1, 1});
    app.envoyer(msg::Transport{1, 0});
    msg::ExportFini f;
    const auto comparer = [&](std::uint8_t format, outils::FormatWav wav) {
        app.envoyer(msg::Exporter{d / "app.wav", 0, format, 0, 2});
        VERIFIER(app.guetter(f) && f.ok == 1);
        outils::Rendu quoi;
        quoi.format = wav;
        quoi.mesures = 2;
        outils::Rendus faits;
        std::string pourquoi;
        VERIFIER(outils::rendre_projet(p.en_trames(), d / "seul.wav", quoi, faits, pourquoi));
        VERIFIER(octets_de(d / "app.wav").size() > 300000 && octets_de(d / "app.wav") == octets_de(d / "seul.wav"));
    };
    comparer(0, outils::FormatWav::entier24);
    comparer(2, outils::FormatWav::entier16);
    const Wav w = lire_wav(d / "app.wav");
    VERIFIER(w.bon && w.bits == 16 && w.format == 1);
    // Un geste qui n'existe pas : noté, jamais une erreur.
    constexpr std::uint8_t PERSONNE = reg::geste::NOMBRE;
    app.envoyer(msg::LiveDose{PERSONNE, 1});
    msg::Ignore i;
    VERIFIER(app.guetter(i) && i.quoi == 1 && i.rang == PERSONNE && i.id == 6300);
    app.envoyer(msg::AuRevoir{});
    VERIFIER(moteur.attendre_fin() == 0);
}
