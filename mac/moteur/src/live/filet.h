// TakoTakt Atelier : le filet (S511). Les neuf dernières mesures de ce qui passe, qu'on peut attraper d'un geste pour en
// faire une piste : tout ce qui joue, ou une piste seule. Rien à préparer : il écoute tant que le morceau joue.
//
// Où il écoute. Ce qu'il rend repassera par le général : il faut donc ce qui y entre, et non ce qui en sort, sinon la
// boucle prendrait deux fois ses effets, son limiteur et son intensité. Mais les gestes du live sont après les effets du
// général, et c'est avec eux qu'on joue. D'où deux oreilles : l'entrée du général tant qu'aucun geste ne sonne ; la sortie
// des gestes, le volume du général défait, dès qu'il y en a un. Un général sans effet : les deux disent le même son, à la
// précision du calcul. (Ce qu'il en coûte quand il en a un : LISEZMOI.md, « Attraper ».)
//
// D'une piste, il garde ce qu'elle donne au mélange : après ses effets, son volume et son côté ; ni les retours, ni les gestes.
//
// Où il coupe. À chaque croche, il note la trame où elle tombe ici, tous les retards compris : au même échantillon que ce
// que le séquenceur fait jouer sur cette croche. Un départ, un saut, un autre tempo commencent une autre série : une boucle
// est d'une seule.
//
// Le fil du son n'y attend personne : il écrit dans des tampons qui tournent, un autre fil y lit ce qui date déjà. Leur place
// est réservée au lancement, pour le tempo le plus lent ; mais ils font le tour au bout de neuf mesures, à ce tempo-ci, et une
// piste qui n'a jamais sonné n'écrit rien : la machine ne donne que les pages dont on se sert, et devancer() les lui demande
// d'avance, hors du fil du son.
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

// Rend à la machine la mémoire d'un anneau. Hors de la classe : dedans, avec sa valeur par défaut, le clang d'Xcode 16 (celui
// de GitHub) le croit sans constructeur.
struct RendreAnneau {
    std::size_t octets = 0;
    void operator()(std::atomic<float>* t) const noexcept;
};

class Filet {
public:
    static constexpr int MESURES_MAX = 8;
    static constexpr double TEMPO_MIN = 40;
    // Huit mesures, et celle qu'on est en train de jouer. De plus : ce qui finit de sonner après l'arrêt (une seconde), le
    // retard d'une piste sur le général, et de quoi lire pendant que cela s'écrit.
    static constexpr int MESURES = MESURES_MAX + 1;
    static constexpr double PLUS_S = 1.6, SECONDES = MESURES * 4 * 60 / TEMPO_MIN + PLUS_S;

    // Hors du fil du son : prend sa mémoire (preparer de nouveau : tout s'oublie).
    void preparer(double frequence);
    // Ce qu'il a réservé ; et ce dont il se sert, à ce tempo, pour ce qui a sonné.
    std::size_t reserves() const noexcept { return ANNEAUX * 2 * taille_ * sizeof(Echantillon) + sizeof *this; }
    std::size_t octets() const noexcept;
    // Demande à la machine, avant que le fil du son n'y arrive, les pages où il va écrire.
    void devancer() const noexcept;

    // ---- Le fil du son, à chaque tour, dans cet ordre.
    // Ce qu'une piste donne au mélange (rang_de_piste). Elle le garde jusqu'à la fin du tour.
    void une_piste(int rang, const double* gauche, const double* droite) noexcept [[clang::nonblocking]] { pistes_[static_cast<std::size_t>(rang)] = {gauche, droite}; }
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

    // ---- Un autre fil. Les « mesures » (1 à 8) dernières mesures entières ; en pleine mesure, celles d'avant.
    // « tranche » : d'une seule piste ; −1, de tout ce qui joue.
    Attrapee attraper(int mesures, int tranche = -1) const;

private:
    using Echantillon = std::atomic<float>;
    static_assert(sizeof(Echantillon) == sizeof(float) && Echantillon::is_always_lock_free);
    // Des zéros que la machine ne donne qu'à la première écriture (pris à elle, et non à malloc, qui reprend d'anciennes pages
    // et les efface toutes).
    using Anneau = std::unique_ptr<Echantillon[], RendreAnneau>;
    static Anneau anneau(std::size_t taille);
    static constexpr int TOUT = PISTES, ANNEAUX = PISTES + 1;

    // Où tombe une croche ; et de combien une piste y est en avance sur le général.
    struct Marque {
        std::atomic<std::int64_t> croche{0};
        std::atomic<std::int32_t> avance{0};
        std::atomic<std::uint64_t> trame{0};
        std::atomic<std::uint32_t> serie{0};
    };
    static constexpr std::uint64_t MARQUES = 128;       // neuf mesures en ont soixante-douze

    void situer(double noires, double tempo) noexcept [[clang::nonblocking]];
    void ecrire_une_piste(std::size_t k, std::size_t p, std::size_t tour) noexcept [[clang::nonblocking]];

    double frequence_ = 48000;
    std::size_t taille_ = 0;
    std::array<Anneau, ANNEAUX> t_;                     // entrelacés ; le dernier : tout
    std::array<std::atomic<bool>, ANNEAUX> sonne_{};    // il a écrit, depuis preparer()
    std::array<Marque, MARQUES> marques_;
    std::atomic<std::uint64_t> trames_{0}, nombre_{0};  // ce qui est écrit : les trames, les marques
    // La série en cours : sa première croche, son tempo, où elle en est (en croches) ; et si elle avance.
    std::atomic<std::uint32_t> en_cours_{0};
    std::atomic<std::int64_t> premiere_{0};
    std::atomic<std::uint64_t> depuis_{0};              // sa première trame
    std::atomic<std::size_t> tour_{1};                  // où les tampons recommencent
    std::atomic<double> tempo_vu_{120}, ici_{0};
    std::atomic<bool> joue_{false};

    // Au fil du son.
    struct Cotes {
        const double* gauche = nullptr;
        const double* droite = nullptr;
    };
    std::array<Cotes, PISTES> pistes_{};
    std::array<std::size_t, PISTES> muette_{};          // depuis combien de trames elle n'écrit que du silence
    int avance_ = 0;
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
