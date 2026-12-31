// TakoTakt Atelier : le banc d'un téléphone (S404), sans téléphone : il tourne, il se lit, il s'arrête, et ses morceaux sont
// ceux du banc du Mac. Ses nombres, ici, ne disent rien : la sortie muette et une machine chargée.
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <sstream>
#include <string>
#include <vector>

#include <sys/socket.h>
#include <unistd.h>

#include "embarque/banc.h"
#include "embarque/donnees.h"
#include "essai.h"
#include "materiel/chrono.h"
#include "mesures/banc.h"
#include "noyau/atelier.h"
#include "outils/lecture.h"

using namespace atelier;
using namespace atelier::essais;

namespace {

std::string texte_de(const atelier_banc* b) {
    char* t = atelier_banc_texte(b);
    const std::string s = t != nullptr ? t : "";
    atelier_liberer(t);
    return s;
}

}  // namespace

ESSAI(embarque_le_chrono_compte_les_blocs) {
    materiel::Chrono c;
    c.noter(1000, 100);         // pas encore commencé : rien
    VERIFIER(c.bilan().appels == 0);
    c.commencer(10);            // dix tops par trame : un bloc de cent trames en a mille
    for (int i = 0; i < 197; i++) c.noter(200, 100);
    c.noter(500, 100);
    c.noter(900, 100);
    c.noter(1500, 100);
    const materiel::Chrono::Bilan b = c.bilan();
    VERIFIER(b.appels == 200 && b.trop_longs == 1);
    VERIFIER_PROCHE(b.part, (197 * 0.2 + 0.5 + 0.9 + 1.5) / 200, 1e-9);
    VERIFIER_PROCHE(b.pire, 1.5, 1e-9);
    VERIFIER_PROCHE(b.centieme, 0.51, 1e-9);        // le 198e, au centième au-dessus
    c.noter(1000000, 100);      // mille fois trop long : compté, et rien ne déborde
    VERIFIER(c.bilan().trop_longs == 2);
}

ESSAI(embarque_le_banc_porte_ses_sons) {
    // Chaque son que nomment les morceaux est dans le programme, tel qu'il est dans mac/sons/ aujourd'hui.
    VERIFIER(embarque::DONNEES.size() == 10);
    for (const embarque::Donnee& d : embarque::DONNEES) {
        const std::string nom = d.nom, racine = std::string(ATELIER_VECTEURS);
        // La démo et le .son d'essai sont dans les vecteurs de l'import ; le reste, dans la sonothèque.
        const bool vecteur = nom == "demo.sds" || nom == "essai.son";
        const std::vector<std::uint8_t> la = octets_de(vecteur ? racine + "/import/" + nom : racine + "/../../sons/" + nom + ".json");
        VERIFIER(!la.empty() && std::equal(la.begin(), la.end(), d.octets.begin(), d.octets.end()));
    }
}

ESSAI(embarque_le_banc_mesure_et_ecrit) {
    const Dossier d;
    const std::string ou = d / "banc.txt";
    atelier_banc_options o = atelier_banc_neuves();
    o.drapeaux = ATELIER_SANS_CARTE;
    o.secondes = 0.5f;
    o.appareil = "essai1,1";
    o.fichier = ou.c_str();
    o.chaleur = [] { return 1; };
    char pourquoi[128] = "";
    atelier_banc* b = atelier_banc_lancer(&o, pourquoi, sizeof pourquoi);
    if (b == nullptr) return echec(__FILE__, __LINE__, pourquoi);
    // Le banc et l'app ne tournent pas ensemble.
    int bouts[2];
    VERIFIER(socketpair(AF_UNIX, SOCK_STREAM, 0, bouts) == 0);
    VERIFIER(atelier_lancer(bouts[0], nullptr, pourquoi, sizeof pourquoi) == nullptr && atelier_banc_lancer(&o, nullptr, 0) == nullptr);
    float part = 0, reste = 0;
    for (int ms = 0; ms < 120000 && atelier_banc_regarder(b, &part, &reste) == 1; ms += 20) usleep(20000);
    VERIFIER(part == 1 && reste == 0 && atelier_banc_fils(b) >= 2 && atelier_banc_fils(b) <= 4);
    const std::string t = texte_de(b);
    std::printf("%s", t.c_str());
    const std::vector<std::uint8_t> ecrit = octets_de(ou);
    VERIFIER(std::string(ecrit.begin(), ecrit.end()) == t && d.liste() == "banc.txt");
    // Les onze mesures, un verdict, et rien de plus large que l'écran.
    for (const char* ligne : {"2 threads ", "3 threads ", "4 threads ", "Demo   8x", "Demo   4x", "Pushed 8x", "Pushed 4x", "Full   8x", "Full   4x", "Live   8x", "Live   4x", "Grains 8x", "Grains 4x", "Five songs", "essai1,1", "warm"})
        VERIFIER(t.find(ligne) != std::string::npos);
    VERIFIER(t.find("FIT") < t.find("Demo"));
    std::istringstream lignes(t);
    for (std::string l; std::getline(lignes, l);)
        if (std::count_if(l.begin(), l.end(), [](char c) { return (c & 0xC0) != 0x80; }) > 42) echec(__FILE__, __LINE__, "trop large : " + l);
    atelier_banc_arreter(b);
    // Fini, il a rendu la place : l'app reprend son moteur. Et un banc arrêté en route aussi.
    b = atelier_banc_lancer(&o, nullptr, 0);
    VERIFIER(b != nullptr);
    usleep(50000);
    atelier_banc_arreter(b);
    atelier_moteur* m = atelier_lancer(bouts[0], nullptr, nullptr, 0);
    VERIFIER(m != nullptr);
    atelier_arreter(m);
    close(bouts[1]);
}

// ---- La puissance : ce que le son perd quand les voix se calculent à quatre fois la fréquence de la carte au lieu de huit.

namespace {

// La plus forte raie étrangère sous 20 kHz d'une note tenue, par le moteur entier. Comme dans mac/TECHNOS.md : une FM aiguë,
// une scie que la saturation du filtre écrase à fond.
banc::Repliement d_une_note(int facteur, bool fm, int note) {
    banc::OptionsEtabli o;
    o.facteur = facteur;
    banc::Etabli e(o);
    e.regler(0, "ampli.volume", 25);
    if (fm) {
        e.regler(0, "melange.mode", 2);
        e.regler(0, "osc1.onde", 3);
        e.regler(0, "osc2.onde", 3);
        e.regler(0, "melange.fm", 63.66);        // huit radians : le plus fort de la DS
        e.regler(0, "filtre1.actif", 0);
    } else {
        e.regler(0, "osc1.onde", 0);
        e.regler(0, "filtre1.actif", 1);
        e.regler(0, "filtre1.type", 0);
        e.regler(0, "filtre1.coupure", 20000);
        e.regler(0, "filtre1.saturation", 100);
    }
    e.note(0, note, 127);
    e.rendre(0.5);
    const banc::Son s = e.rendre(2);
    return banc::repliement(s.g, 48000, 440 * std::exp2((note - 69) / 12.0));
}

}  // namespace

BANC(embarque_la_puissance) {
    std::printf("    La plus forte fausse note sous 20 kHz, par rapport à la plus forte vraie, le moteur entier à 48 kHz.\n");
    for (const bool fm : {true, false})
        for (const int note : {84, 96, 108}) {
            std::printf("      %-15s C%d :", fm ? "FM, 8 radians," : "scie saturée,", note / 12 - 2);
            for (const int facteur : {8, 4, 2}) {
                const banc::Repliement r = d_une_note(facteur, fm, note);
                std::printf("   %d fois %7.1f dB (%5.0f Hz)", facteur, r.pire_db, r.pire_hz);
            }
            std::printf("\n");
        }
}

ESSAI(embarque_la_puissance_se_choisit) {
    // Quatre fois : les voix à 192 kHz, le même son à peu près. Jamais plus que ce que demande la carte, et l'export n'en tient
    // pas compte.
    const auto facteur = [](double frequence, int voulu, bool hors_ligne) {
        OptionsAtelier o;
        o.frequence = frequence;
        o.facteur = voulu;
        o.hors_ligne = hors_ligne;
        return Atelier(o).contexte().facteur;
    };
    VERIFIER(facteur(48000, 0, false) == 8 && facteur(48000, 4, false) == 4 && facteur(48000, 2, false) == 2 && facteur(48000, 8, false) == 8);
    VERIFIER(facteur(48000, 3, false) == 2 && facteur(48000, 1, false) == 2 && facteur(48000, 100, false) == 8);
    VERIFIER(facteur(96000, 8, false) == 4 && facteur(96000, 2, false) == 2);
    VERIFIER(facteur(48000, 4, true) == 16);
    // Ce que perd le son à quatre fois (essais/mesures/LISEZMOI.md, « La puissance ») : rien en FM, 17 dB en saturant à fond.
    VERIFIER(d_une_note(4, true, 96).pire_db < -120);
    VERIFIER(d_une_note(4, false, 96).pire_db < -70);
}
