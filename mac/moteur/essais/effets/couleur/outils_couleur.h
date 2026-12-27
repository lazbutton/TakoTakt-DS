// TakoTakt Atelier : ce que les essais des effets de couleur ajoutent au banc.
#pragma once

#include <cstddef>
#include <cstdint>
#include <memory>
#include <string>
#include <utility>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "noyau/modules.h"
#include "noyau/outils.h"
#include "noyau/ports.h"

namespace atelier::banc::couleur {

using Reglages = std::vector<std::pair<std::string, double>>;

// Des réglages, plus d'autres (les derniers l'emportent).
Reglages avec(Reglages r, const Reglages& plus);

// Un spectre exact : le signal se répète tous les N = 16 384 échantillons, chaque raie tombe sur une case,
// il ne faut pas de fenêtre. Les niveaux sont ceux de sinus (amplitude 1 : 0 dB), la case k est à k fréquence / N.
inline constexpr int N_EXACT = 16384;
std::vector<double> spectre_exact(const Signal& s);
// La raie la plus proche de « vers_hz » qui a un numéro impair : ses harmoniques repliées ne retombent jamais
// sur les autres, elles se voient toutes.
int raie_impaire(double vers_hz, double frequence);

// Le repliement d'un effet sur un son périodique, mesuré ainsi. « onde » : un sinus, ou une scie faite de toutes
// ses harmoniques jusqu'à 20 kHz. Beaucoup plus rapide que banc::repliement, et plus sévère : il voit aussi
// ce qui se replie juste à côté d'une harmonique.
enum class Onde { sinus, scie };
struct Etrangeres {
    double pire_db = SILENCE_DB;        // par rapport à la plus forte harmonique
    double pire_hz = 0;
    double forte_db = SILENCE_DB;       // la plus forte harmonique elle-même
};
Etrangeres repliement_exact(const std::string& module, const Reglages& reglages, Onde onde, double hz, double amplitude, double frequence = 48000);
// Le signal d'entrée de cette mesure, et ce qu'en dit le spectre d'une sortie établie.
Signal periodique(Onde onde, int raie, double amplitude, double frequence, std::size_t n);
Etrangeres etrangeres(const Signal& sortie, int raie, double frequence);

// Un effet posé seul sur le général, dont les réglages bougent pendant qu'un son continu le traverse.
class Passage {
public:
    explicit Passage(const std::string& module, const Reglages& reglages = {}, double frequence = 48000);
    ~Passage();
    void regler(const std::string& id, double valeur);
    // Un nombre de trames multiple de 64.
    Son passer(const Son& entree);
    Atelier& moteur() { return *moteur_; }

private:
    std::unique_ptr<Atelier> moteur_;
    double frequence_;
};

// L'effet nu, sans moteur autour : pour ce que l'établi ne donne pas (la note jouée, la place dans le morceau,
// des lots de toutes les tailles). Ses réglages ne glissent pas.
class EffetNu {
public:
    explicit EffetNu(const std::string& module, const Reglages& reglages = {}, double frequence = 48000);
    ~EffetNu();
    void regler(const std::string& id, double valeur);
    // Par lots de « lot » trames (1 à 16) ; 0 : de tailles tirées au hasard.
    Son passer(const Son& entree, int lot = LOT_MAX);
    int retard() const { return effet_->retard(); }

    Contexte ctx;
    const double* hauteur = nullptr;        // au moins 16 valeurs
    std::uint64_t lues = 0;                 // les trames passées ; pendant la lecture, elles mènent ctx.noires

private:
    std::unique_ptr<Effet> effet_;
    std::vector<double> valeurs_;
    std::vector<const double*> vue_;
    Hasard hasard_{3};
};

// Les clics. Chaque réglage de l'effet (« melange » compris, les choix et les bascules aussi) va d'un bout à
// l'autre de sa course sous un sinus grave qui, lui, ne s'arrête pas. Un clic est ce que le changement ajoute :
// la plus forte cassure du son pendant qu'il a lieu, comparée à la plus forte des deux états établis, avant et
// après. En dB par rapport à la crête du son, tous états confondus.
struct Clic {
    std::string reglage;
    double de = 0, vers = 0;
    double pendant_db = SILENCE_DB, etabli_db = SILENCE_DB;
};
std::vector<Clic> clics(const std::string& module, const Reglages& reglages = {});

// Un son des deux côtés.
Son des_deux(const Signal& s, double frequence = 48000);
// La réponse d'un effet linéaire, tirée de sa réponse à une impulsion : le gain, en dB. Chaque fréquence est
// ramenée à la case la plus proche du spectre (0,7 Hz à 48 kHz) : la comparer à une théorie prise là.
std::vector<double> reponse_db(const std::string& module, const Reglages& reglages, std::vector<double>& hz, double frequence = 48000);

}  // namespace atelier::banc::couleur
