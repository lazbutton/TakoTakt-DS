// TakoTakt Atelier : le filet (S511). Les trois dernières mesures de ce qui passe, qu'on peut attraper d'un geste pour en
// faire une piste. Rien à préparer : il écoute tant que le morceau joue.
//
// Où il écoute. Ce qu'il rend repassera par le général : il faut donc ce qui y entre, et non ce qui en sort, sinon la
// boucle prendrait deux fois ses effets, son limiteur et son intensité. Mais les gestes du live sont après les effets du
// général, et c'est avec eux qu'on joue. D'où deux oreilles : l'entrée du général tant qu'aucun geste ne sonne ; la sortie
// des gestes, le volume du général défait, dès qu'il y en a un. Un général sans effet : les deux disent le même son, à la
// précision du calcul. (Ce qu'il en coûte quand il en a un : LISEZMOI.md, « Attraper ».)
//
// Où il coupe. À chaque croche, il note la trame où elle tombe ici, tous les retards compris : au même échantillon que ce
// que le séquenceur fait jouer sur cette croche. Un départ, un saut, un autre tempo commencent une autre série : une boucle
// est d'une seule.
//
// Le fil du son n'y attend personne : il écrit dans un tampon qui tourne, un autre fil y lit ce qui date déjà. La mémoire
// est prise au lancement, pour le tempo le plus lent.
#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>

#include "mixage/ligne_retard.h"
#include "noyau/bloc.h"

namespace atelier::live {

// Ce qu'on en a sorti : le son, à la fréquence de la carte, et où il se coupe.
struct Attrapee {
    enum class Suite : std::uint8_t {
        faite,          // la boucle est là
        a_l_arret,      // rien ne joue, et ce qui a joué ne fait pas le compte
        trop_tot,       // le morceau joue, mais pas encore depuis assez de mesures entières au même tempo
        trop_lent       // sous 40 à la noire (une horloge reçue) : le filet n'en garde pas si long
    };
    static constexpr int TRANCHES = 8;
    static constexpr int MARGE = 256;           // ce qu'il y a de son avant la première coupe et après la dernière

    Suite suite = Suite::a_l_arret;
    double manque = 0;                          // trop tôt, à l'arrêt : les noires à jouer encore
    int mesures = 0;
    std::int64_t mesure = 0;                    // du morceau : celle où elle commence
    double tempo = 120, frequence = 48000;
    std::vector<float> cotes[2];
    std::array<std::size_t, TRANCHES + 1> coupes{};     // des places dans « cotes »
};

class Filet {
public:
    static constexpr int MESURES_MAX = 2;
    // Deux mesures, celle qu'on est en train de jouer, à 40 à la noire ; et de quoi lire pendant que cela s'écrit.
    static constexpr double SECONDES = 3 * 4 * 60 / 40.0 + 0.5;

    // Hors du fil du son : prend sa mémoire (preparer de nouveau : tout s'oublie).
    void preparer(double frequence);
    std::size_t octets() const noexcept { return 2 * taille_ * sizeof(std::atomic<float>) + sizeof *this; }

    // ---- Le fil du son, à chaque tour, dans cet ordre.
    // Ce qui entre dans le général ; « retard » : celui de ses effets.
    void a_l_entree(const double* gauche, const double* droite, int retard) noexcept [[clang::nonblocking]];
    // Ce qui sort des gestes, à cette trame du tour.
    void apres_les_gestes(int a, const double* gauche, const double* droite, int n) noexcept [[clang::nonblocking]] {
        for (int i = 0; i < n; i++) {
            sorti_[0][a + i] = gauche[i];
            sorti_[1][a + i] = droite[i];
        }
    }
    // Le tour est fini. « noires » : la place du morceau à sa première trame, ici ; « volume » : celui du général, en gain ;
    // « gestes » : l'un d'eux sonne.
    void ecrire(bool lecture, double noires, double tempo, double volume, bool gestes) noexcept [[clang::nonblocking]];

    // ---- Un autre fil. Les « mesures » (1 ou 2) dernières mesures entières ; en pleine mesure, celles d'avant.
    // « tranche » : d'une seule piste ; −1, de tout ce qui joue.
    Attrapee attraper(int mesures, int tranche = -1) const;

private:
    // Où tombe une croche.
    struct Marque {
        std::atomic<std::int64_t> croche{0};
        std::atomic<std::uint64_t> trame{0};
        std::atomic<std::uint32_t> serie{0};
    };
    static constexpr std::uint64_t MARQUES = 64;        // trois mesures en ont vingt-quatre

    void situer(double noires, double tempo) noexcept [[clang::nonblocking]];

    double frequence_ = 48000;
    std::size_t taille_ = 0;
    std::unique_ptr<std::atomic<float>[]> t_;           // entrelacé
    std::array<Marque, MARQUES> marques_;
    std::atomic<std::uint64_t> trames_{0}, nombre_{0};  // ce qui est écrit : les trames, les marques
    // La série en cours : sa première croche, son tempo, où elle en est (en croches) ; et si elle avance.
    std::atomic<std::uint32_t> en_cours_{0};
    std::atomic<std::int64_t> premiere_{0};
    std::atomic<double> tempo_vu_{120}, ici_{0};
    std::atomic<bool> joue_{false};

    // Au fil du son.
    double entre_[2][TOUR] = {}, sorti_[2][TOUR] = {};
    mixage::LigneRetard attente_;                       // ce qui entre attend ce qui sort
    double part_ = 0, pas_ = 1;                         // de 0 (l'entrée) à 1 (après les gestes)
    double gain_ = 1;                                   // ce qui défait le volume du général
    std::uint32_t serie_ = 0;
    std::int64_t prochaine_ = 0;
    double attendue_ = 0, tempo_ = 0;
    int reste_ = 0;                                     // à l'arrêt, ce qu'il écrit encore
};

}  // namespace atelier::live
