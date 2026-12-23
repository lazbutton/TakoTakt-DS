// TakoTakt Atelier : couper et écouter seul un retour, couper le général (S88). Ce qui s'entend dans chaque cas, au
// niveau près ; la queue qui se tait et revient ; ce qu'on rend comme si l'on n'y avait pas touché, au bit près ; aucun
// claquement, le pire de trente gestes ; la console, le live, l'app et l'export, qui suivent la même règle.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "lien/projet.h"
#include "lien/regie.h"
#include "mesures/banc.h"
#include "noyau/atelier.h"
#include "outils/lecture.h"
#include "outils/rendre.h"
#include "sequence/maquettes.h"

using namespace atelier;
using namespace atelier::essais;
using lien::ProjetDit;

namespace {

namespace id = reg::id;
using LeMoteur = ::atelier::Atelier;
constexpr double VISEE_DB = -70;
const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

struct Geste {
    int tranche;
    const char* reglage;
};
constexpr Geste ECHO_COUPE{RETOUR_ECHO, "tranche.muet"}, REVERBE_COUPEE{RETOUR_REVERBE, "tranche.muet"}, ECHO_SEUL{RETOUR_ECHO, "tranche.solo"},
    REVERBE_SEULE{RETOUR_REVERBE, "tranche.solo"}, GENERAL_COUPE{GENERAL, "tranche.muet"}, GENERAL_SEUL{GENERAL, "tranche.solo"};

// Deux notes tenues, un sinus chacune, sur deux pistes qui envoient tout aux deux retours : leur son à 1, l'écho à 0,1,
// la réverbe à 0,01. Le niveau d'une note dit donc par où elle passe.
void deux_notes(banc::Etabli& e) {
    for (int t = 0; t < 2; t++) {
        e.regler(t, "tranche.envoi_echo", 100);
        e.regler(t, "tranche.envoi_reverbe", 100);
    }
    e.regler(RETOUR_ECHO, "tranche.volume", -20);
    e.regler(RETOUR_REVERBE, "tranche.volume", -40);
    e.note(0, 45, 127);
    e.note(1, 57, 127);
    e.rendre(0.2);
}
double part(const banc::Son& s, double hz) { return std::pow(10.0, banc::raie_db(s.g, 48000, hz) / 20); }

// Le plus haut qu'on voie entre 3,5 et 20 kHz, par fenêtres de 43 ms : un claquement sous un son grave.
double la_haut(const banc::Signal& s) {
    constexpr std::size_t N = 2048, PAS = 512;
    double pire = banc::SILENCE_DB;
    for (std::size_t i = 0; i + N <= s.size(); i += PAS) {
        const banc::Signal bout(s.begin() + static_cast<std::ptrdiff_t>(i), s.begin() + static_cast<std::ptrdiff_t>(i + N));
        pire = std::max(pire, banc::spectre(bout, 48000).pic(3500, 20000));
    }
    return pire;
}

// Le général seul, le son de la console à son entrée.
struct ParLaConsole {
    LeMoteur m;
    std::size_t t = 0;
    explicit ParLaConsole(bool live = false) : m(OptionsAtelier{48000, 0, 1, true, false, live}) {}
    void regler(const Geste& g, double v) { m.regler(static_cast<std::uint8_t>(g.tranche), 0, reg::trouver(std::string_view(g.reglage))->code, v); }
    banc::Signal passer(double secondes, double amplitude = 0.5) {
        const std::size_t n = static_cast<std::size_t>(secondes * 48000) / TOUR * TOUR;
        std::vector<double> x(2 * n);
        for (std::size_t i = 0; i < n; i++, t++) x[2 * i] = x[2 * i + 1] = amplitude * std::sin(2 * std::numbers::pi * 208 * static_cast<double>(t) / 48000);
        m.ajouter(x.data(), n);
        m.ramasser();
        banc::Signal g(n);
        for (std::size_t i = 0; i < n; i++) g[i] = x[2 * i];
        return g;
    }
};
double crete(const banc::Signal& s) { return banc::niveaux(s).crete_db; }

// Le geste fait, puis rendu, trente fois : jamais au même endroit de l'onde.
double claque(const std::function<void(double)>& faire, const std::function<banc::Signal(double)>& suite) {
    const int fois = banc::sous_sanitaire() ? 4 : 30;
    double pire = banc::SILENCE_DB;
    suite(0.2);
    for (int k = 0; k < fois; k++) {
        banc::Signal s = suite(0.05 + 0.0013 * (k % 7));
        for (const double v : {1.0, 0.0}) {
            faire(v);
            const banc::Signal x = suite(0.1);
            s.insert(s.end(), x.begin(), x.end());
        }
        pire = std::max(pire, la_haut(s));
    }
    return pire;
}

banc::Son lu(const std::string& chemin) {
    Wav w = lire_wav(chemin);
    VERIFIER(w.bon);
    return {w.gauche, w.droite, static_cast<double>(w.frequence)};
}

// Le morceau des maquettes dans le moteur entier, mené par ses messages ; « cote » : 1, l'Atelier ; 0, la console DS.
struct Scene : Regie {
    explicit Scene(double cote) {
        dire(msg::ProjetDebut{});
        for (std::uint8_t t = 0; t < 5; t++) {
            dire(msg::Reglage{t, 0, id::piste_cote, cote});
            dire(msg::Reglage{t, 0, id::tranche_envoi_echo, t < 4 ? 10.0 : 0.0});
        }
        dire_les_maquettes([this](std::uint8_t t, std::uint16_t rang, std::uint16_t i, double v) { dire(msg::Reglage{t, rang, i, v}); });
        dire(msg::ProjetFin{});
        rendre(4);
    }
    void regler(int t, std::uint16_t i, double v) { dire(msg::Reglage{static_cast<std::uint8_t>(t), 0, i, v}); }
    double ecouter(double secondes) {
        const auto avant = static_cast<std::ptrdiff_t>(g.size());
        rendre(static_cast<int>(secondes * 48000 / 512));
        return banc::niveaux({g.begin() + avant, g.end()}).rms_db;
    }
};

}  // namespace

ESSAI(couper_ce_qui_s_entend_dans_chaque_cas) {
    struct Cas {
        const char* quoi;
        std::vector<Geste> gestes;
        double premiere, seconde;
    };
    const Geste premiere_seule{0, "tranche.solo"}, seconde_coupee{1, "tranche.muet"};
    const std::vector<Cas> cas = {
        {"rien", {}, 1.11, 1.11},
        {"l'écho coupé", {ECHO_COUPE}, 1.01, 1.01},
        {"la réverbe coupée", {REVERBE_COUPEE}, 1.10, 1.10},
        {"les deux coupés", {ECHO_COUPE, REVERBE_COUPEE}, 1.00, 1.00},
        {"l'écho seul", {ECHO_SEUL}, 0.10, 0.10},
        {"l'écho seul, et coupé", {ECHO_SEUL, ECHO_COUPE}, 0.10, 0.10},
        {"les deux seuls", {ECHO_SEUL, REVERBE_SEULE}, 0.11, 0.11},
        {"l'écho seul, une piste coupée", {ECHO_SEUL, seconde_coupee}, 0.10, 0},
        {"une piste seule", {premiere_seule}, 1.11, 0},
        {"une piste et l'écho seuls", {premiere_seule, ECHO_SEUL}, 1.10, 0},
        {"une piste seule, l'écho coupé", {premiere_seule, ECHO_COUPE}, 1.01, 0},
        {"le général coupé", {GENERAL_COUPE}, 0, 0},
        {"le général coupé, l'écho seul", {GENERAL_COUPE, ECHO_SEUL}, 0, 0},
        {"le général seul", {GENERAL_SEUL}, 1.11, 1.11},
    };
    banc::Etabli e({48000, 0, true, 1}), temoin({48000, 0, true, 1});
    deux_notes(e);
    deux_notes(temoin);
    for (const Cas& c : cas) {
        for (const Geste& g : c.gestes) e.regler(g.tranche, g.reglage, 1);
        e.rendre(0.05);
        const banc::Son s = e.rendre(0.4);
        const double a = part(s, 110), b = part(s, 220);
        std::printf("    %-32s %.3f et %.3f\n", c.quoi, a, b);
        VERIFIER_PROCHE(a, c.premiere, 0.002);
        VERIFIER_PROCHE(b, c.seconde, 0.002);
        // Rendu, plus rien n'en reste, au bit près.
        for (const Geste& g : c.gestes) e.regler(g.tranche, g.reglage, 0);
        e.rendre(0.05);
        const banc::Son rendu = e.rendre(0.1);
        temoin.rendre(0.05);
        temoin.rendre(0.4);
        temoin.rendre(0.05);
        VERIFIER(banc::empreinte(rendu) == banc::empreinte(temoin.rendre(0.1)));
    }
}

ESSAI(couper_un_retour_tait_sa_queue) {
    // Un écho qui n'en finit pas, la note relâchée depuis longtemps. Coupé, plus rien ; rendu, la queue en est là où elle
    // en serait : l'effet a continué de tourner.
    for (const Geste& g : {ECHO_COUPE, REVERBE_COUPEE, REVERBE_SEULE, ECHO_SEUL}) {
        banc::Etabli e, temoin;
        for (banc::Etabli* x : {&e, &temoin}) {
            const int retour = g.tranche;
            VERIFIER(x->effet(retour, 0, retour == RETOUR_ECHO ? "echo" : "reverbe"));
            x->regler(0, retour == RETOUR_ECHO ? "tranche.envoi_echo" : "tranche.envoi_reverbe", 100);
            x->note(0, 57, 127);
            x->rendre(0.3);
            x->relacher(0, 57);
            x->rendre(0.7);
        }
        const bool coupe = std::string(g.reglage) == "tranche.muet";
        e.regler(g.tranche, g.reglage, 1);
        e.rendre(0.05);
        temoin.rendre(0.05);
        const banc::Son tenu = e.rendre(0.3), plein = temoin.rendre(0.3);
        VERIFIER(crete(plein.g) > -60);
        if (coupe) VERIFIER(crete(tenu.g) <= banc::SILENCE_DB);
        else VERIFIER(banc::nul_db(plein.g, tenu.g) < -100);        // la note est finie : seule sa queue sonnait
        e.regler(g.tranche, g.reglage, 0);
        e.rendre(0.05);
        temoin.rendre(0.05);
        VERIFIER(banc::empreinte(e.rendre(0.3)) == banc::empreinte(temoin.rendre(0.3)));
    }
}

ESSAI(couper_un_projet_s_ouvre_deja_coupe) {
    // Aucun fondu au départ : la première trame est déjà muette.
    for (const Geste& g : {GENERAL_COUPE, ECHO_SEUL}) {
        ParLaConsole c;
        c.regler(g, 1);
        VERIFIER(crete(c.passer(0.1)) <= banc::SILENCE_DB);
    }
}

ESSAI(couper_ne_claque_pas) {
    double pire = banc::SILENCE_DB;
    const auto noter = [&pire](const char* quoi, double db) {
        std::printf("    %-40s %.0f dB\n", quoi, db);
        pire = std::max(pire, db);
    };
    // Un sinus grave tenu, sur une piste qui envoie tout.
    for (const auto& [quoi, g] : {std::pair{"l'écho coupé", ECHO_COUPE}, std::pair{"la réverbe coupée", REVERBE_COUPEE}, std::pair{"l'écho seul", ECHO_SEUL},
                                  std::pair{"la réverbe seule", REVERBE_SEULE}, std::pair{"le général coupé", GENERAL_COUPE}}) {
        banc::Etabli e({48000, 0, true, 1});
        for (const char* envoi : {"tranche.envoi_echo", "tranche.envoi_reverbe"}) e.regler(0, envoi, 100);
        e.note(0, 45, 127);
        noter(quoi, claque([&e, &g](double v) { e.regler(g.tranche, g.reglage, v); }, [&e](double s) { return e.rendre(s).g; }));
    }
    // La console, par le vrai général.
    for (const auto& [quoi, g] : {std::pair{"la console, l'écho seul", ECHO_SEUL}, std::pair{"la console, le général coupé", GENERAL_COUPE}}) {
        ParLaConsole c;
        noter(quoi, claque([&c, &g](double v) { c.regler(g, v); }, [&c](double s) { return c.passer(s); }));
    }
    std::printf("    le pire : %.0f dB\n", pire);
    VERIFIER(pire < VISEE_DB);
}

ESSAI(couper_la_console_suit_les_pistes) {
    ParLaConsole c, temoin;
    c.passer(0.2);
    temoin.passer(0.2);
    // Un retour coupé ne la regarde pas : pas un bit ne change.
    c.regler(ECHO_COUPE, 1);
    c.regler(REVERBE_COUPEE, 1);
    VERIFIER(c.passer(0.3) == temoin.passer(0.3));
    // Écouté seul, il la fait taire, sauf si une piste l'est aussi.
    c.regler(ECHO_SEUL, 1);
    c.passer(0.05);
    VERIFIER(crete(c.passer(0.2)) <= banc::SILENCE_DB && !c.m.entend_la_console());
    c.regler({2, "tranche.solo"}, 1);
    c.passer(0.05);
    VERIFIER_PROCHE(crete(c.passer(0.2)), banc::en_db(0.5), 0.01);
    c.regler(GENERAL_COUPE, 1);
    c.passer(0.05);
    VERIFIER(crete(c.passer(0.2)) <= banc::SILENCE_DB);
}

ESSAI(couper_le_general_coupe_aussi_le_live) {
    // L'Infini garde ce qui passait, et le rejoue sans fin : le général coupé, on ne l'entend plus ; rendu, il est là.
    ParLaConsole c(true);
    c.passer(0.5);
    c.m.doser(reg::geste::infini, 1);
    c.passer(2);
    c.passer(1, 0);
    VERIFIER(crete(c.passer(0.5, 0)) > -30);
    c.regler(GENERAL_COUPE, 1);
    c.passer(0.05, 0);
    VERIFIER(crete(c.passer(0.5, 0)) <= banc::SILENCE_DB);
    c.regler(GENERAL_COUPE, 0);
    c.passer(0.05, 0);
    VERIFIER(crete(c.passer(0.5, 0)) > -30);
}

ESSAI(couper_dans_le_moteur_entier) {
    for (const double cote : {1.0, 0.0}) {
        Scene s(cote);
        std::vector<msg::Jouent> jouent;
        s.noter_les(jouent);
        s.dire(msg::Transport{1, 0});
        s.ecouter(1);
        const double plein = s.ecouter(1);
        jouent.clear();
        // Le rang d'un retour est celui d'un fût parmi les cibles d'une scène : le couper n'en coupe aucun.
        for (int t = RETOUR_ECHO; t <= GENERAL; t++) s.regler(t, id::tranche_muet, 1);
        s.ecouter(0.2);
        const double coupe = s.ecouter(0.5);
        VERIFIER(jouent.empty());
        for (int t = RETOUR_ECHO; t <= GENERAL; t++) s.regler(t, id::tranche_muet, 0);
        s.ecouter(0.2);
        const double rendu = s.ecouter(1);
        VERIFIER(jouent.empty());
        // L'écho seul, à un dixième : ce que les pistes de l'Atelier lui envoient ; de la console, rien, son écho compris.
        s.regler(RETOUR_ECHO, id::tranche_solo, 1);
        s.ecouter(0.3);
        const double seul = s.ecouter(1);
        // Un roulement du live passe quand même, du côté Atelier : l'écho presque fermé, c'est la caisse qu'on entend.
        s.regler(RETOUR_ECHO, id::tranche_volume, -40);
        s.ecouter(0.3);
        const double bas = s.ecouter(0.5);
        s.dire(msg::LiveDose{reg::geste::roulement, 0.5f});
        s.ecouter(0.3);
        const double roule = s.ecouter(1);
        std::printf("    côté %.0f : %.0f dB ; le général coupé %.0f ; rendu %.0f ; l'écho seul %.0f, baissé %.0f ; avec le roulement %.0f\n", cote, plein, coupe, rendu,
                    seul, bas, roule);
        VERIFIER(plein > -40 && coupe < -150 && std::fabs(rendu - plein) < 6);
        VERIFIER(cote > 0 ? seul > -60 && seul < plein - 3 && roule > bas + 20 : seul < -150 && roule < -150);
        VERIFIER(!s.bloquee && s.moteur->atelier().perdus() == 0);
    }
}

ESSAI(couper_un_sds_seul_s_ecoute_quand_meme) {
    // Importer fait entendre un fichier de la DS : le retour que le projet ouvert écoutait seul ne l'en empêche pas.
    Scene s(1);
    s.regler(RETOUR_ECHO, id::tranche_solo, 1);
    s.ecouter(0.1);
    s.dire(msg::DsProjet{{octets_de(DEMO)}});
    s.dire(msg::Transport{1, 0});
    s.ecouter(0.5);
    VERIFIER(s.ecouter(1) > -50);
}

ESSAI(couper_l_export_suit) {
    // Les deux côtés (l'arpège à la DS), limiteur coupé : la somme des fichiers est le morceau.
    Dossier d;
    ProjetDit p = ProjetDit::depuis_ds(octets_de(DEMO));
    for (std::uint8_t t = 0; t < 5; t++) p.noter(msg::Reglage{t, 0, id::piste_cote, t == 2 ? 0.0 : 1.0});
    p.noter(msg::Effet{RETOUR_ECHO, 0, reg::code_module::fx_filtre});
    p.noter(msg::Reglage{0, 0, id::tranche_envoi_echo, 60});
    p.noter(msg::Reglage{1, 0, id::tranche_envoi_reverbe, 60});
    p.noter(msg::Reglage{GENERAL, 0, id::general_limiteur, 0});
    int k = 0;
    const auto rendre = [&](ProjetDit projet, std::vector<std::pair<int, std::uint16_t>> gestes) {
        for (const auto& [t, i] : gestes) projet.noter(msg::Reglage{static_cast<std::uint8_t>(t), 0, i, 1});
        struct {
            banc::Son tout, somme;
            std::vector<std::string> noms;
        } r;
        outils::Rendu quoi;
        quoi.format = outils::FormatWav::flottant32;
        quoi.mesures = 2;
        const std::string n = d / std::to_string(k++);
        outils::Rendus faits;
        std::string pourquoi;
        if (!outils::rendre_projet(projet.en_trames(), n + ".wav", quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
        r.tout = lu(n + ".wav");
        quoi.pistes = true;
        if (!outils::rendre_projet(projet.en_trames(), n, quoi, faits, pourquoi)) echec(__FILE__, __LINE__, pourquoi);
        r.somme = {banc::silence(r.tout.g.size()), banc::silence(r.tout.g.size()), 48000};
        for (const std::string& f : faits.fichiers) {
            r.noms.push_back(f.substr(f.rfind('/') + 1, 1));
            const banc::Son x = lu(f);
            for (std::size_t i = 0; i < std::min(x.g.size(), r.somme.g.size()); i++) r.somme.g[i] += x.g[i];
        }
        return r;
    };
    using Noms = std::vector<std::string>;
    const auto plein = rendre(p, {});
    VERIFIER((plein.noms == Noms{"1", "2", "3", "4", "5", "6", "7"}) && banc::nul_db(plein.tout.g, plein.somme.g) < -100);
    // Un retour coupé n'a plus son fichier. (L'écho de la console, lui, est à la piste de la DS : il reste, sous le même nom.)
    const auto sans_reverbe = rendre(p, {{RETOUR_REVERBE, id::tranche_muet}});
    VERIFIER((sans_reverbe.noms == Noms{"1", "2", "3", "4", "5", "6"}) && banc::nul_db(sans_reverbe.tout.g, sans_reverbe.somme.g) < -100);
    VERIFIER(banc::nul_db(plein.tout.g, sans_reverbe.tout.g) > -60);
    ProjetDit atelier_seul = p;
    atelier_seul.noter(msg::Reglage{2, 0, id::piste_cote, 1});
    const auto sans_echo = rendre(atelier_seul, {{RETOUR_ECHO, id::tranche_muet}});
    VERIFIER((sans_echo.noms == Noms{"1", "2", "3", "4", "5", "7"}) && banc::nul_db(sans_echo.tout.g, sans_echo.somme.g) < -100);
    // Écouté seul : son fichier, et aucun autre, la console comprise.
    const auto echo = rendre(p, {{RETOUR_ECHO, id::tranche_solo}});
    VERIFIER(echo.noms == Noms{"6"} && crete(echo.tout.g) > -60 && banc::nul_db(echo.tout.g, echo.somme.g) < -100);
    // Une piste et un retour seuls : les deux.
    const auto deux = rendre(p, {{0, id::tranche_solo}, {RETOUR_ECHO, id::tranche_solo}});
    VERIFIER((deux.noms == Noms{"1", "6"}) && banc::nul_db(deux.tout.g, deux.somme.g) < -100);
    // Le général coupé : un morceau muet, de la même durée au moins ; les pistes, prises avant lui, ne changent pas.
    const auto muet = rendre(p, {{GENERAL, id::tranche_muet}});
    VERIFIER(crete(muet.tout.g) <= banc::SILENCE_DB && muet.tout.g.size() >= static_cast<std::size_t>(2 * 48000));
    VERIFIER(muet.noms == plein.noms);
}

ECOUTE(couper_un_retour) {
    // Une note qui part dans l'écho : deux secondes, l'écho coupé une seconde, rendu, puis écouté seul.
    banc::Etabli e;
    e.effet(RETOUR_ECHO, 0, "echo");
    e.regler(0, "tranche.envoi_echo", 80);
    banc::Son s;
    const auto suite = [&](double secondes) {
        const banc::Son x = e.rendre(secondes);
        s.g.insert(s.g.end(), x.g.begin(), x.g.end());
        s.d.insert(s.d.end(), x.d.begin(), x.d.end());
    };
    for (const Geste& g : {Geste{RETOUR_ECHO, "tranche.volume"}, ECHO_COUPE, ECHO_SEUL}) {
        const bool rien = std::string(g.reglage) == "tranche.volume";
        if (!rien) e.regler(g.tranche, g.reglage, 1);
        for (int k = 0; k < 3; k++) {
            e.note(0, 57 + 3 * k, 110);
            suite(0.2);
            e.relacher(0, 57 + 3 * k);
            suite(0.5);
        }
        if (!rien) e.regler(g.tranche, g.reglage, 0);
        suite(1);
    }
    banc::ecouter("mixage", "couper-un-retour", s);
}
