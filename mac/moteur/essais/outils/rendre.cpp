// TakoTakt Atelier : le rendu hors ligne et l'écriture WAV.
#include <algorithm>
#include <cmath>
#include <csignal>
#include <cstdint>
#include <fstream>
#include <string>
#include <vector>

#include <sys/stat.h>
#include <unistd.h>

#include "ds/console.h"
#include "ds/outils_ds.h"
#include "ds/reechantillonneur.h"
#include "essai.h"
#include "lien/projet.h"
#include "outils/lecture.h"
#include "outils/rendre.h"

using namespace atelier;
using namespace atelier::essais;
using namespace atelier::outils;

namespace {

const std::string DEMO = std::string(ATELIER_VECTEURS) + "/import/demo.sds";

double ecart_max(const std::vector<double>& a, const std::vector<double>& b) {
    double e = a.size() == b.size() ? 0 : 1e9;
    for (std::size_t i = 0; i < std::min(a.size(), b.size()); i++) e = std::max(e, std::fabs(a[i] - b[i]));
    return e;
}

}  // namespace

ESSAI(wav_les_deux_formats) {
    Dossier d;
    const std::vector<double> g = {0, 0.5, -0.5, 1.0 / 8388608, 0.123456789, -1, 1, 1.5, -2}, dr = {0.25, 0, 0, 0, 0, 0, 0, 0, 0};
    std::string pourquoi;
    for (FormatWav f : {FormatWav::entier24, FormatWav::flottant32}) {
        const std::string chemin = d / "x.wav";
        {
            EcritureWav w;
            VERIFIER(w.ouvrir(chemin, 44100, f, pourquoi));
            VERIFIER(w.ecrire(g.data(), dr.data(), g.size()));
            VERIFIER(w.terminer(pourquoi));
            VERIFIER(w.trames() == g.size() && w.crete() == 2);
            // Ce qui dépasse est coupé en 24 bits, et gardé en flottants. (Le 1 tout rond n'existe pas en
            // 24 bits : il y perd un dernier chiffre.)
            VERIFIER(w.ecretees() == (f == FormatWav::entier24 ? 3u : 0u));
        }
        Wav lu = lire_wav(chemin);
        VERIFIER(lu.bon && lu.frequence == 44100 && lu.canaux == 2);
        VERIFIER(lu.format == (f == FormatWav::entier24 ? 1u : 3u) && lu.bits == (f == FormatWav::entier24 ? 24u : 32u));
        VERIFIER(lu.gauche.size() == g.size() && lu.droite[0] == 0.25);
        for (std::size_t i = 0; i < std::min(g.size(), lu.gauche.size()); i++)
            VERIFIER_PROCHE(lu.gauche[i], f == FormatWav::entier24 ? std::clamp(g[i], -1.0, 8388607.0 / 8388608) : g[i], 6.1e-8);
    }
    // Pas terminé, il ne laisse rien et n'abîme pas celui d'avant.
    std::vector<std::uint8_t> avant = octets_de(d / "x.wav");
    {
        EcritureWav w;
        VERIFIER(w.ouvrir(d / "x.wav", 48000, FormatWav::entier24, pourquoi));
        w.ecrire(g.data(), dr.data(), g.size());
    }
    VERIFIER(octets_de(d / "x.wav") == avant);
    VERIFIER_TEXTE(d.liste(), "x.wav");
    EcritureWav w;
    VERIFIER(!w.ouvrir("/nulle/part/x.wav", 48000, FormatWav::entier24, pourquoi) && !pourquoi.empty());
}

// Un lien posé d'avance sous le nom du fichier provisoire (un dossier partagé, un disque prêté) : l'export n'écrit pas
// là où il mène.
ESSAI(wav_n_ecrit_pas_a_travers_un_lien) {
    Dossier d;
    const std::string prive = d / "prive.txt", chemin = d / "x.wav", partiel = chemin + "." + std::to_string(getpid()) + ".partiel";
    std::ofstream(prive) << "à moi";
    VERIFIER(symlink(prive.c_str(), partiel.c_str()) == 0);
    const std::vector<double> son(100, 0.5);
    std::string pourquoi;
    EcritureWav w;
    VERIFIER(w.ouvrir(chemin, 48000, FormatWav::entier24, pourquoi) && w.ecrire(son.data(), son.data(), son.size()) && w.terminer(pourquoi));
    const std::vector<std::uint8_t> reste = octets_de(prive);
    VERIFIER(std::string(reste.begin(), reste.end()) == "à moi");
    VERIFIER(lire_wav(chemin).bon);
    VERIFIER_TEXTE(d.liste(), "prive.txt,x.wav");
}

ESSAI(rendre_la_demo) {
    // Le fichier est la console DS, passée au rééchantillonneur, et rien d'autre.
    Dossier d;
    const std::vector<std::uint8_t> sds = octets_de(DEMO);
    Rendus faits;
    std::string pourquoi;
    double part = 0;
    bool monte = true;
    Rendu quoi;
    quoi.format = FormatWav::flottant32;
    VERIFIER(rendre(sds, d / "demo.wav", quoi, faits, pourquoi, [&](double p) {
        monte = monte && p >= part && p <= 1;
        part = p;
        return true;
    }));
    VERIFIER(monte && part > 0.9 && faits.mesures == 4 && faits.fichiers.size() == 1);
    Wav w = lire_wav(d / "demo.wav");
    VERIFIER(w.bon && w.frequence == 48000 && w.bits == 32);
    std::vector<double> g, dr;
    {
        ds::ConsoleDS c;
        VERIFIER(c.charger(sds));
        c.lire(0);
        const std::uint64_t arret = c.bloc_de_la_mesure(4);
        std::vector<std::int16_t> brut = blocs(c, arret);
        VERIFIER(static_cast<int>(c.place().pas) == 63);        // le dernier pas de la quatrième mesure…
        c.arreter();
        while (!c.au_repos()) {
            std::vector<std::int16_t> b = blocs(c, 1);
            brut.insert(brut.end(), b.begin(), b.end());
        }
        brut.resize(brut.size() + 2 * 200);                     // … et ce que le filtre attend encore
        // Rien de la mesure d'après n'y est : le cœur seul, arrêté au même bloc, rend le même son.
        std::vector<std::int16_t> seul = temoin((brut.size() - 400) / 2 / ds::BLOC_DS, "", static_cast<long>(arret));
        VERIFIER(std::equal(seul.begin(), seul.end(), brut.begin()));
        ds::Reechantillonneur r(48000);
        g.resize(r.sorties_au_plus(brut.size() / 2));
        dr.resize(g.size());
        std::size_t n = r.passer(brut.data(), brut.size() / 2, g.data(), dr.data());
        VERIFIER(n >= w.gauche.size());
        g.resize(w.gauche.size());
        dr.resize(w.gauche.size());
    }
    VERIFIER(ecart_max(g, w.gauche) < 6e-8 && ecart_max(dr, w.droite) < 6e-8);
    VERIFIER(faits.crete > 0.5 && faits.ecretees == 0);
    VERIFIER_PROCHE(static_cast<double>(w.gauche.size()) / 48000, faits.secondes, 1e-9);
}

ESSAI(rendre_deux_fois_le_meme_fichier) {
    Dossier d;
    const std::string moteur = "'" + chemin_moteur() + "' --rendre '" + DEMO + "' '";
    for (const char* plus : {"", " --format 32 --frequence 96000", " --frequence 44100 --mesures 1"}) {
        VERIFIER(commander(moteur + (d / "a.wav") + "'" + plus, d).code == 0);
        VERIFIER(commander("'" + chemin_moteur() + "' --rendre - '" + (d / "b.wav") + "'" + plus + " < '" + DEMO + "'", d).code == 0);
        std::vector<std::uint8_t> a = octets_de(d / "a.wav");
        VERIFIER(a.size() > 100000 && a == octets_de(d / "b.wav"));
    }
    Wav w = lire_wav(d / "a.wav");
    VERIFIER(w.bon && w.frequence == 44100 && w.bits == 24);
}

ESSAI(rendre_la_console_seule_ou_le_projet_entier) {
    // « --ds » : la console seule, la référence. Sans rien : le projet comme l'app l'ouvre. « --messages » : le même,
    // dit par les trames du protocole, comme l'export de l'app.
    Dossier d;
    const std::vector<std::uint8_t> sds = octets_de(DEMO), trames = lien::ProjetDit::depuis_ds(sds).en_trames();
    const std::string moteur = "'" + chemin_moteur() + "' --rendre ";
    Rendus faits;
    std::string pourquoi;
    Rendu quoi;
    quoi.mesures = 1;
    VERIFIER(rendre(sds, d / "a.wav", quoi, faits, pourquoi));
    VERIFIER(commander(moteur + "'" + DEMO + "' '" + (d / "b.wav") + "' --ds --mesures 1", d).code == 0);
    VERIFIER(octets_de(d / "a.wav") == octets_de(d / "b.wav"));
    {
        std::ofstream f(d / "projet", std::ios::binary);
        f.write(reinterpret_cast<const char*>(trames.data()), static_cast<std::streamsize>(trames.size()));
    }
    VERIFIER(commander(moteur + "'" + DEMO + "' '" + (d / "c.wav") + "' --mesures 1", d).code == 0);
    VERIFIER(commander(moteur + "- '" + (d / "e.wav") + "' --messages --mesures 1 < '" + (d / "projet") + "'", d).code == 0);
    VERIFIER(octets_de(d / "c.wav").size() > 100000 && octets_de(d / "c.wav") == octets_de(d / "e.wav"));
    // Le même son que la console seule, à ses chances et à une frappe d'une trame près : le même niveau.
    const auto niveau = [&](const char* nom) {
        double e = 0;
        for (const double x : lire_wav(d / nom).gauche) e += x * x;
        return 10 * std::log10(e);
    };
    VERIFIER_PROCHE(niveau("a.wav"), niveau("c.wav"), 1);
    // Ni l'un ni l'autre : dit. Des octets qui ne sont pas des trames, une fréquence hors de l'export : aussi.
    VERIFIER(commander(moteur + "'" + DEMO + "' '" + (d / "x.wav") + "' --ds --messages", d).code == 2);
    VERIFIER(commander(moteur + "'" + DEMO + "' '" + (d / "x.wav") + "' --messages", d).code == 1);
    VERIFIER(commander(moteur + "'" + DEMO + "' '" + (d / "x.wav") + "' --frequence 192000", d).code == 1);
    VERIFIER_TEXTE(d.liste(), "a.wav,b.wav,c.wav,e.wav,projet");
}

ESSAI(rendre_les_pistes_separees) {
    Dossier d;
    const std::vector<std::uint8_t> sds = octets_de(DEMO);
    Rendus faits;
    std::string pourquoi;
    Rendu quoi;
    quoi.format = FormatWav::flottant32;
    quoi.pistes = true;
    VERIFIER(rendre(sds, d / "pistes", quoi, faits, pourquoi));
    VERIFIER_TEXTE(d.liste("pistes"), "1 Chords.wav,2 Bass.wav,3 Arp.wav,4 Melody.wav,5 Drums.wav");
    quoi.pistes = false;
    VERIFIER(rendre(sds, d / "tout.wav", quoi, faits, pourquoi));
    // Leur somme a le niveau du morceau. Pas son onde : la phase de départ des notes se tire voix par
    // voix, et une piste seule n'a pas les mêmes voix ; et la DS adoucit ce qui est fort dans le tout.
    Wav tout = lire_wav(d / "tout.wav");
    std::vector<double> somme(tout.gauche.size());
    for (int t = 0; t < ds::PISTES_DS; t++) {
        Wav w = lire_wav(d / ("pistes/" + std::to_string(t + 1) + " " + nom_de_tranche(t) + ".wav"));
        double e = 0;
        VERIFIER(w.bon);
        for (std::size_t i = 0; i < std::min(w.gauche.size(), somme.size()); i++) {
            somme[i] += w.gauche[i];
            e += w.gauche[i] * w.gauche[i];
        }
        VERIFIER(e > 1);
    }
    double a = 0, b = 0;
    for (std::size_t i = 0; i < somme.size(); i++) {
        a += somme[i] * somme[i];
        b += tout.gauche[i] * tout.gauche[i];
    }
    VERIFIER_PROCHE(10 * std::log10(a / b), 0, 0.5);
    // Une piste coupée n'a pas de fichier ; plus aucune, c'est une erreur.
    std::vector<std::uint8_t> coupe, muet;
    {
        ds::ConsoleDS c;
        c.charger(sds);
        c.couper(0, true);
        c.couper(4, true);
        coupe = c.projet();
        for (int t = 0; t < ds::PISTES_DS; t++) c.couper(t, true);
        muet = c.projet();
    }
    quoi.pistes = true;
    quoi.mesures = 1;
    VERIFIER(rendre(coupe, d / "trois", quoi, faits, pourquoi));
    VERIFIER_TEXTE(d.liste("trois"), "2 Bass.wav,3 Arp.wav,4 Melody.wav");
    VERIFIER(!rendre(muet, d / "aucune", quoi, faits, pourquoi) && pourquoi == "aucune piste ne joue");
    VERIFIER_TEXTE(d.liste("aucune"), "");
}

ESSAI(rendre_ce_qui_ne_se_peut_pas) {
    Dossier d;
    Rendus faits;
    std::string pourquoi;
    const std::vector<std::uint8_t> sds = octets_de(DEMO);
    VERIFIER(!rendre({}, d / "x.wav", {}, faits, pourquoi) && !pourquoi.empty());
    VERIFIER(!rendre(sds, "/nulle/part/x.wav", {}, faits, pourquoi) && pourquoi.find("/nulle/part/x.wav") == 0);
    Rendu fou;
    fou.frequence = 3;
    VERIFIER(!rendre(sds, d / "x.wav", fou, faits, pourquoi));
    // Abandonné en route : rien ne reste.
    VERIFIER(!rendre(sds, d / "x.wav", {}, faits, pourquoi, [](double p) { return p < 0.3; }));
    VERIFIER_TEXTE(d.liste(), "");
    const std::string moteur = "'" + chemin_moteur() + "' --rendre ";
    for (const char* mal : {"", "un.sds", "a.sds b.wav c.wav", "a.sds b.wav --format 20", "a.sds b.wav --frequence", "a.sds b.wav --frequence 12x",
                            "a.sds b.wav --mesures -1", "a.sds b.wav --rien"})
        VERIFIER(commander(moteur + mal, d).code == 2);
    VERIFIER(commander(moteur + "/nulle/part.sds '" + (d / "x.wav") + "'", d).code == 1);
    VERIFIER_TEXTE(d.liste(), "");
}

ESSAI(rendre_un_echo_sans_fin) {
    // Un écho au plus fort, qui durerait une minute : la fin arrive quand même, par un fondu.
    std::vector<std::uint8_t> sds = octets_a_changer(DEMO);
    sds[32 + 8] = 16;       // echo_temps
    sds[32 + 9] = 127;      // echo_retour
    sds[32] = 60;           // tempo
    Dossier d;
    Rendus faits;
    std::string pourquoi;
    Rendu quoi;
    quoi.mesures = 1;
    quoi.format = FormatWav::flottant32;
    VERIFIER(rendre(sds, d / "x.wav", quoi, faits, pourquoi));
    VERIFIER_PROCHE(faits.secondes, 4 + QUEUE_MAX_S, 0.01);
    Wav w = lire_wav(d / "x.wav");
    VERIFIER(w.gauche.size() > 110000);
    if (w.gauche.size() <= 110000) return;
    double avant = 0, fin = 0;
    for (std::size_t i = w.gauche.size() - 110000; i < w.gauche.size() - 60000; i++) avant = std::max(avant, std::fabs(w.gauche[i]));
    for (std::size_t i = w.gauche.size() - 48; i < w.gauche.size(); i++) fin = std::max(fin, std::fabs(w.gauche[i]));
    VERIFIER(avant > 1e-3 && fin < avant / 100);
}

ECOUTE(demo_ds) {
    // La démo par la console DS, à comparer à la vraie DS : un tour, puis chaque piste seule.
    std::string pourquoi;
    Rendus faits;
    VERIFIER(rendre(octets_de(DEMO), dossier_ecoute() + "/demo-ds.wav", {}, faits, pourquoi));
    std::printf("    %s : %.1f s, crête %.2f dB\n", faits.fichiers[0].c_str(), faits.secondes, 20 * std::log10(faits.crete));
    Rendu pistes;
    pistes.pistes = true;
    VERIFIER(rendre(octets_de(DEMO), dossier_ecoute() + "/demo-ds-pistes", pistes, faits, pourquoi));
}
