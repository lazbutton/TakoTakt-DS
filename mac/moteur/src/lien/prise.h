// TakoTakt Atelier : une prise de ce qui entre, à sa place dans le morceau (messages 57233 à 57245).
//
// Rien ne s'enregistre au moment où l'on appuie : tout ce qui entre est déjà sur le ruban (materiel/ruban.h). Une prise n'est
// qu'un début et une fin, trouvés après coup ; un doigt en retard d'un dixième de seconde n'y perd rien.
//
// Sa place. On joue sur ce qu'on entend. Une noire du morceau sort du moteur à telle trame, arrive à l'oreille à telle heure
// (live/reperes.h) ; ce qu'on joue à cette heure-là entre dans la carte un peu plus tard, et le ruban sait à quelle trame. Les
// deux retards, celui de la sortie et celui de l'entrée, sont donc ôtés par construction.
//
// Sa longueur. Quatre mesures durent quatre mesures de la carte qui joue, pas de celle qui écoute : les deux ne tournent pas
// pareil. Quand l'écart tient dans un quart de milliseconde d'un bout à l'autre (la même carte, ou une prise courte), le son est
// copié tel quel, au bit près ; au-delà, il est relu à la cadence juste, par un sinus cardinal.
//
// Tout se fait dans le fil des ordres : le fil du son n'en sait rien. Le calcul se fait morceau par morceau, à mesure qu'ils
// partent, comme pour une boucle attrapée (boucle.h).
#pragma once

#include <cstddef>
#include <cstdint>
#include <optional>
#include <vector>

#include "live/reperes.h"
#include "materiel/horloge.h"
#include "materiel/ruban.h"
#include "protocole_gen.h"

namespace atelier::lien {

// Une prise faite : le son tel qu'il est entré, et comment le relire.
class PriseFaite {
public:
    static constexpr std::size_t MORCEAU = 1 << 16;     // les octets d'un morceau
    // Ce que l'app relit d'un fichier (SON_OCTETS_MAX de pont/api.ts), son en-tête compris : au-delà, la moitié de la fréquence.
    static constexpr double POIDS = 32.0 * 1024 * 1024 - 256;

    // « debut » : une trame du ruban, et une part de la suivante ; « pas » : les trames du ruban pour une de la prise, à sa
    // fréquence ; « secondes » : ce qu'elle dure.
    PriseFaite(const materiel::Ruban& ruban, double debut, double pas, double secondes, msg::EntreePrise annonce);
    const msg::EntreePrise& annonce() const { return annonce_; }
    // Le morceau suivant ; faux : tout est parti.
    bool suivant(msg::EntreePriseSon& m);
    // Copiée telle quelle, sans calcul.
    bool telle_quelle() const { return filtre_.empty(); }

private:
    double lire(int cote, double ou) const;

    std::vector<float> cotes_[2];
    msg::EntreePrise annonce_;
    double debut_ = 0, pas_ = 1;        // dans « cotes_ »
    std::vector<double> filtre_;
    int moitie_ = 0;
    std::uint32_t trame_ = 0;
};

class Prise {
public:
    enum class Depart : std::uint8_t { tout_de_suite = 0, premier_son = 1, barre = 2 };
    enum class Etat : std::uint8_t { attend = 0, enregistre = 1, faite = 2, aucune = 3 };
    // Le doigt peut être en retard de tant sur la barre, ou s'arrêter à tant d'elle.
    static constexpr double DOIGT_S = 0.1;

    // « maintenant » : l'heure du geste, en secondes de la machine. « retard » : ce que l'entrée met à arriver jusqu'à son heure, en
    // secondes. « tempo » : celui du morceau, à l'arrêt ; ce qui joue dit le sien.
    Prise(const msg::EntreePrendre& demande, const materiel::Ruban& ruban, double retard, const live::Reperes& reperes, double tempo, double maintenant);

    // Une ronde : elle part si c'est l'heure, elle finit si c'est fait. Rend ce qu'il faut en dire à l'app.
    msg::EntreeSuite suivre(double maintenant);
    // Le doigt s'arrête.
    void arreter(double maintenant);
    // L'entrée s'en va : ce qui est sur le ruban est tout ce qu'il y aura.
    void couper();

    std::uint32_t jeton() const { return demande_.jeton; }
    Etat etat() const { return etat_; }
    // Une fois faite : à prendre une fois, tant que le ruban est là.
    std::optional<PriseFaite> rendre();

private:
    void partir(double heure);
    void chercher_la_barre(double maintenant);
    void chercher_le_son();
    double trame_du_ruban(double heure) const;
    void finir(double heure);

    msg::EntreePrendre demande_;
    const materiel::Ruban& ruban_;
    double retard_;
    const live::Reperes& reperes_;
    double s_par_top_;
    double geste_;
    std::uint32_t epoque_;              // la sortie qu'on entendait au geste, ou depuis
    std::uint64_t cherchee_ = 0;        // le premier son : jusqu'où l'on a cherché
    bool coupee_ = false;

    Etat etat_ = Etat::attend;
    double reste_ = -1;                 // les noires d'ici la barre
    double debut_ = 0, fin_ = 0;        // l'heure où l'on entend son début, et sa fin ; la fin 0 : pas encore connue
    int mesures_ = 0;
    double tempo_ = 120, noire_ = -1;
    std::uint64_t serie_ = 0;
};

}  // namespace atelier::lien
