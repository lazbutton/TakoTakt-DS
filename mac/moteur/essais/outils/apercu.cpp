// TakoTakt Atelier : l'aperçu de la console (src/outils/apercu.c). Pour la démo, c'est la capture de
// l'essai d'interface de la DS, octet pour octet ; un autre projet donne son image à lui, un fichier
// abîmé n'en donne aucune, et rien ne fait tomber le programme (AddressSanitizer et UBSan compris).
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <ios>
#include <random>
#include <string>
#include <vector>

extern "C" {
#include "projet.h"
}

#include "essai.h"
#include "outils/lecture.h"

using namespace atelier::essais;

namespace {

const std::string DEMO = ATELIER_VECTEURS "/import/demo.sds";
// Deux écrans de 256 × 192 et 6 lignes entre eux, au double, en trois octets par pixel.
constexpr std::size_t LARGEUR = 512, HAUTEUR = 780;

std::string programme() { return chemin_moteur().substr(0, chemin_moteur().rfind('/')) + "/atelier-apercu"; }

Dit apercevoir(const std::string& sds, const std::string& png, const Dossier& d) {
    return commander("'" + programme() + "' '" + sds + "' '" + png + "'", d);
}

void ecrire(const std::string& chemin, const std::vector<std::uint8_t>& o) {
    std::ofstream f(chemin, std::ios::binary);
    f.write(reinterpret_cast<const char*>(o.data()), static_cast<std::streamsize>(o.size()));
}

std::vector<std::uint8_t> sds(const projet_t& p) {
    const auto* o = reinterpret_cast<const std::uint8_t*>(&p);
    return {o, o + sizeof p};
}

// Une image entière, de la bonne taille.
bool est_un_apercu(const std::vector<std::uint8_t>& o) {
    if (o.size() < LARGEUR * HAUTEUR * 3 || std::memcmp(&o[1], "PNG", 3) != 0) return false;
    auto u = [&o](std::size_t i) { return static_cast<std::size_t>(o[i] << 24 | o[i + 1] << 16 | o[i + 2] << 8 | o[i + 3]); };
    return u(16) == LARGEUR && u(20) == HAUTEUR && std::memcmp(&o[o.size() - 8], "IEND", 4) == 0;
}

}  // namespace

ESSAI(apercu_de_la_demo_est_la_capture_de_la_ds) {
    Dossier d;
    Dit r = apercevoir(DEMO, d / "pas.png", d);
    VERIFIER(r.code == 0);
    VERIFIER_TEXTE(r.sortie + r.erreur, "");
    VERIFIER(est_un_apercu(octets_de(d / "pas.png")));
    r = commander("cd '" + d.chemin + "' && shasum -a 256 -c '" ATELIER_VECTEURS "/apercu/pas.sha256'", d);
    VERIFIER_TEXTE(r.sortie, "pas.png: OK\n");
}

ESSAI(apercu_d_un_autre_projet) {
    Dossier d;
    projet_t p;
    projet_defaut(&p);
    p.tempo = 97;
    p.pistes[0].longueur = 64;
    p.horloge = 1;
    p.pistes[0].pas[1].on = 1;
    ecrire(d / "autre.sds", sds(p));
    VERIFIER(apercevoir(d / "autre.sds", d / "1.png", d).code == 0);
    VERIFIER(apercevoir(d / "autre.sds", d / "2.png", d).code == 0);
    VERIFIER(apercevoir(DEMO, d / "demo.png", d).code == 0);
    std::vector<std::uint8_t> un = octets_de(d / "1.png");
    VERIFIER(est_un_apercu(un));
    VERIFIER(un == octets_de(d / "2.png"));
    VERIFIER(un != octets_de(d / "demo.png"));
    // Le projet n'a pas bougé.
    VERIFIER(octets_de(d / "autre.sds") == sds(p));
}

ESSAI(apercu_les_accords_de_la_scene) {
    // La scène où l'on est joue les siens : l'image est celle du morceau dont ce seraient les accords.
    Dossier d;
    projet_t p;
    projet_defaut(&p);
    projet_t siens = p;
    p.scene = 1;
    p.scenes[1].progression = 2;
    for (int i = 0; i < NB_ACCORDS; i++) projet_accords(&p, 2)[i] = {static_cast<std::uint8_t>((5 * i) % 12), 1, 0, 0, 3, 4};
    *projet_nb_accords(&p, 2) = 4;
    std::memcpy(siens.accords, projet_accords(&p, 2), sizeof siens.accords);
    siens.nb_accords = 4;
    projet_t en_a = p;
    en_a.scenes[1].progression = 0;
    const char* noms[] = {"siens", "scene", "a"};
    const projet_t* projets[] = {&siens, &p, &en_a};
    std::vector<std::uint8_t> images[3];
    for (std::size_t i = 0; i < 3; i++) {
        ecrire(d / (std::string(noms[i]) + ".sds"), sds(*projets[i]));
        VERIFIER(apercevoir(d / (std::string(noms[i]) + ".sds"), d / (std::string(noms[i]) + ".png"), d).code == 0);
        images[i] = octets_de(d / (std::string(noms[i]) + ".png"));
        VERIFIER(est_un_apercu(images[i]));
    }
    VERIFIER(images[1] == images[0]);
    VERIFIER(images[2] != images[1]);
}

ESSAI(apercu_refuse_un_fichier_abime) {
    Dossier d;
    std::vector<std::uint8_t> demo = octets_a_changer(DEMO);
    ecrire(d / "rien.sds", {});
    ecrire(d / "texte.sds", {'r', 'i', 'e', 'n', ' ', 'd', 'e', ' ', 'b', 'o', 'n'});
    ecrire(d / "coupe.sds", {demo.begin(), demo.begin() + 1000});
    ecrire(d / "enorme.sds", std::vector<std::uint8_t>(200000, 0x53));
    for (const char* nom : {"rien.sds", "texte.sds", "coupe.sds", "enorme.sds", "absent.sds"}) {
        Dit r = apercevoir(d / nom, d / "x.png", d);
        VERIFIER(r.code == 1);
        VERIFIER(r.erreur.find(nom) != std::string::npos);
        VERIFIER(octets_de(d / "x.png").empty());
    }
    // L'image qui ne s'écrit pas, et la ligne de commande incomplète.
    VERIFIER(apercevoir(DEMO, d / "nulle/part.png", d).code == 1);
    VERIFIER(commander("'" + programme() + "' '" + DEMO + "'", d).code == 2);
}

// Des octets changés au hasard (semé) : ou bien la DS relit le projet, et l'image est entière, ou bien
// elle le refuse. Jamais un plantage.
ESSAI(apercu_d_octets_au_hasard) {
    Dossier d;
    const std::vector<std::uint8_t> demo = octets_a_changer(DEMO);
    std::mt19937 hasard(28);
    int lus = 0;
    for (int essai = 0; essai < 60; essai++) {
        std::vector<std::uint8_t> o = demo;
        // Après la version et la taille : le début, sinon tout est refusé.
        for (int k = 0; k < 1 << (essai % 12); k++) o[8 + hasard() % (o.size() - 8)] = static_cast<std::uint8_t>(hasard());
        ecrire(d / "x.sds", o);
        int code = apercevoir(d / "x.sds", d / "x.png", d).code;
        VERIFIER(code == 0 || code == 1);
        VERIFIER(est_un_apercu(octets_de(d / "x.png")) == (code == 0));
        lus += code == 0;
        std::remove((d / "x.png").c_str());
    }
    VERIFIER(lus > 20);
}
